/* =====================================================================
   Wklej obraz (np. z Procreate: trzy palce w dół, Kopiuj; albo Czynności, Dodaj, Kopiuj).
   Safari podaje skopiowaną warstwę stronie jako obraz przy wklejaniu.

   Wklej.podlacz({
     naObrazy: files => {},     // dostaje tablicę File (tylko obrazy)
     po: element,               // wstaw przycisk „Wklej obraz” zaraz za elementem (w rzędzie .przyciski)
     obok: element,             // albo wstaw sam przycisk obok elementu (w istniejącym pasku)
     przycisk: button,          // albo podepnij istniejący przycisk
     sluchaj: true,             // nasłuchuj zdarzenia „paste” na stronie (false, gdy strona ma już swoje)
     kiedy: () => true,         // czy wklejanie trafia teraz tutaj (np. otwarta zakładka)
     toast: msg => {}           // komunikat strony; domyślnie #toast z klasą .on
   })
   Wklej.zZdarzenia(ev) → File[]          obrazy z ClipboardEvent / DataTransfer
   Wklej.zSchowka() → Promise<File[]>      navigator.clipboard.read(); błąd, gdy Safari nie da dostępu
   ===================================================================== */
(function (g) {
  'use strict';
  const NAPIS = 'Wklej obraz';
  const BRAK_DOSTEPU = 'Safari nie dało dostępu do schowka. Dotknij pole i wybierz Wklej.';
  const BRAK_OBRAZU = 'W schowku nie ma obrazu. W Procreate skopiuj warstwę (trzy palce w dół, Kopiuj) i spróbuj jeszcze raz.';
  const ROZSZ = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'image/tiff': 'tif' };

  function nazwa(typ, i) {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return 'wklejony-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) +
      (i ? '-' + (i + 1) : '') + '.' + (ROZSZ[typ] || 'png');
  }
  // Blob bez nazwy (schowek) → File z nazwą, żeby strony mogły podpisać obraz
  function naPlik(b, i) {
    const typ = b.type || 'image/png';
    if (b instanceof File && b.name && !/^image\.(png|jpe?g)$/i.test(b.name)) return b;
    return new File([b], nazwa(typ, i), { type: typ, lastModified: Date.now() });
  }
  const toObraz = f => f && /^image\//.test(f.type || '');

  function zZdarzenia(ev) {
    const dt = ev && (ev.clipboardData || ev.dataTransfer); if (!dt) return [];
    let pl = [...(dt.files || [])].filter(toObraz);
    if (!pl.length && dt.items) for (const it of dt.items) if (it.kind === 'file' && /^image\//.test(it.type)) { const f = it.getAsFile(); if (f) pl.push(f); }
    return pl.map(naPlik);
  }

  async function zSchowka() {
    if (!navigator.clipboard || !navigator.clipboard.read) { const e = new Error(BRAK_DOSTEPU); e.kod = 'brak-api'; throw e; }
    let elementy;
    try { elementy = await navigator.clipboard.read(); }
    catch (err) { const e = new Error(BRAK_DOSTEPU); e.kod = 'brak-dostepu'; e.przyczyna = err; throw e; }
    const out = [];
    for (const it of elementy) {
      const typ = (it.types || []).find(t => /^image\//.test(t));
      if (!typ) continue;
      try { out.push(naPlik(await it.getType(typ), out.length)); } catch (e) {}
    }
    return out;
  }

  function domyslnyToast(t) {
    const el = document.getElementById('toast') || document.querySelector('.toast'); if (!el) return;
    el.textContent = t; el.classList.add('on');
    clearTimeout(domyslnyToast.t); domyslnyToast.t = setTimeout(() => el.classList.remove('on'), 4000);
  }

  // pole zapasowe: stuknięcie pokazuje systemowe „Wklej”; zdarzenie paste idzie dalej do strony
  function pole(po) {
    const d = document.createElement('div');
    d.className = 'drop wklej-pole';
    d.contentEditable = 'true';
    d.setAttribute('inputmode', 'none');
    d.setAttribute('role', 'textbox');
    d.setAttribute('aria-label', 'Pole do wklejania obrazu');
    const tekst = 'Dotknij tutaj i wybierz Wklej';
    d.textContent = tekst;
    d.style.cssText = 'min-height:var(--dotyk,44px);margin:0;flex:1 1 220px;cursor:text;-webkit-user-select:text;user-select:text;display:none';
    // tekst wklejony zamiast obrazu nie zostaje w polu
    d.addEventListener('input', () => { if (d.textContent !== tekst) d.textContent = tekst; });
    po.insertAdjacentElement('afterend', d);
    return d;
  }

  function podlacz(o) {
    o = o || {};
    const naObrazy = o.naObrazy || (() => {});
    const toast = o.toast || domyslnyToast;
    const kiedy = o.kiedy || (() => true);
    let btn = o.przycisk || null, poleEl = null;
    if (!btn && (o.po || o.obok || o.w)) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = o.klasa || 'btn alt mala'; btn.textContent = o.etykieta || NAPIS;
      if (o.obok) o.obok.insertAdjacentElement('afterend', btn);
      else {
        const rz = document.createElement('div'); rz.className = 'przyciski wklej-rzad';
        rz.style.marginTop = 'var(--o-3)';
        rz.appendChild(btn);
        if (o.w) o.w.appendChild(rz); else o.po.insertAdjacentElement('afterend', rz);
      }
    }
    if (btn) {
      btn.addEventListener('click', async () => {
        if (btn.getAttribute('aria-busy') === 'true') return;
        btn.setAttribute('aria-busy', 'true');
        try {
          const pl = await zSchowka();
          if (pl.length) { if (poleEl) poleEl.style.display = 'none'; await naObrazy(pl); }
          else toast(BRAK_OBRAZU);
        } catch (e) {
          toast(BRAK_DOSTEPU);
          if (!poleEl) poleEl = pole(btn);
          poleEl.style.display = '';
          try { poleEl.focus({ preventScroll: true }); } catch (_) {}
        } finally { btn.removeAttribute('aria-busy'); }
      });
    }
    let odlacz = () => {};
    if (o.sluchaj !== false) {
      const h = ev => {
        const t = ev.target, wPolu = t && t.closest && t.closest('.wklej-pole');
        if (!wPolu && t && (t.matches && t.matches('input, textarea, select') || t.isContentEditable)) return;
        if (!kiedy()) return;
        const pl = zZdarzenia(ev);
        if (!pl.length) { if (wPolu) { ev.preventDefault(); toast(BRAK_OBRAZU); } return; }
        ev.preventDefault();
        if (wPolu) wPolu.style.display = 'none';
        naObrazy(pl);
      };
      document.addEventListener('paste', h);
      odlacz = () => document.removeEventListener('paste', h);
    }
    return { przycisk: btn, odlacz };
  }
  // strona z własnym „paste”: po udanym wklejeniu z pola zapasowego schowaj pole (jeden nasłuch na stronę)
  document.addEventListener('paste', ev => {
    const w = ev.target && ev.target.closest && ev.target.closest('.wklej-pole');
    if (w && zZdarzenia(ev).length) setTimeout(() => { w.style.display = 'none'; }, 0);
  });

  g.Wklej = { podlacz, zZdarzenia, zSchowka, NAPIS };
})(window);
