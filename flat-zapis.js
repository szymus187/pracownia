/* Własne rysunki techniczne (tryb Własny w Rysunku technicznym): zapis w IndexedDB.
   Baza pracownia-wlasne-rysunki, wersja 1, magazyn rysunki (keyPath id). Rekord to Rysunek z FlatSciezki
   (ARCHITEKTURA.md §4) plus pole mini (SVG miniatury przodu, najwyżej ok. 30 KB) do listy Zapisanych rysunków.
   Każda operacja otwiera bazę i zamyka ją po sobie; odczyt nie zakłada bazy, której jeszcze nie ma.

   API (window.FlatZapis):
     lista()              → Promise<[{id, nazwa, zmiana, mini}]>, od ostatnio zmienionego
     wez(id)              → Promise<Rysunek|null> (przez FlatSciezki.popraw, gdy jest)
     zapisz(r)            → Promise<Rysunek>  ustawia zmiana = Date.now() i mini
     usun(id)             → Promise<void>
     kafle()              → Promise<Set<id>>  własne kafelki wzoru użyte w zapisanych rysunkach (sprzątanie pracownia-rysunek/kafle)
     biezacy()            → id rysunku otwartego w trybie Własny albo null (localStorage pracownia-rysunek-wlasny-biezacy: {id})
     ustawBiezacy(id|null)
   Błędy mają pole kod: 'miejsce' (brak miejsca na urządzeniu), 'baza' (IndexedDB nie działa), 'brak' (nie ma rekordu przy zapisie bez id). */
(function (root) {
  'use strict';
  const BAZA = 'pracownia-wlasne-rysunki', WERSJA = 1, MAGAZYN = 'rysunki', KLUCZ_BIEZACY = 'pracownia-rysunek-wlasny-biezacy';
  const ID_OK = /^[\w-]{1,40}$/;

  function blad(kod, e) {
    const b = new Error(kod === 'miejsce' ? 'Brak miejsca na urządzeniu.' : kod === 'brak' ? 'Nie ma takiego rysunku.' : 'Baza rysunków nie działa.');
    b.kod = kod; if (e) b.przyczyna = e; return b;
  }
  const naBlad = (e) => (e && e.kod ? e : blad(e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || '')) ? 'miejsce' : 'baza', e));

  // baza do odczytu: gdy jej nie ma, null (nic nie zakłada)
  function otworzIstniejaca() {
    return new Promise((res) => {
      if (!root.indexedDB) return res(null);
      let r; try { r = indexedDB.open(BAZA); } catch (e) { return res(null); }
      let nowa = false;
      r.onupgradeneeded = () => { nowa = true; try { r.transaction.abort(); } catch (e) { /* przerwany */ } };
      r.onsuccess = () => {
        const d = r.result;
        if (nowa || !d.objectStoreNames.contains(MAGAZYN)) { d.close(); return res(null); }
        d.onversionchange = () => d.close(); res(d);
      };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); res(null); };
      r.onblocked = () => res(null);
    });
  }
  function otworzDoZapisu() {
    return new Promise((res, rej) => {
      if (!root.indexedDB) return rej(blad('baza'));
      let r; try { r = indexedDB.open(BAZA, WERSJA); } catch (e) { return rej(blad('baza', e)); }
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(MAGAZYN)) r.result.createObjectStore(MAGAZYN, {keyPath: 'id'}); };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res(d); };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); rej(naBlad(r.error)); };
      r.onblocked = () => rej(blad('baza'));
    });
  }
  const zadanie = (q) => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const koniec = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

  async function czytaj(fn) {
    const d = await otworzIstniejaca(); if (!d) return null;
    try { const tx = d.transaction(MAGAZYN, 'readonly'); const w = await zadanie(fn(tx.objectStore(MAGAZYN))); return w; }
    catch (e) { throw naBlad(e); } finally { d.close(); }
  }
  async function pisz(fn) {
    const d = await otworzDoZapisu();
    try { const tx = d.transaction(MAGAZYN, 'readwrite'); fn(tx.objectStore(MAGAZYN)); await koniec(tx); }
    catch (e) { throw naBlad(e); } finally { d.close(); }
  }

  const FS = () => root.FlatSciezki;
  const popraw = (r) => { const fs = FS(); try { return fs && fs.popraw ? fs.popraw(r) : r; } catch (e) { return null; } };

  async function lista() {
    const wsz = (await czytaj((s) => s.getAll())) || [];
    return wsz.filter((r) => r && typeof r.id === 'string' && ID_OK.test(r.id))
      .map((r) => ({id: r.id, nazwa: String(r.nazwa || 'Własny rysunek').slice(0, 60), zmiana: Number.isFinite(r.zmiana) ? r.zmiana : 0, mini: typeof r.mini === 'string' ? r.mini : ''}))
      .sort((a, b) => b.zmiana - a.zmiana);
  }
  async function wez(id) {
    if (typeof id !== 'string' || !ID_OK.test(id)) return null;
    const r = await czytaj((s) => s.get(id));
    if (!r) return null;
    const p = popraw(r);
    if (p && typeof p === 'object') { p.id = r.id; return p; }
    return null;
  }
  async function zapisz(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !ID_OK.test(r.id)) throw blad('brak');
    const fs = FS(), rek = Object.assign({}, r, {zmiana: Date.now()});
    if (!Number.isFinite(rek.utw)) rek.utw = rek.zmiana;
    let mini = '';
    try { mini = fs && fs.mini ? String(fs.mini(rek, 'przod') || '') : ''; } catch (e) { mini = ''; }
    rek.mini = mini.length <= 40000 ? mini : '';
    await pisz((s) => s.put(rek));
    if (root.navigator && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    delete rek.mini;
    return rek;
  }
  async function usun(id) {
    if (typeof id !== 'string' || !ID_OK.test(id)) return;
    const d = await otworzIstniejaca(); if (!d) return;
    d.close(); await pisz((s) => s.delete(id));
  }
  async function kafle() {
    const wsz = (await czytaj((s) => s.getAll())) || [];
    return new Set(wsz.map((r) => r && r.wypelnienie && r.wypelnienie.kafel && r.wypelnienie.kafel.id).filter((v) => typeof v === 'string'));
  }
  function biezacy() {
    try { const v = JSON.parse(localStorage.getItem(KLUCZ_BIEZACY) || 'null'); return v && typeof v.id === 'string' && ID_OK.test(v.id) ? v.id : null; }
    catch (e) { return null; }
  }
  function ustawBiezacy(id) {
    try {
      if (id == null) localStorage.removeItem(KLUCZ_BIEZACY);
      else if (typeof id === 'string' && ID_OK.test(id)) localStorage.setItem(KLUCZ_BIEZACY, JSON.stringify({id}));
    } catch (e) { /* bez pamięci: rysunek i tak jest w bazie */ }
  }

  root.FlatZapis = {lista, wez, zapisz, usun, kafle, biezacy, ustawBiezacy, BAZA, WERSJA, MAGAZYN, KLUCZ_BIEZACY};
})(typeof window !== 'undefined' ? window : this);
