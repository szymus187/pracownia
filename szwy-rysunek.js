// Pracownia: rysunki szwów (przekrój warstw i widok z góry jako SVG), wspólne dla Szwów (szwy.html) i Gier (gry.html).
// Wcześniej Gry wycinały ten kod z tekstu szwy.html; teraz obie strony ładują ten plik. Dane rysunków są w szwy.json
// (pola przekroj i gora każdej techniki).
//
//   SzwyRysunek.przekroj(spec) → <svg class="rys"> przekrój warstw (bez viewBox: dopasowuje go strona)
//   SzwyRysunek.gora(spec)     → <svg class="rys"> widok z góry
//
// Kolory biorą się ze zmiennych CSS strony na .rys (--w-prawa, --w-lewa, --l-prawa, --l-lewa, --nic, --opis, --pole-p,
// --pole-l, --brzeg; patrz szwy.html i gry.html). Do mierzenia ścieżek potrzebny jest dokument z <body>.
(function (g) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const T = 3.4;               // grubość warstwy tkaniny w przekroju
  // ukryty <svg> do mierzenia ścieżek: #miara strony albo własny, dopisany przy pierwszym rysunku
  let miara = null;
  function miarka() {
    if (miara && miara.isConnected) return miara;
    miara = document.getElementById('miara');
    if (!miara) { miara = document.createElementNS(NS, 'svg'); miara.setAttribute('aria-hidden', 'true'); miara.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; document.body.appendChild(miara); }
    return miara;
  }
  const el = (tag, at = {}, rodzic) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (rodzic) rodzic.appendChild(e); return e; };

  /* Próbkowanie ścieżki SVG i przesunięcie o normalną: z jednej ścieżki robimy taśmę
     z dwiema stronami (prawa i lewa). Złożenie tkaniny automatycznie odwraca strony,
     więc rysunek zgadza się z tym, jak tkanina leży naprawdę. */
  function probki(d) {
    const p = el('path', {d}, miarka()), L = p.getTotalLength(), n = Math.max(2, Math.ceil(L / 0.6)), pts = [];
    for (let i = 0; i <= n; i++) { const q = p.getPointAtLength(L * i / n); pts.push([q.x, q.y]); }
    p.remove(); return pts;
  }
  function przesun(pts, o) {
    return pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      return [q[0] - ty * o, q[1] + tx * o];
    });
  }
  const linia = pts => 'M' + pts.map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('L');
  const KIER = {g:[0,-1], d:[0,1], l:[-1,0], p:[1,0]};
  function warstwa(g, d, pr, rodzaj) {
    const pts = probki(d), a = pts[0], b = pts[1];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l, ny = tx / l, v = KIER[pr] || KIER.g;
    const s = (nx * v[0] + ny * v[1]) >= 0 ? 1 : -1;
    const kp = rodzaj === 'lam' ? 'var(--l-prawa)' : 'var(--w-prawa)', kl = rodzaj === 'lam' ? 'var(--l-lewa)' : 'var(--w-lewa)';
    el('path', {d: linia(przesun(pts, -s * T / 4)), fill: 'none', stroke: kl, 'stroke-width': T / 2, 'stroke-linejoin': 'round'}, g);
    el('path', {d: linia(przesun(pts, s * T / 4)), fill: 'none', stroke: kp, 'stroke-width': T / 2, 'stroke-linejoin': 'round'}, g);
  }
  function nic(g, d, kresk = true) { el('path', {d, fill: 'none', stroke: 'var(--nic)', 'stroke-width': 1.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(kresk ? {'stroke-dasharray': '2.6 1.6'} : {})}, g); }
  function zygzakPion(x, y1, y2, amp, krok) { let d = `M${x} ${y1}`, s = 1; for (let y = y1 + krok / 2; y <= y2; y += krok / 2) { d += `L${x - (s > 0 ? amp : 0)} ${y}`; s = -s; } return d; }

  function przekroj(spec) {
    const svg = el('svg', {class: 'rys', role: 'img'}), g = el('g', {}, svg);
    for (const e of spec) {
      if (e.w) warstwa(g, e.d, e.pr, e.w);
      else if (e.s) { const [x1, y1, x2, y2] = e.s; nic(g, `M${x1} ${y1}L${x2} ${y2}`); }
      else if (e.r) nic(g, e.r, false);
      else if (e.o) { // obrzucenie brzegu: pętle wokół surowego brzegu
        const [x, y, k, h = 7] = e.o, z = k === 'l' ? -1 : 1, x0 = x - z * 7, x1 = x + z * 2.5;
        let d = ''; for (let i = 0; i < 3; i++) { const xx = x0 + z * i * 1.6; d += `M${xx} ${y - h / 2}L${x1} ${y - h / 2}Q${x1 + z * 2} ${y} ${x1} ${y + h / 2}L${xx} ${y + h / 2}`; }
        el('path', {d, fill: 'none', stroke: 'var(--nic)', 'stroke-width': .8}, g);
      }
      else if (e.ovl) { const [x1, y, x2] = e.ovl;
        el('path', {d: `M${x1} ${y - 4}H${x2 + 1}Q${x2 + 5} ${y} ${x2 + 1} ${y + 4}H${x1}`, fill: 'none', stroke: 'var(--nic)', 'stroke-width': 1.1}, g);
        el('path', {d: `M${x1 + 6} ${y - 4}L${x2 + 3} ${y + 3.2}M${x1 + 12} ${y - 4}L${x2 + 3.6} ${y - 1}`, fill: 'none', stroke: 'var(--nic)', 'stroke-width': .7}, g);
        nic(g, `M${x1} ${y - 6}V${y + 6}`, false); }
      else if (e.zw) { const [x1, y, x2] = e.zw;
        el('path', {d: `M${x1} ${y - 3.6}H${x2}Q${x2 + 4} ${y} ${x2} ${y + 3.6}H${x1}`, fill: 'none', stroke: 'var(--nic)', 'stroke-width': 1.1, 'stroke-dasharray': '3 1.4'}, g);
        nic(g, `M${x1} ${y - 5.5}V${y + 5.5}`, false); }
      else if (e.ovl2) { const [x, y1, y2] = e.ovl2;
        el('path', {d: `M${x - 6} ${y1}V${y2 - 3}Q${x - 6} ${y2 + 4} ${x} ${y2 + 4}Q${x + 6} ${y2 + 4} ${x + 6} ${y2 - 3}V${y1}`, fill: 'none', stroke: 'var(--nic)', 'stroke-width': 1}, g);
        el('path', {d: `M${x - 6} ${y1 + 5}L${x + 6} ${y1 + 9}M${x - 6} ${y1 + 10}L${x + 6} ${y1 + 14}`, fill: 'none', stroke: 'var(--nic)', 'stroke-width': .7}, g); }
      else if (e.zl) { const [x1, x2, y] = e.zl; let d = `M${x1} ${y}`; for (let i = 1; i <= 4; i++) d += `L${x1 + (x2 - x1) * i / 4} ${y + (i % 2 ? 4 : 0)}`; nic(g, d, false); }
      else if (e.f) el('path', {d: e.f, fill: 'none', stroke: 'var(--opis)', 'stroke-width': 1.1, 'stroke-dasharray': '1.4 1.4'}, g);
      else if (e.c) { const [cx, cy, r] = e.c; el('circle', {cx, cy, r, fill: 'var(--nic)'}, g); }
      else if (e.tasma) el('path', {d: e.tasma, fill: 'none', stroke: 'var(--opis)', 'stroke-width': 2.6}, g);
      else if (e.zab) { const [x, y, w, h] = e.zab; el('rect', {x, y, width: w, height: h, rx: 1.2, fill: 'var(--nic)'}, g); }
      else if (e.guzikp) { const [cx, cy] = e.guzikp; el('rect', {x: cx - 11, y: cy - 2.6, width: 22, height: 5.2, rx: 2.6, fill: 'var(--opis)'}, g); }
      else if (e.nozka) { const [x1, x2, y1, y2] = e.nozka; nic(g, `M${x1} ${y1}V${y2}M${x2} ${y1}V${y2}`, false);
        el('path', {d: `M${x1 - 1} ${y1 + 3}H${x2 + 1}M${x1 - 1} ${y1 + 5}H${x2 + 1}M${x1 - 1} ${y1 + 7}H${x2 + 1}`, stroke: 'var(--nic)', 'stroke-width': .8}, g); }
      else if (e.dzk) { const [x1, x2, y] = e.dzk; let d = '';
        for (const x of [x1, x2]) for (let i = -2; i <= 2; i++) { const yy = y + i * 1.6; d += `M${x + (x === x1 ? -4 : 4)} ${yy - 4.5}Q${x} ${yy - 5} ${x} ${yy}Q${x} ${yy + 5} ${x + (x === x1 ? -4 : 4)} ${yy + 4.5}`; }
        el('path', {d, fill: 'none', stroke: 'var(--nic)', 'stroke-width': .6}, g); }
      else if (e.marsz) { const [x1, x2, y, a, n] = e.marsz; let d = `M${x1} ${y}`; const k = (x2 - x1) / n;
        for (let i = 0; i < n; i++) { const x = x1 + i * k; d += `C${x + k * .3} ${y - a} ${x + k * .7} ${y - a} ${x + k} ${y}`; if (i < n - 1) { } }
        // fałdki: łuki naprzemiennie w górę i w dół
        d = `M${x1} ${y}`; for (let i = 0; i < n; i++) { const x = x1 + i * k, s = i % 2 ? 1 : -1; d += `C${x + k * .25} ${y + s * a} ${x + k * .75} ${y + s * a} ${x + k} ${y}`; }
        warstwa(g, d, 'g', 'tk'); }
      else if (e.akord) { const [x1, x2, y1, y2, n] = e.akord, k = (x2 - x1) / n, r = 2.6; let d = `M${x1} ${y1}`;
        for (let i = 0; i < n; i++) { const xa = x1 + i * k, xb = xa + k, ya = i % 2 ? y2 : y1, yb = i % 2 ? y1 : y2;
          d += `L${xb - r * (i % 2 ? -1 : 1) * 0 } ${yb}`; }
        // zaokrąglone zgięcia: krzywa przez punkty z łagodnym wierzchołkiem
        d = `M${x1} ${y1}`; for (let i = 0; i < n; i++) { const xa = x1 + i * k, xb = xa + k, yb = i % 2 ? y1 : y2; d += `C${xa + k * .55} ${i % 2 ? y2 : y1} ${xb - k * .45} ${yb} ${xb} ${yb}`; }
        warstwa(g, d, 'g', 'tk'); }
      else if (e.g) { const [x1, y1, x2, y2] = e.g; el('line', {x1, y1, x2, y2, stroke: 'var(--opis)', 'stroke-width': .7}, g); el('circle', {cx: x1, cy: y1, r: 1.3, fill: 'var(--opis)'}, g); }
      else if (e.t) { const [x, y, txt, a = 'm'] = e.t; const t = el('text', {x, y, 'text-anchor': a === 'm' ? 'middle' : a === 'e' ? 'end' : 'start'}, g); t.textContent = txt; }
    }
    return svg;
  }

  function gora(spec) {
    const svg = el('svg', {class: 'rys', role: 'img'}), g = el('g', {}, svg);
    const L = (d, at) => el('path', {d, fill: 'none', ...at}, g);
    for (const e of spec) {
      if (e.pole) { const [x, y, w, h, s] = e.pole; el('rect', {x, y, width: w, height: h, fill: s === 'l' ? 'var(--pole-l)' : 'var(--pole-p)', stroke: 'var(--brzeg)', 'stroke-width': 1}, g); }
      else if (e.obszar) el('path', {d: e.obszar, fill: 'var(--pole-p)', stroke: 'var(--brzeg)', 'stroke-width': 1}, g);
      else if (e.suwak) { const [x, y] = e.suwak; el('rect', {x: x - 4, y: y - 2, width: 8, height: 12, rx: 2, fill: 'var(--nic)'}, g); el('rect', {x: x - 2.2, y: y + 9, width: 4.4, height: 14, rx: 2.2, fill: 'none', stroke: 'var(--nic)', 'stroke-width': 1.2}, g); }
      else if (e.szew) L(e.szew, {stroke: 'var(--nic)', 'stroke-width': 1.4});
      else if (e.steb) L(e.steb, {stroke: 'var(--nic)', 'stroke-width': 1.3, 'stroke-dasharray': '4.5 2.5'});
      else if (e.ukr) L(e.ukr, {stroke: 'var(--opis)', 'stroke-width': 1.3, 'stroke-dasharray': '.1 3.2', 'stroke-linecap': 'round'});
      else if (e.kraw) L(e.kraw, {stroke: 'var(--w-prawa)', 'stroke-width': 1.6});
      else if (e.pasek) { const [x, y, w, h] = e.pasek; el('rect', {x, y, width: w, height: h, fill: 'var(--l-lewa)', stroke: 'var(--l-prawa)', 'stroke-width': .8}, g); }
      else if (e.ovlg) { const [x, y1, , y2] = e.ovlg; let d = ''; for (let y = y1; y < y2; y += 2.4) d += `M${x - 12} ${y}L${x} ${y + 1.2}`; L(d, {stroke: 'var(--nic)', 'stroke-width': .7}); L(`M${x - 12} ${y1}V${y2}`, {stroke: 'var(--nic)', 'stroke-width': .9}); }
      else if (e.zyg) { const [x, y1, , y2, a, k] = e.zyg; L(zygzakPion(x, y1, y2, a, k), {stroke: 'var(--nic)', 'stroke-width': 1}); }
      else if (e.drab) { const [xa, xb, y1, y2, k] = e.drab; let d = ''; for (let y = y1; y <= y2; y += k) d += `M${xa - 3} ${y}L${xb + 3} ${y + k / 2}`; L(d, {stroke: 'var(--nic)', 'stroke-width': 1}); }
      else if (e.kropki) { const [x1, y, x2, , k] = e.kropki; for (let x = x1 + k / 2; x < x2; x += k) el('circle', {cx: x, cy: y, r: .9, fill: 'var(--opis)'}, g); }
      else if (e.guzik) for (const [cx, cy] of e.guzik) { el('circle', {cx, cy, r: 8, fill: '#fff', stroke: 'var(--opis)', 'stroke-width': 1.2}, g);
        for (const [dx, dy] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) el('circle', {cx: cx + dx, cy: cy + dy, r: 1, fill: 'var(--opis)'}, g); }
      else if (e.faldy) { const [x1, x2, y1, y2, k] = e.faldy; let d = ''; for (let x = x1 + k / 2; x < x2; x += k) d += `M${x} ${y1}C${x + 4} ${y1 + 25} ${x - 3} ${y2 - 25} ${x} ${y2}`; L(d, {stroke: 'var(--opis)', 'stroke-width': .9}); }
      else if (e.plisy) { const [x1, x2, y1, y2, k] = e.plisy; let a = '', b = ''; for (let x = x1 + k, i = 0; x < x2; x += k, i++) (i % 2 ? b : a) !== null && (i % 2 ? (b += `M${x} ${y1}V${y2}`) : (a += `M${x} ${y1}V${y2}`));
        L(a, {stroke: 'var(--w-prawa)', 'stroke-width': 1.3}); L(b, {stroke: 'var(--opis)', 'stroke-width': 1.3, 'stroke-dasharray': '.1 3.2', 'stroke-linecap': 'round'}); }
      else if (e.dziurki) for (const [cx, cy] of e.dziurki) { el('rect', {x: cx - 3.4, y: cy - 13, width: 2.6, height: 26, fill: 'var(--nic)'}, g); el('rect', {x: cx + .8, y: cy - 13, width: 2.6, height: 26, fill: 'var(--nic)'}, g);
        el('rect', {x: cx - 4.4, y: cy - 15, width: 8.8, height: 2.6, fill: 'var(--nic)'}, g); el('rect', {x: cx - 4.4, y: cy + 12.4, width: 8.8, height: 2.6, fill: 'var(--nic)'}, g); }
      else if (e.naciecia) { // nacięcia zapasu łuku wklęsłego
        const s = probki('M120 20 C210 50 210 100 120 130'), b = probki('M108 20 C198 50 198 100 108 130'); let d = '';
        for (let i = 1; i < 10; i++) { const p = s[Math.round(i * (s.length - 1) / 10)], q = b[Math.round(i * (b.length - 1) / 10)]; d += `M${q[0]} ${q[1]}L${q[0] + (p[0] - q[0]) * .75} ${q[1] + (p[1] - q[1]) * .75}`; }
        L(d, {stroke: 'var(--nic)', 'stroke-width': 1.1}); }
      else if (e.t) { const [x, y, txt, a = 'm'] = e.t; const t = el('text', {x, y, 'text-anchor': a === 'm' ? 'middle' : a === 'e' ? 'end' : 'start'}, g); t.textContent = txt; }
    }
    return svg;
  }

  g.SzwyRysunek = { przekroj, gora };
})(window);
