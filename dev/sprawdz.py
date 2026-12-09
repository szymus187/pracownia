#!/usr/bin/env python3
"""Wszystkie sprawdzenia przed publikacją i jedno podsumowanie.

  python dev/sprawdz.py                  zbuduj_sw --check, sprawdz_linki, powiazania, prywatnosc (drzewo), test_dym (pełny)
  python dev/sprawdz.py --szybko         test_dym tylko w chromium 1180x820 + service worker
  python dev/sprawdz.py --bez-dymu       bez Playwright (kilkanaście sekund)
  python dev/sprawdz.py --historia       dodatkowo skan prywatności całej historii git
  --slowa ŚCIEŻKA                        lista zakazanych słów (domyślnie zmienna PRACOWNIA_ZAKAZANE)
  --raport PLIK.md                       zapisz pełne wyjście każdego sprawdzenia do pliku Markdown

Nic nie zmienia w repo ani w git: same odczyty. Kod wyjścia 0 = można publikować, 1 = są błędy.
"""
import argparse
import os
import re
import subprocess
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import DEV, KORZEN, konsola_utf8, stan_drzewa, zmiany_drzewa  # noqa: E402

RX_KONIEC = re.compile(r'^== (\S+): (OK|BŁĄD)\s*(?:\((.*)\))?\s*$', re.M)


def uruchom(nazwa, skrypt, argumenty):
    print(f'\n{"=" * 78}\n>> {nazwa}: python dev/{skrypt} {" ".join(argumenty)}\n{"=" * 78}', flush=True)
    env = dict(os.environ, PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1')
    t0 = time.time()
    p = subprocess.Popen([sys.executable, '-B', os.path.join(DEV, skrypt), *argumenty], cwd=KORZEN, env=env,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace')
    wyjscie = []
    for linia in p.stdout:
        print(linia, end='', flush=True)
        wyjscie.append(linia)
    kod = p.wait()
    tekst = ''.join(wyjscie)
    m = None
    for m in RX_KONIEC.finditer(tekst):
        pass
    opis = m.group(3) if m else ''
    if kod == 0:
        stan = 'OK'
    elif kod == 2 and nazwa.startswith('prywatnosc'):
        stan = 'BŁĄD'
        opis = (opis + '; ' if opis else '') + 'skan nie ruszył (lista słów)'
    else:
        stan = 'BŁĄD'
        if not m:
            opis = f'kod wyjścia {kod}, brak podsumowania (zobacz wyjście wyżej)'
    return {'nazwa': nazwa, 'polecenie': f'python dev/{skrypt} {" ".join(argumenty)}'.strip(), 'stan': stan,
            'opis': opis, 'czas': time.time() - t0, 'wyjscie': tekst, 'kod': kod}


def main():
    konsola_utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--szybko', action='store_true')
    ap.add_argument('--bez-dymu', action='store_true')
    ap.add_argument('--historia', action='store_true')
    ap.add_argument('--slowa')
    ap.add_argument('--raport')
    a = ap.parse_args()

    slowa = ['--slowa', a.slowa] if a.slowa else []
    kroki = [
        ('zbuduj_sw', 'zbuduj_sw.py', ['--check']),
        ('sprawdz_linki', 'sprawdz_linki.py', []),
        ('powiazania', 'powiazania.py', []),
        ('prywatnosc (drzewo)', 'prywatnosc.py', ['--drzewo', *slowa]),
    ]
    if a.historia:
        kroki.append(('prywatnosc (historia)', 'prywatnosc.py', ['--historia', *slowa]))
    if not a.bez_dymu:
        kroki.append(('test_dym', 'test_dym.py', ['--szybko'] if a.szybko else []))

    t0 = time.time()
    stan_przed = stan_drzewa()
    wyniki = [uruchom(*k) for k in kroki]
    zmiany = zmiany_drzewa(stan_przed, stan_drzewa())
    if a.bez_dymu:
        wyniki.append({'nazwa': 'test_dym', 'stan': 'POMINIĘTO', 'opis': '--bez-dymu', 'czas': 0, 'wyjscie': '',
                       'polecenie': '', 'kod': None})

    print(f'\n{"=" * 78}\n== PODSUMOWANIE ({time.time() - t0:.0f} s)')
    for w in wyniki:
        print(f'   {w["nazwa"]:<24} {w["stan"]:<10} {w["opis"]:<60} {w["czas"]:5.0f} s')
    if zmiany:
        print(f'\nUWAGA: śledzone pliki zmieniły się w trakcie sprawdzeń (inny agent?): {", ".join(zmiany[:12])}'
              + (' …' if len(zmiany) > 12 else '') + '. Wynik może dotyczyć stanu pośredniego: uruchom jeszcze raz.')
    zle = [w['nazwa'] for w in wyniki if w['stan'] == 'BŁĄD']
    if zle:
        print(f'\nWYNIK: NIE publikować, błędy w: {", ".join(zle)}')
    else:
        print('\nWYNIK: można publikować' + (' (bez testu dymnego)' if a.bez_dymu else ''))

    if a.raport:
        with open(a.raport, 'w', encoding='utf-8', newline='\n') as f:
            f.write(f'# Wyniki dev/sprawdz.py\n\n{time.strftime("%Y-%m-%d %H:%M")}\n\n')
            for w in wyniki:
                f.write(f'## {w["nazwa"]}: {w["stan"]}\n\n')
                if w['polecenie']:
                    f.write(f'`{w["polecenie"]}` ({w["czas"]:.0f} s)\n\n```text\n{w["wyjscie"].rstrip()}\n```\n\n')
                else:
                    f.write(f'{w["opis"]}\n\n')
        print(f'Raport: {a.raport}')
    return 1 if zle else 0


if __name__ == '__main__':
    sys.exit(main())
