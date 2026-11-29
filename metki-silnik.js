// Silnik Metek: jeden model sceny w milimetrach dla podglądu (płótno), SVG i PDF.
// Tekst rysowany jest konturami liter z metki-kroje.js, więc wszystkie trzy wyjścia wyglądają tak samo
// i PDF nie potrzebuje kodowania fontu. Wymaga metki-kroje.js i metki-dane.js. Używa marka.html.
'use strict';
window.Metki = (() => {
  const K = window.MetkiKroje, D = window.MetkiDane;
  const MM_PT = 72 / 25.4, Z = D.ZAKLADKA, KAPPA = 0.5522847498;
  const POMOC = 'pomoc'; // kolor linii pomocniczych podstawia renderer

  /* ---------- liczby i kolory ---------- */
  const N = (v) => { const r = Math.round(v * 1000) / 1000; return String(r === 0 ? 0 : r); };
  const rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mieszaj = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const ciemniej = (c, t) => mieszaj(c, '#000000', t), jasniej = (c, t) => mieszaj(c, '#ffffff', t);
  const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const kontrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const los = (ziarno) => { let s = (ziarno >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const mmTxt = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

  /* ---------- kształty (tylko M L C Z, bezwzględnie: płótno, SVG i pdf-lib czytają je tak samo) ---------- */
  const prost = (x, y, w, h) => `M${N(x)} ${N(y)}L${N(x + w)} ${N(y)}L${N(x + w)} ${N(y + h)}L${N(x)} ${N(y + h)}Z`;
  const linia = (pkt) => 'M' + pkt.map((p) => N(p[0]) + ' ' + N(p[1])).join('L');
  const wielokat = (pkt) => linia(pkt) + 'Z';
  function elipsa(cx, cy, rx, ry, wstecz) {
    const kx = rx * KAPPA, ky = ry * KAPPA, P = (x, y) => N(x) + ' ' + N(y);
    if (wstecz) return `M${P(cx + rx, cy)}C${P(cx + rx, cy - ky)} ${P(cx + kx, cy - ry)} ${P(cx, cy - ry)}C${P(cx - kx, cy - ry)} ${P(cx - rx, cy - ky)} ${P(cx - rx, cy)}C${P(cx - rx, cy + ky)} ${P(cx - kx, cy + ry)} ${P(cx, cy + ry)}C${P(cx + kx, cy + ry)} ${P(cx + rx, cy + ky)} ${P(cx + rx, cy)}Z`;
    return `M${P(cx + rx, cy)}C${P(cx + rx, cy + ky)} ${P(cx + kx, cy + ry)} ${P(cx, cy + ry)}C${P(cx - kx, cy + ry)} ${P(cx - rx, cy + ky)} ${P(cx - rx, cy)}C${P(cx - rx, cy - ky)} ${P(cx - kx, cy - ry)} ${P(cx, cy - ry)}C${P(cx + kx, cy - ry)} ${P(cx + rx, cy - ky)} ${P(cx + rx, cy)}Z`;
  }
  function zaokr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); if (r <= 0.01) return prost(x, y, w, h);
    const k = r * (1 - KAPPA), P = (a, b) => N(a) + ' ' + N(b);
    return `M${P(x + r, y)}L${P(x + w - r, y)}C${P(x + w - k, y)} ${P(x + w, y + k)} ${P(x + w, y + r)}L${P(x + w, y + h - r)}C${P(x + w, y + h - k)} ${P(x + w - k, y + h)} ${P(x + w - r, y + h)}L${P(x + r, y + h)}C${P(x + k, y + h)} ${P(x, y + h - k)} ${P(x, y + h - r)}L${P(x, y + r)}C${P(x, y + k)} ${P(x + k, y)} ${P(x + r, y)}Z`;
  }
  const sciete = (x, y, w, h, c) => wielokat([[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h], [x, y + h], [x, y + c]]);
  // przekształcenie afiniczne m = [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f
  function przeksztalc(d, m) {
    return d.replace(/([MLQC])([^MLQCZ]*)/g, (_, op, arg) => {
      const n = arg.trim().split(/[\s,]+/).filter(Boolean).map(Number); let o = op;
      for (let i = 0; i < n.length; i += 2) o += (i ? ' ' : '') + N(m[0] * n[i] + m[2] * n[i + 1] + m[4]) + ' ' + N(m[1] * n[i] + m[3] * n[i + 1] + m[5]);
      return o;
    });
  }
  const przesun = (dx, dy) => [1, 0, 0, 1, dx, dy];
  const obrot180 = (cx, cy) => [-1, 0, 0, -1, 2 * cx, 2 * cy];
  const obrot90 = (cx, cy) => [0, 1, -1, 0, cx + cy, cy - cx]; // zgodnie z ruchem wskazówek wokół (cx, cy)
  function przeksztalcEl(lista, m) {
    const sk = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    return lista.map((e) => {
      if (e.t === 'img') {
        const p1 = [m[0] * e.x + m[2] * e.y + m[4], m[1] * e.x + m[3] * e.y + m[5]],
          p2 = [m[0] * (e.x + e.w) + m[2] * (e.y + e.h) + m[4], m[1] * (e.x + e.w) + m[3] * (e.y + e.h) + m[5]];
        const obr = ((e.rot || 0) + (m[0] < 0 && m[3] < 0 ? 180 : m[1] > 0 ? 90 : m[1] < 0 ? 270 : 0)) % 360;
        return Object.assign({}, e, {x: Math.min(p1[0], p2[0]), y: Math.min(p1[1], p2[1]), w: Math.abs(p2[0] - p1[0]), h: Math.abs(p2[1] - p1[1]), rot: obr});
      }
      return Object.assign({}, e, {d: przeksztalc(e.d, m), sw: e.sw ? e.sw * sk : e.sw, dash: e.dash ? e.dash.map((v) => v * sk) : e.dash});
    });
  }

  /* ---------- tekst jako ścieżki ---------- */
  const glify = new Map();
  const kroj = (id) => (K[id] ? id : 'sofia');
  function parsuj(d) {
    const cmd = [], t = String(d).match(/[mlqcz]|-?\d+/g) || []; let x = 0, y = 0, sx = 0, sy = 0, op = '', i = 0;
    while (i < t.length) {
      const k = t[i];
      if (k === 'm' || k === 'l' || k === 'q' || k === 'c' || k === 'z') { op = k; i++; if (op === 'z') { cmd.push(['Z']); x = sx; y = sy; } continue; }
      if (op === 'm') { x += +t[i]; y += +t[i + 1]; i += 2; cmd.push(['M', x, y]); sx = x; sy = y; op = 'l'; }
      else if (op === 'l') { x += +t[i]; y += +t[i + 1]; i += 2; cmd.push(['L', x, y]); }
      else if (op === 'q') { const a = x + +t[i], b = y + +t[i + 1]; x += +t[i + 2]; y += +t[i + 3]; i += 4; cmd.push(['Q', a, b, x, y]); }
      else if (op === 'c') { const a = x + +t[i], b = y + +t[i + 1], c = x + +t[i + 2], d = y + +t[i + 3]; x += +t[i + 4]; y += +t[i + 5]; i += 6; cmd.push(['C', a, b, c, d, x, y]); }
      else i++;
    }
    return cmd;
  }
  const LACZACE_DOL = ['\u0327', '\u0328'];
  // litera spoza zestawu (é, ñ, č…): litera bazowa i akcent z tego samego kroju; null, gdy się nie da
  function zloz(kid, f, ch) {
    const nfd = ch.normalize('NFD'), znaki = Array.from(nfd).slice(1), akc = f.a || {};
    let baza = Array.from(nfd)[0];
    if (!f.g[baza] || !znaki.length || !znaki.every((m) => akc[m])) return null;
    if (baza === 'i' && f.g['ı'] && znaki.some((m) => !LACZACE_DOL.includes(m))) baza = 'ı';
    const b = glif(kid, baza), cmd = b.cmd.slice();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
    for (const c of b.cmd) for (let k = 1; k < c.length; k += 2) { x0 = Math.min(x0, c[k]); x1 = Math.max(x1, c[k]); y0 = Math.min(y0, c[k + 1]); }
    let szczyt = Math.min(y0, -f.xh);
    for (const m of znaki) {
      const [d, ax0, ax1, at] = akc[m], dol = LACZACE_DOL.includes(m);
      const dx = m === '\u0328' ? x1 - ax1 : (x0 + x1) / 2 - (ax0 + ax1) / 2, dy = dol ? 0 : szczyt + f.xh;
      for (const c of parsuj(d)) cmd.push(c[0] === 'Z' ? c : [c[0], ...c.slice(1).map((v, k) => v + (k % 2 ? dy : dx))]);
      if (!dol) szczyt = at + dy;
    }
    return {adv: b.adv, cmd};
  }
  function glif(kid, ch) {
    const kl = kid + '|' + ch; let g = glify.get(kl); if (g) return g;
    const f = K[kid], z = f.g[ch];
    if (z) g = {adv: z[0], cmd: parsuj(z[1])};
    else {
      g = zloz(kid, f, ch);
      if (!g) { const baza = ch.normalize('NFD')[0], zast = f.g[baza] ? baza : /\s/.test(ch) ? ' ' : '?'; g = {adv: f.g[zast][0], cmd: parsuj(f.g[zast][1]), brak: true}; }
    }
    glify.set(kl, g); return g;
  }
  // znaki z tekstu, których krój nie ma i nie da się ich złożyć (na metce będą bez akcentu albo jako „?”)
  function brakujace(tekst, kid) {
    kid = kroj(kid);
    return Array.from(new Set(Array.from(String(tekst || '')))).filter((ch) => ch.trim() && glif(kid, ch).brak);
  }
  const capDoEm = (kid, cap) => cap / (K[kroj(kid)].cap / 1000);
  const emDoCap = (kid, em) => em * K[kroj(kid)].cap / 1000;
  function szer(s, kid, em, od) {
    kid = kroj(kid); const f = K[kid], z = Array.from(s || ''); let w = 0;
    for (let i = 0; i < z.length; i++) { w += glif(kid, z[i]).adv; if (i < z.length - 1) w += f.k[z[i] + z[i + 1]] || 0; }
    return w * em / 1000 + (z.length > 1 ? (od || 0) / 100 * em * (z.length - 1) : 0);
  }
  function sciezka(s, kid, em, od, x, y) {
    kid = kroj(kid); const f = K[kid], z = Array.from(s || ''), sk = em / 1000, sp = (od || 0) / 100 * em; let cx = x, out = '';
    z.forEach((ch, i) => {
      const g = glif(kid, ch);
      for (const c of g.cmd) {
        if (c[0] === 'Z') { out += 'Z'; continue; }
        out += c[0];
        for (let j = 1; j < c.length; j += 2) out += (j > 1 ? ' ' : '') + N(cx + c[j] * sk) + ' ' + N(y + c[j + 1] * sk);
      }
      cx += g.adv * sk + sp + (i < z.length - 1 ? (f.k[ch + z[i + 1]] || 0) * sk : 0);
    });
    return out;
  }
  // napis wyrównany do x (l, s = środek, p) z linią bazową na y
  function napis(s, o) {
    const em = o.em, w = szer(s, o.kroj, em, o.od);
    const x0 = o.wyr === 's' ? o.x - w / 2 : o.wyr === 'p' ? o.x - w : o.x;
    return {t: 'p', d: sciezka(s, o.kroj, em, o.od, x0, o.y), fill: o.kolor, op: o.op, w};
  }
  function zawin(s, kid, em, od, maxW) {
    const wiersze = [];
    for (const akapit of String(s || '').split('\n')) {
      const slowa = akapit.split(/\s+/).filter(Boolean); let l = '';
      for (const sl of slowa) { const t = l ? l + ' ' + sl : sl; if (!l || szer(t, kid, em, od) <= maxW) l = t; else { wiersze.push(l); l = sl; } }
      if (l) wiersze.push(l);
    }
    return wiersze;
  }

  /* ---------- symbole konserwacji (ISO 3758, kolejność GINETEX), rysowane w kwadracie s × s ---------- */
  function symbol(kod, x, y, s, kolor) {
    const P = (u, v) => [x + u * s, y + v * s], sw = 0.068 * s, el = [];
    const kreska = (pkt, zamk) => el.push({t: 'p', d: zamk ? wielokat(pkt.map((p) => P(p[0], p[1]))) : linia(pkt.map((p) => P(p[0], p[1]))), stroke: kolor, sw, cap: 'round', lj: 'round'});
    const sc = (d) => el.push({t: 'p', d, stroke: kolor, sw, cap: 'round', lj: 'round'});
    const kropka = (u, v) => el.push({t: 'p', d: elipsa(...P(u, v), 0.062 * s, 0.062 * s), fill: kolor});
    const krzyz = (a, b, c, d) => { kreska([[a, b], [c, d]]); kreska([[c, b], [a, d]]); };
    const litera = (t, u, v, cap) => { const em = capDoEm('sofia-gruby', cap * s); el.push(napis(t, {kroj: 'sofia-gruby', em, od: 0, x: x + u * s, y: y + v * s + cap * s / 2, wyr: 's', kolor})); };
    const belki = (n, v0) => { for (let i = 0; i < n; i++) kreska([[0.2, v0 + i * 0.1], [0.8, v0 + i * 0.1]]); };
    // balia: n półfal wody; prawa ścianka może zaczynać się niżej (ręka przy praniu ręcznym ją zasłania)
    const balia = (n = 4, prawa = [0.95, 0.12]) => {
      kreska([[0.05, 0.12], [0.17, 0.74], [0.83, 0.74], prawa]);
      let d = 'M' + N(P(0.085, 0.27)[0]) + ' ' + N(P(0.085, 0.27)[1]), u = 0.085; const hw = (0.915 - 0.085) / 4;
      for (let i = 0; i < n; i++) { const c = P(u + hw / 2, 0.27 + (i % 2 ? 0.09 : -0.09)), e = P(u + hw, 0.27); d += 'Q' + N(c[0]) + ' ' + N(c[1]) + ' ' + N(e[0]) + ' ' + N(e[1]); u += hw; }
      el.push({t: 'p', d, stroke: kolor, sw, cap: 'round', lj: 'round'});
    };
    const kwadrat = () => kreska([[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]], true);
    const g = kod[0];
    if (kod === 'reczne') {
      // ręka grzbietem do góry wchodzi do wody z prawej; fala i ścianka kończą się na jej obrysie
      balia(2, [0.915, 0.3]);
      const Q = (u, v) => N(P(u, v)[0]) + ' ' + N(P(u, v)[1]);
      sc(`M${Q(0.97, 0.03)}L${Q(0.46, 0.3)}C${Q(0.38, 0.34)} ${Q(0.4, 0.45)} ${Q(0.49, 0.43)}L${Q(0.6, 0.41)}C${Q(0.58, 0.47)} ${Q(0.6, 0.53)} ${Q(0.66, 0.52)}C${Q(0.71, 0.51)} ${Q(0.73, 0.45)} ${Q(0.74, 0.39)}L${Q(0.99, 0.25)}`);
    } else if (kod === 'nie') { balia(); krzyz(0.02, 0.02, 0.98, 0.84); }
    else if (g === 'p' && kod !== 'pnie') {
      const m = /^p(\d+)(bd|d)?$/.exec(kod); balia(); litera(m[1], 0.5, 0.53, 0.26);
      if (m[2]) belki(m[2] === 'bd' ? 2 : 1, 0.86);
    } else if (g === 'w') {
      kreska([[0.5, 0.1], [0.95, 0.86], [0.05, 0.86]], true);
      if (kod === 'wt') { kreska([[0.34, 0.8], [0.54, 0.47]]); kreska([[0.5, 0.8], [0.66, 0.54]]); }
      if (kod === 'wnie') krzyz(0.06, 0.06, 0.94, 0.92);
    } else if (g === 's') {
      kwadrat(); el.push({t: 'p', d: elipsa(...P(0.5, 0.5), 0.3 * s, 0.3 * s), stroke: kolor, sw});
      if (kod === 's1') kropka(0.5, 0.5);
      if (kod === 's2') { kropka(0.41, 0.5); kropka(0.59, 0.5); }
      if (kod === 'snie') krzyz(0.04, 0.04, 0.96, 0.96);
    } else if (g === 'n') {
      kwadrat();
      const k = kod.replace(/c$/, '');
      if (k === 'nsznur') kreska([[0.5, 0.24], [0.5, 0.76]]);
      if (k === 'nocieka') { kreska([[0.4, 0.24], [0.4, 0.76]]); kreska([[0.6, 0.24], [0.6, 0.76]]); }
      if (k === 'nplasko') kreska([[0.24, 0.5], [0.76, 0.5]]);
      if (k === 'nplaskoo') { kreska([[0.24, 0.42], [0.76, 0.42]]); kreska([[0.24, 0.58], [0.76, 0.58]]); }
      if (/c$/.test(kod)) { kreska([[0.1, 0.27], [0.27, 0.1]]); kreska([[0.1, 0.41], [0.41, 0.1]]); }
    } else if (g === 'i') {
      const Q = (u, v) => N(P(u, v)[0]) + ' ' + N(P(u, v)[1]);
      sc(`M${Q(0.06, 0.8)}L${Q(0.94, 0.8)}L${Q(0.94, 0.47)}L${Q(0.4, 0.47)}C${Q(0.2, 0.47)} ${Q(0.09, 0.62)} ${Q(0.06, 0.8)}Z`);
      sc(`M${Q(0.5, 0.47)}L${Q(0.55, 0.27)}L${Q(0.86, 0.27)}L${Q(0.88, 0.47)}`);
      const n = {i1: 1, i2: 2, i3: 3}[kod] || 0, dx = 0.15;
      for (let i = 0; i < n; i++) kropka(0.6 + (i - (n - 1) / 2) * dx, 0.635);
      if (kod === 'inie') krzyz(0.03, 0.14, 0.97, 0.94);
    } else {
      // czyszczenie profesjonalne: koło z literą, belka = łagodnie, krzyż = nie
      const lit = kod === 'pnie' ? '' : kod === 'Wnie' ? 'W' : kod[0];
      el.push({t: 'p', d: elipsa(...P(0.5, 0.44), 0.36 * s, 0.36 * s), stroke: kolor, sw});
      if (lit) litera(lit, 0.5, 0.44, 0.32);
      if (/d$/.test(kod)) belki(1, 0.92);
      if (kod === 'pnie' || kod === 'Wnie') krzyz(0.08, 0.02, 0.92, 0.86);
    }
    return el;
  }
  // SVG symbolu do przycisków w panelu (kolor z CSS przez currentColor)
  function symbolSvg(kod) {
    const el = symbol(kod, 1, 1, 10, 'currentColor');
    return '<svg viewBox="0 0 12 12" aria-hidden="true">' + el.map((e) => e.fill ? `<path d="${e.d}" fill="currentColor"/>` : `<path d="${e.d}" fill="none" stroke="currentColor" stroke-width="${N(e.sw)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + '</svg>';
  }
  function kodySymboli(t) {
    return D.KOLEJNOSC.map((g) => {
      let k = t.s && t.s[g]; if (!k || k === 'brak' || !D.SYMBOLE[g].opcje[k]) return null;
      if (g === 'naturalne' && t.cien) k += 'c';
      return {g, k};
    }).filter(Boolean);
  }
  function opisPrania(t, jez) {
    return kodySymboli(t).map(({g, k}) => {
      const baza = D.SYMBOLE[g].opcje[k.replace(/c$/, '')]; let s = baza[jez];
      if (/c$/.test(k)) s += ' ' + D.CIEN[jez];
      return s;
    }).join('. ') + '.';
  }

  /* ---------- EAN-13 ---------- */
  const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const EAN_R = EAN_L.map((p) => p.replace(/./g, (b) => (b === '1' ? '0' : '1')));
  const EAN_G = EAN_R.map((p) => p.split('').reverse().join(''));
  const EAN_P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  function eanSuma(d12) { let s = 0; for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1); return (10 - (s % 10)) % 10; }
  // przyjmuje 12 albo 13 cyfr; zwraca pełny kod albo błąd
  function ean(tekst) {
    const c = String(tekst || '').replace(/\D/g, '');
    if (c.length === 12) return {kod: c + eanSuma(c)};
    if (c.length === 13) return eanSuma(c.slice(0, 12)) === +c[12] ? {kod: c} : {blad: 'Ostatnia cyfra kodu się nie zgadza (powinna być ' + eanSuma(c.slice(0, 12)) + ').'};
    return c.length ? {blad: 'Kod EAN-13 ma 12 albo 13 cyfr, teraz jest ' + c.length + '.'} : {};
  }
  function kodKreskowy(kod, x, y, modul, wys, kolor) {
    const f = +kod[0]; let b = '101';
    for (let i = 1; i <= 6; i++) b += (EAN_P[f][i - 1] === 'L' ? EAN_L : EAN_G)[+kod[i]];
    b += '01010'; for (let i = 7; i <= 12; i++) b += EAN_R[+kod[i]]; b += '101';
    const el = [], x0 = x + 11 * modul, straz = (i) => i < 3 || (i >= 45 && i < 50) || i >= 92;
    let d = '';
    for (let i = 0; i < b.length;) {
      if (b[i] !== '1') { i++; continue; }
      let j = i; while (j < b.length && b[j] === '1' && straz(j) === straz(i)) j++;
      d += prost(x0 + i * modul, y, (j - i) * modul, wys + (straz(i) ? modul * 5 : 0));
      i = j;
    }
    el.push({t: 'p', d, fill: kolor});
    // cyfry jak w GS1: pierwsza w lewej cichej strefie, przed kodem; potem każda pod swoim znakiem (7 modułów),
    // sześć między lewym a środkowym strażnikiem i sześć między środkowym a prawym; strażniki schodzą tylko w przerwy
    const em = capDoEm('sofia', modul * 6.6), yb = y + wys + modul * 8.2;
    el.push(napis(kod[0], {kroj: 'sofia', em, x: x0 - 4.5 * modul, y: yb, wyr: 's', kolor}));
    for (let i = 0; i < 6; i++) {
      el.push(napis(kod[1 + i], {kroj: 'sofia', em, x: x0 + (3 + 7 * i + 3.5) * modul, y: yb, wyr: 's', kolor}));
      el.push(napis(kod[7 + i], {kroj: 'sofia', em, x: x0 + (50 + 7 * i + 3.5) * modul, y: yb, wyr: 's', kolor}));
    }
    return {el, w: 113 * modul, h: wys + modul * 9};
  }

  /* ---------- wspólne: kolory, nazwa, logo, monogram ---------- */
  // tusz na tle, którego nie wybrała użytkowniczka (białe, kraft): pierwszy kolor marki, który się odcina, inaczej neutralny
  function tusz(M, tlo, pierwszy) {
    for (const k of [pierwszy, M.k2, M.k1]) if (k && kontrast(tlo, k) >= 3) return k;
    return lum(tlo) > 0.3 ? '#1c1a18' : '#ffffff';
  }
  function barwy(M, tryb) {
    if (tryb === 'odwrocone') return {tlo: M.k2, ink: M.k1};
    if (tryb === 'biale') return {tlo: '#ffffff', ink: tusz(M, '#ffffff', M.k2)};
    return {tlo: M.k1, ink: M.k2};
  }
  const nazwaMarki = (M) => { const n = String(M.nazwa || '').trim() || 'NAZWA MARKI'; return M.wielkie ? n.toLocaleUpperCase('pl') : n; };
  function inicjaly(M) {
    const wlasny = String(M.monogram || '').trim(); if (wlasny) return Array.from(wlasny).slice(0, 3).join('');
    const slowa = String(M.nazwa || '').trim().split(/[\s\-&+.]+/).filter(Boolean);
    const lit = slowa.length > 1 ? slowa.slice(0, 3).map((s) => Array.from(s)[0]) : Array.from(slowa[0] || 'M').slice(0, 1);
    return lit.join('').toLocaleUpperCase('pl');
  }
  function monogram(M, cx, cy, roz, ink) {
    const el = [], ob = M.obwodka || 'kolo', sw = Math.max(0.25, roz * 0.035), lit = inicjaly(M);
    if (ob === 'kolo') el.push({t: 'p', d: elipsa(cx, cy, roz / 2 - sw / 2, roz / 2 - sw / 2), stroke: ink, sw});
    if (ob === 'kwadrat') el.push({t: 'p', d: prost(cx - roz / 2 + sw / 2, cy - roz / 2 + sw / 2, roz - sw, roz - sw), stroke: ink, sw});
    if (ob === 'romb') el.push({t: 'p', d: wielokat([[cx, cy - roz / 2 + sw], [cx + roz / 2 - sw, cy], [cx, cy + roz / 2 - sw], [cx - roz / 2 + sw, cy]]), stroke: ink, sw, lj: 'miter'});
    const wew = ob === 'brak' ? roz : ob === 'romb' ? roz * 0.5 : roz * 0.68;
    let cap = wew * (lit.length > 2 ? 0.36 : lit.length > 1 ? 0.48 : 0.62);
    const w1 = szer(lit, M.kroj, capDoEm(M.kroj, 1), Math.min(M.od || 0, 12));
    if (w1 * cap > wew * 0.92) cap = wew * 0.92 / w1;
    el.push(napis(lit, {kroj: M.kroj, em: capDoEm(M.kroj, cap), od: Math.min(M.od || 0, 12), x: cx, y: cy + cap / 2, wyr: 's', kolor: ink}));
    return el;
  }
  function logoEl(M, x, y, w, h, wyr, kolor) {
    const L = M.logo; if (!L || !L.w) return {el: [], w: 0, h: 0};
    const s = Math.min(w / L.w, h / L.h), lw = L.w * s, lh = L.h * s;
    const lx = wyr === 'l' ? x : wyr === 'p' ? x + w - lw : x + (w - lw) / 2;
    return {el: [{t: 'img', x: lx, y: y + (h - lh) / 2, w: lw, h: lh, kolor}], w: lw, h: lh};
  }
  // logo, monogram, nazwa, hasło i dodatkowe wiersze ułożone w polu (x, y, w, h)
  function blokMarki(M, pole, o) {
    const el = [], uwagi = [], ink = o.ink, wyr = o.wyr || 's';
    // układ: napis, znak-napis, znak; znak to logo z pliku albo monogram (wybór w zestawie marki)
    const ukl = o.uklad || 'napis', zZnakiem = ukl === 'znak' || ukl === 'znak-napis';
    const znak = zZnakiem ? (M.logo && M.znak !== 'monogram' ? 'logo' : 'monogram') : null;
    const zTekstem = ukl !== 'znak';
    const wiersze = [];
    if (zTekstem && o.nazwa !== false) wiersze.push({s: o.nazwaTekst || nazwaMarki(M), kroj: M.kroj, rel: 1, od: M.od || 0, nazwa: true});
    if (zTekstem && o.haslo && String(M.haslo || '').trim()) wiersze.push({s: String(M.haslo).trim(), kroj: M.kroj, rel: o.relHasla || 0.4, od: Math.max(6, (M.od || 0) * 0.5)});
    (o.dodatki || []).forEach((d) => { if (d.s) wiersze.push(Object.assign({kroj: M.kroj, rel: 0.4, od: 8}, d)); });
    let tx = pole.x, ty = pole.y, tw = pole.w, th = pole.h;
    if (znak) {
      const bok = wiersze.length && pole.w / pole.h > 2.4;
      const zw = wiersze.length ? (bok ? Math.min(pole.h, pole.w * 0.3) : pole.w) : pole.w;
      const zh = wiersze.length ? (bok ? pole.h : pole.h * (o.relZnaku || 0.46)) : pole.h;
      const skz = o.skalaZnaku || 1;
      if (znak === 'logo') {
        const r = logoEl(M, pole.x + (zw - zw * skz) / 2, pole.y + (bok ? (pole.h - zh * skz) / 2 : 0), zw * skz, zh * skz, bok ? 's' : wyr, ink);
        el.push(...r.el);
      } else {
        const roz = Math.min(zw, zh) * skz;
        const cx = bok ? pole.x + zw / 2 : wyr === 'l' ? pole.x + roz / 2 : wyr === 'p' ? pole.x + pole.w - roz / 2 : pole.x + pole.w / 2;
        el.push(...monogram(M, cx, pole.y + (bok ? pole.h / 2 : roz / 2 + (zh - roz) / 2), roz, ink));
      }
      if (bok) { tx = pole.x + zw + Math.max(1.5, pole.h * 0.25); tw = pole.x + pole.w - tx; }
      else { ty = pole.y + zh + Math.max(1, pole.h * 0.06); th = pole.y + pole.h - ty; }
    }
    if (!wiersze.length) return {el, uwagi};
    // wielkość: największa, przy której wszystkie wiersze mieszczą się w polu, razy skala z suwaka
    const odstepy = wiersze.slice(1).map((w, i) => 0.62 * Math.max(w.rel, wiersze[i].rel * 0.7));
    const sumaH = wiersze.reduce((a, w) => a + w.rel, 0) + odstepy.reduce((a, b) => a + b, 0);
    let cap = th / sumaH;
    for (const w of wiersze) { const s1 = szer(w.s, w.kroj, capDoEm(w.kroj, w.rel), w.od); if (s1 > 0) cap = Math.min(cap, tw / s1); }
    if (o.maxCap) cap = Math.min(cap, o.maxCap);
    cap *= (o.skala || 82) / 100;
    // drobne wiersze (hasło) nie schodzą poniżej minimum drukarni, o ile mieszczą się w szerokości i są mniejsze od nazwy
    const rozmiary = () => wiersze.map((w) => {
      const c = cap * w.rel;
      if (w.nazwa || !o.minCap || c >= o.minCap) return c;
      const s1 = szer(w.s, w.kroj, capDoEm(w.kroj, 1), w.od);
      return Math.max(c, Math.min(o.minCap, s1 > 0 ? tw / s1 : c, cap * 0.8));
    });
    const wysokosc = (cs) => cs.reduce((a, c) => a + c, 0) + odstepy.reduce((a, d) => a + cap * d, 0);
    let cs = rozmiary(), wys = wysokosc(cs);
    for (let i = 0; i < 6 && wys > th + 0.01; i++) { cap *= th / wys; cs = rozmiary(); wys = wysokosc(cs); }
    let y = ty + (th - wys) / 2;
    if (o.dociagnij === 'gora') y = ty;
    const x = wyr === 'l' ? tx : wyr === 'p' ? tx + tw : tx + tw / 2;
    wiersze.forEach((w, i) => {
      const c = cs[i]; y += c;
      el.push(napis(w.s, {kroj: w.kroj, em: capDoEm(w.kroj, c), od: w.od, x, y, wyr, kolor: ink}));
      if (o.minCap && c < o.minCap - 0.005) uwagi.push((w.nazwa ? 'Nazwa' : 'Napis „' + w.s.slice(0, 24) + '”') + ' ma ' + mmTxt(c) + ' mm wysokości. ' + (o.minOpis || ''));
      y += i < odstepy.length ? cap * odstepy[i] : 0;
    });
    return {el, uwagi, cap};
  }
  function ramka(rodzaj, w, h, ink, x = 0, y = 0) {
    if (rodzaj === 'linia') return [{t: 'p', d: prost(x + 1.2, y + 1.2, w - 2.4, h - 2.4), stroke: ink, sw: 0.25}];
    if (rodzaj === 'podwojna') return [{t: 'p', d: prost(x + 0.9, y + 0.9, w - 1.8, h - 1.8), stroke: ink, sw: 0.2}, {t: 'p', d: prost(x + 1.5, y + 1.5, w - 3, h - 3), stroke: ink, sw: 0.2}];
    if (rodzaj === 'przerywana') return [{t: 'p', d: prost(x + 1.3, y + 1.3, w - 2.6, h - 2.6), stroke: ink, sw: 0.25, dash: [1, 0.7]}];
    return [];
  }
  const nic = (tlo, ink) => mieszaj(tlo, ink, 0.45);
  const MIN_TKANA = 'W metce tkanej litery poniżej 1,5 mm się nie utkają: powiększ metkę albo zmniejsz odstęp liter.';
  const MIN_DRUK = 'Poniżej 1 mm napis na tkaninie się rozleje.';
  const pomoc = (d, dash, o) => Object.assign({t: 'p', d, stroke: POMOC, sw: 0.2, dash}, o || {});
  // linia cięcia: jedna cienka kreska w kolorze, który odcina się od tła pod nią (bez obwódki, żeby nie wyglądała jak ramka).
  // Prostokąt (prosty) w PDF zastępują znaczniki w rogach poza spadem; kształty (zaokrąglone, koło, ścięte rogi, otwór) zostają.
  const naTle = (tlo) => (kontrast(tlo || '#ffffff', '#000000') >= kontrast(tlo || '#ffffff', '#ffffff') ? '#000000' : '#ffffff');
  const RX_PROST = /^M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)Z$/;
  const czyProstokat = (d) => { const m = RX_PROST.exec(d); if (!m) return false; const v = m.slice(1).map(Number); return v[1] === v[3] && v[2] === v[4] && v[5] === v[7] && v[6] === v[0]; };
  const liniaCiecia = (d, tlo, prosty) => pomoc(d, null, {sw: 0.15, ciecie: true, kolor: naTle(tlo), prosty: prosty == null ? czyProstokat(d) : prosty});
  const PRZERYW = [1.2, 0.8], KROPKI = [0.25, 0.6];
  function sprawdzKontrast(b, uwagi) { if (kontrast(b.tlo, b.ink) < 2.2) uwagi.push('Napis słabo odcina się od tła: wybierz ciemniejszy napis albo jaśniejsze tło.'); }

  // metka z tkaniny w czterech złożeniach: twarz w × h, zawartość rysuje funkcja tresc(x, y, w, h)
  function tasma(o) {
    const {w, h, zl, widok, b, mat} = o; const el = [], pom = [];
    const fakt = (d) => ({t: 'fakt', d, mat, ziarno: o.ziarno || 7});
    let x0 = 0, y0 = 0, x1 = w, y1 = h, opis = '';
    const twarz = (x, y, tylem) => { const t = o.tresc(x, y, w, h); return tylem ? przeksztalcEl(t, obrot180(x + w / 2, y + h / 2)) : t; };
    if (widok === 'druk') {
      if (zl === 'konce') {
        x1 = w + 2 * Z; el.push({t: 'p', d: prost(0, 0, x1, h), fill: b.tlo, tlo: true}, ...twarz(Z, 0));
        pom.push(pomoc(linia([[Z, 0], [Z, h]]), PRZERYW), pomoc(linia([[Z + w, 0], [Z + w, h]]), PRZERYW));
        opis = 'rozłożona ' + mmTxt(x1) + ' × ' + mmTxt(h) + ' mm, po ' + Z + ' mm na zakładki';
      } else if (zl === 'petelka') {
        y1 = 2 * h + 2 * Z; el.push({t: 'p', d: prost(0, 0, w, y1), fill: b.tlo, tlo: true}, ...twarz(0, Z));
        if (o.tyl) el.push(...twarz(0, Z + h, true));
        pom.push(pomoc(linia([[0, Z + h], [w, Z + h]]), PRZERYW), pomoc(linia([[0, Z], [w, Z]]), KROPKI), pomoc(linia([[0, Z + 2 * h], [w, Z + 2 * h]]), KROPKI));
        opis = 'rozłożona ' + mmTxt(w) + ' × ' + mmTxt(y1) + ' mm, zgięta na pół, po ' + Z + ' mm do wszycia';
      } else if (zl === 'mitra') {
        const a = Z + h; x1 = 2 * a + w;
        el.push({t: 'p', d: prost(0, 0, x1, h), fill: b.tlo, tlo: true}, ...twarz(a, 0));
        pom.push(pomoc(linia([[a, h], [a - h, 0]]), PRZERYW), pomoc(linia([[a + w, h], [a + w + h, 0]]), PRZERYW));
        opis = 'rozłożona ' + mmTxt(x1) + ' × ' + mmTxt(h) + ' mm, końce zagięte pod 45°';
      } else {
        el.push({t: 'p', d: prost(0, 0, w, h), fill: b.tlo, tlo: true}, ...twarz(0, 0));
        pom.push(pomoc(prost(1, 1, w - 2, h - 2), KROPKI));
        opis = 'płaska, szew 1 mm od brzegu';
      }
      return {x0, y0, x1, y1, el, pomoc: pom, opis, ciecie: prost(x0, y0, x1 - x0, y1 - y0)};
    }
    // widok „jak wszyta”: sama twarz z fakturą, szwy nicią, cień zagięcia płaskim kolorem
    const n = o.nic || nic(b.tlo, b.ink), cien = ciemniej(b.tlo, 0.14);
    if (zl === 'mitra') {
      const tr = wielokat([[-h, 0], [w + h, 0], [w, h], [0, h]]);
      el.push({t: 'p', d: prost(-h, -Z, h, Z) + prost(w, -Z, h, Z), fill: ciemniej(b.tlo, 0.1)}, fakt(prost(-h, -Z, h, Z) + prost(w, -Z, h, Z)));
      el.push({t: 'p', d: tr, fill: b.tlo, tlo: true}, ...twarz(0, 0), fakt(tr));
      el.push({t: 'p', d: linia([[-h, 0], [0, h]]) + linia([[w + h, 0], [w, h]]), stroke: cien, sw: 0.3});
      x0 = -h; x1 = w + h; y0 = -Z;
    } else {
      const d = prost(0, 0, w, h);
      el.push({t: 'p', d, fill: b.tlo, tlo: true}, ...twarz(0, 0), fakt(d));
      if (zl === 'plaska') el.push({t: 'p', d: prost(1, 1, w - 2, h - 2), stroke: n, sw: 0.32, dash: [0.9, 0.55], cap: 'round'});
      if (zl === 'konce') {
        el.push({t: 'p', d: prost(0, 0, 0.45, h) + prost(w - 0.45, 0, 0.45, h), fill: cien});
        el.push({t: 'p', d: linia([[1.6, 0.6], [1.6, h - 0.6]]) + linia([[w - 1.6, 0.6], [w - 1.6, h - 0.6]]), stroke: n, sw: 0.32, dash: [0.9, 0.55], cap: 'round'});
      }
      if (zl === 'petelka') el.push({t: 'p', d: prost(0, h - 0.4, w, 0.4), fill: cien});
    }
    return {x0, y0, x1, y1, el, pomoc: pom, opis};
  }

  /* ---------- typy ---------- */
  function scenaGlowna(M, t, widok) {
    const b = barwy(M, t.kolory), uwagi = []; sprawdzKontrast(b, uwagi);
    const m = 2 + (t.ramka && t.ramka !== 'brak' ? 1.2 : 0) + (t.zl === 'plaska' ? 0.6 : 0);
    const tkana = t.mat === 'tkana';
    const sc = tasma({w: t.w, h: t.h, zl: t.zl, widok, b, mat: t.mat, tresc: (x, y, w, h) => {
      const r = blokMarki(M, {x: x + m, y: y + m, w: w - 2 * m, h: h - 2 * m}, {ink: b.ink, uklad: t.uklad, wyr: t.wyr, skala: t.skala, haslo: t.haslo, minCap: tkana ? 1.5 : 1, minOpis: tkana ? MIN_TKANA : MIN_DRUK});
      uwagi.push(...r.uwagi);
      return [...ramka(t.ramka, w, h, b.ink, x, y), ...r.el];
    }});
    sc.uwagi = Array.from(new Set(uwagi)); sc.wymiar = mmTxt(t.w) + ' × ' + mmTxt(t.h) + ' mm';
    return sc;
  }
  function scenaRozmiar(M, t, widok, roz) {
    const b = barwy(M, t.kolory), uwagi = []; sprawdzKontrast(b, uwagi);
    const r = roz || (t.wybrane && t.wybrane[0]) || 'M', tkana = t.mat === 'tkana';
    const sc = tasma({w: t.w, h: t.h, zl: t.zl, widok, b, mat: t.mat, tyl: false, ziarno: 11, tresc: (x, y, w, h) => {
      const el = [], m = 1.6, pole = {x: x + m, y: y + m, w: w - 2 * m, h: h - 2 * m};
      const kr = M.kroj, dlugi = Array.from(r).length > 2;
      let capR = Math.min(pole.h * (t.marka ? 0.5 : 0.62), pole.w / Math.max(0.01, szer(r, kr, capDoEm(kr, 1), dlugi ? 0 : 4)) * 0.9);
      const capM = t.marka ? Math.max(1.2, Math.min(capR * 0.3, pole.w / Math.max(0.01, szer(nazwaMarki(M), kr, capDoEm(kr, 1), M.od || 0)))) : 0;
      const odst = t.marka ? capR * 0.35 : 0, wys = capR + odst + capM; let yy = pole.y + (pole.h - wys) / 2 + capR;
      el.push(napis(r, {kroj: kr, em: capDoEm(kr, capR), od: dlugi ? 0 : 4, x: x + w / 2, y: yy, wyr: 's', kolor: b.ink}));
      if (t.marka) { yy += odst + capM; el.push(napis(nazwaMarki(M), {kroj: kr, em: capDoEm(kr, capM), od: M.od || 0, x: x + w / 2, y: yy, wyr: 's', kolor: b.ink})); if (tkana && capM < 1.5) uwagi.push('Nazwa pod rozmiarem ma ' + mmTxt(capM) + ' mm. ' + MIN_TKANA); }
      return el;
    }});
    sc.uwagi = Array.from(new Set(uwagi)); sc.wymiar = mmTxt(t.w) + ' × ' + mmTxt(t.h) + ' mm';
    return sc;
  }
  function skladTekst(t, jez) {
    const czesci = (t.czesci || []).filter((c) => (c.wl || []).some((w) => +w[1] > 0));
    return czesci.map((c) => {
      const wl = c.wl.filter((w) => +w[1] > 0).slice().sort((a, b) => b[1] - a[1]);
      return {czesc: D.CZESCI.find((x) => x.id === c.id) || D.CZESCI[0], wl: wl.map((w) => ({pr: +w[1], wl: D.WLOKNA.find((x) => x.id === w[0]) || D.WLOKNA[0]}))};
    });
  }
  function sumaSkladu(c) { return (c.wl || []).reduce((a, w) => a + (+w[1] || 0), 0); }
  function scenaSklad(M, t, widok) {
    const b = barwy(M, t.kolory), uwagi = [], el = [], w = t.w, pad = 2.4;
    const jez = ['pl', 'en', 'de'].filter((j) => (t.jezyki || ['pl']).includes(j)); if (!jez.length) jez.push('pl');
    const em = (t.pt || 6) * 25.4 / 72, kr = 'sofia', krB = 'sofia-gruby', lh = em * 1.22, maxW = w - 2 * pad;
    const gora = t.zl === 'plaska' ? Z : 0;
    let y = gora + 2.6;
    const wiersz = (s, k, kolor) => { for (const l of zawin(s, k, em, 0, maxW)) { y += em * 0.72; el.push(napis(l, {kroj: k, em, x: w / 2, y, wyr: 's', kolor: kolor || b.ink})); y += lh - em * 0.72; } };
    if (t.marka) { const cap = Math.min(2.2, maxW / Math.max(0.01, szer(nazwaMarki(M), M.kroj, capDoEm(M.kroj, 1), M.od || 0))); y += cap; el.push(napis(nazwaMarki(M), {kroj: M.kroj, em: capDoEm(M.kroj, cap), od: M.od || 0, x: w / 2, y, wyr: 's', kolor: b.ink})); y += 2.2; }
    const sk = skladTekst(t);
    // włókno w jednym wierszu we wszystkich językach, a gdy się nie mieści: osobny blok na każdy język (bez łamania nazw)
    const naglowek = (c) => sk.length > 1 || c.czesc.id !== 'wierzch';
    const kompakt = sk.every((c) => (!naglowek(c) || szer(jez.map((j) => c.czesc[j]).join(' / ') + ':', krB, em, 0) <= maxW) && c.wl.every((f) => szer(f.pr + '% ' + jez.map((j) => f.wl[j]).join(' / '), kr, em, 0) <= maxW));
    const bloki = kompakt ? [jez] : jez.map((j) => [j]);
    bloki.forEach((js, bi) => {
      sk.forEach((c, i) => {
        if (naglowek(c)) wiersz(js.map((j) => c.czesc[j]).join(' / ') + ':', krB);
        c.wl.forEach((f) => wiersz(f.pr + '% ' + js.map((j) => f.wl[j]).join(' / '), kr));
        if (i < sk.length - 1) y += lh * 0.3;
      });
      if (bi < bloki.length - 1) y += lh * 0.4;
    });
    (t.czesci || []).forEach((c) => { const s = sumaSkladu(c); if ((c.wl || []).length && s !== 100) uwagi.push((D.CZESCI.find((x) => x.id === c.id) || {pl: 'Skład'}).pl + ': razem ' + s + '%, a musi być 100%.'); });
    if (!sk.length) uwagi.push('Dodaj skład: wybierz włókno i wpisz procent.');
    if (t.zwierzece) { y += lh * 0.3; jez.forEach((j) => wiersz(D.ZWIERZECE[j], kr)); }
    const kody = kodySymboli(t);
    if (kody.length) {
      y += lh * 0.55;
      const n = kody.length, s = Math.min(5, (maxW - (n - 1) * 0.9) / n), gap = Math.min(1.6, (maxW - n * s) / Math.max(1, n - 1)), wsz = n * s + (n - 1) * gap;
      kody.forEach((k, i) => el.push(...symbol(k.k, w / 2 - wsz / 2 + i * (s + gap), y, s, b.ink)));
      y += s + lh * 0.45;
      if (s < 3) uwagi.push('Symbole mają ' + mmTxt(s) + ' mm: na tej szerokości będą mało czytelne. Wybierz szerszą metkę albo usuń suszenie naturalne.');
    }
    if (t.slowa && kody.length) jez.forEach((j) => { wiersz(opisPrania(t, j), kr); y += lh * 0.25; });
    const kraj = D.KRAJE.find((k) => k.id === t.kraj);
    if (kraj) { y += lh * 0.2; wiersz(jez.map((j) => kraj[j]).join(' / '), kr); }
    if (String(t.model || '').trim()) wiersz(String(t.model).trim(), kr);
    if (String(t.uwagi || '').trim()) { y += lh * 0.2; wiersz(String(t.uwagi).trim(), kr); }
    const potrzeba = Math.ceil(y + 2.8);
    const h = t.dl > 0 ? t.dl : Math.max(potrzeba, 30);
    if (t.dl > 0 && potrzeba > t.dl) uwagi.push('Tekst potrzebuje ' + potrzeba + ' mm, a metka ma ' + t.dl + ' mm. Ustaw długość „sama” albo usuń jeden język.');
    if (em < 1.75) uwagi.push('Tekst ' + mmTxt(t.pt) + ' pt jest bardzo drobny: drukarnie zalecają co najmniej 5 pt.');
    sprawdzKontrast(b, uwagi);
    const tlo = {t: 'p', d: prost(0, 0, w, h), fill: b.tlo, tlo: true}, pom = [];
    if (widok === 'druk') {
      if (gora) pom.push(pomoc(linia([[0, gora], [w, gora]]), KROPKI));
      return {x0: 0, y0: 0, x1: w, y1: h, el: [tlo, ...el], pomoc: pom, uwagi, opis: gora ? 'górne ' + Z + ' mm wszywasz w szew boczny' : 'płaska', wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm', ciecie: prost(0, 0, w, h)};
    }
    const e2 = [tlo, ...el, {t: 'fakt', d: prost(0, 0, w, h), mat: t.mat, ziarno: 3}];
    if (gora) e2.push({t: 'p', d: linia([[0.6, gora - 1.2], [w - 0.6, gora - 1.2]]), stroke: nic(b.tlo, b.ink), sw: 0.32, dash: [0.9, 0.55], cap: 'round'});
    return {x0: 0, y0: 0, x1: w, y1: h, el: e2, pomoc: pom, uwagi, opis: '', wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm'};
  }
  function scenaFlaga(M, t, widok) {
    const b = barwy(M, t.kolory), uwagi = []; sprawdzKontrast(b, uwagi);
    const sc = tasma({w: t.w, h: t.h, zl: 'petelka', widok, b, mat: t.mat, tyl: true, ziarno: 5, tresc: (x, y, w, h) => {
      const m = 1.4, r = blokMarki(M, {x: x + m, y: y + m, w: w - 2 * m, h: h - 2 * m}, {ink: b.ink, uklad: t.uklad, wyr: 's', skala: t.skala || 86, haslo: false, minCap: t.mat === 'tkana' ? 1.5 : 1, minOpis: t.mat === 'tkana' ? MIN_TKANA : MIN_DRUK});
      uwagi.push(...r.uwagi); return r.el;
    }});
    sc.uwagi = Array.from(new Set(uwagi)); sc.wymiar = mmTxt(t.w) + ' × ' + mmTxt(t.h) + ' mm';
    if (widok === 'druk') sc.opis = 'rozłożona ' + mmTxt(t.w) + ' × ' + mmTxt(2 * t.h + 2 * Z) + ' mm, zgięcie wystaje z szwu, oba boki z nadrukiem';
    return sc;
  }
  const KRAFT = '#B8915F', CZERPANY = '#F2EEE6';
  function ksztaltHangtagu(t, w, h, o = 0) {
    if (t.ksztalt === 'kolo') return elipsa(w / 2, h / 2, w / 2 + o, h / 2 + o);
    if (t.ksztalt === 'zaokr') return zaokr(-o, -o, w + 2 * o, h + 2 * o, 3.5 + o);
    if (t.ksztalt === 'sciete') { const c = Math.min(w, h) * 0.17 + o * 0.414; return sciete(-o, -o, w + 2 * o, h + 2 * o, c); }
    return prost(-o, -o, w + 2 * o, h + 2 * o);
  }
  function scenaHangtag(M, t, widok, strona, skladany) {
    const w = t.w, h = t.ksztalt === 'kolo' ? t.w : t.h, uwagi = [];
    const b0 = barwy(M, t.kolory), b = {tlo: t.mat === 'kraft' ? KRAFT : t.mat === 'czerpany' && t.kolory === 'biale' ? CZERPANY : b0.tlo, ink: b0.ink};
    if (strona === 'tyl') { b.tlo = t.mat === 'kraft' ? KRAFT : t.tylBialy !== false ? (t.mat === 'czerpany' ? CZERPANY : '#ffffff') : b.tlo; }
    if (b.tlo !== b0.tlo) b.ink = tusz(M, b.tlo, b0.ink);
    sprawdzKontrast(b, uwagi);
    const ro = (t.otwor || 5) / 2, oy = t.ksztalt === 'kolo' ? Math.max(4, ro + 2.6) : Math.max(6, ro + 3.4), ox = w / 2;
    const otwor = elipsa(ox, oy, ro, ro, true), ksz = ksztaltHangtagu(t, w, h);
    const el = [], pom = [], spad = widok === 'druk' ? 3 : 0, bez = 3;
    el.push({t: 'p', d: (spad ? ksztaltHangtagu(t, w, h, spad) : ksz) + (widok === 'druk' ? '' : otwor), fill: b.tlo, tlo: !spad});
    const dolOtworu = oy + ro + (t.oczko ? 1.3 : 0);
    if (strona !== 'tyl') {
      const pole = {x: bez + 1, y: dolOtworu + 3, w: w - 2 * bez - 2, h: h - dolOtworu - 3 - bez - 2};
      if (t.ksztalt === 'kolo') { pole.x = w * 0.16; pole.w = w * 0.68; pole.h = h * 0.62 - pole.y + h * 0.2; }
      const r = blokMarki(M, pole, {ink: b.ink, uklad: t.uklad, wyr: 's', skala: t.skala || 80, haslo: t.haslo, maxCap: w * 0.14, minCap: 1.2, minOpis: 'Tak mały napis będzie trudno przeczytać.'});
      el.push(...r.el); uwagi.push(...r.uwagi);
    } else {
      el.push(...tylHangtagu(M, t, w, h, dolOtworu, b, uwagi, spad, skladany ? 0 : spad));
    }
    if (widok === 'druk') {
      pom.push(liniaCiecia(ksz, b.tlo), liniaCiecia(otwor, b.tlo, false), pomoc(ksztaltHangtagu(t, w, h, -bez), KROPKI));
      return {x0: -spad, y0: -spad, x1: w + spad, y1: h + spad, el, pomoc: pom, uwagi, spad, ciecie: ksz + otwor, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm', opis: 'spad ' + spad + ' mm, otwór ø ' + mmTxt(t.otwor || 5) + ' mm'};
    }
    el.push({t: 'fakt', d: ksz + otwor, mat: t.mat, ziarno: strona === 'tyl' ? 21 : 19});
    el.push({t: 'p', d: ksz + otwor, stroke: ciemniej(b.tlo, 0.12), sw: 0.25});
    let y0 = 0;
    if (t.oczko) el.push({t: 'p', d: elipsa(ox, oy, ro + 1.3, ro + 1.3) + elipsa(ox, oy, ro, ro, true), fill: '#B7B2A8'}, {t: 'p', d: elipsa(ox, oy, ro + 1.3, ro + 1.3), stroke: '#8E8980', sw: 0.2}, {t: 'p', d: elipsa(ox, oy, ro + 0.35, ro + 0.35), stroke: '#D9D5CD', sw: 0.25});
    if (t.sznurek) {
      const s = t.sznurek, sw = 0.9;
      el.push({t: 'p', d: `M${N(ox - 0.6)} ${N(oy)}C${N(ox - 4)} ${N(oy - 8)} ${N(ox - 3)} ${N(-12)} ${N(ox + 1)} ${N(-16)}`, stroke: s, sw, cap: 'round'},
        {t: 'p', d: `M${N(ox + 0.6)} ${N(oy)}C${N(ox + 3)} ${N(oy - 6)} ${N(ox + 4.5)} ${N(-10)} ${N(ox + 2.5)} ${N(-16)}`, stroke: ciemniej(s, 0.12), sw, cap: 'round'});
      y0 = -16;
    }
    return {x0: 0, y0, x1: w, y1: h, el, pomoc: pom, uwagi, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm'};
  }
  function tylHangtagu(M, t, w, h, dolOtworu, b, uwagi, spad = 0, spadL = spad) {
    const el = [], pad = 4.5, sans = 'sofia', ink = b.ink;
    const pasek = Math.min(14, h * 0.15), wsk = t.ksztalt === 'kolo';
    const pola = [];
    const p = t.pola || {};
    if (p.model !== false) pola.push(['Model', p.modelT]);
    if (p.rozmiar !== false) pola.push(['Rozmiar', p.rozmiarT]);
    if (p.kolor !== false) pola.push(['Kolor', p.kolorT]);
    if (p.sklad !== false) pola.push(['Skład', M.skladKrotki || '']);
    if (p.cena !== false) pola.push(['Cena', p.cenaT]);
    const kod = ean(t.ean);
    if (kod.blad) uwagi.push(kod.blad);
    const dol = (wsk ? h * 0.82 : h - pasek) - (kod.kod ? 20 : 0) - 3;
    let y = dolOtworu + 5;
    const x0 = wsk ? w * 0.2 : pad, x1 = wsk ? w * 0.8 : w - pad;
    const capE = 1.7, emE = capDoEm('sofia-gruby', capE), emV = capDoEm(sans, 2.1);
    const krok = Math.max(7, Math.min(11, (dol - y) / Math.max(1, pola.length)));
    pola.forEach(([et, v]) => {
      if (y + krok > dol + 2) return;
      y += capE;
      el.push(napis(et.toLocaleUpperCase('pl'), {kroj: 'sofia-gruby', em: emE, od: 12, x: x0, y, wyr: 'l', kolor: ink}));
      const wart = String(v || '').trim();
      if (t.tyl === 'wpisane' && wart) {
        const wiersze = zawin(wart, sans, emV, 0, x1 - x0).slice(0, 2);
        wiersze.forEach((l, i) => el.push(napis(l, {kroj: sans, em: emV, x: x0, y: y + 3.4 + i * 3.2, wyr: 'l', kolor: ink})));
      }
      el.push({t: 'p', d: prost(x0, y + 5.2, x1 - x0, 0.2), fill: mieszaj(b.tlo, ink, 0.35)});
      y += krok - capE;
    });
    if (kod.kod) {
      // kreski zawsze czarne na białym polu: czytnik nie widzi jasnych ani czerwonych kresek
      const mod = Math.min(0.264, (x1 - x0) / 113), k = kodKreskowy(kod.kod, w / 2 - 113 * mod / 2, dol + 2, mod, 11, '#000000');
      const tloK = {t: 'p', d: prost(w / 2 - 113 * mod / 2, dol + 1, 113 * mod, k.h + 2.5), fill: '#ffffff'};
      el.push(tloK, ...k.el);
    }
    if (!wsk) {
      el.push({t: 'p', d: dolKsztaltu(t, w, h, spad, h - pasek, spadL), fill: M.k1});
      const naz = nazwaMarki(M), cap = Math.min(pasek * 0.34, (w - 10) / Math.max(0.01, szer(naz, M.kroj, capDoEm(M.kroj, 1), M.od || 0)));
      el.push(napis(naz, {kroj: M.kroj, em: capDoEm(M.kroj, cap), od: M.od || 0, x: w / 2, y: h - pasek / 2 + cap / 2, wyr: 's', kolor: M.k2}));
    }
    return el;
  }
  // dolna część kształtu hangtagu od wysokości yg (pasek z marką), z tymi samymi rogami i spadem co kształt
  function dolKsztaltu(t, w, h, o, yg, oL = o) {
    const P = (a, b) => N(a) + ' ' + N(b), L = -oL, R = w + o, D = h + o;
    if (t.ksztalt === 'zaokr') {
      const r = 3.5 + o, k = r * (1 - KAPPA);
      return `M${P(L, yg)}L${P(R, yg)}L${P(R, D - r)}C${P(R, D - k)} ${P(R - k, D)} ${P(R - r, D)}L${P(L + r, D)}C${P(L + k, D)} ${P(L, D - k)} ${P(L, D - r)}Z`;
    }
    return prost(L, yg, R - L, D - yg); // prostokąt i ścięte rogi (ścięte są tylko górne)
  }
  function ksztaltNaszywki(t, w, h) {
    if (t.ksztalt === 'kolo') return elipsa(w / 2, w / 2, w / 2, w / 2);
    if (t.ksztalt === 'owal') return elipsa(w / 2, h / 2, w / 2, h / 2);
    if (t.ksztalt === 'zaokr') return zaokr(0, 0, w, h, Math.min(w, h) * 0.12);
    return prost(0, 0, w, h);
  }
  function scenaNaszywka(M, t, widok) {
    const w = t.w, h = t.ksztalt === 'kolo' ? t.w : t.h, uwagi = [], ksz = ksztaltNaszywki(t, w, h);
    const skora = t.kolorSkory || '#8A5530', druk = t.technika === 'nadruk';
    const wst = t.przeszycie ? 3.2 : 1.6, owal = t.ksztalt === 'kolo' || t.ksztalt === 'owal';
    const pole = owal ? {x: w * 0.18, y: h * 0.22, w: w * 0.64, h: h * 0.56} : {x: wst + 1.4, y: wst + 1.2, w: w - 2 * wst - 2.8, h: h - 2 * wst - 2.4};
    const przeszycie = () => owal ? elipsa(w / 2, h / 2, w / 2 - 2.4, h / 2 - 2.4) : t.ksztalt === 'zaokr' ? zaokr(2.4, 2.4, w - 4.8, h - 4.8, Math.max(0.5, Math.min(w, h) * 0.12 - 2.4)) : prost(2.4, 2.4, w - 4.8, h - 4.8);
    if (widok === 'druk') {
      const ink = druk ? M.k2 : '#000000';
      const r = blokMarki(M, pole, {ink, uklad: t.uklad, wyr: 's', skala: t.skala || 80, haslo: t.haslo, minCap: 1.6, minOpis: 'Tłoczone litery poniżej 1,6 mm się zleją.'});
      uwagi.push(...r.uwagi);
      const el = druk ? [{t: 'p', d: ksz, fill: skora}, ...r.el] : r.el;
      const pom = [liniaCiecia(ksz, druk ? skora : '#ffffff')];
      if (t.przeszycie) pom.push(pomoc(przeszycie(), [1.6, 1]));
      return {x0: 0, y0: 0, x1: w, y1: h, el, pomoc: pom, uwagi, ciecie: ksz, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm', opis: druk ? 'nadruk na skórze' : 'matryca: czarne pola tłoczy drukarnia', matryca: !druk};
    }
    const efekt = t.technika || 'tloczenie';
    const baza = efekt === 'grawer' ? ciemniej(skora, 0.5) : efekt === 'wytloczenie' ? jasniej(skora, 0.06) : efekt === 'nadruk' ? M.k2 : ciemniej(skora, 0.2);
    const r = blokMarki(M, pole, {ink: baza, uklad: t.uklad, wyr: 's', skala: t.skala || 80, haslo: t.haslo, minCap: 1.6, minOpis: 'Tłoczone litery poniżej 1,6 mm się zleją.'});
    uwagi.push(...r.uwagi);
    const el = [{t: 'p', d: ksz, fill: skora}];
    const kopia = (dx, dy, kol) => przeksztalcEl(r.el.filter((e) => e.t === 'p'), przesun(dx, dy)).map((e) => Object.assign({}, e, e.fill ? {fill: kol} : {stroke: kol}));
    if (efekt === 'tloczenie') el.push(...kopia(0.14, 0.14, jasniej(skora, 0.16)), ...kopia(-0.1, -0.1, ciemniej(skora, 0.42)));
    if (efekt === 'wytloczenie') el.push(...kopia(0.14, 0.16, ciemniej(skora, 0.38)), ...kopia(-0.1, -0.1, jasniej(skora, 0.22)));
    el.push(...r.el);
    el.push({t: 'fakt', d: ksz, mat: t.mat || 'skora', ziarno: 13});
    el.push({t: 'p', d: ksz, stroke: ciemniej(skora, 0.3), sw: 0.5});
    if (t.przeszycie) el.push({t: 'p', d: przeszycie(), stroke: t.nic === 'kontrast' ? '#E9DDC3' : ciemniej(skora, 0.3), sw: 0.42, dash: [1.5, 0.95], cap: 'round'});
    return {x0: 0, y0: 0, x1: w, y1: h, el, pomoc: [], uwagi, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm'};
  }
  function scenaHandmade(M, t, widok, numer) {
    const b = barwy(M, t.kolory), uwagi = []; sprawdzKontrast(b, uwagi);
    const tekst = t.tekst === 'wlasny' ? String(t.wlasny || '').trim() || 'Handmade' : t.tekst || 'Handmade';
    const ile = Math.max(1, Math.min(500, +t.ile || 30)), nr = numer || 1;
    const sc = tasma({w: t.w, h: t.h, zl: t.zl, widok, b, mat: t.mat, ziarno: 17, tresc: (x, y, w, h) => {
      const m = 1.8 + (t.zl === 'plaska' ? 0.6 : 0);
      const dod = [];
      if (t.marka) dod.push({s: nazwaMarki(M), rel: 0.42, od: M.od || 0});
      if (t.numeracja) dod.push({s: nr + '/' + ile, kroj: 'sofia', rel: 0.42, od: 4});
      const r = blokMarki(M, {x: x + m, y: y + m, w: w - 2 * m, h: h - 2 * m}, {ink: b.ink, uklad: 'napis', wyr: 's', skala: t.skala || 84, nazwaTekst: tekst, dodatki: dod, minCap: t.mat === 'tkana' ? 1.5 : 1, minOpis: t.mat === 'tkana' ? MIN_TKANA : MIN_DRUK});
      uwagi.push(...r.uwagi);
      return [...ramka(t.ramka, w, h, b.ink, x, y), ...r.el];
    }});
    sc.uwagi = Array.from(new Set(uwagi)); sc.wymiar = mmTxt(t.w) + ' × ' + mmTxt(t.h) + ' mm';
    return sc;
  }
  function ksztaltNaklejki(t, w, h, o = 0) {
    if (t.ksztalt === 'kolo') return elipsa(w / 2, w / 2, w / 2 + o, w / 2 + o);
    if (t.ksztalt === 'owal') return elipsa(w / 2, h / 2, w / 2 + o, h / 2 + o);
    if (t.ksztalt === 'zaokr') return zaokr(-o, -o, w + 2 * o, h + 2 * o, 3 + o);
    return prost(-o, -o, w + 2 * o, h + 2 * o);
  }
  function scenaNaklejka(M, t, widok) {
    const w = t.w, h = t.ksztalt === 'kolo' ? t.w : t.h, uwagi = [];
    const b0 = barwy(M, t.kolory), b = {tlo: t.mat === 'kraft' ? KRAFT : b0.tlo, ink: b0.ink}; sprawdzKontrast(b, uwagi);
    const spad = widok === 'druk' ? 2 : 0, ksz = ksztaltNaklejki(t, w, h), owal = t.ksztalt === 'kolo' || t.ksztalt === 'owal';
    const pole = owal ? {x: w * 0.17, y: h * 0.2, w: w * 0.66, h: h * 0.6} : {x: 4, y: 4, w: w - 8, h: h - 8};
    const r = blokMarki(M, pole, {ink: b.ink, uklad: t.uklad, wyr: 's', skala: t.skala || 80, haslo: t.haslo, dodatki: String(t.dodatek || '').trim() ? [{s: String(t.dodatek).trim(), kroj: 'sofia', rel: 0.34, od: 6}] : [], minCap: 1, minOpis: 'Tak mały napis będzie trudno przeczytać.'});
    uwagi.push(...r.uwagi);
    const el = [{t: 'p', d: spad ? ksztaltNaklejki(t, w, h, spad) : ksz, fill: b.tlo, tlo: !spad}];
    if (t.ramka && t.ramka !== 'brak') {
      const ins = t.ramka === 'podwojna' ? [1.8, 2.5] : [2];
      ins.forEach((o) => el.push({t: 'p', d: ksztaltNaklejki(t, w, h, -o), stroke: b.ink, sw: 0.25, dash: t.ramka === 'przerywana' ? [1, 0.7] : null}));
    }
    el.push(...r.el);
    if (widok === 'druk') return {x0: -spad, y0: -spad, x1: w + spad, y1: h + spad, el, pomoc: [liniaCiecia(ksz, b.tlo), pomoc(ksztaltNaklejki(t, w, h, -2.5), KROPKI)], uwagi, spad, ciecie: ksz, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm', opis: 'spad ' + spad + ' mm'};
    el.push({t: 'fakt', d: ksz, mat: t.mat, ziarno: 23}, {t: 'p', d: ksz, stroke: ciemniej(b.tlo, 0.1), sw: 0.2});
    return {x0: 0, y0: 0, x1: w, y1: h, el, pomoc: [], uwagi, wymiar: mmTxt(w) + ' × ' + mmTxt(h) + ' mm'};
  }
  const SCENY = {glowna: scenaGlowna, rozmiar: scenaRozmiar, sklad: scenaSklad, flaga: scenaFlaga, hangtag: scenaHangtag, naszywka: scenaNaszywka, handmade: scenaHandmade, naklejka: scenaNaklejka};
  // scena jednego typu; wariant: {strona: 'przod'|'tyl', rozmiar, numer}
  function scena(M, typ, widok, wariant = {}) {
    const t = M.t[typ], f = SCENY[typ];
    const sc = typ === 'hangtag' ? f(M, t, widok, wariant.strona, wariant.skladany) : typ === 'rozmiar' ? f(M, t, widok, wariant.rozmiar) : typ === 'handmade' ? f(M, t, widok, wariant.numer) : f(M, t, widok);
    sc.typ = typ; sc.uwagi = sc.uwagi || []; sc.pomoc = sc.pomoc || [];
    return sc;
  }
  // kilka scen obok siebie (szereg rozmiarów, przód i tył hangtagu)
  function obok(sceny, odstep) {
    let x = 0; const el = [], pom = [], uwagi = []; let y0 = Infinity, y1 = -Infinity;
    sceny.forEach((s) => { y0 = Math.min(y0, s.y0); y1 = Math.max(y1, s.y1); });
    sceny.forEach((s) => {
      const m = przesun(x - s.x0, 0);
      el.push(...przeksztalcEl(s.el, m)); pom.push(...przeksztalcEl(s.pomoc || [], m)); uwagi.push(...(s.uwagi || []));
      x += s.x1 - s.x0 + odstep;
    });
    return {x0: 0, y0, x1: x - odstep, y1, el, pomoc: pom, uwagi: Array.from(new Set(uwagi))};
  }

  /* ---------- makiety „na ubraniu” ---------- */
  function wstaw(sc, x, y, obr) {
    let m = przesun(x - sc.x0, y - sc.y0);
    if (obr) { const cx = (sc.x0 + sc.x1) / 2, cy = (sc.y0 + sc.y1) / 2; const r = obrot90(cx, cy); const p = przesun(x - cx, y - cy); m = mnoz(p, r); }
    return przeksztalcEl(sc.el, m);
  }
  const mnoz = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  function makieta(M, typ, kolorUbrania) {
    const fc = kolorUbrania || '#2F3238', el = [], ciem = ciemniej(fc, 0.18), nicU = jasniej(fc, 0.22);
    if (typ === 'naszywka') {
      const W = 150, H = 84, dz = '#3B4F73', szw = '#C9962E';
      el.push({t: 'p', d: prost(0, 0, W, H), fill: dz}, {t: 'fakt', d: prost(0, 0, W, H), mat: 'dzins', ziarno: 31});
      el.push({t: 'p', d: prost(0, 8, W, 36), fill: ciemniej(dz, 0.08)}, {t: 'fakt', d: prost(0, 8, W, 36), mat: 'dzins', ziarno: 37});
      [10, 12, 42, 44].forEach((y) => el.push({t: 'p', d: linia([[0, y], [W, y]]), stroke: szw, sw: 0.35, dash: [1.6, 0.9], cap: 'round'}));
      el.push({t: 'p', d: linia([[0, 8], [W, 8]]), stroke: ciemniej(dz, 0.35), sw: 0.6});
      [14, 126].forEach((x) => { el.push({t: 'p', d: prost(x, 4, 10, 46), fill: ciemniej(dz, 0.04)}, {t: 'fakt', d: prost(x, 4, 10, 46), mat: 'dzins', ziarno: 41}, {t: 'p', d: linia([[x + 1.2, 4], [x + 1.2, 50]]) + linia([[x + 8.8, 4], [x + 8.8, 50]]), stroke: szw, sw: 0.35, dash: [1.6, 0.9]}, {t: 'p', d: prost(x, 4, 10, 46), stroke: ciemniej(dz, 0.3), sw: 0.3}); });
      const s = scena(M, 'naszywka', 'wszyta'), sw = s.x1 - s.x0, sh = s.y1 - s.y0;
      el.push(...wstaw(s, W / 2 - sw / 2, 26 - sh / 2 > 9 ? 26 - sh / 2 : 9));
      return {x0: 0, y0: 0, x1: W, y1: H, el, pomoc: [], uwagi: s.uwagi};
    }
    if (typ === 'sklad' || typ === 'flaga') {
      // długa metka składu: makieta rośnie razem z nią, żeby nie ucinać dołu
      const s = scena(M, typ, 'wszyta'), W = 120, sx = 60, H = typ === 'sklad' ? Math.max(104, Math.ceil(16 - Z + (s.y1 - s.y0) + 12)) : 104;
      el.push({t: 'p', d: prost(0, 0, sx, H), fill: fc}, {t: 'p', d: prost(sx, 0, W - sx, H), fill: ciemniej(fc, 0.06)}, {t: 'fakt', d: prost(0, 0, W, H), mat: 'dzianina', ziarno: 43});
      if (typ === 'sklad') {
        el.push({t: 'p', d: prost(sx - 4, 0, 8, H), fill: ciemniej(fc, 0.1)});
        for (let y = 0.6; y < H; y += 1.4) el.push({t: 'p', d: linia([[sx - 3.8, y], [sx + 3.8, y + 0.7]]), stroke: nicU, sw: 0.18});
        el.push(...wstaw(s, sx - (s.x1 - s.x0) / 2, 16 - Z));
        return {x0: 0, y0: 0, x1: W, y1: H, el, pomoc: [], uwagi: s.uwagi};
      }
      el.push({t: 'p', d: linia([[sx, 0], [sx, H]]), stroke: ciemniej(fc, 0.35), sw: 0.5}, {t: 'p', d: linia([[sx - 1.6, 0], [sx - 1.6, H]]), stroke: nicU, sw: 0.3, dash: [1.4, 0.8]});
      el.push(...wstaw(s, sx, 52, true));
      return {x0: 0, y0: 0, x1: W, y1: H, el, pomoc: [], uwagi: s.uwagi};
    }
    // kołnierz od środka: ściągacz, szew, metka główna i rozmiarowa
    const W = 150, H = 92, y0 = 7, y1 = 27, b = 13;
    const krzywa = (dy) => `M-2 ${N(y0 + dy)}Q${N(W / 2)} ${N(y1 * 2 - y0 + dy)} ${N(W + 2)} ${N(y0 + dy)}`;
    const yS = (x, dy) => { const t = (x + 2) / (W + 4); return (1 - t) * (1 - t) * (y0 + dy) + 2 * t * (1 - t) * (2 * y1 - y0 + dy) + t * t * (y0 + dy); };
    el.push({t: 'p', d: krzywa(0) + `L${W + 2} ${H}L-2 ${H}Z`, fill: fc}, {t: 'fakt', d: krzywa(0) + `L${W + 2} ${H}L-2 ${H}Z`, mat: 'dzianina', ziarno: 47});
    el.push({t: 'p', d: krzywa(0) + `L${N(W + 2)} ${N(y0 + b)}Q${N(W / 2)} ${N(2 * y1 - y0 + b)} -2 ${N(y0 + b)}Z`, fill: ciemniej(fc, 0.07)});
    for (let x = 0; x <= W; x += 1.5) el.push({t: 'p', d: linia([[x, yS(x, 0.6)], [x, yS(x, b - 0.6)]]), stroke: ciem, sw: 0.22, op: 0.55});
    el.push({t: 'p', d: krzywa(b + 0.9), stroke: nicU, sw: 0.3, dash: [1.3, 0.7], fill: null}, {t: 'p', d: krzywa(b + 2.4), stroke: nicU, sw: 0.3, dash: [1.3, 0.7]});
    el.push({t: 'p', d: krzywa(0), stroke: ciemniej(fc, 0.3), sw: 0.4});
    const g = scena(M, typ === 'handmade' ? 'handmade' : 'glowna', 'wszyta'), gw = g.x1 - g.x0, gh = g.y1 - g.y0;
    const zl = M.t[typ === 'handmade' ? 'handmade' : 'glowna'].zl;
    const yG = yS(W / 2, b) + (zl === 'petelka' ? -0.6 : zl === 'mitra' ? 0 : 1.5) - (zl === 'mitra' ? g.y0 : 0) + (zl === 'mitra' ? -Z + 0.6 : 0);
    el.push(...wstaw(g, W / 2 - gw / 2, yG));
    const uwagi = [...g.uwagi];
    if (typ !== 'handmade' && M.t.rozmiar) {
      const r = scena(M, 'rozmiar', 'wszyta', {rozmiar: (M.t.rozmiar.wybrane || [])[Math.min((M.t.rozmiar.wybrane || []).length - 1, Math.floor(((M.t.rozmiar.wybrane || []).length - 1) / 2))]});
      const rw = r.x1 - r.x0, xr = W / 2 + gw / 2 + 4;
      if (xr + rw < W - 4) el.push(...wstaw(r, xr, yS(xr + rw / 2, b) - 0.6));
    }
    return {x0: 0, y0: 0, x1: W, y1: H, el, pomoc: [], uwagi};
  }
  const MAKIETY = {glowna: 'kolnierz', rozmiar: 'kolnierz', handmade: 'kolnierz', sklad: 'bok', flaga: 'bok', naszywka: 'pasek'};

  /* ---------- arkusz A4 do druku ---------- */
  const A4 = [210, 297];
  function elementyArkusza(M, A) {
    const it = [], ile = (id, d) => Math.max(0, Math.min(200, Math.round(+((A[id] || {}).ile ?? d)) || 0));
    const wl = (id) => (A[id] || {}).on !== false && M.t[id];
    // jednakowe sztuki dzielą jedną scenę (arkusz jej nie zmienia, przeksztalcEl robi kopie): 30 metek to jedna scena, nie 30
    const raz = (f) => { let c = null; return () => c || (c = f()); };
    if (wl('glowna')) { const sc = raz(() => scena(M, 'glowna', 'druk')); for (let i = 0; i < ile('glowna', 6); i++) it.push({typ: 'glowna', sc}); }
    if (wl('rozmiar')) (M.t.rozmiar.wybrane || []).forEach((r) => { const sc = raz(() => scena(M, 'rozmiar', 'druk', {rozmiar: r})); for (let i = 0; i < ile('rozmiar', 2); i++) it.push({typ: 'rozmiar', sc}); });
    if (wl('sklad')) { const sc = raz(() => scena(M, 'sklad', 'druk')); for (let i = 0; i < ile('sklad', 4); i++) it.push({typ: 'sklad', sc}); }
    if (wl('flaga')) { const sc = raz(() => scena(M, 'flaga', 'druk')); for (let i = 0; i < ile('flaga', 4); i++) it.push({typ: 'flaga', sc}); }
    if (wl('handmade')) {
      const t = M.t.handmade, n = t.numeracja ? Math.max(1, Math.min(200, +t.ile || 30)) : ile('handmade', 6);
      for (let i = 0; i < n; i++) it.push({typ: 'handmade', sc: () => scena(M, 'handmade', 'druk', {numer: i + 1})});
    }
    if (wl('hangtag')) {
      const t = M.t.hangtag, skl = t.ksztalt === 'prostokat' || t.ksztalt === 'sciete';
      const zl = raz(() => hangtagSkladany(M)), prz = raz(() => scena(M, 'hangtag', 'druk', {strona: 'przod'})), tyl = raz(() => scena(M, 'hangtag', 'druk', {strona: 'tyl'}));
      for (let i = 0; i < ile('hangtag', 4); i++) {
        if (skl) it.push({typ: 'hangtag', sc: zl});
        else { it.push({typ: 'hangtag', sc: prz}); it.push({typ: 'hangtag', sc: tyl}); }
      }
    }
    if (wl('naszywka')) { const sc = raz(() => scena(M, 'naszywka', 'druk')); for (let i = 0; i < ile('naszywka', 2); i++) it.push({typ: 'naszywka', sc}); }
    if (wl('naklejka')) { const sc = raz(() => scena(M, 'naklejka', 'druk')); for (let i = 0; i < ile('naklejka', 6); i++) it.push({typ: 'naklejka', sc}); }
    return it;
  }
  // przód i tył obok siebie, zgięcie na wspólnym boku: po wycięciu składa się na pół
  function hangtagSkladany(M) {
    const t = M.t.hangtag, p = scena(M, 'hangtag', 'druk', {strona: 'przod'}), ty = scena(M, 'hangtag', 'druk', {strona: 'tyl', skladany: true});
    const w = t.w, h = t.h, s = 3;
    // tła ze spadem tylko na zewnątrz: przód nie zachodzi na tył i odwrotnie
    const el = [{t: 'p', d: prost(-s, -s, w + s, h + 2 * s), fill: p.el[0].fill}, {t: 'p', d: prost(w, -s, w + s, h + 2 * s), fill: ty.el[0].fill},
      ...p.el.slice(1), ...przeksztalcEl(ty.el.slice(1), przesun(w, 0))];
    const c = t.ksztalt === 'sciete' ? Math.min(w, h) * 0.17 : 0, tP = p.el[0].fill, tT = ty.el[0].fill;
    // obrys osobno dla przodu i tyłu: każda połowa w kolorze, który widać na jej tle; prostokąt w PDF to tylko znaczniki w rogach
    const lewa = c ? [[w, c], [w - c, 0], [c, 0], [0, c], [0, h], [w, h]] : [[w, 0], [0, 0], [0, h], [w, h]];
    const prawa = c ? [[w, c], [w + c, 0], [2 * w - c, 0], [2 * w, c], [2 * w, h], [w, h]] : [[w, 0], [2 * w, 0], [2 * w, h], [w, h]];
    const ro = (t.otwor || 5) / 2, oy = Math.max(6, ro + 3.4);
    const pom = [liniaCiecia(linia(lewa), tP, !c), liniaCiecia(linia(prawa), tT, !c),
      liniaCiecia(elipsa(w / 2, oy, ro, ro, true), tP, false), liniaCiecia(elipsa(w + w / 2, oy, ro, ro, true), tT, false)];
    // zgięcie zaznaczone kreskami nad i pod spadem, nie przez rysunek (po złożeniu nic nie zostaje na krawędzi)
    el.push({t: 'p', d: linia([[w, -s - 1], [w, -s - 3.6]]) + linia([[w, h + s + 1], [w, h + s + 3.6]]), stroke: '#000000', sw: 0.15, dash: [0.8, 0.6], znacznik: true});
    return {x0: -s, y0: -s, x1: 2 * w + s, y1: h + s, el, pomoc: pom, uwagi: [...p.uwagi, ...ty.uwagi], spad: s, ciecie: c ? wielokat([[c, 0], [w - c, 0], [w, c], [w + c, 0], [2 * w - c, 0], [2 * w, c], [2 * w, h], [0, h], [0, c]]) : prost(0, 0, 2 * w, h), skladany: true};
  }
  function znacznikiCiecia(x, y, w, h, spad) {
    const o = spad + 1, l = 2.6, d = [];
    [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]].forEach(([cx, cy, sx, sy]) => {
      d.push(linia([[cx + sx * o, cy], [cx + sx * (o + l), cy]]), linia([[cx, cy + sy * o], [cx, cy + sy * (o + l)]]));
    });
    return {t: 'p', d: d.join(''), stroke: '#000000', sw: 0.15, znacznik: true};
  }
  // o.strona: rysunek (elementy i nagłówek) tylko dla tej strony, reszta jest tylko rozkładana (podgląd jednej strony,
  // miniatura); o.rysuj === false: sam układ (liczba stron, elementy, uwagi). Układ stron jest zawsze ten sam co przy pełnym.
  function arkusz(M, A, o) {
    const tylko = o && o.rysuj === false ? -2 : o && Number.isInteger(o.strona) && o.strona >= 0 ? o.strona : -1;
    const margines = 9, gora = 25, odstep = 7.5, W = A4[0], H = A4[1];
    // obszar w „śladach” elementów (element + odstęp), skyline: lista odcinków {x, y, w} z najniższym zajętym brzegiem
    const SZ = W - 2 * margines + odstep, WY = H - gora - margines + odstep, E = 0.01;
    const uwagi = new Set(), strony = [];
    const nowa = () => { const st = {x0: 0, y0: 0, x1: W, y1: H, el: [], pomoc: [], uwagi: [], elementy: 0, linia: [{x: 0, y: 0, w: SZ}]}; strony.push(st); return st; };
    const miejsce = (st, w, h) => {
      let best = null;
      for (let i = 0; i < st.linia.length; i++) {
        const x = st.linia[i].x; if (x + w > SZ + E) break;
        let y = 0; for (let j = i; j < st.linia.length && st.linia[j].x < x + w - E; j++) y = Math.max(y, st.linia[j].y);
        if (y + h <= WY + E && (!best || y < best.y - E || (Math.abs(y - best.y) <= E && x < best.x))) best = {x, y};
      }
      return best;
    };
    const zajmij = (st, x, y, w, h) => {
      const kon = x + w, nowe = [{x, y: y + h, w}];
      for (const g of st.linia) {
        const gk = g.x + g.w;
        if (gk <= x + E || g.x >= kon - E) { nowe.push(g); continue; }
        if (g.x < x - E) nowe.push({x: g.x, y: g.y, w: x - g.x});
        if (gk > kon + E) nowe.push({x: kon, y: g.y, w: gk - kon});
      }
      nowe.sort((a, b) => a.x - b.x);
      st.linia = nowe.reduce((acc, g) => { const q = acc[acc.length - 1]; if (q && Math.abs(q.y - g.y) < E && Math.abs(q.x + q.w - g.x) < E) q.w += g.w; else acc.push(Object.assign({}, g)); return acc; }, []);
    };
    // grupy typów od najwyższych elementów (lepsze upakowanie), kolejność w grupie zostaje (rozmiary, numeracja)
    const grupy = new Map();
    for (const it of elementyArkusza(M, A)) {
      const sc = it.sc(); (sc.uwagi || []).forEach((u) => uwagi.add(u));
      const sw = sc.x1 - sc.x0, sh = sc.y1 - sc.y0;
      if (sw > W - 2 * margines + E || sh > H - gora - margines + E) { uwagi.add('Element ' + mmTxt(sw) + ' × ' + mmTxt(sh) + ' mm nie mieści się na A4.'); continue; }
      if (!grupy.has(it.typ)) grupy.set(it.typ, []);
      grupy.get(it.typ).push({sc, sw, sh});
    }
    const lista = Array.from(grupy.values()).sort((a, b) => Math.max(...b.map((e) => e.sh)) - Math.max(...a.map((e) => e.sh))).flat();
    // strony tylko się zapełniają: jeśli element danego wymiaru nie zmieścił się na stronie k, następny taki sam też się
    // tam nie zmieści, więc szukanie zaczyna się od strony, na której stanął poprzedni (bez przeglądania 100 pełnych stron)
    const odStrony = new Map();
    for (const {sc, sw, sh} of lista) {
      let st = null, m = null;
      const kl = sw.toFixed(4) + 'x' + sh.toFixed(4);
      for (let k = odStrony.get(kl) || 0; k < strony.length; k++) { m = miejsce(strony[k], sw + odstep, sh + odstep); if (m) { st = strony[k]; odStrony.set(kl, k); break; } }
      if (!st) { st = nowa(); m = miejsce(st, sw + odstep, sh + odstep); odStrony.set(kl, strony.length - 1); }
      zajmij(st, m.x, m.y, sw + odstep, sh + odstep);
      st.elementy++;
      if (tylko !== -1 && st !== strony[tylko]) continue;
      const x = margines + m.x, y = gora + m.y, sp = sc.spad || 0, mt = przesun(x - sc.x0, y - sc.y0);
      st.el.push(...przeksztalcEl(sc.el, mt));
      st.pomoc.push(...przeksztalcEl((sc.pomoc || []).filter((p) => A.linie !== false || p.ciecie), mt));
      st.el.push(znacznikiCiecia(x + sp, y + sp, sw - 2 * sp, sh - 2 * sp, sp));
    }
    if (!strony.length) nowa();
    strony.forEach((st, i) => { delete st.linia; if (tylko === -1 || i === tylko) st.el.push(...naglowekArkusza(M, i + 1, strony.length, margines)); });
    strony.uwagi = Array.from(uwagi);
    strony.puste = !lista.length;
    return strony;
  }
  function naglowekArkusza(M, nr, z, mg) {
    const el = [], ink = '#000000', em = capDoEm('sofia', 2.1), emB = capDoEm('sofia-gruby', 2.4);
    el.push(napis(nazwaMarki(M) + ': metki do druku' + (z > 1 ? ', arkusz ' + nr + ' z ' + z : ''), {kroj: 'sofia-gruby', em: emB, x: mg, y: mg + 2.4, wyr: 'l', kolor: ink}));
    el.push(napis('Drukuj w rzeczywistym rozmiarze (100%). Kreska obok ma 50 mm, sprawdź ją linijką.', {kroj: 'sofia', em, x: mg, y: mg + 7, wyr: 'l', kolor: '#333333'}));
    const xr = 210 - mg - 50, yr = mg + 5.6;
    el.push({t: 'p', d: linia([[xr, yr], [xr + 50, yr]]) + linia([[xr, yr - 1.6], [xr, yr + 1.6]]) + linia([[xr + 50, yr - 1.6], [xr + 50, yr + 1.6]]) + linia([[xr + 25, yr - 0.9], [xr + 25, yr + 0.9]]), stroke: ink, sw: 0.2});
    el.push(napis('50 mm', {kroj: 'sofia', em, x: xr + 25, y: yr - 2, wyr: 's', kolor: ink}));
    const leg = 'Narożniki i cienka linia: cięcie. Kreski: zgięcie. Kropki: szew i strefa bezpieczna.';
    el.push(napis(leg, {kroj: 'sofia', em, x: mg, y: mg + 11, wyr: 'l', kolor: '#555555'}));
    return el;
  }
  // jedna metka 1:1 dla drukarni: znaczniki cięcia, linie pomocnicze, opis pod spodem
  function stronaDrukarni(M, sc, opis) {
    const mg = 14, sw = sc.x1 - sc.x0, sh = sc.y1 - sc.y0, sp = sc.spad || 0;
    const W = Math.max(sw + 2 * mg, 100), H = sh + 2 * mg + 16;
    const x = (W - sw) / 2, y = mg;
    const m = przesun(x - sc.x0, y - sc.y0);
    const el = [...przeksztalcEl(sc.el, m), znacznikiCiecia(x + sp, y + sp, sw - 2 * sp, sh - 2 * sp, sp)];
    const em = capDoEm('sofia', 1.9);
    let yy = y + sh + 8;
    for (const l of zawin(opis, 'sofia', em, 0, W - 16)) { el.push(napis(l, {kroj: 'sofia', em, x: 8, y: yy, wyr: 'l', kolor: '#000000'})); yy += 3.2; }
    return {x0: 0, y0: 0, x1: W, y1: Math.max(H, yy + 4), el, pomoc: przeksztalcEl(sc.pomoc || [], m)};
  }

  /* ---------- faktury materiałów (tylko podgląd i PNG) ---------- */
  const wzory = new Map();
  function kafel(mat, px, ziarno) {
    const T = mat === 'dzins' || mat === 'dzianina' ? 6 : mat === 'skora' || mat === 'ekoskora' ? 8 : 5, n = Math.max(8, Math.min(512, Math.round(T * px)));
    const c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), r = los(ziarno * 97 + n), s = n / T; // s = px na mm w kaflu
    const kres = (a, b, c2, d, kol, al, lw) => { x.globalAlpha = al; x.strokeStyle = kol; x.lineWidth = lw; x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d); x.stroke(); };
    if (mat === 'tkana') {
      for (let y = 0; y < n; y += s * 0.14) { const a = 0.05 + r() * 0.05; x.globalAlpha = a; x.fillStyle = r() > 0.5 ? '#000' : '#fff'; x.fillRect(0, y, n, Math.max(1, s * 0.06)); }
      for (let xx = 0; xx < n; xx += s * 0.2) kres(xx, 0, xx, n, '#000', 0.025, Math.max(0.5, s * 0.03));
    } else if (mat === 'satyna') {
      for (let xx = 0; xx < n; xx += Math.max(1, s * 0.07)) { x.globalAlpha = 0.018 + r() * 0.04; x.fillStyle = r() > 0.4 ? '#fff' : '#000'; x.fillRect(xx, 0, Math.max(1, s * 0.035), n); }
    } else if (mat === 'bawelna' || mat === 'dzianina') {
      const k = mat === 'dzianina' ? 0.34 : 0.24;
      for (let y = 0; y < n; y += s * k) for (let xx = 0; xx < n; xx += s * k) {
        x.globalAlpha = 0.04 + r() * 0.06; x.fillStyle = r() > 0.5 ? '#000' : '#fff';
        if (mat === 'dzianina') { x.beginPath(); x.moveTo(xx, y); x.lineTo(xx + s * k / 2, y + s * k); x.lineTo(xx + s * k, y); x.lineWidth = Math.max(0.6, s * 0.05); x.strokeStyle = x.fillStyle; x.stroke(); }
        else x.fillRect(xx, y, s * k * 0.55, s * k * 0.55);
      }
      for (let i = 0; i < n * 0.6; i++) { x.globalAlpha = 0.05; x.fillStyle = '#000'; x.fillRect(r() * n, r() * n, 1, 1); }
    } else if (mat === 'dzins') {
      for (let i = -n; i < n * 2; i += Math.max(2, s * 0.32)) kres(i, 0, i + n * 0.5, n, r() > 0.5 ? '#fff' : '#000', 0.08 + r() * 0.06, Math.max(0.8, s * 0.12));
      for (let i = 0; i < n; i++) { x.globalAlpha = 0.1; x.fillStyle = '#fff'; x.fillRect(r() * n, r() * n, Math.max(1, s * 0.05), Math.max(1, s * 0.3)); }
    } else if (mat === 'skora' || mat === 'ekoskora') {
      // lico skóry: drobne, nieregularne ziarno (0,1-0,3 mm), słaby kontrast, zawinięte na brzegach kafla (bez szwów)
      const sk = mat === 'skora', ile = Math.round(T * T * (sk ? 22 : 7));
      for (let i = 0; i < ile; i++) {
        const cx = r() * n, cy = r() * n, rr = s * (0.05 + r() * (sk ? 0.11 : 0.05)), sp = 0.55 + r() * 0.45, ob = r() * 3, ciem = r() > 0.45;
        x.globalAlpha = (ciem ? 0.045 : 0.035) * (sk ? 1 : 0.7); x.fillStyle = ciem ? '#000' : '#fff';
        for (const dx of cx < rr ? [0, n] : cx > n - rr ? [0, -n] : [0]) for (const dy of cy < rr ? [0, n] : cy > n - rr ? [0, -n] : [0]) { x.beginPath(); x.ellipse(cx + dx, cy + dy, rr, rr * sp, ob, 0, 6.3); x.fill(); }
      }
      if (sk) for (let i = 0; i < T * 1.5; i++) { const a = r() * Math.PI, l = s * (0.6 + r() * 1.4), x0 = r() * n, y0 = r() * n; kres(x0, y0, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l, '#000', 0.04, Math.max(0.5, s * 0.025)); }
    } else if (mat === 'jacron' || mat === 'kraft' || mat === 'czerpany') {
      const ile = n * n / (s * s) * (mat === 'czerpany' ? 2 : 4);
      for (let i = 0; i < ile; i++) { const a = r() * Math.PI, l = s * (0.3 + r() * 0.9), x0 = r() * n, y0 = r() * n; kres(x0, y0, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l, r() > 0.5 ? '#000' : '#fff', 0.05 + r() * 0.05, Math.max(0.5, s * 0.03)); }
      for (let i = 0; i < ile; i++) { x.globalAlpha = 0.06; x.fillStyle = r() > 0.5 ? '#000' : '#fff'; x.fillRect(r() * n, r() * n, Math.max(1, s * 0.06), Math.max(1, s * 0.06)); }
    } else {
      for (let i = 0; i < n * n / (s * s) * 2; i++) { x.globalAlpha = 0.035; x.fillStyle = r() > 0.5 ? '#000' : '#fff'; x.fillRect(r() * n, r() * n, Math.max(1, s * 0.05), Math.max(1, s * 0.05)); }
    }
    return {c, mm: T, n};
  }
  function wzor(ctx, mat, px, ziarno) {
    const kl = mat + '|' + Math.round(px * 4) + '|' + ziarno; let k = wzory.get(kl);
    if (!k) { k = kafel(mat, px, ziarno); wzory.set(kl, k); if (wzory.size > 60) wzory.delete(wzory.keys().next().value); }
    const p = ctx.createPattern(k.c, 'repeat');
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().scale(k.mm / k.n));
    return p;
  }

  /* ---------- rysowanie: płótno ---------- */
  const sciezki = new Map();
  function P2(d) { let p = sciezki.get(d); if (!p) { p = new Path2D(d); sciezki.set(d, p); if (sciezki.size > 4000) sciezki.clear(); } return p; }
  function naPlotnie(ctx, sc, o) {
    ctx.save(); ctx.scale(o.px, o.px); ctx.translate(-sc.x0 + (o.dx || 0), -sc.y0 + (o.dy || 0));
    const lista = o.pomoc ? sc.el.concat(sc.pomoc || []) : sc.el;
    for (const e of lista) {
      if (o.jakPdf && e.ciecie && e.prosty) continue; // podgląd arkusza jak PDF: prostokąty tną znaczniki w rogach
      if (e.t === 'fakt') {
        if (!o.faktura) continue;
        const p = wzor(ctx, e.mat, o.px, e.ziarno || 1); if (!p) continue;
        ctx.save(); ctx.clip(P2(e.d)); ctx.fillStyle = p; ctx.globalAlpha = 1;
        ctx.fillRect(sc.x0 - 50, sc.y0 - 50, sc.x1 - sc.x0 + 100, sc.y1 - sc.y0 + 100); ctx.restore();
        continue;
      }
      if (e.t === 'img') {
        const z = o.logo && o.logo.obraz(e.kolor); if (!z) continue;
        ctx.save(); ctx.globalAlpha = 1;
        if (e.rot) { ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(e.rot * Math.PI / 180); const sw = e.rot % 180 ? e.h : e.w, sh = e.rot % 180 ? e.w : e.h; ctx.drawImage(z, -sw / 2, -sh / 2, sw, sh); }
        else ctx.drawImage(z, e.x, e.y, e.w, e.h);
        ctx.restore(); continue;
      }
      if (!e.d) continue;
      const p = P2(e.d);
      ctx.globalAlpha = e.op == null ? 1 : e.op;
      if (e.fill) { ctx.fillStyle = e.fill; ctx.fill(p, e.eo ? 'evenodd' : 'nonzero'); }
      if (e.tlo && o.obrys && e.fill && lum(e.fill) > 0.6) { ctx.strokeStyle = o.obrys; ctx.lineWidth = (o.minLinia || 1) / o.px; ctx.setLineDash([]); ctx.stroke(p); }
      if (e.stroke) {
        ctx.strokeStyle = e.stroke === POMOC ? (e.ciecie ? o.kolorCiecia || e.kolor || o.kolorPomocy : o.kolorPomocy) : e.stroke;
        ctx.lineWidth = e.stroke === POMOC ? Math.max(e.sw, (o.minLinia || 1) / o.px) : e.sw;
        ctx.setLineDash(e.dash || []); ctx.lineCap = e.cap || 'butt'; ctx.lineJoin = e.lj || 'miter'; ctx.stroke(p); ctx.setLineDash([]);
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ---------- SVG (do Affinity): wymiary w mm, tekst jako ścieżki, linie pomocnicze w osobnej grupie ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // do SVG idą tylko kolory #rrggbb, none i currentColor; reszta (np. uszkodzony zapis) dostaje kolor domyślny
  const kolorSvg = (v, dom) => (typeof v === 'string' && (/^#[0-9a-fA-F]{6}$/.test(v) || v === 'none' || v === 'currentColor') ? v : dom);
  const liczba = (v, dom) => (Number.isFinite(+v) ? N(+v) : dom);
  const ZAKONCZENIA = ['butt', 'round', 'square'], LACZENIA = ['miter', 'round', 'bevel'];
  function svgEl(e, logo) {
    if (e.t === 'fakt') return '';
    if (e.t === 'img') {
      if (!logo) return '';
      const rot = Number.isFinite(+e.rot) ? +e.rot : 0;
      const tr = rot ? ` transform="rotate(${N(rot)} ${N(e.x + e.w / 2)} ${N(e.y + e.h / 2)})"` : '';
      // logo SVG jest wyczyszczone przy wczytaniu (marka.html, czyszczenieSvg), viewBox to same liczby
      const vb = String(logo.svgViewBox || '').trim().split(/[\s,]+/).map(Number);
      if (logo.svgWew && !logo.tint && !logo.bezTla && !rot && vb.length === 4 && vb.every(Number.isFinite)) return `<svg x="${N(e.x)}" y="${N(e.y)}" width="${N(e.w)}" height="${N(e.h)}" viewBox="${vb.map(N).join(' ')}" preserveAspectRatio="xMidYMid meet">${logo.svgWew}</svg>`;
      const u = logo.dataUrl(e.kolor); if (!u || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(u)) return '';
      const sw = rot % 180 ? e.h : e.w, sh = rot % 180 ? e.w : e.h;
      return `<image x="${N(e.x + (e.w - sw) / 2)}" y="${N(e.y + (e.h - sh) / 2)}" width="${N(sw)}" height="${N(sh)}" preserveAspectRatio="none" href="${u}" xlink:href="${u}"${tr}/>`;
    }
    if (!e.d) return '';
    const st = e.stroke === POMOC ? (e.ciecie ? kolorSvg(e.kolor, '#000000') : '#8C8C8C') : e.stroke ? kolorSvg(e.stroke, '#000000') : '';
    let a = `<path d="${esc(e.d)}" fill="${e.fill ? kolorSvg(e.fill, '#000000') : 'none'}"` + (e.eo ? ' fill-rule="evenodd"' : '');
    if (st) {
      a += ` stroke="${st}" stroke-width="${liczba(e.sw || 0.2, '0.2')}"`;
      if (Array.isArray(e.dash) && e.dash.length && e.dash.every((v) => Number.isFinite(+v))) a += ` stroke-dasharray="${e.dash.map((v) => N(+v)).join(' ')}"`;
      if (ZAKONCZENIA.includes(e.cap)) a += ` stroke-linecap="${e.cap}"`;
      if (LACZENIA.includes(e.lj)) a += ` stroke-linejoin="${e.lj}"`;
    }
    if (e.op != null && Number.isFinite(+e.op) && +e.op < 1) a += ` opacity="${N(Math.max(0, +e.op))}"`;
    return a + '/>';
  }
  function svg(sc, o = {}) {
    const W = sc.x1 - sc.x0, H = sc.y1 - sc.y0;
    const el = sc.el.map((e) => svgEl(e, o.logo)).join('\n');
    const pom = (sc.pomoc || []).map((e) => svgEl(e)).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${N(W)}mm" height="${N(H)}mm" viewBox="${N(sc.x0)} ${N(sc.y0)} ${N(W)} ${N(H)}">\n<title>${esc(o.tytul || 'Metka')}</title>\n<g id="Metka">\n${el}\n</g>\n` + (pom && o.pomoc !== false ? `<g id="Linie_pomocnicze">\n${pom}\n</g>\n` : '') + '</svg>\n';
  }

  const koloryLogo = (sceny) => Array.from(new Set(sceny.flatMap((sc) => sc.el.filter((e) => e.t === 'img').map((e) => e.kolor || ''))));
  /* ---------- PDF (pdf-lib): ścieżki SVG w mm, skala 72/25,4 ---------- */
  function pdfRysuj(L, page, sc, o) {
    const s = MM_PT, Hpt = page.getHeight(), x = ((o.x || 0) - sc.x0) * s, y = Hpt - ((o.y || 0) - sc.y0) * s;
    const kol = (h) => { const c = rgb(h); return L.rgb(c[0] / 255, c[1] / 255, c[2] / 255); };
    const lista = o.pomoc === false ? sc.el : sc.el.concat(sc.pomoc || []);
    for (const e of lista) {
      if (e.t === 'fakt' || (!e.d && e.t !== 'img')) continue;
      if (e.t === 'img') {
        const em = o.obraz && o.obraz(e.kolor); if (!em) continue;
        const sw = e.rot % 180 ? e.h : e.w, sh = e.rot % 180 ? e.w : e.h;
        const cx = (o.x || 0) - sc.x0 + e.x + e.w / 2, cy = (o.y || 0) - sc.y0 + e.y + e.h / 2;
        if (e.rot === 180) page.drawImage(em, {x: (cx + sw / 2) * s, y: Hpt - (cy - sh / 2) * s, width: sw * s, height: sh * s, rotate: L.degrees(180)});
        else page.drawImage(em, {x: (cx - sw / 2) * s, y: Hpt - (cy + sh / 2) * s, width: sw * s, height: sh * s});
        continue;
      }
      const opcje = {x, y, scale: s};
      if (e.fill) opcje.color = kol(e.fill);
      if (e.stroke) {
        opcje.borderColor = kol(e.stroke === POMOC ? (e.ciecie ? e.kolor || '#000000' : '#8C8C8C') : e.stroke);
        opcje.borderWidth = e.sw || 0.2;
        if (e.dash) opcje.borderDashArray = e.dash;
        if (e.cap === 'round') opcje.borderLineCap = L.LineCapStyle.Round;
      }
      if (e.op != null && e.op < 1) { opcje.opacity = e.op; opcje.borderOpacity = e.op; }
      if (!e.fill && !e.stroke) continue;
      // prostokątny obrys: na stronie są już znaczniki cięcia w rogach, linia przez rysunek byłaby widoczną ramką
      if (e.ciecie && e.prosty) continue;
      page.drawSvgPath(e.d, opcje);
    }
  }

  /* ---------- PNG z 300 dpi (pHYs), synchronicznie, żeby arkusz udostępniania otworzył się w tym samym dotknięciu ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function pngZDpi(u8, dpi) {
    const ppu = Math.round(dpi / 0.0254), ch = new Uint8Array(21), cv = new DataView(ch.buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    cv.setUint32(0, 9); ch.set([0x70, 0x48, 0x59, 0x73], 4); cv.setUint32(8, ppu); cv.setUint32(12, ppu); ch[16] = 1; cv.setUint32(17, crc32(ch.subarray(4, 17)));
    const cz = [u8.subarray(0, 33), ch]; let p = 33;
    while (p + 8 <= u8.length) {
      const len = dv.getUint32(p), typ = String.fromCharCode(u8[p + 4], u8[p + 5], u8[p + 6], u8[p + 7]);
      if (typ !== 'pHYs' && typ !== 'tEXt' && typ !== 'iTXt' && typ !== 'zTXt' && typ !== 'eXIf') cz.push(u8.subarray(p, p + 12 + len));
      p += 12 + len; if (typ === 'IEND') break;
    }
    return new Blob(cz, {type: 'image/png'});
  }
  function plotnoNaPng(cv, dpi) {
    const d = atob(cv.toDataURL('image/png').split(',')[1]), u8 = new Uint8Array(d.length);
    for (let i = 0; i < d.length; i++) u8[i] = d.charCodeAt(i);
    return pngZDpi(u8, dpi);
  }

  return {
    MM_PT, N, rgb, hex, mieszaj, ciemniej, jasniej, kontrast, mmTxt, brakujace,
    szer, sciezka, napis, zawin, capDoEm, kroje: () => Object.keys(K).map((id) => ({id, nazwa: K[id].nazwa})),
    symbol, symbolSvg, kodySymboli, opisPrania, ean, eanSuma, kodKreskowy, skladTekst, sumaSkladu,
    scena, obok, makieta, MAKIETY, arkusz, stronaDrukarni, inicjaly,
    naPlotnie, svg, pdfRysuj, koloryLogo, plotnoNaPng, pngZDpi, POMOC, A4
  };
})();
