/* =====================================================================
   Wzory: jeden kod rysowania raportu dla Wzorów, Rysunku technicznego i Moodboardu.
   window.WZORY: biblioteka 17 bezszwowych raportów jako SVG (kod przeniesiony 1:1 z generator-wzorow.html,
   rysuje identycznie). window.WzoryRysuj: wzór z adresu i z pamięci Wzorów, raster kafla, <pattern> do SVG,
   raport własnego kafelka. API: ARCHITEKTURA.md 4.19. Zwykły skrypt, bez zależności.
   ===================================================================== */
// ===================== Wzory =====================
// Każdy wzór rysuje kafelek W x H jednostek (W = 240 albo 480 przy half-drop, H = 240) i zwraca znaczniki SVG.
// Bezszwowość z konstrukcji: wszystkie parametry to „ile powtórzeń na kafelek” i przyjmują tylko wartości,
// dla których okres dzieli T. Co przecina krawędź, rysujemy jeszcze raz przesunięte o ±W / ±T.
(function (root) {
  const T = 240;
  const f = v => +(+v).toFixed(3);
  const r = (x, y, w, h, c, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"${extra}/>`;
  const DZ = [1, 2, 3, 4, 5, 6, 8];           // dzielniki 240 dla suwaków „ile na kafelek”

  // siatka motywów: n w rzędzie, half-drop = co druga kolumna niżej o pół komórki
  function siatka(n, hd, W, motyw) {
    const c = T / n, cols = Math.round(W / c), R = c;
    let s = '';
    for (let i = 0; i < cols; i++) for (let j = 0; j < n; j++) {
      const cx = c / 2 + i * c, cy = c / 2 + j * c + (hd && i % 2 ? c / 2 : 0);
      for (const dx of [-W, 0, W]) for (const dy of [-T, 0, T]) {
        const x = cx + dx, y = cy + dy;
        if (x + R <= 0 || x - R >= W || y + R <= 0 || y - R >= T) continue;
        s += motyw(x, y, c, i, j);
      }
    }
    return s;
  }
  const uzyj = (id, x, y, s, fill) => `<use xlink:href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${f(s)})" fill="${fill}"/>`;

  // ---- tartan: sett w notacji Scottish Register
  const TAB = { K: '#141414', W: '#F4F2EC', R: '#B0182A', G: '#1F5A3A', B: '#1C2A5A', Y: '#E2B528', N: '#808080', T: '#6B4A2B',
    P: '#5B2A6E', LB: '#7FB2DC', DG: '#123D26', O: '#E07A1F', PK: '#F29CB8' };
  function sett(txt) {
    const s = String(txt || '').toUpperCase().replace(/\//g, ' ').trim();
    if (!s || s.length > 200) return null;
    if (!/^(\s*[A-Z]{1,2}\s*\d+\s*)+$/.test(s)) return null;
    const toks = [...s.matchAll(/([A-Z]{1,2})\s*(\d+)/g)].map(m => [m[1], +m[2]]);
    if (toks.length < 2 || toks.some(([l, n]) => !TAB[l] || n < 1)) return null;
    const full = toks.concat(toks.slice(1, -1).reverse());
    const N = full.reduce((a, t) => a + t[1], 0);
    if (N > 480) return null;
    const litery = [...new Set(full.map(t => t[0]))];
    return { full, N, litery };
  }
  const SETTY = [
    { nazwa: 'Black Watch', sett: 'B24 K4 B4 K4 B4 K20 G24 K6 G24 K20 B22 K4 B4' },
    { nazwa: 'Różowy', sett: 'PK24 W4 PK24 K4 PK8 K4' },
    { nazwa: 'Czerwony', sett: 'K4 R24 K24 Y4' },
  ];

  // ---- kształty motywów (jednostka: -1..1)
  const SERCE = 'M0 .86C-.3 .62-1 .16-1-.3C-1-.68-.72-.92-.42-.92C-.22-.92-.08-.8 0-.62C.08-.8.22-.92.42-.92C.72-.92 1-.68 1-.3C1 .16.3 .62 0 .86Z';
  const KOKARDA = 'M0 0C-.22-.46-.94-.64-.98-.14C-1.02 .36-.32 .4 0 0ZM0 0C.22-.46.94-.64.98-.14C1.02 .36.32 .4 0 0Z' +
    'M-.05 .06L-.4 .78L-.22 .74L-.12 .9L.08 .12ZM.05 .06L.4 .78L.22 .74L.12 .9L-.08 .12Z';
  const PLATKI = [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-.52" rx=".3" ry=".46" transform="rotate(${a})"/>`).join('');

  const KIER = n => ({ id: 'kier', nazwa: 'Kierunek', typ: 'wybor', opcje: [['poz', 'Poziomo'], ['pion', 'Pionowo']], dom: n });
  const RAPORT = { id: 'raport', nazwa: 'Raport', typ: 'wybor', opcje: [['prosty', 'Prosty'], ['hd', 'Pół w dół']], dom: 'prosty' };
  const lista = (id, nazwa, wartosci, dom, pokaz) => ({ id, nazwa, typ: 'lista', wartosci, dom, pokaz });
  const zakres = (id, nazwa, min, max, krok, dom, jedn = '%') => ({ id, nazwa, typ: 'zakres', min, max, krok, dom, jedn });
  const motywowy = (n, wiel) => [lista('n', 'Motywów w rzędzie', [2, 3, 4, 5, 6, 8], n), zakres('wiel', 'Wielkość motywu', 30, 95, 1, wiel), RAPORT];
  const wymiarMotyw = q => (q.raport === 'hd' && q.n % 2 ? [2 * T, T] : [T, T]);
  const okresMotyw = q => (q.raport === 'hd' ? [2 * T / q.n, T / q.n] : [T / q.n, T / q.n]);

  const P = {};

  P['paski-rowne'] = {
    nazwa: 'Paski równe', kolory: ['#ffffff', '#1f3a5f'], liczba: 2, obrot: 'poz',
    param: [lista('n', 'Par pasków na kafelek', DZ, 2), zakres('szer', 'Szerokość koloru 2', 20, 80, 5, 50)],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => { const c = T / q.n; let s = r(0, 0, T, T, a); for (let j = 0; j < q.n; j++) s += r(0, j * c, T, c * q.szer / 100, b); return s; },
  };

  P['paski-marynarskie'] = {
    nazwa: 'Paski marynarskie', kolory: ['#f7f4ec', '#1b2a4a'], liczba: 2, obrot: 'poz',
    param: [lista('n', 'Pasków na kafelek', [2, 3, 4, 5, 6], 3), zakres('szer', 'Szerokość paska', 10, 50, 1, 30)],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => { const c = T / q.n, h = c * q.szer / 100; let s = r(0, 0, T, T, a);
      for (let j = 0; j < q.n; j++) s += r(0, j * c + (c - h) / 2, T, h, b); return s; },
  };

  P['prazek'] = {
    nazwa: 'Prążek', kolory: ['#2b2f36', '#d9d9d9'], liczba: 2, obrot: 'pion',
    param: [lista('n', 'Prążków na kafelek', [4, 5, 6, 8, 10, 12], 6), zakres('grub', 'Grubość prążka', 1, 10, 1, 4, '')],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => { const c = T / q.n, g = q.grub; let s = r(0, 0, T, T, a);
      for (let i = 0; i < q.n; i++) s += r(i * c + (c - g) / 2, 0, g, T, b); return s; },
  };

  P['kratka-vichy'] = {
    nazwa: 'Kratka vichy', kolory: ['#ffffff', '#c8323c'], liczba: 2,
    param: [lista('n', 'Kratek na kafelek', [1, 2, 3, 4], 2, v => String(v * 2))],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => { const k = T / (2 * q.n); let s = r(0, 0, T, T, a);
      for (let j = 0; j < q.n; j++) { const v = j * 2 * k; s += r(0, v, T, k, b, ' opacity="0.5"') + r(v, 0, k, T, b, ' opacity="0.5"'); } return s; },
  };

  P['kratka-okienna'] = {
    nazwa: 'Kratka okienna', kolory: ['#e9e4d8', '#3b4a5a'], liczba: 2,
    param: [lista('n', 'Okien na kafelek', [1, 2, 3], 1, v => v + ' × ' + v), zakres('grub', 'Grubość linii', 2, 12, 1, 6, '')],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => { const c = T / q.n, g = q.grub; let s = r(0, 0, T, T, a);
      for (let j = 0; j < q.n; j++) { const v = j * c + c / 2 - g / 2; s += r(0, v, T, g, b) + r(v, 0, g, T, b); } return s; },
  };

  P['tartan'] = {
    nazwa: 'Tartan', kolory: ['#1d4d3a', '#1c2541', '#c9a227'], liczba: 3,
    param: [{ id: 'sett', nazwa: 'Sett (liczba nitek)', typ: 'sett', dom: '' }],
    okres: () => [T, T],
    ostre: q => !!sett(q.sett),
    rysuj: ([a, b, c], q) => {
      const st = sett(q.sett);
      if (!st) { // wygląd domyślny
        let s = r(0, 0, T, T, a);
        s += r(0, 40, T, 80, b, ' opacity="0.6"') + r(40, 0, 80, T, b, ' opacity="0.6"');
        s += r(0, 168, T, 24, b, ' opacity="0.45"') + r(168, 0, 24, T, b, ' opacity="0.45"');
        for (const v of [78, 208]) s += r(0, v, T, 4, c, ' opacity="0.85"') + r(v, 0, 4, T, c, ' opacity="0.85"');
        return s;
      }
      const moje = [a, b, c], kol = {};
      st.litery.forEach((l, i) => { kol[l] = i < 3 ? moje[i] : TAB[l]; });
      const u = T / st.N; let pos = 0, poz = '', pion = '';
      for (const [l, n] of st.full) {
        const y0 = pos * u, y1 = (pos + n) * u; pos += n;
        poz += r(0, y0, T, y1 - y0, kol[l]);                       // osnowa: pasy poziome kryjące
        pion += r(y0, 0, y1 - y0, T, kol[l], ' opacity="0.5"');     // wątek: pionowe, półprzezroczyste
      }
      return r(0, 0, T, T, kol[st.full[0][0]]) + poz + pion;
    },
  };

  P['pepitka'] = {
    nazwa: 'Pepitka', kolory: ['#f4f1ea', '#1a1a1a'], liczba: 2, ostre: () => true,
    param: [{ id: 'n', nazwa: 'Wielkość', typ: 'wybor', opcje: [[24, 'Mała'], [16, 'Średnia'], [8, 'Duża']], dom: 16 }],
    okres: q => [8 * T / q.n, 8 * T / q.n],
    rysuj: ([a, b], q) => {
      let s = r(0, 0, T, T, a); const n = q.n, c = T / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const warpUp = ((x - y) % 4 + 4) % 4 < 2;
        const dark = warpUp ? (x % 8) < 4 : (y % 8) < 4;
        if (dark) s += r(x * c, y * c, c + 0.3, c + 0.3, b);
      }
      return s;
    },
  };

  P['jodelka'] = {
    nazwa: 'Jodełka', kolory: ['#d8d2c4', '#4a4a4a'], liczba: 2, obrot: 'pion',
    param: [{ id: 'kol', nazwa: 'Kolumny', typ: 'wybor', opcje: [[2, '2'], [4, '4'], [6, '6'], [8, '8']], dom: 4 }],
    okres: q => [2 * T / q.kol, T / q.kol / 2],
    rysuj: ([a, b], q) => {
      let s = r(0, 0, T, T, a), defs = '<defs>';
      const cw = T / q.kol, step = cw / 2, sw = f(cw * 11 / 60);
      // kolumny przesunięte o pół szerokości: krawędź kafelka wypada w środku kolumny, nie na styku kolumn
      for (let i = 0; i <= q.kol; i++) {
        const xs = i * cw - cw / 2;
        defs += `<clipPath id="j${i}"><rect x="${f(xs)}" y="0" width="${f(cw)}" height="${T}"/></clipPath>`;
        const off = (i % 2) * step / 2, x0 = f(xs), x1 = f(xs + cw);
        let g = '';
        for (let k = -cw - step; k <= T + step; k += step) {
          const y = k + off;
          g += i % 2 === 0
            ? `<line x1="${x0}" y1="${f(y + cw)}" x2="${x1}" y2="${f(y)}"/>`
            : `<line x1="${x0}" y1="${f(y)}" x2="${x1}" y2="${f(y + cw)}"/>`;
        }
        s += `<g clip-path="url(#j${i})" stroke="${b}" stroke-width="${sw}">${g}</g>`;
      }
      return defs + '</defs>' + s;
    },
  };

  const grochy = (nazwa, kolory, n, rp) => ({
    nazwa, kolory, liczba: 2,
    param: [lista('n', 'Grochów w rzędzie', [2, 3, 4, 5, 6, 8], n), zakres('r', 'Wielkość grochu', 10, 35, 1, rp), Object.assign({}, RAPORT, { dom: 'hd' })],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => {
      const c = T / q.n, rad = f(c * q.r / 100); let s = r(0, 0, T, T, a);
      const kolo = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${rad}" fill="${b}"/>`;
      for (let i = 0; i < q.n; i++) for (let j = 0; j < q.n; j++) {
        s += kolo(c / 2 + i * c, c / 2 + j * c);
        if (q.raport === 'hd') for (const dx of [0, T]) for (const dy of [0, T]) {
          const x = i * c + dx, y = j * c + dy;
          if (x - rad < T && y - rad < T) s += kolo(x, y);
        }
      }
      return s;
    },
  });
  P['grochy-male'] = grochy('Grochy małe', ['#1f3a5f', '#ffffff'], 4, 15);
  P['grochy-duze'] = grochy('Grochy duże', ['#c8323c', '#ffffff'], 2, 25);

  P['romby'] = {
    nazwa: 'Romby', kolory: ['#e8dcc8', '#7a2e3a', '#2f4858'], liczba: 3,
    param: [lista('n', 'Par rombów w rzędzie', [1, 2, 3, 4], 1), zakres('wiel', 'Wielkość rombu', 50, 100, 1, 100), RAPORT],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b, c], q) => r(0, 0, T, T, a) + siatka(2 * q.n, q.raport === 'hd', T, (x, y, k, i, j) => {
      const h = k / 2 * q.wiel / 100;
      return `<polygon points="${f(x)},${f(y - h)} ${f(x + h)},${f(y)} ${f(x)},${f(y + h)} ${f(x - h)},${f(y)}" fill="${(i + j) % 2 ? c : b}"/>`;
    }),
  };

  P['zygzak'] = {
    nazwa: 'Zygzak', kolory: ['#f2e8d5', '#2f6f73'], liczba: 2, obrot: 'poz',
    param: [lista('n', 'Fal na kafelek', [1, 2, 3, 4], 2), zakres('ampl', 'Wysokość fali', 20, 60, 1, 100 / 3), zakres('grub', 'Grubość pasa', 15, 80, 1, 50)],
    okres: q => [T / q.n, T / q.n / 2],
    rysuj: ([a, b], q) => {
      const Pd = T / q.n, s0 = Pd / 2, A = Pd * q.ampl / 100, th = s0 * q.grub / 100;
      let s = r(0, 0, T, T, a); const xs = [];
      for (let k = 0; k <= 2 * q.n; k++) xs.push(k * s0);
      const fx = k => (k % 2 ? A : 0);
      for (let y0 = -Math.ceil((A + th) / s0 + 1) * s0; y0 <= T; y0 += s0) {
        const top = xs.map((x, k) => `${f(x)},${f(y0 + fx(k))}`);
        const bot = xs.map((x, k) => `${f(x)},${f(y0 + fx(k) + th)}`).reverse();
        s += `<polygon points="${top.concat(bot).join(' ')}" fill="${b}"/>`;
      }
      return s;
    },
  };

  P['ukosne-paski'] = {
    nazwa: 'Ukośne paski', kolory: ['#ffffff', '#f06595'], liczba: 2, obrot: 'poz',
    param: [lista('n', 'Pasków na kafelek', [2, 3, 4, 5, 6, 8, 10, 12], 6), zakres('szer', 'Szerokość paska', 20, 80, 5, 50)],
    okres: q => [T / q.n, T / q.n],
    rysuj: ([a, b], q) => {
      const c = T / q.n, w = c * q.szer / 100; let s = r(0, 0, T, T, a);
      for (let k = -q.n - 1; k <= q.n; k++) { const x = k * c;
        s += `<polygon points="${f(x)},0 ${f(x + w)},0 ${f(x + w + T)},${T} ${f(x + T)},${T}" fill="${b}"/>`; }
      return s;
    },
  };

  P['serduszka'] = {
    nazwa: 'Serduszka', kolory: ['#fff0f5', '#e0218a', '#f7a1c4'], liczba: 3,
    param: motywowy(4, 62), wymiar: wymiarMotyw, okres: okresMotyw,
    rysuj: ([a, b, c], q, W) => `<defs><path id="s" d="${SERCE}"/></defs>` + r(0, 0, W, T, a) +
      siatka(q.n, q.raport === 'hd', W, (x, y, k) => { const s = k / 2 * q.wiel / 100, o = q.raport === 'hd' ? [k / 2, 0] : [k / 2, k / 2];
        return uzyj('s', x, y, s, b) + uzyj('s', x + o[0], y + o[1], s * .38, c); }),
  };

  P['stokrotki'] = {
    nazwa: 'Stokrotki', kolory: ['#f7c6d9', '#ffffff', '#f2b134'], liczba: 3,
    param: motywowy(3, 70), wymiar: wymiarMotyw, okres: okresMotyw,
    rysuj: ([a, b, c], q, W) => `<defs><g id="p">${PLATKI}</g><circle id="o" r=".27"/></defs>` + r(0, 0, W, T, a) +
      siatka(q.n, q.raport === 'hd', W, (x, y, k) => { const s = k / 2 * q.wiel / 100, o = q.raport === 'hd' ? [k / 2, 0] : [k / 2, k / 2];
        return uzyj('p', x, y, s, b) + uzyj('o', x, y, s, c) + uzyj('p', x + o[0], y + o[1], s * .45, b) + uzyj('o', x + o[0], y + o[1], s * .45, c); }),
  };

  P['kokardki'] = {
    nazwa: 'Kokardki', kolory: ['#fff5f8', '#c2255c', '#f4a6b8'], liczba: 3,
    param: motywowy(3, 72), wymiar: wymiarMotyw, okres: okresMotyw,
    rysuj: ([a, b, c], q, W) => `<defs><path id="k" d="${KOKARDA}"/><ellipse id="w" rx=".17" ry=".2"/></defs>` + r(0, 0, W, T, a) +
      siatka(q.n, q.raport === 'hd', W, (x, y, k) => { const s = k / 2 * q.wiel / 100, o = q.raport === 'hd' ? [k / 2, 0] : [k / 2, k / 2];
        return uzyj('k', x, y, s, b) + uzyj('w', x, y, s, c) + uzyj('w', x + o[0], y + o[1], s * .5, b); }),
  };

  // ---- parametry: definicje, walidacja, uzupełnienie wartościami domyślnymi
  function parametry(key) {
    const d = P[key]; if (!d) return [];
    return (d.param || []).concat(d.obrot ? [KIER(d.obrot)] : []);
  }
  function poprawna(pd, v) {
    if (pd.typ === 'zakres') return typeof v === 'number' && isFinite(v) && v >= pd.min && v <= pd.max;
    if (pd.typ === 'lista') return pd.wartosci.includes(v);
    if (pd.typ === 'wybor') return pd.opcje.some(o => o[0] === v);
    if (pd.typ === 'sett') return typeof v === 'string' && v.length <= 200 && (v.trim() === '' || !!sett(v));
    return false;
  }
  function pelne(key, p) {
    const out = {};
    for (const pd of parametry(key)) out[pd.id] = p && poprawna(pd, p[pd.id]) ? p[pd.id] : pd.dom;
    return out;
  }
  const obrocony = (key, q) => !!P[key].obrot && q.kier !== P[key].obrot;
  function wymiar(key, p) { const d = P[key], q = pelne(key, p); return d.wymiar ? d.wymiar(q) : [T, T]; }
  function okres(key, p) {
    const q = pelne(key, p), o = P[key].okres(q);
    return obrocony(key, q) ? [o[1], o[0]] : o;
  }

  function svg(key, kolory, size, p) {
    const d = P[key], q = pelne(key, p), k = kolory || d.kolory;
    const [w, h] = wymiar(key, q);
    let body = d.rysuj(k, q, w, h);
    if (obrocony(key, q)) body = `<g transform="rotate(90 ${T / 2} ${T / 2})">${body}</g>`;
    const sz = size || T, ostre = d.ostre && d.ostre(q);
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f(sz * w / T)}" height="${f(sz * h / T)}" viewBox="0 0 ${w} ${h}"${ostre ? ' shape-rendering="crispEdges"' : ''}>${body}</svg>`;
  }

  root.WZORY = { T, P, svg, parametry, pelne, poprawna, wymiar, okres, sett, SETTY, TAB };
})(window);

// ===================== Wzór w innych narzędziach =====================
// Wzór biblioteki to {k, kol:[hex], par:{…}} (te same pola co ulubione w wzory-v2 i adres #k=…&c=…&p=…),
// własny kafelek to obraz z nzp.wzKafel z ustawieniami z nzp.wz. Dane z adresu, z pamięci innego narzędzia
// i z kopii zapasowej przechodzą przez poprawny(): zły wzór, kolor albo parametr wraca do wartości domyślnej.
(function (root) {
  'use strict';
  const W = root.WZORY, T = W.T;
  const HEX = /^#[0-9a-f]{6}$/i;
  const CM = 10;                 // raport na ubraniu, gdy nic innego nie wiadomo
  const jestWzor = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(W.P, k);
  function czyscPar(k, p) {
    const out = {};
    if (!p || typeof p !== 'object') return out;
    for (const pd of W.parametry(k)) if (W.poprawna(pd, p[pd.id])) out[pd.id] = p[pd.id];
    return out;
  }
  function poprawny(w) {
    if (!w || typeof w !== 'object' || !jestWzor(w.k)) return null;
    const d = W.P[w.k];
    const kol = Array.isArray(w.kol) && w.kol.length === d.liczba && w.kol.every(c => typeof c === 'string' && HEX.test(c)) ? w.kol : d.kolory;
    return { k: w.k, kol: kol.map(c => c.toLowerCase()), par: W.pelne(w.k, czyscPar(w.k, w.par)) };
  }
  const nazwa = w => W.P[w.k].nazwa;
  const klucz = w => JSON.stringify([w.k, w.kol, w.par]);
  // generator-wzorow.html#k=…&c=…&p=… (ten sam adres co „Kopiuj link do wzoru” i wznow w Teczce)
  function parametryAdresu(w) { return new URLSearchParams({ k: w.k, c: w.kol.map(c => c.slice(1)).join(','), p: JSON.stringify(w.par) }).toString(); }
  const adres = (w, strona) => (strona || 'generator-wzorow.html') + '#' + parametryAdresu(w);
  function zHasha(hash) {
    try {
      const h = new URLSearchParams(String(hash || '').replace(/^#/, '')), k = h.get('k');
      if (!jestWzor(k)) return null;
      let par = {};
      try { par = JSON.parse(h.get('p') || '{}'); } catch (e) { par = {}; }
      return poprawny({ k, kol: (h.get('c') || '').split(',').map(x => '#' + x), par });
    } catch (e) { return null; }
  }
  const svg = (w, size) => W.svg(w.k, w.kol, size, w.par);
  const svgUrl = (w, size) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(w, size));
  const wymiar = w => W.wymiar(w.k, w.par);
  // tło miniatury jak we Wzorach: 2 × 2 raporty (albo 1 × 2 przy raporcie z przesunięciem)
  function tlo(w, size) { const [a, b] = wymiar(w); return { img: 'url("' + svgUrl(w, size || 120) + '")', size: a > b ? '100% 50%' : '50% 50%' }; }
  const ladujObraz = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Nie udało się narysować wzoru.')); i.src = src; });
  // raster jednego raportu: px pikseli na bok T (raport z przesunięciem ma 2T × T); null, gdy płótno się nie zmieści
  async function kafel(w, px) {
    const [a, b] = wymiar(w), n = Math.max(4, Math.min(2048, Math.round(px)));
    const img = await ladujObraz(svgUrl(w, n));
    const c = document.createElement('canvas'); c.width = Math.round(n * a / T); c.height = Math.round(n * b / T);
    const x = c.getContext('2d'); if (!x) { c.width = c.height = 0; return null; }
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  // <pattern> z wektorowym raportem do wstawienia w <defs> innego SVG. id wewnątrz raportu dostają przedrostek,
  // żeby nie zderzyły się z id dokumentu. Raport ma T jednostek na bok; transform ustawia skalę i obrót w miejscu użycia.
  function wzorzecSvg(w, id, transform) {
    const [a, b] = wymiar(w);
    const s = svg(w, T).replace(/\bid="([^"]+)"/g, (m, x) => 'id="' + id + '-' + x + '"')
      .replace(/(xlink:href|href)="#([^"]+)"/g, (m, at, x) => at + '="#' + id + '-' + x + '"')
      .replace(/url\(#([^)]+)\)/g, (m, x) => 'url(#' + id + '-' + x + ')');
    return '<pattern id="' + id + '" patternUnits="userSpaceOnUse" width="' + a + '" height="' + b + '"' + (transform ? ' patternTransform="' + transform + '"' : '') + '>' + s + '</pattern>';
  }

  // ---- własny kafelek: raport z trybem (prosto, pół w dół, pół w bok), lustrem i kątem; ten sam kod co pędzel we Wzorach
  // canvas z jednym powtarzalnym raportem, dłuższy bok kafelka najwyżej maxBok px; 45° tylko dla kwadratowego raportu prostego.
  // Wynik ma pole tw: szerokość jednego kafelka w pikselach (do niej odnosi się „Kafelek na tkaninie … cm”).
  function jednostka(img, ust, maxBok) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.min(1, maxBok / Math.max(iw, ih));
    const tw = Math.max(1, Math.round(iw * s)), th = Math.max(1, Math.round(ih * s));
    const nowy = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let u = ust.mode === 'drop' ? nowy(2 * tw, th) : ust.mode === 'brick' ? nowy(tw, 2 * th) : nowy(tw, th);
    const x = u.getContext('2d');
    if (ust.mode === 'drop') { x.drawImage(img, 0, 0, tw, th); x.drawImage(img, tw, th / 2, tw, th); x.drawImage(img, tw, -th / 2, tw, th); }
    else if (ust.mode === 'brick') { x.drawImage(img, 0, 0, tw, th); x.drawImage(img, tw / 2, th, tw, th); x.drawImage(img, -tw / 2, th, tw, th); }
    else x.drawImage(img, 0, 0, tw, th);
    const przez = (w, h, ruch) => { const c = nowy(w, h), cx = c.getContext('2d'); ruch(cx); cx.drawImage(u, 0, 0); u.width = u.height = 0; u = c; };
    if (ust.mirror) przez(u.width, u.height, cx => { cx.translate(u.width, 0); cx.scale(-1, 1); });
    if (ust.angle === 90) przez(u.height, u.width, cx => { cx.translate(u.height, 0); cx.rotate(Math.PI / 2); });
    else if (ust.angle === 45 && u.width === u.height) {
      const bok = Math.round(u.width * Math.SQRT2), c = nowy(bok, bok), cx = c.getContext('2d');
      cx.translate(bok / 2, bok / 2); cx.rotate(Math.PI / 4);
      cx.fillStyle = cx.createPattern(u, 'repeat'); cx.fillRect(-bok, -bok, 2 * bok, 2 * bok);
      u.width = u.height = 0; u = c;
    }
    u.tw = tw;
    return u;
  }
  const TRYBY = ['straight', 'drop', 'brick'];
  // ustawienia kafelka z zewnątrz: tylko znane wartości
  function poprawnyKafel(k) {
    if (!k || typeof k !== 'object') return null;
    return { mode: TRYBY.includes(k.mode) ? k.mode : 'straight', mirror: k.mirror === true, bg: typeof k.bg === 'string' && HEX.test(k.bg) ? k.bg.toUpperCase() : '#FFFFFF',
      nazwa: String(k.nazwa == null ? 'kafelek' : k.nazwa).slice(0, 80) };
  }
  // dane obrazu z data URL (nzp.wzKafel): {buf: ArrayBuffer, typ}; fetch() na data: blokuje CSP, więc atob
  function bajty(du) {
    const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(du || ''));
    if (!m) return null;
    try { const s = atob(m[2].replace(/\s+/g, '')), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return { buf: b.buffer, typ: m[1] }; }
    catch (e) { return null; }
  }
  // stały identyfikator obrazu (FNV-1a z długością): ten sam kafelek dodany drugi raz nie zajmuje miejsca drugi raz
  function kluczObrazu(du) {
    let h = 0x811c9dc5; const s = String(du || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'k' + h.toString(36) + '-' + s.length.toString(36);
  }
  const czytaj = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  // Co jest we Wzorach: bieżący wzór (wzory-v2; bez zapisu pierwszy wzór biblioteki, jak we Wzorach), ulubione i własny kafelek
  // (nzp.wzKafel z ustawieniami nzp.wz; tylko odczyt).
  function zrodla() {
    const o = czytaj('wzory-v2'), s = o && typeof o === 'object' ? o : {};
    const k = jestWzor(s.k) ? s.k : Object.keys(W.P)[0];
    const biezacy = poprawny({ k, kol: s.kol && s.kol[k], par: s.par && s.par[k] });
    const ulubione = (Array.isArray(s.ulub) ? s.ulub : []).map(poprawny).filter(Boolean).slice(0, 24);
    let wlasny = null;
    const kf = czytaj('nzp.wzKafel'), u = czytaj('nzp.wz') || {};
    if (kf && typeof kf.du === 'string' && /^data:image\/(png|jpeg);base64,/.test(kf.du)) {
      const p = poprawnyKafel(Object.assign({}, u, { nazwa: kf.nazwa }));
      const cm = typeof u.cm === 'number' && u.cm >= 2 && u.cm <= 60 ? u.cm : CM;
      wlasny = Object.assign(p, { du: kf.du, klucz: kluczObrazu(kf.du), cm, angle: [0, 45, 90].includes(u.angle) ? u.angle : 0 });
    }
    return { biezacy, ulubione, wlasny };
  }
  root.WzoryRysuj = { CM, T, poprawny, nazwa, klucz, adres, parametryAdresu, zHasha, svg, svgUrl, wymiar, tlo, ladujObraz, kafel, wzorzecSvg,
    jednostka, poprawnyKafel, bajty, kluczObrazu, zrodla };
})(window);
