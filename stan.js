/* =====================================================================
   Pracownia — bezpieczny zapis i odczyt ustawień (window.Stan)
   Jeden zły albo nieznany zapis w localStorage nie może na stałe wyłączyć strony,
   a pełna pamięć nie może po cichu gubić pracy.
     Stan.czytaj(klucz, domyslne, popraw?, {tekst}?) → wartość
       popraw(v, domyslne) zwraca poprawioną wartość albo rzuca / zwraca undefined, gdy zapis jest nie do użycia.
       Nie da się odczytać → surowy tekst trafia (raz) pod „<klucz>-uszkodzone”, wraca kopia `domyslne`.
     Stan.zapisz(klucz, wartosc, {tekst}?) → true | false
       false (brak miejsca, tryb prywatny) → na stronie pojawia się stały komunikat, że zmiany się nie zapisały.
     Stan.jeden(v, lista, dom)  → v, jeśli jest na liście, inaczej dom
     Stan.liczba(v, min, max, dom) → liczba w zakresie albo dom
     Stan.kolor(v, dom)         → '#RRGGBB' albo dom
   ===================================================================== */
(function (g) {
  'use strict';
  const PRZYROSTEK = '-uszkodzone';
  const klon = (v) => (v == null || typeof v !== 'object' ? v : JSON.parse(JSON.stringify(v)));

  function odloz(klucz, surowe) {
    try { if (localStorage.getItem(klucz + PRZYROSTEK) == null) localStorage.setItem(klucz + PRZYROSTEK, surowe); } catch (e) { /* bez miejsca: trudno */ }
    try { console.warn('Stan: zapis „' + klucz + '” nie dał się odczytać, wróciły ustawienia domyślne (stary zapis: „' + klucz + PRZYROSTEK + '”)'); } catch (e) {}
  }
  function czytaj(klucz, domyslne, popraw, opcje) {
    let surowe = null;
    try { surowe = localStorage.getItem(klucz); } catch (e) { return klon(domyslne); }
    if (surowe == null) return klon(domyslne);
    try {
      let v = opcje && opcje.tekst ? surowe : JSON.parse(surowe);
      if (popraw) {
        const przed = opcje && opcje.tekst ? null : JSON.parse(surowe);
        v = popraw(v, klon(domyslne));
        // popraw zmienił któreś zapisane pole (zła wartość zastąpiona domyślną): stary zapis też zostaje pod „-uszkodzone”
        if (przed && typeof przed === 'object' && v && typeof v === 'object' &&
          Object.keys(przed).some((k) => k in v && JSON.stringify(przed[k]) !== JSON.stringify(v[k]))) odloz(klucz, surowe);
      }
      if (v === undefined || v === null) throw new Error('pusto');
      return v;
    } catch (e) {
      odloz(klucz, surowe);
      return klon(domyslne);
    }
  }

  let uwagaEl = null;
  function uwaga(blad) {
    if (typeof document === 'undefined' || !document.body) return;
    const miejsce = blad && (blad.name === 'QuotaExceededError' || blad.code === 22 || /quota/i.test(String(blad.message || '')));
    const tekst = miejsce
      ? 'Nie zapisano ostatnich zmian: w pamięci Pracowni brakuje miejsca. Zrób kopię zapasową, a potem usuń stare pliki z Teczki.'
      : 'Nie zapisano ostatnich zmian: przeglądarka nie pozwala tu zapisywać (tryb prywatny?). Zmiany znikną po zamknięciu strony.';
    if (!uwagaEl) {
      uwagaEl = document.createElement('div');
      uwagaEl.className = 'uwaga'; uwagaEl.id = 'stan-uwaga'; uwagaEl.setAttribute('role', 'alert');
      const gdzie = document.querySelector('header.pasek, header.naglowek');
      if (gdzie && gdzie.parentNode) gdzie.parentNode.insertBefore(uwagaEl, gdzie.nextSibling); else document.body.insertBefore(uwagaEl, document.body.firstChild);
    }
    uwagaEl.textContent = tekst + ' ';
    const a = document.createElement('a'); a.href = 'kopia.html'; a.textContent = 'Kopia zapasowa';
    uwagaEl.append(a);
    uwagaEl.hidden = false;
  }
  function zapisz(klucz, wartosc, opcje) {
    try {
      localStorage.setItem(klucz, opcje && opcje.tekst ? String(wartosc) : JSON.stringify(wartosc));
      if (uwagaEl) uwagaEl.hidden = true;
      return true;
    } catch (e) { uwaga(e); return false; }
  }

  const jeden = (v, lista, dom) => (lista.indexOf(v) >= 0 ? v : dom);
  const liczba = (v, min, max, dom) => { const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n >= min && n <= max ? n : dom; };
  const kolor = (v, dom) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : dom);
  const obiekt = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  g.Stan = { czytaj, zapisz, odloz, uwaga, jeden, liczba, kolor, obiekt, PRZYROSTEK };
})(typeof window !== 'undefined' ? window : globalThis);
