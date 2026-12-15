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
    // kopia z typem octet-stream: Safari na iPadzie otwiera PDF z prawdziwym typem w tej samej karcie (jak Aplikacje.pobierz)
    const u = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' })), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  /* Wysłanie pliku. Blob MUSI być gotowy przed dotknięciem (Safari: share() tylko w oknie aktywacji).
     Kanał: Aplikacje.wyslijPlik (arkusz udostępniania, inaczej pobranie; plik trafia do Teczki i daje punkty
     strony, na której działa moduł: na stronie-gospodarzu to jej narzędzie). Toast: Aplikacje.komunikat,
     po anulowaniu cisza. `komunikat` to stary napis „Pobrano X”: z niego bierze się samo „X”. */
  async function saveFile(blob, name, komunikat) {
    const co = String(komunikat || 'plik').replace(/^(Pobrano|Wysłano|Zapisano)\s+/i, '');
    if (g.Aplikacje && g.Aplikacje.wyslijPlik) {
      const meta = {};
      if (opcjeStartu.narzedzie) meta.narzedzie = opcjeStartu.narzedzie;
      if (opcjeStartu.wznow) meta.wznow = opcjeStartu.wznow;
      let wynik = 'pobrano';
      try { wynik = await g.Aplikacje.wyslijPlik(blob, name, meta); } catch (e) { saveBlob(blob, name); }
      const t = g.Aplikacje.komunikat ? g.Aplikacje.komunikat(wynik, co, name) : '';
      if (t) toast(t);
      return;
    }
    let arkusz = false;
    {
      const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); arkusz = true; }
        catch (e) { if (e && e.name === 'AbortError') return; saveBlob(blob, name); }
      } else saveBlob(blob, name);
    }
    toast(arkusz ? 'Wysłano ' + co : 'Pobieram ' + co + '. Plik trafi do folderu Pobrane w Plikach.');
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
     Plansza wygląda tak samo w trybie jasnym i ciemnym, więc tusz to stałe wartości tokenów z DESIGN.md
     (jasne --tekst i --tekst-2 na jasnych planszach, ciemne --tlo, --tekst, --tekst-2 na „Aksamicie”).
     Akcent i tło „Tiulu” idą za kolorem Pracowni na tym iPadzie: rola z Kolor.plotno() (kolor.js),
     czytana w chwili rysowania przez motyw(). „Różowy papier” zostaje różowy: to nazwa koloru papieru,
     nie barwa aplikacji (DESIGN.md, „Kolor aplikacji”). */
  const TUSZ = { tekst: '#141414', tekst2: '#5B5B66' };                 // --tekst, --tekst-2 (jasne)
  const TUSZ_NOC = { tlo: '#15161B', tekst: '#FFFFFF', tekst2: '#A1A1AA' }; // --tlo, --tekst, --tekst-2 (ciemne)
  const MOTYWY = [
    { id: 'biel', nazwa: 'Białe', tlo: '#FFFFFF', ...TUSZ, akcentPlotno: 'fuksja' },
    { id: 'papier', nazwa: 'Różowy papier', tlo: '#FBEEF2', ...TUSZ, akcent: '#D6006E' }, // treść: róż papieru i jego fuksja
    { id: 'tiul', nazwa: 'Tiul', tloPlotno: 'tiul', ...TUSZ, akcentPlotno: 'fuksja' },
    { id: 'aksamit', nazwa: 'Aksamit', ...TUSZ_NOC, akcentPlotno: 'nocLinia' },
    { id: 'wlasne', nazwa: 'Własne' }
  ];
  // motyw z kolorami do rysowania: {id, nazwa, tlo, tekst, tekst2, akcent}
  function wKolorze(m) {
    const p = Kolor.plotno(), o = Object.assign({}, m);
    if (m.akcentPlotno) o.akcent = p[m.akcentPlotno];
    if (m.tloPlotno) o.tlo = p[m.tloPlotno];
    delete o.akcentPlotno; delete o.tloPlotno;
    return o;
  }
  function motyw(id, wlasny) {
    const m = MOTYWY.find(x => x.id === id) || MOTYWY[0];
    if (m.id !== 'wlasne') return wKolorze(m);
    const h = (wlasny || '#FFFFFF').replace('#', ''), r = parseInt(h.slice(0, 2), 16), gg = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    const jasne = (0.299 * r + 0.587 * gg + 0.114 * b) > 140;
    return Object.assign(wKolorze(jasne ? MOTYWY[0] : MOTYWY[3]), { id: 'wlasne', tlo: '#' + h.toUpperCase() });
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
  // opcjeStartu.tylko: moduł działa jako gość jednej zakładki na stronie-gospodarzu (PLAN-UKLAD.md 3.2)
  let opcjeStartu = {};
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
  const aktywna = () => {
    if (opcjeStartu.tylko) return opcjeStartu.tylko;
    const b = $('.tabs [aria-selected="true"]'); return b ? b.dataset.t : 'wzor';
  };
  // czy sekcja zakładki jest teraz widoczna (gość u gospodarza przyjmuje wklejone obrazy tylko wtedy)
  const widoczna = t => { const s = document.getElementById(t); return !!(s && s.getClientRects().length); };
  // gospodarz woła po pokazaniu swojej zakładki z gościem (odświeża podgląd jak dawne przełączenie zakładki)
  function pokazany() { if (opcjeStartu.tylko) document.dispatchEvent(new CustomEvent('nz-zakladka', { detail: opcjeStartu.tylko })); }

  /* ---------- przeciągnij i upuść, wklej ---------- */
  const obrazy = list => [...(list || [])].filter(f => f && (/^image\//.test(f.type) || /\.procreate$/i.test(f.name || '')));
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
  /* start()                                       narzedzia.html: pięć zakładek, hash, zapis nzp.tab
     start({tylko: 'paleta', narzedzie?, wznow?})  gość jednej zakładki u gospodarza: bez paska zakładek, bez nzp.tab,
       bez pisania do location.hash; wklejanie, suwaki i strefa pliku tylko w sekcji #<tylko>;
       narzedzie i wznow idą do Teczki przy każdym saveFile. */
  function start(opcje) {
    opcjeStartu = Object.assign({}, opcje || {});
    const tylko = ZAKLADKI.includes(opcjeStartu.tylko) ? opcjeStartu.tylko : null;
    opcjeStartu.tylko = tylko;
    const zakres = tylko ? document.getElementById(tylko) : document;
    if (!zakres) return;
    if (!tylko) {
      $$('.tabs [role=tab]').forEach(b => b.addEventListener('click', () => pokaz(b.dataset.t, true)));
      addEventListener('hashchange', () => pokaz(location.hash.slice(1), false));
      const z = location.hash.slice(1);
      if (!pokaz(z, false)) pokaz(store.get('tab', 'wzor'), false) || pokaz('wzor', false);
    }
    [['#patDrop', 'wzor'], ['#palDrop', 'paleta'], ['#kolDrop', 'kol']].forEach(([s, t]) => { const d = $(s); if (d && (!tylko || t === tylko)) strefa(d, t); });
    // upuszczenie obok strefy nie otwiera obrazu w przeglądarce
    addEventListener('dragover', e => e.preventDefault());
    addEventListener('drop', e => e.preventDefault());
    document.addEventListener('paste', e => {
      // Wklej.zZdarzenia czyta też e.clipboardData.items (Safari, obraz skopiowany w Procreate)
      const f = g.Wklej ? g.Wklej.zZdarzenia(e) : obrazy(e.clipboardData && e.clipboardData.files);
      if (!f.length) return;          // zwykły tekst wkleja się do pól jak zawsze
      const t = aktywna();
      if (tylko) { if (widoczna(tylko) && PLIKI[t]) { e.preventDefault(); PLIKI[t](f); } return; }
      if (!PLIKI[t]) { toast('Wklejony obraz trafia do podglądu wzoru, palety albo kolekcji. Otwórz jedną z tych zakładek.'); return; }
      e.preventDefault(); PLIKI[t](f);
    });
    [...zakres.querySelectorAll('input[type=range]')].forEach(r => { wypelnij(r); r.addEventListener('input', () => wypelnij(r)); });
    [...zakres.querySelectorAll('.drop input[type=file]')].forEach(inp => inp.addEventListener('change', () => {
      const sek = inp.closest('.sekcja'), t = tylko || (sek && sek.id), f = obrazy(inp.files);
      if (inp.files.length && !f.length) toast('Ten plik to nie obraz. Wybierz PNG albo JPG.');
      if (f.length && PLIKI[t]) PLIKI[t](f);
      inp.value = '';
    }));
  }
  // napis strefy po wczytaniu pliku
  function napisStrefy(drop, t) { const s = drop.querySelector('[data-napis]'); if (s) s.textContent = t; }

  g.NZ = { $, $$, store, toast, esc, loadImg, slug, liczba, saveBlob, saveFile, copy, printWith, seg, segUstaw, wypelnij,
    MOTYWY, motyw, motywySeg, fonty, fitLine, SZERYF, BEZSZERYF, PLIKI, pokaz, aktywna, pokazany, start, napisStrefy };
})(window);
