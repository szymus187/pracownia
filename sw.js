// Pracownia — cache offline. Zmień WERSJA po każdej aktualizacji strony.
const WERSJA = 'pracownia-v66';
const OBRAZY = 'pracownia-inspiracje-obrazy'; // bez wersji: przeżywa podbicie WERSJA
const OBRAZY_LIMIT = 450;
const PAKIET = 'pracownia-pakiet'; // pliki z pakiet/ (ok. 240 MB): bez wersji, tylko to, co pobrano, jedna kopia na ścieżkę
const PLIKI = [
  // wygenerowane przez dev/zbuduj_sw.py --pisz z plików śledzonych przez git
  "./",
  // strony
  "index.html",
  "diagnostyka.html",
  "formy.html",
  "generator-sylwetki.html",
  "generator-wzorow.html",
  "gry.html",
  "ilustracja.html",
  "inspiracje.html",
  "instalacja.html",
  "kalendarz.html",
  "kolekcja.html",
  "kolory.html",
  "kopia.html",
  "look.html",
  "marka.html",
  "moodboard.html",
  "narzedzia.html",
  "nauka.html",
  "nowosci.html",
  "pakiet.html",
  "plan-30-dni.html",
  "pomiary.html",
  "portfolio.html",
  "projektor.html",
  "przeliczniki.html",
  "przymierzalnia.html",
  "rysunek-techniczny.html",
  "skan.html",
  "slownik.html",
  "szuflada.html",
  "szwy.html",
  "teczka.html",
  "tkaniny.html",
  "uklad.html",
  "wycena.html",
  "wykroje-a4.html",
  "wyzwanie.html",
  // styl i manifest
  "manifest-tiffany.webmanifest",
  "manifest.webmanifest",
  "pracownia.css",
  "rysunek-wlasny.css",
  // skrypty
  "aplikacje.js",
  "arkusz.js",
  "awatar.js",
  "diagnostyka.js",
  "dotyk.js",
  "figury-3d.js",
  "flat-konwersja.js",
  "flat-sciezki.js",
  "flat-zapis.js",
  "formy-fs.js",
  "ilustracja-rysunki.js",
  "inspiracje-dnia.js",
  "kalendarz.js",
  "kolor.js",
  "kolory-nazwy.js",
  "kopia.js",
  "look-dodaj.js",
  "looki-most.js",
  "looki.js",
  "metki-3d.js",
  "metki-dane.js",
  "metki-kroje.js",
  "metki-silnik.js",
  "modele-3d.js",
  "moje-wzory.js",
  "narzedzia-kalk.js",
  "narzedzia-kol.js",
  "narzedzia-paleta.js",
  "narzedzia-rozm.js",
  "narzedzia-wspolne.js",
  "narzedzia-wzor.js",
  "nowosci.js",
  "okucia-dane.js",
  "ostatnie.js",
  "pakiet.js",
  "pdf-pl.js",
  "pedzel-szablon.js",
  "pedzel.js",
  "pelny-podglad.js",
  "png-dpi.js",
  "pomiary-store.js",
  "postepy.js",
  "procreate.js",
  "projektor-silnik.js",
  "przeliczniki-dane.js",
  "przenies.js",
  "psd.js",
  "ruch.js",
  "rysunek-opis.js",
  "rysunek-techniczny-czesci.js",
  "rysunek-wlasny.js",
  "skan.js",
  "sploty.js",
  "stan.js",
  "stemple-szablon.js",
  "stemple.js",
  "swatches.js",
  "szukaj-zasoby.js",
  "szwy-rysunek.js",
  "tablica-dodaj.js",
  "tkanina-worker.js",
  "tkanina.js",
  "uklad.js",
  "wklej.js",
  "wykroj-3d.js",
  "wyzwanie-dnia.js",
  "wzory-rysuj.js",
  // dane
  "figury-3d.json",
  "inspiracje.json",
  "nowosci.json",
  "plan30.json",
  "slownik.json",
  "szwy.json",
  "tkaniny.json",
  // dane binarne (siatka awatara Przymierzalni)
  "awatar.bin",
  // ikony
  "ikony/favicon-32-tiffany.png",
  "ikony/favicon-32.png",
  "ikony/ikona-180-tiffany.png",
  "ikony/ikona-180.png",
  "ikony/ikona-192-tiffany.png",
  "ikony/ikona-192.png",
  "ikony/ikona-512-tiffany.png",
  "ikony/ikona-512.png",
  "ikony/ikona-maska-512-tiffany.png",
  "ikony/ikona-maska-512.png",
  "ikony/piktogramy.svg",
  "ikony/puste.svg",
  // fonty (Sofia Sans: interfejs; pozostałe to kroje wystawowe tylko w treści pracy, opcjonalne przy instalacji; DESIGN.md, „Krój pisma”)
  "fonty/allura.woff2",
  "fonty/archivo-expanded.woff2",
  "fonty/big-shoulders-display.woff2",
  "fonty/bodoni-moda-latin-ext-opsz-italic.woff2",
  "fonty/bodoni-moda-latin-ext-opsz-normal.woff2",
  "fonty/bodoni-moda-latin-opsz-italic.woff2",
  "fonty/bodoni-moda-latin-opsz-normal.woff2",
  "fonty/courier-prime.woff2",
  "fonty/eb-garamond-italic.woff2",
  "fonty/eb-garamond.woff2",
  "fonty/gloock.woff2",
  "fonty/jost-latin-ext-wght-normal.woff2",
  "fonty/jost-latin-wght-normal.woff2",
  "fonty/mansalva.woff2",
  "fonty/poiret-one.woff2",
  "fonty/sofia-sans-condensed.woff2",
  "fonty/sofia-sans-extra-condensed.woff2",
  "fonty/sofia-sans.woff2",
  // tekstury
  "tekstury/denim.jpg",
  "tekstury/dzianina-gladka.jpg",
  "tekstury/futro.jpg",
  "tekstury/koronka.png",
  "tekstury/len.jpg",
  "tekstury/satyna-blask.jpg",
  "tekstury/skora.jpg",
  "tekstury/sztruks.jpg",
  "tekstury/tiul.png",
  "tekstury/tweed.jpg",
  // instalacja
  "instalacja/manekin-3d.jpg",
  "instalacja/palety-nowa-z-pliku.jpg",
  "instalacja/pedzle-importuj-z-plikow.jpg",
  "instalacja/pedzle-nowy-zestaw.jpg",
  "instalacja/procreate-importuj.jpg",
  "instalacja/procreate-warstwy.jpg",
  "instalacja/safari-do-ekranu-glownego.jpg",
  "instalacja/skupienie-ekrany.jpg",
  // modele 3D Przymierzalni (manekin krawiecki i podest, glb)
  "modele/figura-k.glb",
  "modele/figura-m.glb",
  "modele/manekin.glb",
  "modele/podstawa.glb",
  // okucia: miniatury renderów modeli (Rysunek techniczny)
  "okucia/guzik-2d-11-plaski.png",
  "okucia/guzik-2d-11-wypukly.png",
  "okucia/guzik-2d-15-plaski.png",
  "okucia/guzik-2d-15-wypukly.png",
  "okucia/guzik-2d-20-plaski.png",
  "okucia/guzik-2d-20-wypukly.png",
  "okucia/guzik-4d-11-plaski.png",
  "okucia/guzik-4d-11-wypukly.png",
  "okucia/guzik-4d-15-plaski.png",
  "okucia/guzik-4d-15-wypukly.png",
  "okucia/guzik-4d-20-plaski.png",
  "okucia/guzik-4d-20-wypukly.png",
  "okucia/guzik-stopka.png",
  "okucia/kolko-d.png",
  "okucia/nit.png",
  "okucia/oczko.png",
  "okucia/sprzaczka.png",
  "okucia/suwak.png",
  // biblioteki z vendor/ (lista ręczna: zostają te, które już są w sw.js); PDF (ok. 2,4 MB) jest w pamięci od instalacji, żeby wykrój działał offline od pierwszego razu
  "vendor/freesewing/wspolne.mjs",
  "vendor/freesewing/core.mjs",
  "vendor/freesewing/penelope.mjs",
  "vendor/freesewing/sandy.mjs",
  "vendor/freesewing/bella.mjs",
  "vendor/freesewing/waralee.mjs",
  "vendor/freesewing/breanna.mjs",
  "vendor/freesewing/sarah.mjs",
  "vendor/freesewing/titan.mjs",
  "vendor/freesewing/teagan.mjs",
  "vendor/freesewing/simone.mjs",
  "vendor/freesewing/sasha.mjs",
  "vendor/freesewing/wspolne-2.mjs",
  "vendor/freesewing/wspolne-3.mjs",
  "vendor/freesewing/wspolne-4.mjs",
  "vendor/freesewing/wspolne-5.mjs",
  "vendor/color-thief-3.5.0/color-thief.global.js",
  "vendor/pdf-lib-2.11.1/pdf-lib.min.js",
  "vendor/pdfjs-6.5.438/pdf.min.mjs",
  "vendor/pdfjs-6.5.438/pdf.worker.min.mjs"
];
// Do pamięci trafia tylko pełna, własna odpowiedź: bez błędów (404, 500), bez przekierowań (hotspot z logowaniem)
// i bez odpowiedzi nieprzezroczystych. Inaczej strona błędu zastąpiłaby dobrą kopię i aplikacja nie otworzyłaby się offline.
const dobra = r => !!r && r.ok && r.type === 'basic' && !r.redirected;
const ZWLOKA_MS = 2500; // tyle czekamy na sieć, gdy strona jest w pamięci; potem pamięć, a sieć odświeża kopię w tle
const bezParametrow = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };
const odczekaj = ms => new Promise(r => setTimeout(() => r(null), ms));
self.addEventListener('install', e => {
  // cache:'reload' omija pamięć HTTP przeglądarki (GitHub Pages: max-age=600), więc nowa wersja nie dostaje starych plików.
  // addAll jest atomowe: jeden zły plik = brak nowej pamięci, a stara wersja działa dalej bez zmian.
  // Duże pliki potrzebne tylko w eksportach (biblioteki PDF, kroje do PNG, zrzuty instrukcji) są osobno: ich błąd
  // (np. 503 na pdf.worker) nie blokuje nowej wersji, dociągną się przy pierwszym użyciu. Nieudana instalacja sprząta pustą pamięć.
  const opcjonalny = u => /^(vendor\/pdf|fonty\/(?!sofia-sans)|instalacja\/)/.test(u); // wszystkie kroje poza Sofia Sans (interfejs)
  const zadanie = u => new Request(u, { cache: 'reload' });
  e.waitUntil(caches.open(WERSJA).then(c => c.addAll(PLIKI.filter(u => !opcjonalny(u)).map(zadanie))
    .then(() => Promise.all(PLIKI.filter(opcjonalny).map(u => fetch(zadanie(u)).then(r => (dobra(r) ? c.put(u, r) : null)).catch(() => null)))))
    .catch(err => caches.delete(WERSJA).then(() => { throw err; }))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== WERSJA && k !== OBRAZY && k !== PAKIET).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// sieć z zapisem do pamięci (tylko dobra odpowiedź); zwraca odpowiedź sieci albo odrzuca bez sieci
// Żądanie, na które serwer nie odpowiada (lie-fi), jest przerywane po 15 s, żeby nie blokowało kolejnych wejść na ten adres.
function zSieci(req, klucz, nazwa) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  const t = stop ? setTimeout(() => stop.abort(), 15000) : 0;
  return fetch(req, stop ? { signal: stop.signal } : undefined).finally(() => clearTimeout(t)).then(r => {
    if (dobra(r)) { const k = r.clone(); caches.open(nazwa || WERSJA).then(c => c.put(klucz || req, k)).catch(() => {}); }
    return r;
  });
}
// najpierw sieć, ale najwyżej ZWLOKA_MS, gdy jest kopia w pamięci; zła odpowiedź sieci (błąd, przekierowanie) → kopia
function siecZLimitem(e, req, kopia, siec) {
  e.waitUntil(siec.then(() => {}, () => {}));
  return kopia.then(async pam => {
    if (!pam) return siec;
    const r = await Promise.race([siec.catch(() => null), odczekaj(ZWLOKA_MS)]);
    return dobra(r) ? r : pam;
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const sciezka = new URL(req.url).pathname;
  if (sciezka.includes('/inspiracje/') && /\.jpe?g$/i.test(sciezka)) {
    // obrazy inspiracji: najpierw pamięć, potem sieć i dopisanie do osobnej pamięci z limitem
    e.respondWith(caches.open(OBRAZY).then(c => c.match(req).then(r => r || fetch(req).then(n => {
      if (dobra(n)) c.put(req, n.clone()).then(() => przytnij(OBRAZY, OBRAZY_LIMIT));
      return n;
    }))));
    return;
  }
  if (sciezka.includes('/pakiet/')) {
    if (sciezka.endsWith('/pakiet.json')) {
      // manifest: najpierw sieć, bez sieci ostatnia kopia (klucz bez ?t=)
      const klucz = new Request(new URL('pakiet/pakiet.json', self.registration.scope).href);
      e.respondWith(zSieci(req, klucz, PAKIET).then(r => (dobra(r) ? r : caches.open(PAKIET).then(c => c.match(klucz)).then(k => k || r)))
        .catch(() => caches.open(PAKIET).then(c => c.match(klucz)).then(r => r || Response.error())));
      return;
    }
    // pliki: nowa wersja (?v=N) zastępuje starą, więc zajmują tyle, ile pobrano
    e.respondWith(caches.open(PAKIET).then(async c => {
      const stary = await c.match(req);
      if (stary) return stary;
      try {
        const n = await fetch(req);
        const dl = Number(n.headers.get('content-length') || 0), LIMIT = 25 * 1024 * 1024;
        if (dobra(n) && dl <= LIMIT) {
          const k = n.clone();
          e.waitUntil((async () => {
            const b = await k.blob(); // limit po prawdziwym rozmiarze, nie tylko po nagłówku
            if (b.size > LIMIT) return;
            await Promise.all((await c.keys()).filter(x => new URL(x.url).pathname === sciezka).map(x => c.delete(x)));
            await c.put(req, new Response(b, { status: 200, headers: k.headers }));
          })().catch(() => {}));
        }
        return n;
      } catch (err) { return (await c.match(req, { ignoreSearch: true })) || Response.error(); }
    }));
    return;
  }
  if (sciezka.endsWith('/inspiracje.json')) {
    e.respondWith(siecZLimitem(e, req, caches.match(req), zSieci(req)).catch(() => caches.match(req).then(r => r || Response.error())));
    return;
  }
  const html = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (html) {
    // nawigacja: sieć najwyżej 2,5 s, potem kopia z pamięci (sieć dokończy odświeżanie w tle);
    // kopia trzymana bez parametrów adresu, żeby ?kolor=… nie mnożyło wpisów
    const klucz = bezParametrow(req.url);
    const kopia = caches.match(req, { ignoreSearch: true }).then(r => r || (/\/$/.test(new URL(req.url).pathname) ? caches.match('./') : null));
    e.respondWith(siecZLimitem(e, req, kopia, zSieci(req, klucz))
      .catch(() => kopia.then(r => r || caches.match('./')).then(r => r || Response.error())));
  } else {
    // pliki aplikacji: najpierw pamięć, potem sieć (do pamięci tylko dobra odpowiedź)
    e.respondWith(caches.match(req).then(r => r || zSieci(req)));
  }
});
async function przytnij(nazwa, limit) {
  const c = await caches.open(nazwa);
  const klucze = await c.keys();
  for (let i = 0; i < klucze.length - limit; i++) await c.delete(klucze[i]);
}
