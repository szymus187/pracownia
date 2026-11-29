"""Kontury liter dla Metek: z fontów w fonty/ robi metki-kroje.js.

Metki rysują tekst jako ścieżki (płótno, SVG, PDF), więc PDF nie potrzebuje
kodowania Helvetiki, a SVG otwiera się w Affinity bez fontów.

Użycie:  python dev/zbuduj_kroje_metek.py          (sprawdza, czy plik jest aktualny)
         python dev/zbuduj_kroje_metek.py --pisz   (zapisuje metki-kroje.js)
Wymaga fontTools z brotli (woff2).
"""
import io
import json
import sys
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

KORZEN = Path(__file__).resolve().parent.parent
CEL = KORZEN / "metki-kroje.js"

ZNAKI = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "ąćęłńóśźżĄĆĘŁŃÓŚŹŻ"
    + "ÄÖÜäöüßéÉ"
    + "°×©®·•–„”“’‘…€øØı"
)
# akcenty do składania liter spoza zestawu (é, è, ñ, č…): znak łączący -> akcent z odstępem (albo sam znak łączący)
AKCENTY = {
    "\u0300": "\u0060", "\u0301": "\u00b4", "\u0302": "\u02c6", "\u0303": "\u02dc", "\u0304": "\u00af",
    "\u0306": "\u02d8", "\u0307": "\u02d9", "\u0308": "\u00a8", "\u030a": "\u02da", "\u030b": "\u02dd",
    "\u030c": "\u02c7", "\u0327": "\u00b8", "\u0328": "\u02db",
}
# gdy akcent nie ma kodu w cmap, szukamy go po nazwie glifu
NAZWY_AKCENTOW = {
    "\u0300": "grave", "\u0301": "acute", "\u0302": "circumflex", "\u0303": "tilde", "\u0304": "macron", "\u0306": "breve",
    "\u0307": "dotaccent", "\u0308": "dieresis", "\u030a": "ring", "\u030b": "hungarumlaut", "\u030c": "caron",
    "\u0327": "cedilla", "\u0328": "ogonek",
}

# id: (pliki, osie, nazwa w interfejsie)
KROJE = {
    "bodoni": (["bodoni-moda-latin-opsz-normal", "bodoni-moda-latin-ext-opsz-normal"], {"wght": 420, "opsz": 24}, "Bodoni"),
    "bodoni-gruby": (["bodoni-moda-latin-opsz-normal", "bodoni-moda-latin-ext-opsz-normal"], {"wght": 700, "opsz": 24}, "Bodoni gruby"),
    "bodoni-kursywa": (["bodoni-moda-latin-opsz-italic", "bodoni-moda-latin-ext-opsz-italic"], {"wght": 420, "opsz": 24}, "Bodoni kursywa"),
    "jost-lekki": (["jost-latin-wght-normal", "jost-latin-ext-wght-normal"], {"wght": 300}, "Jost lekki"),
    "jost": (["jost-latin-wght-normal", "jost-latin-ext-wght-normal"], {"wght": 450}, "Jost"),
    "sofia": (["sofia-sans"], {"wght": 400}, "Sofia Sans"),
    "sofia-gruby": (["sofia-sans"], {"wght": 700}, "Sofia Sans gruby"),
    "sofia-ekstra": (["sofia-sans-extra-condensed"], {"wght": 800}, "Sofia Sans bardzo wąski"),
}


class Pioro(BasePen):
    """Ścieżka względna w jednostkach fontu, oś y w dół, liczby całkowite."""

    def __init__(self, glyphSet, skala=1.0):
        super().__init__(glyphSet)
        self.s = skala
        self.cz = []
        self.x = self.y = 0
        self.x0 = self.y0 = 0

    def _r(self, p):
        return round(p[0] * self.s), -round(p[1] * self.s)

    def _dodaj(self, kom, *punkty):
        liczby = []
        for px, py in punkty:
            liczby += [px - self.x, py - self.y]
            self.x, self.y = px, py
        self.cz.append(kom + " ".join(str(n) for n in liczby))

    def _moveTo(self, p):
        q = self._r(p)
        self._dodaj("m", q)
        self.x0, self.y0 = q

    def _lineTo(self, p):
        self._dodaj("l", self._r(p))

    def _qCurveToOne(self, p1, p2):
        a, b = self._r(p1), self._r(p2)
        dx1, dy1 = a[0] - self.x, a[1] - self.y
        self.x, self.y = a
        dx2, dy2 = b[0] - self.x, b[1] - self.y
        self.x, self.y = b
        self.cz.append(f"q{dx1} {dy1} {dx1 + dx2} {dy1 + dy2}")

    def _curveToOne(self, p1, p2, p3):
        a, b, c = self._r(p1), self._r(p2), self._r(p3)
        ox, oy = self.x, self.y
        self.x, self.y = c
        self.cz.append(f"c{a[0]-ox} {a[1]-oy} {b[0]-ox} {b[1]-oy} {c[0]-ox} {c[1]-oy}")

    def _closePath(self):
        self.cz.append("z")
        self.x, self.y = self.x0, self.y0

    def tekst(self):
        return "".join(self.cz).replace(" -", "-")


def instancja(plik, osie):
    f = TTFont(KORZEN / "fonty" / (plik + ".woff2"))
    osie = {k: v for k, v in osie.items() if k in {a.axisTag for a in f["fvar"].axes}}
    return instantiateVariableFont(f, osie, inplace=False)


def kerning(f, nazwy):
    """Pary z GPOS (cecha kern) dla glifów z naszego zestawu: {(g1, g2): dx}."""
    pary = {}
    if "GPOS" not in f:
        return pary
    gpos = f["GPOS"].table
    indeksy = set()
    for fr in gpos.FeatureList.FeatureRecord:
        if fr.FeatureTag == "kern":
            indeksy.update(fr.Feature.LookupListIndex)
    for i in sorted(indeksy):
        lk = gpos.LookupList.Lookup[i]
        for st in lk.SubTable:
            if lk.LookupType == 9:
                st = st.ExtSubTable
            if getattr(st, "LookupType", 2) != 2 and lk.LookupType not in (2, 9):
                continue
            pokrycie = st.Coverage.glyphs
            if st.Format == 1:
                for g1, ps in zip(pokrycie, st.PairSet):
                    if g1 not in nazwy:
                        continue
                    for r in ps.PairValueRecord:
                        v = getattr(r.Value1, "XAdvance", 0) if r.Value1 else 0
                        if r.SecondGlyph in nazwy and v and (g1, r.SecondGlyph) not in pary:
                            pary[(g1, r.SecondGlyph)] = v
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs if st.ClassDef1 else {}
                c2 = st.ClassDef2.classDefs if st.ClassDef2 else {}
                for g1 in pokrycie:
                    if g1 not in nazwy:
                        continue
                    rek = st.Class1Record[c1.get(g1, 0)]
                    for g2 in nazwy:
                        r = rek.Class2Record[c2.get(g2, 0)]
                        v = getattr(r.Value1, "XAdvance", 0) if r.Value1 else 0
                        if v and (g1, g2) not in pary:
                            pary[(g1, g2)] = v
    return pary


def kroj(pliki, osie):
    wynik = {"g": {}, "k": {}, "a": {}}
    for nr, plik in enumerate(pliki):
        f = instancja(plik, osie)
        s = 1000 / f["head"].unitsPerEm
        if nr == 0:
            os2, hh = f["OS/2"], f["hhea"]
            wynik.update(upm=1000, asc=round(hh.ascent * s), desc=round(-hh.descent * s),
                         cap=round((getattr(os2, "sCapHeight", 0) or 700 / s) * s), xh=round((getattr(os2, "sxHeight", 0) or 500 / s) * s))
        cmap = f.getBestCmap()
        gs = f.getGlyphSet()
        hmtx = f["hmtx"]
        nazwy = {}
        for z in ZNAKI:
            if z in wynik["g"] or ord(z) not in cmap:
                continue
            g = cmap[ord(z)]
            p = Pioro(gs, s)
            gs[g].draw(p)
            wynik["g"][z] = [round(hmtx[g][0] * s), p.tekst()]
            nazwy[g] = z
        for laczacy, odstep in AKCENTY.items():
            if laczacy in wynik.setdefault("a", {}):
                continue
            n = NAZWY_AKCENTOW[laczacy]
            g = cmap.get(ord(odstep)) or cmap.get(ord(laczacy)) or next((x for x in (n, n + "comb", "uni" + format(ord(laczacy), "04X")) if x in gs), None)
            if not g:
                continue
            bp = BoundsPen(gs)
            gs[g].draw(bp)
            if not bp.bounds:
                continue
            x0, y0, x1, y1 = bp.bounds
            p = Pioro(gs, s)
            gs[g].draw(p)
            # [ścieżka, xMin, xMax, góra, dół] w jednostkach 1000/em, oś y w dół
            wynik["a"][laczacy] = [p.tekst(), round(x0 * s), round(x1 * s), -round(y1 * s), -round(y0 * s)]
        for (g1, g2), v in kerning(f, nazwy).items():
            v = round(v * s)
            if abs(v) >= 15:
                wynik["k"][nazwy[g1] + nazwy[g2]] = v
    return wynik


def zbuduj():
    dane = {}
    for kid, (pliki, osie, nazwa) in KROJE.items():
        k = kroj(pliki, osie)
        k["nazwa"] = nazwa
        dane[kid] = k
    tresc = json.dumps(dane, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    return (
        "// Wygenerowane przez dev/zbuduj_kroje_metek.py z fontów w fonty/ (SIL OFL 1.1). Nie edytuj ręcznie.\n"
        "// Kontury liter w jednostkach fontu (oś y w dół), szerokości i kerning; używa marka.html (metki-silnik.js).\n"
        "window.MetkiKroje = " + tresc + ";\n"
    )


def main():
    nowe = zbuduj()
    if "--pisz" in sys.argv:
        CEL.write_text(nowe, encoding="utf-8")
        print(f"zapisano {CEL.name}: {len(nowe.encode()) // 1024} KB")
        return 0
    stare = CEL.read_text(encoding="utf-8") if CEL.exists() else ""
    if stare != nowe:
        print(f"{CEL.name} jest nieaktualny: uruchom z --pisz")
        return 1
    print(f"{CEL.name} aktualny")
    return 0


if __name__ == "__main__":
    sys.exit(main())
