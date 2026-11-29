/* =====================================================================
   Podgląd wzoru (własny kafelek): zakładka narzedzia.html#wzor i źródło „Własny kafelek”
   w generator-wzorow.html#wlasny (gość: NZ.start({tylko:'wzor'}), PLAN-UKLAD 3.2).
   Raport jako SVG <pattern> (jeden wspólny #wz + wzory pochodne przez href),
   skala w centymetrach spójna dla raportu i ubrań, kafelek tylko jako blob: URL.
   Gospodarz daje te same id co narzedzia.html; przycisk #patPng może mieć data-etykieta (krótki napis w pasku).
   ===================================================================== */
(function () {
  'use strict';
  const { $, store, toast, seg, segUstaw, saveFile, slug, liczba, napisStrefy } = NZ;
  const SVGNS = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink';
  const KONTUR = '#141414';   // rysunek na białym tle: kolor --atrament (jasny), niezależny od trybu
  const PODGLAD_CM = 60, RAPORT_W = 600, RAPORT_H = 375;   // raport: 600 jednostek = 60 cm tkaniny

  // [nazwa, wysokość w cm, kontur, linie wewnętrzne, górny y, dolny y] — viewBox 0 0 300 340
  const FIGURY = [
    ['T-shirt', 70,
      'M114 22 Q150 50 186 22 L228 34 Q250 42 260 60 L284 106 Q264 120 242 126 L226 98 Q224 200 228 314 Q150 324 72 314 Q76 200 74 98 L58 126 Q36 120 16 106 L40 60 Q50 42 72 34 Z',
      'M120 25 Q150 46 180 25 M74 98 Q76 66 72 36 M226 98 Q224 66 228 36 M22 112 Q40 122 56 126 M278 112 Q260 122 244 126 M78 302 Q150 311 222 302',
      22, 324],
    ['Koszula', 72,
      'M124 22 L150 34 L176 22 L224 38 Q244 46 250 66 L282 274 Q268 282 252 284 L224 128 Q222 220 226 318 Q150 328 74 318 Q78 220 76 128 L48 284 Q32 282 18 274 L50 66 Q56 46 76 38 Z',
      'M124 22 L134 58 L150 34 L166 58 L176 22 M150 34 L150 322 M76 128 Q72 82 76 40 M224 128 Q228 82 224 40 M22 254 Q36 262 50 264 M278 254 Q264 262 250 264 M168 98 L198 98 L198 128 Q183 134 168 128 Z M154 78 a4 4 0 1 0 -8 0 a4 4 0 1 0 8 0 M154 132 a4 4 0 1 0 -8 0 a4 4 0 1 0 8 0 M154 186 a4 4 0 1 0 -8 0 a4 4 0 1 0 8 0 M154 240 a4 4 0 1 0 -8 0 a4 4 0 1 0 8 0',
      22, 328],
    ['Sukienka', 110,
      'M120 16 Q150 44 180 16 L196 20 Q194 54 202 76 Q208 102 194 128 Q190 136 192 144 Q232 222 270 316 Q150 338 30 316 Q68 222 108 144 Q110 136 106 128 Q92 102 98 76 Q106 54 104 20 Z',
      'M126 20 Q150 40 174 20 M107 136 Q150 146 193 136 M128 138 L132 102 M172 138 L168 102 M132 146 Q120 230 104 326 M168 146 Q180 230 196 326 M150 148 L150 333',
      16, 338],
    ['Spódnica', 65,
      'M98 28 L202 28 L206 58 Q234 182 262 310 Q150 330 38 310 Q66 182 94 58 Z',
      'M94 58 L206 58 M124 58 L128 108 M176 58 L172 108 M150 60 Q146 200 140 320 M46 296 Q150 316 254 296',
      28, 330],
    ['Spodnie', 105,
      'M90 14 L210 14 L214 54 Q218 190 226 324 L164 324 Q160 214 152 120 L148 120 Q140 214 136 324 L74 324 Q82 190 86 54 Z',
      'M86 54 L214 54 M150 54 L150 112 M150 112 Q160 110 162 90 L162 54 M98 62 Q114 72 118 94 M202 62 Q186 72 182 94 M114 124 Q108 220 106 320 M186 124 Q192 220 194 320 M120 14 L120 54 M180 14 L180 54',
      14, 324],
    ['Żakiet', 75,
      'M122 22 L150 28 L178 22 L226 36 Q246 44 254 64 L284 276 Q268 284 252 286 L226 132 Q226 220 232 296 Q206 316 160 312 L150 296 L140 312 Q94 316 68 296 Q74 220 74 132 L48 286 Q32 284 16 276 L46 64 Q54 44 74 36 Z',
      'M122 22 L112 82 L128 88 L150 184 M178 22 L188 82 L172 88 L150 184 M112 82 L128 72 M188 82 L172 72 M150 184 L150 296 M156 200 a6 6 0 1 0 -12 0 a6 6 0 1 0 12 0 M84 240 L124 240 M176 240 L216 240 M74 132 Q70 84 74 38 M226 132 Q230 84 226 38 M24 256 Q38 264 50 266 M276 256 Q262 264 250 266',
      22, 316]
  ];
  const ust = Object.assign({ mode: 'straight', cm: 10, angle: 0, mirror: false, grid: false, bg: '#FFFFFF' }, store.get('wz', {}));
  const pat = { url: null, tw: 0, th: 0, img: null, name: '', blobPng: null };
  const defs = $('#wzDefsIn');

  const el = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function ustawHref(e, id) { e.setAttribute('href', id); e.setAttributeNS(XLINK, 'xlink:href', id); }

  /* ---------- definicje: #wz (sam kafelek), #wz-ramki (z granicami), pochodne ---------- */
  const wz = el('pattern', { id: 'wz', patternUnits: 'userSpaceOnUse', width: 1, height: 1 });
  const wzR = el('pattern', { id: 'wz-ramki', patternUnits: 'userSpaceOnUse', width: 1, height: 1 });
  const cien = el('linearGradient', { id: 'wz-cien', x1: 0, x2: 1, y1: 0, y2: 0 });
  [[0, .16], [.2, .03], [.42, 0], [.6, .02], [.8, .04], [1, .18]].forEach(([o, a]) => cien.appendChild(el('stop', { offset: o, 'stop-color': '#000', 'stop-opacity': a })));
  const cienPion = el('linearGradient', { id: 'wz-cien-pion', x1: 0, x2: 0, y1: 0, y2: 1 });
  [[0, .1], [.12, 0], [.88, 0], [1, .12]].forEach(([o, a]) => cienPion.appendChild(el('stop', { offset: o, 'stop-color': '#000', 'stop-opacity': a })));
  defs.append(wz, wzR, cien, cienPion);
  const pochodne = ['raport', ...FIGURY.map((_, k) => k)].map(k => {
    const p = el('pattern', { id: 'wz-' + k }); ustawHref(p, '#wz'); defs.appendChild(p); return p;
  });

  function budujKafelek() {
    const { tw, th, url } = pat, m = ust.mode;
    let W = tw, H = th, poz = [[0, 0]];
    if (m === 'drop') { W = 2 * tw; poz = [[0, 0], [tw, th / 2], [tw, -th / 2]]; }
    else if (m === 'brick') { H = 2 * th; poz = [[0, 0], [tw / 2, th], [-tw / 2, th]]; }
    [wz, wzR].forEach((p, r) => {
      p.replaceChildren(); p.setAttribute('width', W); p.setAttribute('height', H);
      poz.forEach(([x, y]) => {
        const im = el('image', { x, y, width: tw, height: th, preserveAspectRatio: 'none' }); ustawHref(im, url); p.appendChild(im);
      });
      if (r) poz.forEach(([x, y]) => p.appendChild(el('rect', { x, y, width: tw, height: th, fill: 'none', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke', style: 'stroke:var(--fuksja)' })));
    });
  }

  /* ---------- markup figur budowany raz ---------- */
  const garments = $('#garments'), raport = $('#patRepeat');
  garments.innerHTML = FIGURY.map(([n, hCm, d, s, y0, y1], k) => `<figure data-hcm="${hCm}" data-h="${y1 - y0}">
    <svg viewBox="0 0 300 340" role="img" aria-label="${n} z wybranym wzorem">
      <path class="tlo" d="${d}"/><path d="${d}" fill="url(#wz-${k})"/>
      <path class="cien" d="${d}" fill="url(#wz-cien)"/><path class="cien" d="${d}" fill="url(#wz-cien-pion)"/>
      <path d="${s}" fill="none" stroke="${KONTUR}" stroke-width="1.1" stroke-opacity=".55" stroke-dasharray="4 3" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="${KONTUR}" stroke-width="2" stroke-linejoin="round"/>
    </svg><figcaption>${n}<small>około ${hCm} cm długości</small></figcaption></figure>`).join('');
  raport.innerHTML = `<rect class="tlo" width="${RAPORT_W}" height="${RAPORT_H}"/><rect width="${RAPORT_W}" height="${RAPORT_H}" fill="url(#wz-raport)"/>`;
  const tla = [...document.querySelectorAll('#wzor .tlo')];

  /* ---------- skala i kierunek: jeden atrybut na wzór ---------- */
  function transformacja(skala) {
    const m = ust.mirror ? -1 : 1;
    return (ust.angle ? 'rotate(' + ust.angle + ') ' : '') + 'scale(' + (m * skala).toFixed(6) + ' ' + skala.toFixed(6) + ')';
  }
  function odswiez() {
    const cm = ust.cm;
    $('#patCmV').textContent = liczba(cm, 1) + ' cm';
    if (!pat.url) return;
    pochodne[0].setAttribute('patternTransform', transformacja(cm * (RAPORT_W / PODGLAD_CM) / pat.tw));
    FIGURY.forEach(([, hCm, , , y0, y1], k) => pochodne[k + 1].setAttribute('patternTransform', transformacja(cm / hCm * (y1 - y0) / pat.tw)));
    // szerokość samej tkaniny (prostokąt raportu), nie ramki SVG: u gospodarza SVG bywa szersze niż raport
    const szer = (raport.firstElementChild || raport).getBoundingClientRect().width;
    $('#patRepeatInfo').textContent = 'Podgląd ≈ 60 cm szerokości tkaniny. Kafelek ' + liczba(cm, 1) + ' cm' +
      (szer > 0 ? ', na ekranie około ' + Math.round(cm * szer / PODGLAD_CM) + ' px.' : '.');
    if (pat.img) {
      const dpi = pat.img.naturalWidth / (cm / 2.54);
      $('#patPx').textContent = 'Plik ma ' + pat.img.naturalWidth + ' × ' + pat.img.naturalHeight + ' px, więc przy ' + liczba(cm, 1) + ' cm wydruk na tkaninie ma około ' + Math.round(dpi) + ' dpi' + (dpi < 150 ? '. To mało, wzór może być nieostry.' : '.');
    }
    przygotujPng();
  }
  function tlo() {
    tla.forEach(p => p.setAttribute('fill', ust.bg));
    [...$('#patBgChips').querySelectorAll('.chip-tlo')].forEach(b => b.setAttribute('aria-pressed', b.dataset.hex === ust.bg ? 'true' : 'false'));
    przygotujPng();
  }
  const zapisz = () => store.set('wz', ust);

  /* ---------- kolor tkaniny: nazwy i barwy z KoloryNazwy ---------- */
  const K = window.KoloryNazwy;
  const CHIPY = [['biel', '#FFFFFF'], ['ecru', '#EDE6D3'], ['czerń', '#111111'], ['pudrowy róż', '#E8B4BC']].map(([n, h]) => {
    const z = K && K.lista.find(x => x.nazwa === n); return [n, z ? z.hex : h];
  });
  $('#patBgChips').innerHTML = CHIPY.map(([n, h]) => `<button type="button" class="chip-tlo kolor" data-hex="${h}" style="background:${h}" aria-label="${n}" title="${n}" aria-pressed="false"></button>`).join('') +
    `<input type="color" id="patBg" value="${ust.bg}" aria-label="Własny kolor tkaniny" title="Własny kolor">`;
  $('#patBgChips').addEventListener('click', e => { const b = e.target.closest('.chip-tlo'); if (!b) return; ust.bg = b.dataset.hex; $('#patBg').value = ust.bg.toLowerCase(); tlo(); zapisz(); });
  $('#patBg').addEventListener('input', e => { ust.bg = e.target.value.toUpperCase(); tlo(); zapisz(); });

  /* ---------- ustawienia ---------- */
  segUstaw($('#patMode'), 'm', ust.mode); segUstaw($('#patDir'), 'a', ust.angle);
  $('#patCm').value = ust.cm; $('#patMirror').checked = ust.mirror; $('#patGrid').checked = ust.grid;
  seg($('#patMode'), b => { ust.mode = b.dataset.m; if (pat.url) budujKafelek(); przygotujPng(); zapisz(); });
  seg($('#patDir'), b => { ust.angle = +b.dataset.a; odswiez(); zapisz(); });
  $('#patCm').addEventListener('input', e => { ust.cm = +e.target.value; odswiez(); });
  $('#patCm').addEventListener('change', zapisz);
  $('#patMirror').addEventListener('change', e => { ust.mirror = e.target.checked; odswiez(); zapisz(); });
  $('#patGrid').addEventListener('change', e => { ust.grid = e.target.checked; ustawHref(pochodne[0], ust.grid ? '#wz-ramki' : '#wz'); zapisz(); });
  ustawHref(pochodne[0], ust.grid ? '#wz-ramki' : '#wz');

  /* ---------- wczytanie kafelka: podgląd ≤ 1024 px jako blob: URL ---------- */
  function naBlob(cv, typ) { return new Promise(r => cv.toBlob(r, typ || 'image/png')); }
  async function ustawKafelek(img, nazwa, zapamietaj) {
    const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, 1024 / Math.max(w, h));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * s)); cv.height = Math.max(1, Math.round(h * s));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await naBlob(cv);
    if (pat.url) URL.revokeObjectURL(pat.url);
    pat.url = URL.createObjectURL(blob); pat.tw = cv.width; pat.th = cv.height; pat.img = img; pat.name = nazwa;
    const sek = document.getElementById('wzor'); if (sek) sek.dataset.kafel = '1';   // gospodarz chowa pusty stan
    budujKafelek(); odswiez();
    napisStrefy($('#patDrop'), 'Zmień kafelek: ' + nazwa);
    if (zapamietaj) {   // ostatni kafelek do 1 MB (mniejsza wersja) — wraca po odświeżeniu
      const m = document.createElement('canvas'), k = Math.min(1, 512 / Math.max(w, h));
      m.width = Math.max(1, Math.round(w * k)); m.height = Math.max(1, Math.round(h * k)); m.getContext('2d').drawImage(img, 0, 0, m.width, m.height);
      const du = m.toDataURL('image/png');
      if (du.length <= 1e6) store.set('wzKafel', { du, nazwa }); else store.set('wzKafel', null);
    }
  }
  NZ.PLIKI.wzor = async files => {
    const f = files[0];
    try { await ustawKafelek(await NZ.loadImg(f), f.name, true); }
    catch (e) { toast('Nie udało się otworzyć obrazu. Wybierz PNG albo JPG.'); }
  };
  const zapamietany = store.get('wzKafel', null);
  // data: URL prosto do <img> (img-src pozwala na data:); fetch() data: URL blokuje CSP connect-src 'self'
  if (zapamietany && typeof zapamietany.du === 'string' && zapamietany.du.startsWith('data:image/')) {
    new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = zapamietany.du; })
      .then(i => ustawKafelek(i, String(zapamietany.nazwa || 'kafelek'), false)).catch(() => {});
  }

  /* ---------- PNG raportu 1200 × 1200 (60 cm), kafelek w pełnej rozdzielczości ---------- */
  let tPng = 0;
  const pngNapis = $('#patPng').dataset.etykieta || 'Wyślij podgląd powtórzeń PNG';
  $('#patPng').setAttribute('data-wyslij', '');   // Aplikacje.etykiety: „Pobierz …” tam, gdzie nie ma arkusza udostępniania
  function napisPng(t) { const b = $('#patPng'); b.textContent = t; if (window.Aplikacje && Aplikacje.etykiety) Aplikacje.etykiety(b); }
  // klucz pliku: samo pokazanie zakładki albo innego ubrania nie liczy PNG od nowa
  const kluczPng = () => JSON.stringify([pat.url, ust.mode, ust.cm, ust.angle, ust.mirror, ust.bg]);
  function przygotujPng() {
    const b = $('#patPng');
    if (!pat.img) { b.disabled = true; return; }
    if (pat.blobPng && pat.kluczPng === kluczPng()) return;
    b.disabled = true; b.textContent = 'Przygotowuję…'; pat.blobPng = null;
    clearTimeout(tPng); tPng = setTimeout(budujPng, 300);
  }
  async function budujPng() {
    const klucz = kluczPng();
    const N = 1200, pxCm = N / PODGLAD_CM, img = pat.img;
    const tw = Math.max(1, Math.round(ust.cm * pxCm)), th = Math.max(1, Math.round(tw * img.naturalHeight / img.naturalWidth));
    const u = document.createElement('canvas'), x = u.getContext('2d');
    if (ust.mode === 'drop') { u.width = 2 * tw; u.height = th; x.drawImage(img, 0, 0, tw, th); x.drawImage(img, tw, th / 2, tw, th); x.drawImage(img, tw, -th / 2, tw, th); }
    else if (ust.mode === 'brick') { u.width = tw; u.height = 2 * th; x.drawImage(img, 0, 0, tw, th); x.drawImage(img, tw / 2, th, tw, th); x.drawImage(img, -tw / 2, th, tw, th); }
    else { u.width = tw; u.height = th; x.drawImage(img, 0, 0, tw, th); }
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
    c.fillStyle = ust.bg; c.fillRect(0, 0, N, N);
    c.save(); c.rotate(ust.angle * Math.PI / 180); if (ust.mirror) c.scale(-1, 1);
    c.fillStyle = c.createPattern(u, 'repeat'); c.fillRect(-2 * N, -2 * N, 4 * N, 4 * N); c.restore();
    const blob = await naBlob(cv);
    u.width = u.height = 0; cv.width = cv.height = 0;
    if (!blob || klucz !== kluczPng()) return;   // w trakcie coś się zmieniło: liczy już następne budujPng
    pat.blobPng = blob; pat.kluczPng = klucz; $('#patPng').disabled = false; napisPng(pngNapis);
  }
  $('#patPng').addEventListener('click', () => {
    if (!pat.blobPng) return;
    saveFile(pat.blobPng, 'raport-' + slug(pat.name.replace(/\.[a-z0-9]+$/i, ''), 'wzor') + '-' + String(ust.cm).replace('.', '-') + 'cm.png', 'Wysłano podgląd powtórzeń PNG');
  });

  /* ---------- dla pędzla do Procreate (generator-wzorow.html): jeden raport z trybem, lustrem i kątem ---------- */
  NZ.wzor = {
    klucz: () => pat.img ? JSON.stringify([pat.url, ust.mode, ust.angle, ust.mirror]) : '',
    // canvas z jednym powtarzalnym raportem, dłuższy bok kafelka najwyżej maxBok px; 45° tylko dla kwadratowego raportu prostego
    jednostka(maxBok) {
      if (!pat.img) return null;
      const img = pat.img, iw = img.naturalWidth, ih = img.naturalHeight, s = Math.min(1, maxBok / Math.max(iw, ih));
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
      return u;
    },
  };

  addEventListener('resize', () => { if (pat.url) odswiez(); });
  document.addEventListener('nz-zakladka', e => { if (e.detail === 'wzor' && pat.url) odswiez(); });
  tlo(); odswiez();
})();
