/* „Dodaj do tablicy”: zapis elementu na tablicy Moodboardu z innego narzędzia (Inspiracje, Wzory). ARCHITEKTURA.md 4.20.
   Element trafia prosto do bazy Moodboardu (pracownia-moodboard, 2.2) w jednej transakcji, która czyta tablicę i zapisuje ją
   z nowym elementem, więc zmiany zapisane w innej karcie zostają. Element ma uloz: true i tymczasowe miejsce na środku:
   Moodboard układa go sam, gdy otworzy tablicę albo dostanie wiadomość na kanale pracownia-moodboard (przepływy 22 i 24).
   Żadnej tablicy: zakłada „Moodboard 1”; jedna: bez pytania; kilka: lista w details.menu (tablica, na której to już jest,
   jest wyłączona) i „Nowa tablica”. Wygląd listy: pracownia.css, 8h. */
(function () {
  'use strict';
  const BAZA = 'pracownia-moodboard';
  const SZABLONY = { a3: ['A3 poziomo', 420 / 297], a4: ['A4 pion', 210 / 297], ig: ['Instagram 4:5', 4 / 5], ipad: ['iPad', 2360 / 1640] };
  const szablon = s => (Object.prototype.hasOwnProperty.call(SZABLONY, s) ? SZABLONY[s] : SZABLONY.a3);
  const noweId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const odm = (n, a, b, c) => { n = Math.abs(n); if (n === 1) return a; const d = n % 10, s = n % 100; return d >= 2 && d <= 4 && (s < 12 || s > 14) ? b : c; };
  const nazwa = t => '„' + String(t.nazwa || 'Moodboard') + '”';
  const blad = kod => Object.assign(new Error(kod), { kod });
  // komunikaty błędów bazy wspólne dla wszystkich narzędzi; miejsce i zapis podaje strona (mówią, co się nie zapisało)
  const BLEDY = {
    baza: 'Tablice nie zapiszą się w tym trybie przeglądania. Wyłącz tryb prywatny.',
    wersja: 'Tablice zapisała nowsza wersja Pracowni. Odśwież stronę i spróbuj jeszcze raz.',
    zniknela: 'Tej tablicy już nie ma. Dotknij „Dodaj do tablicy” i wybierz inną.',
  };

  // odczyt bez wersji i bez zakładania bazy: samo oglądanie narzędzia niczego nie tworzy; brak bazy = brak tablic
  function bazaDoOdczytu() {
    return new Promise(res => {
      let r; try { r = indexedDB.open(BAZA); } catch (e) { return res(null); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); res(null); };
      r.onsuccess = () => { const db = r.result; if (db.objectStoreNames.contains('tablice')) res(db); else { db.close(); res(null); } };
    });
  }
  // zapis: jawna wersja 1 i te same magazyny co w moodboard.html
  function bazaDoZapisu() {
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open(BAZA, 1); } catch (e) { return rej(blad('baza')); }
      r.onupgradeneeded = () => { for (const s of ['tablice', 'obrazy']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
      r.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); rej(blad(r.error && r.error.name === 'VersionError' ? 'wersja' : 'baza')); };
      r.onsuccess = () => res(r.result);
    });
  }
  // tablice od ostatnio zmienionej
  async function lista() {
    const db = window.indexedDB ? await bazaDoOdczytu() : null; if (!db) return [];
    try {
      const l = await new Promise((res, rej) => { const q = db.transaction('tablice', 'readonly').objectStore('tablice').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); });
      return l.filter(t => t && typeof t === 'object' && typeof t.id === 'string' && Array.isArray(t.el)).sort((a, b) => (+b.zmiana || 0) - (+a.zmiana || 0));
    } catch (e) { return []; } finally { db.close(); }
  }
  // format nowej tablicy: ten sam, który Moodboard ma wybrany dla nowych tablic
  function formatNowej() {
    try { const u = JSON.parse(localStorage.getItem('pracownia-moodboard-ust') || 'null'); if (u && Object.prototype.hasOwnProperty.call(SZABLONY, u.format)) return u.format; } catch (e) {}
    return 'a3';
  }

  // Jedna transakcja na tablice i obrazy: tablica jest czytana i zapisywana w niej. cel: id tablicy albo null (nowa tablica).
  // jest(t): element już leży na tablicy t; element(idObrazu, szablon) → nowy element; obraz: {buf, typ, w, h} albo null
  // (rekord w magazynie obrazy z kiedy, jego id dostaje element); nazwa: nazwa nowej tablicy (bez niej „Moodboard N”,
  // tablica próbna Diagnostyki podaje własną). Wynik {tablica, juz, element} albo błąd z .kod.
  async function zapisz(cel, o) {
    const db = await bazaDoZapisu();
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction(['tablice', 'obrazy'], 'readwrite'), mt = tx.objectStore('tablice'), mo = tx.objectStore('obrazy');
        let wynik = { brak: true };
        const dopisz = t => {
          if (!t || typeof t !== 'object' || !Array.isArray(t.el)) return;
          if (o.jest(t)) { wynik = { tablica: t, juz: true }; return; }
          let idObrazu = null;
          if (o.obraz) { idObrazu = noweId(); mo.put(Object.assign({ id: idObrazu }, o.obraz, { kiedy: Date.now() })); }
          const e = o.element(idObrazu, t.szablon);
          t.el.push(e); t.zmiana = Date.now(); mt.put(t);
          wynik = { tablica: t, juz: false, element: e.id };
        };
        if (cel) { const q = mt.get(cel); q.onsuccess = () => dopisz(q.result); }
        else {
          const q = mt.count();
          q.onsuccess = () => { const teraz = Date.now(); dopisz({ id: noweId(), nazwa: o.nazwa || 'Moodboard ' + (q.result + 1), szablon: formatNowej(), tlo: '#FFFFFF', el: [], zmiana: teraz, utw: teraz, miniatura: '' }); };
        }
        tx.oncomplete = () => (wynik.brak ? rej(blad('zniknela')) : res(wynik));
        tx.onabort = () => rej(blad(tx.error && tx.error.name === 'QuotaExceededError' ? 'miejsce' : 'zapis'));
      });
    } finally { db.close(); }
  }
  // otwarty Moodboard (inna karta) przyjmuje element od razu, zanim jego własny zapis mógłby go pominąć
  let kanal = null;
  function powiadom(w) {
    try { if (!kanal && window.BroadcastChannel) kanal = new BroadcastChannel(BAZA); if (kanal) kanal.postMessage({ dodano: { tablica: w.tablica.id, element: w.element } }); } catch (e) {}
  }

  // Lista tablic w menu: miniatura (albo pusty prostokąt w proporcji formatu), nazwa, format i liczba elementów;
  // tablica, na której element już jest, jest wyłączona; na końcu „Nowa tablica” w formacie nowych tablic Moodboardu.
  function rysujListe(box, l, jest, juzTu) {
    box.textContent = '';
    const pozycja = (min, nazwaT, opis) => {
      const b = document.createElement('button'); b.type = 'button';
      const t = document.createElement('span'); t.className = 'opis-tablicy';
      const n = document.createElement('b'), m = document.createElement('small'); n.textContent = nazwaT; m.textContent = opis;
      t.append(n, m); b.append(min, t); box.append(b); return b;
    };
    for (const t of l) {
      const min = document.createElement('span'); min.className = 'min';
      if (typeof t.miniatura === 'string' && /^data:image\//.test(t.miniatura)) { const img = new Image(); img.alt = ''; img.src = t.miniatura; min.append(img); }
      else { const r = szablon(t.szablon)[1], i = document.createElement('i'), w = Math.min(64, 48 * r); i.style.width = Math.round(w) + 'px'; i.style.height = Math.round(w / r) + 'px'; min.append(i); }
      const juz = jest(t);
      const b = pozycja(min, String(t.nazwa || 'Moodboard'), juz ? juzTu
        : (t.trendy ? 'Tablica trendów' : szablon(t.szablon)[0]) + ', ' + t.el.length + ' ' + odm(t.el.length, 'element', 'elementy', 'elementów'));
      b.dataset.id = t.id; b.disabled = juz;
    }
    const min = document.createElement('span'); min.className = 'min nowa';
    pozycja(min, 'Nowa tablica', szablon(formatNowej())[0]).dataset.nowa = '1';
  }
  // pod przyciskami: na których tablicach już jest element, z linkiem do ostatnio zmienionej
  function linia(p, na) {
    p.textContent = na.length ? (na.length === 1 ? 'Jest na tablicy ' : 'Jest na tablicach ') + na.map(nazwa).join(', ') + '.' : '';
    p.hidden = !na.length;
    if (!na.length) return;
    const a = document.createElement('a'); a.href = 'moodboard.html#otworz=' + encodeURIComponent(na[0].id); a.textContent = 'Otwórz tablicę';
    p.append(' ', a);
  }

  // Przycisk „Dodaj do tablicy” w narzędziu. o:
  //   menu: details.menu, summary: jego summary, lista: .menu-lista.tablice-lista, linia: p na „Jest na tablicy …”,
  //   co: 'obraz' | 'wzór' (do komunikatów), toast(tekst), bledy: {kod: tekst} (co najmniej miejsce i zapis),
  //   biezacy() → element do dodania (obraz, wzór) albo null; brak(): gdy biezacy() nic nie daje w chwili dotknięcia,
  //   jest(t, z): z już leży na tablicy t; dane(z) → Promise<{obraz, element(idObrazu, szablon)}> (do zapisu),
  //   przygotuj(z): Promise, rusza razem z odczytem tablic (np. pobranie obrazu), zanim padnie wybór,
  //   aktualny(z): czy z jest wciąż na ekranie po czekaniu (inaczej wynik czekania przepada),
  //   otwarto(): po otwarciu listy (miejsce listy, przewinięcie), fokus: opcje focus() pierwszej wolnej tablicy.
  // Wynik: {odswiez(opoznienie?)}: linia „Jest na tablicy …” i strzałka menu (bez opóźnienia od razu, z opóźnieniem
  // w ms ostatnie wywołanie wygrywa).
  function przycisk(o) {
    const bledy = Object.assign({}, BLEDY, o.bledy);
    const aktualny = z => !o.aktualny || o.aktualny(z);
    const jest = z => t => o.jest(t, z);
    let licznik = 0, czasomierz = 0, zajete = false;

    async function teraz() {
      clearTimeout(czasomierz);
      const nr = ++licznik, z = o.biezacy();
      if (!z) { linia(o.linia, []); return; }
      const l = await lista();
      if (nr !== licznik || !aktualny(z)) return;   // w międzyczasie inny element
      o.menu.classList.toggle('bez-wyboru', l.length < 2);
      linia(o.linia, l.filter(jest(z)));
    }
    function odswiez(opoznienie) {
      if (opoznienie === undefined) return teraz();
      clearTimeout(czasomierz);
      czasomierz = setTimeout(teraz, opoznienie);
    }
    async function dodaj(z, cel) {
      const d = await o.dane(z);
      const w = await zapisz(cel, { jest: jest(z), obraz: d.obraz, element: d.element });
      if (w.juz) o.toast('Ten ' + o.co + ' już jest na tablicy ' + nazwa(w.tablica) + '.');
      else {
        o.toast('Dodano do tablicy ' + nazwa(w.tablica));
        powiadom(w);
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      }
      if (aktualny(z)) await teraz();
    }
    async function wykonaj(fn) {
      if (zajete) return;
      zajete = true; o.summary.setAttribute('aria-busy', 'true');
      try { await fn(); }
      catch (e) { if (!e || !e.kod) console.warn(e); o.toast(bledy[e && e.kod] || bledy.zapis); }
      finally { zajete = false; o.summary.removeAttribute('aria-busy'); }
    }
    // Jedna tablica albo żadna: dodaje od razu (żadnej: zakłada „Moodboard 1”). Kilka: lista tablic do wyboru.
    o.summary.addEventListener('click', ev => {
      ev.preventDefault();   // menu otwiera skrypt, dopiero gdy wiadomo, że tablic jest kilka
      if (o.menu.open) { o.menu.open = false; return; }
      const z = o.biezacy();
      if (!z) { if (o.brak) o.brak(); return; }
      wykonaj(async () => {
        const [, l] = await Promise.all([o.przygotuj ? o.przygotuj(z) : null, lista()]);
        if (!aktualny(z)) return;
        o.menu.classList.toggle('bez-wyboru', l.length < 2);
        if (l.length < 2) return dodaj(z, l.length ? l[0].id : null);
        rysujListe(o.lista, l, jest(z), 'Ten ' + o.co + ' już tu jest'); o.menu.open = true;
        if (o.otwarto) o.otwarto();
        const p = o.lista.querySelector('button:not(:disabled)'); if (p) p.focus(o.fokus);
      });
    });
    o.lista.addEventListener('click', ev => {
      const b = ev.target.closest('button'), z = o.biezacy(); if (!b || b.disabled || !z) return;
      wykonaj(() => dodaj(z, b.dataset.nowa ? null : b.dataset.id));
    });
    return { odswiez };
  }

  window.TablicaDodaj = { BAZA, BLEDY, SZABLONY, szablon, noweId, odm, nazwa, blad, lista, formatNowej, zapisz, powiadom, rysujListe, linia, przycisk };
})();
