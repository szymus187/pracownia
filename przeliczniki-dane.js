/* Przeliczniki: dane i czyste funkcje (bez DOM).
   Używa ich przeliczniki.html i ściąga PDF. Testy: osobny skrypt node.
   Stałe dokładne z definicji: 1 cal = 2,54 cm, 1 jard = 0,9144 m, 1 uncja = 28,349523125 g.
   Tabele „orientacyjne”: źródła są wypisane przy każdej tabeli (ZRODLA). */
(function (g) {
  'use strict';

  /* ---------- liczby ---------- */
  const CM_NA_CAL = 2.54;
  const M_NA_JARD = 0.9144;
  const G_NA_UNCJE = 28.349523125;
  const M2_NA_JARD2 = M_NA_JARD * M_NA_JARD;          // 0,83612736
  const GSM_NA_OZ = G_NA_UNCJE / M2_NA_JARD2;          // 33,9057475… g/m² w 1 oz/yd²
  const MM_NA_LINIE = 25.4 / 40;                       // 0,635 mm: 40 linii = 1 cal

  // "1 5/8", "5/8", "1-5/8", "1,625", "1.625", "  2 " → liczba; puste lub błędne → NaN
  function liczba(tekst) {
    if (typeof tekst === 'number') return tekst;
    let t = String(tekst == null ? '' : tekst).trim().replace(/[″"”]|cala|cali|cale|cal|in\b/gi, '').trim();
    if (!t) return NaN;
    t = t.replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/⁄/g, '/');
    t = t.replace(/,/g, '.').replace(/\s+/g, ' ').trim();
    let m = t.match(/^(-?\d+(?:\.\d+)?)?(?:[ -]?(\d+)\s*\/\s*(\d+))?$/);
    if (!m || (m[1] === undefined && m[2] === undefined)) return NaN;
    const cala = m[1] !== undefined ? parseFloat(m[1]) : 0;
    if (m[2] !== undefined) {
      if (m[1] !== undefined && m[1].includes('.')) return NaN;   // „1.5 1/2” to błąd
      const l = parseInt(m[2], 10), mn = parseInt(m[3], 10);
      if (!mn) return NaN;
      const u = l / mn;
      return cala < 0 ? cala - u : cala + u;
    }
    return cala;
  }

  // zapis po polsku: przecinek, bez zbędnych zer
  function pl(x, miejsca, stale) {
    if (!isFinite(x)) return '';
    const d = miejsca == null ? 2 : miejsca;
    // zaokrąglenie przez zapis wykładniczy: 1,905 → 1,91 (a nie 1,90 jak przy x * 100)
    let r = Math.sign(x) * Number(Math.round(Number(Math.abs(x) + 'e' + d)) + 'e-' + d);
    if (!isFinite(r)) r = Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
    let s = r.toFixed(d);
    if (!stale && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
    return s.replace('.', ',');
  }

  function nwd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }

  // cale dziesiętne → najbliższy ułamek o mianowniku 2..mianownik (domyślnie 16)
  function ulamek(cale, mianownik) {
    const mn = mianownik || 16;
    const znak = cale < 0 ? '-' : '';
    const a = Math.abs(cale);
    let calk = Math.floor(a), lic = Math.round((a - calk) * mn), m = mn;
    if (lic === mn) { calk += 1; lic = 0; }
    if (lic) { const d = nwd(lic, m); lic /= d; m /= d; }
    const wartosc = calk + (lic ? lic / m : 0);
    const tekst = znak + (lic ? (calk ? calk + ' ' : '') + lic + '/' + m : String(calk)) + '"';
    return { calkowite: calk, licznik: lic, mianownik: lic ? m : 1, tekst, wartosc: znak ? -wartosc : wartosc, odchylenieCm: (Math.abs(cale) - wartosc) * CM_NA_CAL };
  }

  const cmNaCale = cm => cm / CM_NA_CAL;
  const caleNaCm = c => c * CM_NA_CAL;

  // typowe ułamki z angielskich wykrojów
  const ULAMKI = [[1, 16], [1, 8], [3, 16], [1, 4], [5, 16], [3, 8], [7, 16], [1, 2], [9, 16], [5, 8], [11, 16], [3, 4], [13, 16], [7, 8], [15, 16], [1, 1]]
    .map(([l, m]) => ({ tekst: (l === m ? '1' : l + '/' + m) + '"', cale: l / m, mm: l / m * 25.4 }));

  // zapasy na szwy: [cale (tekst), cale, gdzie spotkasz, metryczny odpowiednik w praktyce]
  const ZAPASY = [
    ['1/4"', 0.25, 'patchwork, dzianiny na owerloku, wąskie wykończenia', '0,6 cm'],
    ['3/8"', 0.375, 'wykroje małych, niezależnych marek, dekolty, odszycia', '1 cm'],
    ['1/2"', 0.5, 'wykroje małych, niezależnych marek, dzianiny', '1,2–1,3 cm'],
    ['5/8"', 0.625, 'standard Simplicity, McCall’s, Butterick, Vogue', '1,5 cm'],
    ['1"', 1, 'zapas na dopasowanie, szwy boczne spodni, zamki', '2,5 cm'],
    ['1 1/4"', 1.25, 'podwinięcia bluzek i sukienek', '3 cm'],
    ['1 1/2"', 1.5, 'podwinięcia spódnic i spodni', '4 cm'],
    ['2"', 2, 'głębokie podwinięcia płaszczy, zasłony', '5 cm']
  ];

  /* ---------- rozmiary odzieży damskiej ---------- */
  // Wiersz na rozmiar EU/PL (niemiecka numeracja, w Polsce ta sama).
  // FR = EU + 2, IT = EU + 6, UK = EU − 28, US = EU − 32 (sklepy), US wykrój = EU − 26 (Burda, Simplicity).
  // Wymiary ciała: Burda (wzrost 168 cm) i Simplicity Misses (165–167 cm), w cm.
  const LITERY = { 32: 'XXS', 34: 'XS', 36: 'S', 38: 'M', 40: 'L', 42: 'XL', 44: 'XXL', 46: '3XL' };
  const BURDA = { 32: [76, 58, 82], 34: [80, 62, 86], 36: [84, 66, 90], 38: [88, 70, 94], 40: [92, 74, 98], 42: [96, 78, 102], 44: [100, 82, 106], 46: [104, 86, 110], 48: [110, 92, 116], 50: [116, 98, 122] };
  const SIMPLICITY = { 32: [78, 58, 83], 34: [80, 61, 85], 36: [83, 64, 88], 38: [87, 67, 92], 40: [92, 71, 97], 42: [97, 76, 102], 44: [102, 81, 107], 46: [107, 87, 112], 48: [112, 94, 117], 50: [117, 99, 122] };
  const ROZMIARY = [32, 34, 36, 38, 40, 42, 44, 46, 48, 50].map(eu => ({
    eu, fr: eu + 2, it: eu + 6, uk: eu - 28, us: eu - 32, usWykroj: eu - 26,
    litera: LITERY[eu] || '',
    burda: { biust: BURDA[eu][0], talia: BURDA[eu][1], biodra: BURDA[eu][2] },
    simplicity: { biust: SIMPLICITY[eu][0], talia: SIMPLICITY[eu][1], biodra: SIMPLICITY[eu][2] }
  }));
  const SYSTEMY = [
    { id: 'eu', nazwa: 'EU / PL / DE' }, { id: 'fr', nazwa: 'FR' }, { id: 'it', nazwa: 'IT' },
    { id: 'uk', nazwa: 'UK' }, { id: 'us', nazwa: 'US (sklep)' }, { id: 'litera', nazwa: 'Międzynarodowy' }, { id: 'usWykroj', nazwa: 'US (wykrój)' }
  ];
  function rozmiar(system, wartosc) {
    const w = String(wartosc).trim().toUpperCase();
    return ROZMIARY.find(r => String(r[system]).toUpperCase() === w) || null;
  }
  // najmniejszy rozmiar, którego wymiar z tabeli jest >= podanemu (z tabeli „burda” albo „simplicity”)
  function rozmiarDlaWymiaru(wymiar, cm, tabela) {
    const t = tabela || 'burda';
    if (!(cm > 0)) return null;
    const r = ROZMIARY.find(x => x[t][wymiar] >= cm - 1e-9);
    return r || null;
  }

  /* ---------- buty damskie ---------- */
  // UK = EU − 33, US = UK + 2 (Vinted, ASOS). Długość stopy wg ASOS: (UK + 23) / 3 cala.
  const BUTY = [];
  for (let eu = 35; eu <= 43; eu += 0.5) {
    const uk = eu - 33;
    BUTY.push({ eu, uk, us: uk + 2, stopaMm: (uk + 23) / 3 * 25.4 });
  }
  // najmniejszy rozmiar, w którym stopa się mieści (przy wartości pomiędzy: większy)
  function butDlaStopy(cm) {
    if (!(cm > 0)) return null;
    const mm = cm * 10;
    return BUTY.find(b => b.stopaMm >= mm - 0.5) || null;   // 0,5 mm tolerancji pomiaru
  }

  /* ---------- tkaniny ---------- */
  const gsmNaOz = gsm => gsm / GSM_NA_OZ;
  const ozNaGsm = oz => oz * GSM_NA_OZ;
  const mNaJd = m => m / M_NA_JARD;
  const jdNaM = jd => jd * M_NA_JARD;
  // ta sama powierzchnia: nowa długość = długość × szer. z wykroju / szer. twojej belki
  function przeliczSzerokosc(dlugosc, szerOd, szerDo) {
    if (!(dlugosc > 0 && szerOd > 0 && szerDo > 0)) return NaN;
    return dlugosc * szerOd / szerDo;
  }
  // Tabela przeliczeń szerokości (New Jersey Cooperative Extension, Rutgers; za Fabric Depot).
  // Kolumny: szerokość belki w calach; wiersze: ile jardów (albo metrów: proporcje są te same).
  const TABELA_SZER = {
    kolumny: [
      { cale: '32"', od: 32, do: 32 }, { cale: '35–36"', od: 35, do: 36 }, { cale: '39"', od: 39, do: 39 }, { cale: '41"', od: 41, do: 41 },
      { cale: '44–45"', od: 44, do: 45 }, { cale: '50"', od: 50, do: 50 }, { cale: '52–54"', od: 52, do: 54 }, { cale: '58–60"', od: 58, do: 60 }
    ],
    wiersze: [
      ['1 7/8', '1 3/4', '1 1/2', '1 1/2', '1 3/8', '1 1/4', '1 1/8', '1'],
      ['2 1/4', '2', '1 3/4', '1 3/4', '1 5/8', '1 1/2', '1 3/8', '1 1/4'],
      ['2 1/2', '2 1/4', '2', '2', '1 3/4', '1 5/8', '1 1/2', '1 3/8'],
      ['2 3/4', '2 1/2', '2 1/4', '2 1/4', '2 1/8', '1 3/4', '1 3/4', '1 5/8'],
      ['3 1/8', '2 7/8', '2 1/2', '2 1/2', '2 1/4', '2', '1 7/8', '1 3/4'],
      ['3 3/8', '3 1/8', '2 3/4', '2 3/4', '2 1/2', '2 1/4', '2', '1 7/8'],
      ['3 3/4', '3 3/8', '3', '2 7/8', '2 3/4', '2 3/8', '2 1/4', '2'],
      ['4', '3 3/4', '3 1/4', '3 1/8', '2 7/8', '2 5/8', '2 3/8', '2 1/4'],
      ['4 3/8', '4 1/4', '3 1/2', '3 3/8', '3 1/8', '2 3/4', '2 5/8', '2 3/8'],
      ['4 5/8', '4 1/2', '3 3/4', '3 5/8', '3 3/8', '3', '2 3/4', '2 5/8'],
      ['5', '4 3/4', '4', '3 7/8', '3 5/8', '3 1/4', '2 7/8', '2 3/4'],
      ['5 1/4', '5', '4 1/4', '4 1/8', '3 7/8', '3 3/8', '3 1/8', '2 7/8']
    ]
  };
  // kolumna tabeli dla szerokości w calach (tolerancja 1 cal: 140 cm = 55,1" → 52–54" nie, 150 cm = 59,1" → 58–60")
  function kolumnaSzer(cale) {
    let best = -1, odl = Infinity;
    TABELA_SZER.kolumny.forEach((k, i) => {
      const d = cale < k.od ? k.od - cale : cale > k.do ? cale - k.do : 0;
      if (d < odl) { odl = d; best = i; }
    });
    return odl <= 1 ? best : -1;
  }
  // przeliczenie wg tabeli: interpolacja liniowa w kolumnie źródłowej, odczyt w docelowej
  function przeliczTabela(dlugosc, caleOd, caleDo) {
    const a = kolumnaSzer(caleOd), b = kolumnaSzer(caleDo);
    if (a < 0 || b < 0 || !(dlugosc > 0)) return null;
    const kol = i => TABELA_SZER.wiersze.map(w => liczba(w[i]));
    const zr = kol(a), cel = kol(b);
    if (dlugosc < zr[0] - 1e-9 || dlugosc > zr[zr.length - 1] + 1e-9) return { poza: true, kolOd: a, kolDo: b };
    for (let i = 0; i < zr.length; i++) {
      if (Math.abs(zr[i] - dlugosc) < 1e-9) return { wynik: cel[i], wiersz: i, kolOd: a, kolDo: b };
      if (i < zr.length - 1 && dlugosc > zr[i] && dlugosc < zr[i + 1]) {
        const t = (dlugosc - zr[i]) / (zr[i + 1] - zr[i]);
        return { wynik: cel[i] + t * (cel[i + 1] - cel[i]), wiersz: i, miedzy: true, kolOd: a, kolDo: b };
      }
    }
    return null;
  }
  const SZEROKOSCI_CM = [90, 110, 112, 115, 120, 140, 145, 150, 160];

  /* ---------- igły i nici ---------- */
  // NM = średnica ostrza w setnych milimetra (Schmetz). Pary NM/US wg Schmetz.
  const IGLY = [
    { nm: 60, us: 8, waga: 'bardzo cienkie', tkaniny: 'szyfon, organza, woal, tiul jedwabny, mikrofibra' },
    { nm: 65, us: 9, waga: 'cienkie', tkaniny: 'jedwab, batyst, woal, cienkie dzianiny (Stretch 65)' },
    { nm: 70, us: 10, waga: 'cienkie', tkaniny: 'jedwab, krepdeszyn, cienka wiskoza, popelina cienka, szyfon gęsty' },
    { nm: 75, us: 11, waga: 'lekkie', tkaniny: 'dzianiny lekkie i z elastanem (Stretch 75), bawełna koszulowa' },
    { nm: 80, us: 12, waga: 'lekkie do średnich', tkaniny: 'popelina, bawełna, wiskoza, len lekki, jersey; igła na start' },
    { nm: 90, us: 14, waga: 'średnie', tkaniny: 'len, flanela, gabardyna, sztruks, lekki denim, wełna' },
    { nm: 100, us: 16, waga: 'ciężkie', tkaniny: 'denim, płótno, tkaniny obiciowe, płaszczowe; skóra (Leather)' },
    { nm: 110, us: 18, waga: 'bardzo ciężkie', tkaniny: 'gruby denim, canvas, kilka warstw, taśmy nośne, gruba skóra' },
    { nm: 120, us: 19, waga: 'najcięższe', tkaniny: 'brezent, bardzo grube warstwy, gruba nić ozdobna' }
  ];
  const usDlaNm = nm => { const i = IGLY.find(x => x.nm === nm); return i ? i.us : null; };
  const nmDlaUs = us => { const i = IGLY.find(x => x.us === us); return i ? i.nm : null; };
  // rodzaje igieł (Schmetz Needle Guide D-87): rozmiary i kolor paska na kolbie
  const RODZAJE_IGIEL = [
    ['Universal', '60–120', 'tylko pasek rozmiaru', 'tkaniny i dzianiny, ogólnego użytku, lekko zaokrąglony czubek'],
    ['Microtex (Sharp)', '60–110', 'fioletowy', 'mikrofibra, poliester, jedwab, tkaniny powlekane, precyzyjne stębnowanie'],
    ['Jersey (Ball Point)', '70–100', 'pomarańczowy', 'dzianiny: średnio zaokrąglony czubek rozsuwa oczka'],
    ['Stretch', '65, 75, 90', 'żółty', 'dzianiny z dużą ilością elastanu, kostiumy; zapobiega przepuszczaniu ściegów'],
    ['Jeans', '70–110', 'niebieski', 'denim i grube, gęste tkaniny; wzmocnione ostrze'],
    ['Leather', '70–110', 'brązowy', 'skóra i skóra ekologiczna; ostrze tnące, nie do tkanin i dzianin'],
    ['Topstitch', '80–100', 'jasnozielony', 'gruba nić do stębnowania, wydłużone ucho'],
    ['Embroidery', '75, 90', 'czerwony', 'nici do haftu, poszerzone ucho'],
    ['Metallic', '80, 90', 'różowy', 'nici metalizowane, wydłużone ucho']
  ];
  // nici: wszystkie systemy liczone od tex (g na 1000 m). Wzory: Coats.
  const NICI = {
    texNaNm: tex => 1000 / tex,          // Nm: metrów w 1 g
    nmNaTex: nm => 1000 / nm,
    texNaDtex: tex => tex * 10,
    texNaDen: tex => tex * 9,             // denier: g na 9000 m
    denNaTex: den => den / 9,
    texNaTicket: tex => 3000 / tex,       // numer handlowy (ticket), wzór Coats: 1000 / tex × 3
    ticketNaTex: t => 3000 / t,
    texNaNec: tex => 590.54 / tex
  };
  // Gütermann Mara (poliester): numer na szpulce, tex, igła NM (US). Sewing thread guide ladieswear + WAWAK.
  const MARA = [
    { nr: 220, tex: 13, igla: '65–70', us: '9–10', doCzego: 'szwy owerlokowe w cienkich tkaninach' },
    { nr: 150, tex: 20, igla: '65–70', us: '9–10', doCzego: 'bluzki, cienkie tkaniny' },
    { nr: 120, tex: 25, igla: '70–80', us: '10–12', doCzego: 'szwy w spódnicach, spodniach, sukienkach, żakietach' },
    { nr: 100, tex: 30, igla: '70–80', us: '10–12', doCzego: 'nić ogólna „do wszystkiego” (Sew-All)' },
    { nr: 80, tex: 40, igla: '80–90', us: '12–14', doCzego: 'przyszywanie guzików, rygle' },
    { nr: 70, tex: 40, igla: '90–100', us: '14–16', doCzego: 'dziurki, stębnowanie brzegów' },
    { nr: 30, tex: 100, igla: '110–130', us: '18–21', doCzego: 'stębnowanie ozdobne, nić Top Stitch' }
  ];

  /* ---------- guziki ---------- */
  // 1 linia (L, ligne) = 1/40 cala = 0,635 mm
  const linieNaMm = L => L * MM_NA_LINIE;
  const mmNaLinie = mm => mm / MM_NA_LINIE;
  const GUZIKI = [
    [14, '9', 'kołnierzyk koszuli, button-down'],
    [16, '10', 'mankiet koszuli, drobne bluzki'],
    [18, '11,5', 'przód koszuli'],
    [20, '12,5', 'bluzka, koszula sportowa, kardigan'],
    [22, '14', 'bluzka, koszula sportowa'],
    [24, '15', 'rękaw marynarki, spodnie'],
    [27, '17', 'spodnie, kieszenie'],
    [28, '18', 'kamizelka, żakiet'],
    [30, '19', 'przód marynarki, żakietu'],
    [32, '20', 'przód marynarki'],
    [36, '23', 'żakiet, lżejszy płaszcz'],
    [40, '25', 'płaszcz'],
    [44, '28', 'płaszcz'],
    [54, '34', 'duży płaszcz, akcent'],
    [60, '38', 'akcent, okrycie']
  ].map(([L, sklep, doCzego]) => ({ L, mm: linieNaMm(L), cale: L / 40, sklep, doCzego }));
  // dziurka: średnica + grubość guzika, + ok. 3 mm (1/8") na grubą tkaninę lub kopułkę
  function dziurka(srednicaMm, gruboscMm, wypukly) {
    if (!(srednicaMm > 0)) return NaN;
    return srednicaMm + (gruboscMm > 0 ? gruboscMm : 0) + (wypukly ? 3 : 0);
  }

  /* ---------- zamki ---------- */
  // długość zamka: od góry suwaka do dolnego stopera (NMSU, Guide C-221)
  const DLUGOSCI_ZAMKOW_CM = [10, 12, 15, 18, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
  const ZAMKI_CALE = [7, 9, 12, 14, 16, 18, 20, 22, 24].map(c => ({ cale: c, cm: c * CM_NA_CAL }));
  // kryty: zapas co najmniej 2,5 cm (Coats); zwykły: rozcięcie = zamek + 1,6 cm zapasu szwu (5/8", NMSU)
  function dobierzZamek(rozciecieCm, typ) {
    if (!(rozciecieCm > 0)) return null;
    let min, uwaga;
    if (typ === 'kryty') { min = rozciecieCm + 2.5; uwaga = 'kryty: kup dłuższy, nadmiar zostaje pod linią szwu'; }
    else if (typ === 'rozdzielczy') { min = rozciecieCm; uwaga = 'rozdzielczy: długość równa rozcięciu, bez zapasu'; }
    else { min = rozciecieCm - 1.6; uwaga = 'zwykły: górny stoper 1,6 cm pod linią szwu'; }
    const dl = DLUGOSCI_ZAMKOW_CM.find(d => d >= min - 1e-9);
    return { min, dlugosc: dl || null, uwaga };
  }
  const RODZAJE_ZAMKOW = [
    ['Kryty (niewidoczny)', 'spiralny, ok. nr 3', 'sukienki, spódnice, bluzki; z prawej strony widać tylko szew', 'kup o 2,5–5 cm dłuższy niż rozcięcie'],
    ['Spiralny nierozdzielczy', 'nr 3 lekki, nr 5', 'spódnice, sukienki, spodnie, poszewki', 'skróć od dołu: rygiel, obetnij ok. 1,3 cm (1/2") niżej'],
    ['Metalowy', 'nr 4,5, 5, 8', 'dżinsy, kurtki, torby', 'skraca się od góry, wyjmując ząbki'],
    ['Kostkowy (z tworzywa, tzw. kostka)', 'nr 5, 8, 10', 'kurtki, odzież sportowa, plecaki', 'często rozdzielczy'],
    ['Rozdzielczy', 'nr 5 do 10', 'kurtki, bluzy, kamizelki: otwiera się do końca', 'długość równa rozcięciu'],
    ['Dwusuwakowy', 'nr 5 do 10', 'długie kurtki i płaszcze, torby', 'otwiera się z obu stron']
  ];
  const TYPOWE_ZAMKI = [
    ['Spódnica, z boku lub z tyłu', '18–23 cm', '7–9"'],
    ['Spodnie damskie, rozporek', '15–20 cm', '6–8"'],
    ['Sukienka, z tyłu', '40–56 cm', '16–22"'],
    ['Sukienka, w boku (kryty)', '30–35 cm', '12–14"'],
    ['Bluzka, tył dekoltu', '20–25 cm', '8–10"'],
    ['Kurtka, bluza (rozdzielczy)', '50–70 cm', '20–28"']
  ];

  const ZRODLA = {
    dlugosc: [['Międzynarodowa definicja jarda i cala, 1959 (1 cal = 2,54 cm)', 'https://en.wikipedia.org/wiki/Inch'], ['Simplicity: zapas 5/8" w wykrojach', 'https://simplicity.com/content/downloads/Sizing.pdf']],
    rozmiary: [['Burda: tabela rozmiarów (Verlag Aenne Burda)', 'https://www.sewdirect.com.au/wp-content/uploads/2024/02/BD_Sizing_Charts.pdf'], ['Simplicity: Misses’ body measurements (2023)', 'https://simplicity.com/content/downloads/Sizing.pdf'], ['Wikipedia: Clothing sizes, tabela porównawcza', 'https://en.wikipedia.org/wiki/Clothing_sizes'], ['Size.ly: international size chart women', 'https://www.size.ly/conversion-charts/international-size-charts-women'], ['Farfetch: przewodnik po rozmiarach francuskich', 'https://www.farfetch.com/style-guide/brands/french-brands-and-french-sizing-guide/'], ['Max Mara, Hugo Boss: tabele rozmiarów marek', 'https://us.maxmara.com/info/customer-care/size-guide']],
    buty: [['ASOS: women’s footwear conversion & measurement chart', 'https://www.asos.com/discover/size-charts/women/shoes'], ['Vinted: tabela rozmiarów butów damskich', 'https://www.vinted.com/help/510'], ['Nike: women’s footwear size chart', 'https://www.nike.com/gb/size-fit/womens-footwear'], ['Zappos: shoe size conversion', 'https://www.zappos.com/c/shoe-size-conversion']],
    tkaniny: [['Fabric Depot: Conversion chart (tabela Rutgers)', 'https://fabricdepot.com/pages/conversion-chart'], ['Historical Sewing: How to use a fabric conversion chart (New Jersey Cooperative Extension, Rutgers)', 'https://historicalsewing.com/how-to-use-a-fabric-conversion-chart'], ['Sew4Home: Fabric width yardage conversion chart', 'https://sew4home.com/fabric-width-yardage-conversion-chart/']],
    igly: [['Schmetz Needle Guide (D-87)', 'https://www.schmetzneedles.com/pages/needle-size-designations'], ['Gütermann: Sewing thread guide ladieswear', 'https://industry.guetermann.com/en/sewing-thread-guide-ladieswear/'], ['Coats: przeliczanie tex, Nm, denier, ticket', 'https://coats.com/en/?p=12992'], ['Singer: dobór igieł', 'https://singer.com/pages/choosing-the-perfect-singer-machine-needles-for-your-sewing-project'], ['WAWAK: Guide to Gütermann threads', 'https://blog.wawak.com/post/guide-to-gutermann-threads']],
    guziki: [['WAWAK: Button size chart', 'https://www.blog.wawak.com/post/button-size-chart'], ['Apparel Search: Button size chart', 'https://www.apparelsearch.com/button_size_chart.htm'], ['NMSU: Machine buttonholes made easy (Guide C-231)', 'https://pubs.nmsu.edu/_c/C231/'], ['Folkwear: Buttonholes 101', 'https://folkwear.com/blogs/news/making-buttonholes-basics-and-more']],
    zamki: [['NMSU: Zippers made easy (Guide C-221)', 'https://pubs.nmsu.edu/_c/C221/'], ['Coats: Correct stitching for invisible zips', 'https://coats.com/information-hub/correct-stitching-for-invisible-zips'], ['WAWAK: Zipper size chart', 'https://blog.wawak.com/post/zipper-size-chart']]
  };

  const API = {
    CM_NA_CAL, M_NA_JARD, G_NA_UNCJE, GSM_NA_OZ, MM_NA_LINIE,
    liczba, pl, ulamek, cmNaCale, caleNaCm, ULAMKI, ZAPASY,
    ROZMIARY, SYSTEMY, rozmiar, rozmiarDlaWymiaru,
    BUTY, butDlaStopy,
    gsmNaOz, ozNaGsm, mNaJd, jdNaM, przeliczSzerokosc, TABELA_SZER, kolumnaSzer, przeliczTabela, SZEROKOSCI_CM,
    IGLY, usDlaNm, nmDlaUs, RODZAJE_IGIEL, NICI, MARA,
    linieNaMm, mmNaLinie, GUZIKI, dziurka,
    DLUGOSCI_ZAMKOW_CM, ZAMKI_CALE, dobierzZamek, RODZAJE_ZAMKOW, TYPOWE_ZAMKI,
    ZRODLA
  };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else g.Przeliczniki = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
