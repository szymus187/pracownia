// Pracownia — cache offline. Zmień WERSJA po każdej aktualizacji strony.
const WERSJA = 'pracownia-v21';
const OBRAZY = 'pracownia-inspiracje-obrazy'; // bez wersji: przeżywa podbicie WERSJA
const OBRAZY_LIMIT = 450;
const PAKIET = 'pracownia-pakiet'; // pliki z pakiet/ (ok. 100 MB): bez wersji, tylko to, co pobrano, jedna kopia na ścieżkę
const PLIKI = ["./", "index.html", "generator-sylwetki.html", "generator-wzorow.html", "narzedzia.html", "formy.html", "slownik.html", "plan-30-dni.html", "marka.html", "pracownia.css", "manifest.webmanifest", "ikony/ikona-180.png", "ikony/ikona-192.png", "ikony/ikona-512.png", "ikony/favicon-32.png", "ikony/ikona-maska-512.png",
  "fonty/sofia-sans.woff2", "fonty/sofia-sans-condensed.woff2", "fonty/sofia-sans-extra-condensed.woff2",
  // Bodoni Moda i Jost: tylko do eksportu PNG (canvas), nie do interfejsu
  "fonty/bodoni-moda-latin-opsz-normal.woff2", "fonty/bodoni-moda-latin-ext-opsz-normal.woff2", "fonty/bodoni-moda-latin-opsz-italic.woff2", "fonty/bodoni-moda-latin-ext-opsz-italic.woff2", "fonty/jost-latin-wght-normal.woff2", "fonty/jost-latin-ext-wght-normal.woff2",
  "wykroje-a4.html", "pomiary.html", "pomiary-store.js", "wycena.html", "aplikacje.js", "wklej.js", "psd.js",
  "formy-fs.js", "vendor/freesewing/wspolne.mjs", "vendor/freesewing/core.mjs", "vendor/freesewing/penelope.mjs",
  "vendor/freesewing/sandy.mjs", "vendor/freesewing/bella.mjs", "vendor/freesewing/waralee.mjs", "vendor/freesewing/breanna.mjs",
  "tkaniny.html", "tkaniny.json", "szwy.html", "szwy.json",
  "tekstury/denim.jpg", "tekstury/dzianina-gladka.jpg", "tekstury/futro.jpg", "tekstury/koronka.png", "tekstury/len.jpg",
  "tekstury/satyna-blask.jpg", "tekstury/skora.jpg", "tekstury/sztruks.jpg", "tekstury/tiul.png", "tekstury/tweed.jpg",
  "narzedzia-wspolne.js", "narzedzia-wzor.js", "narzedzia-paleta.js", "narzedzia-kalk.js", "narzedzia-rozm.js", "narzedzia-kol.js",
  "vendor/color-thief-3.5.0/color-thief.global.js",
  "inspiracje.html", "inspiracje.json", "inspiracje-dnia.js",
  "moodboard.html", "kolekcja.html", "rysunek-techniczny.html", "rysunek-techniczny-czesci.js",
  "kolory.html", "kolory-nazwy.js", "wyzwanie.html", "wyzwanie-dnia.js", "swatches.js",
  "przeliczniki.html", "przeliczniki-dane.js", "portfolio.html", "ilustracja.html", "ilustracja-rysunki.js", "teczka.html",
  "gry.html", "postepy.js", "diagnostyka.html", "diagnostyka.js", "nowosci.html", "nowosci.js", "nowosci.json",
  "kalendarz.html", "kalendarz.js", "uklad.html", "uklad.js", "kopia.html", "kopia.js", "skan.html", "skan.js",
  "pakiet.html", "pakiet.js", "instalacja.html",
  "instalacja/palety-nowa-z-pliku.jpg", "instalacja/pedzle-importuj-z-plikow.jpg", "instalacja/pedzle-nowy-zestaw.jpg", "instalacja/pliki-na-moim-ipadzie.jpg", "instalacja/pliki-pakiet.jpg", "instalacja/procreate-importuj.jpg", "instalacja/procreate-warstwy.jpg", "instalacja/safari-do-ekranu-glownego.jpg", "instalacja/skupienie-ekrany.jpg",
  // Biblioteki PDF (ok. 2,4 MB) są w cache od instalacji, żeby wykrój działał offline od pierwszego razu,
  // także podgląd i pomijanie pustych kartek (pdf.js + worker). Licencje nie muszą być w cache.
  "vendor/pdf-lib-2.11.1/pdf-lib.min.js", "vendor/pdfjs-6.5.438/pdf.min.mjs", "vendor/pdfjs-6.5.438/pdf.worker.min.mjs"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(WERSJA).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== WERSJA && k !== OBRAZY && k !== PAKIET).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const sciezka = new URL(req.url).pathname;
  if (sciezka.includes('/inspiracje/') && /\.jpe?g$/i.test(sciezka)) {
    // obrazy inspiracji: najpierw pamięć, potem sieć i dopisanie do osobnej pamięci z limitem
    e.respondWith(caches.open(OBRAZY).then(c => c.match(req).then(r => r || fetch(req).then(n => {
      if (n.ok) c.put(req, n.clone()).then(() => przytnij(OBRAZY, OBRAZY_LIMIT));
      return n;
    }))));
    return;
  }
  if (sciezka.includes('/pakiet/')) {
    if (sciezka.endsWith('/pakiet.json')) {
      // manifest: najpierw sieć, bez sieci ostatnia kopia (klucz bez ?t=)
      const klucz = new Request(new URL('pakiet/pakiet.json', self.registration.scope).href);
      e.respondWith(fetch(req).then(r => { const k = r.clone(); caches.open(PAKIET).then(c => c.put(klucz, k)); return r; })
        .catch(() => caches.open(PAKIET).then(c => c.match(klucz)).then(r => r || Response.error())));
      return;
    }
    // pliki: nowa wersja (?v=N) zastępuje starą, więc zajmują tyle, ile pobrano
    e.respondWith(caches.open(PAKIET).then(async c => {
      const stary = await c.match(req);
      if (stary) return stary;
      try {
        const n = await fetch(req);
        if (n.ok && Number(n.headers.get('content-length') || 0) <= 25 * 1024 * 1024) {
          const k = n.clone();
          (await c.keys()).filter(x => new URL(x.url).pathname === sciezka).forEach(x => c.delete(x));
          c.put(req, k);
        }
        return n;
      } catch (err) { return (await c.match(req, { ignoreSearch: true })) || Response.error(); }
    }));
    return;
  }
  if (sciezka.endsWith('/inspiracje.json')) {
    e.respondWith(fetch(req).then(r => {
      const kopia = r.clone(); caches.open(WERSJA).then(c => c.put(req, kopia)); return r;
    }).catch(() => caches.match(req)));
    return;
  }
  const html = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (html) {
    // najpierw sieć (świeża wersja), bez sieci — kopia z pamięci
    e.respondWith(fetch(req).then(r => {
      const kopia = r.clone(); caches.open(WERSJA).then(c => c.put(req, kopia)); return r;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('./'))));
  } else {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(n => {
      const kopia = n.clone(); caches.open(WERSJA).then(c => c.put(req, kopia)); return n;
    })));
  }
});
async function przytnij(nazwa, limit) {
  const c = await caches.open(nazwa);
  const klucze = await c.keys();
  for (let i = 0; i < klucze.length - limit; i++) await c.delete(klucze[i]);
}
