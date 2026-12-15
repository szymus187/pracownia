#!/usr/bin/env python3
"""Lista PLIKI w sw.js wyliczona z plików śledzonych przez git (git ls-files).

  python dev/zbuduj_sw.py            to samo co --check: porównanie z sw.js, kod 1 przy niezgodności
  python dev/zbuduj_sw.py --pisz     przepisuje tylko PLIKI (jeden plik w wierszu); WERSJA zostaje.
                                     Tak robią gałęzie i agenci: dzięki temu gałęzie nie kłócą się o sw.js.
  python dev/zbuduj_sw.py --wydanie  przepisuje PLIKI i podbija WERSJA, gdy zmieniła się lista albo treść
                                     plików z listy od ostatniego podbicia. Tylko integrator, raz, tuż przed
                                     wypchnięciem na main (hak dev/hooks/pre-push tego pilnuje).
  --wymagaj-wersji                   przy sprawdzaniu: nieaktualna WERSJA to błąd, nie uwaga (hak pre-push)
  --sw ŚCIEŻKA                       inny plik sw.js (np. kopia do próby --pisz)

Co powinno być w PLIKI: "./", strony *.html z korzenia (bez stron demo i testowych), *.js z korzenia (bez sw.js),
*.css i *.json z korzenia, manifest, ikony/*, fonty/*.woff2, tekstury/*, instalacja/*, modele/*.glb oraz pliki
vendor/ wpisane dziś w sw.js. Nigdy pakiet/** ani obrazy z inspiracje/** (mają własną pamięć).
"""
import argparse
import fnmatch
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import KORZEN, Wynik, czytaj_sw, git, jest_demo, konsola_utf8, na_dysku, sledzone  # noqa: E402

# Grupy w kolejności zapisu przez --pisz: (komentarz, filtr na ścieżce)
GRUPY = [
    ('strony', lambda p: '/' not in p and p.endswith('.html') and not jest_demo(p)),
    ('styl i manifest', lambda p: '/' not in p and (p.endswith('.css') or p.endswith('.webmanifest'))),
    ('skrypty', lambda p: '/' not in p and p.endswith('.js') and p != 'sw.js'),
    ('dane', lambda p: '/' not in p and p.endswith('.json')),
    ('dane binarne (siatka awatara Przymierzalni)', lambda p: '/' not in p and p.endswith('.bin')),
    ('ikony', lambda p: fnmatch.fnmatchcase(p, 'ikony/*') and '/' not in p[6:]),
    ('fonty (Sofia Sans: interfejs; pozostałe to kroje wystawowe tylko w treści pracy, opcjonalne przy instalacji; DESIGN.md, „Krój pisma”)',
     lambda p: fnmatch.fnmatchcase(p, 'fonty/*.woff2') and '/' not in p[6:]),
    ('tekstury', lambda p: fnmatch.fnmatchcase(p, 'tekstury/*') and '/' not in p[9:]),
    ('instalacja', lambda p: fnmatch.fnmatchcase(p, 'instalacja/*') and '/' not in p[11:]),
    ('modele 3D Przymierzalni (manekin krawiecki i podest, glb)', lambda p: fnmatch.fnmatchcase(p, 'modele/*.glb') and '/' not in p[7:]),
    ('okucia: miniatury renderów modeli (Rysunek techniczny)', lambda p: fnmatch.fnmatchcase(p, 'okucia/*.png') and '/' not in p[7:]),
]
KOMENTARZ_VENDOR = ('biblioteki z vendor/ (lista ręczna: zostają te, które już są w sw.js); '
                    'PDF (ok. 2,4 MB) jest w pamięci od instalacji, żeby wykrój działał offline od pierwszego razu')
NIGDY = ('pakiet/', 'inspiracje/')


def ukryty(p):
    return any(cz.startswith('.') for cz in p.split('/'))


def oczekiwane(sled, obecne):
    """Lista PLIKI w kolejności grup: [(komentarz, [ścieżki])]."""
    sled = [p for p in sled if not ukryty(p) and not p.startswith(NIGDY)]
    grupy = []
    for kom, filtr in GRUPY:
        pliki = sorted((p for p in sled if filtr(p)), key=lambda p: (p != 'index.html', p))
        grupy.append((kom, pliki))
    sled_set = set(sled)
    vendor = []
    for p in obecne:
        if p.startswith('vendor/') and p in sled_set and p not in vendor:
            vendor.append(p)
    grupy.append((KOMENTARZ_VENDOR, vendor))
    return grupy


def plaska(grupy):
    return ['./'] + [p for _, pliki in grupy for p in pliki]


def zmienione_od_podbicia(lista):
    """Pliki z listy zmienione od ostatniego commita, który zmienił linię WERSJA (łącznie ze zmianami
    nie zapisanymi w commicie). Zwraca (commit, [ścieżki], czy_wersja_podbita_w_drzewie)."""
    try:
        # -m --first-parent: WERSJA podbita w commicie scalającym (konflikt w sw.js rozwiązany przy scaleniu) też się liczy
        c = git('log', '-n', '1', '-m', '--first-parent', '--format=%H', '-G', r'const WERSJA', '--', 'sw.js').strip()
    except Exception:
        return None, [], False
    if not c:
        return None, [], False
    podbita = False
    try:
        roznica = git('diff', 'HEAD', '--', 'sw.js')
        podbita = any(l.startswith('+') and 'const WERSJA' in l for l in roznica.splitlines())
    except Exception:
        pass
    sciezki = [p for p in lista if p != './']
    zmienione = []
    for i in range(0, len(sciezki), 200):
        out = git('diff', '--name-only', c, '--', *sciezki[i:i + 200])
        zmienione += [l for l in out.splitlines() if l]
    return c, zmienione, podbita


def zapis_listy(grupy, nl):
    # jeden plik w wierszu: dwie gałęzie dopisujące różne pliki scalają się bez konfliktu
    linie = ['const PLIKI = [', '  // wygenerowane przez dev/zbuduj_sw.py --pisz z plików śledzonych przez git', '  "./",']
    for kom, pliki in grupy:
        if not pliki:
            continue
        linie.append(f'  // {kom}')
        for p in pliki:
            linie.append('  "' + p.replace('\\', '\\\\').replace('"', '\\"') + '",')
    linie[-1] = linie[-1].rstrip(',')
    linie.append('];')
    return nl.join(linie)


def podbij(wersja):
    m = re.search(r'(\d+)$', wersja)
    if not m:
        return wersja + '-2'
    return wersja[:m.start()] + str(int(m.group(1)) + 1)


def main():
    konsola_utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    tryb = ap.add_mutually_exclusive_group()
    tryb.add_argument('--check', action='store_true', help='porównaj z sw.js (domyślne)')
    tryb.add_argument('--pisz', action='store_true', help='przepisz tylko PLIKI (gałęzie, agenci)')
    tryb.add_argument('--wydanie', action='store_true', help='przepisz PLIKI i podbij WERSJA (integrator, przed main)')
    ap.add_argument('--wymagaj-wersji', action='store_true', help='nieaktualna WERSJA to błąd (hak pre-push)')
    ap.add_argument('--sw', default=os.path.join(KORZEN, 'sw.js'), help='ścieżka do sw.js')
    a = ap.parse_args()

    w = Wynik('zbuduj_sw')
    with open(a.sw, encoding='utf-8', newline='') as f:
        tekst = f.read()
    wersja, obecne, (od, do) = czytaj_sw(tekst)
    sled = sledzone()
    sled_set = set(sled)
    male = {p.lower(): p for p in sled}
    grupy = oczekiwane(sled, obecne)
    nowa = plaska(grupy)

    w.naglowek(f'sw.js: WERSJA {wersja!r}, w PLIKI {len(obecne)} wpisów, powinno być {len(nowa)}')

    # 1. duplikaty: cache.addAll() odrzuca listę z powtórzonym adresem, instalacja offline pada
    widziane = set()
    for p in obecne:
        if p in widziane:
            w.blad(f'powtórzony wpis w PLIKI: {p} (cache.addAll odrzuca duplikaty, instalacja się nie uda)')
        widziane.add(p)

    # 2. wpisy, których nie ma na serwerze
    for p in obecne:
        if p == './' or p in sled_set:
            continue
        if p.lower() in male:
            w.blad(f'{p}: inna wielkość liter niż w git ({male[p.lower()]}); serwer rozróżnia wielkość liter')
        elif na_dysku(p):
            w.blad(f'{p}: jest na dysku, ale nie jest śledzony przez git (nie trafi na serwer, instalacja offline padnie)')
        else:
            w.blad(f'{p}: nie istnieje (instalacja offline padnie)')

    # 3. brakujące i nadmiarowe
    zb_obecne, zb_nowa = set(obecne), set(nowa)
    for p in nowa:
        if p not in zb_obecne:
            w.blad(f'brak w PLIKI: {p}')
    for p in obecne:
        if p not in zb_nowa and (p == './' or p in sled_set):
            powod = 'pakiet/ i obrazy inspiracji mają własną pamięć' if p.startswith(NIGDY) else 'nie pasuje do reguł listy'
            w.blad(f'nadmiarowy wpis w PLIKI: {p} ({powod})')

    # 4. vendor śledzony, ale nie w PLIKI (tylko uwaga: lista vendor jest ręczna)
    for p in sled:
        if p.startswith('vendor/') and re.search(r'\.(m?js|css|wasm|json)$', p) and p not in zb_obecne:
            w.uwaga(f'{p}: plik z vendor/ poza PLIKI; jeśli strona go ładuje, offline nie zadziała')

    # 5. treść plików z listy zmieniona bez podbicia WERSJA
    c, zmienione, podbita = zmienione_od_podbicia(nowa)
    if c and zmienione and not podbita and a.wymagaj_wersji:
        w.blad(f'od ostatniego podbicia WERSJA (commit {c[:7]}) zmieniło się {len(zmienione)} plików z PLIKI, '
               f'a WERSJA nadal {wersja!r}: uruchom python dev/zbuduj_sw.py --wydanie i zrób commit')
    elif c and zmienione and not podbita:
        w.uwaga(f'od ostatniego podbicia WERSJA (commit {c[:7]}) zmieniło się {len(zmienione)} plików z PLIKI, '
                f'a WERSJA nadal {wersja!r}: iPad nie pobierze nowej wersji. Np.: {", ".join(zmienione[:8])}'
                + (' …' if len(zmienione) > 8 else ''))
    elif c and zmienione and podbita:
        w.ok(f'WERSJA podbita w drzewie roboczym; zmienione pliki z PLIKI: {len(zmienione)}')
    elif c:
        w.ok(f'od ostatniego podbicia WERSJA (commit {c[:7]}) pliki z PLIKI bez zmian')

    lista_zgodna = zb_obecne == zb_nowa and len(obecne) == len(zb_obecne)

    if a.pisz or a.wydanie:
        nl = '\r\n' if '\r\n' in tekst else '\n'
        nowy_fragment = zapis_listy(grupy, nl)
        nowa_wersja = wersja
        if a.wydanie and (not lista_zgodna or (zmienione and not podbita)):
            nowa_wersja = podbij(wersja)
        nowy = tekst[:od] + nowy_fragment + tekst[do:]
        if nowa_wersja != wersja:
            nowy = re.sub(r"""(const\s+WERSJA\s*=\s*)(['"])[^'"]*\2""",
                          lambda m: f'{m.group(1)}{m.group(2)}{nowa_wersja}{m.group(2)}', nowy, count=1)
        if nowy == tekst:
            w.ok('sw.js bez zmian')
        else:
            with open(a.sw, 'w', encoding='utf-8', newline='') as f:
                f.write(nowy)
            w.ok(f'zapisano {a.sw}: PLIKI {len(nowa)} wpisów, WERSJA {wersja!r} -> {nowa_wersja!r}')
        if w.bledy:
            w.info(f'(--pisz: {w.bledy} niezgodności z listy wyżej poprawiono w zapisie)')
            w.bledy = 0
        return w.zakoncz()

    if lista_zgodna and not w.bledy:
        w.ok('PLIKI zgadza się z plikami śledzonymi przez git')
    return w.zakoncz()


if __name__ == '__main__':
    sys.exit(main())
