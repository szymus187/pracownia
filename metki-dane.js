// Dane Metek: typy, wymiary drukarni, włókna (rozp. UE 1007/2011, zał. I), kraje, symbole konserwacji (ISO 3758 / GINETEX) i ich opisy PL/EN/DE.
// Bez zależności; używa marka.html i metki-silnik.js.
'use strict';
window.MetkiDane = (() => {
  const TYPY = [
    {id: 'glowna', nazwa: 'Główna', pelna: 'Metka główna'},
    {id: 'rozmiar', nazwa: 'Rozmiar', pelna: 'Metka rozmiarowa'},
    {id: 'sklad', nazwa: 'Skład', pelna: 'Metka składu i prania'},
    {id: 'flaga', nazwa: 'Flaga', pelna: 'Metka flagowa'},
    {id: 'hangtag', nazwa: 'Hangtag', pelna: 'Hangtag'},
    {id: 'naszywka', nazwa: 'Naszywka', pelna: 'Naszywka skórzana'},
    {id: 'handmade', nazwa: 'Handmade', pelna: 'Metka handmade'},
    {id: 'naklejka', nazwa: 'Naklejka', pelna: 'Naklejka na opakowanie'}
  ];

  // wymiar widocznej części w mm [szerokość, wysokość]; zakładki i pasy do wszycia dolicza silnik
  const WYMIARY = {
    glowna: [[50, 15], [50, 20], [60, 20], [70, 25], [40, 40]],
    rozmiar: [[15, 15], [20, 15], [25, 15], [30, 20]],
    sklad: [[30, 0], [35, 0], [40, 0], [30, 80]],
    flaga: [[15, 15], [20, 12], [25, 15]],
    hangtag: [[50, 90], [55, 85], [40, 70], [60, 100], [60, 60]],
    naszywka: [[50, 30], [70, 40], [40, 40], [80, 50]],
    handmade: [[40, 15], [50, 15], [50, 20]],
    naklejka: [[40, 40], [50, 50], [60, 40], [60, 60]]
  };

  const ZLOZENIA = [
    ['plaska', 'Płaska'], ['konce', 'Końce podwinięte'], ['petelka', 'Na pół (pętelka)'], ['mitra', 'Mitra']
  ];
  const ZAKLADKA = 7; // mm: zakładka końca i pas do wszycia (standard drukarni)

  const MATERIALY = {
    tkana: {nazwa: 'Tkana', opis: 'damask: litery od 1,5 mm, kursywa od 2 mm'},
    satyna: {nazwa: 'Satyna', opis: 'nadruk na satynie, gładka i miękka'},
    bawelna: {nazwa: 'Bawełna', opis: 'nadruk na bawełnianej taśmie, matowa'},
    karton: {nazwa: 'Karton', opis: 'gładki karton 350 g'},
    kraft: {nazwa: 'Kraft', opis: 'brązowy karton z włóknami'},
    czerpany: {nazwa: 'Bawełniany', opis: 'karton bawełniany z fakturą'},
    papier: {nazwa: 'Papier', opis: 'papier samoprzylepny'},
    skora: {nazwa: 'Skóra', opis: 'skóra naturalna'},
    ekoskora: {nazwa: 'Ekoskóra', opis: 'gładka, równa barwa'},
    jacron: {nazwa: 'Jacron', opis: 'papier skóropodobny jak w dżinsach'}
  };
  const KOLORY_SKORY = {
    skora: [['#8A5530', 'Koniak'], ['#4B2D1F', 'Czekolada'], ['#C9A47C', 'Naturalna'], ['#1F1B19', 'Czarna'], ['#6E6862', 'Szara']],
    ekoskora: [['#7A4A2A', 'Brąz'], ['#2A2422', 'Czarna'], ['#D8C6AE', 'Piaskowa'], ['#7C1E2A', 'Bordo'], ['#4E5A48', 'Oliwka']],
    jacron: [['#CDB48C', 'Beżowy'], ['#8C6A48', 'Brązowy'], ['#2D2926', 'Czarny'], ['#E9E1D2', 'Kremowy'], ['#A9A39A', 'Szary']]
  };

  const SZEREGI = {
    litery: {nazwa: 'Litery', lista: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'], domyslne: ['XS', 'S', 'M', 'L', 'XL']},
    damskie: {nazwa: 'EU damskie', lista: ['32', '34', '36', '38', '40', '42', '44', '46', '48'], domyslne: ['34', '36', '38', '40', '42']},
    meskie: {nazwa: 'EU męskie', lista: ['44', '46', '48', '50', '52', '54', '56', '58'], domyslne: ['46', '48', '50', '52', '54']},
    dzieciece: {nazwa: 'Dziecięce', lista: ['92', '98', '104', '110', '116', '122', '128', '134', '140', '146', '152', '158', '164'], domyslne: ['98', '104', '110', '116', '122']},
    wlasne: {nazwa: 'Własne', lista: [], domyslne: []}
  };

  // nazwy z zał. I rozp. 1007/2011 (PL), angielska i niemiecka wersja tego samego załącznika
  const WLOKNA = [
    ['bawelna', 'bawełna', 'cotton', 'Baumwolle'],
    ['len', 'len', 'linen', 'Leinen'],
    ['konopie', 'konopie', 'hemp', 'Hanf'],
    ['jedwab', 'jedwab', 'silk', 'Seide'],
    ['welna', 'wełna', 'wool', 'Wolle'],
    ['kaszmir', 'kaszmir', 'cashmere', 'Kaschmir'],
    ['alpaka', 'alpaka', 'alpaca', 'Alpaka'],
    ['moher', 'moher', 'mohair', 'Mohair'],
    ['angora', 'angora', 'angora', 'Angora'],
    ['wiskoza', 'wiskoza', 'viscose', 'Viskose'],
    ['modal', 'modal', 'modal', 'Modal'],
    ['lyocell', 'lyocell', 'lyocell', 'Lyocell'],
    ['miedziowe', 'włókno miedziowe', 'cupro', 'Cupro'],
    ['acetat', 'acetat', 'acetate', 'Acetat'],
    ['poliester', 'poliester', 'polyester', 'Polyester'],
    ['poliamid', 'poliamid', 'polyamide', 'Polyamid'],
    ['akryl', 'akryl', 'acrylic', 'Polyacryl'],
    ['elastan', 'elastan', 'elastane', 'Elasthan'],
    ['polipropylen', 'polipropylen', 'polypropylene', 'Polypropylen'],
    ['poliuretan', 'poliuretan', 'polyurethane', 'Polyurethan'],
    ['metal', 'włókno metalizowane', 'metallised fibre', 'Metallfaser'],
    ['inne', 'inne włókna', 'other fibres', 'sonstige Fasern']
  ].map(([id, pl, en, de]) => ({id, pl, en, de}));

  const CZESCI = [
    ['wierzch', 'Wierzch', 'Outer', 'Oberstoff'],
    ['podszewka', 'Podszewka', 'Lining', 'Futter'],
    ['wypelnienie', 'Wypełnienie', 'Filling', 'Füllung'],
    ['sciagacz', 'Ściągacz', 'Rib', 'Bündchen'],
    ['wstawki', 'Wstawki', 'Trim', 'Besatz']
  ].map(([id, pl, en, de]) => ({id, pl, en, de}));

  const ZWIERZECE = {pl: 'Zawiera nietekstylne części pochodzenia zwierzęcego', en: 'Contains non-textile parts of animal origin', de: 'Enthält nichttextile Teile tierischen Ursprungs'};

  const KRAJE = [
    ['pl', 'w Polsce', 'Poland', 'Polen'],
    ['it', 'we Włoszech', 'Italy', 'Italien'],
    ['pt', 'w Portugalii', 'Portugal', 'Portugal'],
    ['es', 'w Hiszpanii', 'Spain', 'Spanien'],
    ['fr', 'we Francji', 'France', 'Frankreich'],
    ['lt', 'na Litwie', 'Lithuania', 'Litauen'],
    ['ua', 'w Ukrainie', 'Ukraine', 'Ukraine'],
    ['tr', 'w Turcji', 'Türkiye', 'Türkei'],
    ['cn', 'w Chinach', 'China', 'China'],
    ['in', 'w Indiach', 'India', 'Indien'],
    ['bd', 'w Bangladeszu', 'Bangladesh', 'Bangladesch']
  ].map(([id, pl, en, de]) => ({id, pl: 'Wyprodukowano ' + pl, en: 'Made in ' + en, de: 'Hergestellt in ' + de}));
  const KRAJ_NAZWA = {pl: 'Polska', it: 'Włochy', pt: 'Portugalia', es: 'Hiszpania', fr: 'Francja', lt: 'Litwa', ua: 'Ukraina', tr: 'Turcja', cn: 'Chiny', in: 'Indie', bd: 'Bangladesz'};

  // symbole w kolejności GINETEX: pranie, wybielanie, suszenie w bębnie, suszenie naturalne, prasowanie, czyszczenie profesjonalne
  const C = (pl, en, de) => ({pl, en, de});
  const SYMBOLE = {
    pranie: {nazwa: 'Pranie', opcje: {
      p95: C('Prać w 95°C', 'Wash at 95°C', 'Waschen bei 95°C'),
      p60: C('Prać w 60°C', 'Wash at 60°C', 'Waschen bei 60°C'),
      p60d: C('Prać w 60°C, program delikatny', 'Wash at 60°C, gentle cycle', 'Waschen bei 60°C, Schonwaschgang'),
      p40: C('Prać w 40°C', 'Wash at 40°C', 'Waschen bei 40°C'),
      p40d: C('Prać w 40°C, program delikatny', 'Wash at 40°C, gentle cycle', 'Waschen bei 40°C, Schonwaschgang'),
      p40bd: C('Prać w 40°C, program bardzo delikatny', 'Wash at 40°C, very gentle cycle', 'Waschen bei 40°C, Spezialschonwaschgang'),
      p30: C('Prać w 30°C', 'Wash at 30°C', 'Waschen bei 30°C'),
      p30d: C('Prać w 30°C, program delikatny', 'Wash at 30°C, gentle cycle', 'Waschen bei 30°C, Schonwaschgang'),
      p30bd: C('Prać w 30°C, program bardzo delikatny', 'Wash at 30°C, very gentle cycle', 'Waschen bei 30°C, Spezialschonwaschgang'),
      reczne: C('Prać ręcznie', 'Hand wash', 'Handwäsche'),
      nie: C('Nie prać', 'Do not wash', 'Nicht waschen')
    }},
    wybielanie: {nazwa: 'Wybielanie', opcje: {
      w: C('Można wybielać', 'Any bleach allowed', 'Bleichen erlaubt'),
      wt: C('Wybielać tylko środkami tlenowymi', 'Non-chlorine bleach only', 'Nur Sauerstoffbleiche'),
      wnie: C('Nie wybielać', 'Do not bleach', 'Nicht bleichen')
    }},
    suszenie: {nazwa: 'Suszenie w suszarce', opcje: {
      s2: C('Suszyć w suszarce bębnowej', 'Tumble dry', 'Trocknen im Trockner'),
      s1: C('Suszyć w suszarce w niskiej temperaturze', 'Tumble dry low', 'Trocknen im Trockner bei niedriger Temperatur'),
      snie: C('Nie suszyć w suszarce bębnowej', 'Do not tumble dry', 'Nicht im Trockner trocknen')
    }},
    naturalne: {nazwa: 'Suszenie naturalne', opcje: {
      brak: null,
      nsznur: C('Suszyć na sznurze', 'Line dry', 'Auf der Leine trocknen'),
      nocieka: C('Suszyć na sznurze bez wirowania', 'Drip line dry', 'Tropfnass aufhängen'),
      nplasko: C('Suszyć na płasko', 'Dry flat', 'Liegend trocknen'),
      nplaskoo: C('Suszyć na płasko bez wirowania', 'Drip dry flat', 'Tropfnass liegend trocknen')
    }},
    prasowanie: {nazwa: 'Prasowanie', opcje: {
      i3: C('Prasować w wysokiej temperaturze (do 200°C)', 'Iron at high temperature (max 200°C)', 'Bügeln bei hoher Temperatur (max. 200°C)'),
      i2: C('Prasować w średniej temperaturze (do 150°C)', 'Iron at medium temperature (max 150°C)', 'Bügeln bei mittlerer Temperatur (max. 150°C)'),
      i1: C('Prasować w niskiej temperaturze (do 110°C), bez pary', 'Iron at low temperature (max 110°C), no steam', 'Bügeln bei niedriger Temperatur (max. 110°C), ohne Dampf'),
      inie: C('Nie prasować', 'Do not iron', 'Nicht bügeln')
    }},
    profesjonalne: {nazwa: 'Czyszczenie chemiczne', opcje: {
      P: C('Czyszczenie chemiczne (P)', 'Professional dry clean (P)', 'Professionelle Reinigung (P)'),
      Pd: C('Łagodne czyszczenie chemiczne (P)', 'Gentle professional dry clean (P)', 'Schonende professionelle Reinigung (P)'),
      F: C('Czyszczenie chemiczne w węglowodorach (F)', 'Professional dry clean in hydrocarbons (F)', 'Professionelle Reinigung in Kohlenwasserstoffen (F)'),
      Fd: C('Łagodne czyszczenie w węglowodorach (F)', 'Gentle dry clean in hydrocarbons (F)', 'Schonende Reinigung in Kohlenwasserstoffen (F)'),
      pnie: C('Nie czyścić chemicznie', 'Do not dry clean', 'Nicht chemisch reinigen')
    }},
    mokre: {nazwa: 'Czyszczenie na mokro', opcje: {
      brak: null,
      W: C('Profesjonalne czyszczenie na mokro', 'Professional wet clean', 'Professionelle Nassreinigung'),
      Wd: C('Łagodne czyszczenie na mokro', 'Gentle professional wet clean', 'Schonende Nassreinigung'),
      Wnie: C('Nie czyścić na mokro', 'Do not wet clean', 'Keine Nassreinigung')
    }}
  };
  const CIEN = C('w cieniu', 'in the shade', 'im Schatten');
  const KOLEJNOSC = ['pranie', 'wybielanie', 'suszenie', 'naturalne', 'prasowanie', 'profesjonalne', 'mokre'];

  // gotowce: punkt wyjścia dla typowych tkanin (sprawdź zawsze na próbce)
  const GOTOWCE = {
    bawelna: {nazwa: 'Bawełna', s: {pranie: 'p40', wybielanie: 'wt', suszenie: 's1', naturalne: 'brak', prasowanie: 'i2', profesjonalne: 'P', mokre: 'brak'}, cien: false},
    dzins: {nazwa: 'Dżins', s: {pranie: 'p30', wybielanie: 'wnie', suszenie: 'snie', naturalne: 'nsznur', prasowanie: 'i2', profesjonalne: 'P', mokre: 'brak'}, cien: false},
    welna: {nazwa: 'Wełna', s: {pranie: 'p30bd', wybielanie: 'wnie', suszenie: 'snie', naturalne: 'nplasko', prasowanie: 'i1', profesjonalne: 'P', mokre: 'brak'}, cien: false},
    jedwab: {nazwa: 'Jedwab', s: {pranie: 'reczne', wybielanie: 'wnie', suszenie: 'snie', naturalne: 'nplasko', prasowanie: 'i1', profesjonalne: 'P', mokre: 'brak'}, cien: true},
    syntetyki: {nazwa: 'Syntetyki', s: {pranie: 'p40d', wybielanie: 'wt', suszenie: 's1', naturalne: 'brak', prasowanie: 'i1', profesjonalne: 'Pd', mokre: 'brak'}, cien: false},
    delikatne: {nazwa: 'Delikatne', s: {pranie: 'p30bd', wybielanie: 'wnie', suszenie: 'snie', naturalne: 'nplasko', prasowanie: 'inie', profesjonalne: 'Pd', mokre: 'brak'}, cien: false}
  };

  const HANDMADE = ['Handmade', 'Hand made in Poland', 'Ręcznie szyte', 'Uszyte ręcznie w Polsce', 'Made with love', 'Limited edition'];

  return {TYPY, WYMIARY, ZLOZENIA, ZAKLADKA, MATERIALY, KOLORY_SKORY, SZEREGI, WLOKNA, CZESCI, ZWIERZECE, KRAJE, KRAJ_NAZWA, SYMBOLE, CIEN, KOLEJNOSC, GOTOWCE, HANDMADE};
})();
