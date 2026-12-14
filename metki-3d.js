/* metki-3d.js: window.Metki3D, podgląd metki w 3D bez WebGL (tylko Metki).
   Projekt metki (scena „jak wszyta” z metki-silnik.js) leży płasko na stole, ma grubość materiału i miękki cień.
   Kamera jak w renderach modeli Sculty (perspektywa 30°, ujęcie 3/4), obrót palcem zmienia azymut i wysokość.
   Projekt trafia na górną ścianę przez podział na trójkąty (każdy z własnym przekształceniem afinicznym),
   więc perspektywa jest prawdziwa, a litery zostają ostre. */
(function (root) {
  'use strict';
  // grubość w mm (cieńsze materiały pogrubione do ok. 0,3 mm, żeby krawędź było widać jak w renderach Sculty)
  var GRUBOSC = {tkana: 0.3, satyna: 0.25, bawelna: 0.35, karton: 0.5, kraft: 0.5, czerpany: 0.6, papier: 0.25, skora: 1.6, ekoskora: 1.2, jacron: 0.8};
  var AZ = 25, EL = 42, FOV = 30;

  function hex(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); var n = m ? parseInt(m[1], 16) : 0xdddddd; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function ciemniej(c, k) { return 'rgb(' + hex(c).map(function (v) { return Math.round(v * (1 - k)); }).join(',') + ')'; }
  function kolorTla(sc) { for (var i = 0; i < sc.el.length; i++) { var e = sc.el[i]; if (e.tlo && e.fill) return e.fill; } return '#dddddd'; }

  // kamera: punkt (x, y, z) w mm (y w górę) → [sx, sy, głębia] przed dopasowaniem do płótna
  function kamera(az, el, roz) {
    var a = az * Math.PI / 180, e = el * Math.PI / 180;
    var dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    var d = roz / Math.sin(FOV * Math.PI / 360) * 0.62, C = [dir[0] * d, dir[1] * d, dir[2] * d];
    var f = [-dir[0], -dir[1], -dir[2]];
    var r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; // f × (0, 1, 0)
    var lr = Math.hypot(r[0], r[1], r[2]) || 1; r = [r[0] / lr, r[1] / lr, r[2] / lr];
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    var fo = 1 / Math.tan(FOV * Math.PI / 360);
    return function (p) {
      var q = [p[0] - C[0], p[1] - C[1], p[2] - C[2]];
      var z = q[0] * f[0] + q[1] * f[1] + q[2] * f[2];
      return [fo * (q[0] * r[0] + q[1] * r[1] + q[2] * r[2]) / z, -fo * (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) / z, z];
    };
  }

  // trójkąt tekstury (s) na trójkąt płótna (d): przekształcenie afiniczne, obcięcie trochę poszerzonym trójkątem (bez szwów)
  function trojkat(ctx, img, s0, s1, s2, d0, d1, d2) {
    var den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]); if (Math.abs(den) < 1e-9) return;
    var a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
    var b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
    var c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
    var d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
    var e = d0[0] - a * s0[0] - c * s0[1], f = d0[1] - b * s0[0] - d * s0[1];
    var cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3;
    function w(p) { var dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * 0.7, p[1] + dy / l * 0.7]; }
    var p0 = w(d0), p1 = w(d1), p2 = w(d2);
    var x0 = Math.max(0, Math.floor(Math.min(s0[0], s1[0], s2[0])) - 2), y0 = Math.max(0, Math.floor(Math.min(s0[1], s1[1], s2[1])) - 2);
    var x1 = Math.min(img.width, Math.ceil(Math.max(s0[0], s1[0], s2[0])) + 2), y1 = Math.min(img.height, Math.ceil(Math.max(s0[1], s1[1], s2[1])) + 2);
    if (x1 <= x0 || y1 <= y0) return;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath(); ctx.clip();
    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); // wycinek przycięty do obrazu (WebKit)
    ctx.restore();
  }

  function plotno(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  /* rysuj(cv, sc, {naPlotnie, logo, mat, zl, az, el, W, H}): sc to scena metki w mm (Metki.scena(…, 'wszyta')),
     naPlotnie: Metki.naPlotnie. Rysuje na cv (W × H px) i zwraca {az, el}. */
  function rysuj(cv, sc, o) {
    var W = o.W, H = o.H, ctx = cv.getContext('2d');
    var az = Math.max(-75, Math.min(75, o.az == null ? AZ : o.az)), el = Math.max(18, Math.min(88, o.el == null ? EL : o.el));
    var sw = sc.x1 - sc.x0, sh = sc.y1 - sc.y0, cu = (sc.x0 + sc.x1) / 2, cv0 = (sc.y0 + sc.y1) / 2;
    var t = (GRUBOSC[o.mat] || 0.3) * (o.zl === 'petelka' ? 2.2 : 1);
    // tekstura: projekt metki z fakturą materiału, najwyżej 2048 px na dłuższym boku
    var pxmm = Math.min(28, 2048 / Math.max(sw, sh)), T = plotno(sw * pxmm, sh * pxmm);
    o.naPlotnie(T.getContext('2d'), sc, {px: pxmm, faktura: true, logo: o.logo});
    var K = kamera(az, el, Math.hypot(sw, sh) / 2 + t);
    function P3(u, v, y) { return K([u - cu, y, v - cv0]); }
    // dopasowanie: rzut narożników i dołu metki ma zająć ok. 80% płótna
    var pk = [], i, j;
    [[sc.x0, sc.y0], [sc.x1, sc.y0], [sc.x1, sc.y1], [sc.x0, sc.y1]].forEach(function (q) { pk.push(P3(q[0], q[1], t)); pk.push(P3(q[0], q[1], 0)); });
    var bx0 = Math.min.apply(null, pk.map(function (p) { return p[0]; })), bx1 = Math.max.apply(null, pk.map(function (p) { return p[0]; }));
    var by0 = Math.min.apply(null, pk.map(function (p) { return p[1]; })), by1 = Math.max.apply(null, pk.map(function (p) { return p[1]; }));
    var s = Math.min(W * 0.8 / (bx1 - bx0), H * 0.78 / (by1 - by0)), ox = W / 2 - s * (bx0 + bx1) / 2, oy = H * 0.48 - s * (by0 + by1) / 2;
    function E(p) { return [ox + s * p[0], oy + s * p[1]]; }
    // górna ściana: siatka nx × ny w perspektywie
    var nx = Math.max(6, Math.min(18, Math.round(12 * sw / Math.max(sw, sh)))), ny = Math.max(6, Math.min(18, Math.round(12 * sh / Math.max(sw, sh))));
    var A = plotno(W, H), a = A.getContext('2d');
    var siatka = [];
    for (j = 0; j <= ny; j++) { siatka.push([]); for (i = 0; i <= nx; i++) { var u = sc.x0 + sw * i / nx, v = sc.y0 + sh * j / ny; siatka[j].push({s: [(u - sc.x0) * pxmm, (v - sc.y0) * pxmm], d: E(P3(u, v, t))}); } }
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var q00 = siatka[j][i], q10 = siatka[j][i + 1], q01 = siatka[j + 1][i], q11 = siatka[j + 1][i + 1];
      trojkat(a, T, q00.s, q10.s, q11.s, q00.d, q10.d, q11.d);
      trojkat(a, T, q00.s, q11.s, q01.s, q00.d, q11.d, q01.d);
    }
    T.width = T.height = 0;
    // światło: kluczowe z góry z prawej, ściana lekko jaśniejsza od strony światła (tylko na metce, nie na tle)
    var swiatlo = a.createLinearGradient(W * 0.75, H * 0.2, W * 0.25, H * 0.85);
    swiatlo.addColorStop(0, 'rgba(255,255,255,0.10)'); swiatlo.addColorStop(1, 'rgba(0,0,0,0.07)');
    a.globalCompositeOperation = 'source-atop'; a.fillStyle = swiatlo; a.fillRect(0, 0, W, H); a.globalCompositeOperation = 'source-over';
    // boki: ta sama sylweta w ciemniejszym kolorze tła metki, od dołu do góry
    var B = plotno(W, H), b = B.getContext('2d');
    b.drawImage(A, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = ciemniej(kolorTla(sc), 0.28); b.fillRect(0, 0, W, H);
    var gora = E(P3(cu, cv0, t)), dol = E(P3(cu, cv0, 0)), dv = [dol[0] - gora[0], dol[1] - gora[1]], n = Math.max(1, Math.ceil(Math.hypot(dv[0], dv[1])));
    // tło i cień (sztuczka z przesunięciem: obraz poza płótnem, na płótno trafia tylko jego rozmyty cień)
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    var POZA = W + 200, rozm = Math.max(4, Math.min(W, H) * 0.035);
    [[rozm, 'rgba(21,22,27,0.20)', [rozm * 0.25, rozm * 0.45]], [rozm * 0.18, 'rgba(21,22,27,0.30)', [0, 1]]].forEach(function (c) {
      ctx.save(); ctx.shadowColor = c[1]; ctx.shadowBlur = c[0]; ctx.shadowOffsetX = POZA + dv[0] + c[2][0]; ctx.shadowOffsetY = dv[1] + c[2][1];
      ctx.drawImage(B, -POZA, 0); ctx.restore();
    });
    for (i = n; i >= 1; i--) ctx.drawImage(B, dv[0] * i / n, dv[1] * i / n);
    ctx.drawImage(A, 0, 0);
    A.width = A.height = 0; B.width = B.height = 0;
    return {az: az, el: el};
  }

  root.Metki3D = {rysuj: rysuj, GRUBOSC: GRUBOSC, AZ: AZ, EL: EL};
})(typeof window !== 'undefined' ? window : this);
