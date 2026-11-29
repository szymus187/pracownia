#!/usr/bin/env python3
"""Skan prywatności publicznego repo: zakazane słowa, ścieżki domowe i adresy e-mail.

  python dev/prywatnosc.py                 pliki śledzone przez git, treść z dysku (domyślne, --drzewo)
  python dev/prywatnosc.py --indeks        to, co jest dodane do commita (git add), np. w hooku pre-commit
  python dev/prywatnosc.py --historia      wszystkie bloby we wszystkich commitach i metadane commitów
                                           (tylko odczyt: podaje commit i ścieżkę, niczego nie przepisuje)
  python dev/prywatnosc.py --pliki A B …   dowolne pliki, np. wygenerowane, zanim trafią do git

Zakazane słowa są prywatne i nie leżą w repo: plik z --slowa ŚCIEŻKA albo ze zmiennej środowiskowej
PRACOWNIA_ZAKAZANE. Jeden wzór (wyrażenie regularne, bez rozróżniania wielkości liter) w linii, # to komentarz.
Bez listy skrypt kończy się kodem 2, chyba że podasz --tylko-ogolne.

Zawsze sprawdzane: ścieżki domowe (Windows, macOS, Linux) i adresy e-mail inne niż noreply z podpisów commitów
(oraz domeny zarezerwowane na przykłady: example.com, .test, .invalid).

Warstwy: tekst (też po rozkodowaniu \\uXXXX, &#…;, %XX), surowe bajty jako UTF-8 i UTF-16LE/BE,
PDF (metadane, XMP, tekst stron, adnotacje, linki, załączniki, obiekty), ZIP (.zip, .brush, .brushset,
.swatches: komentarz, nazwy i treść każdego pliku, binarne plisty), PSD (nazwy warstw UTF-16, XMP),
PNG (tEXt/zTXt/iTXt), JPEG (segmenty APP i COM), nazwy plików.

Znane fałszywe alarmy: dev/prywatnosc-wyjatki.txt, po jednym sha256 linii z trafieniem (skrypt je wypisuje),
opcjonalnie ze ścieżką. Dzięki temu same słowa nie trafiają do repo. W wyniku zakazane słowa są zamaskowane
(«zakazane#N», N = numer wzoru w pliku), --pokaz wyłącza maskowanie (tylko lokalnie, nie w CI).
Kody wyjścia: 0 czysto, 1 trafienia, 2 brak listy słów albo błąd.
"""
import argparse
import fnmatch
import hashlib
import html
import io
import os
import plistlib
import re
import subprocess
import sys
import time
import urllib.parse
import zipfile
import zlib

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import DEV, KORZEN, git, konsola_utf8, sledzone  # noqa: E402

try:
    import pymupdf
except ImportError:  # pragma: no cover
    try:
        import fitz as pymupdf
    except ImportError:
        pymupdf = None

MAX_ROZMIAR = 300 * 1024 * 1024
MAX_GLEBOKOSC = 5
SEP = re.compile(r'[\n\r\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]')

# ---------- wzory ogólne (zapisane tak, żeby nie pasowały same do siebie) ----------

_U = r'''[^\\/\s"'<>|*?:;,)\]}]{2,}'''          # nazwa użytkownika w ścieżce
OGOLNE_TEKST = [
    ('sciezka_win', r'(?<![A-Za-z0-9])[A-Za-z]:(?:\\{1,2}|/{1,3})(?:[Uu]sers|USERS|Documents and Settings)(?:\\{1,2}|/)' + _U),
    ('sciezka_win2', r'(?<![\w\\])\\{1,2}Users\\{1,2}' + _U),
    ('sciezka_mac', r'(?<![\w.~:/%-])/Users/' + _U),
    ('sciezka_linux', r'(?<![\w.~:/%-])/home/' + _U),
    ('email', r'(?<![\w.%+-])[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,24}(?![\w-])'),
]
# w surowych bajtach (skompresowane dane, obrazy) luźny wzór e-mail daje szum: tylko typowe domeny
OGOLNE_BAJTY = OGOLNE_TEKST[:4] + [
    ('email', r'(?<![\w.%+-])[A-Za-z0-9._-]{2,}@[A-Za-z0-9-]{2,}(?:\.[A-Za-z0-9-]{2,})*\.(?:pl|com|net|org|eu|io|de|uk|info|me|dev|app|edu|gov)(?![\w-])'),
]
ROZSZERZENIA_PLIKOW = {'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif', 'js', 'mjs', 'css', 'html', 'htm', 'json',
                       'woff', 'woff2', 'ttf', 'otf', 'pdf', 'zip', 'psd', 'txt', 'md', 'xml', 'plist'}
DOZWOLONE_EMAIL = [re.compile(x, re.I) for x in (
    r'^noreply@anthropic\.com$', r'^noreply@github\.com$', r'@users\.noreply\.github\.com$',
    r'@example\.(?:com|net|org)$', r'\.(?:example|test|invalid|localhost)$')]

TEKSTOWE = {'.html', '.htm', '.js', '.mjs', '.css', '.json', '.md', '.txt', '.webmanifest', '.svg', '.xml', '.csv',
            '.py', '.yml', '.yaml', '.toml', '.ini', '.cfg', '.sh', '.ps1', '.bat', '.gitignore', '.gitattributes',
            '.plist', '.tsv'}


class Wzory:
    def __init__(self, zakazane):
        self.zakazane = zakazane          # [(nr, wzór)]
        czesci_t, czesci_b = [], []
        for nr, w in zakazane:
            czesci_t.append(f'(?P<z{nr}>(?i:{w}))')
        czesci_b = list(czesci_t)
        for nazwa, w in OGOLNE_TEKST:
            czesci_t.append(f'(?P<{nazwa}>{w})')
        for nazwa, w in OGOLNE_BAJTY:
            czesci_b.append(f'(?P<{nazwa}>{w})')
        self.tekst = re.compile('|'.join(czesci_t))
        self.bajty = re.compile('|'.join(czesci_b))
        self.nazwy = re.compile('|'.join(czesci_t[:len(zakazane)] + [f'(?P<{n}>{w})' for n, w in OGOLNE_TEKST[:4]])) \
            if zakazane else re.compile('|'.join(f'(?P<{n}>{w})' for n, w in OGOLNE_TEKST[:4]))
        self.maska_z = [(nr, re.compile(f'(?i:{w})')) for nr, w in zakazane]
        self.maska_sc = [re.compile(w) for _, w in OGOLNE_TEKST[:4]]
        self.maska_em = re.compile(OGOLNE_TEKST[4][1])

    def maskuj(self, t):
        for nr, rx in self.maska_z:
            t = rx.sub(f'«zakazane#{nr}»', t)
        for rx in self.maska_sc:
            t = rx.sub(lambda m: re.sub(r'(Users|USERS|users|Settings|home)([\\/]{1,2})' + _U, r'\1\2«użytkownik»', m.group()), t)
        t = self.maska_em.sub(lambda m: '«…»@' + m.group().split('@', 1)[1], t)
        return t


def email_dozwolony(adres):
    adres = adres.strip('.')
    domena = adres.rsplit('@', 1)[-1]
    tld = domena.rsplit('.', 1)[-1].lower()
    if tld in ROZSZERZENIA_PLIKOW:
        return True       # np. ikona@2x.png
    return any(rx.search(adres) for rx in DOZWOLONE_EMAIL)


# ---------- trafienia ----------

class Trafienie:
    __slots__ = ('gdzie', 'warstwa', 'linia', 'wzor', 'segment', 'start', 'koniec', 'sha')

    def __init__(self, gdzie, warstwa, linia, wzor, segment, start, koniec):
        self.gdzie, self.warstwa, self.linia, self.wzor = gdzie, warstwa, linia, wzor
        self.segment, self.start, self.koniec = segment, start, koniec
        self.sha = hashlib.sha256(segment.strip().encode('utf-8', errors='replace')).hexdigest()

    def plik(self):
        return self.gdzie.split('!', 1)[0]


def _nazwa_wzoru(m):
    g = m.lastgroup or '?'
    return f'zakazane#{g[1:]}' if g.startswith('z') and g[1:].isdigit() else g


def _odfiltruj(m):
    g = m.lastgroup or ''
    if g == 'email' and email_dozwolony(m.group()):
        return False
    return True


RX_ESCAPE = re.compile(r'\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\}|\\x[0-9a-fA-F]{2}|&#\d+;|&#[xX][0-9a-fA-F]+;|&[A-Za-z]+;|%[0-9A-Fa-f]{2}')


def rozkoduj(t):
    """Wersja tekstu z rozwiniętymi \\uXXXX, \\xHH, encjami HTML i %XX (żeby nie przeszło np. miko\\u0142aj)."""
    def u(m):
        s = m.group()
        try:
            if s.startswith('\\u{'):
                return chr(int(s[3:-1], 16))
            if s.startswith('\\u') or s.startswith('\\x'):
                return chr(int(s[2:], 16))
        except ValueError:
            return s
        return s
    t2 = re.sub(r'\\u\{[0-9a-fA-F]+\}|\\u[0-9a-fA-F]{4}|\\x[0-9a-fA-F]{2}', u, t)
    t2 = html.unescape(t2)
    if '%' in t2:
        t2 = urllib.parse.unquote(t2, errors='replace')
    return t2


def skan_tekstu(tekst, gdzie, warstwa, wz, rx=None, linie=True):
    rx = rx or wz.tekst
    out = []
    for m in rx.finditer(tekst):
        if not _odfiltruj(m):
            continue
        a = tekst.rfind('\n', 0, m.start()) + 1
        b = tekst.find('\n', m.end())
        b = len(tekst) if b < 0 else b
        nr = tekst.count('\n', 0, m.start()) + 1 if linie else None
        out.append(Trafienie(gdzie, warstwa, nr, _nazwa_wzoru(m), tekst[a:b], m.start() - a, m.end() - a))
    # druga runda po rozkodowaniu, tylko dla linii z sekwencjami ucieczki
    if RX_ESCAPE.search(tekst):
        juz = {(t.linia, t.wzor) for t in out}
        for nr, linia in enumerate(tekst.split('\n'), 1):
            if not RX_ESCAPE.search(linia):
                continue
            r = rozkoduj(linia)
            if r == linia:
                continue
            for m in rx.finditer(r):
                if not _odfiltruj(m):
                    continue
                klucz = (nr if linie else None, _nazwa_wzoru(m))
                if klucz in juz:
                    continue
                juz.add(klucz)
                out.append(Trafienie(gdzie, warstwa + ' po rozkodowaniu', nr if linie else None, _nazwa_wzoru(m),
                                     linia, 0, min(len(linia), 80)))
    return out


def skan_bajtow(b, gdzie, wz, warstwa='bajty', utf16=True):
    out, juz, utf16_poz = [], set(), {}
    kodowania = (('utf-8', 0), ('utf-16-le', 0), ('utf-16-le', 1), ('utf-16-be', 0), ('utf-16-be', 1))
    for kod, przes in kodowania if utf16 else kodowania[:1]:
        if kod == 'utf-8':
            t = b.decode('utf-8', errors='replace')
        else:
            t = b[przes:].decode(kod, errors='replace')
        for m in wz.bajty.finditer(t):
            if not _odfiltruj(m):
                continue
            sa = SEP.search(t[max(0, m.start() - 200):m.start()][::-1])
            a = m.start() - (sa.start() if sa else min(200, m.start()))
            sb = SEP.search(t, m.end(), min(len(t), m.end() + 200))
            e = sb.start() if sb else min(len(t), m.end() + 200)
            seg = t[a:e]
            klucz = (_nazwa_wzoru(m), seg)
            if klucz in juz:
                continue
            if kod != 'utf-8':
                # ten sam tekst UTF-16LE czytany jako BE z przesunięciem o bajt: jedno trafienie, nie dwa
                bajt = przes + 2 * m.start()
                pozycje = utf16_poz.setdefault((_nazwa_wzoru(m), m.group().lower()), [])
                if any(abs(bajt - x) <= 2 for x in pozycje):
                    continue
                pozycje.append(bajt)
            juz.add(klucz)
            et = f'{warstwa} {kod}' + (f'+{przes}' if kod != 'utf-8' else '')
            out.append(Trafienie(gdzie, et, None, _nazwa_wzoru(m), seg, m.start() - a, m.end() - a))
    return out


def skan_nazwy(nazwa, gdzie, wz):
    out = []
    for m in wz.nazwy.finditer(nazwa):
        out.append(Trafienie(gdzie, 'nazwa pliku', None, _nazwa_wzoru(m), nazwa, m.start(), m.end()))
    return out


# ---------- formaty ----------

def czy_tekst(b, nazwa):
    if b[:2] in (b'\xff\xfe', b'\xfe\xff'):
        try:
            return b.decode('utf-16')
        except UnicodeDecodeError:
            return None
    if b'\x00' in b[:8192]:
        return None
    try:
        t = b.decode('utf-8')
    except UnicodeDecodeError:
        if os.path.splitext(nazwa)[1].lower() in TEKSTOWE:
            return b.decode('utf-8', errors='replace')
        return None
    return t.lstrip('\ufeff')


def skan_pdf(b, gdzie, wz, uwagi):
    out = []
    if pymupdf is None:
        uwagi.append(f'{gdzie}: brak pymupdf, PDF sprawdzony tylko jako surowe bajty')
        return skan_bajtow(b, gdzie, wz)
    try:
        d = pymupdf.open(stream=b, filetype='pdf')
    except Exception as e:
        uwagi.append(f'{gdzie}: PDF nie otwiera się ({e}), tylko surowe bajty')
        return skan_bajtow(b, gdzie, wz)
    with d:
        for k, v in (d.metadata or {}).items():
            if v:
                out += skan_tekstu(str(v), gdzie, f'PDF metadane {k}', wz, linie=False)
        try:
            xmp = d.get_xml_metadata()
            if xmp:
                out += skan_tekstu(xmp, gdzie, 'PDF XMP', wz)
        except Exception:
            pass
        for i, p in enumerate(d):
            out += skan_tekstu(p.get_text(), gdzie, f'PDF tekst s.{i + 1}', wz)
            try:
                for a in p.annots() or []:
                    info = a.info or {}
                    t = '\n'.join(str(v) for v in info.values() if v)
                    if t:
                        out += skan_tekstu(t, gdzie, f'PDF adnotacja s.{i + 1}', wz)
            except Exception:
                pass
            try:
                for ln in p.get_links():
                    t = '\n'.join(str(ln.get(k)) for k in ('uri', 'file') if ln.get(k))
                    if t:
                        out += skan_tekstu(t, gdzie, f'PDF link s.{i + 1}', wz)
            except Exception:
                pass
            try:
                for wd in p.widgets() or []:
                    t = '\n'.join(str(x) for x in (wd.field_name, wd.field_value, wd.field_label) if x)
                    if t:
                        out += skan_tekstu(t, gdzie, f'PDF pole formularza s.{i + 1}', wz)
            except Exception:
                pass
        try:
            toc = '\n'.join(str(x[1]) for x in d.get_toc(simple=True))
            if toc:
                out += skan_tekstu(toc, gdzie, 'PDF zakładki', wz)
        except Exception:
            pass
        try:
            for n in d.embfile_names():
                out += skan_nazwy(n, f'{gdzie}!{n}', wz)
                out += skan_danych(d.embfile_get(n), f'{gdzie}!{n}', wz, uwagi, 1)
        except Exception:
            pass
        # słowniki obiektów (np. /Author, /URI) i strumienie poza obrazami i fontami
        try:
            for x in range(1, d.xref_length()):
                try:
                    obj = d.xref_object(x, compressed=False)
                except Exception:
                    continue
                # napisy UTF-16 zapisane szesnastkowo: <FEFF…>
                obj_t = re.sub(r'<(FEFF(?:[0-9A-Fa-f]{4})+)>',
                               lambda m: '(' + bytes.fromhex(m.group(1)[4:]).decode('utf-16-be', 'replace') + ')', obj)
                out += skan_tekstu(obj_t, gdzie, f'PDF obiekt {x}', wz, rx=wz.bajty, linie=False)
                if d.xref_is_stream(x) and not re.search(r'/Subtype\s*/Image|/FontFile|/Length1|/Subtype\s*/(Type1C|CIDFontType0C|OpenType)', obj):
                    try:
                        s = d.xref_stream(x)
                    except Exception:
                        s = None
                    if s:
                        out += skan_bajtow(s, gdzie, wz, warstwa=f'PDF strumień {x}', utf16=False)
        except Exception:
            pass
    return out


def skan_zip(b, gdzie, wz, uwagi, gl):
    out = []
    try:
        z = zipfile.ZipFile(io.BytesIO(b))
    except zipfile.BadZipFile:
        return None
    with z:
        if z.comment:
            out += skan_tekstu(z.comment.decode('utf-8', errors='replace'), gdzie, 'ZIP komentarz', wz)
        for info in z.infolist():
            n = info.filename
            out += skan_nazwy(n, f'{gdzie}!{n}', wz)
            if info.is_dir():
                continue
            if info.file_size > MAX_ROZMIAR:
                uwagi.append(f'{gdzie}!{n}: plik w ZIP większy niż {MAX_ROZMIAR >> 20} MB, pominięty')
                continue
            try:
                dane = z.read(info)
            except Exception as e:
                uwagi.append(f'{gdzie}!{n}: nie da się rozpakować ({e})')
                continue
            out += skan_danych(dane, f'{gdzie}!{n}', wz, uwagi, gl + 1)
    return out


def _napisy_plist(x, acc, bajty):
    if isinstance(x, dict):
        for k, v in x.items():
            acc.append(str(k))
            _napisy_plist(v, acc, bajty)
    elif isinstance(x, (list, tuple)):
        for v in x:
            _napisy_plist(v, acc, bajty)
    elif isinstance(x, str):
        acc.append(x)
    elif isinstance(x, (bytes, bytearray)):
        bajty.append(bytes(x))
    elif isinstance(x, plistlib.UID):
        pass


def skan_plist(b, gdzie, wz, uwagi, gl):
    try:
        p = plistlib.loads(b)
    except Exception:
        return None
    napisy, bajty = [], []
    _napisy_plist(p, napisy, bajty)
    out = skan_tekstu('\n'.join(napisy), gdzie, 'plist', wz)
    for i, x in enumerate(bajty):
        if len(x) >= 8:
            out += skan_danych(x, f'{gdzie}#dane{i}', wz, uwagi, gl + 1)
    return out


def psd_bez_pikseli(b):
    """PSD bez danych obrazu (kanały warstw i obraz złożony): nagłówek, zasoby (XMP, IPTC), rekordy warstw
    z nazwami i dodatkowe informacje. None, gdy struktura się nie zgadza (wtedy skan całego pliku)."""
    try:
        def liczba(i, n):
            return int.from_bytes(b[i:i + n], 'big')
        psb = liczba(4, 2) == 2
        L = 8 if psb else 4
        i = 26
        i += 4 + liczba(i, 4)                                   # tryb koloru
        dl_zas = liczba(i, 4)
        zasoby = b[i + 4:i + 4 + dl_zas]
        i += 4 + dl_zas
        dl_lm = liczba(i, L)
        lm_pocz, lm_kon = i + L, i + L + dl_lm
        czesci = [b[:26], zasoby]
        if dl_lm:
            dl_li = liczba(lm_pocz, L)
            li_pocz, li_kon = lm_pocz + L, lm_pocz + L + dl_li
            if dl_li:
                j = li_pocz
                ile = abs(int.from_bytes(b[j:j + 2], 'big', signed=True))
                j += 2
                rek_pocz = j
                for _ in range(ile):
                    j += 16
                    kan = liczba(j, 2)
                    j += 2 + kan * (2 + L) + 12
                    j += 4 + liczba(j, 4)
                    if j > li_kon:
                        return None
                czesci.append(b[rek_pocz:j])
            if li_kon > lm_kon:
                return None
            czesci.append(b[li_kon:lm_kon])
        if lm_kon > len(b):
            return None
        return b'\n'.join(czesci)
    except Exception:
        return None


def skan_psd(b, gdzie, wz):
    out, nazwy = [], []
    for m in re.finditer(rb'8B(?:IM|64)luni', b):
        i = m.end()
        try:
            dl = int.from_bytes(b[i:i + 4], 'big')
            ile = int.from_bytes(b[i + 4:i + 8], 'big')
            if 0 < ile <= 2048 and ile * 2 + 4 <= dl:
                nazwy.append(b[i + 8:i + 8 + ile * 2].decode('utf-16-be', errors='replace'))
        except Exception:
            pass
    if nazwy:
        out += skan_tekstu('\n'.join(nazwy), gdzie, 'PSD nazwy warstw', wz)
    for m in re.finditer(rb'<x:xmpmeta.*?</x:xmpmeta>', b, re.S):
        out += skan_tekstu(m.group().decode('utf-8', errors='replace'), gdzie, 'PSD XMP', wz)
    bez = psd_bez_pikseli(b)
    return out + (skan_bajtow(bez, gdzie, wz, warstwa='PSD bez pikseli') if bez is not None else skan_bajtow(b, gdzie, wz))


def skan_png(b, gdzie, wz):
    out, reszta, i = [], [], 8
    teksty = []
    while i + 8 <= len(b):
        dl = int.from_bytes(b[i:i + 4], 'big')
        typ = b[i + 4:i + 8]
        dane = b[i + 8:i + 8 + dl]
        i += 12 + dl
        if typ == b'IDAT':
            continue
        try:
            if typ == b'tEXt':
                teksty.append(dane.replace(b'\0', b'\n').decode('latin-1'))
            elif typ == b'zTXt':
                k, _, r = dane.partition(b'\0')
                teksty.append(k.decode('latin-1') + '\n' + zlib.decompress(r[1:]).decode('latin-1'))
            elif typ == b'iTXt':
                k, _, r = dane.partition(b'\0')
                flaga, r = r[0], r[2:]
                jez, _, r = r.partition(b'\0')
                tl, _, r = r.partition(b'\0')
                tekst = zlib.decompress(r) if flaga else r
                teksty.append('\n'.join((k.decode('latin-1'), tl.decode('utf-8', 'replace'), tekst.decode('utf-8', 'replace'))))
            else:
                reszta.append(dane)
        except Exception:
            reszta.append(dane)
        if typ == b'IEND':
            break
    if teksty:
        out += skan_tekstu('\n'.join(teksty), gdzie, 'PNG tekst', wz)
    if reszta:
        out += skan_bajtow(b'\n'.join(reszta), gdzie, wz, warstwa='PNG bloki')
    return out


def skan_jpeg(b, gdzie, wz):
    segmenty, i = [], 2
    try:
        while i + 4 <= len(b) and b[i] == 0xFF:
            znacznik = b[i + 1]
            if znacznik in (0xD8, 0x01, 0xFF) or 0xD0 <= znacznik <= 0xD7:
                i += 2 if znacznik != 0xFF else 1
                continue
            if znacznik in (0xDA, 0xD9):
                break
            dl = int.from_bytes(b[i + 2:i + 4], 'big')
            if 0xE0 <= znacznik <= 0xEF or znacznik == 0xFE:
                segmenty.append(b[i + 4:i + 2 + dl])
            i += 2 + dl
    except Exception:
        return skan_bajtow(b, gdzie, wz)
    if not segmenty:
        return []
    return skan_bajtow(b'\n'.join(segmenty), gdzie, wz, warstwa='JPEG metadane')


def skan_danych(b, gdzie, wz, uwagi, gl=0):
    if gl > MAX_GLEBOKOSC:
        uwagi.append(f'{gdzie}: za głęboko zagnieżdżone, pominięte')
        return []
    if b[:5] == b'%PDF-' or (b[:1024].find(b'%PDF-') >= 0 and gdzie.lower().endswith('.pdf')):
        return skan_pdf(b, gdzie, wz, uwagi)
    if b[:4] in (b'PK\x03\x04', b'PK\x05\x06'):
        r = skan_zip(b, gdzie, wz, uwagi, gl)
        if r is not None:
            return r
    if b[:6] == b'bplist' or (b[:5] == b'<?xml' and b'<plist' in b[:400]):
        r = skan_plist(b, gdzie, wz, uwagi, gl)
        if r is not None:
            return r + (skan_tekstu(b.decode('utf-8', 'replace'), gdzie, 'tekst', wz) if b[:1] == b'<' else [])
    if b[:4] == b'8BPS':
        return skan_psd(b, gdzie, wz)
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return skan_png(b, gdzie, wz)
    if b[:3] == b'\xff\xd8\xff':
        return skan_jpeg(b, gdzie, wz)
    t = czy_tekst(b, gdzie.rsplit('!', 1)[-1])
    if t is not None:
        return skan_tekstu(t, gdzie, 'tekst', wz)
    return skan_bajtow(b, gdzie, wz)


# ---------- źródła ----------

def czytaj_bloby(shas):
    """Treść blobów przez jedno 'git cat-file --batch'. Zwraca generator (sha, bajty)."""
    p = subprocess.Popen(['git', '-C', KORZEN, 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    try:
        for sha in shas:
            p.stdin.write(sha.encode() + b'\n')
            p.stdin.flush()
            naglowek = p.stdout.readline().split()
            if len(naglowek) < 3 or naglowek[1] == b'missing':
                yield sha, None
                continue
            dl = int(naglowek[2])
            dane = p.stdout.read(dl)
            p.stdout.read(1)
            yield sha, dane
    finally:
        p.stdin.close()
        p.wait()


def wczytaj_slowa(sciezka):
    wzory = []
    with open(sciezka, encoding='utf-8') as f:
        for nr, linia in enumerate(f, 1):
            linia = linia.strip()
            if not linia or linia.startswith('#'):
                continue
            re.compile(linia)
            wzory.append((len(wzory) + 1, linia))
    return wzory


def wczytaj_wyjatki(sciezka):
    w = []
    if not os.path.isfile(sciezka):
        return w
    with open(sciezka, encoding='utf-8') as f:
        for linia in f:
            linia = linia.split('#', 1)[0].strip()
            if not linia:
                continue
            cz = linia.split()
            if re.fullmatch(r'[0-9a-f]{64}', cz[0]):
                w.append((cz[0], cz[1] if len(cz) > 1 else None))
    return w


def wyjatek(t, wyjatki, sciezka=None):
    p = sciezka or t.plik()
    return any(sha == t.sha and (wz is None or fnmatch.fnmatchcase(p, wz)) for sha, wz in wyjatki)


def pokaz(t, wz, jawnie, dopisek=''):
    seg = t.segment
    a, b = max(0, t.start - 60), min(len(seg), t.koniec + 60)
    kontekst = ('…' if a else '') + seg[a:b].strip() + ('…' if b < len(seg) else '')
    gdzie = t.gdzie
    if not jawnie:
        kontekst = wz.maskuj(kontekst)
        gdzie = wz.maskuj(gdzie)
    kontekst = ''.join(c if c.isprintable() else '·' for c in kontekst)
    linia = f', linia {t.linia}' if t.linia else ''
    print(f'BŁĄD   {gdzie} [{t.warstwa}{linia}] {t.wzor}: {kontekst}{dopisek}\n       sha256 linii: {t.sha}', flush=True)


def main():
    konsola_utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    tryb = ap.add_mutually_exclusive_group()
    tryb.add_argument('--drzewo', action='store_true', help='pliki śledzone, treść z dysku (domyślne)')
    tryb.add_argument('--indeks', action='store_true', help='treść dodana do indeksu (pre-commit)')
    tryb.add_argument('--historia', action='store_true', help='wszystkie bloby we wszystkich commitach')
    tryb.add_argument('--pliki', nargs='+', metavar='PLIK', help='podane pliki')
    ap.add_argument('--slowa', help='plik z zakazanymi wzorami (domyślnie zmienna PRACOWNIA_ZAKAZANE)')
    ap.add_argument('--tylko-ogolne', action='store_true', help='bez listy słów: tylko ścieżki i e-maile')
    ap.add_argument('--wyjatki', default=os.path.join(DEV, 'prywatnosc-wyjatki.txt'))
    ap.add_argument('--pokaz', action='store_true', help='nie maskuj trafień (tylko lokalnie)')
    a = ap.parse_args()

    sciezka_slow = a.slowa or os.environ.get('PRACOWNIA_ZAKAZANE')
    zakazane = []
    if sciezka_slow:
        try:
            zakazane = wczytaj_slowa(sciezka_slow)
        except (OSError, re.error) as e:
            print(f'BŁĄD   nie da się wczytać listy zakazanych słów ({type(e).__name__}: {e})')
            print('\n== prywatnosc: BŁĄD (lista słów)')
            return 2
    elif not a.tylko_ogolne:
        print('BŁĄD   brak listy zakazanych słów: podaj --slowa ŚCIEŻKA albo ustaw PRACOWNIA_ZAKAZANE '
              '(albo świadomie --tylko-ogolne)')
        print('\n== prywatnosc: BŁĄD (brak listy słów)')
        return 2
    wz = Wzory(zakazane)
    wyjatki = wczytaj_wyjatki(a.wyjatki)
    uwagi = []
    trafienia = []
    pominiete = 0
    t0 = time.time()
    juz = set()

    def zglos(t, dop=''):
        klucz = (t.gdzie, t.warstwa, t.linia, t.wzor, t.sha)
        if klucz in juz:
            return
        juz.add(klucz)
        trafienia.append(t)
        pokaz(t, wz, a.pokaz, dop)

    tryb_nazwa = 'historia' if a.historia else 'indeks' if a.indeks else 'pliki' if a.pliki else 'drzewo'
    print(f'-- Skan prywatności ({tryb_nazwa}): {len(zakazane)} zakazanych wzorów, ścieżki domowe, e-maile; '
          f'wyjątków: {len(wyjatki)}', flush=True)

    if a.historia:
        commity = [c for c in git('rev-list', '--all').split() if c]
        wystapienia = {}     # blob -> [(commit, ścieżka)]
        for c in commity:
            out = git('ls-tree', '-r', '-z', c, tekst=False)
            for wpis in out.split(b'\0'):
                if not wpis:
                    continue
                meta, sciezka = wpis.split(b'\t', 1)
                _, typ, sha = meta.split()
                if typ == b'blob':
                    wystapienia.setdefault(sha.decode(), []).append((c, sciezka.decode('utf-8', 'replace')))
        head = set()
        try:
            out = git('ls-tree', '-r', '-z', 'HEAD', tekst=False)
            head = {w.split(b'\t', 1)[1].decode('utf-8', 'replace') + '@' + w.split()[2].decode() for w in out.split(b'\0') if w}
        except Exception:
            pass
        kolejnosc = {c: i for i, c in enumerate(reversed(commity))}   # 0 = najstarszy
        sciezki = sorted({p for l in wystapienia.values() for _, p in l})
        for p in sciezki:
            for t in skan_nazwy(p, p, wz):
                if wyjatek(t, wyjatki, p):
                    pominiete += 1
                else:
                    zglos(t)
        print(f'       {len(commity)} commitów, {len(wystapienia)} różnych blobów', flush=True)
        for sha, dane in czytaj_bloby(list(wystapienia)):
            if dane is None:
                continue
            gdzie_lista = sorted(wystapienia[sha], key=lambda x: kolejnosc.get(x[0], 0))
            pierwszy_c, pierwsza_p = gdzie_lista[0]
            for t in skan_danych(dane, pierwsza_p, wz, uwagi):
                if wyjatek(t, wyjatki, pierwsza_p):
                    pominiete += 1
                    continue
                w_head = any(f'{p}@{sha}' in head for _, p in gdzie_lista)
                sciezki_bloba = sorted({p for _, p in gdzie_lista})
                dop = (f'\n       blob {sha[:10]} od commita {pierwszy_c[:7]}, w {len({c for c, _ in gdzie_lista})} commitach'
                       f'{", nadal w HEAD" if w_head else ", już nie ma go w HEAD"}'
                       + (f'; ścieżki: {", ".join(sciezki_bloba)}' if len(sciezki_bloba) > 1 else ''))
                zglos(t, dop)
        # metadane commitów: autor, committer, opis
        log = git('log', '--all', '--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x1e')
        meta_traf = {}
        for rek in log.split('\x1e'):
            pola = rek.strip('\n').split('\x00')
            if len(pola) < 6:
                continue
            c = pola[0]
            for nazwa, wartosc in (('autor', pola[1]), ('e-mail autora', pola[2]), ('committer', pola[3]),
                                   ('e-mail committera', pola[4]), ('opis', pola[5])):
                for t in skan_tekstu(wartosc, f'commit {c[:7]}', nazwa, wz):
                    if wyjatek(t, wyjatki, f'commit:{c}'):
                        pominiete += 1
                        continue
                    klucz = (nazwa, t.sha)
                    if klucz not in meta_traf:
                        meta_traf[klucz] = (t, [], [])
                    if c[:7] not in meta_traf[klucz][1]:
                        meta_traf[klucz][1].append(c[:7])
                    if t.wzor not in meta_traf[klucz][2]:
                        meta_traf[klucz][2].append(t.wzor)
        for (nazwa, _), (t, lista, wzory) in meta_traf.items():
            t.wzor = ', '.join(wzory)
            t.gdzie = f'commit {lista[-1]}' + (f' (i {len(lista) - 1} innych, do {lista[0]})' if len(lista) > 1 else '')
            zglos(t, '\n       (metadane commita: zmiana wymaga przepisania historii, tu tylko raport)')
    else:
        if a.pliki:
            korzen = os.path.normcase(os.path.realpath(KORZEN))
            zrodla = []
            for p in a.pliki:
                pelna = os.path.normcase(os.path.realpath(p))
                if pelna.startswith(korzen + os.sep):
                    zrodla.append((os.path.relpath(pelna, korzen).replace('\\', '/'), p))
                else:
                    # plik spoza repo: w wyniku i w skanie nazwy tylko nazwa pliku, nie ścieżka z dysku
                    zrodla.append(('(spoza repo)/' + os.path.basename(p), p))
            dane_iter = ((g, open(p, 'rb').read()) for g, p in zrodla)
            liczba = len(zrodla)
        elif a.indeks:
            # tylko pliki dodane lub zmienione w indeksie względem HEAD (to, co wejdzie do commita)
            try:
                zmienione = set(git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').split('\0')) - {''}
            except Exception:
                zmienione = None   # brak HEAD: pierwszy commit, sprawdzamy wszystko
            wpisy = []
            for w in git('ls-files', '-s', '-z', tekst=False).split(b'\0'):
                if w:
                    meta, sciezka = w.split(b'\t', 1)
                    sciezka = sciezka.decode('utf-8', 'replace')
                    if zmienione is None or sciezka in zmienione:
                        wpisy.append((meta.split()[1].decode(), sciezka))
            mapa = {}
            for sha, p in wpisy:
                mapa.setdefault(sha, []).append(p)
            dane_iter = ((p, dane) for sha, dane in czytaj_bloby(list(mapa)) if dane is not None for p in mapa[sha])
            liczba = len(wpisy)
        else:
            pliki = [p for p in sledzone() if os.path.isfile(os.path.join(KORZEN, *p.split('/')))]
            dane_iter = ((p, open(os.path.join(KORZEN, *p.split('/')), 'rb').read()) for p in pliki)
            liczba = len(pliki)
        print(f'       plików: {liczba}', flush=True)
        for gdzie, dane in dane_iter:
            for t in skan_nazwy(gdzie, gdzie, wz) + skan_danych(dane, gdzie, wz, uwagi):
                if wyjatek(t, wyjatki):
                    pominiete += 1
                    continue
                zglos(t)

    for u in uwagi:
        print(f'UWAGA  {u}')
    print(f'       pominięte jako znane wyjątki: {pominiete}; czas {time.time() - t0:.0f} s')
    stan = 'BŁĄD' if trafienia else 'OK'
    braki = '' if zakazane else '; BEZ listy zakazanych słów'
    print(f'\n== prywatnosc: {stan} (błędy: {len(trafienia)}, uwagi: {len(uwagi)}{braki})', flush=True)
    return 1 if trafienia else 0


if __name__ == '__main__':
    sys.exit(main())
