// Pracownia: schematy splotów tkanin i dzianin (SVG 96×96), wspólne dla Tkanin (tkaniny.html) i Gier (gry.html).
// Wcześniej Gry wycinały ten kod z tekstu tkaniny.html; teraz obie strony ładują ten plik.
// Nazwy, grupy i opisy splotów są w tkaniny.json (sploty, grupy_splotow).
//
//   Sploty.svg(id, szary)   → '<svg …>' schemat splotu; szary = true: odcienie szarości do mieszania z kolorem tkaniny
//                             (próbka w Grach), inaczej tusz Pracowni z Kolor.plotno() w chwili rysowania
//   Sploty.macierz(id)      → macierz splotu (1 = osnowa na wierzchu) albo null dla splotów bez macierzy
//   Sploty.kolory()         → {o, w, c, d, t}: osnowa, wątek, kontur, drugi tusz, tło (to, czym rysuje svg(id))
(function (g) {
  'use strict';
  /* ---------- schematy splotów (SVG, 96×96) ---------- */
  // rysunek na białym: tusz Pracowni na płótnie (Kolor.plotno(): fuksja = osnowa, jasny akcent = wątek, tiul)
  // i jasne --tekst, --tekst-2 (płótno jest białe także nocą). KS: szarości do mieszania z kolorem tkaniny, nie barwa aplikacji
  function ko() { const p = Kolor.plotno(); return {o: p.fuksja, w: p.jasny, c: '#141414', d: '#5B5B66', t: p.tiul}; }
  const KS = {o: '#8c8c8c', w: '#c4c4c4', c: '#888', d: '#aaa', t: '#e6e6e6'};
  function los(z) { let s = z; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function macierz(k) {
    const R = (n, f) => Array.from({length: n}, (_, r) => Array.from({length: n}, (_, c) => f(r, c) ? 1 : 0));
    switch (k) {
      case 'plocienny': case 'boucle': case 'gaza': return R(2, (r, c) => (r + c) % 2 === 0);
      case 'panama': return R(4, (r, c) => ((r >> 1) + (c >> 1)) % 2 === 0);
      case 'rips': return R(2, (r, c) => (r + c) % 2 === 0);
      case 'skosny21': return R(3, (r, c) => ((c - r) % 3 + 3) % 3 < 2);
      case 'skosny22': return R(4, (r, c) => ((c - r) % 4 + 4) % 4 < 2);
      case 'skosny31': return R(4, (r, c) => ((c - r) % 4 + 4) % 4 < 3);
      case 'jodelka': return Array.from({length: 4}, (_, r) => Array.from({length: 8}, (_, c) => { const cc = c < 4 ? c - r : c + r; return ((cc % 4) + 4) % 4 < 2 ? 1 : 0; }));
      case 'atlas': return R(5, (r, c) => c !== (2 * r) % 5);
      case 'satyna': return R(5, (r, c) => c === (2 * r) % 5);
      default: return null;
    }
  }
  function tkanie(M, K, rips) {
    // nitka na wierzchu szeroka, nitka pod spodem widoczna tylko w szczelinach
    const n = 8, k = 12; let s = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const x = c * k, y = r * k, gora = M[r % M.length][c % M[0].length];
      s += gora
        ? `<rect x="${x}" y="${y + 3.5}" width="12" height="5" fill="${K.w}"/><rect x="${x + 1}" y="${y}" width="10" height="12" rx="1.5" fill="${K.o}"/>`
        : `<rect x="${x + 3.5}" y="${y}" width="5" height="12" fill="${K.o}"/><rect x="${x}" y="${y + (rips ? .3 : 1)}" width="12" height="${rips ? 11.4 : 10}" rx="1.5" fill="${K.w}"/>`;
    }
    return s;
  }
  function oczkoV(x, y, kol) { return `<path d="M${x - 4.2} ${y - 4.5}Q${x - 3.6} ${y + 2.6} ${x} ${y + 4.6}M${x + 4.2} ${y - 4.5}Q${x + 3.6} ${y + 2.6} ${x} ${y + 4.6}" stroke="${kol}" stroke-width="3" fill="none" stroke-linecap="round"/>`; }
  function oczkoL(x, y, kol) { return `<path d="M${x - 4.6} ${y + 1.6}Q${x} ${y - 4.6} ${x + 4.6} ${y + 1.6}" stroke="${kol}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`; }
  function splotSVG(k, szary) {
    const K = szary ? KS : ko(), r = los(k.length * 977 + 13); let s = '';
    const M = macierz(k);
    if (M) s = tkanie(M, K, k === 'rips');
    if (k === 'boucle') for (let i = 0; i < 26; i++) s += `<circle cx="${(r() * 96).toFixed(1)}" cy="${(r() * 96).toFixed(1)}" r="${(2 + r() * 2.4).toFixed(1)}" fill="none" stroke="${K.c}" stroke-width="1.1" opacity=".75"/>`;
    else if (k === 'sztruks') { s = tkanie(macierz('plocienny'), K); for (let x = 3; x < 96; x += 24) s += `<rect x="${x}" y="-4" width="18" height="104" rx="9" fill="${K.o}"/><path d="M${x + 9} 0V96" stroke="${K.t}" stroke-width="2" opacity=".55"/>`; }
    else if (k === 'aksamit') { s = `<rect width="96" height="96" fill="${K.o}"/>`; for (let y = 3; y < 96; y += 5.5) for (let x = 3 + (y % 11 > 5 ? 2.7 : 0); x < 96; x += 5.5) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.7" fill="${K.t}" opacity=".35"/>`; }
    else if (k === 'welwet') { s = tkanie(macierz('plocienny'), K); for (let y = 2; y < 96; y += 4.2) for (let x = 2 + (Math.round(y / 4.2) % 2) * 2.1; x < 96; x += 4.2) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="${K.o}" opacity=".85"/>`; }
    else if (k === 'runo') { for (let y = 8; y < 96; y += 10) for (let x = 8; x < 96; x += 10) s += oczkoV(x, y, K.w);
      for (let i = 0; i < 150; i++) { const x = r() * 100 - 4, y = r() * 100 - 4; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(4 + r() * 4).toFixed(1)} ${(3 + r() * 3).toFixed(1)} ${(6 + r() * 8).toFixed(1)} ${(12 + r() * 8).toFixed(1)}" stroke="${K.o}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`; } }
    else if (k === 'zakard') { const A = macierz('atlas'), S = macierz('satyna'); s = ''; const kk = 8;
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const w = Math.abs(x - 5.5) + Math.abs(y - 5.5) < 5 ? S : A, g = w[y % 5][x % 5];
        const wat = `<rect x="${x * kk}" y="${y * kk + 1.5}" width="${kk}" height="${kk - 3}" fill="${K.w}"/>`, osn = `<rect x="${x * kk + 1.5}" y="${y * kk}" width="${kk - 3}" height="${kk}" fill="${K.o}"/>`; s += g ? wat + osn : osn + wat; } }
    else if (k === 'gaza') { s += ''; }
    else if (k === 'jersey' || k === 'interlok' || k === 'petelka' && false) { for (let y = 8, j = 0; y < 96; y += 10, j++) for (let x = 8, i = 0; x < 96; x += 10, i++) s += oczkoV(x, y, k === 'interlok' && i % 2 ? K.d : K.o); }
    else if (k === 'sciagacz11' || k === 'sciagacz22') { const n = k === 'sciagacz11' ? 1 : 2; for (let y = 8; y < 96; y += 10) for (let x = 8, i = 0; x < 96; x += 10, i++) s += Math.floor(i / n) % 2 ? oczkoL(x, y, K.d) : oczkoV(x, y, K.o); }
    else if (k === 'petelka' || k === 'dresowka') { for (let y = 8; y < 96; y += 10) for (let x = 8 + ((y / 10 | 0) % 2) * 5; x < 96; x += 10) s += oczkoL(x, y, K.w);
      if (k === 'petelka') for (let y = 13; y < 96; y += 10) for (let x = 6; x < 96; x += 10) s += `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.4" fill="none" stroke="${K.o}" stroke-width="1.6"/>`;
      else for (let i = 0; i < 260; i++) { const x = r() * 96, y = r() * 96, a = r() * 6.28; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * 4).toFixed(1)} ${(Math.sin(a) * 4).toFixed(1)}" stroke="${r() > .5 ? K.o : K.d}" stroke-width=".9" opacity=".7"/>`; } }
    else if (k === 'polar') { s = `<rect width="96" height="96" fill="${K.t}"/>`; for (let i = 0; i < 420; i++) { const x = r() * 96, y = r() * 96, a = r() * 6.28; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.cos(a) * 2).toFixed(1)} ${(Math.sin(a + 1) * 2).toFixed(1)} ${(Math.cos(a) * 4.5).toFixed(1)} ${(Math.sin(a) * 4.5).toFixed(1)}" stroke="${r() > .4 ? K.o : K.w}" stroke-width="1" fill="none"/>`; } }
    else if (k === 'osnowowa') { for (let x = 6, i = 0; x < 100; x += 12, i++) { let d = `M${x} 0`; for (let y = 6; y <= 96; y += 6) d += `L${x + ((y / 6) % 2 ? 6 : 0)} ${y}`; s += `<path d="${d}" stroke="${i % 2 ? K.d : K.o}" stroke-width="2.4" fill="none" stroke-linejoin="round"/>`; } }
    else if (k === 'siatka' || k === 'koronka') { const a = 7, h = a * Math.sqrt(3); let d = '';
      for (let y = -h; y < 100; y += h) for (let x = -a; x < 100; x += 3 * a) { const p = (cx, cy) => { let q = ''; for (let i = 0; i < 6; i++) { const t = Math.PI / 3 * i; q += (i ? 'L' : 'M') + (cx + a * Math.cos(t)).toFixed(1) + ' ' + (cy + a * Math.sin(t)).toFixed(1); } return q + 'Z'; }; d += p(x, y) + p(x + 1.5 * a, y + h / 2); }
      s = `<path d="${d}" fill="none" stroke="${k === 'siatka' ? K.o : K.d}" stroke-width="${k === 'siatka' ? 1.3 : .8}"/>`;
      if (k === 'koronka') { const kw = (cx, cy, R) => { let q = ''; for (let i = 0; i < 6; i++) { const t = Math.PI / 3 * i; q += `<ellipse cx="${(cx + R * Math.cos(t)).toFixed(1)}" cy="${(cy + R * Math.sin(t)).toFixed(1)}" rx="${R * .62}" ry="${R * .36}" transform="rotate(${i * 60} ${(cx + R * Math.cos(t)).toFixed(1)} ${(cy + R * Math.sin(t)).toFixed(1)})" fill="#fff" stroke="${K.o}" stroke-width="2"/>`; } return q + `<circle cx="${cx}" cy="${cy}" r="${R * .4}" fill="${K.o}"/>`; };
        s += kw(30, 32, 13) + kw(72, 70, 11) + `<path d="M30 45C34 60 50 70 61 70M44 32C60 28 74 40 72 58" fill="none" stroke="${K.o}" stroke-width="2"/>`; } }
    else if (k === 'skora') { s = `<rect width="96" height="96" fill="${K.t}"/>`; for (let i = 0; i < 70; i++) { const x = r() * 96, y = r() * 96; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}c${(r() * 8 - 4).toFixed(1)} ${(r() * 4).toFixed(1)} ${(r() * 10 - 2).toFixed(1)} ${(r() * 6 - 3).toFixed(1)} ${(r() * 12 - 4).toFixed(1)} ${(r() * 8 - 4).toFixed(1)}" stroke="${K.d}" stroke-width=".9" fill="none" opacity=".8"/>`; } }
    else if (k === 'wloknina') { for (let i = 0; i < 90; i++) { const x = r() * 96, y = r() * 96, a = r() * 6.28, l = 10 + r() * 22; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.cos(a + .6) * l / 2).toFixed(1)} ${(Math.sin(a + .6) * l / 2).toFixed(1)} ${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}" stroke="${i % 3 ? K.w : K.o}" stroke-width="1.2" fill="none"/>`; } }
    else if (k === 'laminat') { s = `<rect y="10" width="96" height="26" fill="${K.o}"/><rect y="40" width="96" height="6" fill="${K.c}"/>`; for (let i = 0; i < 160; i++) { const x = r() * 96, y = 52 + r() * 34; s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(r() * 6 - 3).toFixed(1)} ${(r() * 5 - 2.5).toFixed(1)}" stroke="${K.w}" stroke-width="1.4"/>`; }
      for (let x = 0; x < 96; x += 8) s += `<path d="M${x} 10l4 26" stroke="${K.t}" stroke-width=".8" opacity=".6"/>`; }
    return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="96" height="96" fill="#fff"/>${s}</svg>`;
  }

  g.Sploty = { svg: splotSVG, macierz, kolory: ko };
})(window);
