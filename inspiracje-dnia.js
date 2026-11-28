// Inspiracja dnia — jeden obraz z biblioteki Inspiracje, ten sam przez cały dzień.
// Użycie na innej stronie (np. startowej):
//   <div id="inspiracja-dnia"></div>
//   <script type="module">
//     import { pokazInspiracjeDnia } from './inspiracje-dnia.js';
//     pokazInspiracjeDnia(document.getElementById('inspiracja-dnia'));
//   </script>
// Wybór zależy tylko od daty (lokalnej), więc na każdym urządzeniu tego dnia wypada ten sam obraz.

export const ADRES_DANYCH = 'inspiracje.json';

let obietnicaDanych = null;
export function wczytajInspiracje(adres = ADRES_DANYCH) {
  if (!obietnicaDanych) {
    obietnicaDanych = fetch(adres).then(r => {
      if (!r.ok) throw new Error('Nie udało się wczytać ' + adres);
      return r.json();
    }).catch(e => { obietnicaDanych = null; throw e; });
  }
  return obietnicaDanych;
}

export function kluczDnia(data = new Date()) {
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${m}-${d}`;
}

// FNV-1a 32 bit — prosty, stały skrót tekstu
function skrot(tekst) {
  let h = 0x811c9dc5;
  for (let i = 0; i < tekst.length; i++) {
    h ^= tekst.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// Deterministyczny wybór: ta sama data i ta sama lista = ten sam obraz.
export function wybierzNaDzien(obrazy, data = new Date()) {
  if (!obrazy || !obrazy.length) return null;
  const posortowane = [...obrazy].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return posortowane[skrot('inspiracje:' + kluczDnia(data)) % posortowane.length];
}

export async function inspiracjaDnia(data = new Date(), adres = ADRES_DANYCH) {
  const dane = await wczytajInspiracje(adres);
  return wybierzNaDzien(dane.obrazy, data);
}

// Styl karty w duchu paska „Plan na 30 dni” ze strony startowej (.plan):
// Bodoni kursywa w tytule, drobny podpis w --atrament-2, obraz na białym tle. Tylko tokeny z pracownia.css.
const STYL = `
.insp-dnia{display:grid;grid-template-columns:auto 1fr;gap:var(--o-4) var(--o-5);align-items:center;margin:var(--o-4) 0 0;padding:var(--o-3) 0;
  color:inherit;text-decoration:none;border-radius:var(--r-m)}
.insp-dnia img{display:block;width:88px;height:110px;object-fit:contain;background:#fff;border:1px solid var(--nitka);border-radius:var(--r-s);
  transition:border-color var(--ruch-szybki) var(--krzywa)}
.insp-dnia:hover img{border-color:var(--fuksja)}
.insp-dnia b{display:block;font:italic 400 var(--t-xl)/1.1 var(--szeryf)}
.insp-dnia span span{display:block;margin-top:4px;font-size:var(--t-s);line-height:1.4}
.insp-dnia small{display:block;font-size:var(--t-s);color:var(--atrament-2);margin-top:2px}
.insp-dnia:focus-visible{border-radius:var(--r-m)}`;
function dodajStyl() {
  if (document.getElementById('insp-dnia-styl')) return;
  const st = document.createElement('style'); st.id = 'insp-dnia-styl'; st.textContent = STYL;
  document.head.append(st);
}

// Wstawia gotowy link z miniaturą do elementu. Klik otwiera obraz w podglądzie na stronie Inspiracje.
export async function pokazInspiracjeDnia(el, { adres = ADRES_DANYCH, strona = 'inspiracje.html' } = {}) {
  if (!el) return null;
  try {
    const o = await inspiracjaDnia(new Date(), adres);
    if (!o) return null;
    dodajStyl();
    const baza = adres.includes('/') ? adres.slice(0, adres.lastIndexOf('/') + 1) : '';
    const a = document.createElement('a');
    a.className = 'insp-dnia';
    a.href = `${strona}#obraz=${encodeURIComponent(o.id)}`;
    const img = document.createElement('img');
    img.src = baza + o.miniatura; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    const tekst = document.createElement('span');
    const b = document.createElement('b'); b.textContent = 'Inspiracja dnia';
    const t = document.createElement('span'); t.textContent = o.tytul;
    const m = document.createElement('small'); m.textContent = [o.data, o.muzeum_krotko || o.muzeum].filter(Boolean).join(', ');
    tekst.append(b, t, m);
    a.append(img, tekst);
    el.replaceChildren(a);
    return o;
  } catch (e) {
    console.warn(e);
    return null;
  }
}
