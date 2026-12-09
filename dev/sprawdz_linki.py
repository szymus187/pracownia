#!/usr/bin/env python3
"""Lokalne odnośniki w śledzonych plikach HTML i JS prowadzą do plików, które są w git.

  python dev/sprawdz_linki.py

Sprawdza:
  - href, src, srcset, poster, action w HTML; url() w CSS; fetch(), import, import(), new Worker(),
    importScripts(), serviceWorker.register(), new URL('…', import.meta.url | location), href/src
    przypisane w JS (także w HTML składanym w napisach). Cel musi być śledzony przez git, z tą samą
    wielkością liter (serwer ją rozróżnia). Plik tylko na dysku = błąd: na serwerze go nie będzie.
  - kafle na stronie startowej (index.html) prowadzą do istniejących stron; strony bez kafla = uwaga,
  - kotwice między stronami (np. instalacja.html#palety, narzedzia.html#wzor, formy.html#wzory):
    id/name w stronie docelowej albo zakładka obsługiwana przez skrypt (data-tab, data-t, id="tab-…"),
  - pakiet/pakiet.json: każdy "plik" jest w git, ma podany rozmiar i sha256, "instrukcja" ma kotwicę
    w instalacja.html,
  - ścieżki w plikach JSON i w manifeście.
Napisy w JS, które tylko wyglądają na ścieżki (np. 'tekstury/len.jpg' w tablicy), dają uwagę, nie błąd.
Biblioteki z vendor/: tylko statyczne import/export … from './…'.
"""
import hashlib
import html
import json
import os
import posixpath
import re
import sys
import urllib.parse
from html.parser import HTMLParser

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import KORZEN, Wynik, czytaj_sw_plik, konsola_utf8, na_dysku, sledzone, jest_demo  # noqa: E402

SCHEMAT = re.compile(r'^[a-zA-Z][a-zA-Z0-9+.-]*:')
SLOWA_PRZED_REGEXP = {'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void',
                      'throw', 'yield', 'await', 'instanceof'}


# ---------- JS: wycięcie komentarzy z zachowaniem pozycji ----------

def bez_komentarzy_js(s):
    """Zastępuje komentarze spacjami (nowe linie zostają, więc numery linii się zgadzają).
    Rozpoznaje napisy, szablony `…${…}…` i wyrażenia regularne (heurystycznie)."""
    out = list(s)
    n = len(s)
    i = 0
    stos = []          # głębokość klamer w każdym otwartym ${ … }
    w_szablonie = False
    poprz = ''         # ostatni znaczący znak albo słowo

    def zamaz(a, b):
        for k in range(a, min(b, n)):
            if out[k] != '\n':
                out[k] = ' '

    while i < n:
        if w_szablonie:
            j = i
            while j < n:
                ch = s[j]
                if ch == '\\':
                    j += 2
                    continue
                if ch == '`':
                    j += 1
                    w_szablonie = False
                    poprz = 'napis'
                    break
                if ch == '$' and j + 1 < n and s[j + 1] == '{':
                    stos.append(0)
                    j += 2
                    w_szablonie = False
                    poprz = '('
                    break
                j += 1
            else:
                w_szablonie = False
            i = j
            continue
        c = s[i]
        if c == '/' and i + 1 < n and s[i + 1] == '/':
            j = s.find('\n', i)
            j = n if j < 0 else j
            zamaz(i, j)
            i = j
            continue
        if c == '/' and i + 1 < n and s[i + 1] == '*':
            j = s.find('*/', i + 2)
            j = n if j < 0 else j + 2
            zamaz(i, j)
            i = j
            continue
        if c in '"\'':
            j = i + 1
            while j < n and s[j] != c and s[j] != '\n':
                j += 2 if s[j] == '\\' else 1
            i = j + 1
            poprz = 'napis'
            continue
        if c == '`':
            w_szablonie = True
            i += 1
            continue
        if c == '/':
            # wyrażenie regularne czy dzielenie?
            if poprz == '' or poprz in SLOWA_PRZED_REGEXP or (len(poprz) == 1 and poprz in '(,=:[!&|?{};+-*%<>~^'):
                j = i + 1
                w_klasie = False
                while j < n and s[j] != '\n':
                    if s[j] == '\\':
                        j += 2
                        continue
                    if s[j] == '[':
                        w_klasie = True
                    elif s[j] == ']':
                        w_klasie = False
                    elif s[j] == '/' and not w_klasie:
                        break
                    j += 1
                if j < n and s[j] == '/':
                    j += 1
                    while j < n and (s[j].isalpha()):
                        j += 1
                    i = j
                    poprz = 'napis'
                    continue
            poprz = '/'
            i += 1
            continue
        if c == '{' and stos:
            stos[-1] += 1
        elif c == '}' and stos:
            if stos[-1] == 0:
                stos.pop()
                w_szablonie = True
                i += 1
                continue
            stos[-1] -= 1
        if c.isalnum() or c in '_$':
            j = i
            while j < n and (s[j].isalnum() or s[j] in '_$'):
                j += 1
            poprz = s[i:j]
            i = j
            continue
        if not c.isspace():
            poprz = c
        i += 1
    return ''.join(out)


STR = r'''(?P<q>["'`])(?P<v>(?:\\.|(?!(?P=q))[^\\])*)(?P=q)'''

# (rodzaj, wzór, baza): baza 'strona' = adres strony, 'plik' = katalog samego pliku JS
WZORY_JS = [
    ('fetch', re.compile(r'\bfetch\s*\(\s*' + STR), 'strona'),
    ('new Worker', re.compile(r'\bnew\s+(?:Shared)?Worker\s*\(\s*' + STR), 'strona'),
    ('importScripts', re.compile(r'\bimportScripts\s*\(\s*' + STR), 'plik'),
    ('register', re.compile(r'\bserviceWorker\s*\.\s*register\s*\(\s*' + STR), 'strona'),
    ('import()', re.compile(r'\bimport\s*\(\s*' + STR), 'modul'),
    ('import', re.compile(r'(?:^|(?<=[;\s{}()]))(?:import|export)\s*(?:[\w$*{}\s,]*?\bfrom\s*)?' + STR), 'modul'),
    ('new URL', re.compile(r'\bnew\s+URL\s*\(\s*' + STR + r'\s*,\s*(?P<baza>[^)]*)\)'), None),
    ('location/open', re.compile(r'\b(?:location\s*\.\s*(?:assign|replace)|window\s*\.\s*open)\s*\(\s*' + STR), 'strona'),
    ('href/src', re.compile(r'\b(?:href|src|poster)\s*[:=]\s*\\?' + STR), 'strona'),
]
RX_URL_CSS = re.compile(r'''\burl\(\s*["']?(?P<v>[^"'()\s]+)["']?\s*\)''')
RX_DOWOLNY_NAPIS = re.compile(STR)
GORNE = set()   # katalogi pierwszego poziomu z plikami w git
RX_WYGLAD_SCIEZKI = re.compile(r'^(?:\./)?(?:[\w.-]+/)+[\w.-]+\.[A-Za-z0-9]{2,11}$')
RX_STRONA_HTML = re.compile(r'^[\w.-]+\.html(?:#[\w-]*)?$')


class Odn:
    __slots__ = ('zrodlo', 'linia', 'rodzaj', 'wartosc', 'baza', 'scisly', 'dynamiczny')

    def __init__(self, zrodlo, linia, rodzaj, wartosc, baza, scisly=True, dynamiczny=False):
        self.zrodlo, self.linia, self.rodzaj, self.wartosc = zrodlo, linia, rodzaj, wartosc
        self.baza, self.scisly, self.dynamiczny = baza, scisly, dynamiczny


def nr_linii(tekst, poz, start=1):
    return tekst.count('\n', 0, poz) + start


def wartosc_napisu(m, tekst):
    """(wartość, dynamiczna?) dla dopasowanego napisu: przerywa na ${ albo na doklejaniu (+)."""
    v = m.group('v')
    q = m.groupdict().get('q') or ''
    dyn = False
    if '${' in v:   # także "…" wewnątrz szablonu `…`
        v, dyn = v.split('${', 1)[0], True
    # HTML w napisie: href="x.html#' + y + '" — wartość urywa się na cudzysłowie zewnętrznym
    for znak in ('\'', '"', '`'):
        if znak != q and znak in v:
            v, dyn = v.split(znak, 1)[0], True
    if q and not dyn and re.match(r'\s*\+', tekst[m.end():m.end() + 40]):
        dyn = True
    pocz = m.start('q') if q else m.start()
    if q and re.search(r'\+\s*$', tekst[max(0, pocz - 40):pocz]):
        dyn = True
    return v.strip(), dyn


def odnosniki_js(tekst, zrodlo, baza_plik, start_linii=1, vendor=False, w_html=False):
    t = bez_komentarzy_js(tekst)
    wynik = []
    zajete = set()
    for rodzaj, rx, baza in WZORY_JS:
        if vendor and rodzaj not in ('import', 'import()', 'new URL'):
            continue
        for m in rx.finditer(t):
            v, dyn = wartosc_napisu(m, t)
            b = baza
            if rodzaj == 'new URL':
                arg = m.group('baza')
                b = 'modul' if 'import.meta.url' in arg else 'strona'
            if rodzaj in ('import', 'import()') and not v.startswith(('./', '../', '/')):
                continue   # specyfikator „gołego” pakietu: nie plik lokalny
            if vendor and rodzaj == 'new URL' and b != 'modul':
                continue
            if b == 'modul':
                b = 'strona' if w_html else 'plik'
            # skrypt w stronie: adres względem katalogu strony (strony z podkatalogu, np. proby/)
            katalog = (baza_plik if w_html else '') if b == 'strona' else baza_plik
            zajete.add(m.start('v'))
            wynik.append(Odn(zrodlo, nr_linii(t, m.start(), start_linii), rodzaj, v, katalog, True, dyn))
    if vendor:
        return wynik
    for m in RX_DOWOLNY_NAPIS.finditer(t):
        surowe = re.sub(r'\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', '${}', m.group('v'))
        # url(…) wewnątrz napisu (styl składany w JS); url(#id) to odwołanie do SVG na stronie
        for mu in RX_URL_CSS.finditer(surowe):
            u = mu.group('v')
            if u.startswith('#') or '${' in u:
                continue
            wynik.append(Odn(zrodlo, nr_linii(t, m.start(), start_linii), 'url() w napisie', u, '', True, False))
        if m.start('v') in zajete:
            continue
        # luźne napisy wyglądające na ścieżki: tylko uwaga
        v, dyn = wartosc_napisu(m, t)
        if dyn or not v or SCHEMAT.match(v):
            continue
        if (RX_WYGLAD_SCIEZKI.match(v) and v.lstrip('./').split('/')[0] in GORNE) or RX_STRONA_HTML.match(v):
            wynik.append(Odn(zrodlo, nr_linii(t, m.start(), start_linii), 'napis', v, '', False, False))
    return wynik


def odnosniki_css(tekst, zrodlo, katalog, start_linii=1):
    t = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m.group()), tekst, flags=re.S)
    out = []
    for m in re.finditer(r'''url\(\s*(["']?)(?P<v>[^"')]+)\1\s*\)''', t):
        out.append(Odn(zrodlo, nr_linii(t, m.start(), start_linii), 'url()', m.group('v').strip(), katalog))
    for m in re.finditer(r'''@import\s+(["'])(?P<v>[^"']+)\1''', t):
        out.append(Odn(zrodlo, nr_linii(t, m.start(), start_linii), '@import', m.group('v').strip(), katalog))
    return out


# ---------- HTML ----------

ATRYBUTY_URL = {'href', 'src', 'poster', 'data', 'action', 'formaction', 'xlink:href', 'background', 'manifest'}
TYPY_JS = {None, '', 'module', 'text/javascript', 'application/javascript'}


class ParserStrony(HTMLParser):
    def __init__(self, zrodlo):
        super().__init__(convert_charrefs=True)
        self.zrodlo = zrodlo
        self.odn = []
        self.kotwice = set()
        self.zakladki = set()
        self.kafle = []          # (linia, href) linków z klasą kafel
        self.linki_a = []        # (linia, href) wszystkich <a href>
        self._skrypt = None      # (typ, linia_start, [kawałki])
        self._styl = None
        self.skrypty = []        # (tekst, linia_start, typ)
        self.style = []

    def handle_starttag(self, tag, attrs):
        self._tag(tag, attrs)

    def handle_startendtag(self, tag, attrs):
        self._tag(tag, attrs, puste=True)

    def _tag(self, tag, attrs, puste=False):
        linia = self.getpos()[0]
        a = {k.lower(): (v if v is not None else '') for k, v in attrs}
        for k in ('id', 'name'):
            if a.get(k):
                self.kotwice.add(a[k])
        for k in ('data-tab', 'data-t', 'data-idz', 'aria-controls', 'data-zakladka'):
            if a.get(k):
                self.zakladki.add(a[k])
        if a.get('id', '').startswith('tab-'):
            self.zakladki.add(a['id'][4:])
        for k, v in a.items():
            if k in ATRYBUTY_URL and v.strip():
                if tag == 'a' and k == 'href':
                    self.linki_a.append((linia, v.strip()))
                    if 'kafel' in a.get('class', '').split():
                        self.kafle.append((linia, v.strip()))
                self.odn.append(Odn(self.zrodlo, linia, f'<{tag} {k}>', v.strip(), ''))
            elif k in ('srcset', 'imagesrcset') and v.strip():
                for kawalek in v.split(','):
                    u = kawalek.strip().split(' ')[0]
                    if u:
                        self.odn.append(Odn(self.zrodlo, linia, f'<{tag} {k}>', u, ''))
            elif k.startswith('on') and v.strip():
                self.skrypty.append((v, linia, 'atrybut'))
            elif k == 'style' and 'url(' in v:
                self.style.append((v, linia))
        if tag == 'script' and not puste:
            typ = (a.get('type') or '').strip().lower() or None
            if 'src' not in a:
                self._skrypt = (typ, linia, [])
        if tag == 'style' and not puste:
            self._styl = (linia, [])

    def handle_endtag(self, tag):
        if tag == 'script' and self._skrypt:
            typ, linia, kaw = self._skrypt
            if typ in TYPY_JS:
                self.skrypty.append((''.join(kaw), linia, typ or 'classic'))
            self._skrypt = None
        if tag == 'style' and self._styl:
            linia, kaw = self._styl
            self.style.append((''.join(kaw), linia))
            self._styl = None

    def handle_data(self, data):
        if self._skrypt:
            self._skrypt[2].append(data)
        elif self._styl:
            self._styl[1].append(data)


def czytaj(sciezka):
    with open(os.path.join(KORZEN, *sciezka.split('/')), encoding='utf-8', errors='replace') as f:
        return f.read()


def parsuj_strone(sciezka):
    p = ParserStrony(sciezka)
    tekst = czytaj(sciezka)
    # HTMLParser nie rozdziela zawartości <script> na encje: dane trafiają do handle_data w całości
    p.feed(tekst)
    p.close()
    katalog = posixpath.dirname(sciezka)
    for o in p.odn:
        o.baza = katalog
    for kod, linia, typ in p.skrypty:
        p.odn += odnosniki_js(kod, sciezka, katalog, linia, w_html=True)
    for css, linia in p.style:
        p.odn += odnosniki_css(css, sciezka, katalog, linia)
    # id nadawane przez skrypt z przedrostkiem: sek.id = "g-" + id, id="d${n}", setAttribute('id', 'x-' + …)
    p.dyn_prefiksy = set()
    for kod, _, _ in p.skrypty:
        for m in RX_DYN_ID.finditer(kod):
            p.dyn_prefiksy.add(next(g for g in m.groups() if g is not None))
    return p


RX_DYN_ID = re.compile(r'''\.id\s*=\s*["'`]([\w-]+)["'`]\s*\+|\bid=\\?["']([\w-]+)\$\{|'''
                       r'''setAttribute\(\s*["']id["']\s*,\s*["'`]([\w-]+)["'`]\s*\+''')


# ---------- rozwiązywanie i sprawdzanie ----------

class Sprawdzacz:
    def __init__(self):
        self.sled = sledzone()
        self.sled_set = set(self.sled)
        self.male = {p.lower(): p for p in self.sled}
        self.katalogi = set()
        for p in self.sled:
            cz = p.split('/')
            for i in range(1, len(cz)):
                self.katalogi.add('/'.join(cz[:i]))
        self.gorne = {p.split('/')[0] for p in self.sled if '/' in p}
        GORNE.update(self.gorne)
        self.strony = {}
        self.w = Wynik('sprawdz_linki')
        self.powiazane = {}   # cel -> [(zrodlo, linia)]

    def strona(self, sciezka):
        if sciezka not in self.strony:
            self.strony[sciezka] = parsuj_strone(sciezka)
        return self.strony[sciezka]

    def rozwiaz(self, o):
        """Zwraca (ścieżka|None, kotwica|None, komunikat_błędu|None, katalog?)."""
        u = html.unescape(o.wartosc).strip()
        if not u or SCHEMAT.match(u) or u.startswith('//'):
            return None, None, None, False
        kotwica = None
        if '#' in u:
            u, kotwica = u.split('#', 1)
        if '?' in u:
            u = u.split('?', 1)[0]
        if u == '':
            return o.zrodlo if o.zrodlo.endswith('.html') else None, kotwica, None, False
        if u.startswith('/'):
            return None, None, f'ścieżka od korzenia domeny ({o.wartosc}) nie zadziała na stronie projektu GitHub Pages', False
        cel = posixpath.normpath(posixpath.join(o.baza, u))
        if cel.startswith('..'):
            return None, None, f'ścieżka wychodzi poza repo ({o.wartosc})', False
        katalog = u.endswith('/') or cel == '.'
        if katalog and not o.dynamiczny and o.rodzaj != 'new URL':   # new URL('dir/', …) to baza adresów
            cel = 'index.html' if cel == '.' else cel + '/index.html'
            katalog = False
        return cel, kotwica, None, katalog

    def sprawdz(self, o):
        if o.dynamiczny:
            u = o.wartosc
            if not ('#' in u or '?' in u or u.endswith('/')):
                return   # sam początek nazwy pliku: nie da się sprawdzić
        cel, kotwica, blad, katalog = self.rozwiaz(o)
        gdzie = f'{o.zrodlo}:{o.linia} [{o.rodzaj}]'
        if blad:
            (self.w.blad if o.scisly else self.w.uwaga)(f'{gdzie} {blad}')
            return
        if cel is None:
            return
        if katalog:
            if cel.rstrip('/') not in self.katalogi and cel != '.':
                (self.w.blad if o.scisly else self.w.uwaga)(f'{gdzie} {o.wartosc}: katalog {cel} nie ma plików w git')
            return
        if cel not in self.sled_set:
            if cel.lower() in self.male:
                tekst = f'{gdzie} {o.wartosc}: inna wielkość liter niż w git ({self.male[cel.lower()]})'
            elif na_dysku(cel):
                tekst = f'{gdzie} {o.wartosc}: plik jest tylko na dysku, nie w git (na serwerze 404)'
            else:
                tekst = f'{gdzie} {o.wartosc}: nie ma takiego pliku'
            if o.scisly:
                self.w.blad(tekst)
            else:
                self.w.uwaga(tekst + ' (napis w JS wygląda na ścieżkę)')
            return
        self.powiazane.setdefault(cel, []).append((o.zrodlo, o.linia))
        if cel.endswith('.html') and jest_demo(cel) and not jest_demo(o.zrodlo):
            self.w.uwaga(f'{gdzie} {o.wartosc}: link do strony demo/testowej (takie strony nie powinny być linkowane)')
        if kotwica and cel.endswith('.html') and not o.dynamiczny:
            self.sprawdz_kotwice(gdzie, o.wartosc, cel, kotwica, o.scisly, wlasna=(cel == o.zrodlo))

    def grupy_pakietu(self):
        if not hasattr(self, '_grupy'):
            try:
                self._grupy = {wp.get('grupa') for wp in json.loads(czytaj('pakiet/pakiet.json')) if isinstance(wp, dict)}
            except Exception:
                self._grupy = set()
        return self._grupy

    def pozycje_pakietu(self):
        if not hasattr(self, '_pozycje'):
            try:
                self._pozycje = {wp.get('id') for wp in json.loads(czytaj('pakiet/pakiet.json')) if isinstance(wp, dict)}
            except Exception:
                self._pozycje = set()
        return self._pozycje

    def sprawdz_kotwice(self, gdzie, wartosc, cel, kotwica, scisly=True, wlasna=False):
        kotwica = html.unescape(kotwica)
        if not kotwica or '=' in kotwica or '&' in kotwica:
            return True   # pusta albo parametry w #… (np. #k=…)
        if cel == 'pakiet.html' and kotwica.startswith('p-') and len(kotwica) > 2:
            # pakiet.html#p-<id>: Pakiet czyta id pliku z adresu (bez elementu o tym id), id musi być w pakiet/pakiet.json
            reszta = urllib.parse.unquote(kotwica[2:])
            if reszta in self.pozycje_pakietu():
                return True
            (self.w.blad if scisly else self.w.uwaga)(f'{gdzie} {wartosc}: w pakiet/pakiet.json nie ma pliku o id "{reszta}"')
            return False
        s = self.strona(cel)
        if kotwica in s.kotwice or kotwica in s.zakladki:
            return True
        for pre in sorted(s.dyn_prefiksy, key=len, reverse=True):
            if kotwica.startswith(pre) and len(kotwica) > len(pre):
                reszta = kotwica[len(pre):]
                if cel == 'pakiet.html' and pre == 'g-':
                    # pakiet.html tworzy sekcje id="g-<grupa>" z grup w pakiet/pakiet.json
                    grupy = self.grupy_pakietu()
                    if reszta in grupy:
                        return True
                    (self.w.blad if scisly else self.w.uwaga)(
                        f'{gdzie} {wartosc}: w pakiet/pakiet.json nie ma grupy "{reszta}" (sekcja id="g-{reszta}")')
                    return False
                self.w.uwaga(f'{gdzie} {wartosc}: id="{kotwica}" tworzy skrypt w {cel} (przedrostek "{pre}"), '
                             f'nie da się sprawdzić bez uruchomienia')
                return True
        if wlasna:
            self.w.uwaga(f'{gdzie} {wartosc}: na tej stronie nie ma id="{kotwica}" (może tworzy go skrypt)')
        else:
            (self.w.blad if scisly else self.w.uwaga)(f'{gdzie} {wartosc}: w {cel} nie ma kotwicy id="{kotwica}"')
        return False


def main():
    konsola_utf8()
    s = Sprawdzacz()
    w = s.w
    strony = sorted(p for p in s.sled if p.endswith('.html'))
    skrypty = sorted(p for p in s.sled if p.endswith(('.js', '.mjs')))
    css = sorted(p for p in s.sled if p.endswith('.css'))

    w.naglowek(f'Odnośniki: {len(strony)} stron, {len(skrypty)} skryptów, {len(css)} CSS (tylko pliki w git)')
    przed = w.bledy + w.uwagi
    wszystkie = []
    for p in strony:
        wszystkie += s.strona(p).odn
    for p in skrypty:
        vendor = p.startswith('vendor/')
        wszystkie += odnosniki_js(czytaj(p), p, posixpath.dirname(p), 1, vendor=vendor)
    for p in css:
        wszystkie += odnosniki_css(czytaj(p), p, posixpath.dirname(p))
    for o in wszystkie:
        s.sprawdz(o)
    scisle = sum(1 for o in wszystkie if o.scisly)
    if w.bledy + w.uwagi == przed:
        w.ok(f'{scisle} odnośników i {len(wszystkie) - scisle} napisów-ścieżek: wszystkie cele są w git')
    else:
        w.info(f'sprawdzono {scisle} odnośników i {len(wszystkie) - scisle} napisów-ścieżek')

    # pliki z vendor/, które ładują strony, a których nie ma w PLIKI
    try:
        _, pliki_sw, _ = czytaj_sw_plik()
        for cel, skad in sorted(s.powiazane.items()):
            if cel.startswith('vendor/') and cel not in pliki_sw and not re.search(r'(LICENSE|WERSJE|\.txt|\.md)$', cel):
                z, l = skad[0]
                w.uwaga(f'{cel}: ładuje go {z}:{l}, ale nie ma go w PLIKI w sw.js (offline nie zadziała)')
    except Exception as e:
        w.uwaga(f'nie udało się przeczytać PLIKI z sw.js: {e}')

    # stare adresy „Narzędzi projektantki”: narzedzia.html przekierowuje każdą kotwicę do gospodarza (MAPA w <head>)
    w.naglowek('Przekierowania narzedzia.html#… do gospodarzy')
    if 'narzedzia.html' in s.sled_set:
        tekst = open(os.path.join(KORZEN, 'narzedzia.html'), encoding='utf-8').read()
        m = re.search(r'MAPA\s*=\s*\{(.*?)\}', tekst, re.S)
        mapa = dict(re.findall(r"(\w+)\s*:\s*'([^']+)'", m.group(1))) if m else {}
        oczekiwane = {'wzor', 'paleta', 'kalk', 'rozm', 'kol'}
        if set(mapa) != oczekiwane:
            w.blad(f'narzedzia.html: MAPA ma {sorted(mapa)}, powinna mieć {sorted(oczekiwane)}')
        zle = 0
        for k, cel_url in sorted(mapa.items()):
            o = Odn('narzedzia.html', 0, 'przekierowanie', cel_url, '')
            cel, kotwica, blad, _ = s.rozwiaz(o)
            if blad or not cel or cel not in s.sled_set:
                w.blad(f'narzedzia.html#{k} → {cel_url}: {blad or "strona nie istnieje w git"}'); zle += 1; continue
            if kotwica and not s.sprawdz_kotwice(f'narzedzia.html#{k}', cel_url, cel, kotwica):
                zle += 1
            if f'id="{k}"' not in tekst:
                w.blad(f'narzedzia.html: brak id="{k}" (stare kotwice i lista bez kotwicy)'); zle += 1
        if mapa and not zle:
            w.ok(f'{len(mapa)} starych kotwic prowadzi do zakładek gospodarzy: ' + ', '.join(f'#{k} → {v}' for k, v in sorted(mapa.items())))

    # kafle na stronie startowej
    w.naglowek('Kafle na stronie startowej (index.html)')
    if 'index.html' in s.sled_set:
        idx = s.strona('index.html')
        zle = 0
        cele = set()
        for linia, href in idx.kafle:
            o = Odn('index.html', linia, 'kafel', href, '')
            cel, kotwica, blad, _ = s.rozwiaz(o)
            if blad or not cel or cel not in s.sled_set or not cel.endswith('.html'):
                w.blad(f'index.html:{linia} kafel {href}: {blad or "strona nie istnieje w git"}')
                zle += 1
                continue
            cele.add(cel)
            if kotwica and not s.sprawdz_kotwice(f'index.html:{linia} [kafel]', href, cel, kotwica):
                zle += 1
        if not zle:
            w.ok(f'{len(idx.kafle)} kafli, wszystkie prowadzą do istniejących stron')
        linkowane = {s.rozwiaz(Odn('index.html', l, 'a', h, ''))[0] for l, h in idx.linki_a}
        for p in strony:
            if '/' in p or p == 'index.html' or jest_demo(p):
                continue
            if p not in linkowane:
                w.uwaga(f'{p}: strony nie ma w spisie na stronie startowej (brak kafla i linku)')
    else:
        w.blad('brak index.html w git')

    # pakiet.json
    w.naglowek('Pakiet (pakiet/pakiet.json)')
    if 'pakiet/pakiet.json' in s.sled_set:
        try:
            wpisy = json.loads(czytaj('pakiet/pakiet.json'))
        except ValueError as e:
            wpisy = []
            w.blad(f'pakiet/pakiet.json: niepoprawny JSON ({e})')
        przed = w.bledy + w.uwagi
        n = 0
        for wp in wpisy if isinstance(wpisy, list) else []:
            ident = wp.get('id', '?')
            plik = wp.get('plik')
            if plik:
                n += 1
                if plik not in s.sled_set:
                    stan = 'tylko na dysku, nie w git' if na_dysku(plik) else 'nie istnieje'
                    w.blad(f'pakiet.json [{ident}] plik {plik}: {stan} (pobieranie w Pakiecie nie zadziała)')
                else:
                    with open(os.path.join(KORZEN, *plik.split('/')), 'rb') as f:
                        dane = f.read()
                    if 'rozmiar' in wp and wp['rozmiar'] != len(dane):
                        w.blad(f'pakiet.json [{ident}] {plik}: rozmiar {wp["rozmiar"]}, a plik ma {len(dane)} B')
                    if wp.get('sha256') and wp['sha256'] != hashlib.sha256(dane).hexdigest():
                        w.blad(f'pakiet.json [{ident}] {plik}: sha256 się nie zgadza (pakiet.html odrzuci pobrany plik)')
            instr = wp.get('instrukcja')
            if instr and 'instalacja.html' in s.sled_set:
                s.sprawdz_kotwice(f'pakiet.json [{ident}]', f'instalacja.html#{instr}', 'instalacja.html', instr)
        if w.bledy + w.uwagi == przed:
            w.ok(f'{n} plików w pakiet.json: są w git, rozmiar i sha256 się zgadzają; kotwice w instalacja.html są')
    else:
        w.info('brak pakiet/pakiet.json w git')

    # JSON i manifest: ścieżki w danych
    w.naglowek('Ścieżki w plikach JSON i w manifeście')
    przed = w.bledy + w.uwagi
    n = 0
    for p in sorted(x for x in s.sled if x.endswith(('.json', '.webmanifest')) and not x.startswith('vendor/')):
        try:
            dane = json.loads(czytaj(p))
        except ValueError as e:
            w.blad(f'{p}: niepoprawny JSON ({e})')
            continue
        stos = [(dane, '')]
        while stos:
            x, klucz = stos.pop()
            if isinstance(x, dict):
                stos += [(v, k) for k, v in x.items()]
            elif isinstance(x, list):
                stos += [(v, klucz) for v in x]
            elif isinstance(x, str):
                v = x.strip()
                if SCHEMAT.match(v) or v.startswith('//'):
                    continue
                manifest = p.endswith('.webmanifest') and klucz in ('src', 'start_url', 'scope', 'url')
                if manifest or (RX_WYGLAD_SCIEZKI.match(v) and v.split('/')[0].lstrip('.') in s.gorne) or RX_STRONA_HTML.match(v):
                    if p == 'pakiet/pakiet.json' and klucz == 'plik':
                        continue   # sprawdzone wyżej
                    n += 1
                    s.sprawdz(Odn(p, 0, f'JSON "{klucz}"', v, ''))
    if w.bledy + w.uwagi == przed:
        w.ok(f'{n} ścieżek w JSON i manifeście: wszystkie są w git')

    return w.zakoncz()


if __name__ == '__main__':
    sys.exit(main())
