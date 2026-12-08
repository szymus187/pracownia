/* =====================================================================
   Zestawienie kolekcji: lineup z samych rysunków
   Gość w Planie kolekcji (kolekcja.html#lineup-rysunki, NZ.start({tylko:'kol'})),
   do Zamknięcia rozbioru także zakładka w narzedzia.html#kol. Stan: nzp.kol.
   Podgląd z małego canvasa (rAF), pełna plansza tylko do eksportu
   (blob przygotowany z wyprzedzeniem). Podpisy w jednej linii z „…”.
   Gospodarz może podać na #kolPng: data-napis (napis przycisku),
   data-punkty="nie" (bez punktów) albo liczba punktów za planszę (Plan kolekcji: 10), data-wznow.
   ===================================================================== */
(function () {
  'use strict';
  const { $, store, toast, esc, seg, segUstaw, saveFile, slug, fitLine, motyw, motywySeg, printWith } = NZ;
  // krój planszy jak lineup w Planie kolekcji (DESIGN.md: eksport PNG w Sofia Sans)
  const SZERYF = '"Sofia Sans Extra Condensed","Sofia Sans",system-ui,sans-serif', BEZSZERYF = '"Sofia Sans",system-ui,sans-serif';
  let fontyObietnica = null;
  function fonty() {
    if (!fontyObietnica) {
      const p = 'Zażółć gęślą jaźń ÉÈ';
      fontyObietnica = (document.fonts && document.fonts.load)
        ? Promise.all([document.fonts.load('800 120px "Sofia Sans Extra Condensed"', p), document.fonts.load('600 60px "Sofia Sans"', p),
            document.fonts.load('400 60px "Sofia Sans"', p)]).then(() => document.fonts.ready).catch(() => {})
        : Promise.resolve();
    }
    return fontyObietnica;
  }
  const FORMATY = {
    a3: { W: 4961, H: 3508, pw: 1240, ph: 877, page: 'A3 landscape' },
    a4: { W: 2480, H: 3508, pw: 620, ph: 877, page: 'A4 portrait' },
    '169': { W: 3840, H: 2160, pw: 1280, ph: 720, page: '297mm 167mm' }
  };
  const MAX = 15;
  const LIMIT_PX = 16777216 - 4096; // limit płótna w Safari na iPadzie, z zapasem
  const zap = Object.assign({ title: '', author: '', season: '', motyw: 'biel', wlasny: '#FFFFFF', format: 'a3', podpisy: {} }, store.get('kol', {}));
  const kol = [];   // {img, url, key, name, mat, col}
  let blobPng = null, gen = 0;
  const zapisz = () => store.set('kol', zap);

  /* ---------- rysowanie planszy (wspólne dla podglądu i eksportu) ---------- */
  function rysuj(cv) {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, f = Math.min(W, H) / 3508, M = 200 * f;
    const m = motyw(zap.motyw, zap.wlasny);
    x.fillStyle = m.tlo; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    let top = M;
    const title = zap.title.trim(), sub = [zap.author.trim(), zap.season.trim()].filter(Boolean).join(', ');
    if (title) { x.fillStyle = m.tekst; x.font = '800 ' + Math.round(210 * f) + 'px ' + SZERYF; x.fillText(fitLine(x, title, W - 2 * M).tekst, M, top + 170 * f); top += 230 * f; }
    if (sub) { x.fillStyle = m.tekst2; x.font = '400 ' + Math.round(84 * f) + 'px ' + BEZSZERYF; x.fillText(fitLine(x, sub, W - 2 * M).tekst, M, top + 70 * f); top += 110 * f; }
    if (title || sub) { top += 34 * f; x.fillStyle = m.akcent; x.fillRect(M, top, W - 2 * M, Math.max(1, 4 * f)); top += 90 * f; }
    const lista = kol.slice(0, MAX), n = lista.length, skrocone = lista.map(() => ({}));
    if (!n) return skrocone;
    const rows = n <= 5 ? 1 : n <= 10 ? 2 : 3, per = Math.ceil(n / rows), gap = 80 * f, capH = 330 * f;
    const cw = (W - 2 * M - gap * (per - 1)) / per, rh = (H - top - M - gap * (rows - 1)) / rows, ih = Math.max(10, rh - capH);
    const fN = Math.round(Math.min(92 * f, cw / 6.5)), fS = Math.round(Math.min(70 * f, cw / 8.5));
    lista.forEach((it, i) => {
      const r = Math.floor(i / per), c = i % per, wRzedzie = Math.min(per, n - r * per), off = (per - wRzedzie) * (cw + gap) / 2;
      const cx = M + off + c * (cw + gap), cy = top + r * (rh + gap), im = it.img;
      const s = Math.min(cw / im.naturalWidth, ih / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      x.drawImage(im, cx + (cw - w) / 2, cy + (ih - h), w, h);
      x.textAlign = 'center'; let y = cy + ih + fN * 1.35;
      x.fillStyle = m.tekst; x.font = '600 ' + fN + 'px ' + BEZSZERYF;
      const a = fitLine(x, it.name || ('Look ' + (i + 1)), cw); x.fillText(a.tekst, cx + cw / 2, y); skrocone[i].name = a.skrocony;
      x.fillStyle = m.tekst2; x.font = '400 ' + fS + 'px ' + BEZSZERYF;
      ['mat', 'col'].forEach(k => { if (!it[k]) return; y += fS * 1.4; const t = fitLine(x, it[k], cw); x.fillText(t.tekst, cx + cw / 2, y); skrocone[i][k] = t.skrocony; });
      x.textAlign = 'left';
    });
    return skrocone;
  }

  /* ---------- podgląd (rAF) i blob eksportu (z opóźnieniem) ---------- */
  let raf = 0, tExp = 0;
  function odswiez() {
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; podglad(); });
    przygotuj();
  }
  function podglad() {
    const F = FORMATY[zap.format], cv = $('#kolBoard'), jest = kol.length > 0;
    if (cv.width !== F.pw || cv.height !== F.ph) { cv.width = F.pw; cv.height = F.ph; }
    cv.hidden = !jest; $('#kolEmpty').hidden = jest; $('#kolWarn').hidden = kol.length <= MAX;
    if (!jest) return;
    const sk = rysuj(cv);
    document.querySelectorAll('#kolItems .pozycja').forEach((p, i) => {
      let jakies = false;
      ['name', 'mat', 'col'].forEach(k => { const inp = p.querySelector('[data-k="' + k + '"]'), za = !!(sk[i] && sk[i][k]); inp.classList.toggle('za-dlugi', za); jakies = jakies || za; });
      const o = p.querySelector('.ostrzezenie'); o.hidden = !jakies;
    });
  }
  // „Wyślij planszę PNG” z data-wyslij: Aplikacje.etykiety zmienia na „Pobierz…”, gdy nie ma arkusza udostępniania
  function napisPng(b) {
    b.textContent = b.dataset.napis || 'Wyślij planszę PNG';
    if (!b.hasAttribute('data-wyslij')) b.setAttribute('data-wyslij', '');
    if (window.Aplikacje && Aplikacje.etykiety) Aplikacje.etykiety(b);
  }
  function przygotuj() {
    const b = $('#kolPng'), d = $('#kolPdf'); blobPng = null; gen++;
    $('#kolClear').disabled = !kol.length;
    if (!kol.length) { b.disabled = d.disabled = true; napisPng(b); return; }
    b.disabled = d.disabled = true; b.textContent = 'Przygotowuję…';
    clearTimeout(tExp); const moj = gen;
    tExp = setTimeout(async () => {
      await fonty();
      // Safari na iPadzie nie zrobi płótna ponad 16 777 216 px (A3 przy 300 dpi to 17,4 MP): wtedy plik jest odrobinę mniejszy
      const F = FORMATY[zap.format], sk = Math.min(1, Math.sqrt(LIMIT_PX / (F.W * F.H)));
      const cv = document.createElement('canvas'); cv.width = Math.floor(F.W * sk); cv.height = Math.floor(F.H * sk);
      rysuj(cv);
      const info = $('#kolRozmiar'); if (info) info.textContent = 'Plansza ' + cv.width + ' × ' + cv.height + ' px' + (sk < 1 ? ', ok. ' + Math.floor(300 * sk) + ' dpi: tyle Safari mieści na jednym płótnie.' : ', 300 dpi.');
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      cv.width = cv.height = 1;   // zwolnij pamięć dużego płótna
      if (moj !== gen || !blob) return;
      blobPng = blob; b.disabled = d.disabled = false; napisPng(b);
    }, 500);
  }

  /* ---------- karty rysunków ---------- */
  const K = window.KoloryNazwy;
  if (K) $('#kolKolory').innerHTML = K.lista.map(k => `<option value="${esc(k.nazwa)}"></option>`).join('');
  function renderItems() {
    $('#kolItems').innerHTML = kol.map((it, i) => `<div class="pozycja" data-i="${i}">
      <img class="uchwyt" src="${it.url}" alt="Rysunek ${i + 1}, przeciągnij, żeby zmienić kolejność" draggable="false">
      <div class="pola-poz">
        <input type="text" data-k="name" placeholder="Nazwa, np. Look ${i + 1}" value="${esc(it.name)}" aria-label="Nazwa rysunku ${i + 1}">
        <input type="text" data-k="mat" placeholder="Materiał" value="${esc(it.mat)}" aria-label="Materiał, rysunek ${i + 1}">
        <input type="text" data-k="col" placeholder="Kolor" value="${esc(it.col)}" ${K ? 'list="kolKolory"' : ''} aria-label="Kolor, rysunek ${i + 1}">
        <span class="ostrzezenie" hidden>Podpis zostanie skrócony na planszy.</span>
      </div>
      <div class="przyciski">
        <button type="button" class="btn alt mala" data-mv="-1" ${i === 0 ? 'disabled' : ''} aria-label="Przesuń rysunek ${i + 1} wcześniej">Wcześniej</button>
        <button type="button" class="btn alt mala" data-mv="1" ${i === kol.length - 1 ? 'disabled' : ''} aria-label="Przesuń rysunek ${i + 1} później">Później</button>
        <button type="button" class="btn cichy mala" data-rm aria-label="Usuń rysunek ${i + 1}">Usuń</button>
      </div></div>`).join('');
    odswiez();
  }
  NZ.PLIKI.kol = async files => {
    if (window.Procreate) files = await Procreate.zamien(files, { uwaga: toast });   // .procreate → PNG
    let zle = 0;
    for (const f of files) {
      try {
        const img = await NZ.loadImg(f), key = f.name + '|' + f.size, p = zap.podpisy[key] || {};
        kol.push({ img, url: img.src, key, name: p.name || '', mat: p.mat || '', col: p.col || '' });
      } catch (e) { zle++; }
    }
    if (zle) toast('Nie udało się otworzyć ' + zle + (zle === 1 ? ' pliku' : ' plików') + '. Wybierz PNG albo JPG.');
    renderItems();
    if (kol.length > MAX) toast('Na jednej planszy mieści się 15 rysunków.');
  };
  // „Wklej obraz” (np. rysunek skopiowany w Procreate); skrót klawiszowy obsługuje narzedzia-wspolne.js
  if (window.Wklej) Wklej.podlacz({ po: $('#kolDrop'), sluchaj: false, naObrazy: f => NZ.PLIKI.kol(f), toast });
  $('#kolItems').addEventListener('input', e => {
    const p = e.target.closest('.pozycja'), k = e.target.dataset.k; if (!p || !k) return;
    const it = kol[+p.dataset.i]; it[k] = e.target.value;
    zap.podpisy[it.key] = { name: it.name, mat: it.mat, col: it.col }; zapisz(); odswiez();
  });
  $('#kolItems').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.closest('.pozycja').dataset.i;
    if (b.dataset.mv) { const j = i + (+b.dataset.mv); [kol[i], kol[j]] = [kol[j], kol[i]]; }
    else if (b.hasAttribute('data-rm')) { URL.revokeObjectURL(kol[i].url); kol.splice(i, 1); }
    renderItems();
  });
  // zmiana kolejności przeciąganiem miniatury (palec, Pencil, mysz)
  $('#kolItems').addEventListener('pointerdown', e => {
    const h = e.target.closest('.uchwyt'); if (!h) return;
    e.preventDefault();
    const lista = $('#kolItems'); let el = h.closest('.pozycja'); el.classList.add('ciagnieta');
    h.setPointerCapture(e.pointerId);
    const ruch = ev => {
      const pod = document.elementFromPoint(ev.clientX, ev.clientY), cel = pod && pod.closest('.pozycja');
      if (!cel || cel === el || cel.parentNode !== lista) return;
      const a = [...lista.children].indexOf(el), b = [...lista.children].indexOf(cel);
      lista.insertBefore(el, a < b ? cel.nextSibling : cel);
    };
    const koniec = () => {
      h.removeEventListener('pointermove', ruch); h.removeEventListener('pointerup', koniec); h.removeEventListener('pointercancel', koniec);
      el.classList.remove('ciagnieta');
      const nowa = [...lista.children].map(p => kol[+p.dataset.i]);
      if (nowa.some((it, i) => it !== kol[i])) { kol.splice(0, kol.length, ...nowa); renderItems(); }
    };
    h.addEventListener('pointermove', ruch); h.addEventListener('pointerup', koniec); h.addEventListener('pointercancel', koniec);
  });

  /* ---------- pola planszy ---------- */
  [['#kolTitle', 'title'], ['#kolAuthor', 'author'], ['#kolSeason', 'season']].forEach(([s, k]) => {
    $(s).value = zap[k];
    $(s).addEventListener('input', () => { zap[k] = $(s).value; zapisz(); if (kol.length) odswiez(); });
  });
  $('#kolBg').value = zap.wlasny.toLowerCase();
  motywySeg($('#kolBgSeg'), $('#kolBg'), zap.motyw, id => { zap.motyw = id; zap.wlasny = $('#kolBg').value.toUpperCase(); zapisz(); if (kol.length) odswiez(); });
  segUstaw($('#kolFmt'), 'f', zap.format);
  seg($('#kolFmt'), b => { zap.format = b.dataset.f; zapisz(); odswiez(); });
  $('#kolClear').addEventListener('click', async () => {
    if (!kol.length || !window.Arkusz) return;
    if (!await Arkusz.potwierdz($('#kolClear'), { pytanie: 'Wyczyścić planszę? Rysunki znikną z listy, podpisy zostaną zapamiętane.', tak: 'Wyczyść planszę' })) return;
    kol.forEach(it => URL.revokeObjectURL(it.url)); kol.length = 0; renderItems();
  });

  /* ---------- eksport ---------- */
  const nazwaPliku = () => 'kolekcja-' + slug(zap.title, 'plansza') + '.png';
  // blob jest gotowy przed dotknięciem, więc arkusz otwiera się synchronicznie
  $('#kolPng').addEventListener('click', () => {
    if (!blobPng) return;
    const b = $('#kolPng');
    // data-punkty="nie" albo liczba (Plan kolekcji: 10, jak dawne Zestawienie; pełne 25 daje lineup z looków)
    if (b.dataset.punkty && window.Aplikacje && Aplikacje.wyslijPlik) {
      const ile = Number(b.dataset.punkty), meta = { punkty: ile >= 0 ? ile : false }; if (b.dataset.wznow) meta.wznow = b.dataset.wznow;
      Aplikacje.wyslijPlik(blobPng, nazwaPliku(), meta).then(w => { const t = Aplikacje.komunikat ? Aplikacje.komunikat(w, 'lineup PNG') : ''; if (t) toast(t); }, () => {});
      return;
    }
    saveFile(blobPng, nazwaPliku(), 'Pobrano planszę PNG');
  });
  $('#kolPdf').addEventListener('click', () => {
    if (!blobPng) return;
    const u = URL.createObjectURL(blobPng);
    printWith('<img src="' + u + '" alt="">', 'size:' + FORMATY[zap.format].page + ';margin:0', () => setTimeout(() => URL.revokeObjectURL(u), 60000));
  });

  fonty().then(() => { if (kol.length) odswiez(); });
  renderItems();
  NZ.kol = { kol, zap, FORMATY, rysuj, get blobPng() { return blobPng; } };
})();
