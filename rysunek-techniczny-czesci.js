/* Kreator rysunku technicznego: parametryczne części rysunku (flat) w SVG.
   Układ współrzędnych jak w generatorze sylwetki i w paczce flatów: kartka A4 2480 × 3508 px (300 dpi),
   oś sylwetki x = 1240, głowa 334,2 px. Każda część jest budowana dla prawej połowy i odbijana.
   Łączenia: rękaw kończy się dokładnie na krzywej pachy korpusu, kołnierz na linii dekoltu,
   pasek spódnicy na górnej krawędzi korpusu. Linie wewnętrzne (szwy, stębnówka, fałdy) są przycinane
   do swojej części i do części leżących wyżej, więc nie wchodzą pod kołnierz ani poza obrys.
   API: RysunekCzesci.scena(opcje, ustawienia) → {widoki, ...}; .uloz(widoki, ustawienia) → scena (sam układ na kartce,
        także dla własnego rysunku z FlatSciezki.scena); .svg(scena), .rysujNaPlotnie(ctx, scena),
        .materialy(opcje), .pomiary(opcje), .opis(opcje), .domyslne(baza), .OPCJE. */
(function (root) {
  'use strict';

  var OS = 1240, STRONA_W = 2480, STRONA_H = 3508;
  var CM_NA_PX = 0.088;           // skala długości w okolicy tułowia (ramię–talia ≈ 41 cm)
  var SPAD = 0.276;               // spadek ramienia (px w dół na px w bok)
  var TALIA = 1180, KROK = 1617, PAS_G = 1176, PAS_D = 1216;

  /* ---------- wektory ---------- */
  function P(dx, y) { return [OS + dx, y]; }
  function dod(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function od(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function mn(a, k) { return [a[0] * k, a[1] * k]; }
  function dl(a) { return Math.hypot(a[0], a[1]); }
  function jedn(a) { var l = dl(a) || 1; return [a[0] / l, a[1] / l]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function lus(p) { return [2 * OS - p[0], p[1]]; }
  function dx(p) { return p[0] - OS; }

  /* ---------- ścieżki ---------- */
  // segmenty: ['M',p] ['L',p] ['C',a,b,p] ['Q',a,p] ['Z']
  function Sc(p) { this.s = []; if (p) this.s.push(['M', p]); }
  Sc.prototype.M = function (p) { this.s.push(['M', p]); return this; };
  Sc.prototype.L = function (p) { this.s.push(['L', p]); return this; };
  Sc.prototype.C = function (a, b, p) { this.s.push(['C', a, b, p]); return this; };
  Sc.prototype.Q = function (a, p) { this.s.push(['Q', a, p]); return this; };
  Sc.prototype.Z = function () { this.s.push(['Z']); return this; };
  Sc.prototype.kon = function () { for (var i = this.s.length - 1; i >= 0; i--) if (this.s[i][0] !== 'Z') return this.s[i][this.s[i].length - 1]; return null; };
  Sc.prototype.pocz = function () { return this.s[0][1]; };
  // dokleja segmenty innej ścieżki (bez jej M), zakładając ciągłość
  Sc.prototype.dolacz = function (inna) { for (var i = 1; i < inna.s.length; i++) this.s.push(inna.s[i]); return this; };
  // gładka krzywa przez punkty (od bieżącego), styczne skalowane długością cięciwy, bez przestrzeleń
  Sc.prototype.przez = function (pkt, t0, t1) {
    var w = [this.kon()].concat(pkt), n = w.length;
    if (n < 2) return this;
    var st = [];
    for (var i = 0; i < n; i++) {
      var t;
      if (i === 0) t = t0 ? jedn(t0) : jedn(od(w[1], w[0]));
      else if (i === n - 1) t = t1 ? jedn(t1) : jedn(od(w[n - 1], w[n - 2]));
      else t = jedn(od(w[i + 1], w[i - 1]));
      st.push(t);
    }
    for (var j = 0; j < n - 1; j++) {
      var d = dl(od(w[j + 1], w[j])) / 3;
      this.C(dod(w[j], mn(st[j], d)), od(w[j + 1], mn(st[j + 1], d)), w[j + 1]);
    }
    return this;
  };
  function lamana(pkt) { var s = new Sc(pkt[0]); for (var i = 1; i < pkt.length; i++) s.L(pkt[i]); return s; }
  function kopia(sc) { var r = new Sc(); r.s = sc.s.map(function (g) { return g.slice(); }); return r; }
  function mapuj(sc, f) {
    var r = new Sc();
    r.s = sc.s.map(function (g) { return g.length === 1 ? g.slice() : [g[0]].concat(g.slice(1).map(f)); });
    return r;
  }
  function lustro(sc) { return mapuj(sc, lus); }
  // odwrócenie jednej otwartej ścieżki
  function odwroc(sc) {
    var s = sc.s.filter(function (g) { return g[0] !== 'Z'; });
    var konce = s.map(function (g) { return g[g.length - 1]; });
    var r = new Sc(konce[konce.length - 1]);
    for (var i = s.length - 1; i >= 1; i--) {
      var g = s[i], start = konce[i - 1];
      if (g[0] === 'L' || g[0] === 'M') r.L(start);
      else if (g[0] === 'C') r.C(g[2], g[1], start);
      else if (g[0] === 'Q') r.Q(g[1], start);
    }
    return r;
  }
  // połowa od osi do osi → pełny, zamknięty, symetryczny obrys
  function sym(pol) {
    var r = kopia(pol), m = odwroc(lustro(pol));
    for (var i = 1; i < m.s.length; i++) r.s.push(m.s[i]);
    return r.Z();
  }
  function f1(v) { return (Math.round(v * 10) / 10).toString(); }
  function dTekst(sc) {
    return sc.s.map(function (g) {
      if (g[0] === 'Z') return 'Z';
      return g[0] + ' ' + g.slice(1).map(function (p) { return f1(p[0]) + ' ' + f1(p[1]); }).join(' ');
    }).join(' ');
  }
  function bez3(p0, a, b, p1, t) {
    var u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p1[1]];
  }
  // spłaszczenie do łamanych (po jednej na podścieżkę)
  function splaszcz(sc, krok) {
    krok = krok || 5;
    var out = [], cur = null, p = null, start = null;
    sc.s.forEach(function (g) {
      if (g[0] === 'M') { cur = [g[1]]; out.push(cur); p = g[1]; start = g[1]; }
      else if (g[0] === 'L') { cur.push(g[1]); p = g[1]; }
      else if (g[0] === 'C' || g[0] === 'Q') {
        var a, b, k = g[g.length - 1];
        if (g[0] === 'Q') { a = lerp(p, g[1], 2 / 3); b = lerp(k, g[1], 2 / 3); } else { a = g[1]; b = g[2]; }
        var len = dl(od(a, p)) + dl(od(b, a)) + dl(od(k, b));
        var n = Math.max(3, Math.ceil(len / krok));
        for (var i = 1; i <= n; i++) cur.push(bez3(p, a, b, k, i / n));
        p = k;
      } else if (g[0] === 'Z') { if (start && (p[0] !== start[0] || p[1] !== start[1])) cur.push(start); cur.zamk = true; }
    });
    return out;
  }
  function dlugoscLamanej(pk) { var s = 0; for (var i = 1; i < pk.length; i++) s += dl(od(pk[i], pk[i - 1])); return s; }
  // równe próbki wzdłuż łamanej
  function probki(pk, n) {
    var L = dlugoscLamanej(pk), out = [], i = 1, acc = 0;
    for (var k = 0; k < n; k++) {
      var cel = L * k / (n - 1);
      while (i < pk.length - 1 && acc + dl(od(pk[i], pk[i - 1])) < cel) { acc += dl(od(pk[i], pk[i - 1])); i++; }
      var seg = dl(od(pk[i], pk[i - 1])) || 1;
      out.push(lerp(pk[i - 1], pk[i], Math.min(1, Math.max(0, (cel - acc) / seg))));
    }
    return out;
  }
  // łamana odsunięta o d w stronę punktu ref (np. środka części)
  function odsun(pk, d, ref) {
    var n = pk.length, out = [];
    var znak = 1;
    if (ref) {
      var i0 = Math.floor(n / 2), t = jedn(od(pk[Math.min(n - 1, i0 + 1)], pk[Math.max(0, i0 - 1)])), nn = [-t[1], t[0]];
      var v = od(ref, pk[i0]); znak = (nn[0] * v[0] + nn[1] * v[1]) >= 0 ? 1 : -1;
    }
    for (var i = 0; i < n; i++) {
      var a = pk[Math.max(0, i - 1)], b = pk[Math.min(n - 1, i + 1)], tt = jedn(od(b, a));
      out.push(dod(pk[i], mn([-tt[1], tt[0]], d * znak)));
    }
    return out;
  }
  function przedluz(pk, e0, e1) {
    if (pk.length < 2) return pk;
    var n = pk.length, a = jedn(od(pk[0], pk[1])), b = jedn(od(pk[n - 1], pk[n - 2]));
    var r = pk.slice(); r[0] = dod(pk[0], mn(a, e0)); r[n - 1] = dod(pk[n - 1], mn(b, e1 === undefined ? e0 : e1)); return r;
  }

  /* ---------- przycinanie linii do wielokątów ---------- */
  function wielokat(sc) {
    var pk = splaszcz(sc, 6)[0], bb = [1e9, 1e9, -1e9, -1e9];
    pk.forEach(function (p) { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); });
    return {pk: pk, bb: bb};
  }
  function wBB(bb, p) { return p[0] >= bb[0] && p[0] <= bb[2] && p[1] >= bb[1] && p[1] <= bb[3]; }
  function wSrodku(w, p) {
    if (!wBB(w.bb, p)) return false;
    var pk = w.pk, c = false;
    for (var i = 0, j = pk.length - 1; i < pk.length; j = i++) {
      var a = pk[i], b = pk[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function przeciecia(a, b, w, ts) {
    var pk = w.pk;
    var mnx = Math.min(a[0], b[0]), mxx = Math.max(a[0], b[0]), mny = Math.min(a[1], b[1]), mxy = Math.max(a[1], b[1]);
    if (mxx < w.bb[0] || mnx > w.bb[2] || mxy < w.bb[1] || mny > w.bb[3]) return;
    var r = od(b, a);
    for (var i = 0; i < pk.length - 1; i++) {
      var c = pk[i], d = pk[i + 1];
      if (Math.max(c[0], d[0]) < mnx || Math.min(c[0], d[0]) > mxx || Math.max(c[1], d[1]) < mny || Math.min(c[1], d[1]) > mxy) continue;
      var s = od(d, c), den = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(den) < 1e-12) continue;
      var q = od(c, a), t = (q[0] * s[1] - q[1] * s[0]) / den, u = (q[0] * r[1] - q[1] * r[0]) / den;
      if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
    }
  }
  // zostawia części łamanej wewnątrz `wew` (jeśli podany) i poza wszystkimi `zew`
  function przytnij(pk, wew, zew) {
    var out = [], cur = null, zmiana = false;
    for (var i = 0; i < pk.length - 1; i++) {
      var a = pk[i], b = pk[i + 1], ts = [0, 1];
      if (wew) przeciecia(a, b, wew, ts);
      zew.forEach(function (w) { przeciecia(a, b, w, ts); });
      ts.sort(function (x, y) { return x - y; });
      for (var j = 0; j < ts.length - 1; j++) {
        var t0 = ts[j], t1 = ts[j + 1];
        if (t1 - t0 < 1e-7) continue;
        var m = lerp(a, b, (t0 + t1) / 2);
        var zost = (!wew || wSrodku(wew, m)) && !zew.some(function (w) { return wSrodku(w, m); });
        var p0 = lerp(a, b, t0), p1 = lerp(a, b, t1);
        if (zost) {
          if (cur && Math.abs(cur[cur.length - 1][0] - p0[0]) < 1e-6 && Math.abs(cur[cur.length - 1][1] - p0[1]) < 1e-6) cur.push(p1);
          else { cur = [p0, p1]; out.push(cur); }
        } else { zmiana = true; cur = null; }
      }
    }
    return {linie: out.map(uprosc), zmiana: zmiana || out.length !== 1};
  }
  // usuwa punkty prawie współliniowe (krótsze pliki)
  function uprosc(pk) {
    if (pk.length < 3) return pk;
    var r = [pk[0]];
    for (var i = 1; i < pk.length - 1; i++) {
      var a = r[r.length - 1], b = pk[i], c = pk[i + 1];
      var cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(cr) > 0.3 * dl(od(c, a)) || dl(od(b, a)) > 26) r.push(b);
    }
    r.push(pk[pk.length - 1]);
    return r;
  }
  function przytnijDoPrawej(pk) { // zostawia x >= OS (linie z połowy, które spotykają się na osi)
    var out = [], cur = null;
    for (var i = 0; i < pk.length; i++) {
      var p = pk[i], q = pk[i - 1];
      if (q && (q[0] - OS) * (p[0] - OS) < 0) {
        var t = (OS - q[0]) / (p[0] - q[0]), x = lerp(q, p, t);
        if (cur) { cur.push(x); cur = null; } else { cur = [x]; out.push(cur); }
      }
      if (p[0] >= OS) { if (!cur) { cur = []; out.push(cur); } cur.push(p); } else cur = null;
    }
    return out.filter(function (l) { return l.length > 1; })[0] || [];
  }

  /* ---------- opcje ---------- */
  var OPCJE = {
    baza: [['top', 'Top'], ['koszula', 'Koszula'], ['sukienka', 'Sukienka'], ['spodnica', 'Spódnica'], ['spodnie', 'Spodnie'], ['zakiet', 'Żakiet']],
    kroj: [['dopasowany', 'Dopasowany'], ['prosty', 'Prosty'], ['luzny', 'Luźny']],
    dol: [['olowkowa', 'Ołówkowy'], ['trapezowa', 'Trapezowy'], ['rozkloszowana', 'Rozkloszowany']],
    nogawka: [['waskie', 'Wąska'], ['proste', 'Prosta'], ['szerokie', 'Szeroka']],
    dlugosc: {
      top: [['krotka', 'Krótka'], ['biodra', 'Do bioder'], ['tunika', 'Za biodra']],
      koszula: [['krotka', 'Krótka'], ['biodra', 'Do bioder'], ['tunika', 'Za biodra']],
      zakiet: [['krotki', 'Krótki'], ['biodra', 'Do bioder'], ['dlugi', 'Długi'], ['plaszcz', 'Do kolan']],
      sukienka: [['mini', 'Mini'], ['kolano', 'Do kolan'], ['midi', 'Midi'], ['maxi', 'Maxi']],
      spodnica: [['mini', 'Mini'], ['kolano', 'Do kolan'], ['midi', 'Midi'], ['maxi', 'Maxi']],
      spodnie: [['szorty', 'Szorty'], ['bermudy', 'Bermudy'], ['siedem', '7/8'], ['dlugie', 'Długie']]
    },
    dekolt: [['okragly', 'Okrągły dekolt'], ['lodka', 'Łódka'], ['serek', 'W serek'], ['karo', 'Karo'], ['golf', 'Golf'],
      ['stojka', 'Stójka'], ['koszulowy', 'Kołnierz koszulowy'], ['bebe', 'Kołnierz bebe'], ['klapy', 'Kołnierz z klapami']],
    rekawDl: [['brak', 'Bez'], ['krotki', 'Krótki'], ['trzyczwarte', '3/4'], ['dlugi', 'Długi']],
    rekawRodzaj: [['prosty', 'Prosty'], ['bufka', 'Bufka'], ['dzwon', 'Dzwon'], ['biskupi', 'Biskupi']],
    mankiet: [['brak', 'Bez mankietu'], ['podwiniecie', 'Podwinięcie'], ['koszulowy', 'Mankiet koszulowy'], ['sciagacz', 'Ściągacz'], ['falbanka', 'Falbanka']],
    kieszenie: [['piersiowa', 'Piersiowa'], ['nakladane', 'Nakładane'], ['patki', 'Z patką'], ['ciete', 'Cięte, boczne'], ['tylne', 'Tylne']],
    zapiecie: [['brak', 'Bez zapięcia'], ['guziki', 'Guziki'], ['zamek-kryty', 'Zamek kryty'], ['zamek-widoczny', 'Zamek widoczny'], ['napy', 'Napy']],
    miejsce: [['przod', 'Z przodu'], ['tyl', 'Z tyłu']],
    detale: [['zaszewki', 'Zaszewki'], ['ksiezniczki', 'Cięcia francuskie'], ['karczek', 'Karczek'], ['plisy', 'Fałdy i zakładki'], ['falbany', 'Falbana u dołu'], ['pasek', 'Pasek'], ['odciecie', 'Odcięcie w talii']]
  };
  var GORA = {top: 1, koszula: 1, sukienka: 1, zakiet: 1};
  function domyslne(baza) {
    var o = {baza: baza, kroj: 'prosty', dol: 'trapezowa', nogawka: 'proste', dlugosc: 'biodra', dekolt: 'okragly',
      rekawDl: 'krotki', rekawRodzaj: 'prosty', mankiet: 'brak', kieszenie: [], zapiecie: 'brak', miejsce: 'przod', guziki: 0, detale: [],
      guzik: '', okucia: []};
    if (baza === 'koszula') { o.dekolt = 'koszulowy'; o.rekawDl = 'dlugi'; o.mankiet = 'koszulowy'; o.zapiecie = 'guziki'; o.kieszenie = ['piersiowa']; o.detale = ['karczek']; }
    if (baza === 'sukienka') { o.kroj = 'dopasowany'; o.dlugosc = 'kolano'; o.zapiecie = 'zamek-kryty'; o.miejsce = 'tyl'; o.detale = ['zaszewki', 'odciecie']; }
    if (baza === 'spodnica') { o.dol = 'olowkowa'; o.dlugosc = 'kolano'; o.zapiecie = 'zamek-kryty'; o.miejsce = 'tyl'; o.detale = ['zaszewki']; }
    if (baza === 'spodnie') { o.dlugosc = 'dlugie'; o.zapiecie = 'zamek-kryty'; o.miejsce = 'przod'; o.kieszenie = ['ciete', 'tylne']; o.detale = ['pasek']; }
    if (baza === 'zakiet') { o.kroj = 'dopasowany'; o.dekolt = 'klapy'; o.rekawDl = 'dlugi'; o.zapiecie = 'guziki'; o.kieszenie = ['piersiowa', 'patki']; o.detale = ['ksiezniczki']; o.guziki = 2; }
    return o;
  }
  // porządkuje opcje (np. stare zapisy, wartości spoza listy)
  function popraw(o) {
    o = o || {};
    var d = domyslne(OPCJE.baza.some(function (b) { return b[0] === o.baza; }) ? o.baza : 'top');
    var w = {};
    Object.keys(d).forEach(function (k) { w[k] = o[k] === undefined ? d[k] : o[k]; });
    w.baza = d.baza; // nieznana baza (stary zapis, link) → ta, z której wzięto domyślne
    function jest(lista, v) { return lista.some(function (x) { return x[0] === v; }); }
    ['kroj', 'dol', 'nogawka', 'dekolt', 'rekawDl', 'rekawRodzaj', 'mankiet', 'zapiecie', 'miejsce'].forEach(function (k) { if (!jest(OPCJE[k], w[k])) w[k] = d[k]; });
    if (!jest(OPCJE.dlugosc[w.baza], w.dlugosc)) w.dlugosc = d.dlugosc;
    w.kieszenie = (Array.isArray(w.kieszenie) ? w.kieszenie : []).filter(function (v) { return jest(OPCJE.kieszenie, v); });
    w.detale = (Array.isArray(w.detale) ? w.detale : []).filter(function (v) { return jest(OPCJE.detale, v); });
    // części, których ta baza nie rysuje (np. kieszenie tylne w sukience ze starego linku), nie trafiają do opisu ani materiałów
    var dost = dostepne(w);
    w.kieszenie = w.kieszenie.filter(function (v) { return dost.kieszenie[v] !== false; });
    w.detale = w.detale.filter(function (v) { return dost.detale[v] !== false; });
    w.guziki = Math.max(0, Math.min(16, Math.round(+w.guziki || 0)));
    // okucia z modeli (okucia-dane.js): guzik zapięcia i dodatki; stare zapisy ich nie mają (domyślnie rysunkowy guzik, bez dodatków)
    var mg = typeof w.guzik === 'string' ? okucie(w.guzik) : null;
    w.guzik = mg && mg.rodzaj === 'guzik' ? w.guzik : (!root.Okucia && /^[a-z0-9-]{1,40}$/.test(w.guzik) ? w.guzik : '');
    dost = dostepne(w);
    w.okucia = (Array.isArray(w.okucia) ? w.okucia : []).filter(function (v, i, a) { return DODATKI.indexOf(v) >= 0 && a.indexOf(v) === i && dost.okucia[v]; });
    return w;
  }
  function ma(lista, v) { return lista.indexOf(v) >= 0; }
  // które opcje mają sens dla danej bazy (dla interfejsu i dla rysunku)
  function dostepne(o) {
    var g = !!GORA[o.baza];
    return {
      kroj: g, dol: o.baza === 'sukienka' || o.baza === 'spodnica', nogawka: o.baza === 'spodnie',
      dekolt: g, rekaw: g, mankiet: g && o.rekawDl !== 'brak',
      kieszenie: {piersiowa: g, nakladane: true, patki: true, ciete: true, tylne: !g},
      detale: {zaszewki: true, ksiezniczki: o.baza !== 'spodnie', karczek: true, plisy: true, falbany: true, pasek: true, odciecie: o.baza === 'sukienka'},
      // guzik z biblioteki: tylko gdy zapięcie ma guziki; dodatki tam, gdzie rysunek ma dla nich miejsce
      guzik: o.zapiecie === 'guziki',
      okucia: {nit: !g && ma(o.kieszenie || [], 'ciete'), oczko: !g, 'kolko-d': !g, sprzaczka: ma(o.detale || [], 'pasek'), suwak: o.zapiecie === 'zamek-widoczny'}
    };
  }

  /* ---------- wspólna geometria ---------- */
  var DL_Y = {
    top: {krotka: 1265, biodra: 1530, tunika: 1780},
    koszula: {krotka: 1290, biodra: 1590, tunika: 1800},
    zakiet: {krotki: 1390, biodra: 1580, dlugi: 1820, plaszcz: 2350},
    sukienka: {mini: 1820, kolano: 2220, midi: 2620, maxi: 3090},
    spodnica: {mini: 1820, kolano: 2220, midi: 2620, maxi: 3090},
    spodnie: {szorty: 1760, bermudy: 2140, siedem: 2860, dlugie: 3120}
  };
  // szerokości połowy korpusu (dx) na wysokościach y
  var KROJ = {
    dopasowany: [[1000, 248], [1180, 214], [1440, 276], [1800, 292], [2400, 312]],
    prosty: [[1000, 256], [1180, 248], [1440, 268], [1800, 284], [2400, 304]],
    luzny: [[1100, 320], [1440, 322], [1800, 330], [2400, 346]]
  };
  var KROJ_ZAKIET = {
    dopasowany: [[1000, 252], [1180, 226], [1440, 284], [1800, 300], [2400, 330]],
    prosty: [[1000, 260], [1180, 254], [1440, 280], [1800, 294], [2400, 320]],
    luzny: [[1100, 326], [1440, 330], [1800, 340], [2400, 362]]
  };
  function spodSukni(dol, w0) { // kształt dołu od talii; przy luźnej górze dół nie może się zwężać
    var r;
    if (dol === 'olowkowa') r = [[1300, Math.max(w0, 250)], [1440, 282], [1800, 276], [2220, 264], [2620, 254], [3100, 250]];
    else if (dol === 'trapezowa') r = [[1300, Math.max(w0 + 30, 258)], [1440, 292], [1800, 292 + 360 * 0.2], [2220, 292 + 780 * 0.2], [2620, 292 + 1180 * 0.2], [3100, 292 + 1660 * 0.2]];
    else r = [[1300, Math.max(w0 + 60, 290)], [1440, 340], [1800, 340 + 360 * 0.34], [2220, 340 + 780 * 0.34], [2620, 340 + 1180 * 0.34], [3100, 340 + 1660 * 0.34]];
    var spad = dol === 'olowkowa' ? 0 : dol === 'trapezowa' ? 0.2 : 0.34;
    return r.map(function (k) { return [k[0], Math.max(k[1], w0 + spad * (k[0] - TALIA))]; });
  }
  var BIODRA = 1440; // linia bioder spódnicy i spodni (ok. 20 cm pod paskiem)
  // łuk od paska do linii bioder (jak łuk bioder na formie): dochodzi do bioder styczny do dalszej linii boku
  function lukBioder(top, hip, tHip) { return lukBioderDo(new Sc(top), hip, tHip); }
  function lukBioderDo(sc, hip, tHip) {
    var top = sc.kon(), dy = hip[1] - top[1], dxx = hip[0] - top[0];
    return sc.C(dod(top, [dxx * 0.5, dy * 0.26]), od(hip, mn(tHip, dy * 0.4)), hip);
  }
  // bok spódnicy od bieżącego punktu sc (dół paska spódnicy albo talia sukienki) do dołu: łuk bioder, dalej prosto
  // (ołówkowa lekko się zwęża, trapezowa i rozkloszowana rozchodzą się równo). dy przenosi węzły z układu kartki
  // do układu części: góra sukienki leży potem o GORA_DY wyżej, więc jej biodra i bok wypadają na kartce tam, gdzie w samej spódnicy.
  function bokSpodnicy(sc, dol, w0, hemBok, dy) {
    var top = sc.kon(), bio = BIODRA + dy;
    var w = spodSukni(dol, w0).filter(function (k) { return k[0] > 1320; }).map(function (k) { return [k[0] + dy, k[1]]; });
    var kon = P(wartosc(w, hemBok), hemBok);
    if (hemBok > bio + 60) {
      var spadS = dol === 'olowkowa' ? -0.025 : dol === 'trapezowa' ? 0.2 : 0.34;
      var pk = w.filter(function (k) { return k[0] > bio + 60 && k[0] < hemBok - 40; }).map(function (k) { return P(k[1], k[0]); });
      // spódnica rozszerzana: od góry jednym łagodnym łukiem w linię klosza, bez „kopuły” na biodrach
      if (spadS > 0) return sc.przez(pk.concat([kon]), jedn([spadS + 0.3, 1]), od(kon, pk.length ? pk[pk.length - 1] : top));
      lukBioderDo(sc, P(wartosc(w, bio), bio), jedn([spadS, 1]));
      return sc.przez(pk.concat([kon]), jedn([spadS, 1]), od(kon, pk.length ? pk[pk.length - 1] : sc.kon()));
    }
    var pk3 = w.filter(function (k) { return k[0] < hemBok - 40; }).map(function (k) { return P(k[1], k[0]); });
    return sc.przez(pk3.concat([kon]), [0.5, 1], od(kon, pk3.length ? pk3[pk3.length - 1] : top));
  }
  // prawy bark sylwetki (od szyi do ramienia) w układzie góry ubrania, czyli 12 px niżej niż na kartce (góra leży potem o GORA_DY wyżej)
  var BARK = null;
  function barkCroquis() {
    if (!BARK) BARK = splaszcz(new Sc([1335, 662.2]).C([1362.8, 673.9], [1394.1, 674.9], [1423.6, 681.2]).C([1446.9, 686.1], [1471.4, 686.7], [1493.3, 695.9])
      .C([1508.3, 702.1], [1525.1, 711.3], [1531.3, 726.3]), 2)[0].map(function (p) { return [p[0], p[1] - GORA_DY]; });
    return BARK;
  }
  function wartosc(wezly, y) { // liniowo między węzłami, poza nimi przedłużenie
    if (y <= wezly[0][0]) return wezly[0][1];
    for (var i = 1; i < wezly.length; i++) if (y <= wezly[i][0]) {
      var a = wezly[i - 1], b = wezly[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
    var p = wezly[wezly.length - 2], q = wezly[wezly.length - 1];
    return q[1] + (q[1] - p[1]) / (q[0] - p[0]) * (y - q[0]);
  }
  function xNaY(pk, y) { // dx łamanej (biegnącej w dół) na wysokości y
    for (var i = 1; i < pk.length; i++) {
      var a = pk[i - 1], b = pk[i];
      if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return dx(lerp(a, b, (y - a[1]) / (b[1] - a[1])));
    }
    return y < pk[0][1] ? dx(pk[0]) : dx(pk[pk.length - 1]);
  }

  function dekolt(o) {
    var t = o.dekolt, R = {wewn: false, pas: 0};
    if (t === 'lodka') {
      // łódka: przód ok. 2 cm niżej niż tył, więc z przodu widać za nim pasek tyłu dekoltu
      R.hps = [125, 677]; R.cf = 702; R.cb = 680;
      R.przod = new Sc(P(0, 702)).C(P(58, 702), P(108, 694), P(125, 677));
      R.tyl = new Sc(P(0, 680)).C(P(56, 680), P(108, 680), P(125, 677)); R.pas = 1; R.wewn = true;
    } else if (t === 'serek') {
      R.hps = [70, 662]; R.cf = 880; R.cb = 684;
      R.przod = new Sc(P(0, 880)).C(P(18, 835), P(58, 722), P(70, 662));
      R.tyl = new Sc(P(0, 684)).C(P(33, 684), P(64, 677), P(70, 662)); R.wewn = true; R.pas = 1;
    } else if (t === 'karo') {
      R.hps = [95, 668.6]; R.cf = 822; R.cb = 690;
      R.przod = new Sc(P(0, 822)).L(P(81, 822)).Q(P(95, 822), P(95, 808)).L(P(95, 668.6));
      R.tyl = new Sc(P(0, 690)).C(P(50, 690), P(88, 683), P(95, 668.6)); R.wewn = true; R.pas = 1;
    } else if (t === 'golf') {
      R.hps = [62, 661]; R.cf = 706; R.cb = 683;
      R.przod = new Sc(P(0, 706)).C(P(33, 706), P(59, 692), P(62, 661));
      R.tyl = new Sc(P(0, 683)).C(P(30, 683), P(57, 676), P(62, 661));
    } else if (t === 'stojka') {
      R.hps = [64, 661]; R.cf = 712; R.cb = 683;
      R.przod = new Sc(P(0, 712)).C(P(35, 712), P(61, 696), P(64, 661));
      R.tyl = new Sc(P(0, 683)).C(P(31, 683), P(59, 676), P(64, 661));
    } else if (t === 'koszulowy') {
      R.hps = [68, 657]; R.cf = 712; R.cb = 680;
      R.przod = new Sc(P(0, 712)).C(P(36, 710), P(62, 690), P(68, 657));
      R.tyl = new Sc(P(0, 680)).C(P(32, 680), P(63, 672), P(68, 657));
    } else if (t === 'klapy') {
      R.hps = [66.8, 664.5]; R.cf = 684.5; R.cb = 676;
      R.przod = new Sc(P(0, 684.5)).Q(P(40.1, 684.5), P(66.8, 664.5));
      R.tyl = new Sc(P(0, 676)).Q(P(40, 676), P(66.8, 664.5));
    } else { // okrągły i bebe
      R.hps = [67, 661]; R.cf = 716; R.cb = 683;
      R.przod = new Sc(P(0, 716)).C(P(36, 716), P(64, 700), P(67, 661));
      R.tyl = new Sc(P(0, 683)).C(P(32, 683), P(62, 676), P(67, 661));
      R.wewn = true; R.pas = t === 'okragly' ? 1 : 0;
    }
    return R;
  }

  function geometria(o) {
    var g = {o: o, gora: !!GORA[o.baza], zak: o.baza === 'zakiet'};
    var ruf = ma(o.detale, 'falbany');
    g.hemY = DL_Y[o.baza][o.dlugosc];
    g.hR = ruf ? ({top: 80, koszula: 80, zakiet: 100, sukienka: 150, spodnica: 150, spodnie: 110})[o.baza] : 0;
    if (g.gora) {
      var bezR = o.rekawDl === 'brak', luz = o.kroj === 'luzny';
      g.dek = dekolt(o);
      var hps = P(g.dek.hps[0], g.dek.hps[1]);
      // punkt ramienia: bark opada ok. 18° (żakiet z poduszką ok. 17°), a szew ramienia kończy się na stawie barkowym,
      // nie na krawędzi mięśnia; mięsień przykrywa główka rękawa (patrz rekaw). Pacha zostaje tam, gdzie była.
      var sdx0 = g.zak ? 294 : 284, sdx = sdx0 - (g.zak ? 6 : 8), spad = g.zak ? 0.30 : 0.32;
      if (bezR) sdx = sdx0 - 46; else if (luz) { sdx = g.zak ? 342 : 336; spad = 0.30; }
      // ramię nie może leżeć pod barkiem sylwetki: bark croquis jest wypukły, więc tuż przy punkcie ramienia
      // wychodził 6–10 px nad prostą linię ramienia. Spadek jest najwyżej taki, żeby linia szła po barku (2 px zapasu pod grubym obrysem).
      barkCroquis().forEach(function (p) {
        var d = dx(p);
        if (d > g.dek.hps[0] + 20 && d <= sdx + 2) spad = Math.min(spad, (p[1] + 2 - g.dek.hps[1]) / (d - g.dek.hps[0]));
      });
      var S = P(sdx, g.dek.hps[1] + (sdx - g.dek.hps[0]) * spad), U, c1, c2;
      if (bezR) { U = P(sdx0 - 36, 912); c1 = dod(S, [-12, 74]); c2 = dod(U, [-28, -44]); } // wąskie ramię i wyraźnie wycięta pacha
      else if (luz) { U = P(sdx - 14, 1000); c1 = dod(S, [-5, 90]); c2 = dod(U, [1, -80]); }
      else {
        // pacha wklęsła ku środkowi (przód pachy), a nie prosta kreska od ramienia do boku
        U = P(sdx0 - 27, 895);
        c1 = dod(S, [-14, 60]); c2 = dod(U, [-11, -46]);
      }
      g.spad = spad;
      g.hps = hps; g.S = S; g.U = U; g.c1 = c1; g.c2 = c2;
      g.sd = jedn(od(S, hps));
      // bok korpusu
      var wezly = (g.zak ? KROJ_ZAKIET : KROJ)[o.kroj].slice();
      if (o.baza === 'sukienka') {
        var wT = wartosc(wezly, TALIA);
        wezly = wezly.filter(function (k) { return k[0] <= TALIA; }).concat(spodSukni(o.dol, wT));
      }
      // pod pachą bok nie wychodzi poza punkt pachy (bez rękawa ramię jest węższe)
      wezly = wezly.map(function (k) { return k[0] < U[1] + 140 ? [k[0], Math.min(k[1], dx(U) + 3)] : k; });
      g.wezly = wezly;
      var hem = g.hemY - g.hR;
      g.hemDol = hem;
      g.falisty = o.baza === 'sukienka' && o.dol === 'rozkloszowana' && hem > 1700;
      g.hemBok = o.baza === 'koszula' ? hem - 70 : g.falisty ? hem - 30 : (o.baza === 'sukienka' && o.dol === 'trapezowa') ? hem - 10 : hem;
      if (o.baza === 'sukienka') {
        // góra do talii po węzłach kroju, dół od talii tak samo jak sama spódnica (ten sam łuk bioder i prosty bok)
        var pkG = wezly.filter(function (k) { return k[0] > U[1] + 50 && k[0] < TALIA - 40; }).map(function (k) { return P(k[1], k[0]); });
        g.bok = bokSpodnicy(new Sc(U).przez(pkG.concat([P(wT, TALIA)]), [0.02, 1], [0, 1]), o.dol, wT, g.hemBok, -GORA_DY);
      } else {
        var pkt = wezly.filter(function (k) { return k[0] > U[1] + 50 && k[0] < g.hemBok - 40; }).map(function (k) { return P(k[1], k[0]); });
        var koniec = P(wartosc(wezly, g.hemBok), g.hemBok);
        g.bok = new Sc(U).przez(pkt.concat([koniec]), [0.02, 1], od(koniec, pkt.length ? pkt[pkt.length - 1] : U));
      }
      g.bokPk = splaszcz(g.bok, 4)[0];
    } else {
      g.hemDol = g.hemY - (o.baza === 'spodnie' ? 0 : g.hR);
      var top = P(204, PAS_D);
      if (o.baza === 'spodnica') {
        g.falisty = o.dol === 'rozkloszowana' && g.hemDol > 1700;
        g.hemBok = g.falisty ? g.hemDol - 30 : o.dol === 'trapezowa' ? g.hemDol - 10 : g.hemDol;
        g.bok = bokSpodnicy(new Sc(top), o.dol, 204, g.hemBok, 0);
        g.bokPk = splaszcz(g.bok, 4)[0];
      } else {
        var L = ({
          waskie: {z: [[1900, 252], [2220, 228], [2700, 204], [3130, 186]], w: [[1700, 30], [2220, 46], [3130, 74]]},
          proste: {z: [[1900, 262], [2220, 250], [2700, 236], [3130, 224]], w: [[1700, 28], [2220, 40], [3130, 50]]},
          szerokie: {z: [[1900, 292], [2220, 306], [2700, 326], [3130, 346]], w: [[1700, 14], [2220, 12], [3130, 8]]}
        })[o.nogawka];
        var zew = [[1440, 278], [1617, 274]].concat(L.z), wew = [[1617, 0]].concat(L.w);
        var h = g.hemDol;
        g.nogaZ = P(wartosc(zew, h), h); g.nogaW = P(Math.max(6, wartosc(wew, h)), h);
        // biodra łukiem do linii bioder, dalej nogawka bez wybrzuszenia pod biodrem (nie bryczesy)
        var pz = zew.filter(function (k) { return k[0] > BIODRA + 60 && k[0] < h - 40; }).map(function (k) { return P(k[1], k[0]); });
        var tH = jedn([o.nogawka === 'szerokie' ? 0.03 : -0.02, 1]);
        g.bok = lukBioder(top, P(278, BIODRA), tH).przez(pz.concat([g.nogaZ]), tH, [0, 1]);
        var pw = wew.filter(function (k) { return k[0] > KROK + 30 && k[0] < h - 40; }).map(function (k) { return P(k[1], k[0]); }).reverse();
        g.wnetrze = new Sc(g.nogaW).przez(pw.concat([P(0, KROK)]), [0, -1], [-0.55, -1]);
        g.bokPk = splaszcz(g.bok, 4)[0];
        g.hemBok = h;
      }
    }
    g.w = function (y) { return xNaY(g.bokPk, y); };
    return g;
  }

  /* ---------- dół (rąbek) ---------- */
  function rabek(g, strona) { // od punktu bocznego do osi
    var o = g.o, kon = g.bok.kon(), w = dx(kon), y = g.hemDol, sc = new Sc(kon);
    if (g.zak && strona === 'przod' && !g.hR) {
      sc.L(P(53.5, y)).Q(P(6.7, y - 7), P(0, y - 73));
    } else if (o.baza === 'koszula') {
      sc.C(P(w - 3, g.hemBok + 42), P(w * 0.55, y), P(0, y));
    } else if (g.falisty) {
      var n = 48, fale = Math.max(3, Math.round(w / 75));
      for (var i = 1; i <= n; i++) {
        var x = w * (1 - i / n), baza = y - 30 * Math.pow(x / w, 2);
        var f = Math.sin(Math.PI * fale * (1 - x / w)); sc.L(P(x, baza + 10 * f * f));
      }
    } else if (g.hemBok !== y) {
      sc.Q(P(w * 0.5, y + 1), P(0, y));
    } else sc.L(P(0, y));
    return sc;
  }

  /* ---------- rękaw ---------- */
  // ręka sylwetki (prawa, układ góry ubrania: kartka + 12 px), wewnętrzna i zewnętrzna linia od pachy do nadgarstka
  var REKA = null;
  function rekaCroquis() {
    if (REKA) return REKA;
    var f = function (p) { return [p[0], p[1] - GORA_DY]; };
    REKA = {
      wew: splaszcz(new Sc([1480.6, 881.5]).C([1490, 918], [1494.6, 955.6], [1499.6, 993]).C([1507.2, 1049.1], [1512.1, 1105.5], [1518.6, 1161.8])
        .C([1525.8, 1223.7], [1533.2, 1285.6], [1540.8, 1347.4]).C([1549.1, 1415], [1560.7, 1482.2], [1566.1, 1550]), 4)[0].map(f),
      zew: splaszcz(new Sc([1553.5, 841]).C([1560, 891.4], [1561.6, 942.3], [1566.1, 993]).C([1571.1, 1049.2], [1575.3, 1105.6], [1582, 1161.8])
        .C([1588, 1212.6], [1599.5, 1262.7], [1604.1, 1313.7]).C([1611.1, 1390], [1610.8, 1466.8], [1616.8, 1543.2]), 4)[0].map(f)
    };
    return REKA;
  }
  // wewnętrzna krawędź rękawu od dołu (Ei) do pachy (U): prosta albo (luk = kąt w stopniach) łuk, który przy pasze schodzi
  // pionowo albo lekko do środka, pod korpus (korpus leży wyżej, więc ta część jest zakryta), a widoczny klin zaczyna się niżej
  function krawedzPachy(Ei, U, luk) {
    if (luk === null || luk === undefined) return new Sc(Ei).L(U);
    var a = luk * Math.PI / 180, L = dl(od(U, Ei));
    return new Sc(Ei).C(lerp(Ei, U, 0.4), dod(U, mn([-Math.sin(a), Math.cos(a)], L * 0.35)), U);
  }
  // jak ułożyć rękaw, żeby wewnętrzna linia ręki nie wychodziła poza wewnętrzną krawędź rękawu (widać ją wtedy w klinie
  // między bokiem korpusu a rękawem): najpierw oś rękawu idzie do środka (t), dopóki zewnętrzna linia ręki przy dole
  // zostaje w rękawie, potem krawędź przy pasze wygina się łukiem (luk). Pacha, główka i szerokość dołu zostają.
  function rekawDoReki(g, U, E, n, hw) {
    var R = rekaCroquis();
    function wew(t, luk) {
      var Ei = od(E, mn(n, t + hw)), kr = splaszcz(krawedzPachy(Ei, U, luk), 3)[0], zle = 0;
      R.wew.forEach(function (q) {
        if (q[1] <= U[1] + 6 || q[1] >= Ei[1]) return;
        var x = OS + xNaY(kr.slice().reverse(), q[1]), bok = OS + g.w(q[1]);
        if (q[0] < x - 1 && q[0] > bok + 3) zle = Math.max(zle, x - 1 - q[0]);
      });
      return zle;
    }
    function zew(t) { // zewnętrzna linia ręki przy dole rękawu zostaje w rękawie
      var Eo = dod(E, mn(n, hw - t)), ok = true;
      R.zew.forEach(function (q) { if (q[1] > Eo[1] - 80 && q[1] < Eo[1] && q[0] > Eo[0] + 3) ok = false; });
      return ok;
    }
    var t = 0;
    if (!wew(0, null)) return {t: 0, luk: null};
    while (t < 30 && wew(t, null) && zew(t + 2)) t += 2;
    if (!wew(t, null)) return {t: t, luk: null};
    for (var luk = 0; luk <= 15; luk += 3) if (!wew(t, luk)) return {t: t, luk: luk};
    return {t: t, luk: 15};
  }
  function rekaw(g) {
    var o = g.o;
    if (o.rekawDl === 'brak') return null;
    var luz = o.kroj === 'luzny';
    // rękaw wisi wzdłuż ręki sylwetki (krótki odchyla się trochę bardziej), więc na croquis ręka zostaje w środku rękawa
    var kat = ({krotki: 6, trzyczwarte: 5, dlugi: 4.5})[o.rekawDl] + (luz ? 3 : 0) + (o.rekawRodzaj === 'dzwon' ? 1.5 : o.rekawRodzaj === 'biskupi' ? 2.5 : 0);
    var al = kat * Math.PI / 180, d = [Math.sin(al), Math.cos(al)], n = [Math.cos(al), -Math.sin(al)];
    var S = g.S, U = g.U, bic = luz ? 116 : 98;
    var C0 = dod(U, mn(n, bic / 2));
    var Lp = ({krotki: 175, trzyczwarte: 440, dlugi: 690})[o.rekawDl] - (luz ? (o.rekawDl === 'krotki' ? 40 : 95) : 0);
    if (g.zak) Lp += 10;
    var rodz = o.rekawRodzaj, mk = o.mankiet;
    var hC = ({brak: 0, podwiniecie: 44, koszulowy: 62, sciagacz: 58, falbanka: 76})[mk];
    if (o.rekawDl === 'krotki' && (mk === 'koszulowy' || mk === 'sciagacz')) hC = 38;
    var Lb = Lp - (mk === 'falbanka' ? 36 : hC);
    var E = dod(C0, mn(d, Lb));
    // dół rękawa węższy niż biceps (prosty krótki nie rozszerza się jak dzwon), nadgarstek ok. 70% bicepsa
    var hw = ({prosty: {krotki: 46, trzyczwarte: 40, dlugi: 35}, bufka: {krotki: 44, trzyczwarte: 40, dlugi: 35},
      dzwon: {krotki: 92, trzyczwarte: 108, dlugi: 122}, biskupi: {krotki: 46, trzyczwarte: 40, dlugi: 36}})[rodz][o.rekawDl] + (luz ? 8 : 0);
    if (hC && rodz === 'dzwon') hw = Math.min(hw, 70);
    // ręka sylwetki zostaje w rękawie: przy wąskim korpusie (dopasowany, żakiet) jej wewnętrzna linia wychodziła 6–10 px
    // poza wewnętrzną krawędź rękawa tuż pod pachą; rekawDoReki mówi, o ile przesunąć oś rękawu i poszerzyć dół do środka.
    var dR = null;
    if (!luz && rodz !== 'biskupi') {
      dR = rekawDoReki(g, U, E, n, hw);
      C0 = od(C0, mn(n, dR.t)); E = od(E, mn(n, dR.t));
    }
    var Eo = dod(E, mn(n, hw)), Ei = od(E, mn(n, hw));
    var Bo = dod(U, mn(n, bic + (rodz === 'bufka' ? 20 : rodz === 'biskupi' ? 6 : 0)));
    // główka rękawa: z punktu ramienia dalej w linii barku, łukiem przez mięsień barku do bicepsa
    var tB = jedn(od(Eo, S)), dlG = dl(od(Bo, S));
    var t0 = luz ? jedn([g.sd[0], g.sd[1] + 0.95]) : jedn([g.sd[0], g.sd[1] + (g.zak ? 0.22 : 0.3)]);
    function glowka(tK, kS) {
      tK = tK || tB;
      return new Sc(S).C(dod(S, mn(t0, dlG * (kS || (luz ? 0.33 : 0.45)))), od(Bo, mn(tK, dlG * 0.35)), Bo);
    }
    var sc, linie = [];
    if (rodz === 'bufka') {
      var Sw = dod(od(S, mn(g.sd, 30)), [0, 5]);
      var Bp = dod(Bo, mn(n, o.rekawDl === 'krotki' ? 26 : 16));
      sc = new Sc(Sw).przez([dod(S, [10, -40]), dod(S, [78, -10]), Bp, Eo], [0.3, -1], o.rekawDl === 'krotki' ? [-0.5, 1] : od(Eo, Bp));
    } else if (rodz === 'dzwon') {
      sc = glowka().przez([dod(lerp(Bo, Eo, 0.55), mn(n, -10)), Eo], tB);
    } else if (rodz === 'biskupi') {
      // biskupi: wąski u góry (płaska główka), coraz szerszy ku dołowi, najszerszy w bufie tuż nad mankietem
      var Mo = dod(dod(C0, mn(d, Lb * 0.8)), mn(n, hw + 50)), tM = jedn(od(Mo, Bo));
      sc = glowka(tM, luz ? 0.3 : 0.34).przez([Mo, Eo], tM, [-0.25, 1]);
    } else {
      sc = glowka().przez([Eo], tB);
    }
    var hemPk;
    if (rodz === 'dzwon' && !hC) { sc.Q(dod(E, mn(d, 24)), Ei); hemPk = splaszcz(new Sc(Eo).Q(dod(E, mn(d, 24)), Ei), 4)[0]; }
    else { sc.L(Ei); hemPk = [Eo, Ei]; }
    if (rodz === 'biskupi') {
      var Mi = od(dod(C0, mn(d, Lb * 0.8)), mn(n, hw + 38));
      sc.przez([Mi, U], [0.2, -1], od(U, Mi));
    } else sc.dolacz(krawedzPachy(Ei, U, dR ? dR.luk : null));
    sc.C(g.c2, g.c1, S);
    if (rodz === 'bufka') sc.L(sc.pocz());
    sc.Z();
    // linie rękawa
    if (!hC && rodz !== 'biskupi') linie.push({k: 'steb', pk: przedluz(odsun(hemPk, 16, C0), 14)});
    if (rodz === 'biskupi' || (rodz === 'bufka' && o.rekawDl === 'krotki')) {
      for (var i = -2; i <= 2; i++) {
        var a = dod(E, mn(n, i * hw * 0.38));
        // marszczenia rozchodzą się wachlarzem od ściągniętego brzegu w szerszą bufę
        linie.push({k: 'falda', pk: [dod(a, mn(d, 4)), dod(od(a, mn(d, 46 + (i % 2 ? 0 : 16))), mn(n, i * (rodz === 'biskupi' ? 10 : 6)))]});
      }
      if (!hC && rodz === 'biskupi') linie.push({k: 'steb', pk: przedluz([od(Eo, mn(d, 16)), od(Ei, mn(d, 16))], 14)});
    }
    if (rodz === 'dzwon') {
      [-0.5, 0.3].forEach(function (f) {
        linie.push({k: 'falda', pk: [dod(dod(C0, mn(d, Lb * 0.42)), mn(n, f * 40)), dod(dod(E, mn(d, 30)), mn(n, f * hw * 1.4))]});
      });
    }
    if (rodz === 'bufka') {
      for (var j = 1; j <= 5; j++) {
        var tt = 0.04 + j * 0.075, p = bez3(S, g.c1, g.c2, U, tt);
        var kier = jedn(dod(mn(n, 1), mn(d, -0.35 + j * 0.05)));
        linie.push({k: 'falda', pk: [od(p, mn(kier, 6)), dod(p, mn(kier, 34 + (j % 2) * 12))]});
      }
    }
    var wynik = {sc: sc, linie: linie, guziki: [], E: E, d: d, n: n, hw: hw, Eo: Eo, Ei: Ei, C0: C0, hC: hC, Bo: Bo};
    // mankiet
    if (hC) {
      var m = {linie: [], guziki: []}, A, B, Cc, D;
      if (mk === 'koszulowy') {
        var hk = hw + 3;
        A = dod(E, mn(n, hk)); D = od(E, mn(n, hk)); B = dod(A, mn(d, hC)); Cc = dod(D, mn(d, hC));
        m.sc = lamana([A, B, Cc, D]).Z();
        var ins = [dod(dod(E, mn(d, 7)), mn(n, hk - 7)), dod(dod(E, mn(d, hC - 7)), mn(n, hk - 7)), dod(dod(E, mn(d, hC - 7)), mn(n, -hk + 7)), dod(dod(E, mn(d, 7)), mn(n, -hk + 7))];
        m.linie.push({k: 'steb', pk: ins.concat([ins[0]])});
        m.guziki.push({c: dod(dod(E, mn(d, hC / 2)), mn(n, hk - 17)), r: o.rekawDl === 'krotki' ? 6 : 7});
        if (o.rekawDl !== 'krotki') [0.25, -0.15].forEach(function (f) { linie.push({k: 'falda', pk: [dod(dod(E, mn(n, f * hw)), mn(d, 4)), od(dod(E, mn(n, f * hw)), mn(d, 40))]}); });
        wynik.listewka = [dod(dod(E, mn(n, hw * 0.45)), mn(d, 3)), od(dod(E, mn(n, hw * 0.45)), mn(d, 120))];
      } else if (mk === 'sciagacz') {
        A = dod(E, mn(n, hw)); D = od(E, mn(n, hw)); B = dod(dod(E, mn(d, hC)), mn(n, hw - 6)); Cc = dod(dod(E, mn(d, hC)), mn(n, -hw + 6));
        m.sc = lamana([A, B, Cc, D]).Z();
        for (var r = -hw + 7; r < hw - 3; r += 9) m.linie.push({k: 'falda', pk: [od(dod(E, mn(n, r)), mn(d, 4)), dod(dod(E, mn(n, r)), mn(d, hC + 6))]});
      } else if (mk === 'podwiniecie') {
        A = dod(E, mn(n, hw + 2)); D = od(E, mn(n, hw + 2)); B = dod(dod(E, mn(d, hC)), mn(n, hw + 5)); Cc = dod(dod(E, mn(d, hC)), mn(n, -hw - 5));
        m.sc = lamana([A, B, Cc, D]).Z();
        m.linie.push({k: 'steb', pk: przedluz([dod(dod(E, mn(d, 9)), mn(n, hw + 2)), dod(dod(E, mn(d, 9)), mn(n, -hw - 2))], 10)});
      } else { // falbanka
        A = dod(E, mn(n, hw)); D = od(E, mn(n, hw));
        var szer = hw * 1.7 + 10, fal = [], nf = 4;
        for (var q = 0; q <= nf * 4; q++) {
          var f2 = q / (nf * 4), poz = szer - 2 * szer * f2;
          fal.push(dod(dod(E, mn(n, poz)), mn(d, hC + 10 * Math.pow(Math.sin(Math.PI * nf * f2), 2))));
        }
        var msc = new Sc(A); fal.forEach(function (pp) { msc.L(pp); }); msc.L(D).Z();
        m.sc = msc;
        for (var u = 1; u < nf; u++) {
          var gora = dod(E, mn(n, hw - 2 * hw * u / nf)), dolp = fal[u * 4];
          m.linie.push({k: 'falda', pk: [od(gora, mn(d, 4)), lerp(gora, dolp, 0.92)]});
        }
      }
      wynik.mankiet = m;
    }
    if (g.zak && rodz === 'prosty') {
      // rękaw dwuczęściowy: z przodu szew przedni wzdłuż wewnętrznej strony, z tyłu szew łokciowy od tyłu pachy do dołu
      var fA = dod(dod(U, mn(n, 24)), mn(d, -8)), fB = dod(od(E, mn(n, hw - 15)), mn(d, 8));
      wynik.szewPrzod = splaszcz(new Sc(fA).przez([fB], d, d), 4)[0];
      var pa = bez3(S, g.c1, g.c2, U, 0.4), tM = dod(dod(C0, mn(d, Lb * 0.5)), mn(n, bic * 0.2)), tE = dod(dod(E, mn(n, hw * 0.4)), mn(d, 8));
      wynik.szewTyl = splaszcz(new Sc(dod(pa, mn(n, -4))).przez([tM, tE], jedn(dod(d, mn(n, 0.5))), d), 4)[0];
      // rozporek z guzikami na tyle rękawa (z przodu ich nie widać)
      if (o.rekawDl === 'dlugi' && !hC) for (var b = 0; b < 3; b++) wynik.guziki.push({c: dod(dod(E, mn(d, -32 - b * 21)), mn(n, hw * 0.4 + 12)), r: 6});
    }
    return wynik;
  }

  /* ---------- scena jednego widoku ---------- */
  function Widok() { this.k = []; this.ob = []; }
  // objaśnienie na karcie technicznej: tekst i punkty, do których może iść linia odniesienia (karta wybiera jeden),
  // waga mówi, co zostaje, gdy na karcie brakuje miejsca (zapięcie 10 … zaszewki 3). Tylko cechy, które rysunek naprawdę ma.
  Widok.prototype.obj = function (t, kotwy, waga) { this.ob.push({t: t, kotwy: kotwy, waga: waga || 5}); };
  function obie(p) { return [p, lus(p)]; }
  // liczby w objaśnieniach tylko z tego, co użytkowniczka ustawia: liczba guzików lub nap (pole Liczba, 0 = sama),
  // długość zamka na całą długość przodu (wynika z wybranej długości i dekoltu). Stałe rysunku (odstęp stębnówki,
  // wysokość mankietu, wymiary kieszeni) to nie specyfikacja, więc takie objaśnienie jest bez liczby.
  function tekstZapiecia(zap, o) {
    var m = zap.typ === 'guziki' ? guzikZapiecia(o) : null;
    return (zap.typ === 'napy' ? 'Napy' : 'Guziki') + (o.guziki ? ' ×' + (zap.typ === 'napy' ? zap.napy : zap.guziki) : '') + (m ? ' ' + m.rozmiar : '');
  }
  function guzikZapiecia(o) { var m = o.zapiecie === 'guziki' ? okucie(o.guzik) : null; return m && m.rodzaj === 'guzik' ? m : null; }
  function maOkucie(o, id) { return ma(o.okucia || [], id) && !!okucie(id); }
  function dlZamka(zap) { return zap.zDlugosci ? ' ' + zap.zamek + '\u00a0cm' : ''; } // twarda spacja: liczba nie odrywa się od jednostki
  function guzikMm(g) { var o = g.o; return o.baza === 'zakiet' ? 'ok. 20 mm' : o.baza === 'koszula' ? 'ok. 11 mm' : g.gora ? 'ok. 12 mm' : 'ok. 15 mm'; }
  function rekawG(g) { if (g.rk === undefined) g.rk = rekaw(g); return g.rk; } // rękaw liczony raz na geometrię (rysunek i punkty pomiaru)
  // część z obrysem; linie: [{k, pk|sc}] w układzie bezwzględnym
  Widok.prototype.czesc = function (z, sc, linie, warstwa) { var c = {z: z, sc: sc, linie: linie || [], warstwa: warstwa || 'kontur', guziki: []}; this.k.push(c); return c; };
  Widok.prototype.para = function (z, sc, linie, warstwa) {
    var a = this.czesc(z, sc, linie, warstwa);
    var b = this.czesc(z, lustro(sc), (linie || []).map(lustroLinii), warstwa);
    return [a, b];
  };
  function lustroLinii(l) { return l.pk ? {k: l.k, pk: l.pk.map(lus)} : {k: l.k, sc: lustro(l.sc)}; }
  function oba(lista, l) { lista.push(l); lista.push(lustroLinii(l)); } // linia i jej odbicie
  function pkL(l) { return l.pk || splaszcz(l.sc, 4)[0]; }

  function rozlozGuziki(y0, y1, n) { var r = []; if (n < 1) return r; if (n === 1) return [y0]; for (var i = 0; i < n; i++) r.push(y0 + (y1 - y0) * i / (n - 1)); return r; }
  function dlugoscZamka(px) {
    var cm = px * CM_NA_PX, std = [12, 15, 18, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
    var best = std[0]; std.forEach(function (s) { if (Math.abs(s - cm) < Math.abs(best - cm)) best = s; });
    return best;
  }

  // plan zapięcia (wspólny dla rysunku i listy materiałów)
  function planZapiecia(g) {
    var o = g.o, z = o.zapiecie, msc = o.miejsce;
    var r = {typ: z, miejsce: msc, guziki: 0, zamek: 0, napy: 0};
    if (z === 'brak') return r;
    var y0, y1;
    if (g.gora) {
      if (msc === 'przod') {
        y0 = g.zak && o.dekolt === 'klapy' ? 1119 : g.dek.cf;
        if (o.dekolt === 'koszulowy') y0 = 712;
        y1 = g.zak ? g.hemDol - 73 : g.hemDol;
      } else { y0 = g.dek.cb; y1 = g.hemDol; }
      if (z.indexOf('zamek') === 0 && o.dekolt === 'stojka') y0 = msc === 'przod' ? 668 : 640;
      if (z.indexOf('zamek') === 0 && o.dekolt === 'golf') y0 = 598;
      r.y0 = y0; r.y1 = y1;
      if (z === 'guziki' || z === 'napy') {
        var start = y0 + (g.zak ? 55 : 48), koniec = y1 - (o.baza === 'sukienka' ? 130 : 85);
        var n = o.guziki || Math.max(2, Math.round((koniec - start) / 122) + 1);
        if (g.zak) { if (!o.guziki) n = g.hemDol > 1700 ? 3 : 2; koniec = Math.min(start + 150 * (n - 1), y1 - 40); } // ostatni guzik nad zaokrągleniem przodu
        r.pozycje = rozlozGuziki(start, Math.max(start, koniec), n);
        if (z === 'guziki') r.guziki = n; else r.napy = n;
        r.listwa = !g.zak;
      } else {
        // zamek: z przodu w topie, koszuli i żakiecie na całej długości; w sukience i z tyłu do bioder
        var calosc = msc === 'przod' && o.baza !== 'sukienka';
        var koniecZ = calosc ? y1 - 12 : o.baza === 'sukienka' ? TALIA + 200 : Math.min(y1 - 40, y0 + 420);
        r.zy0 = y0; r.zy1 = koniecZ; r.zamek = dlugoscZamka(koniecZ - y0); r.rozdzielczy = calosc; r.zDlugosci = calosc;
      }
    } else {
      r.y0 = PAS_G;
      if (o.baza === 'spodnie' && msc === 'przod' && (z === 'zamek-kryty' || z === 'guziki')) {
        r.rozporek = true; r.zamek = z === 'guziki' ? 0 : 18; r.guziki = z === 'guziki' ? 5 : 1; r.zy0 = PAS_D; r.zy1 = 1470;
      } else if (z === 'guziki' || z === 'napy') {
        var y1b = o.baza === 'spodnie' ? 1520 : g.hemDol - 90;
        var nb = o.guziki || (o.baza === 'spodnie' ? 4 : Math.max(2, Math.round((y1b - PAS_G - 20) / 130) + 1));
        r.pozycje = rozlozGuziki(PAS_G + 20, y1b, nb); r.listwa = true;
        if (z === 'guziki') r.guziki = nb; else r.napy = nb;
      } else {
        r.zy0 = PAS_G; r.zy1 = PAS_G + (o.baza === 'spodnie' ? 205 : 232); r.zamek = dlugoscZamka(r.zy1 - r.zy0);
      }
      r.y1 = g.hemDol;
    }
    return r;
  }

  function widokGora(g, strona, zap) {
    var o = g.o, W = new Widok(), dek = g.dek, przod = strona === 'przod';
    var D = function (v) { return ma(o.detale, v); };
    // 1. wnętrze tyłu widoczne w dekolcie
    if (przod && dek.wewn) {
      var pol = kopia(dek.przod).dolacz(odwroc(dek.tyl));
      var lw = [];
      if (dek.pas && o.dekolt !== 'lodka') oba(lw, {k: 'szew', pk: przytnijDoPrawej(przedluz(odsun(splaszcz(dek.tyl, 4)[0], 18, P(0, 900)), 0, 12))});
      W.czesc(5, sym(pol), lw);
    }
    // 2. rękawy
    var rk = rekawG(g);
    if (rk) {
      var lr = rk.linie.slice();
      if (!przod && rk.listewka && o.rekawDl !== 'krotki') lr.push({k: 'szew', pk: rk.listewka});
      if (przod && rk.szewPrzod) lr.push({k: 'szew', pk: rk.szewPrzod});
      if (!przod && rk.szewTyl) lr.push({k: 'szew', pk: rk.szewTyl});
      W.para(2, rk.sc, lr);
      if (!przod && !rk.hC && o.rekawRodzaj !== 'biskupi') W.obj('Dół rękawa: stębnówka', obie(od(rk.E, mn(rk.d, 16))), 5);
      if (rk.mankiet) {
        var mm = W.para(3, rk.mankiet.sc, rk.mankiet.linie);
        if (przod) rk.mankiet.guziki.forEach(function (b) { mm[0].guziki.push(b); mm[1].guziki.push({c: lus(b.c), r: b.r}); });
        if (przod) W.obj(({koszulowy: 'Mankiet, guzik', sciagacz: 'Ściągacz', podwiniecie: 'Podwinięcie, stębnówka', falbanka: 'Falbanka'})[o.mankiet], obie(dod(rk.E, mn(rk.d, rk.hC / 2))), 8);
      }
      if (!przod && rk.guziki.length) W.czesc(4, new Sc(), []).guziki = rk.guziki.concat(rk.guziki.map(function (b) { return {c: lus(b.c), r: b.r}; }));
      if (!przod && rk.guziki.length) W.obj('Rozporek rękawa, guziki', obie(rk.guziki[1].c), 4);
    }
    // 3. korpus
    var szyja = przod ? dek.przod : dek.tyl;
    var pol2 = kopia(szyja).L(g.S).C(g.c1, g.c2, g.U).dolacz(g.bok).dolacz(rabek(g, strona));
    var korpus = sym(pol2), L = [];
    var hemPk = splaszcz(rabek(g, strona), 4)[0];
    var wT = g.w(TALIA);
    var nadTalia = g.hemDol > TALIA + 60;
    // wykończenie dekoltu
    if (dek.pas) {
      // linie lamówki przedłużone za oś, żeby w serku spotkały się w szpic, a nie urywały obok siebie
      var lin = splaszcz(szyja, 4)[0], lamSz = przytnijDoPrawej(przedluz(odsun(lin, 18, P(0, 1000)), 60, 14));
      oba(L, {k: 'szew', pk: lamSz});
      oba(L, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(lin, 25, P(0, 1000)), 60, 14))});
      // szew łączenia lamówki w szpicu serka
      if (o.dekolt === 'serek' && przod && lamSz.length) L.push({k: 'szew', pk: [P(0, dek.cf + 1), P(0, lamSz[0][1])]});
      if (przod && lamSz.length > 2) W.obj('Lamówka dekoltu', obie(lamSz[Math.floor(lamSz.length * 0.6)]), 7);
    }
    // pacha bez rękawa
    if (!rk) oba(L, {k: 'steb', pk: przedluz(odsun(splaszcz(new Sc(g.S).C(g.c1, g.c2, g.U), 4)[0], 13, P(0, 1000)), 14)});
    if (!rk && przod) W.obj('Pacha: stębnówka', obie(bez3(g.S, g.c1, g.c2, g.U, 0.6)), 4);
    // rąbek
    if (!g.hR && !(g.zak && przod)) oba(L, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(hemPk, 16, P(0, 900)), 14, 0))});
    if (g.zak && przod && !g.hR) oba(L, {k: 'steb', pk: przedluz(odsun(hemPk.slice(0, Math.max(2, hemPk.length - 6)), 16, P(0, 900)), 14, 0)});
    if (!g.hR && przod) W.obj('Rąbek: stębnówka', obie(dod(probki(hemPk, 11)[4], [0, -16])), 6);
    // odcięcie w talii
    var odc = o.baza === 'sukienka' && D('odciecie');
    if (odc) oba(L, {k: 'szew', pk: [P(wT + 14, TALIA), P(0, TALIA)]});
    if (odc && przod) W.obj('Odcięcie w talii', obie(P(wT * 0.62, TALIA)), 4);
    // cięcia księżniczkowe: od pachy łukiem do linii biustu, potem w dół proporcjonalnie do szerokości
    var ks = D('ksiezniczki');
    if (ks) {
      var pa = bez3(g.S, g.c1, g.c2, g.U, przod ? 0.55 : 0.5);
      var k = przod ? 0.43 : 0.42, yB = Math.max(przod ? 1010 : 990, pa[1] + 120), bx = k * g.w(yB);
      var sc2 = new Sc(dod(pa, [10, -2])).L(pa).C(dod(pa, [-(dx(pa) - bx) * 0.55, 18]), P(bx, yB - (yB - pa[1]) * 0.55), P(bx, yB));
      var ys = []; for (var y = yB + 24; y < g.hemDol + 40; y += 24) ys.push(y); // gęsto, żeby cięcie szło gładko po talii
      ys.push(g.hemDol + 40);
      var pkK = splaszcz(sc2, 4)[0].concat(ys.map(function (yy) { return P(k * g.w(Math.min(yy, g.hemBok)), yy); }));
      oba(L, {k: 'szew', pk: pkK});
      if (przod) { var yq = Math.min(g.hemDol - 60, yB + 160); W.obj('Cięcia francuskie', obie(P(k * g.w(yq), yq)), 4); }
    }
    // zaszewki
    if (D('zaszewki') && !ks) {
      if (przod) {
        var yz = g.U[1] + 110;
        oba(L, {k: 'szew', pk: [P(g.w(yz) + 10, yz + 4), P(128, yz - 18)]});
        W.obj('Zaszewki', obie(lerp(P(g.w(yz) + 10, yz + 4), P(128, yz - 18), 0.55)), 3);
        if (nadTalia) {
          if (odc) { oba(L, {k: 'szew', pk: [P(96, 1050), P(98, TALIA + 4)]}); oba(L, {k: 'szew', pk: [P(98, TALIA - 4), P(100, 1300)]}); }
          else oba(L, {k: 'szew', pk: [P(96, 1050), P(98, TALIA), P(100, Math.min(g.hemDol - 40, 1330))]});
        }
      } else if (nadTalia || g.hemDol > 1080) {
        if (odc) { oba(L, {k: 'szew', pk: [P(92, 990), P(96, TALIA + 4)]}); oba(L, {k: 'szew', pk: [P(96, TALIA - 4), P(100, 1320)]}); }
        else oba(L, {k: 'szew', pk: [P(92, 975), P(96, Math.min(TALIA, g.hemDol - 40)), P(100, Math.min(g.hemDol - 40, 1340))]});
      }
    }
    // karczek
    var karczY = 0;
    if (D('karczek')) {
      if (przod) {
        var a1 = dod(g.hps, [-30, 40 - 30 * g.spad]), b1 = dod(g.S, [12, 40 + 12 * g.spad]);
        oba(L, {k: 'szew', pk: [a1, b1]});
        oba(L, {k: 'steb', pk: [dod(a1, [0, 7]), dod(b1, [0, 7])]});
      } else {
        karczY = Math.min(g.U[1] - 60, 820);
        oba(L, {k: 'szew', sc: new Sc(P(g.w(g.U[1]) + 60, karczY - 14)).Q(P(160, karczY + 2), P(0, karczY + 4))});
        oba(L, {k: 'steb', sc: new Sc(P(g.w(g.U[1]) + 60, karczY - 7)).Q(P(160, karczY + 9), P(0, karczY + 11))});
        W.obj('Karczek, stębnówka', obie(P(150, karczY + 3)), 4);
      }
    }
    // plisy: w sukience na spódnicy, w topie i koszuli zakładki
    if (D('plisy')) {
      if (o.baza === 'sukienka') { plisySpodnicy(L, g, TALIA); if (przod) W.obj('Fałdy przeszyte', obie(P(3 / 7 * g.w(TALIA + 90) + 6, TALIA + 90)), 5); }
      else if (przod && o.baza !== 'zakiet') {
        [34, 48, 62].forEach(function (x) { oba(L, {k: 'steb', pk: [P(x, dek.cf - 20), P(x, Math.min(dek.cf + 230, g.hemDol - 60))]}); });
        W.obj('Zakładki', obie(P(48, Math.min(dek.cf + 110, g.hemDol - 120))), 4);
      } else if (!przod) {
        var yp = karczY ? karczY + 4 : 760;
        [-24, 24].forEach(function (x) { L.push({k: 'szew', pk: [P(x, yp - 6), P(x, Math.min(yp + 230, g.hemDol - 40))]}); });
        W.obj('Kontrafałda', [P(24, Math.min(yp + 120, g.hemDol - 100))], 3);
      }
    }
    // szew środkowy tyłu i krawędź przodu
    if (!przod && ((zap.miejsce === 'tyl' && zap.typ !== 'brak') || g.zak || o.baza === 'sukienka')) {
      if (!(zap.miejsce === 'tyl' && zap.typ === 'zamek-widoczny')) L.push({k: 'szew', pk: [P(0, dek.cb - 10), P(0, g.hemDol + 20)]});
    }
    if (g.zak && przod) {
      L.push({k: 'krawedz', pk: [P(0, o.dekolt === 'klapy' ? 1119 : dek.cf), P(0, g.hR ? g.hemDol + 10 : g.hemDol - 73)]});
    }
    // listwa zapięcia przodu
    if (przod && zap.miejsce === 'przod' && (zap.typ === 'guziki' || zap.typ === 'napy') && zap.listwa) {
      [18, -18].forEach(function (x) { L.push({k: 'szew', pk: [P(x, dek.cf - 40), P(x, g.hemDol + 20)]}); });
      [12, -12].forEach(function (x) { L.push({k: 'steb', pk: [P(x, dek.cf - 40), P(x, g.hemDol + 20)]}); });
    }
    if (zap.typ === 'zamek-kryty' && ((przod && zap.miejsce === 'przod') || (!przod && zap.miejsce === 'tyl'))) {
      if (przod) L.push({k: 'szew', pk: [P(0, zap.zy0 - 10), P(0, g.hemDol + 20)]});
      L.push({k: 'szew', pk: [P(-9, zap.zy1), P(9, zap.zy1)]});
    }
    W.czesc(10, korpus, L);
    // 4. falbana u dołu
    if (g.hR) falbana(W, g, hemPk, przod);
    // 5. kołnierze
    kolnierz(W, g, przod);
    // 6. detale
    kieszenieGora(W, g, przod);
    zapiecieRysuj(W, g, zap, przod);
    if (D('pasek') && g.hemDol > TALIA + 30) pasekTalia(W, g, przod, 1158, 1204);
    return W;
  }

  function plisySpodnicy(L, g, y0) {
    var n = 7;
    for (var i = 1; i < n; i++) {
      var k = i / n, pk = [];
      for (var y = y0 - 6; y < g.hemDol + 40; y += 40) pk.push(P(k * g.w(Math.min(Math.max(y, y0), g.hemBok)), y));
      pk.push(P(k * g.w(g.hemBok), g.hemDol + 40));
      oba(L, {k: 'falda', pk: pk});
      oba(L, {k: 'steb', pk: [P(k * g.w(y0 + 2) + 6, y0 - 6), P(k * g.w(y0 + 150) + 6, y0 + 150)]});
    }
  }

  function falbana(W, g, hemPk, przod) {
    // górna krawędź = rąbek korpusu (od boku do osi), dolna rozszerzona i falista
    var top = hemPk, hR = g.hR, wB = dx(top[0]);
    var dol = [], fale = Math.max(3, Math.round(wB / 60)), n = 40, rowne = probki(top, n + 1);
    for (var i = 0; i <= n; i++) {
      var f = i / n, p = rowne[i];
      dol.push(P(dx(p) * 1.16 + (dx(p) / wB) * 16, p[1] + hR + 8 * Math.pow(Math.sin(Math.PI * fale * f), 2)));
    }
    var pol = new Sc(top[top.length - 1]);
    for (var j = top.length - 2; j >= 0; j--) pol.L(top[j]);
    dol.forEach(function (p) { pol.L(p); });
    var Ls = [];
    for (var u = 1; u < fale * 2; u++) {
      var idx = Math.round(u / (fale * 2) * 40), gp = rowne[idx], dp = dol[idx];
      if (u % 2) oba(Ls, {k: 'falda', pk: [od(gp, [0, 4]), lerp(gp, dp, 0.34)]});
      else oba(Ls, {k: 'falda', pk: [lerp(gp, dp, 0.42), lerp(gp, dp, 0.97)]});
    }
    W.czesc(12, sym(pol), Ls);
    if (przod) W.obj('Falbana', obie(dod(rowne[Math.round(n * 0.4)], [0, hR * 0.55])), 6);
  }

  function kolnierz(W, g, przod) {
    var o = g.o, t = o.dekolt, dek = g.dek;
    var ref = P(0, 640);
    if (t === 'golf') {
      var dolS = przod ? dek.przod : dek.tyl;
      var pol = kopia(dolS).L(P(74, 602)).C(P(50, 596), P(25, 594), P(0, 594));
      var L = [];
      oba(L, {k: 'szew', sc: new Sc(P(0, przod ? 648 : 640)).C(P(30, przod ? 648 : 640), P(58, 640), P(80, 626))});
      var dp = probki(splaszcz(dolS, 3)[0], 9), gp = probki(splaszcz(new Sc(P(0, 594)).C(P(25, 594), P(50, 596), P(74, 602)), 3)[0], 9);
      for (var i = 1; i < 9; i++) oba(L, {k: 'falda', pk: [dod(dp[i], [0, 4]), dod(gp[i], [0, -4])]});
      W.czesc(20, sym(pol), L);
      if (przod) W.obj('Golf, dzianina ściągaczowa', obie(P(40, 622)), 7);
    } else if (t === 'stojka') {
      // z przodu: pas stójki i za nim wnętrze tylnej części (górna krawędź tyłu wyżej)
      var dol2 = przod ? dek.przod : dek.tyl;
      var gor = przod ? new Sc(P(62, 618)).C(P(56, 650), P(32, 668), P(0, 668)) : new Sc(P(62, 618)).C(P(56, 632), P(30, 640), P(0, 640));
      var tylG = new Sc(P(62, 618)).C(P(50, 626), P(28, 630), P(0, 630));
      var pol2 = kopia(dol2).L(P(62, 618)).dolacz(przod ? tylG : gor);
      var L2 = [];
      if (przod) oba(L2, {k: 'krawedz', sc: gor});
      oba(L2, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(splaszcz(gor, 3)[0], 7, P(0, 760)), 0, 10))});
      if (przod && o.zapiecie !== 'brak' && o.miejsce === 'przod') L2.push({k: 'szew', pk: [P(0, 660), P(0, 730)]});
      W.czesc(20, sym(pol2), L2);
      if (przod) { var gs = splaszcz(gor, 3)[0]; W.obj('Stójka, stębnówka', obie(dod(gs[Math.floor(gs.length / 2)], [0, 12])), 7); }
    } else if (t === 'koszulowy') {
      if (przod) {
        var st = kopia(dek.przod).L(P(67, 654)).Q(P(34, 638), P(0, 638));
        W.czesc(20, sym(st), [{k: 'szew', pk: [P(0, 630), P(0, 720)]}]);
        var lisc = new Sc(P(12, 709)).L(P(82, 760)).L(P(98, 684)).Q(P(88, 662), P(68, 655)).Q(P(48, 692), P(12, 709)).Z();
        W.para(21, lisc, [{k: 'steb', pk: przedluz(odsun([P(12, 709), P(82, 760), P(98, 684)], 7, P(70, 700)), 12)}]);
        W.czesc(22, new Sc(), []).guziki = [{c: P(0, 684), r: 6}];
        W.obj('Kołnierz ze stójką, stębnówka', obie(P(64, 716)), 7);
      } else {
        var brzeg = new Sc(P(0, 724)).C(P(45, 724), P(88, 713), P(100, 690));
        var opad = kopia(brzeg).L(P(76, 650)).Q(P(40, 640), P(0, 640));
        var L3 = [];
        oba(L3, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(splaszcz(brzeg, 3)[0], 7, ref), 0, 10))});
        W.czesc(20, sym(opad), L3);
      }
    } else if (t === 'bebe') {
      var zew = przod ? new Sc(P(67, 661)).L(P(112, 673)).C(P(150, 688), P(150, 762), P(106, 784)).C(P(64, 804), P(14, 790), P(3, 720))
        : new Sc(P(67, 661)).L(P(112, 673)).C(P(150, 688), P(148, 754), P(102, 768)).C(P(55, 780), P(10, 776), P(3, 742));
      var lb = (przod ? new Sc(P(3, 720)).C(P(36, 718), P(64, 700), P(67, 661)) : new Sc(P(3, 742)).L(P(3, 686)).C(P(33, 684), P(62, 676), P(67, 661))).dolacz(zew).Z();
      W.para(21, lb, [{k: 'steb', pk: przedluz(odsun(splaszcz(zew, 3)[0], 7, P(60, 720)), 10)}]);
      if (przod) W.obj('Kołnierz bebe, stębnówka', obie(P(88, 735)), 7);
    } else if (t === 'klapy') {
      if (przod) {
        var pas = new Sc(P(0, 684.5)).Q(P(26.7, 684.5), P(50.1, 674.5)).L(P(63.5, 654.5)).Q(P(33.4, 661.1), P(0, 661.1));
        W.czesc(20, sym(pas), []);
        var kol = new Sc(P(100.3, 804.9)).L(P(127, 778.1)).Q(P(118, 727), P(100.3, 677.9)).Q(P(83.6, 657.8), P(63.5, 654.5)).L(P(50.1, 674.5)).L(P(66.8, 764.8)).Z();
        W.para(21, kol, [{k: 'steb', pk: przedluz(odsun(splaszcz(new Sc(P(100.3, 804.9)).L(P(127, 778.1)).Q(P(118, 727), P(100.3, 677.9)), 3)[0], 8, P(80, 740)), 8)}]);
        var klapa = lamana([P(3.3, 1119), P(140.4, 824.9), P(100.3, 804.9), P(66.8, 764.8)]).Z();
        W.para(22, klapa, [{k: 'steb', pk: przedluz(odsun([P(3.3, 1119), P(140.4, 824.9), P(100.3, 804.9)], 9, P(90, 860)), 8)}]);
        W.obj('Klapy, stębnówka', obie(P(88, 870)), 7);
      } else {
        // kołnierz z tyłu: ok. 4,5 cm od załamania do brzegu, brzeg schodzi do szwu ramienia
        var brzegK = new Sc(P(0, 704)).C(P(52, 704), P(92, 697), P(100.3, 677.9));
        var kb = kopia(brzegK).Q(P(83.6, 657.8), P(63.5, 654.5)).Q(P(33.4, 650), P(0, 650));
        var L4 = [];
        oba(L4, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(splaszcz(brzegK, 3)[0], 8, ref), 0, 10))});
        W.czesc(20, sym(kb), L4);
      }
    }
  }

  // kieszenie w górze ubrania
  function kieszenieGora(W, g, przod) {
    var o = g.o, K = function (v) { return ma(o.kieszenie, v); };
    if (!przod) return;
    var hem = g.hemDol;
    if (K('piersiowa')) {
      if (g.zak) {
        // kieszeń piersiowa z listewką (ok. 8 × 2 cm), uniesiona ku bokowi
        W.czesc(60, lamana([P(140, 968), P(232, 951), P(235, 975), P(143, 992)]).Z(), [], 'detale');
        W.obj('Kieszeń piersiowa z listewką', [P(188, 971)], 5);
      } else {
        var y0 = g.U[1] + 18, x0 = 96, x1 = 186;
        if (o.dekolt === 'serek' || o.dekolt === 'karo') { x0 = 128; x1 = 206; }
        var pk = new Sc(P(x0, y0)).L(P(x1, y0)).L(P(x1, y0 + 96)).L(P((x0 + x1) / 2, y0 + 114)).L(P(x0, y0 + 96)).Z();
        W.czesc(60, pk, [
          {k: 'steb', pk: [P(x0 + 7, y0 + 18), P(x1 - 7, y0 + 18)]},
          {k: 'steb', pk: [P(x0 + 7, y0 + 18), P(x0 + 7, y0 + 93), P((x0 + x1) / 2, y0 + 107), P(x1 - 7, y0 + 93), P(x1 - 7, y0 + 18)]}
        ], 'detale');
        W.obj('Kieszeń piersiowa nakładana', [P((x0 + x1) / 2, y0 + 60)], 5);
      }
    }
    var yK = Math.min(hem - 70, g.zak ? 1500 : 1470);
    // w krótkim żakiecie kieszenie siedzą tuż pod talią (miejsca jest mniej niż w żakiecie do bioder)
    var mozna = g.zak ? hem - TALIA > 150 : hem - g.U[1] > 300;
    if (K('nakladane') && mozna) {
      var h = 130, top = yK - h, wy = g.w(top + h / 2);
      var a = Math.max(o.zapiecie !== 'brak' && o.miejsce === 'przod' ? 52 : 40, wy * 0.24), b = Math.min(wy - 26, a + 132);
      var sc = new Sc(P(a, top)).L(P(b, top)).L(P(b, top + h - 16)).Q(P(b, top + h), P(b - 16, top + h)).L(P(a + 16, top + h)).Q(P(a, top + h), P(a, top + h - 16)).Z();
      W.para(61, sc, [{k: 'steb', pk: [P(a + 7, top + 18), P(b - 7, top + 18)]},
        {k: 'steb', pk: [P(a + 7, top + 18), P(a + 7, top + h - 14), P(a + 16, top + h - 7), P(b - 16, top + h - 7), P(b - 7, top + h - 14), P(b - 7, top + 18)]}], 'detale');
      W.obj('Kieszenie nakładane', obie(P((a + b) / 2, top + h / 2)), 5);
    }
    if (K('patki') && mozna) {
      // kieszeń z patką jak w żakiecie: wąska wypustka i pod nią patka z zaokrąglonymi dolnymi rogami, ok. 12 cm szerokości
      var yP = g.zak ? Math.min(1290, hem - 175) : yK - 120, wy2 = g.w(yP + 30), hP = g.zak ? 58 : 52, rP = 12;
      var a2 = g.zak ? 100 : Math.max(56, wy2 * 0.26), b2 = g.zak ? Math.min(262, wy2 - 18) : Math.min(wy2 - 22, a2 + 140);
      W.para(60, lamana([P(a2 - 3, yP - 9), P(b2 + 3, yP - 9), P(b2 + 3, yP + 2), P(a2 - 3, yP + 2)]).Z(), [], 'detale');
      W.para(61, new Sc(P(a2, yP)).L(P(b2, yP)).L(P(b2, yP + hP - rP)).Q(P(b2, yP + hP), P(b2 - rP, yP + hP)).L(P(a2 + rP, yP + hP)).Q(P(a2, yP + hP), P(a2, yP + hP - rP)).Z(),
        [{k: 'steb', pk: [P(a2 + 7, yP + 8), P(a2 + 7, yP + hP - rP), P(a2 + rP + 1, yP + hP - 7), P(b2 - rP - 1, yP + hP - 7), P(b2 - 7, yP + hP - rP), P(b2 - 7, yP + 8)]}], 'detale');
      W.obj('Kieszenie z patką', obie(P((a2 + b2) / 2, yP + hP / 2)), 5);
    }
    if (K('ciete') && mozna) {
      var yc = Math.min(hem - 150, 1320), wc = g.w(yc + 60);
      W.para(61, lamana([P(wc * 0.56, yc), P(wc * 0.56 + 12, yc - 3), P(wc * 0.66 + 12, yc + 117), P(wc * 0.66, yc + 120)]).Z(), [], 'detale');
      W.obj('Kieszenie cięte', obie(P(wc * 0.61 + 6, yc + 60)), 5);
    }
  }

  function zamekWidoczny(W, t, b, suwak) {
    var Lz = [];
    for (var y = t + 8; y < b - 3; y += 7) Lz.push({k: 'detalCienki', pk: [P(-5, y), P(5, y)]});
    W.czesc(70, lamana([P(-9, t), P(9, t), P(9, b), P(-9, b)]).Z(), Lz, 'detale');
    // suwak z modelu (korpus 20 mm, uchwyt w dół) w prawdziwej skali zamiast rysunkowego
    if (suwak) { W.czesc(71, new Sc(), [], 'detale').okucia = [{m: 'suwak', c: P(0, t + 2 + 10 * PX_NA_MM)}]; return; }
    W.czesc(71, lamana([P(-8, t + 2), P(8, t + 2), P(6, t + 26), P(-6, t + 26)]).Z(), [], 'detale');
    W.czesc(72, new Sc(P(-4, t + 24)).L(P(4, t + 24)).L(P(4, t + 56)).Q(P(0, t + 62), P(-4, t + 56)).Z(), [], 'detale');
  }

  // kotwice objaśnienia zapięcia: każdy guzik albo kilka punktów wzdłuż zamka, żeby linia odniesienia zawsze miała skąd wyjść
  // (bez punktów pod paskiem w talii, który zasłania zapięcie)
  function pozaPaskiem(pk, pas) {
    var w = pk.filter(function (q) { return !pas || q[1] < pas[0] || q[1] > pas[1]; });
    return w.length ? w : pk;
  }
  function kotwyZamka(dx, y0, y1, pas) { return pozaPaskiem([0.5, 0.32, 0.68, 0.16, 0.84].map(function (t) { return P(dx, y0 + (y1 - y0) * t); }), pas); }
  function kotwyGuzikow(ys, pas) { return pozaPaskiem(ys.map(function (y) { return P(0, y); }), pas); }

  function zapiecieRysuj(W, g, zap, przod) {
    if (zap.typ === 'brak' || (zap.miejsce === 'przod') !== przod) return;
    var pas = ma(g.o.detale, 'pasek') && g.hemDol > TALIA + 30 ? [1150, 1212] : null; // pasek w talii (pasekTalia) leży na zapięciu
    if (zap.pozycje && (zap.typ === 'guziki' || zap.typ === 'napy')) {
      var mg = zap.typ === 'guziki' && guzikZapiecia(g.o);
      W.czesc(70, new Sc(), [], 'detale').guziki = zap.pozycje.map(function (y) { return {c: P(0, y), r: zap.typ === 'napy' ? 9 : g.zak ? 8.7 : 7.4, napa: zap.typ === 'napy', m: mg ? mg.id : ''}; });
      W.obj(tekstZapiecia(zap, g.o) + (zap.listwa ? ', listwa' : ''), kotwyGuzikow(zap.pozycje, pas), 10);
    }
    if (zap.typ === 'zamek-widoczny' && zap.zy1) {
      zamekWidoczny(W, zap.zy0, zap.zy1, maOkucie(g.o, 'suwak'));
      W.obj((zap.rozdzielczy ? 'Zamek rozdzielczy' : 'Zamek widoczny') + dlZamka(zap), kotwyZamka(0, zap.zy0 + 30, zap.zy1 - 6, pas), 10);
    }
    if (zap.typ === 'zamek-kryty' && zap.zy1 && !zap.rozporek) {
      W.obj('Zamek kryty' + dlZamka(zap), kotwyZamka(0, zap.zy0 + 26, zap.zy1 - 4, pas), 10);
      W.czesc(70, new Sc(P(-3, zap.zy0 + 3)).L(P(3, zap.zy0 + 3)).L(P(3, zap.zy0 + 22)).Q(P(0, zap.zy0 + 26), P(-3, zap.zy0 + 22)).Z(), [], 'detale');
    }
  }

  function pasekTalia(W, g, przod, y0, y1) {
    var pol = new Sc(P(0, y0)).L(P(g.w(y0) + 4, y0)).L(P(g.w(y1) + 4, y1)).L(P(0, y1));
    var L = [];
    oba(L, {k: 'detalSteb', pk: [P(g.w(y0 + 7) + 8, y0 + 7), P(0, y0 + 7)]});
    oba(L, {k: 'detalSteb', pk: [P(g.w(y1 - 7) + 8, y1 - 7), P(0, y1 - 7)]});
    W.czesc(80, sym(pol), L, 'detale');
    var sp = maOkucie(g.o, 'sprzaczka');
    if (przod) { klamra(W, y0 - 7, y1 - y0 + 14, sp); W.obj(sp ? 'Pasek, sprzączka' : 'Pasek, klamra', obie(P(g.w(y0) * 0.62, (y0 + y1) / 2)), 5); }
  }
  function klamra(W, t, h, sprzaczka) {
    if (sprzaczka) { W.czesc(83, new Sc(), [], 'detale').okucia = [{m: 'sprzaczka', c: P(0, t + h / 2)}]; return; }
    var w = 54;
    W.czesc(83, lamana([P(-w / 2, t), P(w / 2, t), P(w / 2, t + h), P(-w / 2, t + h)]).Z(), [], 'detale');
    W.czesc(84, lamana([P(-w / 2 + 9, t + 9), P(w / 2 - 9, t + 9), P(w / 2 - 9, t + h - 9), P(-w / 2 + 9, t + h - 9)]).Z(), [{k: 'detalLinia', pk: [P(-2, t + h / 2), P(w / 2 + 2, t + h / 2)]}], 'detale');
  }

  /* ---------- dół: spódnica, spodnie ---------- */
  function widokDol(g, strona, zap) {
    var o = g.o, W = new Widok(), przod = strona === 'przod', D = function (v) { return ma(o.detale, v); }, K = function (v) { return ma(o.kieszenie, v); };
    var L = [], korpus, hemPk;
    if (o.baza === 'spodnica') {
      var r = rabek(g, strona);
      korpus = sym(new Sc(P(0, PAS_D)).L(P(204, PAS_D)).dolacz(g.bok).dolacz(r));
      hemPk = splaszcz(r, 4)[0];
      if (!g.hR) oba(L, {k: 'steb', pk: przytnijDoPrawej(przedluz(odsun(hemPk, 16, P(0, 1600)), 14, 0))});
      if (!g.hR && przod) W.obj('Rąbek: stębnówka', obie(dod(probki(hemPk, 11)[4], [0, -16])), 6);
      var rozc = o.dol === 'olowkowa' && !przod && g.hemDol > 1900 && !g.hR;
      if ((!przod || (zap.typ === 'zamek-kryty' && zap.miejsce === 'przod')) && !(zap.typ === 'zamek-widoczny' && !przod && zap.miejsce === 'tyl')) {
        L.push({k: 'szew', pk: [P(0, PAS_D - 4), P(0, rozc ? g.hemDol - 120 : g.hemDol + 20)]});
      }
      if (D('plisy')) { plisySpodnicy(L, g, PAS_D); if (przod) W.obj('Fałdy przeszyte', obie(P(3 / 7 * g.w(PAS_D + 90) + 6, PAS_D + 90)), 5); }
      if (D('ksiezniczki')) {
        var pk = []; for (var y = PAS_D - 6; y < g.hemDol + 40; y += 24) pk.push(P(0.5 * g.w(Math.min(Math.max(y, PAS_D), g.hemBok)), y));
        pk.push(P(0.5 * g.w(g.hemBok), g.hemDol + 40)); oba(L, {k: 'szew', pk: pk});
        var yc2 = Math.min(1600, (PAS_D + g.hemBok) / 2); if (przod) W.obj('Cięcia pionowe', obie(P(0.5 * g.w(yc2), yc2)), 3);
      }
      if (D('zaszewki') && !D('plisy')) { oba(L, {k: 'szew', pk: [P(przod ? 92 : 96, PAS_D - 4), P(przod ? 95 : 100, przod ? 1316 : 1350)]}); if (przod) W.obj('Zaszewki', obie(P(94, 1275)), 3); }
      if (D('karczek')) {
        oba(L, {k: 'szew', sc: new Sc(P(g.w(1330) + 10, 1330)).Q(P(140, 1312), P(0, 1310))});
        oba(L, {k: 'steb', sc: new Sc(P(g.w(1337) + 10, 1337)).Q(P(140, 1319), P(0, 1317))});
        if (przod) W.obj('Karczek, stębnówka', obie(P(150, 1316)), 4);
      }
    } else {
      korpus = sym(new Sc(P(0, PAS_D)).L(P(204, PAS_D)).dolacz(g.bok).L(g.nogaW).dolacz(g.wnetrze));
      hemPk = [g.nogaZ, g.nogaW];
      if (!g.hR) oba(L, {k: 'steb', pk: przedluz([od(g.nogaZ, [0, 18]), od(g.nogaW, [0, 18])], 12)});
      if (!g.hR && przod) W.obj('Rąbek: stębnówka', obie(od(lerp(g.nogaZ, g.nogaW, 0.5), [0, 18])), 6);
      L.push({k: 'szew', pk: [P(0, PAS_D - 4), P(0, KROK + 4)]});
      if (przod && zap.rozporek) L.push({k: 'steb', sc: new Sc(P(42, PAS_D - 4)).L(P(42, 1462)).Q(P(42, 1508), P(-4, 1530))});
      if (D('plisy') && przod) { oba(L, {k: 'szew', pk: [P(96, PAS_D - 4), P(100, PAS_D + 120)]}); oba(L, {k: 'szew', pk: [P(128, PAS_D - 4), P(131, PAS_D + 95)]}); W.obj('Zakładki', obie(P(113, PAS_D + 55)), 4); }
      if (D('zaszewki') && !przod) { oba(L, {k: 'szew', pk: [P(110, D('karczek') ? 1300 : PAS_D - 4), P(112, 1360)]}); W.obj('Zaszewki', obie(P(111, 1335)), 3); }
      if (D('zaszewki') && przod && !D('plisy')) oba(L, {k: 'szew', pk: [P(110, PAS_D - 4), P(111, 1310)]});
      if (D('karczek') && !przod) { oba(L, {k: 'szew', pk: [P(g.w(1296) + 10, 1294), P(0, 1342)]}); oba(L, {k: 'steb', pk: [P(g.w(1303) + 10, 1301), P(0, 1349)]}); W.obj('Karczek, stębnówka', obie(P((g.w(1296) + 10) / 2, 1319)), 4); }
      // kant nogawki
      // kant nogawki przez całą nogawkę: od zakładki, spod zaszewki albo spod kieszeni do środka dołu
      if (o.nogawka !== 'szerokie' && g.hemDol > 1900) {
        var yKant = D('plisy') && przod ? PAS_D + 124 : D('zaszewki') && przod ? 1322 : 1470;
        if (przod) oba(L, {k: 'falda', pk: [P(D('plisy') ? 100 : g.w(yKant) / 2, yKant), lerp(g.nogaZ, g.nogaW, 0.5)]});
        else oba(L, {k: 'falda', pk: [P((g.w(1740) + 20) / 2, 1740), lerp(g.nogaZ, g.nogaW, 0.5)]});
      }
    }
    if (przod && K('ciete')) {
      oba(L, {k: 'szew', sc: new Sc(P(138, PAS_D - 4)).Q(P(168, 1300), P(g.w(1352) + 14, 1352))});
      oba(L, {k: 'steb', sc: new Sc(P(127, PAS_D - 4)).Q(P(158, 1312), P(g.w(1366) + 14, 1366))});
      W.obj('Kieszenie cięte, stębnówka', obie(P((138 + 2 * 168 + g.w(1352) + 14) / 4, (PAS_D - 4 + 2 * 1300 + 1352) / 4)), 5);
    }
    W.czesc(10, korpus, L);
    // pasek (pas) spódnicy lub spodni
    var pas = sym(new Sc(P(0, PAS_D)).L(P(204, PAS_D)).L(P(200, PAS_G)).L(P(0, PAS_G)));
    var Lp = [];
    oba(Lp, {k: 'steb', pk: [P(210, PAS_G + 7), P(0, PAS_G + 7)]});
    oba(Lp, {k: 'steb', pk: [P(210, PAS_D - 7), P(0, PAS_D - 7)]});
    if ((zap.typ === 'zamek-kryty' && zap.miejsce === (przod ? 'przod' : 'tyl') && !zap.rozporek) || (przod && zap.rozporek)) Lp.push({k: 'szew', pk: [P(0, PAS_G - 6), P(0, PAS_D + 6)]});
    W.czesc(11, pas, Lp);
    if (przod && !D('pasek')) W.obj('Pasek, stębnówka', obie(P(130, (PAS_G + PAS_D) / 2)), 6);
    // rozcięcie z tyłu spódnicy ołówkowej
    if (o.baza === 'spodnica' && o.dol === 'olowkowa' && !przod && g.hemDol > 1900 && !g.hR) {
      var t = g.hemDol - 136;
      W.obj('Rozcięcie', [P(10, t + 75)], 6);
      W.czesc(13, lamana([P(0, t), P(20, t + 17), P(20, g.hemDol), P(0, g.hemDol)]).Z(), [{k: 'steb', pk: [P(20, t + 17), P(0, t + 34)]}, {k: 'steb', pk: [P(20, g.hemDol - 16), P(-14, g.hemDol - 16)]}]);
    }
    // falbana
    if (g.hR) {
      if (o.baza === 'spodnie') {
        var a = g.nogaZ, b = g.nogaW, sz = dl(od(a, b));
        var fz = dod(a, [sz * 0.22 + 10, 0]), fw = dod(b, [-6, 0]), fal = [], nf = 4;
        for (var i = 0; i <= nf * 6; i++) { var f = i / (nf * 6); fal.push(dod(lerp(fz, fw, f), [0, g.hR + 9 * Math.pow(Math.sin(Math.PI * nf * f), 2)])); }
        var fsc = new Sc(a); fal.forEach(function (p) { fsc.L(p); }); fsc.L(b).Z();
        var lf = []; for (var u = 1; u < nf; u++) { var gp = lerp(a, b, u / nf), dp = fal[u * 6]; lf.push({k: 'falda', pk: [od(gp, [0, 4]), lerp(gp, dp, 0.9)]}); }
        W.para(12, fsc, lf);
        if (przod) W.obj('Falbana', obie(dod(lerp(a, b, 0.5), [0, g.hR / 2])), 6);
      } else falbana(W, g, hemPk, przod);
    }
    // kieszenie
    if (przod && K('nakladane')) {
      if (o.baza === 'spodnie') {
        // kieszeń cargo na boku uda; w szortach mniejsza, nad rąbkiem
        var dlugie = g.hemDol > 1900, yk = dlugie ? 1830 : g.hemDol - 190, xs = g.w(yk), h = dlugie ? 150 : 112, sz = dlugie ? 150 : 124;
        W.para(61, lamana([P(xs - sz, yk), P(xs - 18, yk), P(xs - 22, yk + h), P(xs - sz + 4, yk + h)]).Z(), [{k: 'steb', pk: [P(xs - sz + 7, yk + 7), P(xs - 25, yk + 7), P(xs - 29, yk + h - 7), P(xs - sz + 11, yk + h - 7), P(xs - sz + 7, yk + 7)]}], 'detale');
        W.obj('Kieszenie nakładane z patką', obie(P(xs - sz / 2 - 10, yk + h * 0.62)), 5);
        W.para(62, lamana([P(xs - sz - 4, yk - 10), P(xs - 14, yk - 10), P(xs - 15, yk + 42), P(xs - sz - 3, yk + 42)]).Z(), [{k: 'steb', pk: [P(xs - sz + 3, yk + 35), P(xs - 22, yk + 35)]}], 'detale');
      } else if (o.baza === 'spodnica') {
        var t2 = 1300, h2 = 130, a2 = 70, b2 = Math.min(g.w(1360) - 34, 200);
        W.para(61, new Sc(P(a2, t2)).L(P(b2, t2)).L(P(b2, t2 + h2 - 16)).Q(P(b2, t2 + h2), P(b2 - 16, t2 + h2)).L(P(a2 + 16, t2 + h2)).Q(P(a2, t2 + h2), P(a2, t2 + h2 - 16)).Z(),
          [{k: 'steb', pk: [P(a2 + 7, t2 + 18), P(b2 - 7, t2 + 18)]}], 'detale');
        W.obj('Kieszenie nakładane', obie(P((a2 + b2) / 2, t2 + h2 / 2)), 5);
      }
    }
    if (!przod && (K('tylne') || K('patki'))) {
      var yT = 1300, x0 = 62, x1 = 194;
      W.obj(K('tylne') ? 'Kieszenie tylne' + (K('patki') ? ' z patką' : '') : 'Patki kieszeni, guzik', obie(P((x0 + x1) / 2, yT + (K('tylne') ? 90 : 28))), 5);
      if (K('patki')) {
        W.para(61, lamana([P(x0, yT), P(x1, yT), P(x1, yT + 8), P(x0, yT + 8)]).Z(), [], 'detale');
        W.para(62, lamana([P(x0 + 2, yT + 8), P(x1 - 2, yT + 8), P(x1 - 2, yT + 44), P((x0 + x1) / 2, yT + 56), P(x0 + 2, yT + 44)]).Z(),
          [{k: 'steb', pk: [P(x0 + 9, yT + 14), P(x0 + 9, yT + 40), P((x0 + x1) / 2, yT + 49), P(x1 - 9, yT + 40), P(x1 - 9, yT + 14)]}], 'detale');
        if (!K('tylne')) W.czesc(63, new Sc(), [], 'detale').guziki = [{c: P((x0 + x1) / 2, yT + 40), r: 6}, {c: P(-(x0 + x1) / 2, yT + 40), r: 6}];
      }
      if (K('tylne')) {
        var top = K('patki') ? yT + 10 : yT;
        W.para(K('patki') ? 60 : 61, lamana([P(x0, top), P(x1, top), P(x1 - 6, top + 150), P((x0 + x1) / 2, top + 172), P(x0 + 6, top + 150)]).Z(), [
          {k: 'steb', pk: [P(x0 + 7, top + 7), P(x1 - 7, top + 7), P(x1 - 13, top + 145), P((x0 + x1) / 2, top + 164), P(x0 + 13, top + 145), P(x0 + 7, top + 7)]}
        ], 'detale');
      }
    }
    if (przod && K('patki') && !(o.baza === 'spodnie' && K('ciete'))) {
      var yP = 1290, a3 = 80, b3 = 196;
      W.para(61, lamana([P(a3, yP), P(b3, yP), P(b3, yP + 50), P(a3, yP + 50)]).Z(), [{k: 'steb', pk: [P(a3 + 7, yP + 43), P(b3 - 7, yP + 43)]}], 'detale');
      W.obj('Kieszenie z patką', obie(P((a3 + b3) / 2, yP + 25)), 5);
    }
    // pasek ze szlufkami
    if (D('pasek')) {
      var szl = przod ? [62, 186] : [0, 120, 190];
      var Lpp = [];
      oba(Lpp, {k: 'detalSteb', pk: [P(212, PAS_G + 7), P(0, PAS_G + 7)]});
      oba(Lpp, {k: 'detalSteb', pk: [P(212, PAS_D - 7), P(0, PAS_D - 7)]});
      W.czesc(80, sym(new Sc(P(0, PAS_G + 1)).L(P(204, PAS_G + 1)).L(P(206, PAS_D - 1)).L(P(0, PAS_D - 1))), Lpp, 'detale');
      szl.forEach(function (x) { // szlufka na pasku (pasek przechodzi pod nią)
        var s = lamana([P(x - 8, PAS_G - 5), P(x + 8, PAS_G - 5), P(x + 8, PAS_D + 6), P(x - 8, PAS_D + 6)]).Z();
        if (x === 0) W.czesc(81, s, [], 'detale'); else W.para(81, s, [], 'detale');
      });
      if (przod) klamra(W, PAS_G - 7, PAS_D - PAS_G + 14, maOkucie(o, 'sprzaczka'));
      if (przod) W.obj('Pasek ze szlufkami, ' + (maOkucie(o, 'sprzaczka') ? 'sprzączka' : 'klamra'), obie(P(130, (PAS_G + PAS_D) / 2)), 6);
    }
    // okucia z modeli: nity na końcach kieszeni ciętych, oczka w pasku przy środku przodu, kółka D na taśmie z boku paska
    if (przod && K('ciete') && maOkucie(o, 'nit')) {
      var nity = [P(136, PAS_D + 10), P(g.w(1346) - 9, 1346)];
      W.czesc(64, new Sc(), [], 'detale').okucia = nity.concat(nity.map(lus)).map(function (c) { return {m: 'nit', c: c}; });
      W.obj('Nity ×4', obie(nity[1]), 4);
    }
    if (przod && maOkucie(o, 'oczko')) {
      var xo = D('pasek') ? 124 : 34, yo = (PAS_G + PAS_D) / 2;
      W.czesc(85, new Sc(), [], 'detale').okucia = [{m: 'oczko', c: P(-xo, yo)}, {m: 'oczko', c: P(xo, yo)}];
      W.obj('Oczka ×2', [P(xo, yo), P(-xo, yo)], 4);
    }
    if (przod && maOkucie(o, 'kolko-d')) {
      var xk = D('pasek') ? -88 : -96, tw = 25 * PX_NA_MM / 2, yk0 = PAS_D + 4 + 9 * PX_NA_MM;
      W.czesc(86, lamana([P(xk - tw, PAS_G + 6), P(xk + tw, PAS_G + 6), P(xk + tw, PAS_D + 8), P(xk - tw, PAS_D + 8)]).Z(), [{k: 'detalSteb', pk: [P(xk - tw + 5, PAS_G + 12), P(xk + tw - 5, PAS_G + 12)]}], 'detale');
      W.czesc(87, new Sc(), [], 'detale').okucia = [{m: 'kolko-d', c: P(xk, yk0)}, {m: 'kolko-d', c: P(xk, yk0 + 4 * PX_NA_MM)}];
      W.obj('Kółka D ×2 na taśmie', [P(xk, yk0 + 12)], 4);
    }
    // zapięcie
    if (przod && zap.rozporek) {
      W.obj('Rozporek, ' + (zap.zamek ? 'zamek' : 'guziki'), kotwyZamka(42, PAS_D + 30, 1450), 10);
      var mr = zap.typ === 'guziki' && guzikZapiecia(o);
      if (!D('pasek')) W.czesc(70, new Sc(), [], 'detale').guziki = [{c: P(0, (PAS_G + PAS_D) / 2), r: 7, m: mr ? mr.id : ''}];
    } else if ((zap.miejsce === 'przod') === przod && zap.typ !== 'brak') {
      var dolL = o.baza === 'spodnie' ? 1560 : g.hemDol - 3;
      if (zap.listwa) {
        W.obj(tekstZapiecia(zap, g.o) + ', listwa', kotwyGuzikow(zap.pozycje.filter(function (y) { return !(D('pasek') && y < PAS_D + 4); })), 10);
        W.czesc(65, new Sc(), [{k: 'szew', pk: [P(16, PAS_D), P(16, dolL)]}, {k: 'steb', pk: [P(-14, PAS_D), P(-14, dolL)]}], 'detale');
        var ml = zap.typ === 'guziki' && guzikZapiecia(o);
        W.czesc(70, new Sc(), [], 'detale').guziki = zap.pozycje.filter(function (y) { return !(D('pasek') && y < PAS_D + 4); }).map(function (y) { return {c: P(0, y), r: zap.typ === 'napy' ? 9 : 7, napa: zap.typ === 'napy', m: ml ? ml.id : ''}; });
      } else if (zap.typ === 'zamek-widoczny') {
        zamekWidoczny(W, PAS_G, zap.zy1 || PAS_G + 230, maOkucie(o, 'suwak'));
        W.obj('Zamek widoczny' + dlZamka(zap), kotwyZamka(0, PAS_D + 20, (zap.zy1 || PAS_G + 230) - 6), 10);
      } else if (zap.typ === 'zamek-kryty') {
        W.czesc(70, new Sc(), [{k: 'detalLinia', pk: [P(-9, zap.zy1), P(9, zap.zy1)]}], 'detale');
        W.obj('Zamek kryty' + dlZamka(zap), kotwyZamka(0, PAS_D + 20, zap.zy1 - 4), 10);
      }
    }
    return W;
  }

  // góra ubrania leży na sylwetce: punkt szyjny ramienia na linii karku croquis, a nie 12 px pod nią
  // (wszystkie części razem, więc długości i odstępy się nie zmieniają)
  var GORA_DY = -12;
  function przesun(W, dy) {
    var f = function (p) { return [p[0], p[1] + dy]; };
    W.k.forEach(function (c) {
      c.sc = mapuj(c.sc, f);
      c.linie = c.linie.map(function (l) { return l.pk ? {k: l.k, pk: l.pk.map(f)} : {k: l.k, sc: mapuj(l.sc, f)}; });
      c.guziki = c.guziki.map(function (b) { var r = {}; for (var k in b) r[k] = b[k]; r.c = f(b.c); return r; });
      if (c.okucia) c.okucia = c.okucia.map(function (b) { return {m: b.m, c: f(b.c), obr: b.obr}; });
    });
    W.ob.forEach(function (b) { b.kotwy = b.kotwy.map(f); });
    return W;
  }

  /* ---------- składanie: przycinanie linii i lista elementów ---------- */
  function zloz(W) {
    var kontury = W.k.filter(function (c) { return c.warstwa === 'kontur' && c.sc.s.length; });
    kontury.forEach(function (c) { c.w = wielokat(c.sc); });
    var el = [];
    // obrys sylwetki: gruba linia pod wszystkimi częściami; wypełnienia części zakrywają jej wewnętrzną połowę,
    // więc gruby zostaje tylko zewnętrzny brzeg ubrania, a krawędzie części w środku (rękaw, kołnierz, mankiet) są średnie
    kontury.forEach(function (c) { el.push({g: 'kontur', s: 'obrys', d: dTekst(c.sc)}); });
    var kol = W.k.slice().sort(function (a, b) { return a.z - b.z; });
    kol.forEach(function (c) {
      var det = c.warstwa === 'detale';
      // tk: część z tkaniny zasadniczej (wypełnienie wzorem): wszystkie części konturu, a z detali kieszenie, patki, pasek
      // i szlufki; bez zamka (70–72), klamry (83, 84) i guzików
      if (c.sc.s.length) el.push({g: det ? 'detale' : 'kontur', s: det ? 'detal' : 'kontur', d: dTekst(c.sc), tk: !det || c.z < 70 || c.z === 80 || c.z === 81});
      var wew = c.sc.s.length ? (c.w || wielokat(c.sc)) : null;
      var nad = det ? [] : kontury.filter(function (k) { return k.z > c.z; }).map(function (k) { return k.w; });
      c.linie.forEach(function (l) {
        var pk = pkL(l); if (!pk || pk.length < 2) return;
        var wyn = przytnij(pk, wew, nad);
        var gr = det ? 'detale' : l.k === 'steb' ? 'stebnowka' : l.k === 'krawedz' ? 'kontur' : 'szwy';
        var st = det ? (l.k === 'steb' || l.k === 'detalSteb' ? 'detalSteb' : l.k === 'detalCienki' ? 'detalCienki' : 'detalLinia') : l.k;
        if (!wyn.zmiana && l.sc) el.push({g: gr, s: st, d: dTekst(l.sc)});
        else wyn.linie.forEach(function (p) { if (dlugoscLamanej(p) > 3) el.push({g: gr, s: st, d: dTekst(lamana(p))}); });
      });
      (c.okucia || []).forEach(function (b) { var m = okucie(b.m); if (m) rysujOkucie(m, b.c, b.obr, el); });
      c.guziki.forEach(function (b) {
        var mg = b.m && okucie(b.m);
        if (mg) { rysujOkucie(mg, b.c, 0, el); return; }
        el.push({g: 'detale', s: 'detal', d: kolo(b.c, b.r)});
        if (b.napa) el.push({g: 'detale', s: 'detalLinia', d: kolo(b.c, b.r * 0.42)});
        else if (b.r >= 5.5) {
          var o2 = b.r * 0.33;
          el.push({g: 'detale', s: 'pelny', d: kolo(dod(b.c, [-o2, 0]), 1.25)});
          el.push({g: 'detale', s: 'pelny', d: kolo(dod(b.c, [o2, 0]), 1.25)});
        } else el.push({g: 'detale', s: 'pelny', d: kolo(b.c, 1.2)});
      });
    });
    // ramka widoku (do układu na kartce)
    var bb = [1e9, 1e9, -1e9, -1e9];
    W.k.forEach(function (c) {
      if (!c.sc.s.length) return;
      (c.w || wielokat(c.sc)).pk.forEach(function (p) { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); });
    });
    return {el: el, bb: bb, ob: W.ob};
  }
  function kolo(c, r, odwrotnie) {
    // odwrotnie: ten sam okrąg w drugą stronę (odbity w pionie), czyli otwór w konturze przy regule nonzero
    var k = 0.5523 * r, x = c[0], y = c[1], v = odwrotnie ? -1 : 1, rv = r * v, kv = k * v;
    return 'M ' + f1(x + r) + ' ' + f1(y) + ' C ' + [x + r, y + kv, x + k, y + rv, x, y + rv].map(f1).join(' ') + ' C ' + [x - k, y + rv, x - r, y + kv, x - r, y].map(f1).join(' ') +
      ' C ' + [x - r, y - kv, x - k, y - rv, x, y - rv].map(f1).join(' ') + ' C ' + [x + k, y - rv, x + r, y - kv, x + r, y].map(f1).join(' ') + ' Z';
  }

  /* ---------- okucia z modeli Sculty (okucia-dane.js) ---------- */
  // dodatki w kolejności listy w panelu; guzik zapięcia jest osobno (o.guzik)
  var DODATKI = ['nit', 'oczko', 'kolko-d', 'sprzaczka', 'suwak'];
  var PX_NA_MM = 1 / (CM_NA_PX * 10); // okucie w prawdziwej skali rysunku
  function okucie(id) { return root.Okucia && id ? root.Okucia.wez(id) : null; }
  function poleW(pk) { var a = 0; for (var i = 0; i < pk.length; i++) { var p = pk[i], q = pk[(i + 1) % pk.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // elementy rysunku okucia: kontur z otworami (otwory odwrócone, więc przez oczko i kółko D widać tkaninę i jej wzór), linie, kropki dziurek
  function rysujOkucie(m, c, obr, el) {
    var a = (obr || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), sr = m.srodek || [0, 0];
    function T(p) { var x = (p[0] - sr[0]) * PX_NA_MM, y = (p[1] - sr[1]) * PX_NA_MM; return [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca]; }
    function wiel(pk, znak) { var t = pk.map(T); if (poleW(t) * znak < 0) t.reverse(); return dTekst(lamana(t).Z()); }
    m.rys.forEach(function (e) {
      var d;
      if (e.o) { d = kolo(T(e.o), e.o[2] * PX_NA_MM); (e.d || []).forEach(function (h) { d += ' ' + kolo(T(h), h[2] * PX_NA_MM, true); }); }
      else if (e.w) { d = wiel(e.w, 1); (e.d || []).forEach(function (h) { d += ' ' + wiel(h, -1); }); }
      else d = dTekst(lamana(e.l.map(T)));
      el.push({g: 'detale', s: e.s, d: d});
    });
  }

  /* ---------- sylwetka (croquis) z generatora sylwetki, przód ---------- */
  var CROQUIS_Z = 'M1240 230C1265.9 230 1296.6 228.7 1316 245.8C1337.3 264.6 1343.1 296.9 1347.7 325C1352.8 356.3 1348.6 388.6 1344.5 420C1341.1 445.9 1335.1 471.7 1325.5 496C1319 512.3 1306.5 525.5 1297 540.3C1294.9 550.9 1291.3 561.2 1290.7 572C1289.7 589.9 1284.3 609.7 1292.2 625.8C1300.5 642.6 1317.7 654.9 1335 662.2C1362.8 673.9 1394.1 674.9 1423.6 681.2C1446.9 686.1 1471.4 686.7 1493.3 695.9C1508.3 702.1 1525.1 711.3 1531.3 726.3C1546.2 762.3 1548.4 802.4 1553.5 841C1560 891.4 1561.6 942.3 1566.1 993C1571.1 1049.2 1575.3 1105.6 1582 1161.8C1588 1212.6 1599.5 1262.7 1604.1 1313.7C1611.1 1390 1610.8 1466.8 1616.8 1543.2C1619.2 1573.8 1627.7 1603.8 1629.5 1634.4C1631.4 1668.1 1632.4 1702.2 1627.9 1735.7C1624.9 1757.9 1621.2 1782.2 1607.3 1799.8C1602.3 1806.2 1588 1797.3 1585.1 1789.7C1575.4 1764.2 1576.1 1735.8 1572.5 1708.7C1568.7 1680.6 1564.1 1652.6 1563 1624.3C1562 1599.5 1568.1 1574.7 1566.1 1550C1560.7 1482.2 1549.1 1415 1540.8 1347.4C1533.2 1285.6 1525.8 1223.7 1518.6 1161.8C1512.1 1105.5 1507.2 1049.1 1499.6 993C1494.6 955.6 1490 918 1480.6 881.5C1477.7 870.2 1469 861.3 1463.2 851.2C1461.1 870.3 1459.2 889.4 1456.9 908.6C1454.4 928.8 1453.6 949.4 1449 969.3C1440.4 1005.9 1426.9 1041.1 1417.3 1077.4C1410 1105.2 1397.4 1132.9 1398.3 1161.8C1399.6 1202 1411.1 1241.7 1423.6 1279.9C1439.7 1328.7 1472.6 1371.6 1483.8 1421.7C1493.1 1463.4 1486.3 1507.3 1483.8 1550C1479.9 1617.7 1471.6 1685.1 1464.8 1752.6C1456.8 1831.4 1450.3 1910.4 1439.5 1988.9C1428.6 2068 1406.4 2145.6 1399.9 2225.2C1395.3 2281.3 1405 2337.7 1406.2 2394C1407.1 2433.4 1408.4 2472.8 1406.2 2512.2C1401.5 2596.7 1393.2 2681 1385.7 2765.4C1377.4 2857.7 1364.4 2949.7 1358.7 3042.2C1357.5 3062.5 1362.2 3082.8 1365.1 3103C1368.6 3127.8 1376.8 3152.1 1377.7 3177.2C1378.4 3194.3 1378.6 3213.2 1369.8 3227.9C1364.6 3236.5 1351.4 3237.4 1341.3 3238C1330.5 3238.6 1316.3 3239.8 1309.7 3231.2C1300.5 3219.5 1301.6 3202.2 1301.7 3187.4C1302.1 3153.5 1311.5 3120 1311.2 3086.1C1311 3057.7 1301.7 3030 1300.2 3001.7C1296.4 2934.2 1297.8 2866.6 1295.4 2799.1C1292.6 2720.3 1285.8 2641.6 1284.3 2562.8C1283.1 2495.3 1286.9 2427.8 1287.5 2360.2C1287.9 2315.2 1288.9 2270.2 1287.5 2225.2C1284.7 2135.1 1280.1 2045.1 1274.8 1955.1C1270.6 1881.9 1265.8 1808.7 1259 1735.7C1254.2 1684.9 1246.3 1634.4 1240 1583.8C1233.7 1634.4 1225.8 1684.9 1221 1735.7C1214.2 1808.7 1209.4 1881.9 1205.2 1955.1C1199.9 2045.1 1195.3 2135.1 1192.5 2225.2C1191.1 2270.2 1192.1 2315.2 1192.5 2360.2C1193.1 2427.8 1196.9 2495.3 1195.7 2562.8C1194.2 2641.6 1187.4 2720.3 1184.6 2799.1C1182.2 2866.6 1183.6 2934.2 1179.8 3001.7C1178.3 3030 1169 3057.7 1168.8 3086.1C1168.5 3120 1177.9 3153.5 1178.3 3187.4C1178.4 3202.2 1179.5 3219.5 1170.3 3231.2C1163.7 3239.8 1149.5 3238.6 1138.7 3238C1128.6 3237.4 1115.4 3236.5 1110.2 3227.9C1101.4 3213.2 1101.6 3194.3 1102.3 3177.2C1103.2 3152.1 1111.4 3127.8 1114.9 3103C1117.8 3082.8 1122.5 3062.5 1121.3 3042.2C1115.6 2949.7 1102.6 2857.7 1094.3 2765.4C1086.8 2681 1078.5 2596.7 1073.8 2512.2C1071.6 2472.8 1072.9 2433.4 1073.8 2394C1075 2337.7 1084.7 2281.3 1080.1 2225.2C1073.6 2145.6 1051.4 2068 1040.5 1988.9C1029.7 1910.4 1023.2 1831.4 1015.2 1752.6C1008.4 1685.1 1000.1 1617.7 996.2 1550C993.7 1507.3 986.9 1463.4 996.2 1421.7C1007.4 1371.6 1040.3 1328.7 1056.4 1279.9C1068.9 1241.7 1080.4 1202 1081.7 1161.8C1082.6 1132.9 1070 1105.2 1062.7 1077.4C1053.1 1041.1 1039.6 1005.9 1031 969.3C1026.4 949.4 1025.6 928.8 1023.1 908.6C1020.8 889.4 1018.9 870.3 1016.8 851.2C1011 861.3 1002.3 870.2 999.4 881.5C990 918 985.4 955.6 980.4 993C972.8 1049.1 967.9 1105.5 961.4 1161.8C954.2 1223.7 946.8 1285.6 939.2 1347.4C930.9 1415 919.3 1482.2 913.9 1550C911.9 1574.7 918 1599.5 917 1624.3C915.9 1652.6 911.3 1680.6 907.5 1708.7C903.9 1735.8 904.6 1764.2 894.9 1789.7C892 1797.3 877.7 1806.2 872.7 1799.8C858.8 1782.2 855.1 1757.9 852.1 1735.7C847.6 1702.2 848.6 1668.1 850.5 1634.4C852.3 1603.8 860.8 1573.8 863.2 1543.2C869.2 1466.8 868.9 1390 875.9 1313.7C880.5 1262.7 892 1212.6 898 1161.8C904.7 1105.6 908.9 1049.2 913.9 993C918.4 942.3 920 891.4 926.5 841C931.6 802.4 933.8 762.3 948.7 726.3C954.9 711.3 971.7 702.1 986.7 695.9C1008.6 686.7 1033.1 686.1 1056.4 681.2C1085.9 674.9 1117.2 673.9 1145 662.2C1162.3 654.9 1179.5 642.6 1187.8 625.8C1195.7 609.7 1190.3 589.9 1189.3 572C1188.7 561.2 1185.1 550.9 1183 540.3C1173.5 525.5 1161 512.3 1154.5 496C1144.9 471.7 1138.9 445.9 1135.5 420C1131.4 388.6 1127.2 356.3 1132.3 325C1136.9 296.9 1142.7 264.6 1164 245.8C1183.4 228.7 1214.1 230 1240 230Z';
  var CROQUIS_D = 'M1183 540.3C1202 548.7 1219.2 565.6 1240 565.6C1260.8 565.6 1278 548.7 1297 540.3 M1252.7 702.6C1271.7 697.1 1289.9 687.6 1309.7 685.9C1330.8 684.2 1351.9 690.3 1373 692.5 M1227.3 702.6C1208.3 697.1 1190.1 687.6 1170.3 685.9C1149.2 684.2 1128.1 690.3 1107 692.5 M1439.5 881.5C1434.7 913.1 1440.1 947.9 1425.2 976.1C1413.9 997.7 1390.6 1015.3 1366.7 1020C1344.9 1024.2 1320.9 1013.3 1303.3 999.7C1288 987.9 1284.3 965.9 1274.8 949.1 M1040.5 881.5C1045.3 913.1 1039.9 947.9 1054.8 976.1C1066.1 997.7 1089.4 1015.3 1113.3 1020C1135.1 1024.2 1159.1 1013.3 1176.7 999.7C1192 987.9 1195.7 965.9 1205.2 949.1 M1240 1212.4C1240 1219.1 1240 1225.9 1240 1232.7 M1430 1462.2C1401.5 1483.6 1374.5 1507.2 1344.5 1526.4C1321.5 1541 1295.9 1551.1 1271.7 1563.5 M1050 1462.2C1078.5 1483.6 1105.5 1507.2 1135.5 1526.4C1158.5 1541 1184.1 1551.1 1208.3 1563.5 M1312.8 2259C1323.4 2265.7 1332 2279.2 1344.5 2279.2C1357 2279.2 1365.6 2265.7 1376.2 2259 M1167.2 2259C1156.6 2265.7 1148 2279.2 1135.5 2279.2C1123 2279.2 1114.4 2265.7 1103.8 2259';
  var CROQUIS_BB = [OS - 330, 225, OS + 330, 3330];

  /* ---------- scena na kartce A4 ---------- */
  var STYL = {
    // hierarchia jak w tech packu: sylwetka (obrys 10 → widać ok. 7) > krawędzie części (4) > szwy (2,6) > stębnówka i fałdy
    obrys: {s: '#000', w: 10, c: 'round', j: 'round'},
    kontur: {f: '#fff', s: '#000', w: 4, j: 'round'},
    krawedz: {s: '#000', w: 4, c: 'round', j: 'round'},
    szew: {s: '#000', w: 2.6, c: 'round', j: 'round'},
    falda: {s: '#000', w: 1.8, c: 'round', j: 'round'},
    steb: {s: '#000', w: 2, dash: [10, 7], c: 'butt', j: 'round'},
    detal: {f: '#fff', s: '#000', w: 3, j: 'round'},
    detalLinia: {s: '#000', w: 2.4, c: 'round', j: 'round'},
    detalCienki: {s: '#000', w: 1.6, c: 'butt'},
    detalSteb: {s: '#000', w: 2, dash: [8, 6], c: 'butt', j: 'round'},
    pelny: {f: '#000'},
    croquis: {s: '#000', w: 3, o: 0.2, j: 'round', c: 'round'},
    os: {s: '#000', w: 2, dash: [36, 10, 6, 10], c: 'butt'}
  };
  var WARSTWY = [['croquis', 'Sylwetka'], ['kontur', 'Kontur'], ['szwy', 'Szwy'], ['stebnowka', 'Stębnówka'], ['detale', 'Detale'], ['os', 'Oś symetrii'], ['opisy', 'Podpisy']];

  // u: {widok: 'oba'|'przod'|'tyl', warstwy: {croquis: bool, ...}}
  function scena(opcje, u) {
    var o = popraw(opcje);
    u = u || {};
    var warstwy = u.warstwy || {kontur: true, szwy: true, stebnowka: true, detale: true, opisy: true};
    var g = geometria(o), zap = planZapiecia(g);
    var strony = u.widok === 'przod' ? ['przod'] : u.widok === 'tyl' ? ['tyl'] : ['przod', 'tyl'];
    var widoki = strony.map(function (s) {
      var r = zloz(g.gora ? przesun(widokGora(g, s, zap), GORA_DY) : widokDol(g, s, zap)); r.strona = s; return r;
    });
    var pom = punktyPomiaru(g, zap);
    widoki.forEach(function (v) { v.pom = pom.filter(function (p) { return p.strona === v.strona; }); });
    var sc = uloz(widoki, warstwy);
    sc.opcje = o; sc.zap = zap; sc.pomiary = pom;
    return sc;
  }

  // układ widoków na kartce (wspólny dla rysunku z części i własnego rysunku z FlatSciezki.scena):
  // widoki [{strona, el, bb, ob, pom}] w jednostkach kartki z osią x = OS; dopisuje każdemu tx, ty, k, podpisY, cx.
  // u: warstwy albo {warstwy}; bez nich kontur, szwy, stębnówka, detale i podpisy
  function uloz(widoki, u) {
    var warstwy = u && typeof u.warstwy === 'object' && u.warstwy ? u.warstwy : u && typeof u === 'object' && !('widok' in u) && !('warstwy' in u) ? u : null;
    if (!warstwy) warstwy = {kontur: true, szwy: true, stebnowka: true, detale: true, opisy: true};
    // układ na kartce: jeden widok w skali 1:1 na osi sylwetki, dwa obok siebie
    var M = 120, ODST = 150, PODPIS = warstwy.opisy ? 120 : 0;
    var bb = [1e9, 1e9, -1e9, -1e9];
    widoki.forEach(function (v) { bb = [Math.min(bb[0], v.bb[0]), Math.min(bb[1], v.bb[1]), Math.max(bb[2], v.bb[2]), Math.max(bb[3], v.bb[3])]; });
    if (warstwy.croquis) bb = [Math.min(bb[0], CROQUIS_BB[0]), Math.min(bb[1], CROQUIS_BB[1]), Math.max(bb[2], CROQUIS_BB[2]), Math.max(bb[3], CROQUIS_BB[3])];
    var polS = Math.max(OS - bb[0], bb[2] - OS) + 10, wys = bb[3] - bb[1] + 20;
    var n = widoki.length, dostW = (STRONA_W - 2 * M - (n - 1) * ODST) / n, dostH = STRONA_H - 2 * M - PODPIS;
    var k = Math.min(1, dostW / (2 * polS), dostH / wys);
    widoki.forEach(function (v, i) {
      var cx = n === 1 ? OS : M + dostW / 2 + i * (dostW + ODST);
      if (n === 1 && k === 1) { v.tx = 0; v.ty = 0; }
      else { v.tx = cx - OS * k; v.ty = M + (dostH - wys * k) / 2 - (bb[1] - 10) * k; }
      v.k = k;
      v.podpisY = Math.min(STRONA_H - 60, v.ty + (bb[3] + 10) * k + 80);
      v.cx = v.tx + OS * k;
    });
    return {widoki: widoki, warstwy: warstwy, k: k, W: STRONA_W, H: STRONA_H};
  }

  // linie w zmniejszonym widoku tylko trochę cieńsze (czytelność)
  function grubosc(styl, k) { return styl.w / Math.pow(k, 0.5); }
  var PODPISY = {przod: 'przód', tyl: 'tył'};

  // opc.wzor: {id, defs}: wzór tkaniny jako <pattern> w <defs> (w jednostkach widoku); części z tkaniny (tk) mają fill="url(#id)"
  function svg(sc, opc) {
    opc = opc || {};
    var w = sc.warstwy, out = [], wz = opc.wzor && opc.wzor.id && opc.wzor.defs ? opc.wzor : null;
    out.push('<svg xmlns="http://www.w3.org/2000/svg"' + (wz ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : '') + ' xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="210mm" height="297mm" viewBox="0 0 2480 3508">');
    out.push('<title>' + esc(opc.tytul || opis(sc.opcje)) + '</title>');
    if (wz) out.push('<defs>' + wz.defs + '</defs>');
    function atr(st, k, tk) {
      var s = STYL[st], a = [];
      a.push('fill="' + (tk && wz && s.f ? 'url(#' + wz.id + ')' : s.f || 'none') + '"');
      if (s.s) a.push('stroke="' + s.s + '" stroke-width="' + f1(grubosc(s, k)) + '"');
      if (s.dash) a.push('stroke-dasharray="' + s.dash.map(function (v) { return f1(v / Math.pow(k, 0.5)); }).join(' ') + '"');
      if (s.c) a.push('stroke-linecap="' + s.c + '"');
      if (s.j) a.push('stroke-linejoin="' + s.j + '"');
      if (s.o) a.push('stroke-opacity="' + s.o + '"');
      return a.join(' ');
    }
    function grupa(id, nazwa, tresc) {
      out.push('<g id="' + id + '" inkscape:groupmode="layer" inkscape:label="' + nazwa + '">');
      tresc(); out.push('</g>');
    }
    function tr(v) { return v.tx || v.ty || v.k !== 1 ? ' transform="translate(' + f1(v.tx) + ' ' + f1(v.ty) + ') scale(' + (Math.round(v.k * 10000) / 10000) + ')"' : ''; }
    if (w.croquis) grupa('sylwetka', 'Sylwetka', function () {
      sc.widoki.forEach(function (v) {
        out.push('<g' + tr(v) + '><path d="' + CROQUIS_Z + '" ' + atr('croquis', v.k) + '/>' + (v.strona === 'przod' ? '<path d="' + CROQUIS_D + '" ' + atr('croquis', v.k) + '/>' : '') + '</g>');
      });
    });
    [['kontur', 'Kontur'], ['szwy', 'Szwy'], ['stebnowka', 'Stębnówka'], ['detale', 'Detale']].forEach(function (gr) {
      if (!w[gr[0]]) return;
      grupa(gr[0], gr[1], function () {
        sc.widoki.forEach(function (v) {
          out.push('<g' + tr(v) + '>');
          v.el.forEach(function (e) { if (e.g === gr[0]) out.push('<path d="' + e.d + '" ' + atr(e.s, v.k, e.tk) + '/>'); });
          out.push('</g>');
        });
      });
    });
    if (w.os) grupa('os', 'Oś symetrii', function () {
      sc.widoki.forEach(function (v) {
        out.push('<g' + tr(v) + '><path d="M ' + OS + ' ' + f1(v.bb[1] - 60) + ' L ' + OS + ' ' + f1(v.bb[3] + 60) + '" ' + atr('os', v.k) + '/></g>');
      });
    });
    if (w.opisy) grupa('podpisy', 'Podpisy', function () {
      sc.widoki.forEach(function (v) {
        out.push('<text x="' + f1(v.cx) + '" y="' + f1(v.podpisY) + '" text-anchor="middle" font-family="Jost, Helvetica, Arial, sans-serif" font-size="46" fill="#000">' + PODPISY[v.strona] + '</text>');
      });
    });
    out.push('</svg>');
    return out.join('\n');
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  // rysowanie na płótnie (PNG): ctx w układzie kartki 2480 × 3508; opc.mnoznik pocienia linie
  // opc.wzor: {plotno (raster raportu), u (jednostek widoku na piksel rastra), obr (stopnie)}: części z tkaniny (tk) wypełnia wzór
  // zaczepiony na osi sylwetki (x = OS, y = 0) w układzie widoku, więc przód i tył mają ten sam wzór w tym samym miejscu
  function rysujNaPlotnie(ctx, sc, opc) {
    opc = opc || {};
    var w = sc.warstwy, mnz = opc.mnoznik || 1, wz = opc.wzor && opc.wzor.plotno && opc.wzor.u > 0 ? opc.wzor : null, wzorzec = null;
    function maluj(d, st, k, tk) {
      var s = STYL[st], p = new Path2D(d);
      if (s.f && tk && wz) {
        if (!wzorzec) wzorzec = ctx.createPattern(wz.plotno, 'repeat');
        ctx.fillStyle = s.f; ctx.fill(p);
        ctx.save(); ctx.clip(p); ctx.translate(OS, 0); ctx.rotate((wz.obr || 0) * Math.PI / 180); ctx.scale(wz.u, wz.u);
        var z = 2 * Math.max(STRONA_W, STRONA_H) / wz.u;
        ctx.fillStyle = wzorzec || s.f; ctx.fillRect(-z, -z, 2 * z, 2 * z); ctx.restore();
      } else if (s.f) { ctx.fillStyle = s.f; ctx.fill(p); }
      if (s.s) {
        ctx.globalAlpha = s.o || 1;
        // opc.kreska: stała grubość (px na jednostkę STYL.w niezależnie od skali widoku), np. na karcie technicznej
        ctx.strokeStyle = s.s; ctx.lineWidth = opc.kreska ? s.w * opc.kreska / k : grubosc(s, k) * mnz;
        ctx.setLineDash(s.dash ? s.dash.map(function (v) { return opc.kreska ? v * opc.przerwa / k : v / Math.pow(k, 0.5) * mnz; }) : []);
        ctx.lineCap = s.c || 'butt'; ctx.lineJoin = s.j || 'miter';
        ctx.stroke(p); ctx.globalAlpha = 1;
      }
    }
    function wWidoku(v, f) { ctx.save(); ctx.translate(v.tx, v.ty); ctx.scale(v.k, v.k); f(); ctx.restore(); }
    if (w.croquis) sc.widoki.forEach(function (v) { wWidoku(v, function () { maluj(CROQUIS_Z, 'croquis', v.k); if (v.strona === 'przod') maluj(CROQUIS_D, 'croquis', v.k); }); });
    ['kontur', 'szwy', 'stebnowka', 'detale'].forEach(function (gr) {
      if (!w[gr]) return;
      sc.widoki.forEach(function (v) { wWidoku(v, function () { v.el.forEach(function (e) { if (e.g === gr) maluj(e.d, e.s, v.k, e.tk); }); }); });
    });
    if (w.os) sc.widoki.forEach(function (v) { wWidoku(v, function () { maluj('M ' + OS + ' ' + (v.bb[1] - 60) + ' L ' + OS + ' ' + (v.bb[3] + 60), 'os', v.k); }); });
    if (w.opisy) {
      ctx.fillStyle = '#000'; ctx.textAlign = 'center'; ctx.font = '46px Jost, Helvetica, Arial, sans-serif';
      sc.widoki.forEach(function (v) { ctx.fillText(PODPISY[v.strona], v.cx, v.podpisY); });
    }
  }

  /* ---------- opis, materiały, tabela wymiarów ---------- */
  function nazwa(lista, v) { for (var i = 0; i < lista.length; i++) if (lista[i][0] === v) return lista[i][1]; return v; }
  function opis(opcje) {
    var o = popraw(opcje), cz = [];
    var B = {top: 'Top', koszula: 'Koszula', sukienka: 'Sukienka', spodnica: 'Spódnica', spodnie: 'Spodnie', zakiet: 'Żakiet'}[o.baza];
    var zen = o.baza === 'sukienka' || o.baza === 'koszula';
    // długość jako przymiotnik zgodny z rodzajem albo opis („do bioder”), nigdy nazwa innego ubrania
    var DLG = {krotka: zen ? 'krótka' : 'krótki', krotki: 'krótki', biodra: 'do bioder', tunika: 'za biodra', dlugi: 'długi', plaszcz: 'do kolan'};
    var dlg = DLG[o.dlugosc] || nazwa(OPCJE.dlugosc[o.baza], o.dlugosc).toLowerCase();
    var REK = {prosty: 'prosty', bufka: 'z bufką', dzwon: 'rozszerzany (dzwon)', biskupi: 'biskupi'};
    // dekolt i mankiet zawsze z rzeczownikiem („dekolt w łódkę”, „z mankietem koszulowym”), nie sam przymiotnik
    var DEK = {okragly: 'okrągły dekolt', lodka: 'dekolt w łódkę', serek: 'dekolt w serek', karo: 'dekolt karo', golf: 'golf', stojka: 'stójka',
      koszulowy: 'kołnierz koszulowy', bebe: 'kołnierz bebe', klapy: 'kołnierz z klapami'};
    var MANK = {podwiniecie: 'podwiniętym mankietem', koszulowy: 'mankietem koszulowym', sciagacz: 'ściągaczem', falbanka: 'falbanką'};
    if (o.baza === 'spodnie') cz.push(B + ' ' + ({szorty: 'krótkie (szorty)', bermudy: 'do kolan (bermudy)', siedem: '7/8', dlugie: 'długie'}[o.dlugosc] || dlg) +
      ', nogawka ' + nazwa(OPCJE.nogawka, o.nogawka).toLowerCase());
    else if (o.baza === 'spodnica') cz.push(B + ' ' + ({olowkowa: 'ołówkowa', trapezowa: 'trapezowa', rozkloszowana: 'rozkloszowana'})[o.dol] + ', ' + dlg);
    else {
      var kr = ({dopasowany: zen ? 'dopasowana' : 'dopasowany', prosty: zen ? 'prosta' : 'prosty', luzny: zen ? 'luźna' : 'luźny'})[o.kroj];
      var s = B + ' ' + kr + ', ' + dlg;
      if (o.baza === 'sukienka') s += ', dół ' + nazwa(OPCJE.dol, o.dol).toLowerCase();
      cz.push(s);
      cz.push(DEK[o.dekolt] || nazwa(OPCJE.dekolt, o.dekolt).toLowerCase());
      if (o.rekawDl === 'brak') cz.push('bez rękawów');
      else {
        var rk = 'rękaw ' + nazwa(OPCJE.rekawDl, o.rekawDl).toLowerCase() + ' ' + (REK[o.rekawRodzaj] || nazwa(OPCJE.rekawRodzaj, o.rekawRodzaj).toLowerCase());
        var mk = MANK[o.mankiet];
        // „z bufką i mankietem koszulowym”, „prosty ze ściągaczem”
        if (mk) rk += o.rekawRodzaj === 'bufka' ? ' i ' + mk : (mk.charAt(0) === 'ś' ? ' ze ' : ' z ') + mk;
        cz.push(rk);
      }
    }
    return cz.join(', ');
  }
  function materialy(opcje) {
    var o = popraw(opcje), g = geometria(o), z = planZapiecia(g), m = [];
    var D = function (v) { return ma(o.detale, v); }, K = function (v) { return ma(o.kieszenie, v); };
    var rek = g.gora && o.rekawDl !== 'brak';
    m.push({n: 'Tkanina zasadnicza', i: ''});
    if (o.baza === 'zakiet') m.push({n: 'Podszewka', i: ''});
    var fl = [];
    if (g.gora && (o.dekolt === 'koszulowy' || o.dekolt === 'stojka' || o.dekolt === 'bebe' || o.dekolt === 'klapy')) fl.push('kołnierz');
    if (rek && o.mankiet === 'koszulowy') fl.push('mankiety');
    if (z.listwa && g.gora) fl.push('listwa');
    if (o.baza === 'zakiet') fl.push('przody');
    if (!g.gora) fl.push('pasek');
    if (g.gora && (o.dekolt === 'okragly' || o.dekolt === 'serek' || o.dekolt === 'karo' || o.dekolt === 'lodka')) fl.push('odszycie dekoltu');
    if (fl.length) m.push({n: 'Flizelina', i: fl.join(', ')});
    var mg = guzikZapiecia(o);
    if (z.typ === 'guziki' && z.guziki) {
      // guzik z biblioteki okuć: rodzaj i prawdziwa średnica zamiast przybliżenia
      var mm = mg ? mg.mn + ', ' + mg.rozmiar : guzikMm(g);
      m.push({n: 'Guziki ×' + z.guziki, i: (z.rozporek ? 'rozporek i pasek, ' : g.gora ? (o.miejsce === 'przod' ? 'przód, ' : 'tył, ') : '') + mm});
    }
    if (z.rozporek && z.typ !== 'guziki') m.push({n: 'Guzik ×1', i: 'pasek, ok. 17 mm'});
    if (o.dekolt === 'koszulowy' && g.gora) m.push({n: 'Guzik ×1', i: 'stójka kołnierza, ok. 9 mm'});
    if (rek && o.mankiet === 'koszulowy') m.push({n: 'Guziki ×2', i: 'mankiety, ok. 9 mm'});
    if (o.baza === 'zakiet' && o.rekawDl === 'dlugi' && o.mankiet === 'brak') m.push({n: 'Guziki ×6', i: 'rękawy, ok. 15 mm'});
    if (!g.gora && K('patki') && !K('tylne')) m.push({n: 'Guziki ×2', i: 'kieszenie tylne, ok. 12 mm'});
    if (z.typ === 'napy' && z.napy) m.push({n: 'Napy ×' + z.napy, i: g.gora ? (o.miejsce === 'przod' ? 'przód' : 'tył') : ''});
    if (z.zamek) {
      if (z.rozporek) m.push({n: 'Zamek spodniowy ' + z.zamek + ' cm', i: 'rozporek'});
      else if (z.typ === 'zamek-kryty') m.push({n: 'Zamek kryty ' + z.zamek + ' cm', i: o.miejsce === 'przod' ? 'przód' : 'tył'});
      else m.push({n: (z.rozdzielczy ? 'Zamek rozdzielczy ' : 'Zamek widoczny, metalowy ') + z.zamek + ' cm', i: (o.miejsce === 'przod' ? 'przód' : 'tył') +
        (maOkucie(o, 'suwak') ? ', ' + okucie('suwak').mn.toLocaleLowerCase('pl') + ', ' + okucie('suwak').rozmiar : '')});
    }
    var sci = [];
    if (g.gora && o.dekolt === 'golf') sci.push('golf');
    if (rek && o.mankiet === 'sciagacz') sci.push('mankiety');
    if (sci.length) m.push({n: 'Dzianina ściągaczowa', i: sci.join(', ')});
    if (rek && o.rekawRodzaj === 'biskupi' && o.mankiet === 'brak') m.push({n: 'Guma 1 cm', i: 'dół rękawów'});
    if (K('ciete') || K('patki') || (K('piersiowa') && o.baza === 'zakiet')) m.push({n: 'Podszewka kieszeniowa', i: ''});
    if (D('pasek')) m.push(maOkucie(o, 'sprzaczka') ? {n: 'Sprzączka paska ×1', i: 'pasek' + (!g.gora ? ', szlufki' : '') + ', ' + okucie('sprzaczka').rozmiar}
      : {n: 'Klamra ×1', i: 'pasek' + (!g.gora ? ', szlufki' : '')});
    if (!g.gora && maOkucie(o, 'nit') && K('ciete')) m.push({n: okucie('nit').mn + ' ×4', i: 'kieszenie cięte, ' + okucie('nit').rozmiar});
    if (!g.gora && maOkucie(o, 'oczko')) m.push({n: okucie('oczko').mn + ' ×2', i: 'pasek, ' + okucie('oczko').rozmiar});
    if (!g.gora && maOkucie(o, 'kolko-d')) m.push({n: okucie('kolko-d').mn + ' ×2', i: 'taśma z boku paska, ' + okucie('kolko-d').rozmiar});
    m.push({n: 'Nici do szycia', i: ''});
    m.push({n: 'Nici do stębnowania', i: ''});
    return m;
  }
  // punkty pomiaru (POM) na karcie: odcinki w układzie części (góra ubrania przed przesunięciem o GORA_DY),
  // kolejność = litery A, B, C… w tabeli; strona mówi, na którym widoku leży odcinek
  function punktyPomiaru(g, zap) {
    var o = g.o, r = [];
    function dodaj(n, strona, a, b) { r.push({n: n, strona: strona, a: a, b: b}); }
    function wszerz(n, strona, y) { var w = g.w(y); dodaj(n, strona, P(-w, y), P(w, y)); }
    if (g.gora) {
      var rk = rekawG(g), hx = dx(g.hps);
      dodaj('Długość całkowita od ramienia', 'tyl', g.hps, P(hx, g.hemDol + g.hR));
      wszerz('Szerokość w biuście', 'przod', g.U[1] + 28);
      if (g.hemBok > TALIA + 40) wszerz('Szerokość w talii', 'przod', TALIA);
      wszerz('Szerokość dołu', 'przod', g.hemBok - 24);
      dodaj('Szerokość ramion', 'tyl', lus(g.S), g.S);
      var yP = g.hps[1] + 150, xp = xNaY(splaszcz(new Sc(g.S).C(g.c1, g.c2, g.U), 3)[0], yP);
      dodaj('Szerokość pleców', 'tyl', P(-xp, yP), P(xp, yP));
      if (rk) {
        dodaj('Długość rękawa', 'tyl', g.S, rk.hC ? dod(rk.Eo, mn(rk.d, rk.hC)) : rk.Eo);
        dodaj('Szerokość rękawa w bicepsie', 'przod', lus(dod(g.U, mn(rk.d, 28))), lus(dod(rk.Bo, mn(rk.d, 28))));
        var e = dod(rk.E, mn(rk.d, rk.hC ? rk.hC - 12 : -12)), hw = o.mankiet === 'sciagacz' ? rk.hw - 5 : rk.hw;
        dodaj('Szerokość dołu rękawa', 'przod', lus(od(e, mn(rk.n, hw))), lus(dod(e, mn(rk.n, hw))));
      }
      if (o.dekolt !== 'golf' && o.dekolt !== 'stojka') dodaj('Głębokość dekoltu przodu', 'przod', P(0, g.hps[1]), P(0, o.dekolt === 'klapy' && g.zak ? 1119 : g.dek.cf));
      dodaj('Szerokość dekoltu', 'tyl', lus(g.hps), g.hps);
      if (o.baza === 'sukienka') { var xt = g.w(TALIA) * 0.55; dodaj('Długość od talii', 'tyl', P(xt, TALIA), P(xt, g.hemDol + g.hR)); }
    } else if (o.baza === 'spodnica') {
      dodaj('Obwód pasa (½)', 'przod', P(-202, PAS_G + 12), P(202, PAS_G + 12));
      wszerz('Obwód bioder (½), 20 cm od pasa', 'przod', BIODRA);
      dodaj('Długość od pasa', 'tyl', P(60, PAS_G), P(60, g.hemDol + g.hR));
      wszerz('Szerokość dołu', 'przod', g.hemBok - 24);
      dodaj('Wysokość paska', 'tyl', P(150, PAS_G), P(150, PAS_D));
      if (zap.zamek) dodaj('Długość zamka', zap.miejsce, P(-30, zap.zy0), P(-30, zap.zy1));
    } else {
      var wn = splaszcz(g.wnetrze, 4)[0].slice().reverse(), xw = function (y) { return xNaY(wn, y); };
      dodaj('Obwód pasa (½)', 'przod', P(-202, PAS_G + 12), P(202, PAS_G + 12));
      wszerz('Obwód bioder (½)', 'przod', BIODRA);
      var xb = Math.max(278, dx(g.nogaZ)) + 34;
      dodaj('Długość boku', 'tyl', P(xb, PAS_G), P(xb, g.hemDol));
      dodaj('Długość wewnętrzna nogawki', 'przod', lus(P(6, KROK + 8)), lus(g.nogaW));
      dodaj('Krok przodu', 'przod', P(14, PAS_G), P(14, KROK));
      dodaj('Krok tyłu', 'tyl', P(-14, PAS_G), P(-14, KROK));
      var yU = KROK + 40;
      dodaj('Szerokość uda', 'przod', P(xw(yU), yU), P(g.w(yU), yU));
      if (g.hemDol > 2330) dodaj('Szerokość w kolanie', 'przod', P(xw(2220), 2220), P(g.w(2220), 2220));
      var yD = g.hemDol - 30;
      dodaj('Szerokość dołu nogawki', 'przod', P(xw(yD), yD), P(g.w(yD), yD));
      dodaj('Wysokość paska', 'tyl', P(150, PAS_G), P(150, PAS_D));
    }
    var dy = g.gora ? GORA_DY : 0;
    r.forEach(function (p, i) { p.lit = String.fromCharCode(65 + i); p.a = [p.a[0], p.a[1] + dy]; p.b = [p.b[0], p.b[1] + dy]; });
    return r;
  }
  // nazwy punktów pomiaru w kolejności liter (tabela na karcie)
  function pomiary(opcje) {
    var o = popraw(opcje), g = geometria(o);
    return punktyPomiaru(g, planZapiecia(g)).map(function (p) { return p.n; });
  }

  root.RysunekCzesci = {
    OPCJE: OPCJE, WARSTWY: WARSTWY, domyslne: domyslne, popraw: popraw, dostepne: dostepne,
    scena: scena, uloz: uloz, svg: svg, rysujNaPlotnie: rysujNaPlotnie, opis: opis, materialy: materialy, pomiary: pomiary,
    STYL: STYL, grubosc: grubosc, OS: OS, CM_NA_PX: CM_NA_PX
  };
})(typeof window !== 'undefined' ? window : this);
