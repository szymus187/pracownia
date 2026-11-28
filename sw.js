// Pracownia — cache offline. Zmień WERSJA po każdej aktualizacji strony.
const WERSJA = 'pracownia-v9';
const PLIKI = ["./", "index.html", "generator-sylwetki.html", "generator-wzorow.html", "narzedzia.html", "formy.html", "slownik.html", "plan-30-dni.html", "marka.html", "pracownia.css", "manifest.webmanifest", "ikony/ikona-180.png", "ikony/ikona-192.png", "ikony/ikona-512.png", "ikony/favicon-32.png",
  "fonty/bodoni-moda-latin-opsz-normal.woff2", "fonty/bodoni-moda-latin-ext-opsz-normal.woff2", "fonty/bodoni-moda-latin-opsz-italic.woff2", "fonty/bodoni-moda-latin-ext-opsz-italic.woff2", "fonty/jost-latin-wght-normal.woff2", "fonty/jost-latin-ext-wght-normal.woff2",
  "wykroje-a4.html", "pomiary.html", "pomiary-store.js", "wycena.html", "aplikacje.js",
  "formy-fs.js", "vendor/freesewing/wspolne.mjs", "vendor/freesewing/core.mjs", "vendor/freesewing/penelope.mjs",
  "vendor/freesewing/sandy.mjs", "vendor/freesewing/bella.mjs", "vendor/freesewing/waralee.mjs", "vendor/freesewing/breanna.mjs",
  "tkaniny.html", "tkaniny.json", "szwy.html", "szwy.json",
  "tekstury/denim.jpg", "tekstury/dzianina-gladka.jpg", "tekstury/futro.jpg", "tekstury/koronka.png", "tekstury/len.jpg",
  "tekstury/satyna-blask.jpg", "tekstury/skora.jpg", "tekstury/sztruks.jpg", "tekstury/tiul.png", "tekstury/tweed.jpg",
  "narzedzia-wspolne.js", "narzedzia-wzor.js", "narzedzia-paleta.js", "narzedzia-kalk.js", "narzedzia-rozm.js", "narzedzia-kol.js",
  "vendor/color-thief-3.5.0/color-thief.global.js",
  "kolory.html", "kolory-nazwy.js", "wyzwanie.html", "wyzwanie-dnia.js", "swatches.js",
  // Biblioteki PDF (ok. 2,4 MB) są w cache od instalacji, żeby wykrój działał offline od pierwszego razu,
  // także podgląd i pomijanie pustych kartek (pdf.js + worker). Licencje nie muszą być w cache.
  "vendor/pdf-lib-2.11.1/pdf-lib.min.js", "vendor/pdfjs-6.5.438/pdf.min.mjs", "vendor/pdfjs-6.5.438/pdf.worker.min.mjs"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(WERSJA).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== WERSJA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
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
