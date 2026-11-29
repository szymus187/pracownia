/* =====================================================================
   Nowości: co doszło w Pracowni (nowosci.json, od najnowszego).

   Ekran startowy:
     <p class="…" id="nowosci-start" hidden></p>
     <script src="nowosci.js"></script>
     <script>Nowosci.wstaw(document.getElementById('nowosci-start'))</script>
   → „Nowe: Diagnostyka i Nowości i jeszcze 3 zmiany” z linkiem do nowosci.html; bez nowych wpisów el.hidden = true.

   API (window.Nowosci):
     lista()           → Promise<wpis[]> od najnowszego. wpis: {wersja, data 'RRRR-MM-DD', tytul, opis, link, linki?:[{tekst, href}]}
     ile()             → Promise<number> ile wpisów jest nowszych niż ostatni obejrzany (0, gdy lista się nie wczyta)
     nowe(lista)       → wpisy nowsze niż ostatni obejrzany
     wstaw(el)         → Promise<number> wpisuje w el jedno zdanie z linkiem; zwraca liczbę nowych
     oznaczWidziane(l) zapamiętuje najwyższą wersję z listy jako obejrzaną (robi to nowosci.html przy otwarciu)
     strona()          rysuje nowosci.html
   „Nowszy” znaczy: wersja wpisu > ostatnia obejrzana wersja. Kilka wpisów może mieć tę samą wersję
   (jedno wydanie, kilka narzędzi). Przy pierwszym uruchomieniu (brak klucza) wstaw() milczy i zapisuje najnowszą
   wersję jako obejrzaną; nowosci.html przed pierwszym otwarciem pokazuje wszystkie wpisy jako nowe.
   localStorage 'pracownia-nowosci': {widziane: liczba (wersja), kiedy: ms}
   ===================================================================== */
(function () {
  'use strict';
  const KLUCZ = 'pracownia-nowosci';
  const BAZA = (document.currentScript && document.currentScript.src) || document.baseURI;
  const ADRES = new URL('nowosci.json', BAZA).href;
  const STRONA = new URL('nowosci.html', BAZA).href;

  function stan() {
    try { const s = JSON.parse(localStorage.getItem(KLUCZ) || '{}'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; }
  }
  function zapisz(s) { try { localStorage.setItem(KLUCZ, JSON.stringify(s)); } catch (e) {} }

  let obietnica = null;
  function lista() {
    if (!obietnica) {
      obietnica = fetch(ADRES).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((l) => {
        if (!Array.isArray(l)) throw new Error('zła lista nowości');
        // sortowanie stabilne: w obrębie jednej wersji zostaje kolejność z pliku
        return l.filter((w) => w && w.tytul && Number(w.wersja) > 0).sort((a, b) => Number(b.wersja) - Number(a.wersja));
      });
      obietnica.catch(() => { obietnica = null; });
    }
    return obietnica;
  }
  function nowe(l, s) {
    const w = Number((s || stan()).widziane);
    return (l || []).filter((x) => !(w > 0) || Number(x.wersja) > w);
  }
  async function ile() { try { return nowe(await lista()).length; } catch (e) { return 0; } }
  function oznaczWidziane(l) {
    const max = Math.max.apply(null, (l || []).map((x) => Number(x.wersja) || 0).concat([0]));
    if (!(max > 0)) return;
    const s = stan();
    if (!(Number(s.widziane) >= max)) { s.widziane = max; s.kiedy = Date.now(); zapisz(s); }
  }
  function odmiana(n, f) { const d = n % 10, s = n % 100; return n === 1 ? f[0] : (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? f[1] : f[2]; }
  async function wstaw(el) {
    if (!el) return 0;
    let n = [];
    try {
      const l = await lista();
      // pierwsze uruchomienie (brak klucza): nic nie jest „nowe” dla nowej osoby, zapamiętujemy najnowszą wersję po cichu
      if (!(Number(stan().widziane) > 0)) { oznaczWidziane(l); n = []; } else n = nowe(l);
    } catch (e) { n = []; }
    el.textContent = '';
    if (!n.length) { el.hidden = true; return 0; }
    const a = document.createElement('a');
    a.href = STRONA;
    a.textContent = 'Nowe: ' + n[0].tytul;
    el.appendChild(a);
    const reszta = n.length - 1;
    if (reszta) el.appendChild(document.createTextNode(' i jeszcze ' + reszta + ' ' + odmiana(reszta, ['zmiana', 'zmiany', 'zmian'])));
    el.hidden = false;
    return n.length;
  }

  /* ---------------- nowosci.html ---------------- */
  const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  function data(t) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || ''));
    return m ? Number(m[3]) + ' ' + MIESIACE[Number(m[2]) - 1] + ' ' + m[1] : String(t || '');
  }
  function strona() {
    const el = document.getElementById('nowosci'), pod = document.getElementById('podsumowanie');
    lista().then((l) => {
      const n = new Set(nowe(l));
      el.innerHTML = '';
      l.forEach((w, i) => {
        const a = document.createElement('article');
        a.className = 'wpis' + (n.has(w) ? ' nowy' : '');
        a.id = 'w' + w.wersja + '-' + i;
        const kiedy = document.createElement('p');
        kiedy.className = 'kiedy';
        kiedy.innerHTML = '<b></b><span></span>';
        kiedy.firstChild.textContent = data(w.data);
        kiedy.lastChild.textContent = 'wersja ' + w.wersja;
        const tresc = document.createElement('div');
        tresc.className = 'tresc';
        const h = document.createElement('h2');
        h.textContent = w.tytul;
        if (n.has(w)) { const z = document.createElement('span'); z.className = 'znaczek'; z.textContent = 'nowe'; h.appendChild(z); }
        const p = document.createElement('p');
        p.className = 'opis';
        p.textContent = w.opis || '';
        tresc.append(h, p);
        const linki = Array.isArray(w.linki) && w.linki.length ? w.linki : w.link ? [{ tekst: 'Otwórz', href: w.link }] : [];
        if (linki.length) {
          const r = document.createElement('p');
          r.className = 'linki';
          linki.forEach((x) => { const k = document.createElement('a'); k.className = 'btn cichy mala'; k.href = x.href; k.textContent = x.tekst; r.appendChild(k); });
          tresc.appendChild(r);
        }
        a.append(kiedy, tresc);
        el.appendChild(a);
      });
      pod.textContent = n.size ? 'Od ostatniej wizyty: ' + n.size + ' ' + odmiana(n.size, ['nowy wpis', 'nowe wpisy', 'nowych wpisów']) + '.' : 'Wszystko już widziane. Nowe wpisy pojawią się tu po aktualizacji.';
      // znaczek „nowe” zostaje do końca tej wizyty, zapamiętujemy od razu
      oznaczWidziane(l);
      document.documentElement.dataset.nowosci = 'gotowe';
    }).catch(() => {
      el.innerHTML = '<div class="pusto"><strong>Lista nowości się nie wczytała</strong>Połącz iPada z internetem i odśwież stronę.</div>';
      pod.textContent = '';
      document.documentElement.dataset.nowosci = 'blad';
    });
  }

  window.Nowosci = { KLUCZ, ADRES, lista, ile, nowe: (l) => nowe(l), wstaw, oznaczWidziane, stan, strona };
})();
