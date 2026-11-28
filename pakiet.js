// Pakiet: manifest plików do pobrania (pakiet/pakiet.json) i zapamiętane pobrania.
// Używa go pakiet.html, a ekran startowy może pokazać liczbę nowych wersji:
//   <script src="pakiet.js"></script>
//   Pakiet.noweWersje().then((n) => { if (n) znacznik.textContent = n; });
//
// API (window.Pakiet):
//   manifest({siec})        → Promise<{lista, zSieci, kiedy}>  świeży manifest; bez sieci ostatni zapamiętany
//   noweWersje()            → Promise<number>  ile pozycji ma nowszą wersję niż pobrana (albo nową pozycję od ostatniej wizyty)
//   noweWersjeTeraz()       → number           to samo bez sieci, z zapamiętanego manifestu (synchronicznie)
//   czyAktualizacja(poz)    → bool             wersja nowsza niż pobrana; gdy nic nie pobrano: wersja > 1
//   czyNowa(poz)            → bool             pozycja dodana po ostatniej wizycie w Pakiecie
//   pobrana(id)             → number           pobrana wersja (0 = jeszcze nie)
//   zapiszPobranie(id, w)   zapamiętuje „pobrano wersję w”
//   zapiszZnane(lista)      zapamiętuje, jakie pozycje były widoczne (do znacznika „nowe”)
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
    return p ? poz.wersja > p : poz.wersja > 1;
  }
  function czyNowa(poz, s) {
    s = s || stan();
    // przy pierwszej wizycie nic nie jest „nowe”
    return !!(poz && poz.plik && s.znane.length && s.znane.indexOf(poz.id) < 0 && !s.pobrane[poz.id]);
  }
  const liczNowe = (lista, s) => (lista || []).filter((p) => czyAktualizacja(p, s) || czyNowa(p, s)).length;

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

  window.Pakiet = { KLUCZ, ADRES, stan, manifest, noweWersje, noweWersjeTeraz, czyAktualizacja, czyNowa, pobrana, zapiszPobranie, zapiszZnane };
})();
