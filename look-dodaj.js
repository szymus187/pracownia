/* =====================================================================
   Pracownia — „Dodaj do looku” (look-dodaj.js)
   ---------------------------------------------------------------------
   Wspólny przycisk dla narzędzi: zapisuje w looku odnośnik do tego, co jest otwarte (Looki.dodaj).
   Zwykły skrypt po looki.js: <script src="looki.js"></script><script src="look-dodaj.js"></script> → window.LookDodaj.

   API:
     LookDodaj.przycisk(btn, zrob, {toast})
         Podpina przycisk. zrob() zwraca odnośnik z Looki.odnosnik.* (albo Promise z nim) albo
         {blad: 'zdanie'}, gdy nie ma czego dodać (np. „Najpierw zapisz tablicę.”).
         Po dotknięciu:
           1. look z adresu (?look=<id>, gdy narzędzie otwarto z widoku looku albo z arkusza „Nowy look”) → dodaje od razu;
           2. inaczej arkusz z lookami bieżącej kolekcji (zaznaczony ostatnio używany) i „Nowy look” na końcu.
         Toast: „Dodano do looku „Nazwa”” albo „Już jest w looku „Nazwa””. Wybrany look zostaje bieżący (Looki.ustawBiezacy).
     LookDodaj.kontekst()  → id looku z ?look= albo null
     LookDodaj.etykieta(btn) przepisuje napis na „Dodaj do „Nazwa”” przy ?look= (wołane samo w przycisk()).
   Bez looki.js przycisk się chowa.
   ===================================================================== */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DLG = 'lookDodajArkusz';

  function kontekst() {
    try { const v = new URLSearchParams(location.search).get('look'); return v && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null; }
    catch (e) { return null; }
  }

  function toastDomyslny(t) {
    let el = $('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('on');
    clearTimeout(toastDomyslny.t); toastDomyslny.t = setTimeout(() => el.classList.remove('on'), 2600);
  }

  function nazwa(l) { return (l && l.nazwa ? String(l.nazwa) : '').trim() || 'Look ' + (l && l.nr ? l.nr : ''); }

  function arkusz() {
    let d = $(DLG);
    if (d) return d;
    d = document.createElement('dialog');
    d.className = 'arkusz-modal look-dodaj'; d.id = DLG; d.setAttribute('aria-labelledby', DLG + '-t');
    d.innerHTML =
      '<div class="am-pasek"><button type="button" class="am-anuluj" data-wynik="anuluj">Anuluj</button>' +
      '<h2 id="' + DLG + '-t">Dodaj do looku</h2>' +
      '<button type="button" class="am-utworz" data-wynik="utworz">Dodaj</button></div>' +
      '<div class="am-tresc"><div class="ld-lista" role="radiogroup" aria-label="Look"></div>' +
      '<label class="ld-nowy" hidden><span>Nazwa nowego looku</span><input type="text" maxlength="60" autocomplete="off" enterkeyhint="done"></label>' +
      '<p class="ld-blad" role="alert" hidden></p></div>';
    document.body.appendChild(d);
    styl();
    return d;
  }

  function styl() {
    if (!$('ld-styl')) {
      const s = document.createElement('style'); s.id = 'ld-styl';
      s.textContent =
        '.look-dodaj .ld-lista{display:grid;gap:var(--o-2)}' +
        '.look-dodaj .ld-opcja{display:flex;align-items:center;gap:var(--o-3);width:100%;min-height:56px;padding:var(--o-2) var(--o-4);' +
        'border:1px solid var(--rama);border-radius:var(--r-karta);background:var(--karta);color:var(--tekst);font:inherit;text-align:left;cursor:pointer}' +
        '.look-dodaj .ld-opcja[aria-checked="true"]{border:2px solid var(--akcent);padding:calc(var(--o-2) - 1px) calc(var(--o-4) - 1px)}' +
        '.look-dodaj .ld-opcja b{flex:1;font-weight:600}.look-dodaj .ld-opcja small{color:var(--tekst-2);font-size:var(--t-s)}' +
        '.look-dodaj .ld-nowy{display:grid;gap:var(--o-1);margin-top:var(--o-3)}.look-dodaj .ld-nowy[hidden]{display:none}' +
        '.look-dodaj .ld-nowy input{min-height:48px;padding:0 var(--o-3);border:1px solid var(--rama);border-radius:var(--r-pole);background:var(--pole-tlo);color:var(--tekst);font:inherit;font-size:17px}' +
        '.look-dodaj .ld-blad{color:var(--blad);margin:var(--o-2) 0 0}' +
        '.ld-etykieta{max-width:min(24ch,40vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
      document.head.appendChild(s);
    }
  }

  function opcja(wartosc, tytul, opis, zazn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ld-opcja'; b.setAttribute('role', 'radio'); b.dataset.look = wartosc;
    b.setAttribute('aria-checked', String(!!zazn)); b.tabIndex = zazn ? 0 : -1;
    const t = document.createElement('b'); t.textContent = tytul; b.appendChild(t);
    if (opis) { const s = document.createElement('small'); s.textContent = opis; b.appendChild(s); }
    return b;
  }

  async function wybierzLook(zrodlo) {
    const looki = await Looki.lista(undefined, { bezSprawdzania: true });
    const d = arkusz();
    const lista = d.querySelector('.ld-lista'), nowy = d.querySelector('.ld-nowy'), pole = nowy.querySelector('input'), blad = d.querySelector('.ld-blad');
    lista.textContent = ''; blad.hidden = true; pole.value = '';
    const ostatni = Looki.biezacy && Looki.biezacy();
    const domyslny = looki.some((l) => l.id === ostatni) ? ostatni : (looki[0] ? looki[0].id : '+');
    looki.forEach((l) => lista.appendChild(opcja(l.id, nazwa(l), l.kolekcjaNazwa || '', l.id === domyslny)));
    lista.appendChild(opcja('+', 'Nowy look', 'pusty, nazwiesz go teraz', domyslny === '+'));
    const ustaw = (b) => {
      lista.querySelectorAll('.ld-opcja').forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
      nowy.hidden = b.dataset.look !== '+'; blad.hidden = true;
      if (!nowy.hidden) setTimeout(() => pole.focus(), 0);
    };
    nowy.hidden = domyslny !== '+';
    lista.onclick = (e) => { const b = e.target.closest('.ld-opcja'); if (b) ustaw(b); };
    lista.onkeydown = (e) => {
      const ops = [...lista.querySelectorAll('.ld-opcja')], i = ops.findIndex((x) => x.getAttribute('aria-checked') === 'true');
      let j = -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = Math.min(ops.length - 1, i + 1);
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = Math.max(0, i - 1);
      if (j >= 0) { e.preventDefault(); ustaw(ops[j]); ops[j].focus(); }
    };
    pole.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); d.querySelector('.am-utworz').click(); } };
    const wybrany = () => lista.querySelector('[aria-checked="true"]');
    const wynik = await Arkusz.modal(d, {
      zrodlo,
      sprawdz: () => {
        const w = wybrany();
        if (w && w.dataset.look === '+' && !pole.value.trim()) { blad.textContent = 'Wpisz nazwę nowego looku.'; blad.hidden = false; pole.focus(); return false; }
        return true;
      },
    });
    if (wynik !== 'utworz') return null;
    const w = wybrany();
    if (w.dataset.look !== '+') return w.dataset.look;
    const u = await Looki.utworz({ start: 'pusty', nazwa: pole.value.trim() });
    return u && u.look ? u.look.id : null;
  }

  async function etykieta(btn) {
    const id = kontekst(); if (!id || !window.Looki) return;
    try {
      const l = await Looki.wez(id);
      if (l) { styl(); btn.dataset.etykieta = btn.dataset.etykieta || btn.textContent; btn.textContent = 'Dodaj do „' + nazwa(l) + '”'; btn.title = btn.textContent; btn.classList.add('ld-etykieta'); btn.dataset.look = id; }
    } catch (e) { /* zostaje zwykła etykieta */ }
  }

  function przycisk(btn, zrob, o) {
    o = o || {};
    const toast = o.toast || toastDomyslny;
    if (!btn) return;
    if (!window.Looki || !window.Arkusz || typeof Arkusz.modal !== 'function') { btn.hidden = true; return; }
    etykieta(btn);
    btn.addEventListener('click', async () => {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      try {
        const odn = await zrob();
        if (!odn) return;
        if (odn.blad) { toast(odn.blad); return; }
        let id = kontekst();
        if (id && !(await Looki.wez(id))) {
          id = null;
          if (btn.dataset.etykieta) { btn.textContent = btn.dataset.etykieta; btn.removeAttribute('title'); btn.classList.remove('ld-etykieta'); }
        }
        if (!id) id = await wybierzLook(btn);
        if (!id) return;
        const w = await Looki.dodaj(id, odn);
        Looki.ustawBiezacy && Looki.ustawBiezacy(id);
        const l = await Looki.wez(id);
        toast((w && w.juz ? 'Już jest w looku „' : 'Dodano do looku „') + nazwa(l) + '”');
        document.dispatchEvent(new CustomEvent('look-dodano', { detail: { look: id, odnosnik: odn, juz: !!(w && w.juz) } }));
      } catch (e) {
        toast(e && e.message ? e.message : 'Nie udało się dodać do looku. Spróbuj jeszcze raz.');
      } finally {
        btn.removeAttribute('aria-busy');
      }
    });
  }

  window.LookDodaj = { przycisk, kontekst, etykieta };
})();
