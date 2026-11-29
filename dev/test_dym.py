#!/usr/bin/env python3
"""Test dymny w Playwright: każda strona HTML śledzona przez git otwiera się bez błędów.

  python dev/test_dym.py              pełny: chromium + webkit, 1180x820 i 820x1180, jasny i ciemny, potem service worker
  python dev/test_dym.py --szybko     tylko chromium 1180x820 jasny + service worker
  --strony a.html,b.html              wybrane strony;  --bez-sw  bez części z service workerem;  --tylko-sw

Dla każdej strony: odpowiedź 200, brak pageerror i console.error, brak nieudanych żądań do własnego serwera
(404, przerwane), brak poziomego przewijania (z listą elementów, które wystają). Żądania do innych domen
są blokowane i zgłaszane jako uwaga (aplikacja ma działać offline).
Service worker (chromium): instaluje się, każdy wpis z PLIKI jest w pamięci WERSJA, a po wyłączeniu serwera
i przejściu w tryb offline każda strona z PLIKI otwiera się i przeładowuje. Brak obrazów z inspiracje/ i plików
z pakiet/ offline jest oczekiwany (nie są w PLIKI z założenia) i liczony osobno.

Serwer: własny proces http.server (dev/_serwer.py) na wolnym porcie, tylko pliki śledzone przez git,
pod /pracownia/ jak na GitHub Pages. Zawsze jest zatrzymywany, także po błędzie i Ctrl+C.
"""
import argparse
import os
import re
import subprocess
import sys
import threading
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import DEV, Wynik, czytaj_sw_plik, jest_demo, konsola_utf8, sledzone, stan_drzewa, zmiany_drzewa  # noqa: E402

WIDOKI = [(1180, 820), (820, 1180)]
SCHEMATY = [('light', 'jasny'), ('dark', 'ciemny')]
PRZEGLADARKI = ['chromium', 'webkit']
OCZEKIWANE_OFFLINE = re.compile(r'/(inspiracje|pakiet)/')

JS_PRZEWIJANIE = r'''() => {
  const de = document.documentElement, cw = de.clientWidth;
  const sw = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  if (sw <= cw + 1) return null;
  const opis = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (el.classList && el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
  const wyn = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= cw + 1) continue;
    if (getComputedStyle(el).position === 'fixed') continue;
    let p = el.parentElement, przyciete = false;
    while (p && p !== document.body && p !== de) {
      if (getComputedStyle(p).overflowX !== 'visible') { przyciete = true; break; }
      p = p.parentElement;
    }
    if (przyciete || wyn.some(w => w.el.contains(el))) continue;
    wyn.push({el, prawa: Math.round(r.right)});
    if (wyn.length >= 3) break;
  }
  return {sw, cw, el: wyn.map(w => opis(w.el) + ' (do ' + w.prawa + ' px)')};
}'''

JS_CZEKAJ_SW = r'''async (limit) => {
  const t0 = Date.now(); let widziany = false;
  while (Date.now() - t0 < limit) {
    const r = await navigator.serviceWorker.getRegistration();
    if (r) {
      if (r.active && r.active.state === 'activated') return 'activated';
      if (r.installing || r.waiting) widziany = true;
      else if (widziany && !r.active) return 'redundant';
    } else if (widziany) return 'redundant';
    await new Promise(z => setTimeout(z, 250));
  }
  return 'timeout';
}'''

JS_PAMIEC = r'''async ([wersja, pliki]) => {
  const klucze = await caches.keys();
  if (!klucze.includes(wersja)) return {klucze, brak: pliki};
  const c = await caches.open(wersja), baza = new URL('./', location.href), brak = [];
  for (const p of pliki) if (!(await c.match(new URL(p, baza).href))) brak.push(p);
  return {klucze, brak};
}'''


class Serwer:
    def __init__(self, prefiks):
        self.prefiks = prefiks
        self.proc = None
        self.log404 = []
        self.port = None

    def start(self):
        # --rodzic: serwer sam się zamknie, nawet gdy ten proces zostanie zabity bez sprzątania
        self.proc = subprocess.Popen([sys.executable, '-B', os.path.join(DEV, '_serwer.py'), '--prefiks', self.prefiks,
                                      '--rodzic', str(os.getpid())], stdin=subprocess.DEVNULL,
                                     stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding='utf-8')
        linia = self.proc.stdout.readline()
        if not linia.startswith('PORT '):
            reszta = self.proc.stderr.read() if self.proc.poll() is not None else ''
            raise RuntimeError(f'serwer testowy nie wystartował: {linia!r} {reszta[-500:]}')
        self.port = int(linia.split()[1])
        threading.Thread(target=self._czytaj_stderr, daemon=True).start()
        return f'http://127.0.0.1:{self.port}/{self.prefiks}/'

    def _czytaj_stderr(self):
        for linia in self.proc.stderr:
            if linia.startswith('404 '):
                self.log404.append((time.time(), linia[4:].strip()))

    def stop(self):
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(5)


class Zbiorczo:
    """Te same problemy z wielu konfiguracji zbiera w jedną linię."""

    def __init__(self):
        self.bledy = {}
        self.uwagi = {}
        self.oczekiwane = {}

    def dodaj(self, slownik, strona, tekst, konf):
        slownik.setdefault((strona, tekst), [])
        if konf not in slownik[(strona, tekst)]:
            slownik[(strona, tekst)].append(konf)


def otworz(kontekst, url, wlasny, zb, strona, konf, offline=False, przeladuj=False):
    page = kontekst.new_page()
    stan = {'koniec': False}

    zrodlo = re.match(r'^https?://[^/]+/', wlasny).group()

    def czy_wlasny(u):
        return u.startswith(zrodlo)   # także ścieżki spoza /pracownia/ (np. od korzenia domeny): 404

    def blad(t):
        if not stan['koniec']:
            zb.dodaj(zb.bledy, strona, t, konf)

    def on_pageerror(e):
        blad(f'pageerror: {str(e).splitlines()[0][:300]}')

    def on_console(m):
        if m.type != 'error':
            return
        if m.text.startswith('Failed to load resource'):
            return   # to samo co nieudane żądanie, które zapisujemy z adresem
        loc = m.location or {}
        gdzie = (loc.get('url') or '').replace(wlasny, '')
        blad(f'console.error: {m.text[:300]}' + (f' @ {gdzie}:{loc.get("lineNumber")}' if gdzie else ''))

    def zly_adres(u, opis, typ=None):
        if stan['koniec']:
            return
        krotki = u.replace(wlasny, '') if u.startswith(wlasny) else u
        if offline and OCZEKIWANE_OFFLINE.search('/' + krotki):
            zb.dodaj(zb.oczekiwane, strona, krotki.split('?')[0], konf)
        elif offline and typ in ('fetch', 'xhr', 'eventsource'):
            # fetch() z kodu strony bez sieci: strona musi to obsłużyć; nieobsłużony błąd i tak da pageerror
            zb.dodaj(zb.uwagi, strona, f'offline {opis} z fetch() (strona obsługuje brak sieci?): '
                     f'{re.sub(r"=[0-9]{6,}", "=…", krotki)}', konf)
        else:
            blad(f'{opis}: {krotki}')

    z_kodem = set()

    def on_requestfailed(r):
        if czy_wlasny(r.url) and r.url not in z_kodem:   # po 404 Chromium dokłada ERR_ABORTED: jedno zgłoszenie
            zly_adres(r.url, f'nieudane żądanie ({r.failure})', r.resource_type)

    def on_response(r):
        if czy_wlasny(r.url) and r.status >= 400:
            z_kodem.add(r.url)
            zly_adres(r.url, f'HTTP {r.status}')

    def on_dialog(d):
        zb.dodaj(zb.uwagi, strona, f'okno dialogowe przy otwarciu: {d.type} „{d.message[:80]}”', konf)
        d.dismiss()

    page.on('pageerror', on_pageerror)
    page.on('console', on_console)
    page.on('requestfailed', on_requestfailed)
    page.on('response', on_response)
    page.on('dialog', on_dialog)
    try:
        for krok in (('otwarcie', None), ('przeładowanie', None)) if przeladuj else (('otwarcie', None),):
            try:
                if krok[0] == 'otwarcie':
                    odp = page.goto(url, wait_until='load', timeout=30000)
                else:
                    odp = page.reload(wait_until='load', timeout=30000)
            except Exception as e:
                blad(f'{krok[0]} się nie udało: {str(e).splitlines()[0][:200]}')
                return None
            if odp is None or odp.status != 200:
                blad(f'{krok[0]}: odpowiedź {odp.status if odp else "brak"}')
            elif offline and not odp.from_service_worker:
                blad(f'{krok[0]} offline: strona nie przyszła z service workera')
            try:
                page.wait_for_load_state('networkidle', timeout=5000)
            except Exception:
                pass
            page.wait_for_timeout(250)
            if offline:
                tresc = page.evaluate('() => [document.title, (document.body && document.body.innerText || "").trim().length]')
                if not tresc[1]:
                    blad(f'{krok[0]} offline: pusta strona')
        return page.evaluate(JS_PRZEWIJANIE)
    finally:
        stan['koniec'] = True
        try:
            page.close()
        except Exception:
            pass


def blokuj_obce(kontekst, wlasny, zb, konf, strona_ref):
    def obsluga(route):
        u = route.request.url
        if u.startswith(('data:', 'blob:')):
            return route.continue_()
        zb.dodaj(zb.uwagi, strona_ref[0], f'żądanie do innej domeny (zablokowane w teście): {u[:120]}', konf)
        return route.abort()
    zrodlo = re.match(r'^https?://[^/]+/', wlasny).group()
    kontekst.route(re.compile(r'^(?!' + re.escape(zrodlo) + r')(?!data:)(?!blob:)'), obsluga)


def main():
    konsola_utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--szybko', action='store_true')
    ap.add_argument('--strony', help='lista stron po przecinku')
    ap.add_argument('--bez-sw', action='store_true')
    ap.add_argument('--tylko-sw', action='store_true')
    ap.add_argument('--przegladarki', help='np. chromium,webkit')
    ap.add_argument('--prefiks', default='pracownia')
    a = ap.parse_args()

    w = Wynik('test_dym')
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        w.blad('brak Playwright: pip install playwright && python -m playwright install chromium webkit')
        return w.zakoncz()

    sled = sledzone()
    strony = sorted(p for p in sled if '/' not in p and p.endswith('.html'))
    if a.strony:
        wybrane = [s.strip() for s in a.strony.split(',') if s.strip()]
        strony = [s for s in strony if s in wybrane]
        for s in wybrane:
            if s not in strony:
                w.uwaga(f'{s}: nie ma takiej śledzonej strony, pomijam')
    przegl = PRZEGLADARKI if not a.szybko else ['chromium']
    if a.przegladarki:
        przegl = [x.strip() for x in a.przegladarki.split(',') if x.strip()]
    widoki = WIDOKI if not a.szybko else WIDOKI[:1]
    schematy = SCHEMATY if not a.szybko else SCHEMATY[:1]
    wersja, pliki, _ = czytaj_sw_plik()

    serwer = Serwer(a.prefiks)
    zb = Zbiorczo()
    t0 = time.time()
    stan_przed = stan_drzewa()
    try:
        baza = serwer.start()
        w.naglowek(f'Serwer testowy: {baza} (tylko pliki z git), stron: {len(strony)}')
        with sync_playwright() as pw:
            if not a.tylko_sw:
                for nazwa in przegl:
                    try:
                        przegladarka = getattr(pw, nazwa).launch()
                    except Exception as e:
                        w.blad(f'{nazwa}: przeglądarka się nie uruchamia ({str(e).splitlines()[0][:200]}); '
                               f'python -m playwright install {nazwa}')
                        continue
                    try:
                        for szer, wys in widoki:
                            for schemat, schemat_pl in schematy:
                                konf = f'{nazwa} {szer}x{wys} {schemat_pl}'
                                kontekst = przegladarka.new_context(viewport={'width': szer, 'height': wys},
                                                                    color_scheme=schemat, service_workers='block',
                                                                    has_touch=True, locale='pl-PL')
                                aktualna = ['?']
                                blokuj_obce(kontekst, baza, zb, konf, aktualna)
                                przed = sum(len(v) for v in zb.bledy.values())
                                t1 = time.time()
                                for s in strony:
                                    aktualna[0] = s
                                    pw_ = otworz(kontekst, baza + s, baza, zb, s, konf)
                                    if pw_:
                                        zb.dodaj(zb.bledy, s, f'poziome przewijanie: szerokość {pw_["sw"]} px przy oknie '
                                                 f'{pw_["cw"]} px; wystaje: {", ".join(pw_["el"]) or "?"}', konf)
                                kontekst.close()
                                po = sum(len(v) for v in zb.bledy.values())
                                w.info(f'{konf}: {len(strony)} stron, {time.time() - t1:.0f} s, '
                                       f'{"bez błędów" if po == przed else f"problemów: {po - przed}"}')
                    finally:
                        przegladarka.close()

            if not a.bez_sw:
                w.naglowek(f'Service worker (chromium): instalacja, PLIKI w pamięci {wersja!r}, offline')
                przegladarka = pw.chromium.launch()
                try:
                    kontekst = przegladarka.new_context(viewport={'width': 1180, 'height': 820}, service_workers='allow',
                                                        has_touch=True, locale='pl-PL')
                    aktualna = ['index.html']
                    blokuj_obce(kontekst, baza, zb, 'service worker', aktualna)
                    strona = kontekst.new_page()
                    bledy_sw = []
                    strona.on('pageerror', lambda e: bledy_sw.append(str(e).splitlines()[0][:200]))
                    t404 = time.time()
                    strona.goto(baza + 'index.html', wait_until='load', timeout=30000)
                    stan = strona.evaluate(JS_CZEKAJ_SW, 90000)
                    if stan != 'activated':
                        braki = sorted({p for t, p in serwer.log404 if t >= t404})
                        w.blad(f'service worker się nie zainstalował (stan: {stan}); 404 w tym czasie: '
                               f'{", ".join(braki) or "brak"} — cache.addAll(PLIKI) pada, gdy brakuje choć jednego pliku')
                    else:
                        w.ok('service worker zainstalowany i aktywny')
                        wyn = strona.evaluate(JS_PAMIEC, [wersja, pliki])
                        if wyn['brak']:
                            for p in wyn['brak']:
                                w.blad(f'PLIKI: {p} nie ma w pamięci {wersja!r} po instalacji')
                        else:
                            w.ok(f'wszystkie {len(pliki)} wpisy z PLIKI są w pamięci {wersja!r} (pamięci: {", ".join(wyn["klucze"])})')
                        for e in bledy_sw:
                            w.blad(f'index.html (z service workerem): pageerror: {e}')
                        # offline: serwer zatrzymany i sieć wyłączona; strony tylko z pamięci
                        strona.wait_for_timeout(500)
                        strona.close()
                        serwer.stop()
                        kontekst.set_offline(True)
                        strony_offline = [s for s in strony if s in pliki and not jest_demo(s)]
                        przed = sum(len(v) for v in zb.bledy.values())
                        for s in strony_offline:
                            aktualna[0] = s
                            otworz(kontekst, baza + s, baza, zb, s, 'offline', offline=True, przeladuj=True)
                        po = sum(len(v) for v in zb.bledy.values())
                        if po == przed:
                            w.ok(f'offline: {len(strony_offline)} stron otwiera się i przeładowuje z pamięci')
                        else:
                            w.info(f'offline: {len(strony_offline)} stron, problemów: {po - przed}')
                        poza = [s for s in strony if s not in pliki]
                        if poza:
                            w.info(f'poza PLIKI (offline nie testowane): {", ".join(poza)}')
                    kontekst.close()
                finally:
                    przegladarka.close()
    except KeyboardInterrupt:
        w.blad('przerwano (Ctrl+C)')
    except Exception as e:
        w.blad(f'test przerwany: {type(e).__name__}: {str(e).splitlines()[0][:300] if str(e) else ""}')
    finally:
        serwer.stop()

    w.naglowek('Wyniki zbiorczo')
    zmiany = zmiany_drzewa(stan_przed, stan_drzewa())
    if zmiany:
        w.uwaga(f'drzewo zmieniło się w trakcie testu (inny agent?): {", ".join(zmiany[:12])}'
                + (' …' if len(zmiany) > 12 else '') + '. Serwer znał listę plików z początku, wynik może dotyczyć '
                'stanu pośredniego: uruchom test jeszcze raz.')
    for (s, tekst), konf in sorted(zb.bledy.items()):
        w.blad(f'{s}: {tekst}  [{", ".join(konf) if len(konf) < 8 else "wszystkie konfiguracje"}]')
    for (s, tekst), konf in sorted(zb.uwagi.items()):
        w.uwaga(f'{s}: {tekst}  [{", ".join(konf) if len(konf) < 8 else "wszystkie konfiguracje"}]')
    if zb.oczekiwane:
        ile = len(zb.oczekiwane)
        stron = sorted({s for s, _ in zb.oczekiwane})
        w.info(f'offline bez sieci zgodnie z założeniem (inspiracje/, pakiet/): {ile} plików na stronach: {", ".join(stron)}')
    if not zb.bledy and not zb.uwagi and not zmiany:
        w.ok('bez problemów')
    return w.zakoncz(f'czas {time.time() - t0:.0f} s')


if __name__ == '__main__':
    sys.exit(main())
