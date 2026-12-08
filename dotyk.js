/* =====================================================================
   Pracownia — rysik i palce na płótnach (window.Dotyk)
     Dotyk.rodzaj(ev)                  → 'rysik' | 'palec' | 'mysz'
     Dotyk.chron(el, {cofnij, ponow}?) → {odrzucony(id)}
       Odrzucanie dłoni: gdy rysik dotyka płótna (i do 400 ms po oderwaniu), dotyk palcem nie dociera do strony.
       Dotyk, który zaczął się do 300 ms przed rysikiem (dłoń opiera się zwykle pierwsza), dostaje u strony pointercancel.
       Duży ślad (szerokość albo wysokość ≥ 40 px) jest odrzucany, gdy na tym urządzeniu użyto już rysika.
       Dwa i więcej palców: ruch dociera do strony dopiero po przesunięciu o 10 px, więc samo stuknięcie niczego nie zmienia.
       Z cofnij/ponow: stuknięcie dwoma palcami cofa, trzema ponawia (jak w Procreate).
     Dotyk.skroty({cofnij, ponow})     → ⌘Z / Ctrl+Z cofa, ⇧⌘Z / Ctrl+Y ponawia (poza polami do pisania)
     Dotyk.rysikUzyty()                → true, gdy na tym urządzeniu użyto już rysika (klucz pracownia-rysik)
     Każda strona z tym modułem: ⌘Enter / Ctrl+Enter dotyka pierwszego czynnego przycisku wysyłki w pasku.
   Słuchacze siedzą na document w fazie przechwytywania, więc działają przed słuchaczami strony także na samym płótnie
   (WebKit przy celu zdarzenia woła słuchaczy w kolejności dodania) i strona nie musi zmieniać swoich.
   ===================================================================== */
(function (g) {
  'use strict';
  const KLUCZ = 'pracownia-rysik';
  let uzyty = null;
  function rysikUzyty() {
    if (uzyty === null) { try { uzyty = localStorage.getItem(KLUCZ) === '1'; } catch (e) { uzyty = false; } }
    return uzyty;
  }
  function zapamietaj() {
    if (uzyty) return;
    uzyty = true;
    try { localStorage.setItem(KLUCZ, '1'); } catch (e) { /* bez miejsca: działa do końca wizyty */ }
  }
  const rodzaj = (ev) => ev.pointerType === 'pen' ? 'rysik' : ev.pointerType === 'touch' ? 'palec' : 'mysz';
  function zablokuj(ev) { ev.stopImmediatePropagation(); if (ev.cancelable) ev.preventDefault(); }

  const chronione = new Set();
  const korzen = (t) => { for (const el of chronione) if (el === t || (el.contains && el.contains(t))) return el; return null; };
  function chron(el, opcje) {
    if (!el) return null;
    if (el.__dotyk) { if (opcje) Object.assign(el.__dotyk.opcje, opcje); return el.__dotyk; }
    const o = { opcje: Object.assign({}, opcje), pioro: new Set(), pioroKoniec: -1e9, odrzucone: new Set(), palce: new Map(), sesja: null };
    o.odrzucony = (id) => o.odrzucone.has(id);
    el.__dotyk = o; chronione.add(el);
    return o;
  }
  let przepusc = false;
  const stanDla = (ev) => {
    if (przepusc) return null;
    const el = korzen(ev.target);
    if (el) return el.__dotyk;
    // przechwycony wskaźnik po wyjściu poza płótno: znajdź płótno, które go zna
    for (const e of chronione) { const o = e.__dotyk; if (o.palce.has(ev.pointerId) || o.odrzucone.has(ev.pointerId) || o.pioro.has(ev.pointerId)) return o; }
    return null;
  };
  function anulujUStrony(cel, id, p) {
    przepusc = true;
    try { cel.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', isPrimary: false, bubbles: true, clientX: p.x, clientY: p.y })); }
    catch (e) { /* stara przeglądarka bez konstruktora PointerEvent */ }
    przepusc = false;
  }
  document.addEventListener('pointerdown', (ev) => {
    const o = stanDla(ev); if (!o) return;
    if (ev.pointerType === 'pen') {
      o.pioro.add(ev.pointerId); zapamietaj();
      for (const [id, p] of o.palce) {
        if (ev.timeStamp - p.t0 < 300) { o.palce.delete(id); o.odrzucone.add(id); anulujUStrony(p.cel, id, p); }
      }
      if (o.sesja && !o.palce.size) o.sesja = null;
      return;
    }
    if (ev.pointerType !== 'touch') return;
    const duzy = rysikUzyty() && Math.max(ev.width || 0, ev.height || 0) >= 40;
    if (o.pioro.size || ev.timeStamp - o.pioroKoniec < 400 || duzy) { o.odrzucone.add(ev.pointerId); zablokuj(ev); return; }
    o.palce.set(ev.pointerId, { x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, t0: ev.timeStamp, ruszony: false, cel: ev.target });
    if (!o.sesja) o.sesja = { t0: ev.timeStamp, maks: 0, ruch: false };
    o.sesja.maks = Math.max(o.sesja.maks, o.palce.size);
  }, true);
  document.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'pen') return;
    const o = stanDla(ev); if (!o) return;
    if (o.odrzucone.has(ev.pointerId)) { zablokuj(ev); return; }
    const p = o.palce.get(ev.pointerId); if (!p) return;
    p.x = ev.clientX; p.y = ev.clientY;
    if (!p.ruszony && Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) > 10) { p.ruszony = true; if (o.sesja) o.sesja.ruch = true; }
    if (o.palce.size >= 2 && ![...o.palce.values()].some((q) => q.ruszony)) zablokuj(ev);
  }, true);
  function koniec(ev) {
    const o = stanDla(ev); if (!o) return;
    if (ev.pointerType === 'pen') { o.pioro.delete(ev.pointerId); o.pioroKoniec = ev.timeStamp; return; }
    if (o.odrzucone.delete(ev.pointerId)) { zablokuj(ev); return; }
    if (!o.palce.delete(ev.pointerId)) return;
    if (!o.palce.size && o.sesja) {
      const s = o.sesja; o.sesja = null;
      if (!s.ruch && ev.type === 'pointerup' && ev.timeStamp - s.t0 < 350) {
        const fn = s.maks === 2 ? o.opcje.cofnij : s.maks === 3 ? o.opcje.ponow : null;
        if (fn) { try { fn(); } catch (e) { console.warn('Dotyk', e); } }
      }
    }
  }
  document.addEventListener('pointerup', koniec, true);
  document.addEventListener('pointercancel', koniec, true);

  const doPisania = (t) => !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
  function skroty(o) {
    document.addEventListener('keydown', (ev) => {
      if (!(ev.metaKey || ev.ctrlKey) || ev.altKey || doPisania(ev.target)) return;
      const k = ev.key.toLowerCase();
      if (k === 'z' && !ev.shiftKey && o.cofnij) { ev.preventDefault(); o.cofnij(); }
      else if (((k === 'z' && ev.shiftKey) || k === 'y') && o.ponow) { ev.preventDefault(); o.ponow(); }
    });
  }
  // ⌘Enter: pierwszy czynny przycisk wysyłki w pasku (ten sam, który dotyka się palcem)
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || !(ev.metaKey || ev.ctrlKey) || ev.altKey || ev.shiftKey) return;
    if (document.documentElement.hasAttribute('data-pyta')) return;
    const b = [...document.querySelectorAll('.pasek-akcje [data-wyslij], .pasek-akcje > .btn:not(.alt):not(.cichy)')]
      .find((x) => !x.disabled && !x.hidden && x.offsetParent !== null);
    if (b) { ev.preventDefault(); b.click(); }
  });

  g.Dotyk = { rodzaj, chron, skroty, rysikUzyty };
})(window);
