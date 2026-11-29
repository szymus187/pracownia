// Arkusz: wspólne drobne zachowania interfejsu (DESIGN.md, „Komponenty”). Bez zależności, ładowany na każdej stronie
// narzędzia zwykłym <script src="arkusz.js"> przed linią rejestracji service workera.
//
// API (window.Arkusz):
//   potwierdz(kotwica, {pytanie, tak, nie = 'Zostaw'})                → Promise<boolean>
//       Zamiast confirm(). Wstawia zaraz za kotwicą (przycisk albo wiersz) div.uwaga.potwierdz[role=alertdialog]
//       z pytaniem i dwoma przyciskami: czarny z nazwą czynności („Usuń kolekcję”, nigdy „OK”) i .alt „Zostaw”.
//       Fokus na „Zostaw”, Escape = „Zostaw”. Otwarte jest jedno: nowe zamyka poprzednie z false.
//       Kotwica jest na ten czas wyłączona, po zamknięciu wraca na nią fokus. Na ten czas <html data-pyta>:
//       inne czarne przyciski na stronie (eksport w pasku) wyglądają jak .alt (pracownia.css, 8c).
//       Kotwica w .menu-lista: blok idzie pod pasek (menu w pasku) albo za całe menu (menu poza paskiem).
//   zapytaj(kotwica, {pytanie, wartosc = '', tak = 'Zapisz', nie = 'Anuluj', maks = 80})  → Promise<string|null>
//       Zamiast prompt(). Enter = „tak”, Escape = null.
//   pokazTekst(kotwica, {opis, tekst})                                 → Promise<void>
//       Pole tylko do odczytu z „Kopiuj” i „Zamknij” (np. link do wzoru).
//   stan(tekst)          wpisuje stan narzędzia do .pasek-stan w pasku (tworzy element, gdy go nie ma)
//   pokazWstep(id?)      pokazuje znowu schowaną notkę pierwszego uruchomienia (bez id: notkę tej strony)
//   menu(el?)            podpina details.menu (robi się samo przy starcie; strona woła po dorysowaniu menu).
//                        Menu zamyka się po wyborze pozycji, ale nie wtedy, gdy pozycja to przycisk w dwóch krokach
//                        (Aplikacje.przyciskWysylki: aria-busy w trakcie, data-gotowy z „Wyślij gotowy …”): zostaje otwarte
//                        do drugiego dotknięcia, a zamyka się po wysyłce albo błędzie.
//   kroki(el?)           podpina przyciski [data-krok] w .suwak-krok (też samo przy starcie)
//   zamknij()            zamyka otwarte potwierdzenie (wynik false) i otwarte menu
//
// Notka pierwszego uruchomienia: każdy element [data-wstep="id"] dostaje przycisk „Rozumiem”. Dotknięcie zapisuje
// {id: ms} w localStorage['pracownia-wstepy'] i chowa notkę; przy następnych wizytach notka jest schowana od razu.
// Gdy notka jest schowana, „O tym narzędziu” pokazuje ją znowu: ostatnia pozycja menu w pasku albo cichy przycisk
// na dole strony (gdy pasek nie ma menu). Bez JS notka jest zwykłym akapitem.
//
// Teksty od użytkowniczki (nazwy kolekcji, tablic) zawsze przez textContent, nigdy przez innerHTML.
(function () {
  'use strict';
  const KLUCZ = 'pracownia-wstepy';

  function czytaj() {
    try { const v = JSON.parse(localStorage.getItem(KLUCZ) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
    catch (e) { return {}; }
  }
  function zapisz(v) { try { localStorage.setItem(KLUCZ, JSON.stringify(v)); } catch (e) {} }
  function el(tag, klasa, tekst) {
    const e = document.createElement(tag);
    if (klasa) e.className = klasa;
    if (tekst != null) e.textContent = String(tekst);
    return e;
  }
  function przycisk(klasa, tekst) { const b = el('button', klasa, tekst); b.type = 'button'; return b; }
  let licznik = 0;

  /* ---------------- potwierdzenie i pytanie w miejscu ---------------- */
  let otwarte = null; // {zamknij(wynik)}

  function wstawZa(kotwica, blok) {
    // kotwica w rzędzie przycisków albo w komórce tabeli: blok idzie za rzędem / pod tabelą, żeby nie rozpychać siatki
    let gdzie = kotwica;
    const rzad = kotwica.closest && kotwica.closest('.przyciski,.pasek-akcje,.menu-lista,td,th,.seg');
    if (rzad) {
      const tabela = rzad.closest('table');
      gdzie = tabela || rzad;
      if (rzad.classList.contains('menu-lista') || rzad.classList.contains('pasek-akcje')) {
        const pasek = rzad.closest('header.pasek');
        if (pasek) { const w = pasek.nextElementSibling; gdzie = w && w.matches('.wstep[data-wstep]') ? w : pasek; }
        else if (rzad.classList.contains('menu-lista')) {
          // menu poza paskiem: blok idzie za całym menu (albo za jego rzędem przycisków), nie do zamkniętego details
          const d = rzad.closest('details.menu') || rzad;
          const r2 = d.parentElement && d.parentElement.closest('.przyciski,td,th');
          gdzie = r2 ? (r2.closest('table') || r2) : d;
        }
      }
    }
    gdzie.insertAdjacentElement('afterend', blok);
  }

  // <html data-pyta> przy otwartym pytaniu: CSS (8c) gasi wtedy inne czarne przyciski do wyglądu .alt
  function oznaczPytanie() {
    const root = document.documentElement;
    if (otwarte) root.setAttribute('data-pyta', ''); else root.removeAttribute('data-pyta');
  }
  function okno(kotwica, o, budujPole) {
    if (otwarte) otwarte.zamknij(undefined); // poprzednie pytanie kończy się swoją odpowiedzią „nie”
    zamknijMenu();
    return new Promise((res) => {
      const id = 'arkusz-pyt-' + (++licznik);
      const blok = el('div', 'uwaga potwierdz');
      blok.setAttribute('role', 'alertdialog');
      blok.setAttribute('aria-labelledby', id);
      const p = el('p', '', o.pytanie || '');
      p.id = id;
      blok.append(p);
      const pole = budujPole ? budujPole(blok) : null;
      const rzad = el('div', 'przyciski');
      const tak = o.tak === false ? null : przycisk('btn', o.tak);
      const nie = przycisk('btn alt', o.nie);
      if (tak) rzad.append(tak);
      rzad.append(nie);
      if (o.dodatkowe) o.dodatkowe(rzad, blok);
      blok.append(rzad);
      const k = kotwica && kotwica.nodeType === 1 ? kotwica : null;
      const byla = k ? k.disabled : false;
      if (k && 'disabled' in k) k.disabled = true;
      if (k) wstawZa(k, blok); else (document.querySelector('main') || document.body).prepend(blok);
      let koniec = false;
      const zamknij = (wynik) => {
        if (koniec) return;
        koniec = true;
        document.removeEventListener('keydown', klawisz, true);
        blok.remove();
        if (k && 'disabled' in k) k.disabled = byla;
        if (otwarte && otwarte.blok === blok) otwarte = null;
        oznaczPytanie();
        if (k && document.contains(k)) { try { k.focus({ preventScroll: true }); } catch (e) {} }
        res(wynik === undefined ? o.domyslny : wynik);
      };
      const klawisz = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); zamknij(o.domyslny); }
        else if (ev.key === 'Enter' && pole && ev.target === pole) { ev.preventDefault(); if (tak) tak.click(); }
      };
      document.addEventListener('keydown', klawisz, true);
      if (tak) tak.addEventListener('click', () => zamknij(o.wynikTak ? o.wynikTak() : true));
      nie.addEventListener('click', () => zamknij(o.domyslny));
      otwarte = { zamknij, blok };
      oznaczPytanie();
      const naEkranie = () => { try { blok.scrollIntoView({ block: 'nearest' }); } catch (e) {} };
      naEkranie();
      const fokus = pole || nie;
      try { fokus.focus({ preventScroll: true }); } catch (e) { fokus.focus(); }
      if (pole && pole.select && !pole.readOnly) pole.select();
    });
  }

  function potwierdz(kotwica, o) {
    o = o || {};
    return okno(kotwica, { pytanie: o.pytanie, tak: o.tak || 'Usuń', nie: o.nie || 'Zostaw', domyslny: false });
  }

  function zapytaj(kotwica, o) {
    o = o || {};
    let pole;
    const maks = o.maks || 80;
    return okno(kotwica, {
      pytanie: o.pytanie, tak: o.tak || 'Zapisz', nie: o.nie || 'Anuluj', domyslny: null,
      wynikTak: () => pole.value.trim().slice(0, maks),
    }, (blok) => {
      pole = el('input');
      pole.type = 'text'; pole.maxLength = maks; pole.value = o.wartosc == null ? '' : String(o.wartosc);
      pole.setAttribute('aria-labelledby', blok.getAttribute('aria-labelledby'));
      pole.autocomplete = 'off';
      blok.append(pole);
      return pole;
    });
  }

  function pokazTekst(kotwica, o) {
    o = o || {};
    let pole;
    return okno(kotwica, {
      pytanie: o.opis || '', tak: false, nie: 'Zamknij', domyslny: undefined,
      dodatkowe: (rzad) => {
        const kopiuj = przycisk('btn', 'Kopiuj');
        kopiuj.addEventListener('click', async () => {
          let ok = false;
          try { await navigator.clipboard.writeText(pole.value); ok = true; } catch (e) {
            try { pole.focus(); pole.select(); ok = document.execCommand('copy'); } catch (_) {}
          }
          kopiuj.textContent = ok ? 'Skopiowano' : 'Zaznacz i skopiuj';
          setTimeout(() => { kopiuj.textContent = 'Kopiuj'; }, 1800);
        });
        rzad.prepend(kopiuj);
      },
    }, (blok) => {
      pole = el('input');
      pole.type = 'text'; pole.readOnly = true; pole.value = o.tekst == null ? '' : String(o.tekst);
      pole.setAttribute('aria-labelledby', blok.getAttribute('aria-labelledby'));
      pole.addEventListener('focus', () => pole.select());
      blok.append(pole);
      return pole;
    }).then(() => undefined);
  }

  /* ---------------- menu ---------------- */
  function zamknijMenu(oprocz) {
    document.querySelectorAll('details.menu[open]').forEach((d) => { if (d !== oprocz) d.open = false; });
  }
  function menu(korzen) {
    (korzen || document).querySelectorAll('details.menu').forEach((d) => {
      if (d.dataset.arkusz) return;
      d.dataset.arkusz = '1';
      d.addEventListener('toggle', () => { if (d.open) zamknijMenu(d); });
      d.addEventListener('click', (ev) => {
        const b = ev.target.closest('.menu-lista button, .menu-lista a');
        if (!b || !d.contains(b)) return;
        // pozycja w dwóch krokach (Aplikacje.przyciskWysylki): menu zostaje otwarte, póki plik się robi,
        // a gdy jest gotowy („Wyślij gotowy …”, data-gotowy), czeka na drugie dotknięcie. Zamyka się po wysyłce albo błędzie.
        if (b.getAttribute('aria-busy') === 'true') { czekajNaPlik(d, b); return; }
        if (b.hasAttribute('data-gotowy')) return;
        setTimeout(() => { d.open = false; }, 0);
      });
    });
  }
  function czekajNaPlik(d, b) {
    if (b.__arkuszCzeka || !window.MutationObserver) return;
    b.__arkuszCzeka = true;
    const ob = new MutationObserver(() => {
      if (b.getAttribute('aria-busy') === 'true') return;
      ob.disconnect(); b.__arkuszCzeka = false;
      if (!b.hasAttribute('data-gotowy')) d.open = false;
    });
    ob.observe(b, { attributes: true, attributeFilter: ['aria-busy', 'data-gotowy'] });
  }
  document.addEventListener('pointerdown', (ev) => {
    document.querySelectorAll('details.menu[open]').forEach((d) => { if (!d.contains(ev.target)) d.open = false; });
  }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const d = document.querySelector('details.menu[open]');
    if (d) { d.open = false; const s = d.querySelector('summary'); if (s) s.focus(); }
  });

  /* ---------------- kroki suwaka ---------------- */
  function krok(b) {
    const ramka = b.closest('.suwak-krok');
    const r = ramka && ramka.querySelector('input[type=range]');
    if (!r || r.disabled) return;
    const s = parseFloat(r.step) > 0 ? parseFloat(r.step) : 1;
    const min = r.min === '' ? 0 : parseFloat(r.min), max = r.max === '' ? 100 : parseFloat(r.max);
    const kier = parseFloat(b.dataset.krok) < 0 ? -1 : 1;
    const miejsca = (String(s).split('.')[1] || '').length;
    const v = Math.min(max, Math.max(min, parseFloat(r.value) + kier * s));
    r.value = v.toFixed(miejsca);
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function kroki(korzen) {
    (korzen || document).querySelectorAll('.suwak-krok [data-krok]').forEach((b) => {
      if (b.dataset.arkusz) return;
      b.dataset.arkusz = '1';
      if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', parseFloat(b.dataset.krok) < 0 ? 'Mniej' : 'Więcej');
      b.addEventListener('click', () => krok(b));
    });
  }

  /* ---------------- stan w pasku ---------------- */
  function stan(tekst) {
    const pasek = document.querySelector('header.pasek');
    if (!pasek) return;
    let p = pasek.querySelector('.pasek-stan');
    if (!p) {
      p = el('p', 'pasek-stan');
      const h1 = pasek.querySelector('h1');
      if (h1) h1.insertAdjacentElement('afterend', p); else pasek.append(p);
    }
    p.textContent = tekst == null ? '' : String(tekst);
  }

  /* ---------------- notka pierwszego uruchomienia ---------------- */
  function notki() { return Array.from(document.querySelectorAll('[data-wstep]')); }
  function odswiezLink() {
    const schowane = notki().some((n) => n.hidden);
    document.querySelectorAll('[data-pokaz-wstep]').forEach((b) => {
      b.hidden = !schowane;
      if (b.parentElement && b.parentElement.classList.contains('o-narzedziu')) b.parentElement.hidden = !schowane;
    });
  }
  function pokazWstep(id) {
    const v = czytaj();
    notki().forEach((n) => {
      if (id && n.dataset.wstep !== id) return;
      delete v[n.dataset.wstep];
      n.hidden = false;
    });
    zapisz(v);
    odswiezLink();
    const n = notki().find((x) => !id || x.dataset.wstep === id);
    if (n) { try { n.scrollIntoView({ block: 'nearest' }); } catch (e) {} const b = n.querySelector('.wstep-ok'); if (b) b.focus({ preventScroll: true }); }
  }
  function wstepy() {
    const v = czytaj();
    const lista = notki();
    lista.forEach((n) => {
      const id = n.dataset.wstep;
      if (!id || n.dataset.arkusz) return;
      n.dataset.arkusz = '1';
      if (v[id]) n.hidden = true;
      // tekst notki w jednym elemencie, żeby „Rozumiem” stał obok niego, a nie w osobnym wierszu
      const tekst = el('span', 'wstep-tekst');
      while (n.firstChild) tekst.append(n.firstChild);
      n.append(tekst);
      const b = przycisk('btn cichy mala wstep-ok', 'Rozumiem');
      b.addEventListener('click', () => {
        const w = czytaj(); w[id] = Date.now(); zapisz(w);
        n.hidden = true;
        odswiezLink();
        const cel = document.querySelector('[data-pokaz-wstep]:not([hidden])') || document.querySelector('header.pasek h1');
        if (cel) { if (!cel.matches('button,a')) cel.tabIndex = -1; try { cel.focus({ preventScroll: true }); } catch (e) {} }
      });
      n.append(b);
    });
    if (!lista.length || document.querySelector('[data-pokaz-wstep]')) { odswiezLink(); return; }
    // „O tym narzędziu”: ostatnia pozycja menu w pasku, a bez menu cichy przycisk na dole strony
    const ml = document.querySelector('header.pasek details.menu .menu-lista');
    let b;
    if (ml) { b = przycisk('', 'O tym narzędziu'); ml.append(b); }
    else {
      b = przycisk('btn cichy mala', 'O tym narzędziu');
      const stopka = document.querySelector('.wrap > footer') || document.querySelector('footer');
      if (stopka) stopka.append(b);
      else {
        const p = el('p', 'o-narzedziu');
        p.append(b);
        (document.querySelector('.wrap') || document.body).append(p);
      }
    }
    b.setAttribute('data-pokaz-wstep', '');
    b.addEventListener('click', () => pokazWstep());
    odswiezLink();
  }

  function start() { wstepy(); menu(); kroki(); }
  // skrypt stoi na końcu strony: schowaj przeczytane notki od razu, zanim strona się narysuje (bez mignięcia)
  (function ukryjOdRazu() { const v = czytaj(); notki().forEach((n) => { if (v[n.dataset.wstep]) n.hidden = true; }); })();
  window.Arkusz = {
    potwierdz, zapytaj, pokazTekst, stan, pokazWstep, menu, kroki,
    zamknij() { if (otwarte) otwarte.zamknij(undefined); zamknijMenu(); },
    KLUCZ,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
