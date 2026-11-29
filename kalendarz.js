/* =====================================================================
   Pracownia — „Kalendarz”: terminy z narzędzi i własne wpisy, eksport .ics
   Opis integracji: pracownia-plany/kalendarz-integracja.md

   Własne wpisy: localStorage 'pracownia-kalendarz' = {wersja:1, wpisy:[…]}
     wpis {id, typ, tytul, data:'RRRR-MM-DD', calyDzien, od:'GG:MM', do:'GG:MM', miejsce, notatka,
           coTydzien, doDnia:'RRRR-MM-DD', przypomnienia:['dzien','godziny'], zrobione, seq, utw, zmiana}
   Z narzędzi (tylko odczyt, nic tam nie zapisujemy):
     Plan kolekcji   IndexedDB 'pracownia-kolekcja', magazyn 'kolekcje' (termin kolekcji i looków)
     Plan na 30 dni  localStorage 'pracownia-plan30' ({"<nr dnia>":1})
     Wyzwanie dnia   localStorage 'pracownia-wyzwania' (historia; seria jak w wyzwanie-dnia.js)

   API (window.Kalendarz):
     zbierz()                    → Promise<{wpisy, plan, wyzwanie}>  wpisy = własne + z Planu kolekcji
     wystapienia(wpisy, od, do)  → wystąpienia w zakresie dat (cotygodniowe rozwinięte), posortowane
     poTerminie(wpisy)           → zadania po terminie (oddania, zakupy, looki), niezrobione
     ics(wpisy, {teraz})         → tekst RFC 5545 (CRLF, zawijanie 75 oktetów, VTIMEZONE Europe/Warsaw)
     najblizsze(el, n=4)         → Promise<wystąpienia>  mała lista na ekran startowy
     czytaj(), zapisz(wpisy), nowyWpis(typ), TYPY, KLUCZ, dzis(), klucz(Date), dodajDni(s, n), …
   ===================================================================== */
(function (g) {
  'use strict';
  const KLUCZ = 'pracownia-kalendarz';
  const STREFA = 'Europe/Warsaw';
  const DOMENA = 'pracownia.kalendarz';

  // zadanie = da się odhaczyć i bywa „po terminie”; reszta to wydarzenia, które po prostu mijają
  const TYPY = {
    zajecia: { nazwa: 'Zajęcia', zadanie: false, calyDzien: false, coTydzien: true, przypomnienia: ['godziny'], tytul: 'np. Konstrukcja odzieży' },
    oddanie: { nazwa: 'Oddanie', zadanie: true, calyDzien: true, coTydzien: false, przypomnienia: ['dzien', 'godziny'], tytul: 'np. Oddanie rysunków technicznych' },
    przeglad: { nazwa: 'Przegląd', zadanie: false, calyDzien: false, coTydzien: false, przypomnienia: ['dzien', 'godziny'], tytul: 'np. Przegląd semestralny' },
    egzamin: { nazwa: 'Egzamin', zadanie: false, calyDzien: false, coTydzien: false, przypomnienia: ['dzien', 'godziny'], tytul: 'np. Egzamin z historii mody' },
    zakupy: { nazwa: 'Zakupy materiałów', zadanie: true, calyDzien: true, coTydzien: false, przypomnienia: ['dzien'], tytul: 'np. Tkaniny na kolekcję' },
    inne: { nazwa: 'Inne', zadanie: false, calyDzien: false, coTydzien: false, przypomnienia: ['godziny'], tytul: 'np. Konsultacja z promotorką' },
    look: { nazwa: 'Plan kolekcji', zadanie: true },
    kolekcja: { nazwa: 'Oddanie kolekcji', zadanie: true }
  };
  const ETAPY = ['Moodboard', 'Szkice', 'Rysunek techniczny', 'Forma', 'Próba', 'Uszycie']; // jak w kolekcja.html

  /* ---------- daty (RRRR-MM-DD, kalendarz lokalny, bez stref) ---------- */
  const dwa = n => String(n).padStart(2, '0');
  const klucz = d => { d = d || new Date(); return d.getFullYear() + '-' + dwa(d.getMonth() + 1) + '-' + dwa(d.getDate()); };
  const dzis = () => klucz(new Date());
  const czesci = s => s.split('-').map(Number);
  const zKlucza = s => { const [y, m, d] = czesci(s); return new Date(y, m - 1, d, 12); };
  const naUTC = s => { const [y, m, d] = czesci(s); return Date.UTC(y, m - 1, d); };
  const dodajDni = (s, n) => { const [y, m, d] = czesci(s); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.getUTCFullYear() + '-' + dwa(t.getUTCMonth() + 1) + '-' + dwa(t.getUTCDate()); };
  const roznica = (a, b) => Math.round((naUTC(b) - naUTC(a)) / 86400000); // b − a w dniach
  const dzienTyg = s => (new Date(naUTC(s)).getUTCDay() + 6) % 7; // 0 = poniedziałek
  const poniedzialek = s => dodajDni(s, -dzienTyg(s));
  const jestData = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(naUTC(s));
  const jestGodzina = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const minuty = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const zMinut = n => dwa(Math.floor(n / 60) % 24) + ':' + dwa(n % 60);

  /* ---------- własne wpisy ---------- */
  const noweId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function koniecSemestru(s) {
    const [y, m] = czesci(s || dzis());
    if (m >= 10) return (y + 1) + '-01-31';
    if (m === 1) return y + '-01-31';
    return y + '-06-15';
  }
  const WLASNE = ['zajecia', 'oddanie', 'przeglad', 'egzamin', 'zakupy', 'inne'];
  function nowyWpis(typ) {
    if (!WLASNE.includes(typ)) typ = 'inne';
    const T = TYPY[typ], d = dzis();
    return { id: noweId(), typ, tytul: '', data: d, calyDzien: !!T.calyDzien,
      od: '10:00', do: '11:30', miejsce: '', notatka: '', coTydzien: !!T.coTydzien, doDnia: koniecSemestru(d),
      przypomnienia: (T.przypomnienia || []).slice(), zrobione: false, seq: 0, utw: Date.now(), zmiana: Date.now() };
  }
  function popraw(w) {
    if (!w || typeof w !== 'object' || !jestData(w.data)) return null;
    const typ = WLASNE.includes(w.typ) ? w.typ : 'inne';
    const od = jestGodzina(w.od) ? w.od : '10:00';
    let doG = jestGodzina(w.do) ? w.do : zMinut(minuty(od) + 90);
    const coTydzien = !!w.coTydzien;
    let doDnia = jestData(w.doDnia) ? w.doDnia : '';
    if (coTydzien && (!doDnia || doDnia < w.data)) doDnia = koniecSemestru(w.data);
    return {
      id: String(w.id || noweId()).replace(/[^\w.-]/g, '').slice(0, 40) || noweId(), typ,
      tytul: String(w.tytul || '').slice(0, 120), data: w.data, calyDzien: !!w.calyDzien, od, do: doG,
      miejsce: String(w.miejsce || '').slice(0, 160), notatka: String(w.notatka || '').slice(0, 2000),
      coTydzien, doDnia: coTydzien ? doDnia : '',
      przypomnienia: Array.isArray(w.przypomnienia) ? w.przypomnienia.filter(p => p === 'dzien' || p === 'godziny') : [],
      zrobione: !!w.zrobione, seq: Math.max(0, parseInt(w.seq, 10) || 0), utw: +w.utw || Date.now(), zmiana: +w.zmiana || Date.now()
    };
  }
  function czytaj() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(KLUCZ)); } catch (e) {}
    const lista = Array.isArray(v) ? v : (v && Array.isArray(v.wpisy) ? v.wpisy : []);
    return lista.map(popraw).filter(Boolean);
  }
  function zapisz(wpisy) {
    try { localStorage.setItem(KLUCZ, JSON.stringify({ wersja: 1, wpisy: wpisy.map(popraw).filter(Boolean) })); return true; }
    catch (e) { return false; }
  }
  const czytajLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };

  /* ---------- Plan kolekcji: IndexedDB, wyłącznie odczyt ---------- */
  // Baza istnieje dopiero po pierwszym otwarciu kolekcja.html. Gdy jej nie ma, przerywamy aktualizację:
  // pusta baza w wersji 1 bez magazynów zepsułaby Plan kolekcji (jego onupgradeneeded by się nie wykonał).
  function kolekcjeZBazy() {
    return new Promise(res => {
      if (!g.indexedDB) return res([]);
      let r, koniec = false;
      const wynik = v => { if (!koniec) { koniec = true; res(v); } };
      try { r = g.indexedDB.open('pracownia-kolekcja'); } catch (e) { return wynik([]); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); wynik([]); };
      r.onblocked = () => wynik([]);
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => db.close();
        if (!db.objectStoreNames.contains('kolekcje')) { db.close(); return wynik([]); }
        try {
          const q = db.transaction('kolekcje', 'readonly').objectStore('kolekcje').getAll();
          q.onsuccess = () => { db.close(); wynik(Array.isArray(q.result) ? q.result : []); };
          q.onerror = () => { db.close(); wynik([]); };
        } catch (e) { db.close(); wynik([]); }
      };
      setTimeout(() => wynik([]), 4000);
    });
  }
  function zKolekcji(kolekcje) {
    const out = [];
    for (const k of kolekcje) {
      if (!k || !k.id) continue;
      const czyste = (x) => String(x == null ? '' : x).replace(/[^\w.-]/g, '').slice(0, 40); // id z kopii: bez znaków, które rozbiłyby plik .ics
      const kid = czyste(k.id);
      const nazwaK = k.nazwa || 'Kolekcja', looki = Array.isArray(k.looki) ? k.looki : [];
      const uszyte = looki.filter(l => l && l.etap === 6).length;
      looki.forEach((l, i) => {
        if (!l || !jestData(l.termin)) return;
        const etap = Math.max(0, Math.min(6, parseInt(l.etap, 10) || 0));
        out.push({ id: 'k' + kid + '-' + czyste(l.id), uid: 'kolekcja-' + kid + '-look-' + czyste(l.id) + '@' + DOMENA, zrodlo: 'kolekcja', typ: 'look', tylkoOdczyt: true,
          tytul: 'Look ' + (i + 1) + (l.nazwa ? ': ' + l.nazwa : ''), podpis: nazwaK + ', ' + (etap === 6 ? 'uszyty' : 'następny etap: ' + ETAPY[etap].toLowerCase()),
          data: l.termin, calyDzien: true, notatka: [l.notatka || '', 'Kolekcja: ' + nazwaK, etap === 6 ? 'Uszyty.' : 'Następny etap: ' + ETAPY[etap] + '.'].filter(Boolean).join('\n'),
          zrobione: etap === 6, przypomnienia: ['dzien', 'godziny'], href: 'kolekcja.html', seq: 0, zmiana: +k.zmiana || 0 });
      });
      if (jestData(k.termin)) {
        out.push({ id: 'k' + kid, uid: 'kolekcja-' + kid + '-oddanie@' + DOMENA, zrodlo: 'kolekcja', typ: 'kolekcja', tylkoOdczyt: true,
          tytul: 'Oddanie kolekcji: ' + nazwaK, podpis: looki.length ? 'Uszyte looki: ' + uszyte + ' z ' + looki.length : 'Plan kolekcji',
          data: k.termin, calyDzien: true, notatka: [k.temat ? 'Temat: ' + k.temat : '', k.sezon ? 'Sezon: ' + k.sezon : '', looki.length ? 'Uszyte looki: ' + uszyte + ' z ' + looki.length + '.' : ''].filter(Boolean).join('\n'),
          zrobione: looki.length > 0 && uszyte === looki.length, przypomnienia: ['dzien', 'godziny'], href: 'kolekcja.html', seq: 0, zmiana: +k.zmiana || 0 });
      }
    }
    return out;
  }

  /* ---------- Plan na 30 dni i wyzwanie dnia ---------- */
  let tytulyPlanu = null;
  function wczytajTytulyPlanu() {
    // Tytuły dni są tylko w plan-30-dni.html (tablica T). Czytamy je z pliku, który i tak jest w pamięci offline.
    if (tytulyPlanu) return tytulyPlanu;
    tytulyPlanu = (g.fetch ? fetch('plan-30-dni.html').then(r => r.ok ? r.text() : '') : Promise.resolve(''))
      .then(t => {
        const i = t.indexOf('const T'), j = t.indexOf('const $', i);
        const kod = i >= 0 ? t.slice(i, j > i ? j : undefined) : '';
        // każdy dzień to wiersz zaczynający się od ['Tytuł', 'opis', …]; listy folderów stoją w środku wiersza, więc ich nie łapiemy
        const l = []; const re = /^[ \t]*\[\s*'([^']{2,80})',\s*'/gm; let m;
        while ((m = re.exec(kod))) l.push(m[1]);
        return l.length === 30 ? l : [];
      }).catch(() => []);
    return tytulyPlanu;
  }
  async function stanPlanu() {
    const z = czytajLS('pracownia-plan30', {}) || {};
    const zrobione = Object.keys(z).filter(k => z[k] && +k >= 1 && +k <= 30).length;
    let nastepny = 0;
    for (let n = 1; n <= 30; n++) if (!z[n]) { nastepny = n; break; }
    const t = await wczytajTytulyPlanu();
    return { zrobione, nastepny, tytul: nastepny && t[nastepny - 1] ? t[nastepny - 1] : '' };
  }
  function stanWyzwania() {
    const W = g.WyzwanieDnia;
    const hist = W ? W.historia() : (czytajLS('pracownia-wyzwania', []) || []);
    const dni = new Set((Array.isArray(hist) ? hist : []).map(h => h && h.data));
    const d = dzis(), zrobioneDzis = dni.has(d);
    let seria = 0;
    if (W) seria = W.seria();
    else { let x = zrobioneDzis ? d : dodajDni(d, -1); while (dni.has(x)) { seria++; x = dodajDni(x, -1); } }
    let tekst = '';
    try { if (W) tekst = W.dzis().zdania[0]; } catch (e) {}
    return { seria, zrobioneDzis, tekst };
  }

  async function zbierz() {
    const wlasne = czytaj().map(w => Object.assign({ zrodlo: 'moje', uid: w.id + '@' + DOMENA }, w));
    const [kol, plan] = await Promise.all([kolekcjeZBazy().then(zKolekcji).catch(() => []), stanPlanu().catch(() => ({ zrobione: 0, nastepny: 1, tytul: '' }))]);
    return { wpisy: wlasne.concat(kol), plan, wyzwanie: stanWyzwania() };
  }

  /* ---------- wystąpienia w zakresie dat ---------- */
  function datyWpisu(w, od, doD) {
    if (!w.coTydzien) return (w.data >= od && w.data <= doD) ? [w.data] : [];
    const koniec = w.doDnia && w.doDnia < doD ? w.doDnia : doD, out = [];
    let k = w.data >= od ? 0 : Math.ceil(roznica(w.data, od) / 7);
    for (let s = dodajDni(w.data, 7 * k); s <= koniec; s = dodajDni(w.data, 7 * ++k)) out.push(s);
    return out;
  }
  const porzadek = (a, b) => a.dataW < b.dataW ? -1 : a.dataW > b.dataW ? 1 :
    (a.calyDzien !== b.calyDzien ? (a.calyDzien ? -1 : 1) : (a.calyDzien ? 0 : minuty(a.od) - minuty(b.od))) || a.tytul.localeCompare(b.tytul, 'pl');
  function wystapienia(wpisy, od, doD) {
    const out = [];
    for (const w of wpisy) for (const d of datyWpisu(w, od, doD)) out.push(Object.assign({}, w, { dataW: d, klucz: w.uid + '|' + d }));
    return out.sort(porzadek);
  }
  const jestZadaniem = w => !!(TYPY[w.typ] && TYPY[w.typ].zadanie) && !w.coTydzien;
  function poTerminie(wpisy) {
    const d = dzis();
    return wpisy.filter(w => jestZadaniem(w) && !w.zrobione && w.data < d)
      .map(w => Object.assign({}, w, { dataW: w.data, klucz: w.uid + '|' + w.data, poTerminie: true })).sort(porzadek);
  }

  /* ---------- iCalendar (RFC 5545) ---------- */
  const CRLF = '\r\n';
  const enc = g.TextEncoder ? new TextEncoder() : null;
  const oktety = s => enc ? enc.encode(s).length : unescape(encodeURIComponent(s)).length;
  // TEXT: \\, \; \, i \n (RFC 5545, 3.3.11)
  const tekst = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  // zawijanie: najwyżej 75 oktetów w wierszu, bez rozcinania znaku UTF-8; kontynuacja zaczyna się spacją (3.1)
  function zawin(linia) {
    if (oktety(linia) <= 75) return linia;
    const out = []; let biez = '', dl = 0;
    for (const ch of linia) {
      const b = oktety(ch);
      if (dl + b > 75) { out.push(biez); biez = ' '; dl = 1; }
      biez += ch; dl += b;
    }
    out.push(biez);
    return out.join(CRLF);
  }
  const VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:' + STREFA, 'X-LIC-LOCATION:' + STREFA,
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'];
  // czas warszawski → UTC (zasada UE: czas letni od ostatniej niedzieli marca 01:00 UTC do ostatniej niedzieli października 01:00 UTC)
  function ostatniaNiedziela(y, mc) { const d = new Date(Date.UTC(y, mc + 1, 0)); return d.getUTCDate() - d.getUTCDay(); }
  function warszawaNaUTC(y, mc, d, h, mi, s) {
    const lok = Date.UTC(y, mc - 1, d, h, mi, s);
    const lato0 = Date.UTC(y, 2, ostatniaNiedziela(y, 2), 1), lato1 = Date.UTC(y, 9, ostatniaNiedziela(y, 9), 1);
    const zgadnij = lok - 2 * 3600000;
    return new Date(zgadnij >= lato0 && zgadnij < lato1 ? zgadnij : lok - 3600000);
  }
  const utcTekst = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dataIcs = s => s.replace(/-/g, '');
  const czasIcs = (s, godz) => dataIcs(s) + 'T' + godz.replace(':', '') + '00';
  const DNI_ICS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

  function alarmy(w, tytul) {
    const out = [];
    for (const p of w.przypomnienia || []) {
      // cały dzień: dzień wcześniej o 9:00 i rano tego dnia o 9:00; z godziną: 1 dzień i 2 godziny przed
      const trig = w.calyDzien ? (p === 'dzien' ? '-PT15H' : 'PT9H') : (p === 'dzien' ? '-P1D' : '-PT2H');
      out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tekst(tytul), 'TRIGGER:' + trig, 'END:VALARM');
    }
    return out;
  }
  function vevent(w, stamp, baza) {
    const tytul = w.tytul || (TYPY[w.typ] || TYPY.inne).nazwa;
    const l = ['BEGIN:VEVENT', 'UID:' + w.uid, 'DTSTAMP:' + stamp];
    if (w.calyDzien) {
      l.push('DTSTART;VALUE=DATE:' + dataIcs(w.data), 'DTEND;VALUE=DATE:' + dataIcs(dodajDni(w.data, 1)));
    } else {
      let a = minuty(w.od), b = minuty(w.do), dEnd = w.data;
      if (b <= a) b = a + 90; // koniec przed początkiem: półtorej godziny
      if (b >= 1440) { b -= 1440; dEnd = dodajDni(w.data, 1); }
      l.push('DTSTART;TZID=' + STREFA + ':' + czasIcs(w.data, w.od), 'DTEND;TZID=' + STREFA + ':' + czasIcs(dEnd, zMinut(b)));
    }
    if (w.coTydzien && w.doDnia) {
      const [y, m, d] = czesci(w.doDnia);
      // przy DTSTART ze strefą UNTIL musi być w UTC (3.3.10); przy dacie: data
      const until = w.calyDzien ? dataIcs(w.doDnia) : utcTekst(warszawaNaUTC(y, m, d, 23, 59, 59));
      l.push('RRULE:FREQ=WEEKLY;BYDAY=' + DNI_ICS[dzienTyg(w.data)] + ';UNTIL=' + until);
    }
    l.push('SUMMARY:' + tekst(tytul));
    if (w.miejsce) l.push('LOCATION:' + tekst(w.miejsce));
    const opis = [w.notatka || '', w.zrodlo === 'kolekcja' ? 'Z Planu kolekcji w Pracowni.' : 'Z Kalendarza w Pracowni.'].filter(Boolean).join('\n\n');
    l.push('DESCRIPTION:' + tekst(opis));
    l.push('CATEGORIES:' + tekst((TYPY[w.typ] || TYPY.inne).nazwa));
    if (baza && w.href) { try { l.push('URL:' + new URL(w.href, baza).href); } catch (e) {} }
    l.push('SEQUENCE:' + (w.seq || 0));
    if (w.zmiana) l.push('LAST-MODIFIED:' + utcTekst(new Date(w.zmiana)));
    l.push('STATUS:CONFIRMED', 'TRANSP:' + (w.calyDzien ? 'TRANSPARENT' : 'OPAQUE'));
    l.push(...alarmy(w, tytul));
    l.push('END:VEVENT');
    return l;
  }
  function ics(wpisy, opcje) {
    opcje = opcje || {};
    const stamp = utcTekst(opcje.teraz ? new Date(opcje.teraz) : new Date());
    const baza = opcje.baza !== undefined ? opcje.baza : (g.location && /^https?:/.test(g.location.href) ? g.location.href : '');
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pracownia//Kalendarz 1.0//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    if (wpisy.some(w => !w.calyDzien)) l.push(...VTIMEZONE);
    for (const w of wpisy) l.push(...vevent(w, stamp, baza));
    l.push('END:VCALENDAR');
    return l.map(zawin).join(CRLF) + CRLF;
  }
  // do eksportu „wszystko”: bez minionych pojedynczych terminów, bez zrobionych, bez skończonych serii
  function doEksportu(wpisy) {
    const d = dzis();
    return wpisy.filter(w => w.coTydzien ? (w.doDnia || w.data) >= d : (w.data >= d && !w.zrobione));
  }

  /* ---------- opisy ---------- */
  const DNI = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
  const DNI_KR = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'];
  const MIES_D = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const MIES_KR = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  const MIES = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
  function odmiana(n, a, b, c) { n = Math.abs(n); if (n === 1) return a; const d = n % 10, s = n % 100; return (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? b : c; }
  function opisDni(n) {
    if (n === 0) return 'dziś';
    if (n === 1) return 'jutro';
    if (n === -1) return 'wczoraj, po terminie';
    if (n > 0) return 'za ' + n + ' ' + odmiana(n, 'dzień', 'dni', 'dni');
    return (-n) + ' ' + odmiana(n, 'dzień', 'dni', 'dni') + ' po terminie';
  }
  const dataDluga = s => { const [y, m, d] = czesci(s); return d + ' ' + MIES_D[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
  const dataKrotka = s => { const [, m, d] = czesci(s); return DNI_KR[dzienTyg(s)] + ' ' + d + ' ' + MIES_KR[m - 1]; };
  const godziny = w => w.calyDzien ? 'cały dzień' : w.od + '–' + w.do;

  /* ---------- mała lista na ekran startowy ---------- */
  let styl = false;
  function wstawStyl() {
    if (styl || !g.document) return; styl = true;
    const s = document.createElement('style');
    s.textContent = '.kal-najblizsze{display:grid;gap:0;margin:0;padding:0;list-style:none}' +
      '.kal-najblizsze li{border-top:1px solid var(--nitka)}.kal-najblizsze li:last-child{border-bottom:1px solid var(--nitka)}' +
      '.kal-najblizsze a{display:grid;grid-template-columns:76px minmax(0,1fr);gap:2px 10px;align-items:baseline;min-height:44px;padding:6px 0;color:inherit;text-decoration:none}' +
      '.kal-najblizsze a:active{background:var(--tiul)}@media (hover:hover){.kal-najblizsze a:hover{background:var(--tiul)}}' +
      '.kal-najblizsze .kiedy{font:700 var(--t-xs, 14px)/1.2 var(--bezszeryf);color:var(--atrament-2);font-variant-numeric:tabular-nums}' +
      '.kal-najblizsze b{display:block;font:700 15px/1.2 var(--bezszeryf);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.kal-najblizsze small{display:block;font-size:var(--t-xs, 14px);line-height:1.2;color:var(--atrament-2)}' +
      '.kal-najblizsze .po .kiedy,.kal-najblizsze .po small{color:var(--fuksja)}' +
      '.kal-najblizsze .pusto-kal{padding:10px 0;font-size:var(--t-xs, 14px);color:var(--atrament-2)}';
    document.head.appendChild(s);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function najblizsze(el, n, opcje) {
    if (typeof el === 'string') el = document.querySelector(el);
    n = Math.max(1, Math.min(20, parseInt(n, 10) || 4));
    const href = (opcje && opcje.href) || 'kalendarz.html';
    const { wpisy } = await zbierz();
    const d = dzis();
    const przed = poTerminie(wpisy);
    const dalej = wystapienia(wpisy.filter(w => !w.zrobione), d, dodajDni(d, 120));
    const lista = przed.concat(dalej).slice(0, n);
    if (!el) return lista;
    wstawStyl();
    el.innerHTML = '';
    const ul = document.createElement('ul'); ul.className = 'kal-najblizsze'; ul.setAttribute('aria-label', 'Najbliższe terminy');
    if (!lista.length) {
      ul.innerHTML = '<li><a href="' + esc(href) + '"><span class="kiedy">Kalendarz</span><span><b>Dodaj zajęcia i oddania</b><small>Terminy z Planu kolekcji dojdą same.</small></span></a></li>';
    }
    for (const w of lista) {
      const r = roznica(d, w.dataW), li = document.createElement('li');
      if (w.poTerminie) li.className = 'po';
      li.innerHTML = '<a href="' + esc(href) + '"><span class="kiedy">' + esc(r === 0 ? 'dziś' : r === 1 ? 'jutro' : dataKrotka(w.dataW)) + (w.calyDzien ? '' : '<br>' + esc(w.od)) + '</span>' +
        '<span><b>' + esc(w.tytul || TYPY[w.typ].nazwa) + '</b><small>' + esc(w.poTerminie ? opisDni(r) : (TYPY[w.typ] || TYPY.inne).nazwa + (w.miejsce ? ', ' + w.miejsce : '')) + '</small></span></a>';
      ul.appendChild(li);
    }
    el.appendChild(ul);
    return lista;
  }

  g.Kalendarz = { KLUCZ, STREFA, TYPY, WLASNE, ETAPY, czytaj, zapisz, popraw, nowyWpis, koniecSemestru, zbierz, kolekcjeZBazy, zKolekcji, stanPlanu, stanWyzwania,
    wystapienia, datyWpisu, poTerminie, jestZadaniem, ics, doEksportu, zawin, tekst, warszawaNaUTC, najblizsze,
    klucz, dzis, dodajDni, roznica, dzienTyg, poniedzialek, zKlucza, jestData, jestGodzina, minuty, zMinut,
    DNI, DNI_KR, MIES, MIES_D, MIES_KR, odmiana, opisDni, dataDluga, dataKrotka, godziny, esc };
})(typeof window !== 'undefined' ? window : globalThis);
