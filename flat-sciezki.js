/* Silnik ścieżek do rysowania po swojemu: model rysunku, odczyt i zapis „d”, dopasowanie kreski krzywymi
   (algorytm Schneidera, Graphics Gems 1990, napisany od nowa), trafianie w linie i punkty, lustro, przyciąganie,
   przesunięcie krzywej, historia i scena w formacie RysunekCzesci. Czysty JS bez DOM: strona, Worker i Node.
   Moduł nie wie nic o ubraniach: oś lustra, style linii, granice i limity przychodzą z opcji (utworz),
   a domyślny zestaw to kartka A4 2480 × 3508 z osią pionową x = 1240 i style z planu rysunku technicznego.
   API: FlatSciezki.nowy, .popraw, .zD, .doD, .rozwin, .najblizszy, .trafWezel, .dopasuj, .wyprostuj,
        .przesunWezel, .ustawRog, .podziel, .usunWezel, .usunSciezke, .dodajSciezke, .zmienStyl, .przyciagnij,
        .przesuniecie, .marszczenie, .historia, .scena, .mini; .utworz(opcje) daje ten sam zestaw z innymi opcjami.
   Opis w ARCHITEKTURA.md §4.29. */
(function (root) {
  'use strict';

  /* ---------- domyślne opcje ---------- */
  // styl: g = warstwa sceny, s = styl z RysunekCzesci.STYL; wypelnia: zamknięta ścieżka może mieć wzór tkaniny (tk);
  // obrys: gruby obrys pod zamkniętą ścieżką; otwarta: styl, gdy ścieżka nie jest zamknięta (wypełnienie bez sensu);
  // podwojna: dwie linie po obu stronach w tej odległości; kreski: krótkie kreski w poprzek (marszczenie)
  var STYLE = {
    kontur: {g: 'kontur', s: 'kontur', wypelnia: true, obrys: 'obrys', otwarta: 'krawedz'},
    krawedz: {g: 'kontur', s: 'krawedz'},
    szew: {g: 'szwy', s: 'szew'},
    steb: {g: 'stebnowka', s: 'steb'},
    steb2: {g: 'stebnowka', s: 'steb', podwojna: 4.5},
    falda: {g: 'szwy', s: 'falda'},
    marszczenie: {g: 'szwy', s: 'falda', kreski: {s: 'detalCienki', co: 18, dl: 22}},
    pomocnicza: {g: 'os', s: 'os'},
    detal: {g: 'detale', s: 'detal', wypelnia: true, otwarta: 'detalLinia'},
    detalLinia: {g: 'detale', s: 'detalLinia'},
    detalCienki: {g: 'detale', s: 'detalCienki'},
    detalSteb: {g: 'detale', s: 'detalSteb'},
    pelny: {g: 'detale', s: 'pelny', wypelnia: true}
  };
  // szkic stylu w miniaturze (grubość przy szerokości ok. 160 px, kreska)
  var MINI = {kontur: [1.4], obrys: [2.2], krawedz: [1.4], szew: [0.9], falda: [0.7], steb: [0.7, '3 2'], detal: [1], detalLinia: [0.8],
    detalCienki: [0.5], detalSteb: [0.7, '2.5 2'], os: [0.6, '6 2 1 2'], pelny: [0]};
  var DOMYSLNE = {
    szer: 2480, wys: 3508,
    os: {typ: 'pion', x: 1240},
    granice: {x: [-2480, 4960], y: [-3508, 7016]},
    maksSciezek: 600, maksWezlow: 400, maksUchwyt: 5000,
    style: STYLE,
    bbPusty: [910, 225, 1570, 3330] // sylwetka 9 głów (CROQUIS_BB), gdy rysunek jest pusty
  };
  var ZRODLA = ['czesci', 'opis', 'szkic', 'puste'];
  var LUSTRA = ['brak', 'odbij', 'w-sobie'];

  /* ---------- wektory ---------- */
  function dod(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function od(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function mn(a, k) { return [a[0] * k, a[1] * k]; }
  function dl(a) { return Math.hypot(a[0], a[1]); }
  function odl(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function jedn(a) { var l = dl(a); return l > 1e-12 ? [a[0] / l, a[1] / l] : [0, 0]; }
  function il(a, b) { return a[0] * b[0] + a[1] * b[1]; }
  function wek(a, b) { return a[0] * b[1] - a[1] * b[0]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function f1(v) { var r = Math.round(v * 10) / 10; return (r === 0 ? 0 : r).toString(); }
  function liczba(v) { return typeof v === 'number' && isFinite(v); }
  function zacisk(v, a, b) { return v < a ? a : v > b ? b : v; }
  function para(v) { return Array.isArray(v) && v.length >= 2 && liczba(v[0]) && liczba(v[1]); }
  function bez3(p0, a, b, p1, t) {
    var u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p1[1]];
  }
  function losowe(n) {
    var z = 'abcdefghijklmnopqrstuvwxyz0123456789', s = '', b = null;
    try { if (root.crypto && root.crypto.getRandomValues) { b = new Uint8Array(n); root.crypto.getRandomValues(b); } } catch (e) { b = null; }
    for (var i = 0; i < n; i++) s += z.charAt((b ? b[i] : Math.floor(Math.random() * 256)) % 36);
    return s;
  }
  function kopiaJson(v, glebokosc) { // tylko proste dane (opcje części, wypełnienie): bez funkcji, cykli i prototypów
    if (glebokosc > 8) return undefined;
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return typeof v === 'string' ? v.slice(0, 2000) : v;
    if (typeof v === 'number') return isFinite(v) ? v : undefined;
    if (Array.isArray(v)) return v.slice(0, 500).map(function (x) { var k = kopiaJson(x, glebokosc + 1); return k === undefined ? null : k; });
    if (typeof v === 'object') {
      var r = {};
      Object.keys(v).slice(0, 100).forEach(function (k) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') return; var x = kopiaJson(v[k], glebokosc + 1); if (x !== undefined) r[k] = x; });
      return r;
    }
    return undefined;
  }

  /* ---------- przekształcenia (macierz SVG [a b c d e f]: x' = a x + c y + e, y' = b x + d y + f) ---------- */
  function T(m, p) { return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]; }
  function Tl(m, v) { return v ? [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]] : null; }
  function odwrotna(m) {
    var w = m[0] * m[3] - m[1] * m[2];
    var a = m[3] / w, b = -m[1] / w, c = -m[2] / w, d = m[0] / w;
    return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
  }
  function odbicieLinii(q, kier) { // odbicie względem prostej przez q w kierunku kier
    var u = jedn(kier), a = 2 * u[0] * u[0] - 1, b = 2 * u[0] * u[1], d = 2 * u[1] * u[1] - 1;
    return [a, b, b, d, q[0] - a * q[0] - b * q[1], q[1] - b * q[0] - d * q[1]];
  }
  function obrotWokol(c, kat) {
    var co = Math.cos(kat), si = Math.sin(kat);
    return [co, si, -si, co, c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1]];
  }
  // oś lustra jako dane: {typ: 'pion', x} | {typ: 'poziom', y} | {typ: 'linia', a, b} | {typ: 'obie', x, y}
  // | {typ: 'obrot', c, n, lustro?, kat?} (symetria obrotowa rzędu n, z lustrem: grupa dwuścienna) | {typ: 'brak'}
  function poprawOs(o) {
    if (!o || typeof o !== 'object') return null;
    if (o.typ === 'brak') return {typ: 'brak'};
    if (o.typ === 'pion' && liczba(o.x)) return {typ: 'pion', x: o.x};
    if (o.typ === 'poziom' && liczba(o.y)) return {typ: 'poziom', y: o.y};
    if (o.typ === 'obie' && liczba(o.x) && liczba(o.y)) return {typ: 'obie', x: o.x, y: o.y};
    if (o.typ === 'linia' && para(o.a) && para(o.b) && odl(o.a, o.b) > 1e-6) return {typ: 'linia', a: [o.a[0], o.a[1]], b: [o.b[0], o.b[1]]};
    if (o.typ === 'obrot' && para(o.c) && liczba(o.n) && o.n >= 2 && o.n <= 24) return {typ: 'obrot', c: [o.c[0], o.c[1]], n: Math.round(o.n), lustro: !!o.lustro, kat: liczba(o.kat) ? o.kat : 0};
    return null;
  }
  // obrazy ścieżki z lustrem (bez tożsamości) i pierwsze odbicie (do „w-sobie” i przyciągania do osi)
  function obrazy(os) {
    var r = [], odb = [];
    if (!os || os.typ === 'brak') return {obrazy: r, odbicie: null, linie: odb};
    if (os.typ === 'pion') { odb.push({q: [os.x, 0], k: [0, 1]}); }
    else if (os.typ === 'poziom') { odb.push({q: [0, os.y], k: [1, 0]}); }
    else if (os.typ === 'linia') { odb.push({q: os.a, k: od(os.b, os.a)}); }
    else if (os.typ === 'obie') { odb.push({q: [os.x, 0], k: [0, 1]}); odb.push({q: [0, os.y], k: [1, 0]}); r.push(obrotWokol([os.x, os.y], Math.PI)); }
    else if (os.typ === 'obrot') {
      for (var i = 1; i < os.n; i++) r.push(obrotWokol(os.c, 2 * Math.PI * i / os.n));
      if (os.lustro) for (var j = 0; j < os.n; j++) { var a = (os.kat || 0) + Math.PI * j / os.n; odb.push({q: os.c, k: [Math.cos(a), Math.sin(a)]}); }
    }
    var m = odb.map(function (l) { return odbicieLinii(l.q, l.k); });
    return {obrazy: m.concat(r), odbicie: m.length ? m[0] : null, linie: odb};
  }

  /* ---------- odczyt i zapis „d” ---------- */
  // węzeł: {p: [x, y], we: [dx, dy] | null (uchwyt wejściowy), wy: [dx, dy] | null (wyjściowy), rog: bool}
  function rogZ(we, wy) {
    if (!we || !wy || dl(we) < 1e-6 || dl(wy) < 1e-6) return true;
    return il(jedn(we), jedn(wy)) > -0.9994; // ok. 2° od prostej
  }
  function podsciezki(d) {
    var out = [], cur = null, pk = [0, 0], start = [0, 0], ost = null, i = 0;
    var t = String(d || '').match(/[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
    function num() { var v = parseFloat(t[i++]); return isFinite(v) ? v : 0; }
    function isNum() { return i < t.length && !/^[A-Za-z]$/.test(t[i]); }
    function zamknij() {
      if (!cur) return;
      var w = cur.wezly;
      if (w.length > 1 && odl(w[0].p, w[w.length - 1].p) < 0.01) { w[0].we = w[w.length - 1].we; w.pop(); }
      cur.zamknieta = true; cur = null; pk = start.slice();
    }
    function nowa(p) { cur = {wezly: [{p: p, we: null, wy: null}], zamknieta: false}; out.push(cur); start = p.slice(); pk = p.slice(); }
    function doCur() { if (!cur) nowa(pk.slice()); return cur.wezly[cur.wezly.length - 1]; }
    function L(p) { doCur(); cur.wezly.push({p: p, we: null, wy: null}); pk = p; ost = null; }
    function C(a, b, p) { var n = doCur(); n.wy = od(a, n.p); cur.wezly.push({p: p, we: od(b, p), wy: null}); pk = p; ost = b; }
    var kom = null;
    while (i < t.length) {
      if (/^[A-Za-z]$/.test(t[i])) kom = t[i++];
      else if (!kom) { i++; continue; }
      var rel = kom === kom.toLowerCase(), K = kom.toUpperCase();
      var bx = rel ? pk[0] : 0, by = rel ? pk[1] : 0;
      if (K === 'Z') { zamknij(); kom = null; continue; }
      if (!isNum()) { if (K !== 'Z') kom = null; continue; }
      if (K === 'M') { nowa([bx + num(), by + num()]); kom = rel ? 'l' : 'L'; ost = null; }
      else if (K === 'L') L([bx + num(), by + num()]);
      else if (K === 'H') L([bx + num(), pk[1]]);
      else if (K === 'V') L([pk[0], (rel ? pk[1] : 0) + num()]);
      else if (K === 'C') { var a = [bx + num(), by + num()], b = [bx + num(), by + num()]; C(a, b, [bx + num(), by + num()]); }
      else if (K === 'S') { var a2 = ost ? dod(pk, od(pk, ost)) : pk.slice(), b2 = [bx + num(), by + num()]; C(a2, b2, [bx + num(), by + num()]); }
      else if (K === 'Q' || K === 'T') {
        var q = K === 'Q' ? [bx + num(), by + num()] : pk.slice(), p = [bx + num(), by + num()], p0 = pk;
        C(lerp(p0, q, 2 / 3), lerp(p, q, 2 / 3), p);
      }
    }
    out.forEach(function (s) { s.wezly.forEach(function (n) { n.rog = rogZ(n.we, n.wy); }); });
    return out.filter(function (s) { return s.wezly.length >= 1; });
  }
  function zD(d) { var s = podsciezki(d)[0]; var w = s ? s.wezly : []; w.zamknieta = s ? s.zamknieta : false; return w; }
  function segD(a, b) {
    if (!a.wy && !b.we) return ' L ' + f1(b.p[0]) + ' ' + f1(b.p[1]);
    var c1 = a.wy ? dod(a.p, a.wy) : a.p, c2 = b.we ? dod(b.p, b.we) : b.p;
    return ' C ' + [c1[0], c1[1], c2[0], c2[1], b.p[0], b.p[1]].map(f1).join(' ');
  }
  function wezlyD(w, zamknieta) {
    if (!w || !w.length) return '';
    var s = 'M ' + f1(w[0].p[0]) + ' ' + f1(w[0].p[1]);
    for (var i = 1; i < w.length; i++) s += segD(w[i - 1], w[i]);
    if (zamknieta && w.length > 1) {
      var a = w[w.length - 1], b = w[0];
      if (a.wy || b.we) s += segD(a, b);
      s += ' Z';
    }
    return s;
  }
  function doD(sc) { return wezlyD(sc.wezly, sc.zamknieta); }

  /* ---------- segmenty ---------- */
  function segmenty(w, zamknieta) { // [[p0, c1, c2, p1]], linia ma uchwyty w 1/3 i 2/3 (t liniowe)
    var r = [], n = w.length, ile = zamknieta && n > 1 ? n : n - 1;
    for (var i = 0; i < ile; i++) {
      var a = w[i], b = w[(i + 1) % n];
      if (!a.wy && !b.we) r.push([a.p, lerp(a.p, b.p, 1 / 3), lerp(a.p, b.p, 2 / 3), b.p]);
      else r.push([a.p, a.wy ? dod(a.p, a.wy) : a.p, b.we ? dod(b.p, b.we) : b.p, b.p]);
    }
    return r;
  }
  function splaszczWezly(w, zamknieta, krok) {
    var pk = [], seg = segmenty(w, zamknieta);
    if (!seg.length) return w.length ? [w[0].p.slice()] : [];
    pk.push(seg[0][0].slice());
    seg.forEach(function (s) {
      var dlg = odl(s[0], s[1]) + odl(s[1], s[2]) + odl(s[2], s[3]), n = Math.max(1, Math.min(200, Math.ceil(dlg / (krok || 4))));
      for (var j = 1; j <= n; j++) pk.push(bez3(s[0], s[1], s[2], s[3], j / n));
    });
    return pk;
  }
  function najblizszyNaSeg(s, p) { // {t, punkt, d2}
    var best = 0, bd = Infinity, N = 16, i, q, d2;
    for (i = 0; i <= N; i++) { q = bez3(s[0], s[1], s[2], s[3], i / N); d2 = (q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]); if (d2 < bd) { bd = d2; best = i / N; } }
    var h = 1 / N;
    for (var k = 0; k < 12; k++) { // zawężanie wokół najlepszej próbki
      h /= 2;
      var t1 = Math.max(0, best - h), t2 = Math.min(1, best + h);
      var q1 = bez3(s[0], s[1], s[2], s[3], t1), q2 = bez3(s[0], s[1], s[2], s[3], t2);
      var d1 = (q1[0] - p[0]) * (q1[0] - p[0]) + (q1[1] - p[1]) * (q1[1] - p[1]), dd2 = (q2[0] - p[0]) * (q2[0] - p[0]) + (q2[1] - p[1]) * (q2[1] - p[1]);
      if (d1 < bd) { bd = d1; best = t1; } if (dd2 < bd) { bd = dd2; best = t2; }
    }
    return {t: best, punkt: bez3(s[0], s[1], s[2], s[3], best), d2: bd};
  }
  function podzielSeg(s, t) { // de Casteljau
    var a = lerp(s[0], s[1], t), b = lerp(s[1], s[2], t), c = lerp(s[2], s[3], t), ab = lerp(a, b, t), bc = lerp(b, c, t), m = lerp(ab, bc, t);
    return [[s[0], a, ab, m], [m, bc, c, s[3]]];
  }

  /* ---------- dopasowanie kreski (Schneider) ---------- */
  function wygladz(pk, r) {
    if (pk.length < 5 || r < 1) return pk;
    var out = [pk[0]];
    for (var i = 1; i < pk.length - 1; i++) {
      var sx = 0, sy = 0, sw = 0;
      for (var j = -r; j <= r; j++) { var k = i + j; if (k < 0 || k >= pk.length) continue; var w = r + 1 - Math.abs(j); sx += pk[k][0] * w; sy += pk[k][1] * w; sw += w; }
      out.push([sx / sw, sy / sw]);
    }
    out.push(pk[pk.length - 1]);
    return out;
  }
  function narozniki(pk, okno, prog) {
    var n = pk.length, kat = new Array(n).fill(0), cum = [0], i;
    for (i = 1; i < n; i++) cum.push(cum[i - 1] + odl(pk[i], pk[i - 1]));
    var j = 0, k = 0;
    for (i = 1; i < n - 1; i++) {
      while (j < i && cum[i] - cum[j + 1] >= okno) j++;
      if (k < i) k = i;
      while (k < n - 1 && cum[k] - cum[i] < okno) k++;
      if (cum[i] - cum[j] < okno * 0.5 || cum[k] - cum[i] < okno * 0.5) continue;
      var a = jedn(od(pk[i], pk[j])), b = jedn(od(pk[k], pk[i]));
      kat[i] = Math.acos(zacisk(il(a, b), -1, 1));
    }
    var r = [];
    for (i = 1; i < n - 1; i++) {
      if (kat[i] <= prog) continue;
      var lok = true;
      for (var m = i - 1; m >= 0 && cum[i] - cum[m] < okno; m--) if (kat[m] > kat[i]) { lok = false; break; }
      for (m = i + 1; lok && m < n && cum[m] - cum[i] < okno; m++) if (kat[m] >= kat[i]) { lok = false; break; }
      if (lok && (!r.length || cum[i] - cum[r[r.length - 1]] >= okno)) r.push(i);
    }
    return r;
  }
  // kierunek od punktu a w głąb kawałka (kier = +1 albo -1): średnia z wektorów do punktów w promieniu okno,
  // więc szum kreski nie przekręca stycznej tak jak przy jednym sąsiedzie
  function stycznaKon(pk, a, b, kier, okno) {
    var s = [0, 0], i = a, dlg = 0;
    while (i !== b) {
      var j = i + kier; dlg += odl(pk[i], pk[j]); i = j;
      if (dlg > okno) break;
      s = dod(s, od(pk[i], pk[a]));
    }
    if (dl(s) < 1e-9) s = od(pk[a + kier], pk[a]);
    return jedn(s);
  }
  function stycznaSrodek(pk, s, a, b, okno) { // styczna w punkcie podziału z obu stron
    var t = od(stycznaKon(pk, s, a, -1, okno), stycznaKon(pk, s, b, 1, okno));
    return dl(t) > 1e-9 ? jedn(t) : jedn(od(pk[s - 1], pk[s + 1]));
  }
  function bezPunkt(b, t) { return bez3(b[0], b[1], b[2], b[3], t); }
  function bezPoch(b, t) {
    var u = 1 - t;
    return [3 * (u * u * (b[1][0] - b[0][0]) + 2 * u * t * (b[2][0] - b[1][0]) + t * t * (b[3][0] - b[2][0])),
      3 * (u * u * (b[1][1] - b[0][1]) + 2 * u * t * (b[2][1] - b[1][1]) + t * t * (b[3][1] - b[2][1]))];
  }
  function bezPoch2(b, t) {
    var u = 1 - t;
    return [6 * (u * (b[2][0] - 2 * b[1][0] + b[0][0]) + t * (b[3][0] - 2 * b[2][0] + b[1][0])),
      6 * (u * (b[2][1] - 2 * b[1][1] + b[0][1]) + t * (b[3][1] - 2 * b[2][1] + b[1][1]))];
  }
  function cieciwy(pk, a, b) {
    var u = [0], i;
    for (i = a + 1; i <= b; i++) u.push(u[i - a - 1] + odl(pk[i], pk[i - 1]));
    var c = u[u.length - 1] || 1;
    return u.map(function (v) { return v / c; });
  }
  function zbuduj(pk, a, b, u, t1, t2) {
    var p0 = pk[a], p3 = pk[b], C00 = 0, C01 = 0, C11 = 0, X0 = 0, X1 = 0;
    for (var i = 0; i < u.length; i++) {
      var t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t;
      var A1 = mn(t1, b1), A2 = mn(t2, b2);
      C00 += il(A1, A1); C01 += il(A1, A2); C11 += il(A2, A2);
      var tmp = od(pk[a + i], dod(mn(p0, b0 + b1), mn(p3, b2 + b3)));
      X0 += il(A1, tmp); X1 += il(A2, tmp);
    }
    var det = C00 * C11 - C01 * C01, al = 0, ar = 0;
    if (Math.abs(det) > 1e-12) { al = (X0 * C11 - X1 * C01) / det; ar = (C00 * X1 - C01 * X0) / det; }
    var dlug = odl(p0, p3), eps = 1e-6 * dlug;
    if (al < eps || ar < eps || al > dlug * 3 || ar > dlug * 3) { al = ar = dlug / 3; }
    return [p0, dod(p0, mn(t1, al)), dod(p3, mn(t2, ar)), p3];
  }
  function bladMax(pk, a, b, bz, u) {
    var m = 0, gdzie = Math.floor((b - a + 1) / 2) + a;
    for (var i = a + 1; i < b; i++) {
      var q = bezPunkt(bz, u[i - a]), d = (q[0] - pk[i][0]) * (q[0] - pk[i][0]) + (q[1] - pk[i][1]) * (q[1] - pk[i][1]);
      if (d >= m) { m = d; gdzie = i; }
    }
    return {m: m, i: gdzie};
  }
  function reparam(pk, a, b, bz, u) {
    return u.map(function (t, k) {
      var q = od(bezPunkt(bz, t), pk[a + k]), d1 = bezPoch(bz, t), d2 = bezPoch2(bz, t);
      var lic = il(q, d1), mian = il(d1, d1) + il(q, d2);
      if (Math.abs(mian) < 1e-12) return t;
      return zacisk(t - lic / mian, 0, 1);
    });
  }
  function jedenBezier(pk, a, b, t1, t2, blad2, iter) { // jedna krzywa na kawałek albo null, gdy błąd ponad tolerancję
    var u = cieciwy(pk, a, b), bz = zbuduj(pk, a, b, u, t1, t2), e = bladMax(pk, a, b, bz, u);
    if (e.m < blad2) return {bz: bz, e: e};
    if (e.m < blad2 * 25) {
      for (var it = 0; it < iter; it++) {
        u = reparam(pk, a, b, bz, u); bz = zbuduj(pk, a, b, u, t1, t2); e = bladMax(pk, a, b, bz, u);
        if (e.m < blad2) return {bz: bz, e: e};
      }
    }
    return {bz: null, e: e};
  }
  function dopasujKawalek(pk, a, b, t1, t2, blad2, wynik, glab, okno) {
    if (b - a === 1 || glab > 40) {
      var dd = odl(pk[a], pk[b]) / 3;
      wynik.push({bz: [pk[a], dod(pk[a], mn(t1, dd)), dod(pk[b], mn(t2, dd)), pk[b]], a: a, b: b, t1: t1, t2: t2}); return;
    }
    var j = jedenBezier(pk, a, b, t1, t2, blad2, 8);
    if (j.bz) { wynik.push({bz: j.bz, a: a, b: b, t1: t1, t2: t2}); return; }
    var s = Math.max(a + 1, Math.min(b - 1, j.e.i));
    var tc = stycznaSrodek(pk, s, a, b, okno);
    dopasujKawalek(pk, a, s, t1, tc, blad2, wynik, glab + 1, okno);
    dopasujKawalek(pk, s, b, mn(tc, -1), t2, blad2, wynik, glab + 1, okno);
  }
  // podział w punkcie największego błędu bywa za gęsty: sąsiednie krzywe łączy z powrotem, gdy jedna wystarczy
  // a trzy sąsiednie próbuje zastąpić dwiema, szukając lepszego miejsca podziału
  function scal(pk, kaw, blad2, okno) {
    var zmiana = true;
    while (zmiana && kaw.length > 1) {
      zmiana = false;
      for (var i = 0; i < kaw.length - 1; i++) {
        var x = kaw[i], y = kaw[i + 1], j = jedenBezier(pk, x.a, y.b, x.t1, y.t2, blad2, 20);
        if (j.bz) { kaw.splice(i, 2, {bz: j.bz, a: x.a, b: y.b, t1: x.t1, t2: y.t2}); zmiana = true; }
      }
      for (i = 0; !zmiana && i < kaw.length - 2; i++) {
        var A = kaw[i], C = kaw[i + 2], n = C.b - A.a, krok = Math.max(1, Math.floor(n / 24));
        for (var s = A.a + 2; s <= C.b - 2; s += krok) {
          var tc = stycznaSrodek(pk, s, A.a, C.b, okno), l = jedenBezier(pk, A.a, s, A.t1, tc, blad2, 10);
          if (!l.bz) continue;
          var r = jedenBezier(pk, s, C.b, mn(tc, -1), C.t2, blad2, 10);
          if (!r.bz) continue;
          kaw.splice(i, 3, {bz: l.bz, a: A.a, b: s, t1: A.t1, t2: tc}, {bz: r.bz, a: s, b: C.b, t1: mn(tc, -1), t2: C.t2});
          zmiana = true; break;
        }
      }
    }
    return kaw;
  }
  function wezlyZBezierow(bz, rogi) { // rogi: Set indeksów połączeń (1..n-1) będących narożnikami
    var w = [{p: bz[0][0], we: null, wy: od(bz[0][1], bz[0][0]), rog: true}];
    for (var i = 0; i < bz.length; i++) {
      var b = bz[i], n = {p: b[3], we: od(b[2], b[3]), wy: null, rog: true};
      if (i + 1 < bz.length) { n.wy = od(bz[i + 1][1], b[3]); n.rog = !!rogi[i + 1] || rogZ(n.we, n.wy); }
      w.push(n);
    }
    return w;
  }
  // punkty [{x, y}] albo [[x, y]] → węzły; tol: największa odchyłka w jednostkach rysunku
  function dopasuj(punkty, tol, opc) {
    tol = tol > 0 ? tol : 4; opc = opc || {};
    var pk = [];
    (punkty || []).forEach(function (q) {
      var p = Array.isArray(q) ? q : q && [q.x, q.y];
      if (!p || !liczba(p[0]) || !liczba(p[1])) return;
      if (!pk.length || odl(pk[pk.length - 1], p) > Math.min(0.5, tol / 8)) pk.push([p[0], p[1]]);
    });
    if (pk.length > 4000) { var co = Math.ceil(pk.length / 4000), r0 = []; for (var z = 0; z < pk.length; z += co) r0.push(pk[z]); r0.push(pk[pk.length - 1]); pk = r0; }
    if (!pk.length) return [];
    if (pk.length === 1) return [{p: pk[0], we: null, wy: null, rog: true}];
    var zamk = opc.zamknieta && pk.length > 3;
    if (opc.wygladz !== false) pk = wygladz(pk, 2);
    var okno = Math.max(10, tol * 3), prog = (opc.kat || 60) * Math.PI / 180;
    var rog = opc.narozniki === false ? [] : narozniki(pk, okno, prog);
    var ciecia = [0].concat(rog, [pk.length - 1]), bz = [], rogi = {};
    for (var c = 0; c < ciecia.length - 1; c++) {
      var a = ciecia[c], b = ciecia[c + 1];
      if (b <= a) continue;
      var ok2 = Math.min(okno * 2, odl(pk[a], pk[b]) / 4 + 2), t1 = stycznaKon(pk, a, b, 1, ok2), t2 = stycznaKon(pk, b, a, -1, ok2);
      if (c > 0) rogi[bz.length] = true;
      var kaw = [];
      dopasujKawalek(pk, a, b, t1, t2, tol * tol, kaw, 0, ok2);
      if (opc.scal !== false) scal(pk, kaw, tol * tol, ok2);
      kaw.forEach(function (k) { bz.push(k.bz); });
    }
    if (!bz.length) return [{p: pk[0], we: null, wy: null, rog: true}];
    var w = wezlyZBezierow(bz, rogi);
    if (zamk && w.length > 2 && odl(w[0].p, w[w.length - 1].p) < tol * 2) { var o = w.pop(); w[0].we = o.we; w[0].rog = rogZ(w[0].we, w[0].wy); }
    return w;
  }
  // kreska prawie prosta → odcinek, prawie łuk okręgu → łuk; inaczej null (jak QuickShape)
  function wyprostuj(punkty) {
    var pk = (punkty || []).map(function (q) { return Array.isArray(q) ? q : q && [q.x, q.y]; }).filter(function (p) { return p && liczba(p[0]) && liczba(p[1]); });
    if (pk.length < 3) return null;
    var S = 0, i;
    for (i = 1; i < pk.length; i++) S += odl(pk[i], pk[i - 1]);
    if (S < 8) return null;
    var a = pk[0], b = pk[pk.length - 1], L = odl(a, b), k = jedn(od(b, a)), dev = 0;
    for (i = 0; i < pk.length; i++) dev = Math.max(dev, Math.abs(wek(k, od(pk[i], a))));
    if (L > 0.9 * S && dev < 0.02 * S) return [{p: a.slice(), we: null, wy: null, rog: true}, {p: b.slice(), we: null, wy: null, rog: true}];
    // okrąg metodą Kasy (najmniejsze kwadraty algebraicznie), w układzie przesuniętym do średniej
    var mx = 0, my = 0; pk.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= pk.length; my /= pk.length;
    var Suu = 0, Svv = 0, Suv = 0, Suuu = 0, Svvv = 0, Suvv = 0, Svuu = 0;
    pk.forEach(function (p) { var u = p[0] - mx, v = p[1] - my; Suu += u * u; Svv += v * v; Suv += u * v; Suuu += u * u * u; Svvv += v * v * v; Suvv += u * v * v; Svuu += v * u * u; });
    var det = Suu * Svv - Suv * Suv;
    if (Math.abs(det) < 1e-9) return null;
    var r1 = (Suuu + Suvv) / 2, r2 = (Svvv + Svuu) / 2, uc = (r1 * Svv - r2 * Suv) / det, vc = (Suu * r2 - Suv * r1) / det;
    var c = [uc + mx, vc + my], R = Math.sqrt(uc * uc + vc * vc + (Suu + Svv) / pk.length), res = 0;
    pk.forEach(function (p) { res = Math.max(res, Math.abs(odl(p, c) - R)); });
    if (!(R > 0) || res > 0.02 * S) return null;
    var sweep = 0, pa = Math.atan2(a[1] - c[1], a[0] - c[0]), prev = pa, kier = 0;
    for (i = 1; i < pk.length; i++) {
      var an = Math.atan2(pk[i][1] - c[1], pk[i][0] - c[0]), d = an - prev;
      while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      if (Math.abs(d) > 1e-9) { var s = d > 0 ? 1 : -1; if (kier && s !== kier && Math.abs(d) > 0.05) return null; if (!kier) kier = s; }
      sweep += d; prev = an;
    }
    if (Math.abs(sweep) < 0.17 || Math.abs(sweep) > 2 * Math.PI - 0.1) return null;
    var n = Math.ceil(Math.abs(sweep) / (Math.PI / 2)), st = sweep / n, h = 4 / 3 * Math.tan(st / 4) * R, w = [];
    for (i = 0; i <= n; i++) {
      var t = pa + st * i, p = [c[0] + R * Math.cos(t), c[1] + R * Math.sin(t)], tg = [-Math.sin(t), Math.cos(t)];
      w.push({p: p, we: i > 0 ? mn(tg, -h) : null, wy: i < n ? mn(tg, h) : null, rog: i === 0 || i === n});
    }
    w[0].p = a.slice(); w[n].p = b.slice();
    return w;
  }

  /* ---------- silnik z opcjami ---------- */
  function utworz(opcje) {
    opcje = opcje || {};
    var O = {};
    Object.keys(DOMYSLNE).forEach(function (k) { O[k] = opcje[k] !== undefined ? opcje[k] : DOMYSLNE[k]; });
    var OS_DOM = poprawOs(O.os) || {typ: 'brak'};
    var STY = O.style, NAZWY = Object.keys(STY);
    var GX = O.granice.x, GY = O.granice.y;

    function osDla(r) { return (r && r.os && poprawOs(r.os)) || OS_DOM; }
    var pamiecOs = {};
    function obr(os) { var k = JSON.stringify(os); return pamiecOs[k] || (pamiecOs[k] = obrazy(os)); }

    /* model */
    function noweId(przedrostek) { return (przedrostek || 's') + losowe(przedrostek === 'r' ? 12 : 8); }
    function poprawWezel(n) {
      if (!n || !para(n.p)) return null;
      var M = O.maksUchwyt;
      function uch(v) { return para(v) ? [zacisk(v[0], -M, M), zacisk(v[1], -M, M)] : null; }
      var w = {p: [zacisk(n.p[0], GX[0], GX[1]), zacisk(n.p[1], GY[0], GY[1])], we: uch(n.we), wy: uch(n.wy), rog: false};
      w.rog = typeof n.rog === 'boolean' ? n.rog : rogZ(w.we, w.wy);
      return w;
    }
    function poprawSciezke(s, uzyte) {
      if (!s || typeof s !== 'object' || NAZWY.indexOf(s.styl) < 0 || !Array.isArray(s.wezly)) return null;
      var w = [];
      for (var i = 0; i < s.wezly.length && w.length < O.maksWezlow; i++) { var n = poprawWezel(s.wezly[i]); if (n) w.push(n); }
      if (w.length < 1) return null;
      var id = typeof s.id === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(s.id) && !uzyte[s.id] ? s.id : noweId('s');
      while (uzyte[id]) id = noweId('s');
      uzyte[id] = 1;
      return {id: id, styl: s.styl, lustro: LUSTRA.indexOf(s.lustro) >= 0 ? s.lustro : 'brak', zamknieta: !!s.zamknieta && w.length > 1, tk: !!s.tk, wezly: w};
    }
    function poprawStrone(st) {
      var uzyte = {}, l = st && Array.isArray(st.sciezki) ? st.sciezki : [], r = [];
      for (var i = 0; i < l.length && r.length < O.maksSciezek; i++) { var s = poprawSciezke(l[i], uzyte); if (s) r.push(s); }
      return {sciezki: r};
    }
    function tekst(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
    function poprawPunkt(p) { return para(p) ? [zacisk(p[0], GX[0], GX[1]), zacisk(p[1], GY[0], GY[1])] : null; }
    function poprawOb(l) {
      return (Array.isArray(l) ? l : []).slice(0, 60).map(function (b) {
        if (!b || typeof b.t !== 'string') return null;
        var k = (Array.isArray(b.kotwy) ? b.kotwy : []).slice(0, 20).map(poprawPunkt).filter(Boolean);
        return {t: b.t.slice(0, 200), kotwy: k, waga: liczba(b.waga) ? zacisk(b.waga, 0, 100) : 5};
      }).filter(Boolean);
    }
    function nowy(u) {
      u = u || {};
      var t = Date.now(), z = u.zrodlo && ZRODLA.indexOf(u.zrodlo.typ) >= 0 ? u.zrodlo : {typ: 'puste'};
      var r = {v: 1, id: noweId('r'), nazwa: tekst(u.nazwa, 80), utw: t, zmiana: t, zrodlo: {typ: z.typ},
        strony: {przod: {sciezki: []}, tyl: {sciezki: []}},
        karta: {model: '', kolekcja: '', rozmiar: '', tkanina: '', autor: ''}, wypelnienie: null,
        objasnienia: {przod: [], tyl: []}, pomiary: [], croquis: u.croquis === undefined ? null : u.croquis};
      if (z.opcje && typeof z.opcje === 'object') r.zrodlo.opcje = kopiaJson(z.opcje, 0);
      if (typeof z.opis === 'string') r.zrodlo.opis = z.opis.slice(0, 5000);
      if (u.os && poprawOs(u.os)) r.os = poprawOs(u.os);
      return popraw(r);
    }
    function popraw(r) {
      if (!r || typeof r !== 'object') r = {};
      var t = Date.now(), z = r.zrodlo && typeof r.zrodlo === 'object' ? r.zrodlo : {};
      var w = {v: 1, id: typeof r.id === 'string' && /^r[a-z0-9]{12}$/.test(r.id) ? r.id : noweId('r'),
        nazwa: tekst(r.nazwa, 80), utw: liczba(r.utw) ? r.utw : t, zmiana: liczba(r.zmiana) ? r.zmiana : t,
        zrodlo: {typ: ZRODLA.indexOf(z.typ) >= 0 ? z.typ : 'puste'}, strony: {}, karta: {}, wypelnienie: null,
        objasnienia: {}, pomiary: [], croquis: null};
      if (z.opcje && typeof z.opcje === 'object' && !Array.isArray(z.opcje)) {
        w.zrodlo.opcje = kopiaJson(z.opcje, 0);
        if (root.RysunekCzesci && root.RysunekCzesci.popraw) { try { w.zrodlo.opcje = root.RysunekCzesci.popraw(w.zrodlo.opcje); } catch (e) { /* zostaje kopia */ } }
      }
      if (typeof z.opis === 'string') w.zrodlo.opis = z.opis.slice(0, 5000);
      var st = r.strony && typeof r.strony === 'object' ? r.strony : {};
      ['przod', 'tyl'].forEach(function (k) { w.strony[k] = poprawStrone(st[k]); });
      var ka = r.karta && typeof r.karta === 'object' ? r.karta : {};
      ['model', 'kolekcja', 'rozmiar', 'tkanina', 'autor'].forEach(function (k) { w.karta[k] = tekst(ka[k], 120); });
      if (r.wypelnienie && typeof r.wypelnienie === 'object' && !Array.isArray(r.wypelnienie)) w.wypelnienie = kopiaJson(r.wypelnienie, 0);
      var ob = r.objasnienia && typeof r.objasnienia === 'object' ? r.objasnienia : {};
      w.objasnienia = {przod: poprawOb(ob.przod), tyl: poprawOb(ob.tyl)};
      w.pomiary = (Array.isArray(r.pomiary) ? r.pomiary : []).slice(0, 40).map(function (p) {
        if (!p || typeof p.n !== 'string') return null;
        var a = poprawPunkt(p.a), b = poprawPunkt(p.b);
        if (!a || !b) return null;
        var q = {n: p.n.slice(0, 120), strona: p.strona === 'tyl' ? 'tyl' : 'przod', a: a, b: b};
        if (typeof p.lit === 'string') q.lit = p.lit.slice(0, 3);
        return q;
      }).filter(Boolean);
      w.croquis = typeof r.croquis === 'string' && /^[a-z0-9-]{1,24}$/.test(r.croquis) ? r.croquis : null;
      var os = r.os && poprawOs(r.os); if (os) w.os = os;
      return w;
    }

    /* kształty po zastosowaniu lustra */
    // obraz k: 0 = sama ścieżka, 1.. = kopie z lustra; zr[i] = {i: indeks węzła oryginału, m: czy kopia odwrócona}
    function naOsi(M, p) { return odl(T(M, p), p) < 1; }
    function wSobie(sc, M) {
      var N = sc.wezly, k = N.length - 1, odw = false;
      if (!sc.zamknieta && !naOsi(M, N[0].p) && naOsi(M, N[k].p)) { // otwarta połowa zaczyna się na osi
        N = N.slice().reverse().map(function (n) { return {p: n.p, we: n.wy, wy: n.we, rog: n.rog}; }); odw = true;
      }
      function src(i) { return odw ? k - i : i; }
      function mir(n) { return {p: T(M, n.p), we: Tl(M, n.wy), wy: Tl(M, n.we), rog: n.rog}; }
      var s0 = naOsi(M, N[0].p), sk = naOsi(M, N[k].p), w = [], zr = [], i;
      function pusz(n, i2, m) { w.push(n); zr.push({i: src(i2), m: m}); }
      if (sc.zamknieta) {
        for (i = 0; i <= k; i++) {
          var n = N[i];
          if (i === 0 && s0) n = {p: n.p, we: Tl(M, n.wy), wy: n.wy, rog: n.rog};
          else if (i === k && sk) n = {p: n.p, we: n.we, wy: Tl(M, n.we), rog: n.rog};
          pusz(n, i, false);
        }
        for (i = sk ? k - 1 : k; i >= (s0 ? 1 : 0); i--) pusz(mir(N[i]), i, true);
      } else {
        for (i = k; i >= (s0 ? 1 : 0); i--) pusz(mir(N[i]), i, true);
        for (i = 0; i <= k; i++) pusz(i === 0 && s0 ? {p: N[0].p, we: Tl(M, N[0].wy), wy: N[0].wy, rog: N[0].rog} : N[i], i, false);
      }
      return {wezly: w, zamknieta: sc.zamknieta, obraz: 0, zr: zr};
    }
    function ksztalty(sc, os) {
      var o = obr(os || OS_DOM), idx = sc.wezly.map(function (_, i) { return {i: i, m: false}; });
      if (sc.lustro === 'w-sobie' && o.odbicie && sc.wezly.length > 1) return [wSobie(sc, o.odbicie)];
      var r = [{wezly: sc.wezly, zamknieta: sc.zamknieta, obraz: 0, zr: idx}];
      if (sc.lustro !== 'brak') o.obrazy.forEach(function (M, k) {
        r.push({wezly: sc.wezly.map(function (n) { return {p: T(M, n.p), we: Tl(M, n.we), wy: Tl(M, n.wy), rog: n.rog}; }), zamknieta: sc.zamknieta, obraz: k + 1, zr: idx, M: M});
      });
      return r;
    }
    function rozwin(sc, r) {
      return ksztalty(sc, osDla(r)).map(function (k) { return {d: wezlyD(k.wezly, k.zamknieta), styl: sc.styl, odbicie: k.obraz > 0, zamknieta: k.zamknieta, wezly: k.wezly}; });
    }

    /* trafianie (pamięć na ścieżkę: obiekty są niezmienne) */
    var pamiec = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    function geo(sc, os) {
      var klucz = JSON.stringify(os), g = pamiec && pamiec.get(sc);
      if (g && g.k === klucz) return g.v;
      var v = ksztalty(sc, os).map(function (k) {
        var seg = segmenty(k.wezly, k.zamknieta), n = k.wezly.length;
        return {k: k, seg: seg.map(function (s, j) {
          var a = k.zr[j], b = k.zr[(j + 1) % n], nr = -1, odw = false;
          if (Math.abs(a.i - b.i) === 1) { nr = Math.min(a.i, b.i); odw = a.i > b.i; }
          else if (sc.zamknieta && a.i !== b.i) { nr = Math.max(a.i, b.i); odw = a.i < b.i; } // odcinek zamykający
          var bb = [Math.min(s[0][0], s[1][0], s[2][0], s[3][0]), Math.min(s[0][1], s[1][1], s[2][1], s[3][1]),
            Math.max(s[0][0], s[1][0], s[2][0], s[3][0]), Math.max(s[0][1], s[1][1], s[2][1], s[3][1])];
          return {s: s, bb: bb, nr: nr, odw: odw};
        })};
      });
      if (pamiec) pamiec.set(sc, {k: klucz, v: v});
      return v;
    }
    function strZ(r, strona) { return r && r.strony ? r.strony[strona] : r; } // strona jako obiekt albo (r, 'przod')
    // strona: {sciezki} (np. r.strony.przod); opc.os: inna oś niż domyślna (np. r.os)
    function najblizszy(strona, p, tol, opc) {
      opc = opc || {};
      var os = opc.os ? poprawOs(opc.os) || OS_DOM : OS_DOM, best = null, t2 = tol * tol;
      (strona && strona.sciezki || []).forEach(function (sc) {
        if (opc.pomin && opc.pomin === sc.id) return;
        geo(sc, os).forEach(function (g) {
          g.seg.forEach(function (S) {
            var b = S.bb;
            if (p[0] < b[0] - tol || p[0] > b[2] + tol || p[1] < b[1] - tol || p[1] > b[3] + tol) return;
            var q = najblizszyNaSeg(S.s, p);
            if (q.d2 <= t2 && (!best || q.d2 < best.d2)) best = {sciezka: sc, seg: S.nr, t: S.odw ? 1 - q.t : q.t, punkt: q.punkt, d2: q.d2, obraz: g.k.obraz, odbicie: g.k.obraz > 0 || S.odw};
          });
        });
      });
      if (!best) return null;
      return {sciezka: best.sciezka, seg: best.seg, t: best.t, punkt: best.punkt, odl: Math.sqrt(best.d2), obraz: best.obraz, odbicie: best.odbicie};
    }
    function trafWezel(strona, p, tol, opc) {
      opc = opc || {};
      var os = opc.os ? poprawOs(opc.os) || OS_DOM : OS_DOM, best = null;
      (strona && strona.sciezki || []).forEach(function (sc) {
        var uch = opc.uchwyty === undefined || opc.uchwyty === true || opc.uchwyty === sc.id;
        geo(sc, os).forEach(function (g) {
          g.k.wezly.forEach(function (n, j) {
            var z = g.k.zr[j], kand = [['p', n.p]];
            if (uch && n.we) kand.push([z.m ? 'wy' : 'we', dod(n.p, n.we)]);
            if (uch && n.wy) kand.push([z.m ? 'we' : 'wy', dod(n.p, n.wy)]);
            kand.forEach(function (c) {
              var d = odl(c[1], p);
              if (d > tol) return;
              var kara = c[0] === 'p' ? 0 : 0.01;
              if (!best || d + kara < best.d) best = {sciezka: sc, i: z.i, uchwyt: c[0], d: d + kara, obraz: g.k.obraz, odbicie: g.k.obraz > 0 || z.m};
            });
          });
        });
      });
      if (!best) return null;
      return {sciezka: best.sciezka, i: best.i, uchwyt: best.uchwyt, obraz: best.obraz, odbicie: best.odbicie};
    }

    /* zmiany bez mutacji */
    function zmienStrone(r, strona, f) {
      var stara = r.strony[strona]; if (!stara) return r;
      var nowe = f(stara.sciezki);
      if (nowe === stara.sciezki) return r;
      var w = {}; Object.keys(r).forEach(function (k) { w[k] = r[k]; });
      w.strony = {}; Object.keys(r.strony).forEach(function (k) { w.strony[k] = r.strony[k]; });
      w.strony[strona] = {sciezki: nowe};
      return w;
    }
    function zmienSciezke(r, strona, id, f) {
      return zmienStrone(r, strona, function (l) {
        var i = -1; for (var k = 0; k < l.length; k++) if (l[k].id === id) { i = k; break; }
        if (i < 0) return l;
        var n = f(l[i]);
        if (n === l[i]) return l;
        var w = l.slice();
        if (n) w[i] = n; else w.splice(i, 1);
        return w;
      });
    }
    function kopiaSc(sc, zm) { var w = {id: sc.id, styl: sc.styl, lustro: sc.lustro, zamknieta: sc.zamknieta, tk: sc.tk, wezly: sc.wezly}; for (var k in zm) w[k] = zm[k]; return w; }
    function zWezlem(sc, i, n) { var w = sc.wezly.slice(); w[i] = n; return kopiaSc(sc, {wezly: w}); }
    function wGranicach(p) { return [zacisk(p[0], GX[0], GX[1]), zacisk(p[1], GY[0], GY[1])]; }
    // u: {uchwyt: 'p'|'we'|'wy', obraz: k, odbicie: bool} (obraz i odbicie z trafWezel/najblizszy: p podany w układzie kopii z lustra)
    function przesunWezel(r, strona, id, i, p, u) {
      u = u || {};
      var os = osDla(r), o = obr(os);
      if (u.obraz > 0 || u.odbicie) {
        var sc0 = (r.strony[strona].sciezki.filter(function (s) { return s.id === id; })[0]);
        var M = sc0 && sc0.lustro === 'w-sobie' ? (u.odbicie ? o.odbicie : null) : u.obraz > 0 ? o.obrazy[u.obraz - 1] : null;
        if (M) p = T(odwrotna(M), p);
      }
      return zmienSciezke(r, strona, id, function (sc) {
        var n = sc.wezly[i]; if (!n || !para(p)) return sc;
        var ch = u.uchwyt || 'p';
        if (ch === 'p') {
          var q = wGranicach(p);
          if (sc.lustro === 'w-sobie' && o.odbicie && (i === 0 || i === sc.wezly.length - 1) && naOsi(o.odbicie, n.p)) {
            // węzeł na osi zostaje na osi: rzut na prostą odbicia
            var M2 = o.odbicie, m = lerp(q, T(M2, q), 0.5); q = m;
          }
          return zWezlem(sc, i, {p: q, we: n.we, wy: n.wy, rog: n.rog});
        }
        var v = od(p, n.p), nw = {p: n.p, we: n.we, wy: n.wy, rog: n.rog}, inny = ch === 'we' ? 'wy' : 'we';
        nw[ch] = dl(v) > O.maksUchwyt ? mn(jedn(v), O.maksUchwyt) : v;
        if (!n.rog && nw[inny]) nw[inny] = mn(jedn(v), -dl(nw[inny]));
        return zWezlem(sc, i, nw);
      });
    }
    function ustawRog(r, strona, id, i, rog) {
      return zmienSciezke(r, strona, id, function (sc) {
        var n = sc.wezly[i]; if (!n) return sc;
        if (rog) return zWezlem(sc, i, {p: n.p, we: null, wy: null, rog: true});
        var w = sc.wezly, len = w.length, pr = i > 0 ? w[i - 1] : sc.zamknieta ? w[len - 1] : null, nx = i < len - 1 ? w[i + 1] : sc.zamknieta ? w[0] : null;
        var kier, we = n.we, wy = n.wy;
        if (we && wy && dl(we) > 1e-6 && dl(wy) > 1e-6) kier = jedn(od(wy, we));
        else if (pr && nx) kier = jedn(od(nx.p, pr.p));
        else if (wy && dl(wy) > 1e-6) kier = jedn(wy);
        else if (we && dl(we) > 1e-6) kier = mn(jedn(we), -1);
        else if (nx) kier = jedn(od(nx.p, n.p)); else if (pr) kier = jedn(od(n.p, pr.p)); else kier = [1, 0];
        var lwe = we && dl(we) > 1e-6 ? dl(we) : pr ? odl(pr.p, n.p) / 3 : 0, lwy = wy && dl(wy) > 1e-6 ? dl(wy) : nx ? odl(nx.p, n.p) / 3 : 0;
        return zWezlem(sc, i, {p: n.p, we: pr ? mn(kier, -lwe) : null, wy: nx ? mn(kier, lwy) : null, rog: false});
      });
    }
    function podziel(r, strona, id, seg, t) {
      return zmienSciezke(r, strona, id, function (sc) {
        var w = sc.wezly, n = w.length, ile = sc.zamknieta ? n : n - 1;
        if (!(seg >= 0 && seg < ile) || !(t > 0 && t < 1) || n >= O.maksWezlow) return sc;
        var a = w[seg], b = w[(seg + 1) % n], linia = !a.wy && !b.we;
        var nw = w.slice(), m;
        if (linia) { m = {p: lerp(a.p, b.p, t), we: null, wy: null, rog: true}; }
        else {
          var s = segmenty([a, b], false)[0], cz = podzielSeg(s, t);
          nw[seg] = {p: a.p, we: a.we, wy: od(cz[0][1], a.p), rog: a.rog};
          nw[(seg + 1) % n] = {p: b.p, we: od(cz[1][2], b.p), wy: b.wy, rog: b.rog};
          m = {p: cz[0][3], we: od(cz[0][2], cz[0][3]), wy: od(cz[1][1], cz[0][3]), rog: false};
        }
        nw.splice(seg + 1, 0, m);
        return kopiaSc(sc, {wezly: nw});
      });
    }
    function usunWezel(r, strona, id, i) {
      return zmienSciezke(r, strona, id, function (sc) {
        if (!sc.wezly[i]) return sc;
        var w = sc.wezly.slice(); w.splice(i, 1);
        if (w.length < 2) return null;
        return kopiaSc(sc, {wezly: w, zamknieta: sc.zamknieta && w.length > 2});
      });
    }
    function usunSciezke(r, strona, id) { return zmienSciezke(r, strona, id, function () { return null; }); }
    // nowa ścieżka trafia na koniec listy; bez id dostaje nowe (odczytasz je z ostatniej ścieżki strony)
    function dodajSciezke(r, strona, sc) {
      return zmienStrone(r, strona, function (l) {
        if (l.length >= O.maksSciezek) return l;
        var uzyte = {}; l.forEach(function (s) { uzyte[s.id] = 1; });
        var s = poprawSciezke(sc, uzyte); if (!s) return l;
        return l.concat([s]);
      });
    }
    function zmienStyl(r, strona, id, styl) {
      if (NAZWY.indexOf(styl) < 0) return r;
      return zmienSciezke(r, strona, id, function (sc) { return sc.styl === styl ? sc : kopiaSc(sc, {styl: styl}); });
    }
    // ogólna zmiana pól ścieżki: {lustro, zamknieta, tk, wezly}
    function zmien(r, strona, id, zm) {
      return zmienSciezke(r, strona, id, function (sc) {
        var p = poprawSciezke(kopiaSc(sc, zm || {}), {});
        if (!p) return sc;
        p.id = sc.id;
        return p;
      });
    }

    /* przyciąganie */
    // u: {os: bool (oś z opcji albo r.os) | obiekt osi, konce: bool, linie: [y…], tol, pomin: id ścieżki, r: rysunek dla r.os}
    function przyciagnij(p, strona, u) {
      u = u || {};
      var tol = u.tol > 0 ? u.tol : 12, q = [p[0], p[1]], doK = null;
      if (u.konce !== false) {
        var bd = tol, os = u.r ? osDla(u.r) : OS_DOM;
        (strona && strona.sciezki || []).forEach(function (sc) {
          if (sc.zamknieta || sc.id === u.pomin) return;
          ksztalty(sc, os).forEach(function (k) {
            [k.wezly[0], k.wezly[k.wezly.length - 1]].forEach(function (n) { var d = odl(n.p, p); if (d <= bd) { bd = d; q = n.p.slice(); doK = 'koniec'; } });
          });
        });
        if (doK) return {p: q, do: doK};
      }
      if (u.os) {
        var linie = obr(typeof u.os === 'object' ? poprawOs(u.os) || OS_DOM : u.r ? osDla(u.r) : OS_DOM).linie;
        var bo = tol;
        linie.forEach(function (l) {
          var k = jedn(l.k), v = od(p, l.q), rz = dod(l.q, mn(k, il(v, k))), d = odl(rz, p);
          if (d <= bo) { bo = d; q = rz; doK = 'os'; }
        });
      }
      if (u.linie && u.linie.length) {
        var by = tol, yy = null;
        u.linie.forEach(function (y) { if (liczba(y) && Math.abs(y - q[1]) <= by) { by = Math.abs(y - q[1]); yy = y; } });
        if (yy !== null) { q = [q[0], yy]; if (!doK) doK = 'linia'; }
      }
      return {p: q, do: doK};
    }

    /* przesunięcie krzywej i marszczenie */
    // odl > 0: po lewej stronie kierunku ścieżki na ekranie (y w dół); u.na: 'zewnatrz' | 'wewnatrz' dla zamkniętych
    function przesuniecie(sc, d, u) {
      u = u || {};
      var w = sc.wezly || sc, zamk = !!sc.zamknieta;
      if (!w || w.length < 2 || !liczba(d)) return w ? w.slice() : [];
      var pk = splaszczWezly(w, zamk, 2);
      if (zamk && pk.length > 2 && odl(pk[0], pk[pk.length - 1]) < 1e-6) pk.pop();
      if (zamk && u.na) {
        var pole = 0; for (var a = 0; a < pk.length; a++) { var b = pk[(a + 1) % pk.length]; pole += pk[a][0] * b[1] - b[0] * pk[a][1]; }
        // pole > 0 przy y w dół: obieg zgodny z ruchem wskazówek na ekranie, lewa strona to zewnątrz
        var zew = pole > 0 ? 1 : -1; d = Math.abs(d) * (u.na === 'zewnatrz' ? zew : -zew);
      }
      var n = pk.length, out = [];
      function nor(i, j) { var t = jedn(od(pk[j], pk[i])); return [t[1], -t[0]]; }
      for (var i = 0; i < n; i++) {
        var pi = zamk ? (i - 1 + n) % n : i - 1, ni = zamk ? (i + 1) % n : i + 1;
        var n1 = pi >= 0 ? nor(pi, i) : null, n2 = ni < n ? nor(i, ni) : null, m;
        if (n1 && n2) { m = jedn(dod(n1, n2)); var c = il(m, n1); m = mn(m, 1 / Math.max(0.25, c)); if (dl(m) < 1e-9) m = n1; }
        else m = n1 || n2;
        out.push(dod(pk[i], mn(m, d)));
      }
      if (zamk) out.push(out[0].slice());
      var wyn = dopasuj(out, Math.max(0.3, Math.min(1, Math.abs(d) / 20)), {wygladz: false, zamknieta: zamk, kat: 35});
      wyn.zamknieta = zamk;
      return wyn;
    }
    function marszczenie(sc, u) {
      u = u || {};
      var co = u.co > 0 ? u.co : 18, dlg = u.dl > 0 ? u.dl : 22;
      var w = sc.wezly || sc, pk = splaszczWezly(w, !!sc.zamknieta, 2), out = [], s = co / 2, nr = 0;
      for (var i = 1; i < pk.length; i++) {
        var a = pk[i - 1], b = pk[i], L = odl(a, b);
        while (s <= L && L > 0) {
          var p = lerp(a, b, s / L), t = jedn(od(b, a)), nn = [t[1], -t[0]], k = nr % 2 ? dlg * 0.6 : dlg;
          var x = dod(p, mn(nn, -k * 0.5)), y = dod(p, mn(nn, k * 0.5));
          out.push('M ' + f1(x[0]) + ' ' + f1(x[1]) + ' L ' + f1(y[0]) + ' ' + f1(y[1]));
          s += co; nr++;
        }
        s -= L;
      }
      return out.join(' ');
    }

    /* historia */
    function historia(limit) {
      limit = limit > 0 ? limit : 100;
      var st = [], i = -1;
      var h = {
        zrob: function (r, podpis) { st = st.slice(0, i + 1); st.push({r: r, podpis: podpis || ''}); if (st.length > limit + 1) st.shift(); i = st.length - 1; return r; },
        cofnij: function () { if (i <= 0) return null; i--; return st[i].r; },
        ponow: function () { if (i >= st.length - 1) return null; i++; return st[i].r; },
        biezacy: function () { return i >= 0 ? st[i].r : null; },
        podpis: function (kierunek) { var k = kierunek === 'ponow' ? i + 1 : i; return st[k] ? st[k].podpis : ''; }, // podpis kroku do cofnięcia / ponowienia
        wyczysc: function (r) { st = []; i = -1; if (r) h.zrob(r, ''); }
      };
      Object.defineProperty(h, 'moznaCofnac', {get: function () { return i > 0; }});
      Object.defineProperty(h, 'moznaPonowic', {get: function () { return i < st.length - 1; }});
      return h;
    }

    /* scena dla RysunekCzesci.uloz / svg / rysujNaPlotnie */
    var pamiecPodw = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    function scenaStrony(r, strona) {
      var os = osDla(r), el = [], pod = [], bb = [1e9, 1e9, -1e9, -1e9], pusta = true;
      (r.strony[strona] ? r.strony[strona].sciezki : []).forEach(function (sc) {
        var S = STY[sc.styl]; if (!S) return;
        ksztalty(sc, os).forEach(function (k) {
          if (k.wezly.length < 2) return;
          var d = wezlyD(k.wezly, k.zamknieta);
          if (S.g !== 'os') splaszczWezly(k.wezly, k.zamknieta, 8).forEach(function (p) { pusta = false; bb = [Math.min(bb[0], p[0]), Math.min(bb[1], p[1]), Math.max(bb[2], p[0]), Math.max(bb[3], p[1])]; });
          if (S.wypelnia && !k.zamknieta && !S.otwarta) return; // samo wypełnienie bez zamknięcia: nic do narysowania
          var styl = k.zamknieta || !S.otwarta ? S.s : S.otwarta;
          if (k.zamknieta && S.obrys) pod.push({g: S.g, s: S.obrys, d: d});
          if (S.podwojna) { // przesunięcie liczy się raz na ścieżkę (obiekty są niezmienne)
            var kl = k.obraz + ':' + S.podwojna + ':' + JSON.stringify(os), pp = pamiecPodw && pamiecPodw.get(sc);
            if (!pp || pp.os !== JSON.stringify(os)) { pp = {os: JSON.stringify(os)}; if (pamiecPodw) pamiecPodw.set(sc, pp); }
            if (!pp[kl]) pp[kl] = [S.podwojna, -S.podwojna].map(function (o) { return wezlyD(przesuniecie({wezly: k.wezly, zamknieta: k.zamknieta}, o), k.zamknieta); });
            pp[kl].forEach(function (dd) { el.push({g: S.g, s: styl, d: dd}); });
          } else {
            var e = {g: S.g, s: styl, d: d};
            if (S.wypelnia && k.zamknieta && sc.tk) e.tk = true;
            el.push(e);
          }
          if (S.kreski) el.push({g: S.g, s: S.kreski.s, d: marszczenie({wezly: k.wezly, zamknieta: k.zamknieta}, S.kreski)});
        });
      });
      if (pusta) bb = O.bbPusty.slice();
      var ob = (r.objasnienia && r.objasnienia[strona] || []).map(function (b) { return {t: b.t, kotwy: b.kotwy.map(function (p) { return p.slice(); }), waga: b.waga}; });
      var pom = (r.pomiary || []).filter(function (p) { return p.strona === strona; });
      return {strona: strona, el: pod.concat(el), bb: bb, ob: ob, pom: pom};
    }
    function scena(r, u) {
      u = u || {};
      var strony = u.widok === 'przod' ? ['przod'] : u.widok === 'tyl' ? ['tyl'] : ['przod', 'tyl'];
      return {widoki: strony.map(function (s) { return scenaStrony(r, s); }), warstwy: u.warstwy || null};
    }
    // miniatura SVG (≤ 30 KB): kreski stałej grubości na ekranie, bez wzoru tkaniny
    function mini(r, strona) {
      var v = scenaStrony(r, strona || 'przod'), bb = v.bb, m = Math.max(bb[2] - bb[0], bb[3] - bb[1]) * 0.04 + 4;
      var vb = [bb[0] - m, bb[1] - m, bb[2] - bb[0] + 2 * m, bb[3] - bb[1] + 2 * m];
      var pomijaj = [[], ['detalCienki', 'falda'], ['detalCienki', 'falda', 'steb', 'detalSteb', 'os'], ['detalCienki', 'falda', 'steb', 'detalSteb', 'os', 'szew', 'detalLinia', 'pelny']];
      function zaokr(d) { return d.replace(/-?\d+(?:\.\d+)?/g, function (x) { return String(Math.round(+x)); }); }
      for (var s = 0; s < pomijaj.length; s++) {
        var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.map(function (x) { return Math.round(x); }).join(' ') + '">';
        v.el.forEach(function (e) {
          if (pomijaj[s].indexOf(e.s) >= 0) return;
          var st = MINI[e.s] || [0.8], wyp = e.s === 'kontur' || e.s === 'detal' ? '#fff' : e.s === 'pelny' ? '#000' : 'none';
          out += '<path d="' + zaokr(e.d) + '" fill="' + wyp + '"' + (st[0] ? ' stroke="#000" stroke-width="' + st[0] + '" vector-effect="non-scaling-stroke" stroke-linejoin="round"' : '') + (st[1] ? ' stroke-dasharray="' + st[1] + '"' : '') + '/>';
        });
        out += '</svg>';
        if (out.length <= 30000) return out;
      }
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.map(function (x) { return Math.round(x); }).join(' ') + '"/>';
    }

    var api = {
      nowy: nowy, popraw: popraw, zD: zD, doD: doD, rozwin: rozwin,
      najblizszy: najblizszy, trafWezel: trafWezel, dopasuj: dopasuj, wyprostuj: wyprostuj,
      przesunWezel: przesunWezel, ustawRog: ustawRog, podziel: podziel, usunWezel: usunWezel,
      usunSciezke: usunSciezke, dodajSciezke: dodajSciezke, zmienStyl: zmienStyl,
      przyciagnij: przyciagnij, przesuniecie: przesuniecie, marszczenie: marszczenie,
      historia: historia, scena: scena, mini: mini,
      // rozszerzenia (poza kontraktem planu, opcjonalne)
      utworz: utworz, podsciezki: podsciezki, zmien: zmien, noweId: noweId, ksztalty: function (sc, r) { return ksztalty(sc, osDla(r)); },
      splaszcz: splaszczWezly, segmenty: segmenty, poprawOs: poprawOs, wezlyD: wezlyD, strona: strZ,
      STYLE: STY, OPCJE: O, OS: OS_DOM.typ === 'pion' ? OS_DOM.x : null
    };
    return api;
  }

  root.FlatSciezki = utworz({});
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : this);
