/* =====================================================================
   Pracownia — polskie nazwy kolorów w modzie (lista ręczna, ok. 160 pozycji)
   Wspólny plik dla narzędzi: kolory.html, wyzwanie.html, inne.
   Użycie:
     <script src="kolory-nazwy.js"></script>
     KoloryNazwy.lista            → [{nazwa, dop, hex, rodzina, en, fr}, …]
     KoloryNazwy.najblizszy('#D01F7A') → {nazwa:'fuksja', dop:'fuksji', hex, dE, …}
     KoloryNazwy.wKolorze(k)     → 'w kolorze fuksji'
     KoloryNazwy.hexNaOklab / oklabNaHex / hexNaOklch / oklchNaHex / deltaE
   „dop” = dopełniacz, do zwrotu „w kolorze …”. Nazwy nieodmienne (ecru,
   khaki, camel, bordo…) mają dop równy nazwie.
   HEX-y są reprezentatywne (typowa próbka w sklepach i katalogach),
   nie normą — ten sam „pudrowy róż” różni się u każdej marki.
   ===================================================================== */
(function (g) {
  'use strict';
  // [nazwa, dopełniacz, HEX, rodzina, EN, FR]
  const D = [
    // ---- róże
    ['fuksja', 'fuksji', '#D01F7A', 'róże', 'fuchsia', 'fuchsia'],
    ['pudrowy róż', 'pudrowego różu', '#E8B4BC', 'róże', 'powder pink', 'rose poudré'],
    ['brudny róż', 'brudnego różu', '#C48A92', 'róże', 'dusty pink', 'vieux rose'],
    ['pastelowy róż', 'pastelowego różu', '#F6C6D0', 'róże', 'pastel pink', 'rose pastel'],
    ['blady róż', 'bladego różu', '#F9DDE3', 'róże', 'pale pink', 'rose pâle'],
    ['cukierkowy róż', 'cukierkowego różu', '#F7A1C4', 'róże', 'candy pink', 'rose bonbon'],
    ['neonowy róż', 'neonowego różu', '#FF3E9A', 'róże', 'hot pink', 'rose fluo'],
    ['róż Barbie', 'różu Barbie', '#E0218A', 'róże', 'Barbie pink', 'rose Barbie'],
    ['róż antyczny', 'antycznego różu', '#C9919A', 'róże', 'antique rose', 'rose ancien'],
    ['róż herbaciany', 'herbacianego różu', '#E7B7A3', 'róże', 'tea rose', 'rose thé'],
    ['róż flaminga', 'różu flaminga', '#F38BA8', 'róże', 'flamingo pink', 'rose flamant'],
    ['guma balonowa', 'gumy balonowej', '#FFC1CC', 'róże', 'bubblegum', 'rose chewing-gum'],
    ['piwonia', 'piwonii', '#E86A9A', 'róże', 'peony', 'pivoine'],
    ['magnolia', 'magnolii', '#F8E4E1', 'róże', 'magnolia', 'magnolia'],
    ['malina', 'maliny', '#B3245A', 'róże', 'raspberry', 'framboise'],
    ['magenta', 'magenty', '#C4007A', 'róże', 'magenta', 'magenta'],
    ['amarant', 'amarantu', '#D52B5C', 'róże', 'amaranth', 'amarante'],
    ['arbuz', 'arbuza', '#FC6C85', 'róże', 'watermelon', 'pastèque'],
    ['wrzos', 'wrzosu', '#B28CB0', 'róże', 'heather', 'bruyère'],
    // ---- czerwienie
    ['czerwień', 'czerwieni', '#C8102E', 'czerwienie', 'red', 'rouge'],
    ['czerwień pomidorowa', 'pomidorowej czerwieni', '#E5432F', 'czerwienie', 'tomato red', 'rouge tomate'],
    ['karmin', 'karminu', '#A00028', 'czerwienie', 'carmine', 'carmin'],
    ['szkarłat', 'szkarłatu', '#B80F23', 'czerwienie', 'scarlet', 'écarlate'],
    ['rubin', 'rubinu', '#9B111E', 'czerwienie', 'ruby', 'rubis'],
    ['wiśnia', 'wiśni', '#8B0F2E', 'czerwienie', 'cherry', 'cerise'],
    ['bordo', 'bordo', '#6D0F25', 'czerwienie', 'bordeaux', 'bordeaux'],
    ['burgund', 'burgundu', '#800020', 'czerwienie', 'burgundy', 'bourgogne'],
    ['wino', 'wina', '#722F37', 'czerwienie', 'wine', 'lie-de-vin'],
    ['marsala', 'marsali', '#955251', 'czerwienie', 'marsala', 'marsala'],
    ['koral', 'koralu', '#F27A6B', 'czerwienie', 'coral', 'corail'],
    ['łosoś', 'łososia', '#F4A08A', 'czerwienie', 'salmon', 'saumon'],
    ['cegła', 'cegły', '#A5462E', 'czerwienie', 'brick', 'brique'],
    ['rdza', 'rdzy', '#A0471F', 'czerwienie', 'rust', 'rouille'],
    ['terakota', 'terakoty', '#C8623F', 'czerwienie', 'terracotta', 'terre cuite'],
    // ---- fiolety
    ['lawenda', 'lawendy', '#B9A6D6', 'fiolety', 'lavender', 'lavande'],
    ['lila', 'lila', '#C8A2C8', 'fiolety', 'lilac', 'lilas'],
    ['pastelowy fiolet', 'pastelowego fioletu', '#CDB4E0', 'fiolety', 'pastel purple', 'violet pastel'],
    ['lawendowa szarość', 'lawendowej szarości', '#A79CB4', 'fiolety', 'lavender grey', 'gris lavande'],
    ['mauve', 'mauve', '#B784A7', 'fiolety', 'mauve', 'mauve'],
    ['orchidea', 'orchidei', '#DA70D6', 'fiolety', 'orchid', 'orchidée'],
    ['ametyst', 'ametystu', '#9966CC', 'fiolety', 'amethyst', 'améthyste'],
    ['fiolet', 'fioletu', '#6A2C91', 'fiolety', 'purple', 'violet'],
    ['purpura', 'purpury', '#7B1E6B', 'fiolety', 'purple', 'pourpre'],
    ['indygo', 'indygo', '#3F2A7A', 'fiolety', 'indigo', 'indigo'],
    ['jagoda', 'jagody', '#4F3466', 'fiolety', 'blueberry', 'myrtille'],
    ['śliwka', 'śliwki', '#5E2750', 'fiolety', 'plum', 'prune'],
    ['oberżyna', 'oberżyny', '#4B1E3F', 'fiolety', 'aubergine', 'aubergine'],
    ['bakłażan', 'bakłażana', '#3D1B35', 'fiolety', 'eggplant', 'aubergine foncé'],
    // ---- błękity i granaty
    ['granat', 'granatu', '#1F2A44', 'niebieskie', 'navy', 'bleu marine'],
    ['marynarski granat', 'marynarskiego granatu', '#14213D', 'niebieskie', 'dark navy', 'marine foncé'],
    ['atrament', 'atramentu', '#232B4A', 'niebieskie', 'ink blue', 'bleu encre'],
    ['błękit', 'błękitu', '#8EC5EB', 'niebieskie', 'sky blue', 'bleu ciel'],
    ['pastelowy błękit', 'pastelowego błękitu', '#BCD4F6', 'niebieskie', 'baby blue', 'bleu layette'],
    ['pudrowy błękit', 'pudrowego błękitu', '#B0C4DE', 'niebieskie', 'powder blue', 'bleu poudré'],
    ['lodowy błękit', 'lodowego błękitu', '#D6ECF3', 'niebieskie', 'ice blue', 'bleu glacier'],
    ['gołębi błękit', 'gołębiego błękitu', '#9DB4C8', 'niebieskie', 'dusty blue', 'bleu gris'],
    ['stalowy błękit', 'stalowego błękitu', '#4682B4', 'niebieskie', 'steel blue', 'bleu acier'],
    ['błękit paryski', 'błękitu paryskiego', '#1B3F8B', 'niebieskie', 'Paris blue', 'bleu de Paris'],
    ['błękit królewski', 'królewskiego błękitu', '#2A52BE', 'niebieskie', 'royal blue', 'bleu roi'],
    ['błękit Kleina', 'błękitu Kleina', '#002FA7', 'niebieskie', 'Klein blue', 'bleu Klein'],
    ['pruski błękit', 'pruskiego błękitu', '#003153', 'niebieskie', 'Prussian blue', 'bleu de Prusse'],
    ['kobalt', 'kobaltu', '#0047AB', 'niebieskie', 'cobalt', 'bleu cobalt'],
    ['szafir', 'szafiru', '#0F52BA', 'niebieskie', 'sapphire', 'saphir'],
    ['chaber', 'chabru', '#5B7FD1', 'niebieskie', 'cornflower', 'bleuet'],
    ['lazur', 'lazuru', '#2A7FFF', 'niebieskie', 'azure', 'azur'],
    ['cyjan', 'cyjanu', '#00A6C8', 'niebieskie', 'cyan', 'cyan'],
    ['denim', 'denimu', '#4F6D8F', 'niebieskie', 'denim', 'denim'],
    ['sprany denim', 'spranego denimu', '#8FA9C7', 'niebieskie', 'washed denim', 'denim délavé'],
    ['petrol', 'petrol', '#1F5F6B', 'niebieskie', 'petrol blue', 'bleu pétrole'],
    ['turkus', 'turkusu', '#30B5B0', 'niebieskie', 'turquoise', 'turquoise'],
    ['akwamaryna', 'akwamaryny', '#7FD6CC', 'niebieskie', 'aquamarine', 'aigue-marine'],
    // ---- zielenie
    ['butelkowa zieleń', 'butelkowej zieleni', '#0B4F3C', 'zielenie', 'bottle green', 'vert bouteille'],
    ['szmaragd', 'szmaragdu', '#009B77', 'zielenie', 'emerald', 'émeraude'],
    ['jadeit', 'jadeitu', '#00A86B', 'zielenie', 'jade', 'jade'],
    ['malachit', 'malachitu', '#128A5E', 'zielenie', 'malachite', 'malachite'],
    ['morska zieleń', 'morskiej zieleni', '#2E8B7A', 'zielenie', 'sea green', 'vert d’eau foncé'],
    ['mięta', 'mięty', '#A8E6CF', 'zielenie', 'mint', 'menthe'],
    ['seledyn', 'seledynu', '#ACE1AF', 'zielenie', 'celadon', 'céladon'],
    ['pistacja', 'pistacji', '#93C572', 'zielenie', 'pistachio', 'pistache'],
    ['limonka', 'limonki', '#BFE33A', 'zielenie', 'lime', 'citron vert'],
    ['zielone jabłko', 'zielonego jabłka', '#8DB600', 'zielenie', 'apple green', 'vert pomme'],
    ['zielony groszek', 'zielonego groszku', '#87B13F', 'zielenie', 'pea green', 'vert petit pois'],
    ['trawiasta zieleń', 'trawiastej zieleni', '#4CA64C', 'zielenie', 'grass green', 'vert prairie'],
    ['leśna zieleń', 'leśnej zieleni', '#2E5E3E', 'zielenie', 'forest green', 'vert forêt'],
    ['szałwia', 'szałwii', '#9CAF88', 'zielenie', 'sage', 'sauge'],
    ['jasna szałwia', 'jasnej szałwii', '#C2D1B0', 'zielenie', 'light sage', 'sauge clair'],
    ['pastelowa zieleń', 'pastelowej zieleni', '#C6E8C4', 'zielenie', 'pastel green', 'vert pastel'],
    ['eukaliptus', 'eukaliptusa', '#7FA59A', 'zielenie', 'eucalyptus', 'eucalyptus'],
    ['oliwka', 'oliwki', '#708238', 'zielenie', 'olive', 'olive'],
    ['khaki', 'khaki', '#8A865D', 'zielenie', 'khaki', 'kaki'],
    ['mech', 'mchu', '#5E6B32', 'zielenie', 'moss', 'mousse'],
    ['zieleń wojskowa', 'wojskowej zieleni', '#4B5320', 'zielenie', 'army green', 'vert militaire'],
    ['zgniła zieleń', 'zgniłej zieleni', '#6B6B2A', 'zielenie', 'drab green', 'vert-de-gris foncé'],
    ['awokado', 'awokado', '#568203', 'zielenie', 'avocado', 'avocat'],
    // ---- żółcie i pomarańcze
    ['cytryna', 'cytryny', '#FFF44F', 'żółcie', 'lemon', 'citron'],
    ['kanarkowa żółć', 'kanarkowej żółci', '#FFE500', 'żółcie', 'canary yellow', 'jaune canari'],
    ['pastelowa żółć', 'pastelowej żółci', '#F8F1B4', 'żółcie', 'pastel yellow', 'jaune pastel'],
    ['wanilia', 'wanilii', '#F3E5AB', 'żółcie', 'vanilla', 'vanille'],
    ['masło', 'masła', '#F8E9A1', 'żółcie', 'butter', 'beurre'],
    ['słonecznik', 'słonecznika', '#FFC512', 'żółcie', 'sunflower', 'tournesol'],
    ['szafran', 'szafranu', '#F4C430', 'żółcie', 'saffron', 'safran'],
    ['musztarda', 'musztardy', '#D4A017', 'żółcie', 'mustard', 'moutarde'],
    ['kurkuma', 'kurkumy', '#E4A11B', 'żółcie', 'turmeric', 'curcuma'],
    ['miód', 'miodu', '#E0A030', 'żółcie', 'honey', 'miel'],
    ['bursztyn', 'bursztynu', '#D9902A', 'żółcie', 'amber', 'ambre'],
    ['złoto', 'złota', '#C9A13B', 'żółcie', 'gold', 'or'],
    ['ochra', 'ochry', '#CC7722', 'żółcie', 'ochre', 'ocre'],
    ['mango', 'mango', '#FFA62B', 'pomarańcze', 'mango', 'mangue'],
    ['morela', 'moreli', '#F2A65A', 'pomarańcze', 'apricot', 'abricot'],
    ['brzoskwinia', 'brzoskwini', '#F7B994', 'pomarańcze', 'peach', 'pêche'],
    ['pomarańcz', 'pomarańczu', '#F28C28', 'pomarańcze', 'orange', 'orange'],
    ['mandarynka', 'mandarynki', '#F7853B', 'pomarańcze', 'tangerine', 'mandarine'],
    ['dynia', 'dyni', '#E07B2A', 'pomarańcze', 'pumpkin', 'citrouille'],
    ['miedź', 'miedzi', '#B87333', 'pomarańcze', 'copper', 'cuivre'],
    ['cynamon', 'cynamonu', '#B5652B', 'pomarańcze', 'cinnamon', 'cannelle'],
    // ---- brązy i beże
    ['camel', 'camel', '#C19A6B', 'beże i brązy', 'camel', 'camel'],
    ['karmel', 'karmelu', '#C68E50', 'beże i brązy', 'caramel', 'caramel'],
    ['toffi', 'toffi', '#A0673C', 'beże i brązy', 'toffee', 'caramel au beurre'],
    ['biszkopt', 'biszkoptu', '#E8C9A0', 'beże i brązy', 'biscuit', 'biscuit'],
    ['beż', 'beżu', '#D9C6A5', 'beże i brązy', 'beige', 'beige'],
    ['piasek', 'piasku', '#D6C29B', 'beże i brązy', 'sand', 'sable'],
    ['pszenica', 'pszenicy', '#E8D29A', 'beże i brązy', 'wheat', 'blé'],
    ['len', 'lnu', '#E6DCC8', 'beże i brązy', 'linen', 'lin'],
    ['nude', 'nude', '#E3BC9A', 'beże i brązy', 'nude', 'nude'],
    ['szampan', 'szampana', '#F1DDCF', 'beże i brązy', 'champagne', 'champagne'],
    ['greige', 'greige', '#BEB4A7', 'beże i brązy', 'greige', 'grège'],
    ['taupe', 'taupe', '#8B7D6B', 'beże i brązy', 'taupe', 'taupe'],
    ['kawa z mlekiem', 'kawy z mlekiem', '#A67B5B', 'beże i brązy', 'café au lait', 'café au lait'],
    ['mokka', 'mokki', '#A47864', 'beże i brązy', 'mocha', 'moka'],
    ['kakao', 'kakao', '#8B5E3C', 'beże i brązy', 'cocoa', 'cacao'],
    ['orzech laskowy', 'orzecha laskowego', '#8E6B4E', 'beże i brązy', 'hazelnut', 'noisette'],
    ['tabaka', 'tabaki', '#7A5230', 'beże i brązy', 'tobacco', 'tabac'],
    ['koniak', 'koniaku', '#9A463D', 'beże i brązy', 'cognac', 'cognac'],
    ['kasztan', 'kasztanu', '#954535', 'beże i brązy', 'chestnut', 'marron'],
    ['brąz', 'brązu', '#6B4226', 'beże i brązy', 'brown', 'brun'],
    ['czekolada', 'czekolady', '#4E2A1E', 'beże i brązy', 'chocolate', 'chocolat'],
    ['espresso', 'espresso', '#3C2218', 'beże i brązy', 'espresso', 'expresso'],
    // ---- biele i kremy
    ['biel', 'bieli', '#FFFFFF', 'biele', 'white', 'blanc'],
    ['biel optyczna', 'bieli optycznej', '#FAFBFF', 'biele', 'optic white', 'blanc optique'],
    ['złamana biel', 'złamanej bieli', '#F5F1E8', 'biele', 'off-white', 'blanc cassé'],
    ['kość słoniowa', 'kości słoniowej', '#FFFFF0', 'biele', 'ivory', 'ivoire'],
    ['ecru', 'ecru', '#EDE6D3', 'biele', 'ecru', 'écru'],
    ['écru', 'écru', '#EFE5CF', 'biele', 'ecru', 'écru'],
    ['krem', 'kremu', '#FFF5DC', 'biele', 'cream', 'crème'],
    ['perła', 'perły', '#EAE0C8', 'biele', 'pearl', 'perle'],
    // ---- szarości i czernie
    ['mgła', 'mgły', '#DCDDE0', 'szarości', 'mist', 'brume'],
    ['srebro', 'srebra', '#C0C0C0', 'szarości', 'silver', 'argent'],
    ['popiel', 'popielu', '#B2B2AE', 'szarości', 'ash grey', 'gris cendré'],
    ['szary melanż', 'szarego melanżu', '#A7A7A7', 'szarości', 'grey marl', 'gris chiné'],
    ['szarość', 'szarości', '#9E9E9E', 'szarości', 'grey', 'gris'],
    ['beton', 'betonu', '#9A9893', 'szarości', 'concrete', 'gris béton'],
    ['gołębia szarość', 'gołębiej szarości', '#8E95A2', 'szarości', 'dove grey', 'gris colombe'],
    ['stal', 'stali', '#71797E', 'szarości', 'steel grey', 'gris acier'],
    ['łupek', 'łupku', '#5A6066', 'szarości', 'slate', 'ardoise'],
    ['grafit', 'grafitu', '#3B3C40', 'szarości', 'graphite', 'graphite'],
    ['antracyt', 'antracytu', '#2E3033', 'szarości', 'anthracite', 'anthracite'],
    ['onyks', 'onyksu', '#0F0F12', 'szarości', 'onyx', 'onyx'],
    ['czerń', 'czerni', '#111111', 'szarości', 'black', 'noir']
  ];

  // ---- OKLab / OKLCH (Björn Ottosson, 2020), sRGB D65
  const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const gam = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  function hexNaRgb(hex) {
    let h = String(hex).trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const rgbNaHex = rgb => '#' + rgb.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  function rgbNaOklab([r, g2, b]) {
    r = lin(r); g2 = lin(g2); b = lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g2 + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g2 + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g2 + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklabNaRgbLin([L, a, b]) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  const hexNaOklab = hex => { const c = hexNaRgb(hex); return c ? rgbNaOklab(c) : null; };
  const oklabNaHex = lab => rgbNaHex(oklabNaRgbLin(lab).map(gam));
  function hexNaOklch(hex) {
    const [L, a, b] = hexNaOklab(hex);
    const C = Math.hypot(a, b);
    let H = Math.atan2(b, a) * 180 / Math.PI; if (H < 0) H += 360;
    return [L, C, C < 1e-4 ? 0 : H];
  }
  const wGamucie = rgbL => rgbL.every(v => v >= -1e-4 && v <= 1 + 1e-4);
  // OKLCH → HEX; poza sRGB zmniejsza nasycenie (C) przy stałym L i H
  function oklchNaHex(L, C, H) {
    L = Math.min(1, Math.max(0, L));
    const lab = c => [L, c * Math.cos(H * Math.PI / 180), c * Math.sin(H * Math.PI / 180)];
    if (wGamucie(oklabNaRgbLin(lab(C)))) return oklabNaHex(lab(C));
    let lo = 0, hi = C;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (wGamucie(oklabNaRgbLin(lab(mid)))) lo = mid; else hi = mid; }
    return oklabNaHex(lab(lo));
  }
  const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  const lista = D.map(([nazwa, dop, hex, rodzina, en, fr]) => ({ nazwa, dop, hex, rodzina, en, fr, lab: hexNaOklab(hex) }));

  function najblizszy(hex, ile) {
    const lab = hexNaOklab(hex); if (!lab) return null;
    const w = lista.map(k => Object.assign({}, k, { dE: deltaE(lab, k.lab) })).sort((x, y) => x.dE - y.dE);
    return ile ? w.slice(0, ile) : w[0];
  }
  const wKolorze = k => 'w kolorze ' + k.dop;

  g.KoloryNazwy = { lista, najblizszy, wKolorze, hexNaRgb, rgbNaHex, hexNaOklab, oklabNaHex, hexNaOklch, oklchNaHex, deltaE };
})(typeof window !== 'undefined' ? window : globalThis);
