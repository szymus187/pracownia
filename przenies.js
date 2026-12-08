/* =====================================================================
   Pracownia — obraz prosto do Procreate: schowek i przeciąganie (window.Przenies)
     Przenies.kopiuj(btn, zrob, {toast, co = 'PNG'})
       Przycisk „Kopiuj PNG”. ClipboardItem z obietnicą powstaje w tym samym dotknięciu, więc zrob() może liczyć plik
       po await (Safari i Chromium czekają na obietnicę). Bez schowka obrazów przycisk znika (hidden).
       Toast: „Skopiowano PNG. W Procreate: trzy palce w dół i Wklej albo Czynności, Dodaj, Wklej.”
     Przenies.uchwyt(miejsce, {podpis}) → {ustaw(blob | null)}
       Miniatura prawdziwego pliku pod podglądem. Przytrzymujesz ją i przeciągasz do Procreate obok (Split View,
       Slide Over) albo do Plików: upuszcza się cały plik, nie miniatura. Bez pliku (null) uchwyt jest schowany.
   Bez zależności; toast podaje strona.
   ===================================================================== */
(function (g) {
  'use strict';
  const mozeKopiowacObraz = () => !!(navigator.clipboard && navigator.clipboard.write && g.ClipboardItem);
  function kopiuj(btn, zrob, o) {
    o = Object.assign({ co: 'PNG', toast: () => {} }, o);
    if (!btn) return;
    if (!mozeKopiowacObraz()) { btn.hidden = true; return; }
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-busy')) return;
      btn.setAttribute('aria-busy', 'true');
      let p;
      try {
        // obietnica w ClipboardItem: zapis zaczyna się teraz, w geście, a plik dochodzi później
        const plik = Promise.resolve().then(zrob).then((b) => { if (!b) throw new Error('brak pliku'); return b.type === 'image/png' ? b : new Blob([b], { type: 'image/png' }); });
        p = navigator.clipboard.write([new ClipboardItem({ 'image/png': plik })]);
      } catch (e) { p = Promise.reject(e); }
      p.then(() => o.toast('Skopiowano ' + o.co + '. W Procreate: trzy palce w dół i Wklej albo Czynności, Dodaj, Wklej.'),
        (e) => { try { console.warn('Kopiuj', e); } catch (_) {} o.toast('Nie udało się skopiować. Użyj „Wyślij ' + o.co + '”.'); })
        .then(() => btn.removeAttribute('aria-busy'));
    });
  }

  let styl = false;
  function dodajStyl() {
    if (styl) return; styl = true;
    const s = document.createElement('style');
    s.textContent = '.przenies{display:flex;align-items:center;gap:var(--o-3);margin:var(--o-3) 0 0;min-height:var(--dotyk)}' +
      '.przenies img{flex:none;width:72px;height:72px;object-fit:contain;background:#fff;border:1px solid var(--nitka);' +
      '-webkit-user-drag:element;-webkit-touch-callout:default;cursor:grab}' +
      '.przenies figcaption{font-size:var(--t-xs);line-height:1.35;color:var(--atrament-2)}';
    document.head.appendChild(s);
  }
  function uchwyt(miejsce, o) {
    o = Object.assign({ podpis: 'Przytrzymaj miniaturę i przeciągnij ją do Procreate obok (Split View). Trafi tam cały plik PNG.' }, o);
    if (!miejsce) return { ustaw() {} };
    dodajStyl();
    const f = document.createElement('figure'); f.className = 'przenies'; f.hidden = true;
    const img = document.createElement('img'); img.draggable = true; img.alt = 'Gotowy plik PNG do przeciągnięcia';
    const cap = document.createElement('figcaption'); cap.textContent = o.podpis;
    f.append(img, cap); miejsce.appendChild(f);
    let url = null, biezacy = null;
    img.addEventListener('dragstart', (e) => {
      // komputer: w przeciąganiu jest też plik (Finder, inne aplikacje)
      try { if (biezacy && e.dataTransfer && e.dataTransfer.items) e.dataTransfer.items.add(new File([biezacy], o.nazwa ? o.nazwa() : 'pracownia.png', { type: 'image/png' })); } catch (_) {}
    });
    return {
      ustaw(blob) {
        if (blob === biezacy) return;
        biezacy = blob || null;
        if (url) { const stary = url; setTimeout(() => URL.revokeObjectURL(stary), 60000); url = null; }
        if (!blob) { f.hidden = true; img.removeAttribute('src'); return; }
        url = URL.createObjectURL(blob); img.src = url; f.hidden = false;
      },
    };
  }
  g.Przenies = { kopiuj, uchwyt, mozeKopiowacObraz };
})(window);
