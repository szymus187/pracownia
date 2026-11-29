# Wspólne kawałki skryptów z dev/: korzeń repo, pliki śledzone przez git, odczyt sw.js, wynik sprawdzenia.
# Nie jest uruchamiany sam. Skrypty dopisują dev/ do sys.path i nie zapisują __pycache__.
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True

DEV = os.path.dirname(os.path.abspath(__file__))
KORZEN = os.path.dirname(DEV)


def konsola_utf8():
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding='utf-8', errors='replace')
        except (AttributeError, ValueError):
            pass


def git(*args, wejscie=None, tekst=True):
    """Uruchamia git w korzeniu repo i zwraca stdout. Tylko odczyt: skrypty z dev/ niczego w git nie zmieniają."""
    wynik = subprocess.run(['git', '-c', 'core.quotepath=off', '-C', KORZEN, *args],
                           input=wejscie, capture_output=True, check=True)
    return wynik.stdout.decode('utf-8', errors='replace') if tekst else wynik.stdout


def sledzone():
    """Ścieżki z indeksu git (git ls-files), z ukośnikami. Pliki nieśledzone nie wchodzą."""
    out = git('ls-files', '-z', tekst=False)
    return [p.decode('utf-8') for p in out.split(b'\0') if p]


def stan_drzewa():
    """Migawka śledzonych plików: HEAD, indeks i zmiany na dysku względem HEAD. Kilku agentów pracuje
    w jednym drzewie, więc długie sprawdzenia porównują stan z początku i z końca."""
    def g(*a):
        try:
            return git(*a)
        except Exception:
            return ''
    indeks = {}
    for linia in g('ls-files', '-s').splitlines():
        if '\t' in linia:
            meta, p = linia.split('\t', 1)
            indeks[p] = meta
    dysk = {}
    for kawalek in re.split(r'^(?=diff --git )', g('diff', 'HEAD', '--no-color', '--no-ext-diff'), flags=re.M):
        m = re.match(r'diff --git a/(.*?) b/', kawalek)
        if m:
            dysk[m.group(1)] = kawalek
    return {'head': g('rev-parse', 'HEAD').strip(), 'indeks': indeks, 'dysk': dysk}


def zmiany_drzewa(a, b):
    """Ścieżki, które zmieniły się między dwiema migawkami stan_drzewa() (plus 'HEAD', gdy był commit)."""
    out = set()
    for klucz in ('indeks', 'dysk'):
        for p in set(a[klucz]) | set(b[klucz]):
            if a[klucz].get(p) != b[klucz].get(p):
                out.add(p)
    wynik = sorted(out)
    if a['head'] != b['head']:
        wynik.insert(0, f'HEAD {a["head"][:7]}→{b["head"][:7]}')
    return wynik


def na_dysku(sciezka):
    return os.path.isfile(os.path.join(KORZEN, *sciezka.split('/')))


def jest_demo(sciezka):
    """Strony pokazowe i testowe (np. formy-fs-demo.html, test-psd.html) nie idą do PLIKI i nie są linkowane."""
    nazwa = sciezka.rsplit('/', 1)[-1].rsplit('.', 1)[0].lower()
    return re.search(r'(^|[-_.])(demo|test)([-_.]|$)', nazwa) is not None


# ---------- sw.js ----------

RX_WERSJA = re.compile(r"""const\s+WERSJA\s*=\s*(['"])([^'"]*)\1""")
RX_PLIKI_START = re.compile(r'const\s+PLIKI\s*=\s*\[')


def _koniec_tablicy(tekst, i):
    """Od pozycji po '[' szuka pasującego ']' z pominięciem napisów i komentarzy. Zwraca indeks ']'."""
    n, glebokosc = len(tekst), 1
    while i < n:
        c = tekst[i]
        if c in '"\'`':
            j = i + 1
            while j < n and tekst[j] != c:
                j += 2 if tekst[j] == '\\' else 1
            i = j + 1
            continue
        if tekst.startswith('//', i):
            j = tekst.find('\n', i)
            i = n if j < 0 else j
            continue
        if tekst.startswith('/*', i):
            j = tekst.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == '[':
            glebokosc += 1
        elif c == ']':
            glebokosc -= 1
            if glebokosc == 0:
                return i
        i += 1
    raise ValueError('nie znaleziono końca tablicy PLIKI')


def czytaj_sw(tekst):
    """Zwraca (wersja, lista PLIKI w kolejności z pliku, (start, koniec) fragmentu 'const PLIKI = [...]')."""
    mw = RX_WERSJA.search(tekst)
    mp = RX_PLIKI_START.search(tekst)
    if not mw or not mp:
        raise ValueError('w sw.js brak const WERSJA albo const PLIKI')
    koniec = _koniec_tablicy(tekst, mp.end())
    srodek = tekst[mp.end():koniec]
    lista, i, n = [], 0, len(srodek)
    while i < n:
        c = srodek[i]
        if srodek.startswith('//', i):
            j = srodek.find('\n', i)
            i = n if j < 0 else j
            continue
        if srodek.startswith('/*', i):
            j = srodek.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in '"\'`':
            j, buf = i + 1, []
            while j < n and srodek[j] != c:
                if srodek[j] == '\\' and j + 1 < n:
                    buf.append(srodek[j + 1])
                    j += 2
                    continue
                buf.append(srodek[j])
                j += 1
            lista.append(''.join(buf))
            i = j + 1
            continue
        i += 1
    konc = koniec + 1
    while konc < len(tekst) and tekst[konc] in ' \t':
        konc += 1
    if konc < len(tekst) and tekst[konc] == ';':
        konc += 1
    return mw.group(2), lista, (mp.start(), konc)


def czytaj_sw_plik(sciezka=None):
    sciezka = sciezka or os.path.join(KORZEN, 'sw.js')
    with open(sciezka, encoding='utf-8', newline='') as f:
        return czytaj_sw(f.read())


# ---------- wynik ----------

class Wynik:
    """Zbiera błędy i uwagi, drukuje je od razu i kończy jedną linią '== nazwa: ...' (czyta ją dev/sprawdz.py)."""

    def __init__(self, nazwa):
        self.nazwa = nazwa
        self.bledy = 0
        self.uwagi = 0

    def blad(self, tekst):
        self.bledy += 1
        print(f'BŁĄD   {tekst}', flush=True)

    def uwaga(self, tekst):
        self.uwagi += 1
        print(f'UWAGA  {tekst}', flush=True)

    def info(self, tekst):
        print(f'       {tekst}', flush=True)

    def ok(self, tekst):
        print(f'OK     {tekst}', flush=True)

    def naglowek(self, tekst):
        print(f'\n-- {tekst}', flush=True)

    def zakoncz(self, dopisek=''):
        stan = 'BŁĄD' if self.bledy else 'OK'
        dop = f'; {dopisek}' if dopisek else ''
        print(f'\n== {self.nazwa}: {stan} (błędy: {self.bledy}, uwagi: {self.uwagi}{dop})', flush=True)
        return 1 if self.bledy else 0
