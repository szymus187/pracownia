#!/usr/bin/env python3
"""Powiązania między Tkaninami, Szwami i Słownikiem mody: pola w szwy.json i tkaniny.json.

  python dev/powiazania.py           sprawdza: każde id tkaniny i każde hasło słownika istnieje (inaczej błąd),
                                     a pola zgadzają się z dopasowaniem po nazwach (różnica to uwaga, bo
                                     powiązanie mogło zostać dopisane ręcznie)
  python dev/powiazania.py --pisz    zapisuje pola wyliczone z nazw (tylko pewne dopasowania); ręczne dopiski
                                     znikną, więc dopisz je po tym jeszcze raz
  --luki                             wypisuje też terminy bez pewnego dopasowania

Pola:
  szwy.json    szwy[].tkaniny_id  lista id z tkaniny.json, w kolejności z tekstu „tkaniny” (zawsze jest, może być pusta)
  szwy.json    szwy[].slownik     polskie hasło ze słownika (pole pl hasła w slownik.json), gdy jest
  tkaniny.json tkaniny[].slownik  jw.
Odwrotne kierunki (szwy przy tkaninie, karta przy haśle słownika) liczą strony same z tych pól.

Dopasowanie tylko po nazwach z danych, bez zgadywania:
  - nazwa: małe litery, bez dopisku w nawiasie, bez rodzajnika francuskiego; nazwa z przecinkami albo „X i Y”
    (np. „Zamsz i mikrozamsz”) daje kilka wariantów,
  - termin z tekstu szwu (dzielony na przecinkach, średnikach, nawiasach, „i”, „lub”, „albo”) pasuje do tkaniny,
    gdy jest równy jej nazwie po polsku albo po angielsku i pasuje dokładnie jedna tkanina; przymiotniki
    z listy PRZYMIOTNIKI (grubość, przeznaczenie) można pominąć,
  - hasło słownika pasuje do tkaniny albo szwu, gdy zgadza się nazwa polska albo jednocześnie angielska
    i francuska, i takie hasło jest dokładnie jedno. Samo id, sam dopisek w nawiasie albo jeden język to
    za mało: takie przypadki są tylko na liście luk.
"""
import argparse
import json
import os
import re
import sys
import unicodedata

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import KORZEN, Wynik, konsola_utf8  # noqa: E402

PRZYMIOTNIKI = {'cienka', 'cienki', 'cienkie', 'lekka', 'lekki', 'lekkie', 'gruba', 'gruby', 'grube', 'koszulowa'}
RX_ART = re.compile(r"^(le|la|les|l')\s*")
# Powiązania hasło słownika → karta zatwierdzone ręcznie, gdy nazwy się nie zgadzają (XII 2026).
# --pisz je zachowuje, sprawdzenie traktuje je jak dopasowanie po nazwach.
ZATWIERDZONE = {('tkaniny', 'flizelina'): 'flizelina', ('tkaniny', 'flanela'): 'flanela'}


def norm(s):
    s = unicodedata.normalize('NFC', s).replace('’', "'").lower()
    return re.sub(r'\s+', ' ', s).strip(' .;:')


def bez_nawiasow(s):
    return re.sub(r'\([^)]*\)', ' ', s)


def slug(s):
    s = unicodedata.normalize('NFD', norm(s)).replace('ł', 'l')
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def warianty(s, jezyk, i_dzieli=False):
    out = set()
    for c in bez_nawiasow(s).split(','):
        c = norm(c)
        if jezyk == 'fr':
            c = norm(re.sub(r'\s*adj$', '', RX_ART.sub('', c)))
        if not c:
            continue
        out.add(c)
        if i_dzieli and ' i ' in c:
            out.update(norm(p) for p in c.split(' i ') if norm(p))
    return out


def czytaj_slownik():
    """Hasła ze slownik.json jako wiersze [pl, en, fr, kategoria], w kolejności z pliku (tę samą czyta slownik.html)."""
    d = json.load(open(os.path.join(KORZEN, 'slownik.json'), encoding='utf-8'))
    return [[h.get(k) for k in ('pl', 'en', 'fr', 'kategoria')] for h in d['hasla']]


def cele(lista, rodzaj):
    return [{'rodzaj': rodzaj, 'id': x['id'], 'nazwa': x['pl'], 'pl': warianty(x['pl'], 'pl', True),
             'en': warianty(x['en'], 'en'), 'fr': warianty(x['fr'], 'fr'),
             'nawias': {norm(n) for w in re.findall(r'\(([^)]*)\)', x['pl']) for n in re.split(r'[,;]', w) if norm(n)}}
            for x in lista]


def terminy(tekst):
    out = []
    for kawalek in re.split(r'[,:;.()]', tekst):
        for t in re.split(r'\s+(?:i|lub|albo|oraz)\s+', kawalek):
            t = norm(t)
            if t and t not in out:
                out.append(t)
    return out


def tkaniny_szwu(szew, CT):
    """→ (lista id, luki [(termin, opis)])"""
    ids, luki = [], []
    for t in terminy(szew['tkaniny']):
        traf = [c for c in CT if t in c['pl'] or t in c['en']]
        slowa = t.split(' ')
        bez = [w for w in slowa if w not in PRZYMIOTNIKI]
        if not traf and 0 < len(bez) < len(slowa):
            k = ' '.join(bez)
            traf = [c for c in CT if k in c['pl'] or k in c['en']]
        if len(traf) == 1:
            if traf[0]['id'] not in ids:
                ids.append(traf[0]['id'])
            continue
        if len(traf) > 1:
            luki.append((t, 'kilka tkanin: ' + ', '.join(c['id'] for c in traf)))
            continue
        po_id = [c for c in CT if c['id'] == slug(t)]
        slowo = [c for c in CT if any(w.split(' ')[0] == t.split(' ')[-1] or w.startswith(t + ' ') for w in c['pl'])]
        if po_id:
            luki.append((t, f'tylko id: {po_id[0]["id"]} ({po_id[0]["nazwa"]})'))
        elif slowo:
            luki.append((t, 'niejednoznaczne: ' + ', '.join(f'{c["id"]}' for c in slowo)))
        elif len(t.split(' ')) <= 3:
            luki.append((t, 'brak w Tkaninach'))
    return ids, luki


def hasla(S, CT, CS):
    """→ ({(rodzaj, id): hasło}, luki [(hasło, opis)])"""
    przypisane, luki, zajete = {}, [], {}
    for s in S:
        pl, en, fr = warianty(s[0], 'pl'), warianty(s[1], 'en'), warianty(s[2], 'fr')
        kand = []
        for c in CT + CS:
            pola = set()
            if pl & c['pl']: pola.add('pl')
            if en & c['en']: pola.add('en')
            if fr & c['fr']: pola.add('fr')
            if c['id'] in {slug(x) for x in pl}: pola.add('id')
            if pl & c['nawias']: pola.add('pl w nawiasie')
            if pola:
                kand.append((c, pola))
        pewne = [(c, p) for c, p in kand if 'pl' in p or {'en', 'fr'} <= p]
        if len(pewne) == 1:
            c = pewne[0][0]
            klucz = (c['rodzaj'], c['id'])
            zajete.setdefault(klucz, []).append(s[0])
            przypisane[klucz] = s[0]
        elif kand:
            luki.append((s[0], '; '.join(f'{c["rodzaj"]}:{c["id"]} ({", ".join(sorted(p))})' for c, p in kand)))
    for klucz, h in zajete.items():
        if len(h) > 1:
            del przypisane[klucz]
            luki.append((' / '.join(h), f'kilka haseł do {klucz[0]}:{klucz[1]}'))
    hasla_s = {x[0] for x in S}
    ids = {(c['rodzaj'], c['id']) for c in CT + CS}
    for klucz, h in ZATWIERDZONE.items():
        if h in hasla_s and klucz in ids:
            przypisane[klucz] = h
            luki = [l for l in luki if l[0] != h]
    return przypisane, luki


def wstaw_po(d, po, klucz, wartosc):
    """Nowy słownik z kluczem zaraz po `po` (kolejność pól w JSON ma znaczenie dla czytelnej różnicy)."""
    out = {}
    for k, v in d.items():
        if k == klucz:
            continue
        out[k] = v
        if k == po and wartosc is not None:
            out[klucz] = wartosc
    return out


def zapisz_json(plik, dane, oryginal):
    tekst = json.dumps(dane, ensure_ascii=False, indent=1) + ('\n' if oryginal.endswith('\n') else '')
    with open(plik, 'w', encoding='utf-8', newline='\n') as f:
        f.write(tekst)


def main():
    konsola_utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--pisz', action='store_true')
    ap.add_argument('--luki', action='store_true')
    a = ap.parse_args()
    w = Wynik('powiazania')

    p_t, p_s = os.path.join(KORZEN, 'tkaniny.json'), os.path.join(KORZEN, 'szwy.json')
    surowe_t, surowe_s = open(p_t, encoding='utf-8').read(), open(p_s, encoding='utf-8').read()
    DT, DS = json.loads(surowe_t), json.loads(surowe_s)
    T, SZ, S = DT['tkaniny'], DS['szwy'], czytaj_slownik()
    CT, CS = cele(T, 'tkaniny'), cele(SZ, 'szwy')

    niepelne = [i for i, s in enumerate(S) if not all(isinstance(x, str) and x for x in s)]
    if niepelne:
        w.blad('slownik.json: hasło bez pl, en, fr albo kategorii (numer na liście): ' + ', '.join(map(str, niepelne)))
        return w.zakoncz('slownik.json niepełny')
    hasla_s = [s[0] for s in S]
    podwojne = sorted({h for h in hasla_s if hasla_s.count(h) > 1})
    if podwojne:
        w.blad('slownik.json: hasło powtarza się, link #haslo= nie wie, które pokazać: ' + ', '.join(podwojne))

    przypisane, luki_s = hasla(S, CT, CS)
    wyliczone_szwy = {s['id']: tkaniny_szwu(s, CT) for s in SZ}

    if a.pisz:
        DS['szwy'] = [wstaw_po(wstaw_po(s, 'tkaniny', 'tkaniny_id', wyliczone_szwy[s['id']][0]),
                               'fr', 'slownik', przypisane.get(('szwy', s['id']))) for s in SZ]
        DT['tkaniny'] = [wstaw_po(t, 'fr', 'slownik', przypisane.get(('tkaniny', t['id']))) for t in T]
        zapisz_json(p_s, DS, surowe_s)
        zapisz_json(p_t, DT, surowe_t)
        w.ok('zapisano tkaniny_id i slownik w szwy.json oraz slownik w tkaniny.json')
        T, SZ = DT['tkaniny'], DS['szwy']

    w.naglowek('Istniejące cele')
    ids_t, zle = {t['id'] for t in T}, 0
    for s in SZ:
        if not isinstance(s.get('tkaniny_id'), list):
            w.blad(f'szwy.json [{s["id"]}]: brak listy tkaniny_id (uruchom --pisz)'); zle += 1; continue
        for i in s['tkaniny_id']:
            if i not in ids_t:
                w.blad(f'szwy.json [{s["id"]}]: tkaniny_id „{i}” nie ma w tkaniny.json'); zle += 1
    for rodzaj, lista in (('tkaniny', T), ('szwy', SZ)):
        for x in lista:
            if 'slownik' in x and x['slownik'] not in hasla_s:
                w.blad(f'{rodzaj}.json [{x["id"]}]: hasła „{x["slownik"]}” nie ma w slownik.json'); zle += 1
    if not zle:
        w.ok('każde tkaniny_id jest w tkaniny.json, każde hasło jest w slownik.json')

    w.naglowek('Zgodność z dopasowaniem po nazwach')
    rozne = 0
    for s in SZ:
        if s.get('tkaniny_id') != wyliczone_szwy[s['id']][0]:
            w.uwaga(f'szwy.json [{s["id"]}]: tkaniny_id {s.get("tkaniny_id")} ≠ z nazw {wyliczone_szwy[s["id"]][0]}'); rozne += 1
    for rodzaj, lista in (('tkaniny', T), ('szwy', SZ)):
        for x in lista:
            if x.get('slownik') != przypisane.get((rodzaj, x['id'])):
                w.uwaga(f'{rodzaj}.json [{x["id"]}]: slownik „{x.get("slownik")}” ≠ z nazw „{przypisane.get((rodzaj, x["id"]))}”'); rozne += 1
    if not rozne:
        w.ok('pola są takie, jak wynika z nazw')

    n_szwy = sum(1 for s in SZ if s.get('tkaniny_id'))
    n_link = sum(len(s.get('tkaniny_id', [])) for s in SZ)
    n_tk = len({i for s in SZ for i in s.get('tkaniny_id', [])})
    hs_t = sum(1 for t in T if t.get('slownik')); hs_s = sum(1 for s in SZ if s.get('slownik'))
    w.info(f'szwy z tkaninami: {n_szwy} z {len(SZ)}, linków szew→tkanina: {n_link}, różnych tkanin: {n_tk} z {len(T)}')
    w.info(f'hasła słownika z kartą: {hs_t + hs_s} z {len(S)} (Tkaniny {hs_t}, Szwy {hs_s})')

    if a.luki:
        w.naglowek('Luki: terminy w tekście szwu bez pewnej tkaniny')
        for s in SZ:
            for t, opis in wyliczone_szwy[s['id']][1]:
                w.info(f'{s["id"]}: „{t}” → {opis}')
        w.naglowek('Luki: hasła słownika z niepewnym odpowiednikiem (nie linkowane)')
        for h, opis in luki_s:
            w.info(f'„{h}” → {opis}')
    return w.zakoncz(f'linki szew→tkanina: {n_link}, hasła słownika z kartą: {hs_t + hs_s}')


if __name__ == '__main__':
    sys.exit(main())
