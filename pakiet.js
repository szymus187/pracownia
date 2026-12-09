// Pakiet: manifest plików do pobrania (pakiet/pakiet.json), zapamiętane pobrania i pliki gotowe do wysłania.
// Używa go pakiet.html, ekran startowy (liczba nowych wersji) i narzędzia, które pokazują pliki z Pakietu
// tam, gdzie są potrzebne (Pakiet.wstaw):
//   <script src="aplikacje.js"></script> <script src="pakiet.js"></script> <script src="swatches.js"></script>
//   Pakiet.wstaw(document.getElementById("pliki"), ["psd-sylwetka-przod"], { toast });
//
// API (window.Pakiet), manifest i pamięć pobrań:
//   manifest({siec})        → Promise<{lista, zSieci, kiedy}>  świeży manifest; bez sieci ostatni zapamiętany
//   noweWersje()            → Promise<number>  ile pobranych plików ma nowszą wersję (= podsumowanie().doAktualizacji)
//   noweWersjeTeraz()       → number           to samo bez sieci, z zapamiętanego manifestu (synchronicznie)
//   podsumowanie(lista?)    → {wszystkie, pobrane, doAktualizacji}  z podanej listy albo z zapamiętanego manifestu
//   czyAktualizacja(poz)    → bool             wersja nowsza niż pobrana; pliku, którego nikt nie pobrał, nie aktualizujemy
//   czyNowa(poz)            → bool             pozycja dodana po ostatniej wizycie w Pakiecie
//   pobrana(id)             → number           pobrana wersja (0 = jeszcze nie)
//   zapiszPobranie(id, w)   zapamiętuje „pobrano wersję w”
//   zapiszZnane(lista)      zapamiętuje, jakie pozycje były widoczne (do znacznika „nowe”)
// Pliki w tej karcie (wspólne dla pakiet.html i Pakiet.wstaw):
//   plik(poz)               → {wersja, stan:'czeka'|'laduje'|'gotowe'|'blad', blob, postep, uzyte, poKliku, blad}
//   przygotuj(poz, pilne)   pobiera plik zawczasu (kolejka, najwyżej 2 naraz, 160 MB gotowych w pamięci, rozmiar i sha256)
//   wycofaj(poz)            zdejmuje z kolejki plik, który zniknął z ekranu (chyba że czeka na drugie dotknięcie)
//   wyslij(poz, {toast})    wysyła gotowy plik synchronicznie w dotknięciu; niegotowy zaczyna pobierać (drugie dotknięcie wysyła)
//   sluchaj(fn)             → wypisz; fn(poz, co) po każdej zmianie stanu pliku albo miniatury, co = 'wyslano' po wysyłce
//   wiersz(poz, o), wypelnij(el, poz, o), rysujMiniature(min, poz): wiersz pliku (miniatura, nazwa, opis, przycisk)
//   wstaw(el, ids, opcje)   → {ustaw(ids), odswiez(), gotowe}  pliki o podanych id w narzędziu, wiersze albo kafle (ARCHITEKTURA.md 4.8)
//   cel, etykieta, wOknie, klucz, format, rozmiar, nazwaPliku, rozszerzenie, czasownik, komunikat, CELE, MALY
// localStorage 'pracownia-pakiet': {pobrane: {id: wersja}, kiedy: {id: ms}, znane: [id], manifest: [...], manifestKiedy}
(function () {
  const KLUCZ = "pracownia-pakiet";
  const BAZA = (document.currentScript && document.currentScript.src) || document.baseURI;
  const ADRES = new URL("pakiet/pakiet.json", BAZA).href;

  function stan() {
    try {
      const s = JSON.parse(localStorage.getItem(KLUCZ) || "{}");
      return Object.assign({ pobrane: {}, kiedy: {}, znane: [], manifest: null, manifestKiedy: 0 }, s && typeof s === "object" ? s : {});
    } catch (e) { return { pobrane: {}, kiedy: {}, znane: [], manifest: null, manifestKiedy: 0 }; }
  }
  function zapisz(s) { try { localStorage.setItem(KLUCZ, JSON.stringify(s)); } catch (e) {} }

  const pobrana = (id) => Number(stan().pobrane[id]) || 0;
  function zapiszPobranie(id, wersja) {
    const s = stan();
    s.pobrane[id] = Math.max(Number(s.pobrane[id]) || 0, Number(wersja) || 0);
    s.kiedy[id] = Date.now();
    if (s.znane.indexOf(id) < 0) s.znane.push(id);
    zapisz(s);
  }
  function zapiszZnane(lista) {
    const s = stan();
    s.znane = Array.from(new Set(s.znane.concat((lista || []).map((p) => p.id))));
    zapisz(s);
  }

  function czyAktualizacja(poz, s) {
    if (!poz || !poz.plik || !(poz.wersja > 0)) return false;
    const p = Number(((s || stan()).pobrane || {})[poz.id]) || 0;
    return p > 0 && poz.wersja > p;
  }
  function czyNowa(poz, s) {
    s = s || stan();
    // przy pierwszej wizycie nic nie jest „nowe”
    return !!(poz && poz.plik && s.znane.length && s.znane.indexOf(poz.id) < 0 && !s.pobrane[poz.id]);
  }
  function podsumowanie(lista, s) {
    s = s || stan();
    const pliki = (Array.isArray(lista) ? lista : Array.isArray(s.manifest) ? s.manifest : []).filter((p) => p && p.id && p.plik);
    return {
      wszystkie: pliki.length,
      pobrane: pliki.filter((p) => Number(s.pobrane[p.id]) > 0).length,
      doAktualizacji: pliki.filter((p) => czyAktualizacja(p, s)).length,
    };
  }
  const liczNowe = (lista, s) => podsumowanie(lista || [], s).doAktualizacji;

  // Pamięć offline (sw.js) trzyma odpowiedzi po pełnym adresie, więc manifest dostaje znacznik czasu
  // co 5 minut: świeży po aktualizacji, a bez sieci zostaje kopia z localStorage.
  async function manifest(opcje) {
    const o = opcje || {}, s = stan();
    if (o.siec !== false) {
      try {
        const r = await fetch(ADRES + "?t=" + Math.floor(Date.now() / 3e5), { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const lista = await r.json();
        if (!Array.isArray(lista)) throw new Error("zły manifest");
        const s2 = stan(); s2.manifest = lista; s2.manifestKiedy = Date.now(); zapisz(s2);
        return { lista, zSieci: true, kiedy: s2.manifestKiedy };
      } catch (e) {
        if (!s.manifest) throw e;
      }
    }
    if (!s.manifest) throw new Error("brak manifestu");
    return { lista: s.manifest, zSieci: false, kiedy: s.manifestKiedy };
  }

  async function noweWersje() {
    try { const m = await manifest(); return liczNowe(m.lista, stan()); } catch (e) { return noweWersjeTeraz(); }
  }
  function noweWersjeTeraz() { const s = stan(); return liczNowe(s.manifest, s); }

  /* ======================================================================================================
     Pliki w tej karcie: pobieranie zawczasu, miniatury z prawdziwych plików i wysyłka w tym samym dotknięciu.
     Ten sam kod obsługuje wiersze w pakiet.html i pliki wstawione do narzędzi (Pakiet.wstaw).
     ====================================================================================================== */
  const MB = 1024 * 1024;
  const MALY = 20 * MB;              // mniejsze pobieramy zawczasu (widoczne na ekranie), większe dopiero po dotknięciu
  const PAMIEC = 160 * MB;           // ile gotowych plików trzymamy naraz w pamięci karty
  const NARAZ = 2;                   // ile pobrań równolegle
  // aplikacja docelowa (pole „gdzie” w pakiet.json): [filtr #klucz, napis na przycisku, co wybrać w oknie, podpowiedź]
  const CELE = {
    Procreate: ["procreate", "do Procreate", "Procreate", "W oknie dotknij ikonę Procreate. Szablon PSD otworzy się jako nowe płótno z warstwami, model 3D jako praca 3D w Galerii."],
    // palety i pędzle: Procreate nie ma ich w arkuszu (iPadOS 27), ale dotknięcie pliku w Plikach je wgrywa
    Palety: ["palety", "do Plików", "Zachowaj w Plikach", "W oknie dotknij Zachowaj w Plikach, potem dotknij pliku w Plikach. Procreate doda paletę na koniec listy palet."],
    "Pędzle": ["pedzle", "do Plików", "Zachowaj w Plikach", "W oknie dotknij Zachowaj w Plikach, potem dotknij pliku w Plikach. Procreate otworzy się i wgra pędzle sam."],
    Goodnotes: ["goodnotes", "do Goodnotes", "Goodnotes", "W oknie dotknij Goodnotes i wybierz import jako nowy notes (Import as New Document)."],
    Pliki: ["pliki", "do Plików", "Zachowaj w Plikach", "W oknie dotknij Zachowaj w Plikach. W Plikach dotknij ZIP, rozpakuje się do folderu."],
    "Zdjęcia": ["zdjecia", "do Zdjęć", "Zachowaj obraz", "W oknie dotknij Zachowaj obraz, potem Ustawienia, Tapeta, Dodaj nową tapetę."],
    Canva: ["canva", "do Canvy", "Canva", "W oknie dotknij Canva albo zachowaj w Plikach i w Canvie wybierz Importuj plik."],
    Affinity: ["affinity", "do Plików", "Zachowaj w Plikach", "Zachowaj w Plikach i rozpakuj. W Affinity: panel Swatches, menu panelu, Import Palette."],
  };
  // bez pola „gdzie”: aplikacja z rozszerzenia
  const Z_ROZSZERZENIA = { pdf: "Pliki", psd: "Procreate", usdz: "Procreate", swatches: "Palety", brush: "Pędzle", brushset: "Pędzle", ase: "Affinity", zip: "Pliki", jpg: "Zdjęcia", jpeg: "Zdjęcia", png: "Zdjęcia" };

  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rozmiar = (b) => b >= MB ? (b / MB).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " kB";
  const nazwaPliku = (p) => p.plik.split("/").pop();
  const rozszerzenie = (p) => (nazwaPliku(p).split(".").pop() || "").toLowerCase();
  const format = (p) => rozszerzenie(p).toUpperCase();
  const data = (ms) => { const d = new Date(ms); return d.getDate() + "." + String(d.getMonth() + 1).padStart(2, "0"); };
  const czasownik = () => (window.Aplikacje && Aplikacje.mozeWyslac && !Aplikacje.mozeWyslac() ? "Pobierz" : "Wyślij");
  const cel = (p) => p.gdzie || Z_ROZSZERZENIA[p.plik ? rozszerzenie(p) : ""] || "Pliki";
  const klucz = (gdzie) => (CELE[gdzie] ? CELE[gdzie][0] : String(gdzie).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-"));
  const etykieta = (p) => czasownik() + " " + (CELE[cel(p)] ? CELE[cel(p)][1] : "plik");
  const wOknie = (p) => (CELE[cel(p)] ? CELE[cel(p)][2] : cel(p));

  const stanPliku = new Map(); // id → {wersja, stan:'czeka'|'laduje'|'gotowe'|'blad', blob, postep, uzyte, poKliku, blad}
  const pozycje = new Map();   // id → ostatnio widziana pozycja manifestu (do powiadomień)
  const miniatury = new Map(); // id → {kolory:[css]} albo {url}; null = w trakcie
  const sluchacze = new Set();
  function zmiana(p, co) {
    sluchacze.forEach((fn) => { try { fn(p, co || "stan"); } catch (e) { try { console.warn(e); } catch (_) {} } });
  }
  function sluchaj(fn) { sluchacze.add(fn); return () => sluchacze.delete(fn); }
  // miniatury PDF (pdf.js) i ZIP z obrazami (mozaika) tylko tam, gdzie strona o nie prosi (Pakiet.wstaw); pakiet.html ich nie rysuje.
  // bok: rozmiar miniatury w px (96 = wiersz 48 px na ekranie 2×; kafle w narzędziu biorą 192)
  const rysuj = { pdf: false, zip: false, bok: 96 };

  /* ---------- pobieranie zawczasu ---------- */
  const kolejka = []; let aktywne = 0;
  function plik(p) {
    let s = stanPliku.get(p.id);
    if (!s || s.wersja !== p.wersja) { s = { wersja: p.wersja, stan: "czeka", blob: null, postep: 0 }; stanPliku.set(p.id, s); }
    pozycje.set(p.id, p);
    return s;
  }
  // kolejka po id: dwa wiersze tego samego pliku (np. w Planie na 30 dni) pobierają go raz
  const wKolejce = (p) => kolejka.findIndex((x) => x.id === p.id);
  function przygotuj(p, pilne) {
    if (!p || !p.plik) return;
    const s = plik(p);
    if (s.stan === "gotowe" || s.stan === "laduje") return;
    const i = wKolejce(p);
    if (i >= 0) { if (!pilne) return; kolejka.splice(i, 1); }
    if (pilne) kolejka.unshift(p); else kolejka.push(p);
    if (s.stan === "blad") { s.stan = "czeka"; s.blad = ""; zmiana(p); }
    dalej();
  }
  function wycofaj(p) { const i = wKolejce(p); if (i >= 0 && !plik(p).poKliku) kolejka.splice(i, 1); }
  function dalej() {
    while (aktywne < NARAZ && kolejka.length) {
      const p = kolejka.shift();
      const s = plik(p);
      if (s.stan === "gotowe" || s.stan === "laduje") continue;
      aktywne++;
      pobierz(p).finally(() => { aktywne--; dalej(); });
    }
  }
  async function sha256(blob) {
    if (!(window.crypto && crypto.subtle)) return null; // bez HTTPS (np. adres w sieci domowej) nie sprawdzimy
    const h = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  async function pobierz(p, ponownie) {
    const s = plik(p);
    s.stan = "laduje"; s.postep = 0; zmiana(p);
    try {
      // ?v= zmienia adres przy każdej nowej wersji, więc żadna pamięć nie odda starego pliku
      const url = new URL(p.plik, BAZA).href + "?v=" + p.wersja + (ponownie ? "&r=" + Date.now() : "");
      const r = await fetch(url, ponownie ? { cache: "reload" } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      const caly = Number(r.headers.get("content-length")) || p.rozmiar || 0;
      let blob;
      if (r.body && r.body.getReader) {
        const czytnik = r.body.getReader(), kawalki = []; let mam = 0, ostatnio = 0;
        for (;;) {
          const { done, value } = await czytnik.read();
          if (done) break;
          kawalki.push(value); mam += value.length;
          const teraz = Date.now();
          if (caly && teraz - ostatnio > 150) { ostatnio = teraz; s.postep = Math.min(0.99, mam / caly); zmiana(p); }
        }
        blob = new Blob(kawalki, { type: p.typ || "application/octet-stream" });
      } else {
        blob = new Blob([await r.arrayBuffer()], { type: p.typ || "application/octet-stream" });
      }
      if (blob.size !== p.rozmiar) throw new Error("rozmiar");
      const h = await sha256(blob);
      if (h && h !== p.sha256) throw new Error("sha");
      if (plik(p) !== s) return; // w międzyczasie przyszła nowsza wersja
      Object.assign(s, { stan: "gotowe", blob, postep: 1, uzyte: Date.now() });
      zwolnijPamiec(p.id);
      zrobMiniature(p, blob);
    } catch (e) {
      if ((e.message === "sha" || e.message === "rozmiar") && !ponownie) return pobierz(p, true);
      s.stan = "blad";
      s.kod = navigator.onLine === false ? "siec" : (e.message === "sha" || e.message === "rozmiar") ? "niepelny" : "inny";
      s.blad = { siec: "Bez internetu tego pliku nie pobierzesz. Dotknij, gdy wróci sieć.",
        niepelny: "Plik przyszedł niepełny. Dotknij, żeby pobrać jeszcze raz.",
        inny: "Nie udało się pobrać pliku. Dotknij, żeby spróbować jeszcze raz." }[s.kod];
      try { console.warn("Pakiet: " + p.id, e); } catch (_) {}
    }
    zmiana(p);
  }
  function zwolnijPamiec(oszczedz) {
    const gotowe = [...stanPliku.entries()].filter(([, s]) => s.stan === "gotowe" && s.blob);
    let suma = gotowe.reduce((a, [, s]) => a + s.blob.size, 0);
    gotowe.sort((a, b) => a[1].uzyte - b[1].uzyte);
    for (const [id, s] of gotowe) {
      if (suma <= PAMIEC) break;
      if (id === oszczedz) continue;
      suma -= s.blob.size; s.blob = null; s.stan = "czeka"; s.postep = 0;
      const p = pozycje.get(id); if (p) zmiana(p);
    }
  }

  /* ---------- miniatury z prawdziwych plików: próbki palety, obraz tapety, postać z PSD, kreski pędzli ---------- */
  function hsbNaCss(h, s, v) {
    const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return "rgb(" + [f(5), f(3), f(1)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255)).join(",") + ")";
  }
  async function koloryPalety(blob) {
    // .swatches to ZIP z jednym Swatches.json (STORE albo DEFLATE)
    const b = new Uint8Array(await blob.arrayBuffer()), d = new DataView(b.buffer);
    if (b.length < 30 || d.getUint32(0, true) !== 0x04034b50) return null;
    const metoda = d.getUint16(8, true), dl = d.getUint32(18, true), n = d.getUint16(26, true), e = d.getUint16(28, true);
    const surowe = b.subarray(30 + n + e, 30 + n + e + dl);
    let tekst;
    if (metoda === 0) tekst = new TextDecoder().decode(surowe);
    else if (metoda === 8 && "DecompressionStream" in window) tekst = await new Response(new Blob([surowe]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    else return null;
    const j = JSON.parse(tekst), paleta = Array.isArray(j) ? j[0] : j;
    return ((paleta && paleta.swatches) || []).filter((x) => x && typeof x.hue === "number").slice(0, 9).map((x) => hsbNaCss(x.hue, x.saturation, x.brightness));
  }
  function zrobMiniature(p, blob) {
    if (miniatury.has(p.id)) return;
    const r = rozszerzenie(p);
    const pozniej = (obietnica) => {
      miniatury.set(p.id, null);
      obietnica.then((u) => { if (u) { miniatury.set(p.id, { url: u }); zmiana(p); } }).catch((e) => { try { console.warn("Pakiet: miniatura " + p.id, e); } catch (_) {} });
    };
    if (r === "swatches") {
      miniatury.set(p.id, null);
      koloryPalety(blob).then((k) => { if (k && k.length) { miniatury.set(p.id, { kolory: k }); zmiana(p); } }).catch(() => {});
    } else if (/^(jpe?g|png)$/.test(r) && blob.size <= 4 * MB) {
      miniatury.set(p.id, { url: URL.createObjectURL(blob) });
    } else if (/^brush(set)?$/.test(r) && window.Swatches && Swatches.zipSpis) {
      pozniej(podgladPedzli(blob));
    } else if (r === "psd") {
      pozniej(podgladPsd(blob));
    } else if (r === "pdf" && rysuj.pdf && window.Aplikacje && Aplikacje.teczka && Aplikacje.teczka.pdfjs) {
      pozniej(podgladPdf(blob));
    } else if (r === "zip" && rysuj.zip && window.Swatches && Swatches.zipSpis) {
      pozniej(podgladZip(blob));
    }
  }
  const doPng = (c) => new Promise((ok) => c.toBlob(ok, "image/png")).then((png) => { c.width = c.height = 0; return png ? URL.createObjectURL(png) : null; });
  function kwadrat(S) { const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, S, S); return [c, x]; }
  // szablon PSD: postać z obrazu scalonego (na końcu pliku, RLE), bez marginesów z miarą i podpisem.
  // Czytam tylko kanał czerwony (szablony są czarno-białe) i biorę najciemniejszy piksel z każdego bloku,
  // żeby cienka linia nie zniknęła po zmniejszeniu
  async function podgladPsd(blob) {
    const b = new Uint8Array(await blob.arrayBuffer()), d = new DataView(b.buffer);
    if (b.length < 30 || d.getUint32(0) !== 0x38425053 || d.getUint16(22) !== 8 || d.getUint16(24) !== 3) return null;
    const kan = d.getUint16(12), H = d.getUint32(14), W = d.getUint32(18);
    let o = 26;
    for (let k = 0; k < 3; k++) { o += 4 + d.getUint32(o); if (o > b.length) return null; }
    if (d.getUint16(o) !== 1) return null;
    const licz = o + 2; o = licz + kan * H * 2;
    const start = new Uint32Array(H);
    for (let y = 0; y < H; y++) { start[y] = o; o += d.getUint16(licz + y * 2); }
    const wiersz = new Uint8Array(W);
    const czytaj = (y) => {
      let p = start[y], x = 0;
      while (x < W && p < b.length) {
        const n = b[p++];
        if (n < 128) { wiersz.set(b.subarray(p, p + n + 1), x); x += n + 1; p += n + 1; }
        else if (n > 128) { wiersz.fill(b[p++], x, x + 257 - n); x += 257 - n; }
      }
      return wiersz;
    };
    // ramka postaci: ciemne piksele w środkowym pasie strony (miara po lewej, nazwy po prawej, podpis na dole)
    const x0 = Math.round(W * 0.2), x1 = Math.round(W * 0.85), yk = Math.round(H * 0.9);
    let bx0 = W, bx1 = -1, by0 = H, by1 = -1;
    for (let y = 0; y < yk; y += 4) {
      const r = czytaj(y);
      for (let x = x0; x < x1; x += 2) if (r[x] < 200) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    }
    if (bx1 < 0) return null;
    const S = rysuj.bok, sc = Math.min((S * 0.94) / (by1 - by0 + 1), (S * 0.94) / (bx1 - bx0 + 1));
    const w = Math.max(1, Math.round((bx1 - bx0 + 1) * sc)), h = Math.max(1, Math.round((by1 - by0 + 1) * sc));
    const min = new Uint8Array(w * h).fill(255);
    for (let y = by0; y <= by1; y++) {
      const r = czytaj(y), ty = Math.min(h - 1, Math.floor((y - by0) * sc)) * w;
      for (let x = bx0; x <= bx1; x++) { const i = ty + Math.min(w - 1, Math.floor((x - bx0) * sc)); if (r[x] < min[i]) min[i] = r[x]; }
    }
    const c = document.createElement("canvas"); c.width = c.height = S;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, S, S);
    const img = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = 255 - (255 - min[i]) * 0.85; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    x.putImageData(img, Math.round((S - w) / 2), Math.round((S - h) / 2));
    const png = await new Promise((ok) => c.toBlob(ok, "image/png"));
    c.width = c.height = 0;
    return png ? URL.createObjectURL(png) : null;
  }
  // pędzel i zestaw pędzli: kreski z ich własnych podglądów Procreate (QuickLook/Thumbnail.png, czarna kreska
  // na przezroczystym, 654 × 200), w kolejności zestawu z brushset.plist; do trzech kresek jedna pod drugą
  async function podgladPedzli(blob) {
    const spis = await Swatches.zipSpis(blob);
    let nazwy = [...spis.keys()].filter((n) => /(^|\/)QuickLook\/Thumbnail\.png$/.test(n));
    if (spis.has("brushset.plist")) {
      const kolejnosc = (new TextDecoder().decode(await Swatches.zipWpis(blob, spis, "brushset.plist")).match(/[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}/gi) || []).map((u) => u.toUpperCase());
      const nr = (n) => { const i = kolejnosc.indexOf(n.split("/")[0].toUpperCase()); return i < 0 ? 999 : i; };
      nazwy.sort((a, b) => nr(a) - nr(b));
    }
    nazwy = nazwy.slice(0, 3);
    if (!nazwy.length) return null;
    const S = 96, pas = S / nazwy.length, c = document.createElement("canvas");
    c.width = c.height = S;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, S, S);
    for (let i = 0; i < nazwy.length; i++) {
      const bmp = await createImageBitmap(new Blob([await Swatches.zipWpis(blob, spis, nazwy[i])], { type: "image/png" }));
      // odcinek kreski (ok. 1/3 szerokości) tam, gdzie fala jest najbardziej płaska, przycięty w pionie do kreski:
      // cała kreska w 48 px byłaby nitką. Kadr zawsze w granicach obrazu (WebKit nie rysuje kadru wychodzącego poza obraz).
      const W = bmp.width, H = bmp.height, sw = Math.max(1, Math.round(W * 0.32));
      const t = document.createElement("canvas"); t.width = W; t.height = H;
      const tx = t.getContext("2d"); tx.drawImage(bmp, 0, 0);
      const a = tx.getImageData(0, 0, W, H).data, gora = new Int32Array(W).fill(H), dol = new Int32Array(W).fill(-1);
      for (let y = 0; y < H; y++) for (let k = 0; k < W; k++) if (a[(y * W + k) * 4 + 3] > 20) { if (y < gora[k]) gora[k] = y; dol[k] = y; }
      t.width = t.height = 0;
      let sx = Math.round((W - sw) / 2), y0 = H, y1 = -1, naj = Infinity;
      for (let o = 0; o + sw <= W; o += 8) {
        let g = H, d = -1;
        for (let k = o; k < o + sw; k++) if (dol[k] >= 0) { if (gora[k] < g) g = gora[k]; if (dol[k] > d) d = dol[k]; }
        if (d >= 0 && d - g < naj) { naj = d - g; sx = o; y0 = g; y1 = d; }
      }
      if (y1 < 0) { y0 = 0; y1 = H - 1; }
      const sy = Math.max(0, y0 - 6), sh = Math.min(H, y1 + 7) - sy;
      const sc = Math.min(S / sw, pas / sh) * 0.92, w = sw * sc, h = sh * sc, dx = (S - w) / 2, dy = i * pas + (pas - h) / 2;
      // kilka przesuniętych kopii pogrubia kreskę po zmniejszeniu
      for (const [ox, oy] of [[0, 0], [0.7, 0], [0, 0.7], [0.7, 0.7]]) x.drawImage(bmp, sx, sy, sw, sh, dx + ox, dy + oy, w, h);
      if (bmp.close) bmp.close();
    }
    const png = await new Promise((ok) => c.toBlob(ok, "image/png"));
    c.width = c.height = 0;
    return png ? URL.createObjectURL(png) : null;
  }
  // PDF: pierwsza strona przez pdf.js z aplikacje.js (ładowany leniwie, ten sam co miniatury w Teczce), cała strona w kwadracie
  async function podgladPdf(blob) {
    const lib = await Aplikacje.teczka.pdfjs(), S = rysuj.bok;
    const zadanie = lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false });
    try {
      const doc = await zadanie.promise, s = await doc.getPage(1), v0 = s.getViewport({ scale: 1 });
      const v = s.getViewport({ scale: (S * 0.94) / Math.max(v0.width, v0.height) });
      const t = document.createElement("canvas"); t.width = Math.max(1, Math.floor(v.width)); t.height = Math.max(1, Math.floor(v.height));
      const tx = t.getContext("2d"); tx.fillStyle = "#fff"; tx.fillRect(0, 0, t.width, t.height);
      await s.render({ canvasContext: tx, viewport: v, canvas: t }).promise;
      const [c, x] = kwadrat(S);
      x.drawImage(t, Math.round((S - t.width) / 2), Math.round((S - t.height) / 2));
      t.width = t.height = 0;
      return doPng(c);
    } finally { try { zadanie.destroy(); } catch (e) {} }
  }
  // ZIP z obrazami (tekstury, wzory): mozaika 2 × 2 z pierwszych czterech obrazów, każdy przycięty do kwadratu ze środka
  async function podgladZip(blob) {
    const spis = await Swatches.zipSpis(blob);
    const nazwy = [...spis.keys()].filter((n) => /\.(png|jpe?g)$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n)).sort().slice(0, 4);
    if (!nazwy.length) return null;
    const S = rysuj.bok, [c, x] = kwadrat(S), bok = nazwy.length === 1 ? S : S / 2;
    for (let i = 0; i < nazwy.length; i++) {
      const typ = /\.png$/i.test(nazwy[i]) ? "image/png" : "image/jpeg";
      // <img> z blob: przechodzi przez img-src; createImageBitmap(blob) w WebKit idzie przez fetch i CSP strony
      const u = URL.createObjectURL(new Blob([await Swatches.zipWpis(blob, spis, nazwy[i])], { type: typ }));
      try {
        const img = await new Promise((ok, zle) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => zle(new Error("obraz")); im.src = u; });
        const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(W, H);
        if (k > 0) x.drawImage(img, Math.floor((W - k) / 2), Math.floor((H - k) / 2), k, k, (i % 2) * bok, Math.floor(i / 2) * bok, bok, bok);
        img.src = "";
      } finally { URL.revokeObjectURL(u); }
    }
    return doPng(c);
  }
  // min: element .min wiersza; rysuje próbki palety, obraz albo format pliku (dopóki nie ma miniatury)
  function rysujMiniature(m, p) {
    // model 3D: przeglądarka go nie narysuje, więc wiersz bierze gotowy render z pola „podglad” (ten sam plik co w Pakiecie)
    if (p.podglad && !miniatury.has(p.id)) miniatury.set(p.id, { url: new URL(p.podglad, BAZA).href + "?v=" + p.wersja });
    const mi = miniatury.get(p.id), ma = m.dataset.ma || "";
    if (mi && mi.kolory) {
      if (ma === "probki") return;
      m.className = "min probki"; m.dataset.ma = "probki"; m.textContent = "";
      const k = mi.kolory.slice(); while (k.length < 9) k.push(k[k.length - 1]);
      k.forEach((c) => { const i = document.createElement("i"); i.style.background = c; m.append(i); });
    } else if (mi && mi.url) {
      if (ma === "obraz" && m.dataset.url === mi.url) return;
      m.className = "min obraz"; m.dataset.ma = "obraz"; m.dataset.url = mi.url; m.textContent = "";
      const img = new Image(); img.alt = ""; img.decoding = "async"; img.src = mi.url; m.append(img);
    } else if (ma !== "format") {
      m.className = "min"; m.dataset.ma = "format";
      m.textContent = /^brush(set)?$/.test(rozszerzenie(p)) ? "Pędzel" : format(p);   // format jak w danych (PSD, PDF); pędzel słowem, bez wersalików
    }
  }

  /* ---------- wysyłanie: musi ruszyć w tym samym dotknięciu ---------- */
  function komunikat(p, wynik) {
    const sam = { "Pędzle": "Procreate wgra go sam", Palety: "Procreate doda ją do listy palet" }[cel(p)];
    if (sam) return wynik === "pobrano" ? "Pobieram: " + p.nazwa + ". Potem dotknij pliku w Pobranych w Plikach, a " + sam + "." : "Zachowano: " + p.nazwa + ". Dotknij pliku w Plikach, a " + sam + ".";
    return wynik === "pobrano" ? "Pobieram: " + p.nazwa + ". Plik trafi do folderu Pobrane w Plikach." : "Wysłano: " + p.nazwa + ", wersja " + p.wersja;
  }
  function wyslij(p, o) {
    if (!p || !p.plik) return;
    const s = plik(p);
    if (s.stan !== "gotowe" || !s.blob) {
      s.poKliku = true;
      przygotuj(p, true);
      zmiana(p);
      return;
    }
    s.uzyte = Date.now(); s.poKliku = false;
    const meta = { opis: p.nazwa + ", wersja " + p.wersja, punkty: false, narzedzie: "pakiet", tagi: ["pakiet"] };
    if (p.rozmiar > MALY) meta.teczka = false;
    // bez await przed wywołaniem: Safari otwiera okno udostępniania tylko w czasie dotknięcia
    const obietnica = window.Aplikacje ? Aplikacje.wyslijPlik(s.blob, nazwaPliku(p), meta) : Promise.resolve("pobrano");
    obietnica.then((wynik) => {
      if (wynik === "anulowano") return;
      zapiszPobranie(p.id, p.wersja);
      const t = komunikat(p, wynik);
      if (o && o.toast) o.toast(t);
      zmiana(p, "wyslano");
    }).catch((e) => { try { console.warn(e); } catch (_) {} });
  }

  /* ---------- wiersz pliku: miniatura, nazwa, opis i jeden przycisk ---------- */
  // o: {gdzie, naglowek: 'h3', poz: () => aktualna pozycja, toast, obserwator}
  function wiersz(p, o) {
    o = o || {};
    const el = document.createElement("article"), h = /^h[2-6]$|^p$/.test(o.naglowek || "") ? o.naglowek : "h3";
    el.className = "poz"; el.dataset.id = p.id; if (o.gdzie) el.dataset.w = o.gdzie; el.dataset.cel = klucz(cel(p));
    el.innerHTML = '<div class="min" aria-hidden="true"></div><div class="info"><' + h + ' class="tytul"><span class="nazwa"></span></' + h + '><p class="opis"></p></div>'
      + '<div class="akcja"><button class="btn alt mala" type="button" data-wyslij></button></div>';
    const teraz = () => (o.poz ? o.poz() : p) || p;
    $("button", el).addEventListener("click", () => wyslij(teraz(), { toast: o.toast }));
    // dotknięcie wiersza zaczyna pobieranie od razu, zanim palec puści przycisk
    el.addEventListener("pointerdown", () => przygotuj(teraz(), true), { passive: true });
    el.addEventListener("touchstart", () => przygotuj(teraz(), true), { passive: true });
    if (o.obserwator) o.obserwator.observe(el);
    return el;
  }
  // o: {stan: stan pamięci do znaczników (pakiet.html trzyma „nowe” przez całą wizytę), nowe: false = bez znacznika „nowe”}
  function wypelnij(el, p, o) {
    o = o || {};
    const s = plik(p), st = o.stan || stan(), pob = Number(st.pobrane[p.id]) || 0;
    const akt = czyAktualizacja(p, st), nowa = o.nowe !== false && czyNowa(p, st);
    $(".nazwa", el).textContent = p.nazwa;
    const h3 = $(".tytul", el), zn = $(".znaczek", h3);
    const znTekst = akt ? "nowa wersja" : nowa ? "nowe" : "";
    if (!znTekst) { if (zn) zn.remove(); }
    else { const z = zn || h3.appendChild(document.createElement("span")); z.className = "znaczek" + (akt ? "" : " nowe"); z.textContent = znTekst; }
    rysujMiniature($(".min", el), p);
    const opis = $(".opis", el), b = $("button", el);
    opis.className = "opis";
    if (!p.plik) {
      opis.textContent = "Pliku jeszcze nie ma. Pojawi się tutaj, gdy będzie gotowy.";
      b.textContent = p.stan ? p.stan.charAt(0).toUpperCase() + p.stan.slice(1) : "Wkrótce";
      b.disabled = true; b.className = "btn alt mala"; b.dataset.stan = "brak";
      return;
    }
    const dane = [format(p), rozmiar(p.rozmiar)];
    const kiedy = st.kiedy[p.id] ? data(st.kiedy[p.id]) : "";
    if (pob) dane.push(pob < p.wersja ? "masz wersję " + pob + (kiedy ? " z " + kiedy : "") : (cel(p) === "Pędzle" || cel(p) === "Palety" ? "zachowano" : "wysłano") + (kiedy ? " " + kiedy : ""));
    const tresc = akt && p.zmiany ? "Co nowego w wersji " + p.wersja + ": " + p.zmiany : (p.opis || "");
    if (s.stan === "blad") { opis.textContent = s.blad; opis.classList.add("blad"); }
    else if (s.stan === "gotowe" && s.poKliku) { opis.textContent = "Gotowe. Dotknij jeszcze raz i wybierz " + wOknie(p) + "."; opis.classList.add("gotowe"); }
    else opis.innerHTML = '<span class="dane">' + esc(dane.join(", ")) + ".</span> " + esc(tresc);
    b.dataset.stan = s.stan;
    b.className = pob && !akt ? "btn cichy mala" : "btn alt mala";
    if (s.stan === "laduje" && s.poKliku) {
      b.disabled = true;
      b.textContent = "Przygotowuję" + (s.postep > 0 ? " " + Math.round(s.postep * 100) + "%" : "…");
    } else {
      b.disabled = false;
      b.textContent = pob && !akt ? czasownik() + " jeszcze raz" : etykieta(p);
    }
    b.setAttribute("aria-label", b.textContent + ": " + p.nazwa);
  }

  /* ---------- kafel pliku: miniatura jest przyciskiem (wąski panel narzędzia, np. pozy w Sylwetce) ---------- */
  const KROTKO = { siec: "Bez internetu. Dotknij, gdy wróci sieć.", niepelny: "Plik niepełny. Dotknij jeszcze raz.", inny: "Nie pobrano. Dotknij jeszcze raz." };
  function kafel(p, o) {
    o = o || {};
    const b = document.createElement("button");
    b.type = "button"; b.className = "plik-kafel"; b.dataset.id = p.id;
    b.innerHTML = '<span class="min" aria-hidden="true"></span><span class="nazwa"></span><span class="stan"></span>';
    const teraz = () => (o.poz ? o.poz() : p) || p;
    b.addEventListener("click", () => wyslij(teraz(), { toast: o.toast }));
    b.addEventListener("pointerdown", () => przygotuj(teraz(), true), { passive: true });
    b.addEventListener("touchstart", () => przygotuj(teraz(), true), { passive: true });
    if (o.obserwator) o.obserwator.observe(b);
    return b;
  }
  function wypelnijKafel(b, p) {
    const s = plik(p), st = stan(), pob = Number(st.pobrane[p.id]) || 0, akt = czyAktualizacja(p, st);
    rysujMiniature($(".min", b), p);
    $(".nazwa", b).textContent = p.nazwa;
    const el = $(".stan", b), kiedy = st.kiedy[p.id] ? data(st.kiedy[p.id]) : "";
    let t, k = "";
    if (s.stan === "blad") { t = KROTKO[s.kod] || KROTKO.inny; k = "blad"; }
    else if (s.stan === "laduje" && s.poKliku) t = "Przygotowuję" + (s.postep > 0 ? " " + Math.round(s.postep * 100) + "%" : "…");
    else if (s.stan === "gotowe" && s.poKliku) { t = "Gotowe. Dotknij jeszcze raz."; k = "gotowe"; }
    else t = format(p) + ", " + rozmiar(p.rozmiar).replace(" ", "\u00a0") + (akt ? ", nowa wersja" : pob ? ", " + (cel(p) === "Pędzle" || cel(p) === "Palety" ? "zachowano" : "wysłano") + (kiedy ? " " + kiedy : "") : "");
    el.textContent = t; el.className = "stan" + (k ? " " + k : "");
    if (s.stan === "laduje" && s.poKliku) b.setAttribute("aria-busy", "true"); else b.removeAttribute("aria-busy");
    b.setAttribute("aria-label", (pob && !akt ? czasownik() + " jeszcze raz" : etykieta(p)) + ": " + p.nazwa + ". " + t);
  }

  /* ---------- pliki z Pakietu w narzędziu ---------- */
  // Jedna lista na stronę: świeży manifest raz (bez sieci zapamiętany), a do pierwszego rysunku od razu zapamiętany z localStorage.
  let manifestStrony = null, obserwator = null, sluchaStorage = false;
  const uchwyty = new Set();
  function listaStrony() {
    if (!manifestStrony) { manifestStrony = manifest(); manifestStrony.catch(() => { manifestStrony = null; }); }
    return manifestStrony;
  }
  // widoczny na ekranie mały plik pobiera się zawczasu, żeby dotknięcie od razu otworzyło okno udostępniania
  function obserwatorStrony() {
    if (obserwator || !("IntersectionObserver" in window)) return obserwator;
    // ten sam plik bywa na stronie kilka razy (Plan na 30 dni): z kolejki schodzi dopiero, gdy nie widać żadnego z jego wierszy
    const widac = new Set();
    obserwator = new IntersectionObserver((wpisy) => {
      for (const w of wpisy) {
        const u = [...uchwyty].find((x) => x.zawiera(w.target)), p = u && u.poz(w.target.dataset.id);
        if (w.isIntersecting) widac.add(w.target); else widac.delete(w.target);
        if (!p || !p.plik || p.rozmiar > MALY) continue;
        if (w.isIntersecting) przygotuj(p);
        else if (![...widac].some((e) => e.dataset.id === p.id && e.isConnected)) wycofaj(p);
      }
    }, { rootMargin: "120px 0px" });
    return obserwator;
  }
  // wstaw(el, ids, {toast(tekst), uklad: 'wiersze'|'kafle', naglowek: 'h3'}) → {ustaw(ids), odswiez(), gotowe: Promise<pozycje[]>}
  // Rysuje w el pliki o podanych id (w tej kolejności; nieznane id pomija, a gdy nie zostanie żaden, el jest pusty). Wiersz: miniatura, nazwa,
  // opis i przycisk jak w Pakiecie; kafel: miniatura z nazwą jako jeden przycisk. Bez listy plików (pierwsze uruchomienie
  // bez internetu) wpisuje notkę, co zrobić. Miniatury: PNG, JPG, PSD, PDF, palety, pędzle, ZIP z obrazami, „podglad” modeli 3D.
  function wstaw(el, ids, opcje) {
    const o = Object.assign({ naglowek: "h3", uklad: "wiersze" }, opcje), kafle = o.uklad === "kafle";
    rysuj.pdf = true; rysuj.zip = true;
    if (kafle) rysuj.bok = Math.max(rysuj.bok, 192);
    let lista = null, chce = [], elementy = new Map();
    const poId = new Map();
    const wypelnijJeden = (w, p) => (kafle ? wypelnijKafel(w, p) : wypelnij(w, p, { nowe: false }));
    const u = {
      zawiera: (w) => el.contains(w),
      poz: (id) => poId.get(id) || null,
      ustaw(noweIds) { chce = (Array.isArray(noweIds) ? noweIds : [noweIds]).filter(Boolean).map(String); rysujElementy(); },
      odswiez() { elementy.forEach((w, id) => { const p = poId.get(id); if (p) wypelnijJeden(w, p); }); },
      zmiana(p) { const w = elementy.get(p.id), q = poId.get(p.id); if (w && q) wypelnijJeden(w, q); },
      gotowe: null,
    };
    function zListy(l) {
      const stare = new Map(poId);
      poId.clear();
      // ta sama wersja: zostaje ta sama pozycja (kolejka i stan pliku w tej karcie jej używają)
      (l || []).forEach((p) => { if (p && p.id) { const s = stare.get(p.id); poId.set(p.id, s && s.wersja === p.wersja && s.plik === p.plik ? s : p); } });
      lista = l;
    }
    function rysujElementy() {
      if (!lista) return;
      const pozy = chce.map((id) => poId.get(id)).filter((p) => p && p.plik);
      const nowe = new Map();
      el.textContent = "";
      for (const p of pozy) {
        let w = elementy.get(p.id);
        if (!w || w.dataset.wersja !== String(p.wersja)) {
          if (w && obserwator) obserwator.unobserve(w);
          const oo = { naglowek: o.naglowek, toast: o.toast, poz: () => poId.get(p.id), obserwator: obserwatorStrony() };
          w = kafle ? kafel(p, oo) : wiersz(p, oo);
          w.dataset.wersja = String(p.wersja);
        }
        wypelnijJeden(w, p);
        el.appendChild(w); nowe.set(p.id, w);
      }
      elementy.forEach((w, id) => { if (!nowe.has(id) && obserwator) obserwator.unobserve(w); });
      elementy = nowe;
    }
    function bezListy() {
      el.innerHTML = '<p class="uwaga">' + (navigator.onLine === false
        ? "Pliki z Pakietu się nie wczytały: nie ma internetu, a ten iPad nie ma jeszcze listy plików. Połącz iPada z siecią i odśwież stronę."
        : "Lista plików Pakietu się nie wczytała. Odśwież stronę za chwilę.") + "</p>";
    }
    uchwyty.add(u);
    if (!sluchaStorage) {
      sluchaStorage = true;
      sluchaj((p) => uchwyty.forEach((x) => x.zmiana(p)));
      addEventListener("storage", (e) => { if (e.key === KLUCZ) uchwyty.forEach((x) => x.odswiez()); });
    }
    const zapamietana = stan().manifest;
    if (Array.isArray(zapamietana)) zListy(zapamietana);
    u.ustaw(ids);
    u.gotowe = listaStrony().then((m) => { zListy(m.lista); rysujElementy(); return chce.map((id) => poId.get(id)).filter(Boolean); })
      .catch(() => { if (!lista) bezListy(); return chce.map((id) => poId.get(id)).filter(Boolean); });
    return u;
  }

  window.Pakiet = {
    KLUCZ, ADRES, stan, manifest, noweWersje, noweWersjeTeraz, podsumowanie, czyAktualizacja, czyNowa, pobrana, zapiszPobranie, zapiszZnane,
    MALY, CELE, plik, przygotuj, wycofaj, wyslij, sluchaj, komunikat, wiersz, wypelnij, rysujMiniature, wstaw,
    cel, etykieta, wOknie, klucz, format, rozmiar, nazwaPliku, rozszerzenie, czasownik,
  };
})();
