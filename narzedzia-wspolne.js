/* =====================================================================
   Narzędzia projektantki — część wspólna (narzedzia.html)
   Zakładki z hashem, zapis plików przez arkusz udostępniania, przeciągnij
   i wklej, motywy plansz, fonty na canvasie. Reszta: narzedzia-*.js.
   ===================================================================== */
(function (g) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('nzp.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('nzp.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function toast(t) {
    const el = $('#toast'); el.textContent = t; el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function loadImg(file) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file), i = new Image();
      i.onload = () => res(i); i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('obraz')); }; i.src = u;
    });
  }
  function slug(s, d) {
    s = (s || '').trim().toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return s || d;
  }
  const liczba = (x, miejsc) => { const m = Math.pow(10, miejsc); return String(Math.round(x * m) / m).replace('.', ','); };

  function saveBlob(blob, name) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }
  /* Zapis pliku. Blob MUSI być gotowy przed kliknięciem (Safari: share() tylko w oknie aktywacji).
     Kanał: Aplikacje.wyslij (arkusz udostępniania iOS, inaczej pobranie); zapas: własne pobranie. */
  async function saveFile(blob, name, komunikat) {
    let arkusz = false;
    if (g.Aplikacje && g.Aplikacje.wyslij) {
      try { arkusz = await g.Aplikacje.wyslij(blob, name); } catch (e) { saveBlob(blob, name); }
      if (arkusz && g.Aplikacje.ostatniWynik === 'anulowano') return;   // zamknięte okno udostępniania: cisza
    } else {
      const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); arkusz = true; }
        catch (e) { if (e && e.name === 'AbortError') return; saveBlob(blob, name); }
      } else saveBlob(blob, name);
    }
    toast((komunikat || 'Pobrano plik') + (arkusz ? '' : ', znajdziesz go w Plikach, w folderze Pobrane'));
  }
  async function copy(t, komunikat) {
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'absolute'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    toast(ok ? (komunikat || 'Skopiowano') : 'Nie udało się skopiować. Zaznacz tekst i skopiuj ręcznie.');
    return ok;
  }
  function printWith(html, pageCss, gotowe) {
    $('#printArea').innerHTML = html;
    $('#pageStyle').textContent = '@media print{@page{' + pageCss + '}}';
    const imgs = [...$('#printArea').querySelectorAll('img')].filter(i => !i.complete);
    let zostalo = imgs.length;
    const druk = () => setTimeout(() => { window.print(); if (gotowe) gotowe(); }, 60);
    if (!zostalo) druk(); else imgs.forEach(i => { i.onload = i.onerror = () => { if (--zostalo === 0) druk(); }; });
  }

  /* ---------- przełączniki .seg sterowane aria-pressed ---------- */
  function seg(el, fn) {
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      [...el.querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      fn(b);
    });
  }
  function segUstaw(el, attr, val) {
    [...el.querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', x.dataset[attr] === String(val) ? 'true' : 'false'));
  }
  function wypelnij(r) { r.style.setProperty('--wypelnienie', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }

  /* ---------- motywy plansz (wspólne dla palety i kolekcji) ----------
     Wartości na sztywno, bo plansza ma wyglądać tak samo w trybie jasnym i ciemnym. */
  const MOTYWY = [
    { id: 'biel', nazwa: 'Białe', tlo: '#FFFFFF', tekst: '#2B0D1E', tekst2: '#74495E', akcent: '#B0125B' },   // tekst = --atrament, akcent = --fuksja (jasne)
    { id: 'papier', nazwa: 'Różowy papier', tlo: '#FBEEF2', tekst: '#2B0D1E', tekst2: '#74495E', akcent: '#B0125B' }, // tlo = --papier (jasny)
    { id: 'tiul', nazwa: 'Tiul', tlo: '#F6D9E3', tekst: '#2B0D1E', tekst2: '#74495E', akcent: '#B0125B' },    // tlo = --tiul (jasny)
    { id: 'aksamit', nazwa: 'Aksamit', tlo: '#1C0812', tekst: '#FBE6EE', tekst2: '#D3A5B8', akcent: '#FF7EB3' }, // ciemne --papier, --atrament, --atrament-2, --fuksja
    { id: 'wlasne', nazwa: 'Własne', tlo: null }
  ];
  function motyw(id, wlasny) {
    const m = MOTYWY.find(x => x.id === id) || MOTYWY[0];
    if (m.tlo) return m;
    const h = (wlasny || '#FFFFFF').replace('#', ''), r = parseInt(h.slice(0, 2), 16), gg = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    const jasne = (0.299 * r + 0.587 * gg + 0.114 * b) > 140;
    return Object.assign({}, jasne ? MOTYWY[0] : MOTYWY[3], { id: 'wlasne', tlo: '#' + h.toUpperCase() });
  }
  function motywySeg(segEl, colorEl, wybrany, fn) {
    segEl.innerHTML = MOTYWY.map(m => `<button type="button" data-m="${m.id}" aria-pressed="${m.id === wybrany}">${m.nazwa}</button>`).join('');
    colorEl.hidden = wybrany !== 'wlasne';
    seg(segEl, b => { colorEl.hidden = b.dataset.m !== 'wlasne'; fn(b.dataset.m); });
    colorEl.addEventListener('input', () => fn('wlasne'));
  }

  /* ---------- fonty na canvasie ---------- */
  const SZERYF = '"Bodoni Moda","Bodoni 72",Didot,Georgia,serif';
  const BEZSZERYF = 'Jost,"Avenir Next",system-ui,sans-serif';
  let fontyObietnica = null;
  function fonty() {
    if (!fontyObietnica) {
      const p = 'Zażółć gęślą jaźń ÉÈ';
      fontyObietnica = (document.fonts && document.fonts.load)
        ? Promise.all([document.fonts.load('400 120px "Bodoni Moda"', p), document.fonts.load('italic 400 120px "Bodoni Moda"', p),
            document.fonts.load('500 60px "Jost"', p), document.fonts.load('400 60px "Jost"', p)]).then(() => document.fonts.ready).catch(() => {})
        : Promise.resolve();
    }
    return fontyObietnica;
  }
  // tekst w jednej linii, skracany z wielokropkiem
  function fitLine(ctx, text, maxW) {
    text = String(text || '');
    if (ctx.measureText(text).width <= maxW) return { tekst: text, skrocony: false };
    let lo = 0, hi = text.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ctx.measureText(text.slice(0, mid).trimEnd() + '…').width <= maxW) lo = mid; else hi = mid - 1; }
    return { tekst: text.slice(0, lo).trimEnd() + '…', skrocony: true };
  }

  /* ---------- zakładki ---------- */
  const PLIKI = {};   // id zakładki → funkcja(files) dla przeciągnij / wklej
  const ZAKLADKI = ['wzor', 'paleta', 'kalk', 'rozm', 'kol'];
  function pokaz(t, zapisz) {
    if (!ZAKLADKI.includes(t)) return false;
    $$('.tabs [role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t ? 'true' : 'false'));
    $$('.sekcja').forEach(s => { s.hidden = s.id !== t; });
    store.set('tab', t);
    if (zapisz && location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
    document.dispatchEvent(new CustomEvent('nz-zakladka', { detail: t }));
    return true;
  }
  const aktywna = () => { const b = $('.tabs [aria-selected="true"]'); return b ? b.dataset.t : 'wzor'; };

  /* ---------- przeciągnij i upuść, wklej ---------- */
  const obrazy = list => [...(list || [])].filter(f => f && /^image\//.test(f.type));
  function strefa(drop, tab) {
    let licz = 0;
    const off = () => { licz = 0; drop.classList.remove('nad'); };
    drop.addEventListener('dragenter', e => { e.preventDefault(); licz++; drop.classList.add('nad'); });
    drop.addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; drop.classList.add('nad'); });
    drop.addEventListener('dragleave', () => { if (--licz <= 0) off(); });
    drop.addEventListener('drop', e => {
      e.preventDefault(); off();
      const f = obrazy(e.dataTransfer && e.dataTransfer.files);
      if (!f.length) { toast('To nie jest obraz. Wybierz PNG albo JPG.'); return; }
      if (PLIKI[tab]) PLIKI[tab](f);
    });
  }
  function start() {
    $$('.tabs [role=tab]').forEach(b => b.addEventListener('click', () => pokaz(b.dataset.t, true)));
    addEventListener('hashchange', () => pokaz(location.hash.slice(1), false));
    const z = location.hash.slice(1);
    if (!pokaz(z, false)) pokaz(store.get('tab', 'wzor'), false) || pokaz('wzor', false);
    [['#patDrop', 'wzor'], ['#palDrop', 'paleta'], ['#kolDrop', 'kol']].forEach(([s, t]) => { const d = $(s); if (d) strefa(d, t); });
    // upuszczenie obok strefy nie otwiera obrazu w przeglądarce
    addEventListener('dragover', e => e.preventDefault());
    addEventListener('drop', e => e.preventDefault());
    document.addEventListener('paste', e => {
      // Wklej.zZdarzenia czyta też e.clipboardData.items (Safari, obraz skopiowany w Procreate)
      const f = g.Wklej ? g.Wklej.zZdarzenia(e) : obrazy(e.clipboardData && e.clipboardData.files);
      if (!f.length) return;          // zwykły tekst wkleja się do pól jak zawsze
      const t = aktywna();
      if (!PLIKI[t]) { toast('Wklejony obraz trafia do podglądu wzoru, palety albo kolekcji. Otwórz jedną z tych zakładek.'); return; }
      e.preventDefault(); PLIKI[t](f);
    });
    $$('input[type=range]').forEach(r => { wypelnij(r); r.addEventListener('input', () => wypelnij(r)); });
    $$('.drop input[type=file]').forEach(inp => inp.addEventListener('change', () => {
      const t = inp.closest('.sekcja').id, f = obrazy(inp.files);
      if (inp.files.length && !f.length) toast('Ten plik to nie obraz. Wybierz PNG albo JPG.');
      if (f.length && PLIKI[t]) PLIKI[t](f);
      inp.value = '';
    }));
  }
  // napis strefy po wczytaniu pliku
  function napisStrefy(drop, t) { const s = drop.querySelector('[data-napis]'); if (s) s.textContent = t; }

  g.NZ = { $, $$, store, toast, esc, loadImg, slug, liczba, saveBlob, saveFile, copy, printWith, seg, segUstaw, wypelnij,
    MOTYWY, motyw, motywySeg, fonty, fitLine, SZERYF, BEZSZERYF, PLIKI, pokaz, aktywna, start, napisStrefy };
})(window);
