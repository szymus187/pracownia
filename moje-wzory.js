/* =====================================================================
   Twoje wzory: wspólna biblioteka własnych wzorów (kafelków) dla Wzorów, Przymierzalni 3D, Rysunku technicznego i Moodboardu.
   Wzór dodany w jednym narzędziu widzą wszystkie. API: ARCHITEKTURA.md 4.23. Zwykły skrypt; ładuj po wzory-rysuj.js
   (WzoryRysuj: kluczObrazu, bajty, poprawnyKafel, ladujObraz) i po png-dpi.js (PNG bez EXIF i tekstów).

   IndexedDB pracownia-moje-wzory, wersja 1, dwa magazyny z keyPath 'id':
     wzory:  {id, nazwa, typ, w, h, bajtow, mode, mirror, bg, cm, angle, klucze:[…], skad, mBuf, mTyp, mW, mH, utw, zmiana}
             (opis, ustawienia raportu i miniatura do 160 px; lista czyta tylko ten magazyn)
     obrazy: {id, buf: ArrayBuffer, typ, zmiana} (sam obraz, dłuższy bok do 1024 px, do 3 MB)
   id to skrót bajtów obrazu (ten sam obraz = ten sam wpis). Wpis z dawnego nzp.wzKafel dostaje id = WzoryRysuj.kluczObrazu
   (te same id mają już Przymierzalnia, Rysunek i Moodboard). klucze: kluczObrazu kafelków z nzp.wzKafel, które są tym
   samym wzorem (Wzory zapisują tam mniejszą kopię), więc migracja przy odczycie nie robi drugiego wpisu.
   Obraz zawsze przechodzi przez płótno: PNG bez chunków tekstowych i eXIf (PngDpi), JPEG bez segmentów APP1–APP15 i komentarzy.
   Samo oglądanie listy niczego nie zakłada; baza powstaje przy pierwszym wzorze (albo przy migracji nzp.wzKafel).
   ===================================================================== */
(function (g) {
  'use strict';
  const BAZA = 'pracownia-moje-wzory', WERSJA = 1, KANAL = 'pracownia-moje-wzory';
  const LIMIT = 40, MAKS_BOK = 1024, MIN_BOK = 512, MAKS_BAJTOW = 3 * 1024 * 1024, MAKS_PLIK = 50 * 1024 * 1024, MINI = 160, MAKS_NAZWA = 80;
  const ID = /^[\w-]{1,40}$/;
  const BLEDY = {
    obraz: 'Ten plik to nie obraz. Wybierz PNG albo JPG.',
    otworz: 'Nie udało się otworzyć obrazu. Wybierz PNG albo JPG.',
    'za-duzy': 'Ten plik jest za duży. Wybierz obraz do 50 MB.',
    limit: 'Masz już ' + LIMIT + ' własnych wzorów. Usuń jeden, żeby dodać nowy.',
    miejsce: 'Brak miejsca na iPadzie. Usuń stary wzór albo stare pliki w Teczce.',
    baza: 'Twoje wzory nie zapiszą się w tym trybie przeglądania. Wyłącz tryb prywatny.',
    wersja: 'Twoje wzory zapisała nowsza wersja Pracowni. Odśwież stronę.',
    brak: 'Nie ma już tego wzoru na iPadzie. Wybierz wzór jeszcze raz.',
    zapis: 'Nie udało się zapisać wzoru. Spróbuj jeszcze raz.',
  };
  const blad = (kod) => Object.assign(new Error(BLEDY[kod] || kod), { kod });
  const komunikat = (e) => (e && BLEDY[e.kod]) || BLEDY.zapis;
  const WR = () => { if (!g.WzoryRysuj) throw blad('zapis'); return g.WzoryRysuj; };

  /* ---------------- baza ---------------- */
  // zapis: jawna wersja i oba magazyny; odczyt: bez wersji i bez zakładania bazy (brak bazy = brak wzorów)
  function otworz(zapis) {
    return new Promise((res, rej) => {
      const nie = (kod) => (zapis ? rej(blad(kod)) : res(null));
      if (!g.indexedDB) return nie('baza');
      let r;
      try { r = zapis ? indexedDB.open(BAZA, WERSJA) : indexedDB.open(BAZA); } catch (e) { return nie('baza'); }
      r.onupgradeneeded = () => {
        if (!zapis) { try { r.transaction.abort(); } catch (e) {} return; }
        const d = r.result;
        for (const m of ['wzory', 'obrazy']) if (!d.objectStoreNames.contains(m)) d.createObjectStore(m, { keyPath: 'id' });
      };
      r.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); nie(r.error && r.error.name === 'VersionError' ? 'wersja' : 'baza'); };
      r.onblocked = () => {};
      r.onsuccess = () => {
        const d = r.result;
        d.onversionchange = () => d.close();   // Kopia zapasowa przywraca bazę: nie blokuj jej
        if (!d.objectStoreNames.contains('wzory') || !d.objectStoreNames.contains('obrazy')) { d.close(); return nie('baza'); }
        res(d);
      };
    });
  }
  // jedna transakcja; fn(magazyny, wynik) ustawia wynik.v, transakcja kończy się zapisem albo błędem z .kod
  function tx(d, nazwy, tryb, fn) {
    return new Promise((res, rej) => {
      let t;
      try { t = d.transaction(nazwy, tryb); } catch (e) { return rej(blad('zapis')); }
      const wynik = { v: undefined, przerwij: null };
      const m = {}; for (const n of nazwy) m[n] = t.objectStore(n);
      t.oncomplete = () => res(wynik.v);
      t.onabort = () => rej(wynik.przerwij || blad(t.error && t.error.name === 'QuotaExceededError' ? 'miejsce' : 'zapis'));
      try { fn(m, wynik, (kod) => { wynik.przerwij = blad(kod); try { t.abort(); } catch (e) {} }); } catch (e) { wynik.przerwij = blad('zapis'); try { t.abort(); } catch (x) {} }
    });
  }
  const wszystkie = (s, cb) => { const q = s.getAll(); q.onsuccess = () => cb(q.result || []); };

  /* ---------------- rekordy z zewnątrz (kopia zapasowa, inna wersja): tylko znane pola ---------------- */
  const TYPY = ['image/png', 'image/jpeg'];
  function ustawienia(u) {
    u = u && typeof u === 'object' ? u : {};
    const k = WR().poprawnyKafel(Object.assign({}, u, { nazwa: '' }));
    const cm = typeof u.cm === 'number' && isFinite(u.cm) ? Math.round(Math.min(60, Math.max(2, u.cm)) * 2) / 2 : WR().CM;
    return { mode: k.mode, mirror: k.mirror, bg: k.bg, cm, angle: [0, 45, 90].includes(u.angle) ? u.angle : 0 };
  }
  const czystaNazwa = (n) => String(n == null ? '' : n).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, MAKS_NAZWA) || 'wzór';
  function popraw(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !ID.test(r.id)) return null;
    const o = Object.assign({ id: r.id, nazwa: czystaNazwa(r.nazwa) }, ustawienia(r));
    o.typ = TYPY.includes(r.typ) ? r.typ : 'image/png';
    o.w = Math.max(0, Math.round(+r.w || 0)); o.h = Math.max(0, Math.round(+r.h || 0)); o.bajtow = Math.max(0, Math.round(+r.bajtow || 0));
    o.klucze = Array.isArray(r.klucze) ? r.klucze.filter((k) => typeof k === 'string' && ID.test(k)).slice(0, 8) : [];
    o.skad = typeof r.skad === 'string' ? r.skad.slice(0, 20) : '';
    o.mBuf = r.mBuf instanceof ArrayBuffer ? r.mBuf : null; o.mTyp = TYPY.includes(r.mTyp) ? r.mTyp : o.typ;
    o.mW = Math.max(0, Math.round(+r.mW || 0)); o.mH = Math.max(0, Math.round(+r.mH || 0));
    o.utw = +r.utw || +r.zmiana || 0; o.zmiana = +r.zmiana || o.utw;
    return o;
  }
  const pasuje = (r, id) => !!r && (r.id === id || (Array.isArray(r.klucze) && r.klucze.includes(id)));

  /* ---------------- obraz: płótno, bez metadanych ---------------- */
  // skrót bajtów (FNV-1a i długość): id wzoru
  function skrot(u8) {
    let h = 0x811c9dc5;
    for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return 'w' + h.toString(36) + '-' + u8.length.toString(36);
  }
  // JPEG z płótna: zostają SOI, APP0 (JFIF), tablice, ramka i dane obrazu; znikają APP1–APP15 (EXIF, XMP, ICC, IPTC) i komentarze
  function czystyJpeg(u8) {
    if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) return u8;
    const czesci = [u8.subarray(0, 2)]; let p = 2, sos = false;
    while (p + 4 <= u8.length) {
      if (u8[p] !== 0xFF) return u8;
      const m = u8[p + 1];
      if (m === 0xFF) { p++; continue; }
      if (m === 0xDA) { czesci.push(u8.subarray(p)); sos = true; break; }
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD8)) { czesci.push(u8.subarray(p, p + 2)); p += 2; continue; }
      const len = (u8[p + 2] << 8) | u8[p + 3];
      if (len < 2 || p + 2 + len > u8.length) return u8;
      if (!((m >= 0xE1 && m <= 0xEF) || m === 0xFE)) czesci.push(u8.subarray(p, p + 2 + len));
      p += 2 + len;
    }
    if (!sos) return u8;
    const out = new Uint8Array(czesci.reduce((s, c) => s + c.length, 0)); let o = 0;
    for (const c of czesci) { out.set(c, o); o += c.length; }
    return out;
  }
  async function czysteBajty(blob, typ) {
    if (typ === 'image/png') {
      if (!g.PngDpi) throw blad('zapis');
      return new Uint8Array(await (await g.PngDpi.pngZDpi(blob, 72)).arrayBuffer());
    }
    return czystyJpeg(new Uint8Array(await blob.arrayBuffer()));
  }
  const doBloba = (c, typ) => new Promise((res) => { try { c.toBlob((b) => res(b), typ, typ === 'image/jpeg' ? 0.9 : undefined); } catch (e) { res(null); } });
  function plotno(zr, bok) {
    const iw = zr.naturalWidth || zr.width, ih = zr.naturalHeight || zr.height, s = Math.min(1, bok / Math.max(iw, ih));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw * s)); c.height = Math.max(1, Math.round(ih * s));
    const x = c.getContext('2d'); if (!x) { c.width = c.height = 0; return null; }
    x.drawImage(zr, 0, 0, c.width, c.height);
    return c;
  }
  // zakodowany obraz (płótno → plik bez metadanych) i miniatura w tym samym formacie
  async function zakoduj(zr, typ) {
    const iw = zr.naturalWidth || zr.width, ih = zr.naturalHeight || zr.height;
    if (!iw || !ih) throw blad('otworz');
    let bok = Math.min(MAKS_BOK, Math.max(iw, ih)), obraz = null, c = null;
    try {
      for (;;) {
        c = plotno(zr, bok); if (!c) throw blad('otworz');
        const b = await doBloba(c, typ); if (!b) throw blad('otworz');
        const u8 = await czysteBajty(b, typ);
        if (u8.length <= MAKS_BAJTOW || bok <= MIN_BOK) { obraz = { u8, w: c.width, h: c.height }; break; }
        c.width = c.height = 0; bok = Math.round(bok * 0.75);
      }
      if (obraz.u8.length > MAKS_BAJTOW) throw blad('za-duzy');
      const m = plotno(c, MINI); if (!m) throw blad('otworz');
      const mb = await doBloba(m, typ); const mini = { u8: mb ? await czysteBajty(mb, typ) : null, w: m.width, h: m.height };
      m.width = m.height = 0;
      return { obraz, mini };
    } finally { if (c) c.width = c.height = 0; }
  }
  const kopiaBufora = (u8) => (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength ? u8.buffer : u8.slice().buffer);
  function zPliku(plik) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(plik), i = new Image();
      i.onload = () => { res({ img: i, zwolnij: () => URL.revokeObjectURL(u) }); };
      i.onerror = () => { URL.revokeObjectURL(u); rej(blad('otworz')); };
      i.src = u;
    });
  }
  const typWyniku = (t) => (/jpe?g|heic|heif/i.test(String(t || '')) ? 'image/jpeg' : 'image/png');
  // nazwa z pliku: bez rozszerzenia; wklejony z Procreate dostaje datę z wklej.js
  function nazwaZPliku(n) { return czystaNazwa(String(n || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ')); }

  /* ---------------- powiadomienia: inne karty (kanał) i ta karta (zdarzenie) ---------------- */
  let kanal = null;
  function powiadom(w) {
    try { if (!kanal && g.BroadcastChannel) kanal = new BroadcastChannel(KANAL); if (kanal) kanal.postMessage(w); } catch (e) {}
    try { g.dispatchEvent(new CustomEvent('moje-wzory', { detail: w })); } catch (e) {}
  }
  function sluchaj(fn) {
    let k = null;
    const h = (ev) => fn(ev.detail || {});
    try { if (g.BroadcastChannel) { k = new BroadcastChannel(KANAL); k.onmessage = (ev) => fn(ev.data || {}); } } catch (e) {}
    g.addEventListener('moje-wzory', h);
    return () => { g.removeEventListener('moje-wzory', h); if (k) k.close(); };
  }

  /* ---------------- zapis jednego wzoru (jedna transakcja na oba magazyny) ---------------- */
  // ten sam obraz (id) albo ten sam kafelek z nzp.wzKafel (alias w klucze) nie zajmuje miejsca drugi raz: wynik {wzor, juz: true}
  async function zapiszNowy(rek, obraz, aliasy) {
    aliasy = (aliasy || []).filter((a) => a && a !== rek.id);
    const d = await otworz(true);
    try {
      const w = await tx(d, ['wzory', 'obrazy'], 'readwrite', (m, wynik, przerwij) => {
        wszystkie(m.wzory, (l) => {
          const jest = l.find((r) => pasuje(r, rek.id) || aliasy.some((a) => pasuje(r, a)));
          if (jest) {
            const nowe = aliasy.filter((a) => !pasuje(jest, a));
            if (nowe.length) { jest.klucze = (Array.isArray(jest.klucze) ? jest.klucze : []).concat(nowe).slice(-8); jest.zmiana = Date.now(); m.wzory.put(jest); }
            wynik.v = { wzor: jest, juz: true }; return;
          }
          if (l.length >= LIMIT) return przerwij('limit');
          rek.klucze = aliasy.slice(0, 8);
          m.wzory.put(rek); m.obrazy.put(Object.assign({ id: rek.id, zmiana: rek.zmiana }, obraz));
          wynik.v = { wzor: rek, juz: false };
        });
      });
      const wz = popraw(w.wzor);
      if (!w.juz) { powiadom({ dodano: wz.id }); if (g.navigator && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
      return { wzor: wz, juz: w.juz };
    } finally { d.close(); }
  }

  /* ---------------- migracja dawnego nzp.wzKafel (jeden ostatni kafelek z Wzorów) ---------------- */
  const czytajLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  function kafelZWzorow() {
    const kf = czytajLS('nzp.wzKafel');
    return kf && typeof kf.du === 'string' && /^data:image\/(png|jpeg);base64,/.test(kf.du) ? kf : null;
  }
  let migracja = null, migrowany = null;
  const dodawane = new Map();   // alias kafelka → obietnica dodawania; migracja tego samego kafelka czeka na nią (Wzory dodają większą kopię)
  function migruj() {
    let kf = null, klucz = null;
    try { kf = kafelZWzorow(); klucz = kf ? WR().kluczObrazu(kf.du) : null; } catch (e) { kf = null; }
    if (!kf) return Promise.resolve(null);
    if (migrowany === klucz && migracja) return migracja;
    migrowany = klucz;
    migracja = (async () => {
      const d0 = await otworz(false);
      if (d0) {
        try { const l = await tx(d0, ['wzory'], 'readonly', (m, w) => wszystkie(m.wzory, (x) => { w.v = x; })); if (l.some((r) => pasuje(r, klucz))) return klucz; }
        finally { d0.close(); }
      }
      const b = WR().bajty(kf.du); if (!b) return null;
      const img = await WR().ladujObraz(kf.du);
      const { obraz, mini } = await zakoduj(img, b.typ);
      if (dodawane.has(klucz)) await dodawane.get(klucz);   // ten kafelek właśnie dodają Wzory: zostaje ich wpis (z aliasem)
      const teraz = Date.now();
      const rek = Object.assign({ id: klucz, nazwa: nazwaZPliku(kf.nazwa), typ: b.typ, w: obraz.w, h: obraz.h, bajtow: obraz.u8.length },
        ustawienia(czytajLS('nzp.wz')), { klucze: [], skad: 'wzory', mBuf: mini.u8 ? kopiaBufora(mini.u8) : null, mTyp: b.typ, mW: mini.w, mH: mini.h, utw: teraz, zmiana: teraz });
      await zapiszNowy(rek, { buf: kopiaBufora(obraz.u8), typ: b.typ }, []);
      return klucz;
    })().catch(() => null);
    return migracja;
  }

  /* ---------------- API ---------------- */
  // wszystkie wzory, od ostatnio dodanego (bez samych obrazów; miniatura w mBuf)
  async function lista() {
    await migruj();
    const d = await otworz(false); if (!d) return [];
    try { return (await tx(d, ['wzory'], 'readonly', (m, w) => wszystkie(m.wzory, (l) => { w.v = l; }))).map(popraw).filter(Boolean).sort((a, b) => b.utw - a.utw || (a.id < b.id ? -1 : 1)); }
    catch (e) { return []; } finally { d.close(); }
  }
  // jeden wzór po id albo po kluczu kafelka z nzp.wzKafel (zapisy sprzed biblioteki)
  async function wez(id) {
    if (typeof id !== 'string' || !ID.test(id)) return null;
    await migruj();
    return wezBezMigracji(id);
  }
  // to samo bez migracji: zmien i usun (migracja czeka na zgłoszony alias, więc tu czekanie na nią byłoby zakleszczeniem)
  async function wezBezMigracji(id) {
    if (typeof id !== 'string' || !ID.test(id)) return null;
    const d = await otworz(false); if (!d) return null;
    try {
      return popraw(await tx(d, ['wzory'], 'readonly', (m, w) => {
        const q = m.wzory.get(id);
        q.onsuccess = () => { if (q.result) w.v = q.result; else wszystkie(m.wzory, (l) => { w.v = l.find((r) => pasuje(r, id)) || null; }); };
      }));
    } catch (e) { return null; } finally { d.close(); }
  }
  // sam obraz: {buf, typ, w, h} (kopia do bazy innego narzędzia) albo null
  async function bajty(id) {
    const r = await wez(id); if (!r) return null;
    const d = await otworz(false); if (!d) return null;
    try { const o = await tx(d, ['obrazy'], 'readonly', (m, w) => { const q = m.obrazy.get(r.id); q.onsuccess = () => { w.v = q.result; }; }); return o && o.buf instanceof ArrayBuffer ? { buf: o.buf, typ: TYPY.includes(o.typ) ? o.typ : r.typ, w: r.w, h: r.h } : null; }
    catch (e) { return null; } finally { d.close(); }
  }
  // obraz do rysowania (HTMLImageElement); w tej karcie zdekodowany raz
  const obrazy = new Map();
  function obraz(id) {
    if (obrazy.has(id)) return obrazy.get(id);
    const p = bajty(id).then((b) => {
      if (!b) return null;
      const u = URL.createObjectURL(new Blob([b.buf], { type: b.typ }));
      return WR().ladujObraz(u).then((i) => { setTimeout(() => URL.revokeObjectURL(u), 1000); return i; }, () => { URL.revokeObjectURL(u); return null; });
    }).catch(() => null);
    p.then((i) => { if (!i) obrazy.delete(id); });
    obrazy.set(id, p);
    return p;
  }
  // klucz kafelka w postaci, w jakiej Wzory zapisują go w nzp.wzKafel (PNG do 512 px, kluczObrazu data URL): ten sam obraz
  // dodany we Wzorach i w Przymierzalni ma ten sam alias, więc jest jednym wpisem
  function aliasZObrazu(img) {
    try {
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, 512 / Math.max(w, h));
      const m = document.createElement('canvas'); m.width = Math.max(1, Math.round(w * k)); m.height = Math.max(1, Math.round(h * k));
      m.getContext('2d').drawImage(img, 0, 0, m.width, m.height);
      const du = m.toDataURL('image/png'); m.width = m.height = 0;
      return du.length > 22 ? WR().kluczObrazu(du) : null;
    } catch (e) { return null; }
  }
  // nowy wzór z pliku, wklejenia albo obrazu na stronie. o: {nazwa, ust: {mode, mirror, bg, cm, angle}, alias, skad, typ}
  // → {wzor, juz}; błąd z .kod: obraz, otworz, za-duzy, limit, miejsce, baza, wersja, zapis
  async function dodaj(zrodlo, o) {
    o = o || {};
    const aliasy = new Set(), p = { koniec: null }; p.obietnica = new Promise((r) => { p.koniec = r; });
    const zglos = (a) => { if (typeof a === 'string' && ID.test(a)) { aliasy.add(a); dodawane.set(a, p.obietnica); } };
    zglos(o.alias);   // od razu: migracja tego kafelka z nzp.wzKafel poczeka na ten wpis
    let img = zrodlo, typ = o.typ, zwolnij = () => {};
    try {
      if (g.Blob && zrodlo instanceof Blob) {
        typ = typ || zrodlo.type;
        if (!/^image\//.test(zrodlo.type || '')) throw blad('obraz');
        if (zrodlo.size > MAKS_PLIK) throw blad('za-duzy');
        ({ img, zwolnij } = await zPliku(zrodlo));
      }
      if (!img || !(img.naturalWidth || img.width)) throw blad('otworz');
      zglos(aliasZObrazu(img));
      let kod;
      try { kod = await zakoduj(img, typWyniku(typ)); } finally { zwolnij(); zwolnij = () => {}; }
      const t = typWyniku(typ), id = skrot(kod.obraz.u8), teraz = Date.now();
      const nazwa = czystaNazwa(o.nazwa != null ? o.nazwa : zrodlo && zrodlo.name ? nazwaZPliku(zrodlo.name) : '');
      const rek = Object.assign({ id, nazwa, typ: t, w: kod.obraz.w, h: kod.obraz.h, bajtow: kod.obraz.u8.length }, ustawienia(o.ust),
        { klucze: [], skad: typeof o.skad === 'string' ? o.skad.slice(0, 20) : '', mBuf: kod.mini.u8 ? kopiaBufora(kod.mini.u8) : null, mTyp: t, mW: kod.mini.w, mH: kod.mini.h, utw: teraz, zmiana: teraz });
      return await zapiszNowy(rek, { buf: kopiaBufora(kod.obraz.u8), typ: t }, [...aliasy]);
    } finally {
      zwolnij(); p.koniec();
      for (const a of aliasy) if (dodawane.get(a) === p.obietnica) dodawane.delete(a);
    }
  }
  // zmiana nazwy, ustawień raportu albo dopisanie aliasu; bez zmiany nic nie zapisuje i nie powiadamia.
  // Alias jest zgłoszony od razu (synchronicznie), więc migracja tego kafelka z nzp.wzKafel czeka na zapis i nie robi drugiego wpisu.
  function zmien(id, z) {
    z = z || {};
    if (typeof z.alias !== 'string' || !ID.test(z.alias)) return zmienTeraz(id, z);
    const p = zmienTeraz(id, z), a = z.alias, o = p.catch(() => null);
    dodawane.set(a, o); o.then(() => { if (dodawane.get(a) === o) dodawane.delete(a); });
    return p;
  }
  async function zmienTeraz(id, z) {
    const r0 = await wezBezMigracji(id); if (!r0) return null;
    const d = await otworz(true);
    try {
      const w = await tx(d, ['wzory'], 'readwrite', (m, wynik) => {
        const q = m.wzory.get(r0.id);
        q.onsuccess = () => {
          const r = q.result; if (!r) return;
          const przed = JSON.stringify([r.nazwa, ustawienia(r), r.klucze || []]);
          if (z.nazwa != null) r.nazwa = czystaNazwa(z.nazwa);
          Object.assign(r, ustawienia(Object.assign(ustawienia(r), pola(z))));
          if (typeof z.alias === 'string' && ID.test(z.alias) && z.alias !== r.id && !pasuje(r, z.alias)) r.klucze = (Array.isArray(r.klucze) ? r.klucze : []).concat(z.alias).slice(-8);
          if (JSON.stringify([r.nazwa, ustawienia(r), r.klucze || []]) === przed) { wynik.v = { r, bez: true }; return; }
          r.zmiana = Date.now(); m.wzory.put(r); wynik.v = { r };
        };
      });
      if (!w) return null;
      if (!w.bez) powiadom({ zmiana: w.r.id });
      return popraw(w.r);
    } finally { d.close(); }
  }
  const pola = (z) => { const o = {}; for (const k of ['mode', 'mirror', 'bg', 'cm', 'angle']) if (z && z[k] !== undefined) o[k] = z[k]; return o; };
  // usunięcie wzoru i jego obrazu; gdy to kafelek z nzp.wzKafel, Wzory go zapominają (inaczej migracja dodałaby go znowu)
  async function usun(id) {
    const r = await wezBezMigracji(id); if (!r) return false;
    const d = await otworz(true);
    try { await tx(d, ['wzory', 'obrazy'], 'readwrite', (m) => { m.wzory.delete(r.id); m.obrazy.delete(r.id); }); } finally { d.close(); }
    try { const kf = kafelZWzorow(); if (kf && pasuje(r, WR().kluczObrazu(kf.du))) localStorage.setItem('nzp.wzKafel', 'null'); } catch (e) {}
    obrazy.delete(r.id);
    const u = mini.get(r.id); if (u) { URL.revokeObjectURL(u); mini.delete(r.id); }
    powiadom({ usunieto: r.id });
    return true;
  }
  // miniatura do przycisków: blob: URL (jeden na wzór w tej karcie; obraz wzoru o danym id się nie zmienia)
  const mini = new Map();
  function miniatura(r) {
    if (!r || !r.mBuf) return '';
    if (!mini.has(r.id)) mini.set(r.id, URL.createObjectURL(new Blob([r.mBuf], { type: r.mTyp || 'image/png' })));
    return mini.get(r.id);
  }
  // tło przycisku 72 px: 2 × 2 raporty na kolorze tkaniny (jak miniatury wzorów)
  function tlo(r) { const u = miniatura(r); return u ? { img: 'url("' + u + '")', size: '50% 50%', kolor: r.bg } : null; }

  g.MojeWzory = { BAZA, WERSJA, KANAL, LIMIT, MAKS_BOK, MAKS_BAJTOW, MAKS_PLIK, BLEDY, ID,
    lista, wez, bajty, obraz, dodaj, zmien, usun, migruj, miniatura, tlo, sluchaj, komunikat, nazwaZPliku, ustawienia, skrot, czystyJpeg };
})(window);
