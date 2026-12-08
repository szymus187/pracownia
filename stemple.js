/* stemple.js: zestaw pędzli-stempli do Procreate z detalami rysunku technicznego (window.Stemple).
   Jedno dotknięcie Pencilem = jeden guzik, napa, nit, suwak zamka, kieszeń, patka, szlufka albo oczko, prosto i w stałej wielkości.
   Kreski w tych samych proporcjach co w Rysunku technicznym (krawędź 4, detal 3, stębnówka przerywana 8/6).

   Stemple.LISTA                      [{id, nazwa}] stempli w zestawie
   Stemple.zbuduj() → Promise<Blob>   .brushset (ZIP STORE): folder na pędzel (Brush.archive, Shape.png, QuickLook/Thumbnail.png) i brushset.plist
   Stemple.zbudujBajty()              to samo jako Uint8Array (testy)
   Stemple.archiwum(nazwa)            Brush.archive ze szablonu „Guziki” (stemple-szablon.js): stempel, odstęp 100%, kształt bez obrotu za ruchem
   Stemple.ksztalt(id) → canvas 512 × 512, biały rysunek na czerni (tak Procreate czyta kształt pędzla)

   Zależy od swatches.js (ZIP STORE), pedzel.js (bplist, PNG) i stemple-szablon.js. Bez komentarzy i ścieżek w pliku. */
(function (g) {
  'use strict';
  const B = 512, C = B / 2;
  const LISTA = [
    { id: 'guzik4', nazwa: 'Guzik, 4 dziurki' },
    { id: 'guzik2', nazwa: 'Guzik, 2 dziurki' },
    { id: 'napa', nazwa: 'Napa' },
    { id: 'nit', nazwa: 'Nit' },
    { id: 'oczko', nazwa: 'Oczko' },
    { id: 'suwak', nazwa: 'Suwak zamka' },
    { id: 'kieszen', nazwa: 'Kieszeń nakładana' },
    { id: 'patka', nazwa: 'Patka z guzikiem' },
    { id: 'wpuszczana', nazwa: 'Kieszeń wpuszczana' },
    { id: 'szlufka', nazwa: 'Szlufka' },
  ];
  // grubości jak w Rysunku technicznym (STYL), przeliczone na kształt 512 px: krawędź 4 → 16 px
  const K = 4, KRAWEDZ = 4 * K, DETAL = 3 * K, LINIA = 2.4 * K, STEB = 2 * K, KRESKA = [8 * K, 6 * K];

  function plotno() { const c = document.createElement('canvas'); c.width = c.height = B; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, B, B); x.strokeStyle = x.fillStyle = '#fff'; x.lineJoin = 'round'; x.lineCap = 'round'; return [c, x]; }
  const kolo = (x, cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); };
  function steb(x, rysuj) { x.save(); x.lineWidth = STEB; x.setLineDash(KRESKA); x.lineCap = 'butt'; x.beginPath(); rysuj(); x.stroke(); x.restore(); }
  function guzik(x, cx, cy, r, dziurki) {
    x.lineWidth = DETAL; kolo(x, cx, cy, r); x.stroke();
    x.lineWidth = LINIA; kolo(x, cx, cy, r * 0.72); x.stroke();
    const d = r * 0.22, rd = r * 0.11;
    const pk = dziurki === 4 ? [[-d, -d], [d, -d], [-d, d], [d, d]] : [[-d, 0], [d, 0]];
    pk.forEach(([a, b]) => { kolo(x, cx + a, cy + b, rd); x.fill(); });
  }
  const RYSUNKI = {
    guzik4(x) { guzik(x, C, C, 150, 4); },
    guzik2(x) { guzik(x, C, C, 150, 2); },
    napa(x) { x.lineWidth = DETAL; kolo(x, C, C, 150); x.stroke(); x.lineWidth = LINIA; kolo(x, C, C, 63); x.stroke(); kolo(x, C, C, 22); x.fill(); },
    nit(x) { x.lineWidth = DETAL; kolo(x, C, C, 120); x.stroke(); kolo(x, C, C, 62); x.fill(); },
    oczko(x) { x.lineWidth = DETAL; kolo(x, C, C, 120); x.stroke(); x.lineWidth = LINIA; kolo(x, C, C, 70); x.stroke(); },
    suwak(x) {   // jak suwak zamka widocznego w Rysunku technicznym: główka, uchwyt z zaokrąglonym końcem
      x.lineWidth = DETAL;
      x.beginPath(); x.moveTo(C - 96, 60); x.lineTo(C + 96, 60); x.lineTo(C + 72, 200); x.lineTo(C - 72, 200); x.closePath(); x.stroke();
      x.beginPath(); x.moveTo(C - 48, 188); x.lineTo(C + 48, 188); x.lineTo(C + 48, 400); x.quadraticCurveTo(C, 460, C - 48, 400); x.closePath(); x.stroke();
      x.lineWidth = LINIA; x.beginPath(); x.moveTo(C - 20, 260); x.lineTo(C + 20, 260); x.lineTo(C + 20, 360); x.lineTo(C - 20, 360); x.closePath(); x.stroke();
    },
    kieszen(x) {   // kieszeń nakładana ze ściętym dołem, podłożenie u góry i stębnówka dookoła
      const L = 116, P = 396, G = 70, D = 380, S = 450;
      x.lineWidth = KRAWEDZ; x.beginPath(); x.moveTo(L, G); x.lineTo(P, G); x.lineTo(P, D); x.lineTo(C, S); x.lineTo(L, D); x.closePath(); x.stroke();
      x.lineWidth = LINIA; x.beginPath(); x.moveTo(L, G + 64); x.lineTo(P, G + 64); x.stroke();
      steb(x, () => { const o = 22; x.moveTo(L + o, G + 64 + o); x.lineTo(L + o, D - 6); x.lineTo(C, S - o - 8); x.lineTo(P - o, D - 6); x.lineTo(P - o, G + 64 + o); });
    },
    patka(x) {   // patka z zaokrąglonym czubkiem i guzikiem
      const L = 86, P = 426, G = 120, D = 300, S = 380;
      x.lineWidth = KRAWEDZ; x.beginPath(); x.moveTo(L, G); x.lineTo(P, G); x.lineTo(P, D); x.quadraticCurveTo(P - 40, D + 40, C, S); x.quadraticCurveTo(L + 40, D + 40, L, D); x.closePath(); x.stroke();
      steb(x, () => { const o = 20; x.moveTo(L + o, G + o); x.lineTo(L + o, D - 4); x.quadraticCurveTo(L + 56, D + 34, C, S - o - 6); x.quadraticCurveTo(P - 56, D + 34, P - o, D - 4); x.lineTo(P - o, G + o); });
      guzik(x, C, S - 70, 46, 4);
    },
    wpuszczana(x) {   // kieszeń wpuszczana: listewka ze stębnówką i zakończeniami
      const L = 70, P = 442, G = 214, D = 298;
      x.lineWidth = KRAWEDZ; x.beginPath(); x.rect(L, G, P - L, D - G); x.stroke();
      x.lineWidth = LINIA; x.beginPath(); x.moveTo(L + 10, (G + D) / 2); x.lineTo(P - 10, (G + D) / 2); x.stroke();
      steb(x, () => { x.moveTo(L + 18, G - 22); x.lineTo(P - 18, G - 22); });
      x.lineWidth = DETAL; [[L, G - 36, L, D + 36], [P, G - 36, P, D + 36]].forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); });
    },
    szlufka(x) {   // szlufka: pionowy pasek z ryglami na końcach
      const L = C - 54, P = C + 54, G = 70, D = 442;
      x.lineWidth = KRAWEDZ; x.beginPath(); x.rect(L, G, P - L, D - G); x.stroke();
      steb(x, () => { x.moveTo(L + 18, G + 40); x.lineTo(L + 18, D - 40); x.moveTo(P - 18, G + 40); x.lineTo(P - 18, D - 40); });
      x.lineWidth = DETAL; [G + 22, D - 22].forEach(y => { x.beginPath(); x.moveTo(L + 10, y); x.lineTo(P - 10, y); x.stroke(); });
    },
  };
  function ksztalt(id) { const [c, x] = plotno(); RYSUNKI[id](x); return c; }

  /* ---------- Brush.archive: szablon z kilkoma podmienionymi wartościami ---------- */
  const zB64 = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
  function archiwum(nazwa) {
    const S = g.StempleSzablon, bp = g.Pedzel.bplist;
    if (!S) throw new Error('Brak stemple-szablon.js');
    const m = bp.czytaj(zB64(S.archiwum)), O = m.obj;
    const klucz = (d, k) => { for (let i = 0; i < d.k.length; i++) if (O[d.k[i]].t === 'str' && O[d.k[i]].v === k) return i; throw new Error('Szablon stempla: brak klucza ' + k); };
    const korzen = O[m.top], tablica = O[korzen.r[klucz(korzen, '$objects')]];
    const gora = O[korzen.r[klucz(korzen, '$top')]];
    const root = O[tablica.r[O[gora.r[klucz(gora, 'root')]].v]];
    // wartość w słowniku: bezpośrednio albo przez UID w $objects; zawsze nowy obiekt (plist zlewa równe wartości, np. jedno „false” dla wielu kluczy)
    function ustaw(k, nowy) {
      const i = klucz(root, k), cel = O[root.r[i]];
      const stary = cel.t === 'uid' ? O[tablica.r[cel.v]] : cel;
      if (nowy.t === 'real' && stary.t === 'int') nowy = { t: 'int', v: Math.round(nowy.v), n: stary.n };   // ten sam typ co w szablonie
      else if (nowy.t === 'real') nowy.n = stary.n || 8;
      if (nowy.t !== stary.t) throw new Error('Szablon stempla: ' + k + ' ma typ ' + stary.t);
      O.push(nowy);
      if (cel.t === 'uid') {
        tablica.r.push(O.length - 1);
        const v = tablica.r.length - 1;
        O.push({ t: 'uid', v, n: v < 256 ? 1 : v < 65536 ? 2 : 4 }); root.r[i] = O.length - 1;
      } else root.r[i] = O.length - 1;
    }
    const iNazwy = klucz(root, 'name'), uid = O[root.r[iNazwy]];
    if (uid.t !== 'uid' || O[tablica.r[uid.v]].v !== S.nazwa) throw new Error('Szablon stempla: nazwa nie tam, gdzie trzeba');
    ustaw('name', { t: 'str', v: nazwa, u: /[^\x00-\x7f]/.test(nazwa) });
    ustaw('plotSpacing', { t: 'real', v: 1 });       // odstęp 100%: przeciągnięcie nie robi rzędu stempli jeden na drugim
    ustaw('stamp', { t: 'bool', v: true });           // podgląd i działanie stempla
    ustaw('shapeRotation', { t: 'real', v: 0 });      // kształt prosto, nie za ruchem rysika
    ustaw('paintSize', { t: 'real', v: 0.6 });        // domyślna wielkość
    return bp.pisz(m);
  }

  /* ---------- miniatura w bibliotece pędzli: stempel na środku paska, jak w Procreate ---------- */
  async function miniatura(c) {
    const W = 654, H = 200, t = document.createElement('canvas'); t.width = W; t.height = H;
    const x = t.getContext('2d'); x.drawImage(c, (W - 180) / 2, 10, 180, 180);
    const d = x.getImageData(0, 0, W, H).data, la = new Uint8Array(W * H * 2);
    for (let i = 0; i < W * H; i++) la[2 * i + 1] = d[4 * i];   // czerń z alfą = jasność kształtu
    t.width = t.height = 0;
    return g.Pedzel.png(W, H, 2, la);
  }
  const uuid = () => (g.crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16))).toUpperCase();
  const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  async function zbudujBajty() {
    const pliki = [], idy = [];
    for (const s of LISTA) {
      const u = uuid(), c = ksztalt(s.id);
      const d = c.getContext('2d').getImageData(0, 0, B, B).data, L = new Uint8Array(B * B);
      for (let i = 0; i < B * B; i++) L[i] = d[4 * i];
      pliki.push({ nazwa: u + '/Brush.archive', dane: archiwum(s.nazwa) });
      pliki.push({ nazwa: u + '/Shape.png', dane: await g.Pedzel.png(B, B, 1, L) });
      pliki.push({ nazwa: u + '/QuickLook/Thumbnail.png', dane: await miniatura(c) });
      c.width = c.height = 0; idy.push(u);
    }
    const plist = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
      '<plist version="1.0">\n<dict>\n\t<key>brushes</key>\n\t<array>\n' + idy.map(u => '\t\t<string>' + u + '</string>\n').join('') +
      '\t</array>\n\t<key>name</key>\n\t<string>' + xml('Stemple Pracowni') + '</string>\n</dict>\n</plist>\n';
    pliki.push({ nazwa: 'brushset.plist', dane: new TextEncoder().encode(plist) });
    return g.Swatches.zipStore(pliki);
  }
  async function zbuduj() { return new Blob([await zbudujBajty()], { type: 'application/octet-stream' }); }

  g.Stemple = { LISTA, zbuduj, zbudujBajty, archiwum, ksztalt };
})(window);
