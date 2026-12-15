/* =====================================================================
   Paleta ze zdjęcia: zakładka „Ze zdjęcia” w kolory.html (gość, NZ.start({tylko:'paleta'}))
   i dawna zakładka #paleta w narzedzia.html. Oba miejsca mają te same id (#pal…), stan w nzp.pal, nzp.palName.
   Tryby: color-thief 3.5.0 (OKLCH, „Najważniejsze”) albo własny k-means
   („Dokładne udziały”). Nazwy z KoloryNazwy, zapis przez Swatches (.swatches, .ase).
   Każda biblioteka za strażnikiem — bez niej działa k-means i paleta bez nazw.
   ===================================================================== */
(function () {
  'use strict';
  const { $, store, toast, esc, seg, segUstaw, saveFile, copy, slug, liczba, napisStrefy, fonty, fitLine, motyw, motywySeg, SZERYF, BEZSZERYF } = NZ;
  const K = window.KoloryNazwy || null;
  const CT = (window.ColorThief && typeof window.ColorThief.getPaletteSync === 'function') ? window.ColorThief : null;
  const SW = window.Swatches || null;
  const PROG_NAZWY = 0.08;   // dE OKLab: powyżej — „najbliżej: …”
  const PROG_SCAL = 0.04;    // dE OKLab: bliższe klastry k-means łączymy

  const ust = Object.assign({ mode: CT ? 'ct' : 'km', sort: 'pct', motyw: 'biel', wlasny: '#FFFFFF', k: 6 }, store.get('pal', {}));
  if (!CT) ust.mode = 'km';
  const pal = { img: null, name: '', data: null, colors: [], roles: [], blobs: {}, info: '' };

  /* ---------- kolor: OKLab z KoloryNazwy, bez niej prosta odległość RGB ---------- */
  const hex2 = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const rgbZHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lab = h => K ? K.hexNaOklab(h) : rgbZHex(h).map(v => v / 255 * 0.6);
  const labNaHex = l => K ? K.oklabNaHex(l) : hex2(l.map(v => v / 0.6 * 255));
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  function jasnosc(h) { if (K) return K.hexNaOklch(h)[0]; const [r, g, b] = rgbZHex(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function odcien(h) {
    if (K) { const [L, C, H] = K.hexNaOklch(h); return C < 0.03 ? 1000 + (1 - L) : H; }
    const [r, g, b] = rgbZHex(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.06) return 1000 + (1 - mx);
    let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; return hh < 0 ? hh + 360 : hh;
  }

  /* ---------- k-means w RGB (deterministyczny k-means++) — bez zmian logiki ---------- */
  function kmeans(px, k) {
    let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const n = px.length / 3, C = []; const d2 = new Float64Array(n).fill(Infinity);
    let idx = Math.floor(rnd() * n);
    for (let c = 0; c < k; c++) {
      C.push([px[idx * 3], px[idx * 3 + 1], px[idx * 3 + 2]]); let sum = 0;
      for (let i = 0; i < n; i++) { const a = px[i * 3] - C[c][0], b = px[i * 3 + 1] - C[c][1], e = px[i * 3 + 2] - C[c][2]; const d = a * a + b * b + e * e; if (d < d2[i]) d2[i] = d; sum += d2[i]; }
      let t = rnd() * sum; idx = 0; for (let i = 0; i < n; i++) { t -= d2[i]; if (t <= 0) { idx = i; break; } }
    }
    const as = new Int32Array(n); let cnt = [];
    for (let it = 0; it < 20; it++) {
      const S = C.map(() => [0, 0, 0]); cnt = C.map(() => 0); let moved = 0;
      for (let i = 0; i < n; i++) {
        let bi = 0, bd = Infinity; for (let c = 0; c < k; c++) { const a = px[i * 3] - C[c][0], b = px[i * 3 + 1] - C[c][1], e = px[i * 3 + 2] - C[c][2]; const d = a * a + b * b + e * e; if (d < bd) { bd = d; bi = c; } }
        if (as[i] !== bi) { as[i] = bi; moved++; } S[bi][0] += px[i * 3]; S[bi][1] += px[i * 3 + 1]; S[bi][2] += px[i * 3 + 2]; cnt[bi]++;
      }
      for (let c = 0; c < k; c++) if (cnt[c]) C[c] = S[c].map(v => v / cnt[c]);
      if (!moved && it) break;
    }
    return C.map((c, i) => ({ rgb: c, n: cnt[i] })).filter(o => o.n > 0).sort((a, b) => b.n - a.n);
  }
  // scalanie bliskich klastrów (ważona średnia w OKLab, udziały sumowane)
  function scal(lista) {
    const L = lista.map(c => ({ lab: lab(c.hex), n: c.n }));
    let zmiana = true;
    while (zmiana && L.length > 1) {
      zmiana = false; let bi = -1, bj = -1, bd = Infinity;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = dist(L[i].lab, L[j].lab); if (d < bd) { bd = d; bi = i; bj = j; } }
      const prog = K ? PROG_SCAL : 0.04;
      if (bd < prog) {
        const a = L[bi], b = L[bj], n = a.n + b.n;
        a.lab = a.lab.map((v, t) => (v * a.n + b.lab[t] * b.n) / n); a.n = n; L.splice(bj, 1); zmiana = true;
      }
    }
    // drobne klastry (< 1,5 %) to zwykle przejścia na krawędziach po skalowaniu — dołącz do najbliższego
    const suma = L.reduce((t, c) => t + c.n, 0);
    for (let i = L.length - 1; i >= 0 && L.length > 1; i--) {
      if (L[i].n / suma >= 0.015) continue;
      let bj = -1, bd = Infinity; L.forEach((c, j) => { if (j !== i && c.n / suma >= 0.015) { const d = dist(c.lab, L[i].lab); if (d < bd) { bd = d; bj = j; } } });
      if (bj >= 0) { L[bj].n += L[i].n; L.splice(i, 1); }
    }
    return L.map(c => ({ hex: labNaHex(c.lab), n: c.n }));
  }
  // udziały: każdy piksel do najbliższego koloru palety (OKLab), jeden przebieg
  function udzialy(colors, px, pomijajBiel) {
    if (!colors.length) return;
    const P = colors.map(c => lab(c.hex)), cnt = new Array(colors.length).fill(0), cache = new Map();
    for (let i = 0; i < px.length; i += 3) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      if (pomijajBiel && r > 250 && g > 250 && b > 250) continue;
      const key = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2);
      let bi = cache.get(key);
      if (bi === undefined) { const l = lab(hex2([r, g, b])); let bd = Infinity; bi = 0; P.forEach((q, t) => { const d = dist(l, q); if (d < bd) { bd = d; bi = t; } }); cache.set(key, bi); }
      cnt[bi]++;
    }
    const tot = cnt.reduce((a, b) => a + b, 0) || 1;
    colors.forEach((c, t) => { c.pct = cnt[t] / tot * 100; });
  }
  const przeskaluj = () => { const s = pal.colors.reduce((a, c) => a + (c.pct || 0), 0) || 1; pal.colors.forEach(c => { c.pct = c.pct / s * 100; }); };

  /* ---------- analiza ---------- */
  function analizuj() {
    const t0 = performance.now(), d = pal.data, k = +$('#palK').value;
    pal.info = '';
    if (ust.mode === 'ct' && CT) {
      let lista = null;
      try { lista = CT.getPaletteSync(d.imageData, { colorCount: k, quality: 1, colorSpace: 'oklch' }); } catch (e) { lista = null; }
      if (lista && lista.length) {
        const seen = new Set();
        pal.colors = lista.map(c => ({ hex: String(c.hex()).toUpperCase() })).filter(c => !seen.has(c.hex) && seen.add(c.hex)).slice(0, k);
        udzialy(pal.colors, d.px, true);
        pal.colors.sort((a, b) => b.pct - a.pct);
      } else { ust.mode = 'km'; segUstaw($('#palMode'), 'm', 'km'); }
    }
    if (ust.mode === 'km' || !CT) {
      const tot = d.px.length / 3;
      const surowe = kmeans(d.px, k).map(o => ({ hex: hex2(o.rgb), n: o.n }));
      pal.colors = scal(surowe).map(c => ({ hex: c.hex, pct: c.n / tot * 100 })).sort((a, b) => b.pct - a.pct);
      if (pal.colors.length < k) pal.info = 'Zdjęcie ma mniej wyraźnych kolorów, więc paleta jest krótsza (' + pal.colors.length + ').';
    }
    pal.roles = [];
    if (CT && typeof CT.getSwatchesSync === 'function') {
      try {
        const s = CT.getSwatchesSync(d.imageData, { quality: 1, colorSpace: 'oklch' }) || {};
        [['Vibrant', 'Żywy'], ['Muted', 'Przygaszony'], ['DarkVibrant', 'Ciemny żywy'], ['LightMuted', 'Jasny przygaszony']].forEach(([r, n]) => {
          if (s[r] && s[r].color) pal.roles.push({ rola: n, hex: String(s[r].color.hex()).toUpperCase() });
        });
      } catch (e) { pal.roles = []; }
    }
    pal.ms = performance.now() - t0;
    rysuj();
  }

  /* ---------- nazwy ---------- */
  function nazwa(h) {
    if (!K) return null;
    const n = K.najblizszy(h); if (!n) return null;
    return { n, tekst: (n.dE > PROG_NAZWY ? 'najbliżej: ' : '≈ ') + n.nazwa, obce: 'po angielsku ' + n.en + ', po francusku ' + n.fr };
  }
  const opis = h => K ? K.wKolorze(K.najblizszy(h)) + ' (' + h + ')' : h;
  const kopiujHex = h => { const n = K && K.najblizszy(h); copy(h, 'Skopiowano kod ' + h + (n ? ', ' + n.nazwa : '')); };

  function posortowane() {
    const c = pal.colors.slice();
    if (ust.sort === 'L') c.sort((a, b) => jasnosc(b.hex) - jasnosc(a.hex));
    else if (ust.sort === 'h') c.sort((a, b) => odcien(a.hex) - odcien(b.hex));
    else c.sort((a, b) => b.pct - a.pct);
    return c;
  }
  const wszystkieHex = () => { const p = posortowane().map(c => c.hex), r = pal.roles.map(x => x.hex).filter(h => !p.includes(h)); return p.concat(r); };

  function rysuj() {
    const lista = posortowane();
    $('#palListBox').hidden = !pal.img;
    $('#palList').innerHTML = lista.map(c => {
      const nm = nazwa(c.hex);
      return `<div class="sw" data-hex="${c.hex}">
        <button type="button" class="sw-glowny" data-a="hex" aria-label="Kopiuj kod ${c.hex}${nm ? ', ' + esc(nm.n.nazwa) : ''}">
          <span class="probka" style="background:${c.hex}"></span>
          <span><code>${c.hex}</code>${nm ? `<span class="nazwa">${esc(nm.tekst)}</span><span class="obce">${esc(nm.obce)}</span>` : ''}</span>
          <span class="udzial">${liczba(c.pct || 0, 0)}%</span></button>
        <span class="sw-akcje">
          <button type="button" class="btn alt mala" data-a="kod">Kopiuj kod</button>
          ${K ? '<button type="button" class="btn alt mala" data-a="opis">Kopiuj opis</button>' : ''}
          <button type="button" class="btn alt kwadrat" data-a="usun" aria-label="Usuń kolor ${c.hex}"></button></span></div>`;
    }).join('');
    // pasek próbek w podglądzie (tylko u gospodarza, który ma #palPasek): kod i udział, dotknięcie kopiuje kod
    const pas = document.getElementById('palPasek');
    if (pas) {
      pas.hidden = !lista.length;
      pas.innerHTML = lista.map(c => `<button type="button" data-hex="${c.hex}" data-a="hex" aria-label="Kopiuj kod ${c.hex}">
        <span class="pp-k" style="background:${c.hex}"></span><code>${c.hex}</code><span class="pp-u">${liczba(c.pct || 0, 0)}%</span></button>`).join('');
    }
    $('#palListH').textContent = 'Kolory (' + lista.length + ')';
    $('#palInfo').textContent = pal.info; $('#palInfo').hidden = !pal.info;
    $('#palRoleBox').hidden = !pal.roles.length;
    $('#palRoles').innerHTML = pal.roles.map(r => `<div class="rola" data-hex="${r.hex}">
      <button type="button" data-a="hex" aria-label="${r.rola}: kopiuj kod ${r.hex}"><span class="probka" style="background:${r.hex}"></span><b>${r.rola}</b><code>${r.hex}</code></button>
      <button type="button" class="btn alt mala" data-a="dodaj">Dodaj do palety</button></div>`).join('');
    const brak = !pal.colors.length;
    ['#palCopyAll', '#palCss'].forEach(s => { $(s).disabled = brak; });
    przygotuj();
    document.dispatchEvent(new CustomEvent('nz-paleta', { detail: { kolory: lista.length } }));
  }
  function akcja(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const w = b.closest('[data-hex]'), h = w.dataset.hex, a = b.dataset.a;
    if (a === 'hex' || a === 'kod') kopiujHex(h);
    else if (a === 'opis') copy(opis(h), 'Skopiowano opis: ' + opis(h));
    else if (a === 'usun') { pal.colors = pal.colors.filter(c => c.hex !== h); przeskaluj(); rysuj(); toast('Usunięto kolor ' + h); }
    else if (a === 'dodaj') dodajKolor(h);
  }
  function dodajKolor(h) {
    h = h.toUpperCase();
    if (pal.colors.some(c => c.hex === h)) { toast('Ten kolor już jest w palecie'); return; }
    pal.colors.push({ hex: h, pct: 0 }); rysuj(); toast('Dodano kolor ' + h);
  }
  $('#palList').addEventListener('click', akcja);
  $('#palRoles').addEventListener('click', akcja);
  if (document.getElementById('palPasek')) $('#palPasek').addEventListener('click', akcja);
  // Safari na iPadzie wysyła input/change przy każdym ruchu w systemowym wyborze koloru.
  // Jedno otwarcie wyboru = jedna próbka: pierwszy change ją dodaje, kolejne zdarzenia ją zmieniają.
  let kolorZWyboru = null; // dodany obiekt koloru albo {} po komunikacie, że kolor już jest
  $('#palAdd').addEventListener('click', () => { kolorZWyboru = null; });
  function kolorZPola(e, koniec) {
    if (!pal.img) return;
    const h = e.target.value.toUpperCase(), s = kolorZWyboru;
    if (s && s.hex && pal.colors.includes(s)) {
      if (h !== s.hex && !pal.colors.some(c => c.hex === h)) { s.hex = h; rysuj(); }
      return;
    }
    if (!koniec && !s) return; // pierwsza próbka dopiero przy change
    if (pal.colors.some(c => c.hex === h)) { if (!s) toast('Ten kolor już jest w palecie'); kolorZWyboru = {}; return; }
    dodajKolor(h); kolorZWyboru = pal.colors[pal.colors.length - 1];
  }
  $('#palAdd').addEventListener('input', e => kolorZPola(e, false));
  $('#palAdd').addEventListener('change', e => kolorZPola(e, true));

  /* ---------- eksporty: bloby przygotowane z wyprzedzeniem ---------- */
  // Napisy według słownika (DESIGN.md, „Teksty”): „Wyślij …”, na komputerze bez arkusza Aplikacje.etykiety zmienia je na „Pobierz …”.
  // Plik powstaje zawczasu, przycisk czeka wyłączony (napis się nie zmienia, więc pasek u gospodarza nie skacze).
  const PRZYC = { sw: ['#palSw', 'Wyślij paletę Procreate do Plików'], png: ['#palPng', 'Wyślij planszę PNG'], ase: ['#palAse', 'Wyślij paletę Affinity do Plików'] };
  function napis(b, t) {
    b.textContent = t; b.setAttribute('data-wyslij', '');
    if (window.Aplikacje && Aplikacje.etykiety) Aplikacje.etykiety(b);
  }
  Object.values(PRZYC).forEach(([s, t]) => napis($(s), t));
  let tPrz = 0, gen = 0;
  function przygotuj() {
    pal.blobs = {}; gen++;
    Object.values(PRZYC).forEach(([s]) => { $(s).disabled = true; });
    if (!pal.colors.length) return;
    clearTimeout(tPrz); const moj = gen;
    tPrz = setTimeout(async () => {
      const nazwaP = ($('#palName').value.trim() || 'Paleta'), hexy = wszystkieHex();
      if (SW) {
        pal.blobs.swatches = SW.swatchesBlob(nazwaP, hexy);
        pal.blobs.ase = SW.aseBlob(posortowane().map(c => { const n = K && K.najblizszy(c.hex); return { hex: c.hex, nazwa: c.hex + (n ? ' ' + n.nazwa : '') }; }));
        gotowy('sw'); gotowy('ase');
      } else ['sw', 'ase'].forEach(k => { const b = $(PRZYC[k][0]); b.disabled = true; b.title = 'Brak pliku swatches.js'; });
      const png = await plansza(2400, 1600);
      if (moj !== gen) return;
      pal.blobs.png = png; gotowy('png');
    }, 300);
  }
  function gotowy(k) { $(PRZYC[k][0]).disabled = false; }
  const plikNazwa = ext => 'paleta-' + slug($('#palName').value, 'kolory') + '.' + ext;
  // Procreate przyjmuje 30 kolorów: po wysyłce toast mówi wprost, że reszta jest tylko w palecie do Affinity (.ase)
  $('#palSw').addEventListener('click', () => pal.blobs.swatches && saveFile(pal.blobs.swatches, plikNazwa('swatches'), 'paletę do Procreate')
    .then(() => { const u = SW && SW.uwagaLimitu(wszystkieHex()); if (u) toast(u); }));
  $('#palAse').addEventListener('click', () => pal.blobs.ase && saveFile(pal.blobs.ase, plikNazwa('ase'), 'paletę do Affinity'));
  $('#palPng').addEventListener('click', () => pal.blobs.png && saveFile(pal.blobs.png, plikNazwa('png'), 'planszę PNG'));
  $('#palCopyAll').addEventListener('click', () => copy(posortowane().map(c => { const n = K && K.najblizszy(c.hex); return c.hex + (n ? ' ' + n.nazwa : ''); }).join('\n'), 'Skopiowano kody'));
  $('#palCss').addEventListener('click', () => copy(':root{\n' + posortowane().map((c, i) => '  --kolor-' + (i + 1) + ': ' + c.hex + ';').join('\n') + '\n}', 'Skopiowano jako CSS'));
  $('#palName').addEventListener('input', () => { store.set('palName', $('#palName').value); if (pal.colors.length) przygotuj(); });
  $('#palName').value = store.get('palName', '');

  /* ---------- plansza PNG 2400 × 1600 ---------- */
  async function plansza(W, H) {
    await fonty();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    const m = motyw(ust.motyw, ust.wlasny), lista = posortowane(), n = lista.length, pad = 110;
    x.fillStyle = m.tlo; x.fillRect(0, 0, W, H);
    const tytul = $('#palName').value.trim() || 'Paleta';
    x.fillStyle = m.tekst; x.textBaseline = 'alphabetic';
    x.font = '400 104px ' + SZERYF; x.fillText(fitLine(x, tytul, W - 2 * pad - 520).tekst, pad, pad + 86);
    x.fillStyle = m.tekst2; x.font = '400 34px ' + BEZSZERYF; x.textAlign = 'right';
    x.fillText(n + (n === 1 ? ' kolor' : n < 5 ? ' kolory' : ' kolorów') + ' ze zdjęcia', W - pad, pad + 80); x.textAlign = 'left';
    x.fillStyle = m.akcent; x.fillRect(pad, pad + 128, W - 2 * pad, 3);
    const top = pad + 180, stopka = 70, bh = H - top - pad - stopka;
    // zdjęcie po lewej (do 1100 px), próbki zajmują resztę
    const i = pal.img, s = Math.min(1100 / i.naturalWidth, bh / i.naturalHeight), iw = i.naturalWidth * s, ih = i.naturalHeight * s;
    x.drawImage(i, pad, top + (bh - ih) / 2, iw, ih);
    const sx = pad + iw + 80, sw = W - pad - sx, kol = n <= 3 ? 1 : 2, rz = Math.ceil(n / kol), gap = 28, tekstH = 128;
    const cw = (sw - gap * (kol - 1)) / kol, ch = (bh - gap * (rz - 1)) / rz;
    lista.forEach((c, k) => {
      const cx = sx + (k % kol) * (cw + gap), cy = top + Math.floor(k / kol) * (ch + gap), hh = Math.max(40, ch - tekstH);
      x.fillStyle = c.hex; x.beginPath(); x.rect(cx, cy, cw, hh); x.fill();
      x.strokeStyle = 'rgba(20,20,20,.14)'; x.lineWidth = 2; x.stroke();
      const nm = K && K.najblizszy(c.hex);
      x.fillStyle = m.tekst; x.font = '500 36px ' + BEZSZERYF; x.fillText(c.hex, cx, cy + hh + 46);
      x.textAlign = 'right'; x.fillStyle = m.tekst2; x.font = '400 32px ' + BEZSZERYF; x.fillText(liczba(c.pct || 0, 0) + '%', cx + cw, cy + hh + 46); x.textAlign = 'left';
      if (nm) { x.fillStyle = m.tekst; x.font = '400 32px ' + BEZSZERYF; x.fillText(fitLine(x, nm.nazwa, cw).tekst, cx, cy + hh + 92); }
    });
    x.fillStyle = m.tekst2; x.font = '400 26px ' + BEZSZERYF;
    x.fillText(new Date().toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }), pad, H - pad + 10);
    x.textAlign = 'right'; x.font = '400 34px ' + SZERYF; x.fillText('Pracownia', W - pad, H - pad + 10); x.textAlign = 'left';
    return new Promise(r => cv.toBlob(r, 'image/png'));
  }

  /* ---------- wczytanie zdjęcia ---------- */
  function przygotujDane(i) {
    const m = 160, sc = Math.min(1, m / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * sc)); c.height = Math.max(1, Math.round(i.naturalHeight * sc));
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, c.width, c.height);
    const imageData = x.getImageData(0, 0, c.width, c.height), d = imageData.data, px = [];
    for (let p = 0; p < d.length; p += 4) { if (d[p + 3] < 128) continue; px.push(d[p], d[p + 1], d[p + 2]); }
    return { canvas: c, imageData, px: Float64Array.from(px) };
  }
  NZ.PLIKI.paleta = async files => {
    const f = files[0]; let img;
    try { img = await NZ.loadImg(f); } catch (e) { toast('Nie udało się otworzyć zdjęcia. Wybierz PNG albo JPG.'); return; }
    const dane = przygotujDane(img);
    if (dane.px.length < 3) { toast('Zdjęcie jest puste albo przezroczyste. Wybierz inne.'); return; }
    pal.img = img; pal.data = dane;
    const box = $('#palImgBox'); box.innerHTML = '';
    const im = img.cloneNode(); im.className = 'foto'; im.alt = 'Wybrane zdjęcie, dotknij, żeby dodać kolor spod palca'; box.appendChild(im);
    $('#palImgInfo').hidden = false;
    napisStrefy($('#palDrop'), 'Zmień zdjęcie'); $('#palDrop').title = f.name;
    analizuj();
  };
  // „Wklej obraz” (np. warstwa skopiowana w Procreate); ⌘V obsługuje narzedzia-wspolne.js
  if (window.Wklej) Wklej.podlacz({ po: $('#palDrop'), sluchaj: false, naObrazy: f => NZ.PLIKI.paleta(f), toast });
  // pipeta: kolor spod palca z przeskalowanego canvasa
  $('#palImgBox').addEventListener('click', e => {
    const im = e.target.closest('img.foto'); if (!im || !pal.data) return;
    const r = im.getBoundingClientRect(), nw = im.naturalWidth, nh = im.naturalHeight, s = Math.min(r.width / nw, r.height / nh);
    const ox = r.left + (r.width - nw * s) / 2, oy = r.top + (r.height - nh * s) / 2;
    const u = (e.clientX - ox) / (nw * s), v = (e.clientY - oy) / (nh * s);
    if (u < 0 || v < 0 || u > 1 || v > 1) return;
    const c = pal.data.canvas, px = Math.min(c.width - 1, Math.floor(u * c.width)), py = Math.min(c.height - 1, Math.floor(v * c.height));
    const d = pal.data.imageData.data, o = (py * c.width + px) * 4;
    if (d[o + 3] < 128) return;
    dodajKolor(hex2([d[o], d[o + 1], d[o + 2]]));
  });

  /* ---------- ustawienia ---------- */
  const zapisz = () => store.set('pal', ust);
  $('#palModeBox').hidden = !CT;
  segUstaw($('#palMode'), 'm', ust.mode); segUstaw($('#palSort'), 's', ust.sort);
  $('#palK').value = String(ust.k); if (!$('#palK').value) $('#palK').value = '6';
  seg($('#palMode'), b => { ust.mode = b.dataset.m; zapisz(); if (pal.data) analizuj(); });
  seg($('#palSort'), b => { ust.sort = b.dataset.s; zapisz(); if (pal.data) rysuj(); });
  $('#palK').addEventListener('change', () => { ust.k = +$('#palK').value; zapisz(); if (pal.data) analizuj(); });
  $('#palBgOwn').value = ust.wlasny.toLowerCase();
  motywySeg($('#palBg'), $('#palBgOwn'), ust.motyw, id => { ust.motyw = id; ust.wlasny = $('#palBgOwn').value; zapisz(); if (pal.colors.length) przygotuj(); });

  NZ.paleta = pal;   // dla testów
  // dla gospodarza („Zapisz paletę” w kolory.html): kolory w bieżącej kolejności i wpisana nazwa
  NZ.paletaZdjecia = { kolory: () => posortowane().map(c => c.hex), nazwa: () => $('#palName').value.trim() };
})();
