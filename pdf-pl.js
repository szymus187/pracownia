// pdf-pl.js: polskie litery w PDF bez osadzania fontu (Helvetica Type1 + własne /Differences)
// i metadane PDF bez danych osobowych. Jedno kodowanie dla wszystkich narzędzi:
// Formy (formy.html, formy-fs.js), Druk wykroju, Rysunek techniczny, Portfolio, Układ.
//
// Zwykły skrypt bez zależności: <script src="pdf-pl.js">, a w modułach ES i workerach
// import './pdf-pl.js' (wtedy wykonuje się drugi raz, ale zostaje pierwszy obiekt).
// Nie dotyka window ani document, więc działa też w workerze.
//
// Kodowanie: WinAnsi, a 16 polskich liter na kodach, których WinAnsi nie używa albo które
// są w polskim tekście zbędne (ˆ ‰ Š ‹ Œ Ž ˜ š › œ). Zostają € ‚ „ … ‘ ’ “ ” • – — ™
// i Latin-1 (ó, ×, °, ·, é). Glify mają standardowe nazwy, więc tekst da się zaznaczyć,
// wyszukać i wyciągnąć (pdftotext, Podgląd, Pliki) bez /ToUnicode.
//
// API (window.PdfPl):
//   kod(znak) → 0–255; hex(tekst) → 'c5…' (do PDFHexString); literal(tekst) → '(…)' (do strumienia treści)
//   doMiary(tekst) → tekst, który pdf-lib umie zmierzyć (widthOfTextAtSize) z tą samą szerokością
//   szer(tekst, rozmiar, gruby) → szerokość w jednostkach rozmiaru (Helvetica, pogrubiona ×1,06; bez pdf-lib)
//   ROZNICE (tablica dla pdf-lib), KODOWANIE ('<< /Type /Encoding … >>' dla własnego zapisu)
//   pisma(PDFLib, doc) → {zwykly, gruby}: referencje fontów (jedne na dokument)
//   napis(PDFLib, tekst) → PDFHexString do L.showText
//   metadane(doc, {tytul, tworca, producent, autor}): Title, Creator, Producer, Author (pusty, chyba że podany)
//   info({tytul, tworca, producent, autor}) → słownik /Info dla własnego zapisu (napisy w UTF-16BE)
//   zbuduj(strony, {tytul, tworca, producent, autor, bezSkalowania}) → Uint8Array: własny zapis PDF
//     strony: [tresc] (A4 pionowo) albo [{tresc, w, h}] (pt); fonty /F1 Helvetica i /F2 Helvetica-Bold
(function () {
  'use strict';
  const G = typeof globalThis !== 'undefined' ? globalThis : self;
  if (G.PdfPl) return;

  const PL = {'ą': 0x81, 'ć': 0x83, 'ę': 0x88, 'ł': 0x89, 'ń': 0x8A, 'ś': 0x8B, 'ź': 0x8C, 'ż': 0x8D,
    'Ą': 0x8E, 'Ć': 0x8F, 'Ę': 0x90, 'Ł': 0x98, 'Ń': 0x9A, 'Ś': 0x9B, 'Ź': 0x9C, 'Ż': 0x9D};
  const PL_BAZA = {'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ś': 's', 'ź': 'z', 'ż': 'z',
    'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z'};
  const WINANSI = {'€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94,
    '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99};
  // znaki spoza WinAnsi, które mają czytelny odpowiednik (reszta to „?”)
  const ZASTEPCZE = {'→': '-', '−': '-', ' ': ' ', ' ': ' ', ' ': ' '};
  const ROZNICE = [0x81, 'aogonek', 0x83, 'cacute', 0x88, 'eogonek', 'lslash', 'nacute', 'sacute', 'zacute', 'zdotaccent',
    'Aogonek', 'Cacute', 'Eogonek', 0x98, 'Lslash', 0x9A, 'Nacute', 'Sacute', 'Zacute', 'Zdotaccent'];
  const KODOWANIE = '<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [' +
    ROZNICE.map(v => typeof v === 'number' ? String(v) : '/' + v).join(' ') + '] >>';

  function kod(ch) {
    if (PL[ch] !== undefined) return PL[ch];
    if (WINANSI[ch] !== undefined) return WINANSI[ch];
    if (ZASTEPCZE[ch] !== undefined) ch = ZASTEPCZE[ch];
    const n = ch.charCodeAt(0);
    if ((n >= 32 && n <= 126) || (n >= 0xA0 && n <= 0xFF)) return n;
    return 63;
  }
  const hex = t => Array.from(String(t), ch => kod(ch).toString(16).padStart(2, '0')).join('');
  function literal(t) {
    let o = '';
    for (const ch of String(t)) {
      const c = kod(ch);
      if (c === 40 || c === 41 || c === 92) o += '\\' + String.fromCharCode(c);
      else if (c < 32 || c > 126) o += '\\' + c.toString(8).padStart(3, '0');
      else o += String.fromCharCode(c);
    }
    return '(' + o + ')';
  }
  // polska litera ma tę samą szerokość co litera bazowa (AFM Helvetiki), a pdf-lib nie zna jej kodu
  function doMiary(t) {
    return Array.from(String(t), ch => {
      if (PL_BAZA[ch]) return PL_BAZA[ch];
      if (WINANSI[ch] !== undefined) return ch;
      const c = kod(ch);
      return c === 63 ? '?' : String.fromCharCode(c);
    }).join('');
  }

  // szerokości Helvetiki (1/1000 em): znaki 32–126 i to, czego używają napisy Pracowni
  const HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const HW_INNE = {'ą': 556, 'ć': 500, 'ę': 556, 'ł': 222, 'ń': 556, 'ó': 556, 'ś': 500, 'ź': 500, 'ż': 500,
    'Ą': 667, 'Ć': 722, 'Ę': 667, 'Ł': 556, 'Ń': 722, 'Ó': 778, 'Ś': 667, 'Ź': 611, 'Ż': 611,
    '×': 584, '·': 278, '–': 556, '—': 1000, '°': 400, '”': 333, '“': 333, '„': 333, '‚': 222, '‘': 222, '’': 222,
    '…': 1000, '€': 556, '•': 350, '™': 1000, ' ': 278};
  function szer(t, rozmiar, gruby) {
    let w = 0;
    for (let ch of String(t)) {
      if (ZASTEPCZE[ch] !== undefined) ch = ZASTEPCZE[ch];
      const c = ch.charCodeAt(0);
      w += HW_INNE[ch] || (c >= 32 && c <= 126 ? HW[c - 32] : 556);
    }
    return w / 1000 * rozmiar * (gruby ? 1.06 : 1);
  }

  // pdf-lib: dwa fonty Type1 z kodowaniem, jedne na dokument
  const PISMA = typeof WeakMap === 'function' ? new WeakMap() : null;
  function pisma(L, doc) {
    const byly = PISMA && PISMA.get(doc);
    if (byly) return byly;
    const zrob = baza => doc.context.register(doc.context.obj({Type: 'Font', Subtype: 'Type1', BaseFont: baza,
      Encoding: doc.context.obj({Type: 'Encoding', BaseEncoding: 'WinAnsiEncoding', Differences: ROZNICE})}));
    const p = {zwykly: zrob('Helvetica'), gruby: zrob('Helvetica-Bold')};
    if (PISMA) PISMA.set(doc, p);
    return p;
  }
  const napis = (L, t) => L.PDFHexString.of(hex(t));

  // metadane bez danych osobowych: Author pusty, chyba że strona poda go jawnie (Portfolio)
  function metadane(doc, o = {}) {
    doc.setTitle(o.tytul || 'Pracownia');
    doc.setAuthor(o.autor || '');
    doc.setCreator(o.tworca || 'Pracownia');
    doc.setProducer(o.producent || 'Pracownia (pdf-lib)');
  }
  // napis w /Info: UTF-16BE z BOM (PDFDocEncoding nie zna polskich liter)
  function utf16(t) {
    if (!String(t)) return '()';
    let h = 'FEFF';
    for (const c of String(t)) {
      const n = c.codePointAt(0);
      if (n > 0xFFFF) { const v = n - 0x10000; h += (0xD800 + (v >> 10)).toString(16).padStart(4, '0') + (0xDC00 + (v & 0x3FF)).toString(16).padStart(4, '0'); }
      else h += n.toString(16).padStart(4, '0');
    }
    return '<' + h.toUpperCase() + '>';
  }
  function info(o = {}) {
    return `<< /Title ${utf16(o.tytul || 'Pracownia')} /Author ${utf16(o.autor || '')} /Creator ${utf16(o.tworca || 'Pracownia')} /Producer ${utf16(o.producent || 'Pracownia')} >>`;
  }

  // własny zapis PDF (bez pdf-lib): strony z gotowymi strumieniami treści
  function zbuduj(strony, o = {}) {
    const ob = [];
    const dodaj = s => { ob.push(s); return ob.length; };
    const enc = dodaj(KODOWANIE);
    const f1 = dodaj(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${enc} 0 R >>`);
    const f2 = dodaj(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${enc} 0 R >>`);
    const pagesId = ob.length + 1 + strony.length * 2;
    const kids = [];
    strony.forEach(st => {
      const tresc = typeof st === 'string' ? st : st.tresc;
      const mb = typeof st === 'string' ? '0 0 595.28 841.89' : `0 0 ${st.w.toFixed(2)} ${st.h.toFixed(2)}`;
      const c = dodaj(`<< /Length ${tresc.length} >>\nstream\n${tresc}\nendstream`);
      kids.push(dodaj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [${mb}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
    });
    dodaj(`<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
    const cat = dodaj(`<< /Type /Catalog /Pages ${pagesId} 0 R${o.bezSkalowania ? ' /ViewerPreferences << /PrintScaling /None >>' : ''} >>`);
    const inf = dodaj(info(o));
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const off = [];
    ob.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; });
    const x = out.length;
    out += `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n` + off.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${ob.length + 1} /Root ${cat} 0 R /Info ${inf} 0 R >>\nstartxref\n${x}\n%%EOF`;
    const b = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
    return b;
  }

  G.PdfPl = {kod, hex, literal, doMiary, szer, ROZNICE, KODOWANIE, pisma, napis, metadane, info, zbuduj};
})();
