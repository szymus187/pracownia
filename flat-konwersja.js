/* „Rysuj po swojemu”: rysunek złożony z części (RysunekCzesci) zamieniony na własny rysunek ze ścieżek (FlatSciezki).
   Przód i tył liczą się osobno w skali 1:1 (jeden widok leży na osi x = 1240 bez przesunięcia), bez grubego obrysu
   (FlatSciezki.scena dokłada go sam pod każdym zamkniętym konturem). Ścieżka z kilkoma podścieżkami (okucie z otworem)
   dzieli się na osobne ścieżki. Pary lustrzane (ten sam styl i tkanina, kształt odbity względem osi w granicach 1 jednostki
   kartki) zostają jedną ścieżką lustro 'odbij' (lewa połowa), kształt symetryczny sam w sobie dostaje 'w-sobie', reszta 'brak'.
   Objaśnienia i punkty pomiaru przechodzą z części, więc karta techniczna własnego rysunku ma je jak dotąd.

   API (window.FlatKonwersja):
     zCzesci(opcje, {nazwa}?) → Rysunek (FlatSciezki), zrodlo {typ: 'czesci', opcje}
     zestaw(opcje, strona)    → {sciezki, pary, wSobie, bezPary, elementy} (do testów: ile elementów i jak sparowane)
   Wymaga window.RysunekCzesci i window.FlatSciezki (nowy, popraw, zD). */
(function (root) {
  'use strict';
  const OS = 1240, TOL = 1;
  const WARSTWY = {kontur: true, szwy: true, stebnowka: true, detale: true, opisy: false, croquis: false, os: false};

  // podścieżki „M … [Z]” jednej ścieżki d
  function podsciezki(d) {
    return String(d).split(/(?=M)/).map((s) => s.trim()).filter((s) => /^M/.test(s) && s.length > 2);
  }
  // próbki kształtu (łamana) i ramka; łuki co 1/16 długości parametru
  function probki(d) {
    const t = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
    const pk = []; let i = 0, cmd = null, cur = null, start = null;
    const n = () => parseFloat(t[i++]);
    while (i < t.length) {
      if (/[MLCQZ]/i.test(t[i])) cmd = t[i++].toUpperCase();
      if (cmd === 'Z') { if (start) pk.push(start.slice()); break; }
      if (cmd === 'M') { cur = [n(), n()]; start = cur; pk.push(cur); cmd = 'L'; }
      else if (cmd === 'L') { const p = [n(), n()]; pk.push(p); cur = p; }
      else if (cmd === 'C' || cmd === 'Q') {
        const a = [n(), n()], b = cmd === 'C' ? [n(), n()] : null, p = [n(), n()], p0 = cur;
        for (let k = 1; k <= 16; k++) {
          const s = k / 16, u = 1 - s;
          pk.push(b ? [u * u * u * p0[0] + 3 * u * u * s * a[0] + 3 * u * s * s * b[0] + s * s * s * p[0], u * u * u * p0[1] + 3 * u * u * s * a[1] + 3 * u * s * s * b[1] + s * s * s * p[1]]
            : [u * u * p0[0] + 2 * u * s * a[0] + s * s * p[0], u * u * p0[1] + 2 * u * s * a[1] + s * s * p[1]]);
        }
        cur = p;
      } else i++;
    }
    const bb = [1e9, 1e9, -1e9, -1e9];
    pk.forEach((p) => { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); });
    return {pk, bb};
  }
  const lus = (p) => [2 * OS - p[0], p[1]];
  function odlOdLamanej(p, pk) {
    let m = Infinity;
    for (let j = 1; j < pk.length; j++) {
      const a = pk[j - 1], b = pk[j], vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy;
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2)) : 0;
      const dx = a[0] + vx * t - p[0], dy = a[1] + vy * t - p[1], d = dx * dx + dy * dy;
      if (d < m) { m = d; if (m < 1e-6) break; }
    }
    if (pk.length === 1) m = (p[0] - pk[0][0]) ** 2 + (p[1] - pk[0][1]) ** 2;
    return Math.sqrt(m);
  }
  // czy odbicie kształtu A pokrywa się z kształtem B (odległość Hausdorffa łamanych ≤ TOL)
  function lustrzane(A, B) {
    const ma = [lus([A.bb[2], 0])[0], A.bb[1], lus([A.bb[0], 0])[0], A.bb[3]];
    for (let k = 0; k < 4; k++) if (Math.abs(ma[k] - B.bb[k]) > TOL + 0.5) return false;
    const mA = A.pk.map(lus);
    return mA.every((p) => odlOdLamanej(p, B.pk) <= TOL) && B.pk.every((p) => odlOdLamanej(p, mA) <= TOL);
  }

  // elementy jednego widoku (bez obrysu) i ich pary
  function zestaw(opcje, strona) {
    const R = root.RysunekCzesci, FS = root.FlatSciezki;
    const sc = R.scena(R.popraw(opcje), {widok: strona, warstwy: WARSTWY}), v = sc.widoki[0];
    const el = v.el.filter((e) => e.s !== 'obrys');
    const czesci = [];
    el.forEach((e, idx) => podsciezki(e.d).forEach((d) => czesci.push(Object.assign({e, idx, d, zamknieta: /Z\s*$/i.test(d)}, probki(d)))));
    const uzyte = new Array(czesci.length).fill(false), sciezki = [];
    let pary = 0, wSobie = 0, bezPary = 0, nr = 0;
    czesci.forEach((c, i) => {
      if (uzyte[i]) return;
      uzyte[i] = true;
      let lustro = 'brak', zostaje = c;
      if (Math.abs((c.bb[0] + c.bb[2]) / 2 - OS) <= TOL && lustrzane(c, c)) { lustro = 'w-sobie'; wSobie++; }
      else {
        const j = czesci.findIndex((x, k) => !uzyte[k] && x.e.s === c.e.s && !!x.e.tk === !!c.e.tk && x.zamknieta === c.zamknieta && lustrzane(c, x));
        if (j >= 0) {
          uzyte[j] = true; lustro = 'odbij'; pary++;
          const x = czesci[j];
          zostaje = (x.bb[0] + x.bb[2]) < (c.bb[0] + c.bb[2]) ? x : c;   // zostaje lewa połowa
        } else bezPary++;
      }
      const wezly = FS.zD(zostaje.d);
      if (!wezly || wezly.length < (zostaje.zamknieta ? 2 : 2)) return;
      sciezki.push({id: 's' + strona.charAt(0) + (nr++).toString(36), styl: c.e.s, lustro, zamknieta: zostaje.zamknieta, tk: !!c.e.tk, wezly});
    });
    return {sciezki, pary, wSobie, bezPary, elementy: el.length, ob: v.ob || [], pomiary: sc.pomiary || []};
  }

  function zCzesci(opcje, o) {
    const R = root.RysunekCzesci, FS = root.FlatSciezki;
    if (!R || !FS) throw new Error('Brak modułów rysunku.');
    const op = R.popraw(opcje);
    const r = FS.nowy({zrodlo: {typ: 'czesci', opcje: JSON.parse(JSON.stringify(op))}, croquis: null});
    const p = zestaw(op, 'przod'), t = zestaw(op, 'tyl');
    r.nazwa = (o && o.nazwa ? String(o.nazwa) : R.opis(op).split(',')[0]).slice(0, 60);
    r.strony = {przod: {sciezki: p.sciezki}, tyl: {sciezki: t.sciezki}};
    r.objasnienia = {przod: JSON.parse(JSON.stringify(p.ob)), tyl: JSON.parse(JSON.stringify(t.ob))};
    r.pomiary = JSON.parse(JSON.stringify(p.pomiary));
    const w = FS.popraw ? FS.popraw(r) : r;
    w.id = r.id;
    return w;
  }

  root.FlatKonwersja = {zCzesci, zestaw};
})(typeof window !== 'undefined' ? window : this);
