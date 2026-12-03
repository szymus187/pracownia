/* =====================================================================
   Pracownia — wspólny magazyn wymiarów (pomiary-store.js)
   ---------------------------------------------------------------------
   Zwykły skrypt (bez modułów i bez budowania). Dołącz go przed własnym kodem:
     <script src="pomiary-store.js"></script>
   i korzystaj z globalnego obiektu window.PomiaryStore.

   Dane leżą w localStorage pod kluczem "pracownia-pomiary":
     { v:1, aktywny:"<id>", profile:[ Profil, ... ] }
   Profil = { id, nazwa, uwagi, data:"RRRR-MM-DD", zmieniono:<ms>, wartosci:{ <klucz>: <liczba> } }
   Klucze wartości to nazwy pomiarów FreeSewing (camelCase). Jednostki w profilu:
   centymetry, wyjątek: shoulderSlope w stopniach (tak jak w FreeSewing).

   API (wszystko zwraca kopie — zmiana zwróconego obiektu niczego nie zapisuje):
     PomiaryStore.getProfiles()         -> Profil[]  (najnowsze zmiany na górze)
     PomiaryStore.getActiveProfile()    -> Profil | null
     PomiaryStore.setActive(id)         -> true/false
     PomiaryStore.toFreeSewing(profil?) -> { waist: 700, seat: 980, shoulderSlope: 13, ... }
                                           milimetry (FreeSewing), tylko wpisane pola;
                                           bez argumentu bierze aktywny profil; null gdy brak.
     PomiaryStore.get(profil?, klucz)   -> liczba w cm (lub °) albo null
     PomiaryStore.saveProfile(profil)   -> zapisany Profil (dodaje albo nadpisuje po id)
     PomiaryStore.createProfile(nazwa)  -> nowy pusty Profil (od razu aktywny)
     PomiaryStore.deleteProfile(id)
     PomiaryStore.fromFreeSewing(obj)   -> { klucz: cm } z obiektu w mm (np. eksport FreeSewing "measies")
     PomiaryStore.validate(wartosci)    -> { klucz: { poziom:"blad"|"uwaga", tekst } }
     PomiaryStore.subscribe(fn)         -> funkcja wypisania; fn() po każdej zmianie,
                                           także z innej karty (zdarzenie "storage")
     PomiaryStore.FIELDS                -> opis pól (36): { klucz, nazwa, en, grupa, min, max, typ, jak, jedn }
     PomiaryStore.KEY                   -> "pracownia-pomiary"

   Przykład (Formy, spódnica Penelope):
     const m = PomiaryStore.toFreeSewing();       // aktywny profil, mm
     if (!m || !m.waist || !m.seat) pokazLink('pomiary.html');
     new Penelope({ measurements: m, sa: 10 }).draft().render();
   ===================================================================== */
(function (global) {
  'use strict';
  var KEY = 'pracownia-pomiary';

  // grupa: o = obwody tułowia, s = szerokości, d = długości tułowia i nóg, r = ręka, n = noga, x = ogólne
  // min/max (cm) = twarde granice: poza nimi prawie na pewno pomyłka.  typ = zwykły zakres u dorosłych.
  var FIELDS = [
    // obwody
    {klucz:'chest', nazwa:'Obwód biustu', en:'chest / full bust', grupa:'o', min:60, max:170, typ:[78, 112],
      jak:'Taśma poziomo przez najwyższe punkty biustu, z tyłu nie może opadać.'},
    {klucz:'highBust', nazwa:'Obwód nad biustem', en:'high bust', grupa:'o', min:55, max:160, typ:[76, 104],
      jak:'Taśma wysoko pod pachami, nad biustem, z tyłu przez łopatki.'},
    {klucz:'underbust', nazwa:'Obwód pod biustem', en:'underbust', grupa:'o', min:50, max:150, typ:[64, 96],
      jak:'Taśma tuż pod biustem, w miejscu fiszbin, ciasno, ale bez wcinania.'},
    {klucz:'waist', nazwa:'Obwód talii', en:'waist', grupa:'o', min:40, max:160, typ:[58, 96],
      jak:'W najwęższym miejscu tułowia. Zawiąż tasiemkę w talii i mierz po niej.'},
    {klucz:'hips', nazwa:'Obwód bioder górnych', en:'hips (high hip)', grupa:'o', min:50, max:175, typ:[76, 108],
      jak:'Na wysokości kości biodrowych, ok. 8–13 cm pod talią, tam gdzie siedzą spodnie.'},
    {klucz:'seat', nazwa:'Obwód bioder', en:'seat (full hip)', grupa:'o', min:60, max:190, typ:[86, 120],
      jak:'W najszerszym miejscu pośladków, taśma poziomo. Sprawdź w lustrze z boku.'},
    {klucz:'neck', nazwa:'Obwód szyi', en:'neck', grupa:'o', min:24, max:60, typ:[31, 40],
      jak:'U nasady szyi, przez wcięcie między obojczykami i siódmy krąg z tyłu.'},
    // szerokości
    {klucz:'shoulderToShoulder', nazwa:'Szerokość ramion', en:'shoulder to shoulder', grupa:'s', min:26, max:60, typ:[34, 44],
      jak:'Z tyłu, od jednego punktu barkowego do drugiego, taśma prosto przez plecy.'},
    {klucz:'bustSpan', nazwa:'Rozstaw biustu', en:'bust span', grupa:'s', min:10, max:32, typ:[15, 22],
      jak:'Prosto między dwoma najwyższymi punktami biustu.'},
    {klucz:'bustFront', nazwa:'Przód w biuście', en:'bust front', grupa:'s', min:25, max:95, typ:[40, 60],
      jak:'Tylko przód: od szwu bocznego do szwu bocznego przez punkty biustu.'},
    {klucz:'highBustFront', nazwa:'Przód nad biustem', en:'high bust front', grupa:'s', min:25, max:85, typ:[36, 50],
      jak:'Tylko przód: taśma wysoko pod pachami, nad biustem, od boku do boku.'},
    {klucz:'seatBack', nazwa:'Tył w biodrach', en:'seat back', grupa:'s', min:25, max:100, typ:[42, 62],
      jak:'Tylko tył: w najszerszym miejscu pośladków, od boku do boku.'},
    {klucz:'waistBack', nazwa:'Tył w talii', en:'waist back', grupa:'s', min:18, max:80, typ:[28, 48],
      jak:'Tylko tył: w talii od boku do boku, przez kręgosłup.'},
    // długości tułowia
    {klucz:'hpsToBust', nazwa:'Wysokość biustu', en:'HPS to bust', grupa:'d', min:15, max:45, typ:[23, 32],
      jak:'Od nasady szyi na ramieniu (HPS) do najwyższego punktu biustu.'},
    {klucz:'hpsToWaistFront', nazwa:'Długość przodu do talii', en:'HPS to waist front', grupa:'d', min:28, max:65, typ:[38, 50],
      jak:'Od HPS przez punkt biustu prosto w dół do tasiemki w talii.'},
    {klucz:'hpsToWaistBack', nazwa:'Długość tyłu do talii', en:'HPS to waist back', grupa:'d', min:30, max:60, typ:[37, 46],
      jak:'Od HPS po plecach w dół do tasiemki w talii, równolegle do kręgosłupa.'},
    {klucz:'shoulderSlope', nazwa:'Spadek ramion', en:'shoulder slope', grupa:'d', min:3, max:35, typ:[9, 20], jedn:'°',
      jak:'Kąt między linią poziomą a linią od HPS do punktu barkowego (kątomierz albo aplikacja).'},
    {klucz:'waistToArmpit', nazwa:'Talia – pacha', en:'waist to armpit', grupa:'d', min:8, max:32, typ:[14, 22],
      jak:'Na boku, pionowo od tasiemki w talii do pachy. Wsuń linijkę pod pachę i mierz do jej górnej krawędzi.'},
    {klucz:'waistToHips', nazwa:'Talia – biodra górne', en:'waist to hips', grupa:'d', min:4, max:22, typ:[7, 13],
      jak:'Na boku, pionowo od tasiemki w talii do linii bioder górnych.'},
    {klucz:'waistToSeat', nazwa:'Głębokość bioder', en:'waist to seat', grupa:'d', min:10, max:35, typ:[17, 25],
      jak:'Na boku, pionowo od talii do linii najszerszego miejsca bioder.'},
    {klucz:'waistToUpperLeg', nazwa:'Talia – udo', en:'waist to upper leg', grupa:'d', min:15, max:45, typ:[23, 34],
      jak:'Na boku, pionowo od talii do miejsca, w którym mierzysz obwód uda.'},
    {klucz:'crotchDepth', nazwa:'Wysokość siedzenia', en:'crotch depth', grupa:'d', min:15, max:40, typ:[23, 31],
      jak:'Usiądź prosto na twardym krześle i zmierz na boku od talii do siedziska.'},
    {klucz:'crossSeam', nazwa:'Obwód kroku', en:'cross seam', grupa:'d', min:45, max:120, typ:[62, 88],
      jak:'Od tasiemki w talii na środku przodu, między nogami, do tasiemki na środku tyłu.'},
    {klucz:'crossSeamFront', nazwa:'Krok z przodu', en:'cross seam front', grupa:'d', min:20, max:65, typ:[30, 44],
      jak:'Przednia część obwodu kroku: od talii do miejsca, w którym schodzą się szwy dopasowanych spodni.'},
    {klucz:'waistToKnee', nazwa:'Talia – kolano', en:'waist to knee', grupa:'d', min:40, max:75, typ:[52, 64],
      jak:'Na boku od talii do środka rzepki kolanowej.'},
    {klucz:'waistToFloor', nazwa:'Talia – podłoga', en:'waist to floor', grupa:'d', min:75, max:130, typ:[95, 115],
      jak:'Na boku od talii do podłogi, boso, stopy razem.'},
    {klucz:'inseam', nazwa:'Długość wewnętrzna nogi', en:'inseam', grupa:'d', min:50, max:105, typ:[70, 88],
      jak:'Po wewnętrznej stronie nogi od kroku do podłogi, boso.'},
    // ręka
    {klucz:'biceps', nazwa:'Obwód ramienia', en:'biceps', grupa:'r', min:16, max:55, typ:[24, 34],
      jak:'W najszerszym miejscu ramienia, ręka luźno opuszczona.'},
    {klucz:'wrist', nazwa:'Obwód nadgarstka', en:'wrist', grupa:'r', min:11, max:26, typ:[14, 18],
      jak:'Na kostce nadgarstka, taśma przylega, nie ściska.'},
    {klucz:'shoulderToElbow', nazwa:'Bark – łokieć', en:'shoulder to elbow', grupa:'r', min:22, max:45, typ:[30, 37],
      jak:'Ręka lekko zgięta: od punktu barkowego do czubka łokcia.'},
    {klucz:'shoulderToWrist', nazwa:'Długość ręki', en:'shoulder to wrist', grupa:'r', min:42, max:80, typ:[54, 64],
      jak:'Ręka lekko zgięta: od punktu barkowego przez łokieć do kostki nadgarstka.'},
    // noga
    {klucz:'upperLeg', nazwa:'Obwód uda', en:'upper leg', grupa:'n', min:30, max:90, typ:[48, 64],
      jak:'Tuż pod krokiem, w najszerszym miejscu uda, taśma poziomo.'},
    {klucz:'knee', nazwa:'Obwód kolana', en:'knee', grupa:'n', min:25, max:60, typ:[32, 42],
      jak:'Przez środek rzepki, noga wyprostowana.'},
    {klucz:'ankle', nazwa:'Obwód kostki', en:'ankle', grupa:'n', min:16, max:35, typ:[20, 26],
      jak:'Nad kostką, w najwęższym miejscu nogi.'},
    // ogólne
    {klucz:'height', nazwa:'Wzrost', en:'height', grupa:'x', min:130, max:215, typ:[155, 185],
      jak:'Boso, plecami do ściany. Książka płasko na głowie, zaznacz ołówkiem.'},
    {klucz:'head', nazwa:'Obwód głowy', en:'head', grupa:'x', min:45, max:66, typ:[53, 59],
      jak:'Nad brwiami i uszami, przez najszerszy punkt z tyłu głowy.'}
  ];
  var BY = {};
  FIELDS.forEach(function (f) { if (!f.jedn) f.jedn = 'cm'; BY[f.klucz] = f; });

  // relacje do sprawdzenia: [mniejszy, większy, komunikat]
  var RELACJE = [
    ['underbust', 'chest', 'Obwód pod biustem zwykle jest mniejszy niż obwód biustu.'],
    ['highBust', 'chest', 'Obwód nad biustem zwykle jest mniejszy lub równy obwodowi biustu.', 3],
    ['waist', 'seat', 'Talia zwykle jest mniejsza niż biodra. Sprawdź oba pomiary.'],
    ['hips', 'seat', 'Biodra górne zwykle są mniejsze niż obwód bioder w najszerszym miejscu.', 2],
    ['waistToHips', 'waistToSeat', 'Biodra górne leżą wyżej niż najszersze miejsce bioder.'],
    ['waistToSeat', 'waistToKnee', 'Linia bioder musi być wyżej niż kolano.'],
    ['waistToSeat', 'waistToUpperLeg', 'Linia bioder leży wyżej niż udo.'],
    ['waistToUpperLeg', 'waistToKnee', 'Udo mierzysz wyżej niż kolano.'],
    ['crossSeamFront', 'crossSeam', 'Krok z przodu to tylko część obwodu kroku.'],
    ['waistToKnee', 'waistToFloor', 'Kolano musi być wyżej niż podłoga.'],
    ['inseam', 'waistToFloor', 'Długość wewnętrzna nogi jest krótsza niż talia – podłoga.'],
    ['waistToFloor', 'height', 'Talia – podłoga nie może być większa niż wzrost.'],
    ['hpsToBust', 'hpsToWaistFront', 'Punkt biustu leży wyżej niż talia.'],
    ['shoulderToElbow', 'shoulderToWrist', 'Do łokcia jest bliżej niż do nadgarstka.'],
    ['wrist', 'biceps', 'Nadgarstek jest cieńszy niż ramię.'],
    ['knee', 'upperLeg', 'Kolano jest cieńsze niż udo.'],
    ['ankle', 'knee', 'Kostka jest cieńsza niż kolano.'],
    ['neck', 'head', 'Szyja jest cieńsza niż głowa.'],
    ['waistBack', 'waist', 'Tył w talii to tylko część obwodu talii.'],
    ['bustFront', 'chest', 'Przód w biuście to tylko część obwodu biustu.'],
    ['highBustFront', 'highBust', 'Przód nad biustem to tylko część obwodu nad biustem.'],
    ['seatBack', 'seat', 'Tył w biodrach to tylko część obwodu bioder.'],
    ['waistToArmpit', 'hpsToWaistBack', 'Od talii do pachy jest bliżej niż od talii do nasady szyi.']
  ];

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.').replace(/\s/g, ''));
    return isFinite(n) ? n : null;
  }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function dzis() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function noweId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function czytaj() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object' || !Array.isArray(s.profile)) s = {v: 1, aktywny: null, profile: []};
    s.profile = s.profile.filter(function (p) { return p && p.id; }).map(normalizuj);
    if (!s.profile.some(function (p) { return p.id === s.aktywny; })) s.aktywny = s.profile.length ? s.profile[0].id : null;
    return s;
  }
  var sluchacze = [];
  function zapisz(s) {
    // window.Stan (stan.js) pokazuje stały komunikat, gdy zapis się nie udał (brak miejsca, tryb prywatny)
    if (window.Stan) window.Stan.zapisz(KEY, s); else { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    sluchacze.forEach(function (fn) { try { fn(); } catch (e) {} });
  }
  function normalizuj(p) {
    var w = {};
    var src = (p && p.wartosci) || {};
    Object.keys(src).forEach(function (k) { var n = num(src[k]); if (BY[k] && n !== null) w[k] = n; });
    return {id: /^[\w-]{1,40}$/.test(String(p.id || '')) ? String(p.id) : noweId(), nazwa: String(p.nazwa || 'Bez nazwy').slice(0, 80), uwagi: String(p.uwagi || '').slice(0, 2000),
      data: /^\d{4}-\d{2}-\d{2}$/.test(p.data || '') ? p.data : dzis(), zmieniono: +p.zmieniono || Date.now(), wartosci: w};
  }

  var API = {
    KEY: KEY,
    FIELDS: FIELDS,
    field: function (k) { return BY[k] || null; },
    getProfiles: function () {
      return clone(czytaj().profile).sort(function (a, b) { return b.zmieniono - a.zmieniono; });
    },
    getActiveProfile: function () {
      var s = czytaj();
      var p = s.profile.filter(function (x) { return x.id === s.aktywny; })[0];
      return p ? clone(p) : null;
    },
    setActive: function (id) {
      var s = czytaj();
      if (!s.profile.some(function (p) { return p.id === id; })) return false;
      s.aktywny = id; zapisz(s); return true;
    },
    saveProfile: function (p) {
      var s = czytaj(), n = normalizuj(Object.assign({}, p, {zmieniono: Date.now()}));
      var i = s.profile.findIndex(function (x) { return x.id === n.id; });
      if (i >= 0) s.profile[i] = n; else s.profile.push(n);
      if (!s.aktywny) s.aktywny = n.id;
      zapisz(s); return clone(n);
    },
    createProfile: function (nazwa) {
      var s = czytaj(), n = normalizuj({id: noweId(), nazwa: nazwa || 'Nowy profil', wartosci: {}});
      s.profile.push(n); s.aktywny = n.id; zapisz(s); return clone(n);
    },
    deleteProfile: function (id) {
      var s = czytaj();
      s.profile = s.profile.filter(function (p) { return p.id !== id; });
      if (s.aktywny === id) s.aktywny = s.profile.length ? s.profile[0].id : null;
      zapisz(s);
    },
    get: function (profil, klucz) {
      if (typeof profil === 'string') { klucz = profil; profil = API.getActiveProfile(); }
      var v = profil && profil.wartosci ? num(profil.wartosci[klucz]) : null;
      return v;
    },
    toFreeSewing: function (profil) {
      if (profil === undefined) profil = API.getActiveProfile();
      if (!profil || !profil.wartosci) return null;
      var out = {};
      Object.keys(profil.wartosci).forEach(function (k) {
        var n = num(profil.wartosci[k]);
        if (!BY[k] || n === null) return;
        out[k] = BY[k].jedn === '°' ? n : Math.round(n * 100) / 10; // cm -> mm (0,1 mm dokładności)
      });
      return out;
    },
    fromFreeSewing: function (obj) {
      var w = {};
      Object.keys(obj || {}).forEach(function (k) {
        var n = num(obj[k]);
        if (!BY[k] || n === null) return;
        w[k] = BY[k].jedn === '°' ? n : Math.round(n) / 10; // mm -> cm
      });
      return w;
    },
    validate: function (wartosci) {
      var wyn = {}, w = wartosci || {};
      FIELDS.forEach(function (f) {
        var v = num(w[f.klucz]);
        if (v === null) return;
        var j = f.jedn;
        if (v <= 0) wyn[f.klucz] = {poziom: 'blad', tekst: 'Wartość musi być większa od zera.'};
        else if (j === 'cm' && v >= f.min * 8 && v / 10 <= f.max) wyn[f.klucz] = {poziom: 'blad', tekst: 'Wygląda na milimetry. Wpisz w centymetrach: ' + String(Math.round(v) / 10).replace('.', ',') + ' cm?'};
        else if (v < f.min || v > f.max) wyn[f.klucz] = {poziom: 'blad', tekst: 'Mało prawdopodobne. Ten wymiar ma zwykle ' + f.typ[0] + '–' + f.typ[1] + (j === '°' ? '' : ' ') + j + '.'};
        else if (v < f.typ[0] * 0.85 || v > f.typ[1] * 1.15) wyn[f.klucz] = {poziom: 'uwaga', tekst: 'Nietypowa wartość (zwykle ' + f.typ[0] + '–' + f.typ[1] + (j === '°' ? '' : ' ') + j + '). Zmierz jeszcze raz.'};
      });
      RELACJE.forEach(function (r) {
        var a = num(w[r[0]]), b = num(w[r[1]]), luz = r[3] || 0;
        if (a === null || b === null || wyn[r[0]] && wyn[r[0]].poziom === 'blad' || wyn[r[1]] && wyn[r[1]].poziom === 'blad') return;
        if (a > b + luz) wyn[r[0]] = {poziom: 'uwaga', tekst: r[2]};
      });
      var bs = num(w.bustSpan), ch = num(w.chest);
      if (bs !== null && ch !== null && bs > ch / 2.5 && !wyn.bustSpan) wyn.bustSpan = {poziom: 'uwaga', tekst: 'Rozstaw biustu wydaje się za duży w stosunku do obwodu.'};
      return wyn;
    },
    subscribe: function (fn) {
      sluchacze.push(fn);
      var h = function (e) { if (e.key === KEY || e.key === null) fn(); };
      global.addEventListener('storage', h);
      return function () { sluchacze = sluchacze.filter(function (x) { return x !== fn; }); global.removeEventListener('storage', h); };
    },
    parse: num
  };
  global.PomiaryStore = API;
})(window);
