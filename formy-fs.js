// formy-fs.js — formy FreeSewing (MIT) w Pracowni.
// Moduł ES bez zależności zewnętrznych: ładuje lokalne pliki z vendor/freesewing/,
// rysuje formę po polsku (SVG 1:1 w mm) i składa PDF 1:1 na kartkach A4 (własny zapis PDF,
// ten sam co w formy.html: Helvetica + polskie znaki przez /Differences).
//
// Jednostki: interfejs w cm, FreeSewing w mm. Wyjątek: spadek ramion (shoulderSlope) w stopniach.
//
// Użycie:
//   import * as FS from './formy-fs.js'
//   const w = await FS.draft('penelope', FS.PRZYKLAD_EU38, {lengthBonus: 0}, 1)
//   el.innerHTML = w.svg;  FS.pobierz(FS.pdfA4(w).blob, 'penelope.pdf')

const VENDOR = new URL('./vendor/freesewing/', import.meta.url).href;
export const WERSJA_FREESEWING = '4.10.2';

/* ------------------------------------------------------------------ */
/* Wzory                                                               */
/* ------------------------------------------------------------------ */

export const WZORY = [
  {
    id: 'penelope', klasa: 'Penelope', plik: 'penelope.mjs',
    nazwa: 'Spódnica ołówkowa', nazwaFs: 'Penelope',
    opis: 'Dopasowana spódnica do kolan z zaszewkami, paskiem i rozporkiem z tyłu. Dobra pierwsza forma: mało pomiarów, prosta konstrukcja.',
    autorzy: 'Wouter Van Wageningen', trudnosc: 3, kategoria: 'dół',
    pomiary: ['waist', 'seat', 'waistToHips', 'waistToSeat', 'waistToKnee'],
    pomiaryOpcjonalne: ['waistBack', 'seatBack'],
    opcje: ['lengthBonus', 'hemBonus', 'nrOfDarts', 'waistEase', 'seatEase', 'backVent', 'backVentLength', 'zipperLocation', 'waistband', 'waistbandWidth', 'curvedDarts', 'hem'],
  },
  {
    id: 'sandy', klasa: 'Sandy', plik: 'sandy.mjs',
    nazwa: 'Spódnica z koła', nazwaFs: 'Sandy',
    opis: 'Rozkloszowana spódnica: od ćwierci koła do pełnego koła, z paskiem prostym albo wyprofilowanym. Pełne koło to duży arkusz, zajmie sporo kartek A4.',
    autorzy: 'Erica Alcusa Sáez, Joost De Cock', trudnosc: 3, kategoria: 'dół',
    pomiary: ['waist', 'waistToFloor', 'waistToHips', 'hips'],
    pomiaryOpcjonalne: [],
    opcje: ['circleRatio', 'lengthBonus', 'panels', 'waistbandShape', 'waistbandWidth', 'waistbandPosition', 'gathering', 'seamlessFullCircle', 'hemWidth', 'waistbandOverlap'],
  },
  {
    id: 'bella', klasa: 'Bella', plik: 'bella.mjs',
    nazwa: 'Forma podstawowa stanika', nazwaFs: 'Bella',
    opis: 'Forma podstawowa góry damskiej: przód z zaszewką boczną i zaszewką w talii, tył z zaszewką, rękaw. Podstawa do modelowania bluzek i sukienek.',
    autorzy: 'Bella Incognito, Joost De Cock', trudnosc: 3, kategoria: 'góra',
    pomiary: ['chest', 'highBust', 'underbust', 'waist', 'waistBack', 'bustSpan', 'neck', 'hpsToBust', 'hpsToWaistFront', 'hpsToWaistBack', 'shoulderToShoulder', 'shoulderSlope', 'waistToArmpit', 'biceps', 'shoulderToWrist', 'wrist'],
    pomiaryOpcjonalne: [],
    opcje: ['chestEase', 'waistEase', 'bustSpanEase', 'shoulderToShoulderEase', 'armholeDepth', 'bustDartLength', 'bustDartAngle', 'waistDartLength', 'backDartHeight', 'bicepsEase', 'cuffEase', 'sleeveLengthBonus'],
  },
  {
    id: 'waralee', klasa: 'Waralee', plik: 'waralee.mjs',
    nazwa: 'Spodnie kopertowe', nazwaFs: 'Waralee',
    opis: 'Luźne spodnie wiązane w pasie (typu tajskiego), bez zamka. Łatwe szycie, cztery pomiary.',
    autorzy: 'Wouter Van Wageningen', trudnosc: 2, kategoria: 'dół',
    pomiary: ['seat', 'inseam', 'crotchDepth', 'waistToHips'],
    pomiaryOpcjonalne: ['waist', 'waistBack'],
    opcje: ['legSize', 'waistRaise', 'backRaise', 'waistOverlap', 'knotPlacement', 'frontPocket', 'frontPocketStyle', 'backPocket', 'separateWaistband', 'fitWaist', 'waistbandWidth', 'hemWidth'],
  },
  {
    id: 'breanna', klasa: 'Breanna', plik: 'breanna.mjs',
    nazwa: 'Stanik z przenoszeniem zaszewki', nazwaFs: 'Breanna',
    opis: 'Druga forma podstawowa góry: zaszewkę piersiową można ustawić „na godzinie” (np. 12:00 = z ramienia). Do ćwiczeń z modelowania zaszewek.',
    autorzy: 'Joost De Cock', trudnosc: 4, kategoria: 'góra', dodatkowy: true,
    pomiary: ['highBust', 'highBustFront', 'bustFront', 'bustSpan', 'waist', 'waistToHips', 'neck', 'hpsToBust', 'hpsToWaistFront', 'hpsToWaistBack', 'shoulderToShoulder', 'shoulderSlope', 'biceps', 'shoulderToWrist', 'wrist'],
    pomiaryOpcjonalne: [],
    opcje: ['primaryBustDart', 'secondaryBustDart', 'waistDart', 'shoulderDart', 'chestEase', 'waistEase', 'verticalEase', 'bicepsEase', 'cuffEase', 'sleeveLengthBonus'],
  },
  {
    id: 'sarah', klasa: 'Sarah', plik: 'sarah.mjs',
    nazwa: 'Forma podstawowa spódnicy', nazwaFs: 'Sarah',
    opis: 'Prosta spódnica z zaszewkami, bez paska. Podstawa do własnych modeli: klinów, fałd i rozszerzeń.',
    autorzy: 'Timur Duehr', trudnosc: 2, kategoria: 'dół',
    pomiary: ['waist', 'seat', 'hips', 'waistToHips', 'waistToSeat', 'waistToFloor'],
    pomiaryOpcjonalne: [],
    domyslne: {length: 55}, // FreeSewing domyślnie rysuje do podłogi
    opcje: ['length', 'seatEase', 'waistEaseFront', 'waistEaseBack', 'centerBackSeam', 'centerFrontSeam', 'waistRise', 'frontDartLength', 'backInsideDartLength', 'backOutsideDartLength'],
  },
  {
    id: 'titan', klasa: 'Titan', plik: 'titan.mjs',
    nazwa: 'Forma podstawowa spodni', nazwaFs: 'Titan',
    opis: 'Przód i tył spodni bez zaszewek, kieszeni i paska. Podstawa do własnych modeli spodni i szortów.',
    autorzy: 'Debra Bean, Joost De Cock', trudnosc: 3, kategoria: 'dół',
    pomiary: ['waist', 'waistBack', 'seat', 'seatBack', 'crossSeam', 'crossSeamFront', 'waistToHips', 'waistToSeat', 'waistToUpperLeg', 'waistToKnee', 'waistToFloor', 'knee'],
    pomiaryOpcjonalne: [],
    opcje: ['lengthBonus', 'waistHeight', 'seatEase', 'waistEase', 'fitKnee', 'kneeEase', 'crotchDrop', 'legBalance'],
  },
  {
    id: 'teagan', klasa: 'Teagan', plik: 'teagan.mjs',
    nazwa: 'T-shirt', nazwaFs: 'Teagan',
    opis: 'Dopasowany T-shirt z dzianiny: przód, tył i krótki rękaw. Trzy elementy, dobry na pierwszą bluzkę.',
    autorzy: 'Joost De Cock', trudnosc: 2, kategoria: 'góra',
    pomiary: ['chest', 'waist', 'hips', 'neck', 'shoulderToShoulder', 'shoulderSlope', 'hpsToBust', 'hpsToWaistBack', 'waistToArmpit', 'waistToHips', 'biceps'],
    pomiaryOpcjonalne: ['highBust'],
    zbedne: ['shoulderToWrist', 'wrist'], // nie wpływają na formę
    opcje: ['lengthBonus', 'sleeveLength', 'chestEase', 'hipsEase', 'fitWaist', 'waistEase', 'necklineDepth', 'necklineWidth', 'sleeveEase'],
  },
  {
    id: 'simone', klasa: 'Simone', plik: 'simone.mjs',
    nazwa: 'Koszula na guziki', nazwaFs: 'Simone',
    opis: 'Koszula z zaszewką piersiową, karczkiem, kołnierzem na stójce i mankietami. Dużo elementów, dla osób z wprawą.',
    autorzy: 'Joost De Cock', trudnosc: 4, kategoria: 'góra',
    pomiary: ['chest', 'highBust', 'waist', 'hips', 'neck', 'bustSpan', 'shoulderToShoulder', 'shoulderSlope', 'hpsToBust', 'hpsToWaistBack', 'waistToArmpit', 'waistToHips', 'biceps', 'shoulderToWrist', 'wrist'],
    pomiaryOpcjonalne: [],
    opcje: ['lengthBonus', 'sleeveStyle', 'chestEase', 'waistEase', 'hipsEase', 'buttons', 'hemStyle', 'cuffStyle', 'frontDarts', 'boxPleat', 'splitYoke'],
  },
  {
    id: 'sasha', klasa: 'Sasha', plik: 'sasha.mjs',
    nazwa: 'Sukienka rozkloszowana', nazwaFs: 'Sasha',
    opis: 'Sukienka z cięciami francuskimi, rozkloszowanym dołem, rękawem i kieszeniami w szwach.',
    autorzy: 'Anna Puk', trudnosc: 3, kategoria: 'sukienka',
    pomiary: ['chest', 'highBust', 'underbust', 'waist', 'waistBack', 'hips', 'bustSpan', 'neck', 'hpsToBust', 'hpsToWaistFront', 'hpsToWaistBack', 'shoulderToShoulder', 'shoulderSlope', 'waistToArmpit', 'waistToHips', 'waistToKnee', 'biceps', 'shoulderToWrist', 'wrist'],
    pomiaryOpcjonalne: [],
    zbedne: ['seat', 'waistToSeat', 'crossSeam', 'crossSeamFront'], // nie wpływają na formę
    opcje: ['lengthBonus', 'skirtWidthBonus', 'chestEase', 'waistEase', 'necklineDepth', 'necklineWidth', 'necklineBend', 'withPocket', 'sleeveLengthBonus'],
  },
];
export const wzor = id => WZORY.find(w => w.id === id);

/* ------------------------------------------------------------------ */
/* Pomiary: polskie nazwy, jak mierzyć, zakresy (cm)                   */
/* ------------------------------------------------------------------ */

export const POMIARY = {
  waist:            {nazwa: 'Obwód talii', jak: 'Taśma poziomo w najwęższym miejscu tułowia (zwykle 2–4 cm nad pępkiem). Nie wciągaj brzucha.', min: 45, max: 160},
  waistBack:        {nazwa: 'Tył w talii', jak: 'Po plecach w linii talii: od boku do boku. Zwykle trochę ponad połowę obwodu talii.', min: 20, max: 85},
  seat:             {nazwa: 'Obwód bioder', jak: 'Poziomo przez najbardziej wystające miejsce pośladków. To „obwód bioder” z polskich tabel rozmiarów.', min: 60, max: 180},
  seatBack:         {nazwa: 'Tył w biodrach', jak: 'Po pośladkach w linii bioder: od boku do boku. Zwykle trochę ponad połowę obwodu bioder.', min: 30, max: 95},
  hips:             {nazwa: 'Obwód bioder górnych', jak: 'Poziomo na wysokości kości biodrowych, ok. 8–13 cm pod talią (tam leży pasek dżinsów). To nie jest obwód pośladków.', min: 55, max: 170},
  waistToHips:      {nazwa: 'Talia – biodra górne', jak: 'Z boku, pionowo od linii talii do linii górnych bioder (kości biodrowych).', min: 5, max: 25},
  waistToSeat:      {nazwa: 'Głębokość bioder', jak: 'Z boku, pionowo od talii do najszerszego miejsca pośladków (zwykle 18–24 cm).', min: 12, max: 40},
  waistToKnee:      {nazwa: 'Talia – kolano', jak: 'Z boku, pionowo od talii do środka kolana.', min: 40, max: 80},
  waistToFloor:     {nazwa: 'Talia – podłoga', jak: 'Z boku, od talii do podłogi, boso.', min: 75, max: 130},
  inseam:           {nazwa: 'Długość wewnętrzna nogi', jak: 'Po wewnętrznej stronie nogi, od kroku do podłogi, boso.', min: 55, max: 100},
  waistToUpperLeg:  {nazwa: 'Talia – udo', jak: 'Z boku, pionowo od talii do miejsca, w którym mierzysz obwód uda (tuż pod krokiem).', min: 15, max: 45},
  crossSeam:        {nazwa: 'Obwód kroku', jak: 'Od talii na środku przodu, między nogami, do talii na środku tyłu.', min: 45, max: 120},
  crossSeamFront:   {nazwa: 'Krok z przodu', jak: 'Przednia część obwodu kroku: od talii do miejsca, w którym schodzą się szwy spodni.', min: 20, max: 65},
  knee:             {nazwa: 'Obwód kolana', jak: 'Przez środek rzepki, noga wyprostowana.', min: 25, max: 60},
  crotchDepth:      {nazwa: 'Wysokość siedzenia', jak: 'Usiądź prosto na twardym krześle. Zmierz z boku od talii do siedziska.', min: 18, max: 40},
  chest:            {nazwa: 'Obwód biustu', jak: 'Poziomo przez najbardziej wystające punkty biustu, w biustonoszu noszonym pod ubraniem.', min: 65, max: 160},
  highBust:         {nazwa: 'Obwód nad biustem', jak: 'Wysoko pod pachami, ponad biustem; z tyłu taśma przez łopatki, poziomo.', min: 60, max: 150},
  highBustFront:    {nazwa: 'Przód nad biustem', jak: 'Część obwodu nad biustem tylko z przodu: od boku do boku (od pachy do pachy).', min: 28, max: 80},
  bustFront:        {nazwa: 'Przód w biuście', jak: 'Część obwodu biustu tylko z przodu: od boku do boku przez szczyty biustu.', min: 30, max: 90},
  underbust:        {nazwa: 'Obwód pod biustem', jak: 'Poziomo tuż pod biustem, w linii fiszbinów.', min: 55, max: 140},
  bustSpan:         {nazwa: 'Rozstaw biustu', jak: 'Odległość w poziomie między szczytami biustu.', min: 10, max: 28},
  neck:             {nazwa: 'Obwód szyi', jak: 'Wokół podstawy szyi, przez wcięcie między obojczykami.', min: 25, max: 50},
  hpsToBust:        {nazwa: 'Wysokość biustu', jak: 'Od najwyższego punktu ramienia przy szyi (HPS) w dół do szczytu biustu.', min: 18, max: 40},
  hpsToWaistFront:  {nazwa: 'Długość przodu do talii', jak: 'Od HPS przez szczyt biustu w dół do linii talii.', min: 30, max: 60},
  hpsToWaistBack:   {nazwa: 'Długość tyłu do talii', jak: 'Od HPS po plecach pionowo w dół do linii talii.', min: 30, max: 60},
  shoulderToShoulder:{nazwa: 'Szerokość ramion', jak: 'Po plecach, od końca jednego ramienia (kość barkowa) do końca drugiego.', min: 30, max: 55},
  shoulderSlope:    {nazwa: 'Spadek ramion', jak: 'Kąt ramienia względem poziomu, w stopniach. Typowo 10–15°. Jeśli nie wiesz, zostaw 13°.', min: 5, max: 25, jedn: '°'},
  waistToArmpit:    {nazwa: 'Talia – pacha', jak: 'Z boku, pionowo od talii w górę do pachy (wsuń linijkę pod pachę).', min: 10, max: 30},
  biceps:           {nazwa: 'Obwód ramienia', jak: 'Wokół najszerszego miejsca ramienia, ręka luźno opuszczona.', min: 18, max: 50},
  shoulderToWrist:  {nazwa: 'Długość ręki', jak: 'Od końca ramienia po zewnętrznej stronie lekko zgiętej ręki do kostki nadgarstka.', min: 45, max: 75},
  wrist:            {nazwa: 'Obwód nadgarstka', jak: 'Wokół nadgarstka, przez wystającą kostkę.', min: 12, max: 25},
};
export const STOPNIE = ['shoulderSlope']; // pomiary w stopniach, nie w cm

/** Nazwa i podpowiedź pomiaru. Gdy na stronie jest pomiary-store.js, bierze jego opisy (jedno słownictwo w całej Pracowni). */
export function opisPomiaru(k){
  const P = POMIARY[k] || {nazwa: k, jak: '', min: 0, max: 999};
  const S = globalThis.PomiaryStore && (globalThis.PomiaryStore.FIELDS || []).find(f => f.klucz === k);
  return S ? {...P, nazwa: S.nazwa, jak: S.jak || P.jak, en: S.en} : {...P};
}
/** Wymiary (cm) z aktywnego profilu pomiary-store.js albo null. Te same klucze i jednostki co draft(). */
export function wymiaryZProfilu(){
  const S = globalThis.PomiaryStore, p = S && S.getActiveProfile && S.getActiveProfile();
  return p ? {...p.wartosci} : null;
}
/** Których wymaganych pomiarów wzoru brakuje w podanym zestawie (cm) */
export function brakujacePomiary(id, wymiaryCm){
  return wzor(id).pomiary.filter(k => !(num(wymiaryCm && wymiaryCm[k]) > 0));
}

/* Rozmiary przykładowe (cm). Opracowane z tabel FreeSewing (@freesewing/models 4.10.2,
   zestawy cisFemaleAdult), zaokrąglone i dopasowane do polskich tabel EU.
   To PRZYKŁAD, nie twoje wymiary. */
const R = (etykieta, m) => Object.freeze({...m, _etykieta: etykieta});
export const PRZYKLAD_EU38 = R('Przykład, rozmiar EU 38', {
  chest: 88, highBust: 82, highBustFront: 43, bustFront: 47, underbust: 74, waist: 72, waistBack: 36.5,
  seat: 97, seatBack: 50, hips: 85, bustSpan: 15.5, neck: 32.5, hpsToBust: 26.5, hpsToWaistFront: 38.5,
  hpsToWaistBack: 38, shoulderToShoulder: 40, shoulderSlope: 13, waistToArmpit: 16.5, biceps: 25.5,
  shoulderToWrist: 58, wrist: 16, waistToHips: 12, waistToSeat: 21, waistToKnee: 58, waistToFloor: 103,
  inseam: 76, crotchDepth: 26, waistToUpperLeg: 27.3, crossSeam: 71, crossSeamFront: 35.5, knee: 36.3,
});
export const PRZYKLADY = {
  eu34: R('Przykład, rozmiar EU 34', {chest: 81.6, highBust: 76.3, highBustFront: 41.4, bustFront: 45.2, underbust: 68.8, waist: 66, waistBack: 33.5, seat: 91, seatBack: 47, hips: 79.4, bustSpan: 15.1, neck: 30, hpsToBust: 25.4, hpsToWaistFront: 36.9, hpsToWaistBack: 36.5, shoulderToShoulder: 38.3, shoulderSlope: 13, waistToArmpit: 15.7, biceps: 23.8, shoulderToWrist: 56.9, wrist: 15.5, waistToHips: 11.5, waistToSeat: 20, waistToKnee: 55.4, waistToFloor: 100.1, inseam: 74.3, crotchDepth: 24.9, waistToUpperLeg: 25.4, crossSeam: 66.7, crossSeamFront: 33.4, knee: 33.9}),
  eu38: PRZYKLAD_EU38,
  eu42: R('Przykład, rozmiar EU 42', {chest: 96, highBust: 89.5, highBustFront: 45, bustFront: 49, underbust: 81, waist: 80, waistBack: 40.5, seat: 104, seatBack: 53.5, hips: 92, bustSpan: 16.3, neck: 35, hpsToBust: 28, hpsToWaistFront: 41, hpsToWaistBack: 40.5, shoulderToShoulder: 42.5, shoulderSlope: 13, waistToArmpit: 17.4, biceps: 28, shoulderToWrist: 59.5, wrist: 16.8, waistToHips: 12.8, waistToSeat: 22, waistToKnee: 61, waistToFloor: 106, inseam: 77, crotchDepth: 27.5, waistToUpperLeg: 29.4, crossSeam: 76.2, crossSeamFront: 38.1, knee: 39.3}),
  eu46: R('Przykład, rozmiar EU 46', {chest: 106, highBust: 99, highBustFront: 47.5, bustFront: 52, underbust: 90, waist: 90, waistBack: 45.5, seat: 114, seatBack: 58.5, hips: 103, bustSpan: 17.2, neck: 38, hpsToBust: 30, hpsToWaistFront: 43.8, hpsToWaistBack: 43, shoulderToShoulder: 45.5, shoulderSlope: 14, waistToArmpit: 18.6, biceps: 32, shoulderToWrist: 61.5, wrist: 18, waistToHips: 13.5, waistToSeat: 23, waistToKnee: 64.6, waistToFloor: 109.9, inseam: 78.8, crotchDepth: 29.5, waistToUpperLeg: 32.5, crossSeam: 83.5, crossSeamFront: 41.7, knee: 43.3}),
};

/* Gotowe postacie Przymierzalni 3D (wybór „Postać”, przymierzalnia.html; Formy mówią, na czym uszyje się spódnica).
   Bez nowych danych: rozmiary to PRZYKLADY wyżej; petite i wysoka to rozmiar 38 przy wzroście figur z Pakietu
   (158 i 180 cm, grupa „Typy figury”), z długościami w pionie przeliczonymi proporcjonalnie ze 168 cm (wzrost tabeli
   Burdy w przeliczniki-dane.js), obwody bez zmian. Manekin krawiecki 38: modele/manekin.glb, biust, talia i biodra
   z BURDA[38], linie z parametrów modelu (talia 105 cm nad podłogą, biodra 21 cm i biodra górne 12 cm pod talią),
   obwód bioder górnych zmierzony na modelu.
   figura: {plec, rozmiar} = gotowa figura z figury-3d.js (modele/figura-k.glb, figura-m.glb); rozmiar to wiersz tabeli
   tej figury, `m.height` inny niż w tabeli zmienia tylko wzrost (petite, wysoka).
   Męskie (plec 'm'): tabela Burdy dla mężczyzn (BD_Sizing_Charts.pdf, HERREN, wzrost N: rozmiar, wzrost, klatka,
   siedzenie, szyja); talii, bioder górnych i długości Burda nie podaje, więc są z modelu FreeSewing cisMaleAdult
   (@freesewing/models 4.10.2, licencja MIT) w punkcie o tej samej klatce, a długości w pionie przeskalowane tak, żeby talia
   leżała na 0,613 wzrostu, jak w tabeli damskiej (103 / 168). To ostatnie jest założeniem, nie liczbą z tabeli. */
const PIONOWE = ['waistToFloor', 'waistToKnee', 'waistToHips', 'waistToSeat', 'waistToUpperLeg', 'crotchDepth', 'inseam',
  'hpsToBust', 'hpsToWaistFront', 'hpsToWaistBack', 'waistToArmpit', 'shoulderToWrist'];
const naWzrost = (m, wzrost) => {
  const k = wzrost / 168, o = {...m, height: wzrost};
  for (const p of PIONOWE) if (o[p] != null) o[p] = Math.round(o[p] * k * 10) / 10;
  delete o._etykieta; return Object.freeze(o);
};
const bezEtykiety = (m) => { const o = {...m}; delete o._etykieta; return Object.freeze(o); };
export const MESKIE = Object.freeze({
  48: Object.freeze({height: 174, chest: 96, seat: 98, neck: 39, waist: 78.2, hips: 80.6, hpsToWaistBack: 42.8, hpsToWaistFront: 41.9, shoulderToShoulder: 43.8, waistToArmpit: 19.2, biceps: 33.6, shoulderToWrist: 58.1, wrist: 17.2, waistToHips: 11.9, waistToSeat: 24.6, waistToKnee: 58.2, waistToFloor: 106.7, crotchDepth: 30.9, knee: 39.9}),
  52: Object.freeze({height: 180, chest: 104, seat: 106, neck: 41, waist: 83.8, hips: 87.4, hpsToWaistBack: 45.1, hpsToWaistFront: 44.2, shoulderToShoulder: 46.2, waistToArmpit: 20.1, biceps: 36.4, shoulderToWrist: 59.7, wrist: 17.9, waistToHips: 12.4, waistToSeat: 25.9, waistToKnee: 61.5, waistToFloor: 110.3, crotchDepth: 32.7, knee: 42.1}),
  56: Object.freeze({height: 184, chest: 112, seat: 115, neck: 43, waist: 89.3, hips: 94.1, hpsToWaistBack: 47, hpsToWaistFront: 46, shoulderToShoulder: 48.5, waistToArmpit: 21, biceps: 39.2, shoulderToWrist: 60.6, wrist: 18.6, waistToHips: 13, waistToSeat: 27, waistToKnee: 64, waistToFloor: 112.8, crotchDepth: 34, knee: 44.2}),
});
const meska = (r) => ({id: 'm' + r, nazwa: 'Męski rozmiar ' + r, opis: 'Figura męska z tabeli rozmiaru ' + r, plec: 'm', figura: {plec: 'm', rozmiar: String(r)}, m: MESKIE[r]});
export const POSTACIE_3D = Object.freeze([
  {id: 'manekin', nazwa: 'Manekin krawiecki 38', opis: 'Forma krawiecka na stojaku', manekin: true,
    m: Object.freeze({...bezEtykiety(PRZYKLAD_EU38), chest: 88, waist: 70, seat: 94, hips: 84.4, waistToFloor: 105, waistToSeat: 21, waistToHips: 12})},
  {id: 'eu34', nazwa: 'Rozmiar 34', opis: 'Figura z tabeli rozmiaru EU 34', figura: {plec: 'k', rozmiar: '34'}, m: bezEtykiety(PRZYKLADY.eu34)},
  {id: 'eu38', nazwa: 'Rozmiar 38', opis: 'Figura z tabeli rozmiaru EU 38', figura: {plec: 'k', rozmiar: '38'}, m: bezEtykiety(PRZYKLAD_EU38)},
  {id: 'eu42', nazwa: 'Rozmiar 42', opis: 'Figura z tabeli rozmiaru EU 42', figura: {plec: 'k', rozmiar: '42'}, m: bezEtykiety(PRZYKLADY.eu42)},
  {id: 'eu46', nazwa: 'Rozmiar 46', opis: 'Figura z tabeli rozmiaru EU 46', figura: {plec: 'k', rozmiar: '46'}, m: bezEtykiety(PRZYKLADY.eu46)},
  {id: 'petite', nazwa: 'Petite, 158 cm', opis: 'Rozmiar 38 przy wzroście 158 cm', figura: {plec: 'k', rozmiar: '38'}, m: naWzrost(PRZYKLAD_EU38, 158)},
  {id: 'wysoka', nazwa: 'Wysoka, 180 cm', opis: 'Rozmiar 38 przy wzroście 180 cm', figura: {plec: 'k', rozmiar: '38'}, m: naWzrost(PRZYKLAD_EU38, 180)},
  meska(48), meska(52), meska(56),
]);

/* ------------------------------------------------------------------ */
/* Opcje: polskie nazwy                                                */
/* ------------------------------------------------------------------ */

/** Opisy zależne od wzoru (nadpisują OPCJE) */
export const OPCJE_WZORU = {
  sandy: {lengthBonus: {nazwa: 'Długość', opis: 'Procent odległości od talii do podłogi: 50% to mniej więcej do kolana, 100% do ziemi.'},
          waistbandWidth: {nazwa: 'Szerokość paska', opis: 'Procent odległości od talii do podłogi.'}},
  waralee: {waistbandWidth: {nazwa: 'Szerokość paska', opis: 'Procent długości nogi.'}, hemWidth: {nazwa: 'Szerokość podłożenia', opis: 'Procent długości nogi.'}},
  titan: {lengthBonus: {nazwa: 'Długość', opis: '0% = do podłogi, ujemne krócej.'}},
  teagan: {lengthBonus: {nazwa: 'Długość', opis: '0% = do bioder górnych, więcej = dłużej.'},
           fitWaist: {nazwa: 'Taliowanie', opis: 'Dopasowuje boki w talii.'},
           waistEase: {nazwa: 'Luz w talii', opis: 'Działa przy włączonym taliowaniu.'}},
  simone: {lengthBonus: {nazwa: 'Długość', opis: '0% = do bioder górnych, więcej = dłużej.'}},
  sasha: {lengthBonus: {nazwa: 'Długość spódnicy', opis: '0% = do kolana, ujemne krócej.'}},
};
export const OPCJE = {
  // Penelope
  lengthBonus:      {nazwa: 'Długość', opis: '0% = do kolana, ujemne krócej, dodatnie dłużej.'},
  hemBonus:         {nazwa: 'Zwężenie dołu', opis: 'Ujemne wartości zwężają spódnicę przy dole (ołówek).'},
  nrOfDarts:        {nazwa: 'Liczba zaszewek', opis: 'Na każdej połówce przodu i tyłu.'},
  waistEase:        {nazwa: 'Luz w talii', opis: 'Procent obwodu talii dodany jako luz.'},
  seatEase:         {nazwa: 'Luz w biodrach', opis: 'Procent obwodu bioder dodany jako luz.'},
  backVent:         {nazwa: 'Rozporek z tyłu', opis: 'Zakładany rozporek w szwie środka tyłu.'},
  backVentLength:   {nazwa: 'Długość rozporka', opis: 'Procent długości spódnicy.'},
  zipperLocation:   {nazwa: 'Zamek', opis: 'Gdzie wszyć zamek.', wartosci: {backSeam: 'w szwie tyłu', sideSeam: 'w szwie bocznym'}},
  waistband:        {nazwa: 'Pasek', opis: 'Dodaj osobny pasek.'},
  waistbandWidth:   {nazwa: 'Szerokość paska', opis: 'Procent pomiaru, od którego zależy (FreeSewing).'},
  curvedDarts:      {nazwa: 'Zaszewki wyprofilowane', opis: 'Zaszewki z łukiem zamiast prostych.'},
  hem:              {nazwa: 'Zapas na podłożenie', opis: 'Procent długości.'},
  // Sandy
  circleRatio:      {nazwa: 'Wielkość koła', opis: '100% = pełne koło, 50% = półkole, 25% = ćwierć koła.'},
  panels:           {nazwa: 'Liczba klinów', opis: 'Na ile części podzielić spódnicę (mniejsze elementy na tkaninie).'},
  waistbandShape:   {nazwa: 'Kształt paska', opis: '', wartosci: {straight: 'prosty', curved: 'wyprofilowany'}},
  waistbandPosition:{nazwa: 'Wysokość pasa', opis: '0% = w talii, 100% = na biodrach.'},
  gathering:        {nazwa: 'Marszczenie', opis: 'Dodatkowa szerokość w talii do zmarszczenia.'},
  seamlessFullCircle:{nazwa: 'Pełne koło bez szwu', opis: 'Tylko przy 100%: jeden element na złożeniu.'},
  hemWidth:         {nazwa: 'Szerokość podłożenia', opis: 'Procent długości.'},
  waistbandOverlap: {nazwa: 'Zakładka paska', opis: 'Na guzik lub haftkę.'},
  // Bella / Breanna
  chestEase:        {nazwa: 'Luz w biuście', opis: 'Procent obwodu biustu.'},
  bustSpanEase:     {nazwa: 'Luz rozstawu biustu', opis: 'Przesuwa szczyt zaszewki na bok.'},
  shoulderToShoulderEase: {nazwa: 'Luz w ramionach', opis: 'Procent szerokości ramion.'},
  armholeDepth:     {nazwa: 'Głębokość pachy', opis: 'Większa = niższa pacha.'},
  bustDartLength:   {nazwa: 'Długość zaszewki piersiowej', opis: 'Procent odległości do szczytu biustu.'},
  bustDartAngle:    {nazwa: 'Kąt zaszewki piersiowej', opis: 'W stopniach.'},
  waistDartLength:  {nazwa: 'Długość zaszewki w talii', opis: 'Procent odległości do szczytu biustu.'},
  backDartHeight:   {nazwa: 'Wysokość zaszewki tyłu', opis: ''},
  bicepsEase:       {nazwa: 'Luz w rękawie', opis: 'Procent obwodu ramienia.'},
  cuffEase:         {nazwa: 'Luz w nadgarstku', opis: 'Procent obwodu nadgarstka.'},
  sleeveLengthBonus:{nazwa: 'Długość rękawa', opis: '0% = do nadgarstka, ujemne krócej.'},
  primaryBustDart:  {nazwa: 'Zaszewka główna („godzina”)', opis: '06:00 = do talii, 09:00 = od środka przodu, 12:00 = z ramienia, 13:30 = z pachy, 15:00 = z boku.'},
  secondaryBustDart:{nazwa: 'Zaszewka druga', opis: '', wartosci: {none: 'brak'}},
  waistDart:        {nazwa: 'Zaszewka w talii (tył)', opis: ''},
  shoulderDart:     {nazwa: 'Zaszewka ramienia (tył)', opis: ''},
  verticalEase:     {nazwa: 'Luz w długości', opis: ''},
  // Waralee
  legSize:          {nazwa: 'Długość nogawki', opis: 'Procent długości wewnętrznej nogi.'},
  waistRaise:       {nazwa: 'Podwyższenie pasa', opis: 'Ujemne = niżej.'},
  backRaise:        {nazwa: 'Podwyższenie tyłu', opis: ''},
  waistOverlap:     {nazwa: 'Zakładka w pasie', opis: 'Jak bardzo przód i tył na siebie zachodzą.'},
  knotPlacement:    {nazwa: 'Wiązanie', opis: '', wartosci: {front: 'z przodu', back: 'z tyłu', traditional: 'tradycyjne'}},
  frontPocket:      {nazwa: 'Kieszeń przednia', opis: ''},
  frontPocketStyle: {nazwa: 'Rodzaj kieszeni przedniej', opis: '', wartosci: {welt: 'wpuszczana z listewką', waistband: 'w pasku'}},
  backPocket:       {nazwa: 'Kieszeń tylna', opis: ''},
  separateWaistband:{nazwa: 'Osobny pasek', opis: ''},
  fitWaist:         {nazwa: 'Dopasuj do talii', opis: 'Używa obwodu talii, jeśli go podasz.'},
  // Sarah
  length:           {nazwa: 'Długość', opis: 'Procent odległości od talii do podłogi: 55% to mniej więcej do kolana.'},
  waistEaseFront:   {nazwa: 'Luz w talii z przodu', opis: ''},
  waistEaseBack:    {nazwa: 'Luz w talii z tyłu', opis: ''},
  centerBackSeam:   {nazwa: 'Szew na środku tyłu', opis: 'Na przykład na zamek.'},
  centerFrontSeam:  {nazwa: 'Szew na środku przodu', opis: ''},
  waistRise:        {nazwa: 'Podniesienie talii po bokach', opis: ''},
  frontDartLength:  {nazwa: 'Długość zaszewek przodu', opis: ''},
  backInsideDartLength:  {nazwa: 'Długość zaszewek tyłu przy środku', opis: ''},
  backOutsideDartLength: {nazwa: 'Długość zaszewek tyłu przy boku', opis: ''},
  // Titan
  waistHeight:      {nazwa: 'Wysokość stanu', opis: '100% = w talii, 0% = na biodrach.'},
  fitKnee:          {nazwa: 'Dopasuj do kolana', opis: 'Nogawka liczona z obwodu kolana zamiast bioder.'},
  kneeEase:         {nazwa: 'Luz w kolanie', opis: 'Procent obwodu kolana.'},
  crotchDrop:       {nazwa: 'Obniżenie kroku', opis: 'Więcej = luźniejsze spodnie.'},
  legBalance:       {nazwa: 'Podział nogawki', opis: 'Jaka część szerokości przypada na tył.'},
  // Teagan / Simone / Sasha
  sleeveLength:     {nazwa: 'Długość rękawa', opis: 'Więcej = dłuższy rękaw.'},
  hipsEase:         {nazwa: 'Luz w biodrach', opis: 'Procent obwodu bioder górnych.'},
  sleeveEase:       {nazwa: 'Luz w rękawie', opis: 'Procent obwodu ramienia.'},
  necklineDepth:    {nazwa: 'Głębokość dekoltu', opis: ''},
  necklineWidth:    {nazwa: 'Szerokość dekoltu', opis: ''},
  necklineBend:     {nazwa: 'Kształt dekoltu', opis: 'Od szpica (0%) przez okrągły do prostokątnego.'},
  sleeveStyle:      {nazwa: 'Rękaw', opis: '', wartosci: {long: 'długi', short: 'krótki'}},
  buttons:          {nazwa: 'Liczba guzików', opis: 'Z przodu.'},
  hemStyle:         {nazwa: 'Dół koszuli', opis: '', wartosci: {straight: 'prosty', baseball: 'zaokrąglony', slashed: 'z rozcięciem'}},
  cuffStyle:        {nazwa: 'Mankiet', opis: '', wartosci: {roundedBarrelCuff: 'zaokrąglony', angledBarrelCuff: 'ścięty', straightBarrelCuff: 'prosty', roundedFrenchCuff: 'na spinki, zaokrąglony', angledFrenchCuff: 'na spinki, ścięty', straightFrenchCuff: 'na spinki, prosty'}},
  frontDarts:       {nazwa: 'Zaszewki w talii z przodu', opis: ''},
  boxPleat:         {nazwa: 'Kontrafałda na plecach', opis: ''},
  splitYoke:        {nazwa: 'Karczek dzielony', opis: 'Z dwóch części ze szwem na środku.'},
  skirtWidthBonus:  {nazwa: 'Szerokość dołu', opis: 'Więcej = mocniej rozkloszowany.'},
  withPocket:       {nazwa: 'Kieszenie w szwach', opis: ''},
};

/* ------------------------------------------------------------------ */
/* Ładowanie                                                           */
/* ------------------------------------------------------------------ */

const cache = {};
export async function zaladuj(id){
  const w = wzor(id);
  if (!w) throw new Error('Nieznany wzór: ' + id);
  if (!cache[id]) cache[id] = Promise.all([
    import(VENDOR + w.plik),
    import(VENDOR + 'core.mjs'),
  ]).then(([m, core]) => {
    // Penelope: FreeSewing rysuje tył przed przodem, więc szew boczny tyłu nie jest wyrównany do przodu (2–4 mm).
    // Tył po przodzie daje boki równe co do 1 mm (sprawdzone w wykroj-3d.js, który pilnuje szwów co do 2 mm).
    if (id === 'penelope') {
      const cz = (m[w.klasa].designConfig || {}).parts || [];
      const tyl = cz.find(p => p.name === 'penelope.back'), przod = cz.find(p => p.name === 'penelope.front');
      if (tyl && przod && !tyl.after) tyl.after = przod;
    }
    return {Design: m[w.klasa], i18n: m.i18n, about: m.about, theme: core.pluginTheme};
  });
  return cache[id];
}

/** Opcje wzoru z typami, zakresami i polskimi nazwami (wartości jak w interfejsie: % jako liczba procent). */
export async function opcjeWzoru(id){
  const {Design} = await zaladuj(id);
  const all = new Design({}).getConfig().options;
  const dom = wzor(id).domyslne || {};
  return wzor(id).opcje.filter(k => all[k] && typeof all[k] === 'object').map(k => {
    const o = all[k], pl = {...(OPCJE[k] || {nazwa: k, opis: ''}), ...((OPCJE_WZORU[id] || {})[k] || {})};
    const base = {klucz: k, nazwa: pl.nazwa, opis: pl.opis};
    if ('pct' in o) return {...base, typ: 'procent', min: o.min, max: o.max, domyslna: dom[k] ?? o.pct, krok: 0.5, jedn: '%'};
    if ('deg' in o) return {...base, typ: 'liczba', min: o.min, max: o.max, domyslna: o.deg, krok: 0.5, jedn: '°'};
    if ('count' in o) return {...base, typ: 'liczba', min: o.min, max: o.max, domyslna: o.count, krok: 1, jedn: k === 'bustDartAngle' ? '°' : ''};
    if ('bool' in o) return {...base, typ: 'tak/nie', domyslna: o.bool};
    if ('list' in o) return {...base, typ: 'lista', domyslna: o.dflt,
      wartosci: o.list.map(v => ({v, nazwa: (pl.wartosci && pl.wartosci[v]) || v}))};
    return {...base, typ: 'inna', domyslna: o};
  });
}

/* ------------------------------------------------------------------ */
/* Draft                                                               */
/* ------------------------------------------------------------------ */

/**
 * @param {string} id          id z WZORY, np. 'penelope'
 * @param {object} wymiaryCm   pomiary w cm (shoulderSlope w stopniach), nazwy FreeSewing
 * @param {object} opcje       wartości jak w opcjeWzoru(): procenty jako liczby (np. 10 = 10%)
 * @param {number} zapasCm     zapas na szwy w cm (0 = bez zapasu)
 * @returns {Promise<{id, svg, pieces, warnings, szerMm, wysMm, wymiaryMm, forma, pattern}>}
 */
export async function draft(id, wymiaryCm, opcje = {}, zapasCm = 1){
  const w = wzor(id);
  const {Design, i18n, theme} = await zaladuj(id);
  const warnings = [];
  const cfg = new Design({}).getConfig();

  // pomiary: cm → mm, walidacja
  const wymiaryMm = {};
  for (const k of [...w.pomiary, ...w.pomiaryOpcjonalne]){
    const v = num(wymiaryCm && wymiaryCm[k]);
    const opt = w.pomiaryOpcjonalne.includes(k);
    const P = opisPomiaru(k);
    if (!(v > 0)){ if (!opt) warnings.push(`Brak pomiaru: ${P.nazwa}.`); continue; }
    if (v < P.min || v > P.max) warnings.push(`${P.nazwa}: ${fmt(v)} ${P.jedn || 'cm'} wygląda nietypowo (zwykle ${P.min}–${P.max}). Sprawdź jednostki: wpisuj w centymetrach.`);
    wymiaryMm[k] = STOPNIE.includes(k) ? v : v * 10;
  }
  const brak = cfg.measurements.filter(k => !(k in wymiaryMm) && !(w.zbedne || []).includes(k));
  if (brak.length) throw Object.assign(new Error('Brak pomiarów: ' + brak.map(k => (POMIARY[k] || {nazwa: k}).nazwa).join(', ')), {warnings});
  sprawdzProporcje(wymiaryMm, warnings);
  // pomiary, których FreeSewing żąda, choć nie zmieniają formy (zbedne): stała wartość tylko dla biblioteki
  const dlaFs = {...wymiaryMm};
  for (const k of w.zbedne || []) if (!(k in dlaFs)) dlaFs[k] = PRZYKLAD_EU38[k] * 10;

  // opcje: interfejs → FreeSewing
  const fsOpcje = {};
  for (const [k, v] of Object.entries({...w.domyslne, ...opcje})){
    const o = cfg.options[k];
    if (!o || typeof o !== 'object' || v === undefined || v === null || v === '') continue;
    if ('pct' in o){ let n = num(v); if (isNaN(n)) continue; n = klamra(n, o.min, o.max, k, warnings); fsOpcje[k] = n / 100; }
    else if ('deg' in o || 'count' in o){ let n = num(v); if (isNaN(n)) continue; fsOpcje[k] = klamra(n, o.min, o.max, k, warnings); }
    else if ('bool' in o) fsOpcje[k] = v === true || v === 'true' || v === 1 || v === '1';
    else if ('list' in o){ if (o.list.includes(v)) fsOpcje[k] = v; else warnings.push(`${(OPCJE[k] || {}).nazwa || k}: nieznana wartość „${v}”.`); }
  }

  const zapasMm = Math.max(0, num(zapasCm) || 0) * 10;
  const pattern = new Design({measurements: dlaFs, options: fsOpcje, sa: zapasMm, units: 'metric', locale: 'en'}).use(theme);
  try { pattern.draft(); }
  catch (e){ throw Object.assign(new Error('FreeSewing nie narysował formy: ' + e.message), {warnings}); }

  // ostrzeżenia FreeSewing
  const logs = pattern.getLogs();
  const surowe = [...(logs.pattern.warn || []), ...(logs.pattern.error || [])];
  (logs.sets || []).forEach(s => surowe.push(...(s.warn || []), ...(s.error || [])));
  const en = (i18n && i18n.en) || {};
  let techniczne = 0;
  new Set(surowe.map(String)).forEach(t => {
    if (/^Store\.get\(key\) on key/.test(t)) return; // wewnętrzne, nieszkodliwe (Penelope)
    if (/was set with a value that is not a/.test(t)) { techniczne++; return; } // błąd geometrii: jeden polski komunikat niżej
    const klucz = Object.keys(en.s || {}).find(s => s.endsWith('.t') && t.includes(s.slice(0, -2)));
    warnings.push('FreeSewing: ' + (klucz ? en.s[klucz] : t.replace(/[🔴🟠🟡🔵⚠️]/gu, '').trim()));
  });

  if (techniczne) warnings.push('Z tych wymiarów nie da się narysować części formy. Sprawdź wymiary, zwłaszcza głębokości i wysokości, i spróbuj jeszcze raz.');
  const forma = zbierz(pattern, w, en);
  if (!forma.czesci.length) warnings.push('FreeSewing nie zwrócił żadnego elementu. Sprawdź pomiary.');
  const svg = doSvg(forma, {klasy: true});
  return {
    id, nazwa: w.nazwa, svg, pieces: forma.czesci, warnings,
    szerMm: forma.W, wysMm: forma.H, zapasCm: zapasMm / 10,
    wymiaryCm: Object.fromEntries(Object.entries(wymiaryMm).map(([k, v]) => [k, STOPNIE.includes(k) ? v : v / 10])),
    wymiaryMm, opcje: fsOpcje, forma, pattern,
  };
}

function sprawdzProporcje(m, warnings){
  if (m.seat && m.waist && m.seat < m.waist) warnings.push('Obwód bioder mniejszy niż talii. Sprawdź, czy wymiary nie są zamienione.');
  if (m.hips && m.seat && m.hips > m.seat * 1.05) warnings.push('Obwód bioder górnych większy niż obwód bioder. Biodra górne mierzy się wyżej, na kościach biodrowych.');
  if (m.waistToSeat && m.waistToHips && m.waistToSeat <= m.waistToHips) warnings.push('„Głębokość bioder” powinna być dłuższa niż „Talia – biodra górne”.');
  if (m.chest && m.underbust && m.underbust > m.chest) warnings.push('Obwód pod biustem większy niż biustu. Sprawdź wymiary.');
  if (m.chest && m.waist && m.waist > m.chest * 1.15) warnings.push('Talia dużo szersza niż biust. Forma stanika może wyjść zniekształcona.');
}
function klamra(n, min, max, k, warnings){
  if (min !== undefined && n < min){ warnings.push(`${(OPCJE[k] || {}).nazwa || k}: najmniej ${min}, ustawiono ${min}.`); return min; }
  if (max !== undefined && n > max){ warnings.push(`${(OPCJE[k] || {}).nazwa || k}: najwięcej ${max}, ustawiono ${max}.`); return max; }
  return n;
}
const num = v => typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

/* ------------------------------------------------------------------ */
/* Tłumaczenie napisów FreeSewing                                      */
/* ------------------------------------------------------------------ */

const CZESCI = {
  back: 'Tył', front: 'Przód', waistband: 'Pasek', skirt: 'Spódnica', straightWaistband: 'Pasek prosty',
  curvedWaistband: 'Pasek wyprofilowany', frontSideDart: 'Przód', sleeve: 'Rękaw', pants: 'Nogawka',
  pocket: 'Kieszeń', backPocket: 'Kieszeń tylna', frontFacing: 'Odszycie przodu', backFacing: 'Odszycie tyłu',
  facingFront: 'Odszycie przodu', facingBack: 'Odszycie tyłu', strapFront: 'Troczek przedni', strapBack: 'Troczek tylny',
  waistbandFront: 'Pasek przedni', waistbandBack: 'Pasek tylny', cutout: 'Wykrój', mini: 'Miniatura',
  frontRight: 'Przód prawy', frontLeft: 'Przód lewy', yoke: 'Karczek', collar: 'Kołnierz', collarStand: 'Stójka', cuff: 'Mankiet',
  buttonPlacket: 'Plisa z guzikami', buttonholePlacket: 'Plisa z dziurkami',
  sleevePlacketOverlap: 'Plisa rękawa wierzchnia', sleevePlacketUnderlap: 'Plisa rękawa spodnia',
  frontInside: 'Przód środkowy', frontOutside: 'Przód boczny', backInside: 'Tył środkowy', backOutside: 'Tył boczny',
  frontOutsideAbove: 'Przód boczny, góra', frontOutsideBelow: 'Przód boczny, dół',
};
const SLOWA = {
  grainline: 'nitka prosta', cutOnFold: 'złożenie tkaniny', cutOnFoldAndGrainline: 'złożenie, nitka prosta',
  cut: 'Wytnij', mirrored: '(lewy i prawy)', onFold: 'na złożeniu', from: 'z', fabric: 'tkaniny',
  lining: 'podszewki', interfacing: 'flizeliny', plastic: 'folii', ribbing: 'ściągacza', onBias: 'po skosie',
  and: 'i', fold: 'złożenie', cb: 'środek tyłu', cf: 'środek przodu', sa: 'zapas', hem: 'podłożenie',
  theWhiteInsideOfThisBoxShouldMeasure: 'Biały prostokąt ma mieć', x: '×', seamAllowance: 'zapas na szwy',
  chestLine: 'linia biustu', waistLine: 'linia talii', matchHere: 'spasuj tutaj', flatFelledSeamAllowance: 'zapas na szew bieliźniany',
  cutUndercollarSmaller: 'spodnią część kołnierza wytnij trochę mniejszą', collarAndUndercollar: 'Kołnierz wierzchni i spodni', 'pocket opening (do not cut)': 'wlot kieszeni (nie rozcinaj)',
  centerBack: 'środek tyłu', centerFront: 'środek przodu', buttonhole: 'dziurka', button: 'guzik',
};
function tlumacz(tok, en){
  if (typeof tok !== 'string') return String(tok);
  const k = tok.includes(':') ? tok.split(':').pop() : tok;
  if (SLOWA[k]) return SLOWA[k];
  if (CZESCI[k] && !tok.includes(' ')) return CZESCI[k];
  if (tok.includes(':') && en.p && en.p[k]) return en.p[k];
  if (tok.includes(':')) return k.replace(/([A-Z])/g, ' $1').toLowerCase();
  return tok;
}
function splaszcz(a, o = []){ (Array.isArray(a) ? a : [a]).forEach(x => Array.isArray(x) ? splaszcz(x, o) : o.push(x)); return o; }
function tekstPunktu(lista, en){
  let t = splaszcz(lista).filter(x => x !== '' && x !== undefined && x !== null);
  // „banner” powtarza ten sam napis wzdłuż linii, rozdzielony twardymi spacjami: wystarczy raz
  const odstep = x => /^(&#160;)+$/.test(x);
  if (t.some(odstep)) t = [...new Set(t.filter(x => !odstep(x)))];
  const s = t.join(' ');
  if (/ephemeral|patrons|supportFreeSewing|BlackOutside|^FreeSewing$/i.test(s)) return null;
  if (/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*day\b|\b20\d\d\b/.test(s) && !/plugin/.test(s)) return null; // data
  if (/v\d+\.\d+\.\d+/.test(s)) return null; // „Penelope pencil skirt v4.10.2” z logo
  if (/^1" x 1"$/.test(s)) return null; // calowy kwadrat kontrolny
  return t.map(x => tlumacz(x, en)).join(' ').replace(/^2\.5 ?cm x 2\.5 ?cm$/, '2,5 × 2,5 cm').replace(/\s*\n\s*/g, '\n').replace(/ ,/g, ',').replace(/(\d)(cm|mm)\b/g, '$1 $2').trim();
}

/* ------------------------------------------------------------------ */
/* Zbieranie geometrii z FreeSewing → prosta lista elementów (mm)      */
/* ------------------------------------------------------------------ */

const ROZM_TEKSTU = {'text-xs': 3, 'text-sm': 4, 'text-md': 5, 'text-lg': 7, 'text-xl': 9, 'text-2xl': 12, 'text-3xl': 18, 'text-4xl': 24};

function macierz(lista){ // SVG transform → [a b c d e f]
  let M = [1, 0, 0, 1, 0, 0];
  const mul = (A, B) => [A[0]*B[0] + A[2]*B[1], A[1]*B[0] + A[3]*B[1], A[0]*B[2] + A[2]*B[3], A[1]*B[2] + A[3]*B[3], A[0]*B[4] + A[2]*B[5] + A[4], A[1]*B[4] + A[3]*B[5] + A[5]];
  splaszcz(lista || []).join(' ').replace(/(\w+)\s*\(([^)]*)\)/g, (_, f, args) => {
    const a = args.split(/[\s,]+/).filter(Boolean).map(Number);
    let T = [1, 0, 0, 1, 0, 0];
    if (f === 'translate') T = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
    else if (f === 'scale') T = [a[0], 0, 0, a[1] ?? a[0], 0, 0];
    else if (f === 'matrix') T = a;
    else if (f === 'rotate'){
      const r = (a[0] || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), cx = a[1] || 0, cy = a[2] || 0;
      T = [c, s, -s, c, cx - c*cx + s*cy, cy - s*cx - c*cy];
    }
    M = mul(M, T); return '';
  });
  return M;
}
// część z punktem „anchor” (koszula) jest w FreeSewing przesunięta o ten punkt
function macierzCzesci(part){
  const a = part.anchor || {x: 0, y: 0};
  return mnoz(macierz(part.attributes && part.attributes.list && part.attributes.list.transform), [1, 0, 0, 1, -a.x, -a.y]);
}
const zastosuj = (M, p) => [M[0]*p.x + M[2]*p.y + M[4], M[1]*p.x + M[3]*p.y + M[5]];
const katM = M => Math.atan2(M[1], M[0]) * 180 / Math.PI;

function styl(klasy){
  const k = klasy.split(/\s+/);
  const has = x => k.includes(x);
  const s = {w: 0.5, dash: null, szary: 0, fill: null, rodzaj: 'fabric'};
  if (has('sa')){ s.rodzaj = 'sa'; s.w = 0.3; s.dash = [2, 1.2]; }
  else if (has('note')){ s.rodzaj = 'note'; s.w = 0.3; s.szary = 0.35; }
  else if (has('help')){ s.rodzaj = 'help'; s.w = 0.2; s.dash = [1.5, 1.5]; s.szary = 0.4; }
  else if (has('mark')){ s.rodzaj = 'mark'; s.w = 0.4; s.szary = 0.2; }
  else if (has('lining') || has('interfacing')){ s.rodzaj = 'lining'; s.w = 0.35; s.dash = [3, 1.5]; }
  if (has('stroke-sm')) s.w = 0.3;
  if (has('dashed')) s.dash = [3, 1.5];
  if (has('dotted')) s.dash = [0.5, 1.2];
  if (has('scalebox')){ s.rodzaj = 'scalebox'; s.w = 0; s.fill = has('fill-bg') ? 1 : 0; }
  return s;
}

function zbierz(pattern, w, en){
  const rp = pattern.getRenderProps();
  const el = [], czesci = [];
  const cutlist = (pattern.setStores && pattern.setStores[0] && pattern.setStores[0].cutlist) || {};
  let nr = 0;
  for (const [nazwaStosu, st] of Object.entries(rp.stacks)){
    const Ms = macierz(st.attributes && st.attributes.list && st.attributes.list.transform);
    const bbN = pustyBB(), bbB = pustyBB();
    for (const part of st.parts){
      const M = mnoz(Ms, macierzCzesci(part));
      // ścieżki
      for (const [kp, pa] of Object.entries(part.paths)){
        if (pa.hidden) continue;
        const at = pa.attributes.list || {};
        const klasy = splaszcz(at.class || []).join(' '), s = styl(klasy), ukryta = /\bhidden\b/.test(klasy); // ukryta: tylko napis wzdłuż niej
        const d = [];
        for (const op of pa.ops){
          if (op.type === 'move') d.push(['M', zastosuj(M, op.to)]);
          else if (op.type === 'line') d.push(['L', zastosuj(M, op.to)]);
          else if (op.type === 'curve') d.push(['C', zastosuj(M, op.cp1), zastosuj(M, op.cp2), zastosuj(M, op.to)]);
          else if (op.type === 'close') d.push(['Z']);
        }
        if (d.length < 2) continue;
        const e = {t: 'path', d, ...s, id: kp};
        if (!ukryta){
          el.push(e);
          if (s.rodzaj === 'fabric' || s.rodzaj === 'lining') rozszerzBB(bbN, d);
          if (s.rodzaj !== 'scalebox' && s.rodzaj !== 'note' && s.rodzaj !== 'help') rozszerzBB(bbB, d);
        }
        if (at['marker-start']) strzalka(el, d, true, s);
        if (at['marker-end']) strzalka(el, d, false, s);
        if (at['data-text']){
          const t = tekstPunktu(at['data-text'], en);
          if (t){ const [x, y, kat] = srodekSciezki(d), r = kat * Math.PI / 180; el.push({t: 'text', x: x + Math.sin(r) * 1.5, y: y - Math.cos(r) * 1.5, s: t, size: 4, a: 'middle', rot: kat, szary: 0.35}); }
        }
      }
      // napisy przy punktach
      for (const [kn, pt] of Object.entries(part.points)){
        const at = pt.attributes && pt.attributes.list;
        if (!at || !at['data-text']) continue;
        const t = tekstPunktu(at['data-text'], en);
        if (!t) continue;
        const kl = splaszcz(at['data-text-class'] || []).join(' ').split(/\s+/);
        let size = 5; kl.forEach(c => { if (ROZM_TEKSTU[c]) size = ROZM_TEKSTU[c]; });
        const a = kl.includes('center') ? 'middle' : kl.includes('right') ? 'end' : 'start';
        const x0 = at['data-text-x'] !== undefined ? +splaszcz(at['data-text-x'])[0] : pt.x;
        const y0 = at['data-text-y'] !== undefined ? +splaszcz(at['data-text-y'])[0] : pt.y;
        const Mt = mnoz(M, macierz(at['data-text-transform']));
        const [x, y] = zastosuj(Mt, {x: x0, y: y0});
        const lh = at['data-text-lineheight'] !== undefined ? +splaszcz(at['data-text-lineheight'])[0] : size * 1.25;
        const rot = katM(Mt);
        const linie = t.split('\n');
        linie.forEach((ln, i) => {
          const s = ln;
          el.push({t: 'text', x: x - Math.sin(rot * Math.PI / 180) * i * lh, y: y + Math.cos(rot * Math.PI / 180) * i * lh, s, size,
            a, rot: Math.abs(rot) > 0.01 ? rot : 0, bold: kl.includes('font-bold') || kl.includes('bold'), szary: kl.includes('fill-note') ? 0.35 : 0});
        });
      }
      // znaczniki (snippets)
      for (const sn of Object.values(part.snippets || {})){
        if (sn.def === 'logo') continue;
        const [x, y] = zastosuj(M, sn.anchor);
        const rot = katM(M);
        if (sn.def === 'notch'){ el.push({t: 'circle', x, y, r: 2.8, w: 0.3, szary: 0.35}); el.push({t: 'circle', x, y, r: 1.4, fill: 0.35}); }
        else if (sn.def === 'bnotch'){ el.push({t: 'circle', x, y, r: 2.8, w: 0.3, szary: 0.35}); el.push({t: 'path', w: 0.3, szary: 0.35, d: [['M', [x - 1.1, y - 1.1]], ['L', [x + 1.1, y + 1.1]], ['M', [x + 1.1, y - 1.1]], ['L', [x - 1.1, y + 1.1]]]}); }
        else if (sn.def === 'button'){ el.push({t: 'circle', x, y, r: 3.4, w: 0.4}); }
        else if (/^buttonhole/.test(sn.def)){
          const y1 = sn.def === 'buttonhole-start' ? -10 : sn.def === 'buttonhole-end' ? 0 : -5, y2 = y1 + 10;
          const r = (rot + (+splaszcz((sn.attributes && sn.attributes.list && sn.attributes.list['data-rotate']) || [0])[0] || 0)) * Math.PI / 180;
          const P = (dx, dy) => [x + dx*Math.cos(r) - dy*Math.sin(r), y + dx*Math.sin(r) + dy*Math.cos(r)];
          el.push({t: 'path', w: 0.4, d: [['M', P(-1, y1)], ['L', P(1, y1)], ['L', P(1, y2)], ['L', P(-1, y2)], ['Z']]});
        }
        else el.push({t: 'circle', x, y, r: 2, w: 0.3});
      }
    }
    if (!isFinite(bbB.x1)) continue;
    nr++;
    const krotka = nazwaStosu.split('.').pop();
    const cl = cutlist[nazwaStosu] || {};
    const mat = cl.materials || {};
    const naZlozeniu = !!(cl.cutOnFold && cl.cutOnFold.length);
    const krojenie = Object.entries(mat).flatMap(([m, arr]) => arr.map(c => ({material: m, ile: c.cut || 1, naZlozeniu: naZlozeniu || !!c.onFold, poSkosie: !!c.onBias, para: !c.identical && (c.cut || 1) % 2 === 0})));
    for (let i = krojenie.length - 1; i > 0; i--){ // kołnierz wierzchni i spodni: „2× z tkaniny”, nie dwa razy „1×”
      const a = krojenie[i], b = krojenie.slice(0, i).find(x => x.material === a.material && x.naZlozeniu === a.naZlozeniu && x.poSkosie === a.poSkosie && x.para === a.para);
      if (b){ b.ile += a.ile; krojenie.splice(i, 1); }
    }
    if (!krojenie.length) krojenie.push({material: 'fabric', ile: 1, naZlozeniu, poSkosie: false, para: false});
    czesci.push({
      id: nazwaStosu, nr, nazwa: CZESCI[krotka] || krotka,
      krojenie,
      opisKroju: krojenie.map(k => `${k.ile}× z ${SLOWA[k.material] || k.material}${k.naZlozeniu && !k.para ? ', na złożeniu' : ''}${k.para ? ' (lewy i prawy)' : ''}${k.poSkosie ? ', po skosie' : ''}`).join('; '),
      // wymiary prostokąta opisującego: netto = linia szycia, brutto = z zapasem (cm)
      netto: isFinite(bbN.x1) ? {szer: r1((bbN.x2 - bbN.x1) / 10), dl: r1((bbN.y2 - bbN.y1) / 10)} : null,
      brutto: {szer: r1((bbB.x2 - bbB.x1) / 10), dl: r1((bbB.y2 - bbB.y1) / 10)},
      bbMm: bbB,
    });
  }
  // wyrównaj do (0,0) + margines 5 mm
  const bb = pustyBB();
  el.forEach(e => { if (e.t === 'path') rozszerzBB(bb, e.d); else if (e.t === 'circle') rozszerzBB(bb, [['M', [e.x - e.r, e.y - e.r]], ['L', [e.x + e.r, e.y + e.r]]]); else rozszerzBB(bb, [['M', [e.x, e.y - e.size]]]); });
  const mx = 5 - bb.x1, my = 5 - bb.y1;
  const prz = p => [p[0] + mx, p[1] + my];
  el.forEach(e => {
    if (e.t === 'path') e.d = e.d.map(c => [c[0], ...c.slice(1).map(prz)]);
    else { e.x += mx; e.y += my; }
  });
  czesci.forEach(c => { c.bbMm = {x1: c.bbMm.x1 + mx, y1: c.bbMm.y1 + my, x2: c.bbMm.x2 + mx, y2: c.bbMm.y2 + my}; });
  return {el, czesci, W: bb.x2 - bb.x1 + 10, H: bb.y2 - bb.y1 + 10};
}
const r1 = v => Math.round(v * 10) / 10;
function mnoz(A, B){ return [A[0]*B[0] + A[2]*B[1], A[1]*B[0] + A[3]*B[1], A[0]*B[2] + A[2]*B[3], A[1]*B[2] + A[3]*B[3], A[0]*B[4] + A[2]*B[5] + A[4], A[1]*B[4] + A[3]*B[5] + A[5]]; }
function pustyBB(){ return {x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity}; }
function rozszerzBB(bb, d){
  let prev = null;
  const dodaj = p => { bb.x1 = Math.min(bb.x1, p[0]); bb.y1 = Math.min(bb.y1, p[1]); bb.x2 = Math.max(bb.x2, p[0]); bb.y2 = Math.max(bb.y2, p[1]); };
  d.forEach(c => {
    if (c[0] === 'C' && prev){ for (let i = 1; i <= 16; i++) dodaj(bez(prev, c[1], c[2], c[3], i / 16)); prev = c[3]; }
    else if (c[0] !== 'Z'){ dodaj(c[1]); prev = c[1]; }
  });
}
function bez(p0, p1, p2, p3, t){ const u = 1 - t; return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]]; }
function punktyScie(d){ // spłaszczenie na odcinki
  const pts = []; let prev = null;
  d.forEach(c => {
    if (c[0] === 'C' && prev){ for (let i = 1; i <= 12; i++) pts.push(bez(prev, c[1], c[2], c[3], i / 12)); prev = c[3]; }
    else if (c[0] !== 'Z'){ pts.push(c[1]); prev = c[1]; }
  });
  return pts;
}
function srodekSciezki(d){
  const p = punktyScie(d); let L = 0; const seg = [];
  for (let i = 1; i < p.length; i++){ const l = Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1]); seg.push(l); L += l; }
  let acc = 0;
  for (let i = 1; i < p.length; i++){
    if (acc + seg[i-1] >= L / 2){
      const t = (L / 2 - acc) / (seg[i-1] || 1);
      let kat = Math.atan2(p[i][1] - p[i-1][1], p[i][0] - p[i-1][0]) * 180 / Math.PI;
      if (kat > 90) kat -= 180; if (kat < -90) kat += 180;
      return [p[i-1][0] + (p[i][0] - p[i-1][0]) * t, p[i-1][1] + (p[i][1] - p[i-1][1]) * t, Math.abs(kat) < 0.01 ? 0 : kat];
    }
    acc += seg[i-1];
  }
  return [p[0][0], p[0][1], 0];
}
function strzalka(el, d, poczatek, s){
  const p = punktyScie(d);
  if (p.length < 2) return;
  const a = poczatek ? p[0] : p[p.length - 1], b = poczatek ? p[1] : p[p.length - 2];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const dl = 6, sz = 2;
  el.push({t: 'path', w: 0.2, szary: s.szary, fill: s.szary, d: [['M', a], ['L', [a[0] + ux*dl - uy*sz, a[1] + uy*dl + ux*sz]], ['L', [a[0] + ux*dl + uy*sz, a[1] + uy*dl - ux*sz]], ['Z']]});
}

/* ------------------------------------------------------------------ */
/* SVG 1:1 (mm)                                                        */
/* ------------------------------------------------------------------ */

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const kolor = g => g ? `rgb(${Math.round(g * 255)},${Math.round(g * 255)},${Math.round(g * 255)})` : '#111';
function doSvg(f, {klasy = false, podglad = false} = {}){
  const ve = podglad ? ' vector-effect="non-scaling-stroke"' : '';
  const sw = w => podglad ? Math.max(0.75, w * 3).toFixed(2) : w;
  const o = [];
  f.el.forEach(e => {
    const cls = klasy ? ` class="fs-${e.rodzaj || e.t}"` : '';
    if (e.t === 'path'){
      const d = e.d.map(c => c[0] + (c.length > 1 ? c.slice(1).map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' ') : '')).join(' ');
      const fill = e.fill !== null && e.fill !== undefined ? kolor(e.fill === 1 ? 1 : e.fill) : 'none';
      o.push(`<path${cls} d="${d}" fill="${e.fill === 1 ? '#fff' : fill}" stroke="${e.w ? kolor(e.szary) : 'none'}" stroke-width="${e.w ? sw(e.w) : 0}"${ve} stroke-linecap="round" stroke-linejoin="round"${e.dash ? ` stroke-dasharray="${(podglad ? e.dash.map(v => v * 2) : e.dash).join(' ')}"` : ''}/>`);
    } else if (e.t === 'circle'){
      o.push(`<circle${cls} cx="${e.x.toFixed(2)}" cy="${e.y.toFixed(2)}" r="${e.r}" fill="${e.fill !== undefined ? kolor(e.fill) : 'none'}" stroke="${e.w ? kolor(e.szary) : 'none'}" stroke-width="${e.w ? sw(e.w) : 0}"${ve}/>`);
    } else {
      const tr = e.rot ? ` transform="rotate(${e.rot.toFixed(2)} ${e.x.toFixed(2)} ${e.y.toFixed(2)})"` : '';
      o.push(`<text${klasy ? ' class="fs-text"' : ''} x="${e.x.toFixed(2)}" y="${e.y.toFixed(2)}" font-size="${e.size}" font-family="Helvetica, Arial, sans-serif"${e.bold ? ' font-weight="700"' : ''} text-anchor="${e.a || 'start'}" fill="${kolor(e.szary)}"${tr}>${esc(e.s)}</text>`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f.W.toFixed(1)}mm" height="${f.H.toFixed(1)}mm" viewBox="0 0 ${f.W.toFixed(2)} ${f.H.toFixed(2)}">\n<rect width="100%" height="100%" fill="#fff"/>\n${o.join('\n')}\n</svg>\n`;
}

/** Plik SVG do pobrania (1:1, jednostki mm) */
export function svgBlob(wynik){
  return new Blob([wynik.svg], {type: 'image/svg+xml'});
}
/** SVG do podglądu na ekranie: linie o stałej grubości w pikselach (non-scaling-stroke), bez width/height,
    skaluje się do kontenera. Do druku i pobierania używaj wynik.svg. */
export function svgPodgladu(wynik){
  return doSvg(wynik.forma, {klasy: true, podglad: true}).replace(/ width="[^"]+mm" height="[^"]+mm"/, ' preserveAspectRatio="xMidYMid meet"');
}
/** Oryginalny SVG FreeSewing (angielskie napisy, motyw plugin-theme) — do porównań */
export function svgOryginalny(wynik){ return wynik.pattern.render(); }

/* ------------------------------------------------------------------ */
/* PDF 1:1 na A4 (port z formy.html)                                   */
/* ------------------------------------------------------------------ */

const PL = 'ąćęłńśźżĄĆĘŁŃŚŹŻ';
const PLN = ['aogonek','cacute','eogonek','lslash','nacute','sacute','zacute','zdotaccent','Aogonek','Cacute','Eogonek','Lslash','Nacute','Sacute','Zacute','Zdotaccent'];
// Uwaga: kody 128–143 zajmują polskie litery (/Differences), więc „ (132) i … (133) zamieniamy przed kodowaniem.
const WIN = {'ó': 243, 'Ó': 211, '×': 215, '–': 150, '—': 151, '·': 183, '→': 45, '°': 176, '”': 148, '“': 147, '’': 146, 'é': 233, 'á': 225};
const ZAMIANY = {'„': '"', '”': '"', '…': '...'};
function pdfTekst(s){
  s = String(s).replace(/[„”…]/g, z => ZAMIANY[z]);
  let o = '';
  for (const ch of s){
    let c = PL.indexOf(ch);
    if (c >= 0) c += 128; else if (WIN[ch] !== undefined) c = WIN[ch]; else c = ch.charCodeAt(0);
    if (c > 255) c = 63;
    if (c === 40 || c === 41 || c === 92) o += '\\' + String.fromCharCode(c);
    else if (c < 32 || c > 126) o += '\\' + c.toString(8).padStart(3, '0');
    else o += String.fromCharCode(c);
  }
  return '(' + o + ')';
}
// szerokości Helvetiki (1/1000 em), znaki 32–126
const HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HW_PL = {'ą': 556, 'ć': 500, 'ę': 556, 'ł': 222, 'ń': 556, 'ó': 556, 'ś': 500, 'ź': 500, 'ż': 500, 'Ą': 667, 'Ć': 722, 'Ę': 667, 'Ł': 556, 'Ń': 722, 'Ó': 778, 'Ś': 667, 'Ź': 611, 'Ż': 611, '×': 584, '·': 278, '–': 556, '—': 1000, '°': 400, '”': 333, '“': 333};
function szerTekstu(s, size, bold){
  s = String(s).replace(/[„”…]/g, z => ZAMIANY[z]);
  let w = 0;
  for (const ch of s){ const c = ch.charCodeAt(0); w += HW_PL[ch] || (c >= 32 && c <= 126 ? HW[c - 32] : 556); }
  return w / 1000 * size * (bold ? 1.06 : 1);
}
function budujPdf(strony, tytul){
  const ob = [];
  const dodaj = s => { ob.push(s); return ob.length; };
  const enc = dodaj(`<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 ${PLN.map(n => '/' + n).join(' ')}] >>`);
  const f1 = dodaj(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${enc} 0 R >>`);
  const f2 = dodaj(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${enc} 0 R >>`);
  const pagesId = ob.length + 1 + strony.length * 2;
  const kids = [];
  strony.forEach(st => {
    const tresc = typeof st === 'string' ? st : st.tresc;
    const mb = typeof st === 'string' ? '0 0 595.28 841.89' : `0 0 ${st.w.toFixed(2)} ${st.h.toFixed(2)}`;
    const c = dodaj(`<< /Length ${tresc.length} >>\nstream\n${tresc}\nendstream`);
    kids.push(dodaj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [${mb}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
  });
  dodaj(`<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
  const cat = dodaj(`<< /Type /Catalog /Pages ${pagesId} 0 R /ViewerPreferences << /PrintScaling /None >> >>`);
  const info = dodaj(`<< /Title ${pdfTekst(tytul || 'Forma')} /Producer (Pracownia + FreeSewing ${WERSJA_FREESEWING}) >>`);
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const off = [];
  ob.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${ob.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF`;
  const b = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
  return b;
}

// wszystko w mm; y w dół (jak SVG), przeliczane na punkty PDF
const PT = 72 / 25.4, A4W = 210, A4H = 297;
let HS = A4H; // wysokość bieżącej strony (mm): y w PDF liczone od dołu
const X = x => (x * PT).toFixed(2), Y = y => ((HS - y) * PT).toFixed(2);
function txt(x, y, s, size, bold, a){
  if (a === 'middle') x -= szerTekstu(s, size / PT, bold) / 2;
  return `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${X(x)} ${Y(y)} Td ${pdfTekst(s)} Tj ET\n`;
}
const prost = (x, y, w, h) => `${X(x)} ${Y(y + h)} ${(w * PT).toFixed(2)} ${(h * PT).toFixed(2)} re\n`;
const linia = (x1, y1, x2, y2) => `${X(x1)} ${Y(y1)} m ${X(x2)} ${Y(y2)} l S\n`;
const g = v => `${v.toFixed(2)} G ${v.toFixed(2)} g\n`;

function rysujElementy(el, ox, oy){ // ox, oy: przesunięcie formy na stronie (mm)
  const P = p => X(p[0] + ox) + ' ' + Y(p[1] + oy);
  let s = '';
  el.forEach(e => {
    if (e.t === 'path'){
      s += `${((e.w || 0) * PT).toFixed(2)} w ${e.dash ? '[' + e.dash.map(v => (v * PT).toFixed(2)).join(' ') + '] 0 d' : '[] 0 d'} ${(e.szary || 0).toFixed(2)} G ${(e.fill !== null && e.fill !== undefined ? e.fill : 0).toFixed(2)} g\n`;
      e.d.forEach(c => {
        if (c[0] === 'M') s += P(c[1]) + ' m\n';
        else if (c[0] === 'L') s += P(c[1]) + ' l\n';
        else if (c[0] === 'C') s += P(c[1]) + ' ' + P(c[2]) + ' ' + P(c[3]) + ' c\n';
        else s += 'h\n';
      });
      s += (e.fill !== null && e.fill !== undefined) ? (e.w ? 'B\n' : 'f\n') : 'S\n';
    } else if (e.t === 'circle'){
      const k = 0.5523 * e.r, cx = e.x, cy = e.y, r = e.r;
      s += `${((e.w || 0) * PT).toFixed(2)} w [] 0 d ${(e.szary || 0).toFixed(2)} G ${(e.fill !== undefined ? e.fill : 0).toFixed(2)} g\n`;
      s += `${P([cx + r, cy])} m ${P([cx + r, cy + k])} ${P([cx + k, cy + r])} ${P([cx, cy + r])} c ${P([cx - k, cy + r])} ${P([cx - r, cy + k])} ${P([cx - r, cy])} c ` +
           `${P([cx - r, cy - k])} ${P([cx - k, cy - r])} ${P([cx, cy - r])} c ${P([cx + k, cy - r])} ${P([cx + r, cy - k])} ${P([cx + r, cy])} c h\n`;
      s += e.fill !== undefined ? 'f\n' : 'S\n';
    } else {
      const sz = e.size * PT, w = szerTekstu(e.s, e.size, e.bold);
      const r = (e.rot || 0) * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
      const dx = e.a === 'middle' ? -w / 2 : e.a === 'end' ? -w : 0;
      const x = e.x + dx * c, y = e.y + dx * sn; // przesunięcie wzdłuż linii bazowej (y w dół)
      s += `${(e.szary || 0).toFixed(2)} g BT /${e.bold ? 'F2' : 'F1'} ${sz.toFixed(2)} Tf ${c.toFixed(4)} ${(-sn).toFixed(4)} ${sn.toFixed(4)} ${c.toFixed(4)} ${X(x + ox)} ${Y(y + oy)} Tm ${pdfTekst(e.s)} Tj ET\n`;
    }
  });
  return s;
}
function przecina(e, x1, y1, x2, y2){
  let bb;
  if (e.t === 'path'){ bb = pustyBB(); rozszerzBB(bb, e.d); }
  else if (e.t === 'circle') bb = {x1: e.x - e.r, y1: e.y - e.r, x2: e.x + e.r, y2: e.y + e.r};
  else { const w = szerTekstu(e.s, e.size, e.bold); bb = {x1: e.x - w, y1: e.y - e.size - w, x2: e.x + w, y2: e.y + w}; }
  return bb.x2 >= x1 && bb.x1 <= x2 && bb.y2 >= y1 && bb.y1 <= y2;
}

/** Plan kartek A4, wspólny dla obu silników PDF */
function planA4(wynik, o = {}){
  const MAR = o.margines ?? 10, ZAK = o.zakladka ?? 10, pomijaj = o.pomijajPuste ?? true;
  const f = wynik.forma, w = wzor(wynik.id);
  const pw = A4W - 2 * MAR, ph = A4H - 2 * MAR, sx = pw - ZAK, sy = ph - ZAK;
  const kol = Math.max(1, Math.ceil((f.W - ZAK) / sx)), wier = Math.max(1, Math.ceil((f.H - ZAK) / sy));
  const kartki = [];
  for (let j = 0; j < wier; j++) for (let i = 0; i < kol; i++){
    const x1 = i * sx, y1 = j * sy, x2 = x1 + pw, y2 = y1 + ph;
    const el = f.el.filter(e => przecina(e, x1, y1, x2, y2));
    const pusta = !el.some(e => e.t === 'path' && (e.rodzaj === 'fabric' || e.rodzaj === 'sa' || e.rodzaj === 'lining'));
    kartki.push({i, j, id: String.fromCharCode(65 + j) + (i + 1), el, pusta: pomijaj && pusta});
  }
  const drukowane = kartki.filter(k => !k.pusta);
  const tytul = `${w.nazwa} (${w.nazwaFs})`;
  // --- strona 1
  let s = g(0);
  s += txt(20, 25, tytul, 18, 1);
  const wym = Object.entries(wynik.wymiaryCm).map(([k, v]) => `${(POMIARY[k] || {nazwa: k}).nazwa} ${fmt(v)}${STOPNIE.includes(k) ? '°' : ''}`);
  let y = 33;
  for (let i = 0; i < wym.length; i += 3){ s += txt(20, y, wym.slice(i, i + 3).join(', ') + (i + 3 >= wym.length ? '  (cm)' : ''), 8.5); y += 4.6; }
  y += 2;
  s += txt(20, y, wynik.zapasCm > 0 ? `Zapas na szwy ${fmt(wynik.zapasCm)} cm wliczony: linia ciągła = szycie, przerywana = cięcie.` : 'Bez zapasów na szwy: dodaj je przy krojeniu.', 10, 1); y += 7;
  ['1. Drukuj w skali 100% / „Rzeczywisty rozmiar” (bez dopasowania do strony).',
   '2. Zmierz kwadrat poniżej: musi mieć dokładnie 10 × 10 cm.',
   `3. Ułóż kartki wg mapy: ${wier} rz. × ${kol} kol. Przerywana linia = brzeg zakładki ${fmt(ZAK / 10)} cm.`,
   '4. Nakładaj kartkę na poprzednią do linii przerywanej i sklej taśmą.',
   '5. Na formie jest też prostokąt kontrolny FreeSewing: biały środek 10 × 5 cm.'].forEach(t => { s += txt(20, y, t, 10); y += 6; });
  y += 2;
  const yk = y;
  s += '0 G 0.8 w [] 0 d\n' + prost(20, yk, 100, 100) + 'S\n';
  s += '0.3 w\n' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => linia(20 + i * 10, yk + 100, 20 + i * 10, yk + 96) + linia(20, yk + i * 10, 24, yk + i * 10)).join('');
  s += txt(70, yk + 52, 'kwadrat kontrolny 10 × 10 cm', 9, 0, 'middle');
  // mapa
  const mk = Math.min(65 / kol, 95 / (wier * 1.414));
  s += txt(130, yk - 2, 'Mapa kartek', 10, 1);
  kartki.forEach(k => {
    const bx = 130 + k.i * mk, by = yk + 2 + k.j * mk * 1.414;
    s += (k.pusta ? '0.75 G [1 1] 0 d' : '0 G [] 0 d') + ' 0.5 w\n' + prost(bx, by, mk * 0.94, mk * 1.33) + 'S\n[] 0 d\n';
    s += g(k.pusta ? 0.6 : 0) + txt(bx + 1, by + Math.min(5, mk * 0.6), k.id, Math.min(8, mk * 1.6)) + g(0);
  });
  y = Math.max(yk + 108, yk + 4 + wier * mk * 1.414 + 6);
  const puste = kartki.filter(k => k.pusta).length;
  s += txt(20, y, `Kartek z formą: ${drukowane.length} (+ ta strona).${puste ? ` Pominięte puste: ${puste} (szare na mapie).` : ''}`, 10); y += 7;
  s += txt(20, y, 'Elementy:', 10, 1); y += 5;
  wynik.pieces.forEach(p => { if (y < 270){ s += txt(22, y, `${p.nr}. ${p.nazwa}: ${p.opisKroju}`, 9); y += 4.6; } });
  s += g(0.35) + txt(20, 283, `Konstrukcja: FreeSewing ${WERSJA_FREESEWING} „${w.nazwaFs}” (${w.autorzy}), licencja MIT, freesewing.eu`, 7.5);
  s += txt(20, 287, 'Forma do nauki: przed krojeniem dobrej tkaniny uszyj próbę z płótna i sprawdź ją z prowadzącą.', 7.5);
  const drukowaneId = new Set(drukowane.map(k => k.id));
  const nakladka = (k, n) => {
    let c = '0.45 G 0.3 w [] 0 d\n' + prost(MAR, MAR, pw, ph) + 'S\n';
    c += '0.7 w [4 3] 0 d\n';
    if (k.i < kol - 1) c += linia(MAR + sx, MAR, MAR + sx, MAR + ph);
    if (k.j < wier - 1) c += linia(MAR, MAR + sy, MAR + pw, MAR + sy);
    c += '[] 0 d\n' + g(0.4);
    c += txt(MAR + 2, MAR - 3.5, `${k.id}, strona ${n + 2} z ${drukowane.length + 1}, ${w.nazwa}, skala 1:1`, 8);
    const prawa = String.fromCharCode(65 + k.j) + (k.i + 2), dolna = String.fromCharCode(66 + k.j) + (k.i + 1);
    if (k.i < kol - 1 && drukowaneId.has(prawa)) c += txt(MAR + sx + 1, MAR + ph / 2, 'dalej: ' + prawa, 8);
    if (k.j < wier - 1 && drukowaneId.has(dolna)) c += txt(MAR + pw / 2, MAR + sy + 6, 'niżej: ' + dolna, 8);
    // podziałka 5 cm
    c += '0 G 0.6 w ' + linia(MAR + 5, MAR + ph - 5, MAR + 55, MAR + ph - 5);
    c += '0.4 w ' + [0, 1, 2, 3, 4, 5].map(t => linia(MAR + 5 + t * 10, MAR + ph - 5, MAR + 5 + t * 10, MAR + ph - 7.5)).join('');
    c += g(0) + txt(MAR + 57, MAR + ph - 4.3, '5 cm', 7);
    return c;
  };
  return {kol, wier, kartki, drukowane, MAR, pw, ph, sx, sy, tytul, strona1: s, nakladka};
}

/** Cała forma na jednej dużej stronie 1:1 (ploter, punkt ksero A0, albo „Druk wykroju na A4”). */
export function pdfPelny(wynik){
  const f = wynik.forma, w = wzor(wynik.id);
  HS = f.H;
  const tresc = g(0) + rysujElementy(f.el, 0, 0);
  HS = A4H;
  return new Blob([budujPdf([{tresc, w: f.W * PT, h: f.H * PT}], `${w.nazwa} (${w.nazwaFs}), 1:1`)], {type: 'application/pdf'});
}

/** Wbudowany silnik (bez bibliotek): każda kartka zawiera przycięte wektory formy. */
export function pdfA4Wbudowany(wynik, o = {}){
  const P = planA4(wynik, o);
  const strony = [P.strona1];
  P.drukowane.forEach((k, n) => {
    let c = g(0) + 'q\n' + prost(P.MAR, P.MAR, P.pw, P.ph) + 'W n\n';
    c += rysujElementy(k.el, P.MAR - k.i * P.sx, P.MAR - k.j * P.sy);
    c += 'Q\n' + P.nakladka(k, n);
    strony.push(c);
  });
  return {blob: new Blob([budujPdf(strony, P.tytul)], {type: 'application/pdf'}), kol: P.kol, wier: P.wier, stron: strony.length,
    kartki: P.kartki.map(k => ({id: k.id, pusta: k.pusta})), silnik: 'wbudowany'};
}

/* pdf-lib (vendor/pdf-lib-2.11.1, ten sam plik co w wykroje-a4.html), ładowany dopiero przy eksporcie */
const PDFLIB_SRC = new URL('./vendor/pdf-lib-2.11.1/pdf-lib.min.js', import.meta.url).href;
let pdfLibGotowy = null;
export function pdfLib(){
  if (globalThis.PDFLib) return Promise.resolve(globalThis.PDFLib);
  if (!pdfLibGotowy) pdfLibGotowy = (typeof document !== 'undefined'
    ? new Promise((ok, zle) => { const s = document.createElement('script'); s.src = PDFLIB_SRC; s.onload = ok; s.onerror = () => zle(new Error('Nie wczytano pdf-lib')); document.head.appendChild(s); })
    : import(PDFLIB_SRC).then(m => { globalThis.PDFLib = m.default || m; })
  ).then(() => globalThis.PDFLib).catch(e => { pdfLibGotowy = null; throw e; });
  return pdfLibGotowy;
}

/**
 * PDF 1:1 na A4 pionowo. Strona 1: opis, kwadrat kontrolny 10 × 10 cm, mapa sklejania, lista elementów.
 * Puste kartki (bez kawałka formy) są pomijane i zaznaczone na mapie.
 * Silnik 'pdf-lib' (domyślny): forma osadzona raz jako XObject, każda kartka to przycięty widok, mniejszy plik.
 * Gdy pdf-lib się nie wczyta, wbudowany zapis PDF przeniesiony z formy.html.
 * @param {object} wynik  wynik draft()
 * @param {object} [o]    {margines: 10, zakladka: 10 (mm), pomijajPuste: true, silnik: 'pdf-lib'|'wbudowany'}
 * @returns {Promise<{blob, kol, wier, stron, kartki:[{id, pusta}], silnik}>}
 */
export async function pdfA4(wynik, o = {}){
  if (o.silnik === 'wbudowany') return pdfA4Wbudowany(wynik, o);
  let L;
  try { L = await pdfLib(); } catch (e) { return pdfA4Wbudowany(wynik, o); }
  const P = planA4(wynik, o), f = wynik.forma;
  const pelny = new Uint8Array(await pdfPelny(wynik).arrayBuffer());
  const out = await L.PDFDocument.create();
  out.setTitle(P.tytul); out.setCreator('Pracownia, Formy'); out.setProducer(`Pracownia (pdf-lib) + FreeSewing ${WERSJA_FREESEWING}`);
  const [emb] = await out.embedPdf(pelny, [0]);
  const enc = out.context.obj({Type: 'Encoding', BaseEncoding: 'WinAnsiEncoding', Differences: [128, ...PLN]});
  const font = b => out.context.register(out.context.obj({Type: 'Font', Subtype: 'Type1', BaseFont: b, Encoding: enc}));
  const F1 = font('Helvetica'), F2 = font('Helvetica-Bold');
  const strona = () => {
    const page = out.addPage([A4W * PT, A4H * PT]);
    page.node.setFontDictionary(L.PDFName.of('F1'), F1);
    page.node.setFontDictionary(L.PDFName.of('F2'), F2);
    return {page, dopisz: t => page.node.addContentStream(out.context.register(out.context.flateStream(t)))};
  };
  strona().dopisz(P.strona1);
  P.drukowane.forEach((k, n) => {
    const {page, dopisz} = strona();
    page.pushOperators(L.pushGraphicsState(), L.rectangle(P.MAR * PT, (A4H - P.MAR - P.ph) * PT, P.pw * PT, P.ph * PT), L.clip(), L.endPath());
    page.drawPage(emb, {x: (P.MAR - k.i * P.sx) * PT, y: (A4H - P.MAR + k.j * P.sy - f.H) * PT});
    page.pushOperators(L.popGraphicsState());
    dopisz(P.nakladka(k, n));
  });
  const bajty = await out.save();
  return {blob: new Blob([bajty], {type: 'application/pdf'}), kol: P.kol, wier: P.wier, stron: P.drukowane.length + 1,
    kartki: P.kartki.map(k => ({id: k.id, pusta: k.pusta})), silnik: 'pdf-lib'};
}

/* ------------------------------------------------------------------ */
/* Pomocnicze                                                          */
/* ------------------------------------------------------------------ */

/** Elementy w formacie kalkulatora zużycia z formy.html: {n, w, l, q, f} (cm, bez zapasów) */
export function doKalkulatora(wynik){
  return wynik.pieces.filter(p => p.krojenie.some(x => x.material === 'fabric')).map(p => {
    const k = p.krojenie.find(x => x.material === 'fabric');
    const wy = p.netto || p.brutto;
    return {n: p.nazwa, w: wy.szer, l: wy.dl, q: k.ile, f: k.naZlozeniu};
  });
}

/**
 * Kontury elementów do układu na tkaninie (uklad.html). Dodane 2026-11-28, nic innego nie zmienia.
 * Współrzędne w mm, w układzie całego arkusza FreeSewing (przed przesunięciem z zbierz(), y w dół).
 * @param {object} wynik  wynik draft()
 * @param {number} [krok] długość odcinka przy spłaszczaniu krzywych (mm), domyślnie 4
 * @returns {Array<{id, nr, nazwa, krojenie, kontur:[[x,y]], szew:[[x,y]]|null, linie:[[[x,y]]],
 *   zagiecie:[[x,y],[x,y]]|null, nitka:number|null, zZapasem:boolean}>}
 *   kontur  linia cięcia (ścieżka zapasu „sa”, a bez zapasu linia szycia), zamknięta, bez powtórzonego punktu.
 *           U elementów na złożeniu to połowa: kończy się na linii złożenia.
 *   szew    linia szycia (do rysowania), linie: inne linie formy (zaszewki, podłożenie)
 *   zagiecie dwa punkty linii złożenia (cutlist FreeSewing), nitka kąt nitki prostej w stopniach (90/270 = pionowo)
 */
export function konturyCzesci(wynik, krok = 4){
  const rp = wynik.pattern.getRenderProps();
  const cutlist = (wynik.pattern.setStores && wynik.pattern.setStores[0] && wynik.pattern.setStores[0].cutlist) || {};
  const plaskie = (ops, M) => {
    const pts = []; let prev = null;
    for (const op of ops){
      if (op.type === 'move' || op.type === 'line'){ const p = zastosuj(M, op.to); if (op.type === 'move' && pts.length) pts.push(null); pts.push(p); prev = p; }
      else if (op.type === 'curve' && prev){
        const c1 = zastosuj(M, op.cp1), c2 = zastosuj(M, op.cp2), to = zastosuj(M, op.to);
        const dl = Math.hypot(c1[0] - prev[0], c1[1] - prev[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) + Math.hypot(to[0] - c2[0], to[1] - c2[1]);
        const n = Math.max(2, Math.ceil(dl / krok));
        for (let i = 1; i <= n; i++) pts.push(bez(prev, c1, c2, to, i / n));
        prev = to;
      }
    }
    // kilka podścieżek (move w środku): zostaw najdłuższą
    const czesci = [[]]; pts.forEach(p => p ? czesci[czesci.length - 1].push(p) : czesci.push([]));
    const out = czesci.sort((a, b) => b.length - a.length)[0];
    while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.01) out.pop();
    return out;
  };
  const pole = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
  const wg = Object.fromEntries(wynik.pieces.map(p => [p.id, p]));
  const out = [];
  for (const [nazwaStosu, st] of Object.entries(rp.stacks)){
    const c = wg[nazwaStosu]; if (!c) continue;
    const Ms = macierz(st.attributes && st.attributes.list && st.attributes.list.transform);
    let sa = null, szew = null, M0 = null; const linie = [];
    for (const part of st.parts){
      const M = mnoz(Ms, macierzCzesci(part));
      M0 = M0 || M;
      for (const [kp, pa] of Object.entries(part.paths)){
        if (pa.hidden) continue;
        const kl = splaszcz((pa.attributes.list || {}).class || []).join(' ');
        const s = styl(kl), pts = plaskie(pa.ops, M);
        if (pts.length < 2) continue;
        if (s.rodzaj === 'sa'){ if (!sa || pole(pts) > pole(sa)) sa = pts; }
        else if ((kp === 'seam' || kp === 'outline' || kp === 'seamSeam') && pts.length > 2){ if (!szew || pole(pts) > pole(szew)) szew = pts; }
        else if (s.rodzaj === 'fabric' || s.rodzaj === 'help' || s.rodzaj === 'mark' || s.rodzaj === 'lining') linie.push(pts);
      }
    }
    if (!szew){ // bez ścieżki „seam”: największa zamknięta linia tkaniny
      const kand = linie.filter(l => l.length > 2).sort((a, b) => pole(b) - pole(a));
      if (kand.length){ szew = kand[0]; linie.splice(linie.indexOf(szew), 1); }
    }
    const kontur = sa && pole(sa) > (szew ? pole(szew) : 0) ? sa : szew;
    if (!kontur) continue;
    const cl = cutlist[nazwaStosu] || {};
    const cof = cl.cutOnFold && cl.cutOnFold.length >= 2 && M0 ? [zastosuj(M0, cl.cutOnFold[0]), zastosuj(M0, cl.cutOnFold[1])] : null;
    // kąt nitki: cutlist podaje go w układzie części; obrót części (rzadki) dodajemy z macierzy
    const nitka = typeof cl.grain === 'number' ? ((cl.grain - (M0 ? katM(M0) : 0)) % 360 + 360) % 360 : null;
    out.push({id: nazwaStosu, nr: c.nr, nazwa: c.nazwa, krojenie: c.krojenie, kontur, szew, linie, zagiecie: cof, nitka, zZapasem: kontur === sa});
  }
  return out;
}

export function pobierz(blob, nazwa){
  // kopia z typem octet-stream: Safari na iPadzie otwiera PDF z prawdziwym typem w tej samej karcie (jak Aplikacje.pobierz); adres żyje 60 s
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([blob], {type: 'application/octet-stream'})); a.download = nazwa;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Lista plików do cache w sw.js */
export const PLIKI_OFFLINE = ['formy-fs.js', 'vendor/pdf-lib-2.11.1/pdf-lib.min.js', ...['wspolne', 'wspolne-2', 'wspolne-3', 'wspolne-4', 'wspolne-5', 'core', ...WZORY.map(w => w.id)].map(n => `vendor/freesewing/${n}.mjs`)];
