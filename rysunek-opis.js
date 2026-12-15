/* Rysunek z opisu słownego: „sukienka midi, dekolt w serek, bufiaste rękawy” → opcje RysunekCzesci.
   Dwie warstwy w jednym pliku, bez DOM w rdzeniu (działa w Node przez global.window = global i w Workerze):
   1. window.OpisRdzen: ogólny rdzeń dla dowolnego słownika (normalizacja polskiego tekstu z zachowaniem długości,
      słowa i odcinki między przecinkami, dopasowanie fraz po rdzeniu, najdłuższe najpierw, przeczenia, liczby słownie
      i cyframi). Inny słownik (Wycena, szukanie na starcie, Plan kolekcji) podaje się do OpisRdzen.slownik bez zmian tu.
   2. window.RysunekOpis: słownik części Rysunku technicznego i składanie opcji przez RysunekCzesci.popraw,
      plus treść arkusza „Z opisu” (pole, zetony, uwaga, miniatura). API w ARCHITEKTURA.md §4.17. */
(function (root) {
  'use strict';

  /* =====================================================================
     1. RDZEŃ
     ===================================================================== */
  var ASCII = {'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z'};
  // tekst → {tekst (NFC), male, ascii}: trzy napisy tej samej długości, więc pozycje z ascii wskazują w tekst
  function normalizuj(t) {
    t = typeof t === 'string' ? t : (t === null || t === undefined || typeof t === 'object' ? '' : String(t));
    if (t.normalize) t = t.normalize('NFC');
    var m = t.toLowerCase();
    if (m.length !== t.length) { // rzadkie znaki, które po zmianie wielkości mają inną długość (np. İ): znak po znaku
      m = '';
      for (var i = 0; i < t.length; i++) { var l = t.charAt(i).toLowerCase(); m += l.length === 1 ? l : t.charAt(i); }
    }
    var a = m.replace(/[^\x00-\x7f]/g, function (l) {
      var c = ASCII[l];
      if (c) return c;
      var d = l.normalize ? l.normalize('NFD').charAt(0) : l;
      return /[a-z]/.test(d) ? d : l;
    });
    return {tekst: t, male: m, ascii: a};
  }

  // słowa (litery, cyfry, „3/4”, „t-shirt”) z numerem odcinka; odcinki dzielą , . ; : ! ? nawiasy i nowe linie
  function tokeny(n) {
    var re = /[a-z0-9]+(?:[\/\-][a-z0-9]+)*/g, out = [], m, ost = 0, seg = 0;
    while ((m = re.exec(n.ascii))) {
      if (/[,.;:!?\n()]/.test(n.ascii.slice(ost, m.index))) seg++;
      out.push({s: m[0], od: m.index, do: m.index + m[0].length, seg: seg, i: out.length});
      ost = m.index + m[0].length;
    }
    return out;
  }

  var LICZ = [
    [1, /^jed(en|na|no|nym|nego|nej|nemu|nymi)$/], [2, /^(dwa|dwie|dwoch|dwu|dwoma|dwiema)$/], [3, /^trz(y|ech|ema)$/],
    [4, /^czter(y|ech|ema)$/], [5, /^piec(iu|ioma)?$/], [6, /^szesc(iu|ioma)?$/], [7, /^(siedem|siedmiu|siedmioma)$/],
    [8, /^(osiem|osmiu|osmioma)$/], [9, /^dziewiec(iu|ioma)?$/], [10, /^dziesiec(iu|ioma)?$/], [20, /^dwadziescia$|^dwudziest(u|oma)$/]
  ];
  var NASCIE = {jede: 11, dwa: 12, dwu: 12, trzy: 13, czter: 14, piet: 15, szes: 16, siedem: 17, osiem: 18, dziewiet: 19};
  // „pięć”, „dwunastoma”, „7” → liczba; inaczej null
  function liczba(s) {
    s = normalizuj(s).ascii;
    if (/^\d{1,4}$/.test(s)) return parseInt(s, 10);
    var m = /^(jede|dwa|dwu|trzy|czter|piet|szes|siedem|osiem|dziewiet)n(ascie|astu|astoma)$/.exec(s);
    if (m) return NASCIE[m[1]];
    for (var i = 0; i < LICZ.length; i++) if (LICZ[i][1].test(s)) return LICZ[i][0];
    return null;
  }

  var STOP = ('z ze w we na do i oraz a o od po przy pod nad za przez dla bardzo lekko troche mocno nieco jest ma maja sa jak ' +
    'ktory ktora ktore ktorej ktorym to ten ta te tym tej tego sie jej jego ich lub albo czy tez takze ale raczej typu styl stylu ' +
    'model fason np itp cm mm by byc moze chce chcialabym chcialbym prosze cos cala caly cale calej oraz jako u ze tak taki taka takie').split(' ');
  var LACZNIKI = {i: 1, ani: 1, oraz: 1, lub: 1, albo: 1, ani_: 1};

  // pierwsza litera wzorca słowa, jeśli jest dosłowna (do koszyków); inaczej '*'
  function pierwsza(w) {
    if (!/^[a-z0-9]/.test(w) || /^.[?*{]/.test(w)) return '*';
    var g = 0;
    for (var i = 0; i < w.length; i++) { var c = w[i]; if (c === '(') g++; else if (c === ')') g--; else if (c === '|' && !g) return '*'; }
    return w[0];
  }
  /* wpisy: [{w: ['fraza', …], neg?: true, negCel?: false, …dowolne dane}]. Fraza to słowa rozdzielone spacją;
     każde słowo to wyrażenie regularne na tekście bez polskich znaków, dopasowane od początku słowa (rdzeń),
     a z „$” na końcu całe słowo. Przeczenia („bez”, „nie ma”, „brak”, „żadnych”) rdzeń dokłada sam.
     opcje: {stop: ['słowo', …]} dokłada słowa pomijane przy liczeniu nieznanych, {bezPrzeczen: true} wyłącza przeczenia. */
  var PRZECZENIA = {w: ['bez$', 'nie ma', 'brak', 'zadn', 'nie$', 'pozbawion'], neg: true, negCel: false, typ: 'przeczenie'};
  function slownik(wpisy, o) {
    var kosze = {}, stop = {};
    if (!(o && o.bezPrzeczen)) wpisy = [PRZECZENIA].concat(wpisy);
    STOP.concat((o && o.stop) || []).forEach(function (s) { stop[s] = 1; });
    wpisy.forEach(function (wp) {
      (wp.w || []).forEach(function (f) {
        var slowa = f.split(' ').filter(Boolean);
        var fr = {wpis: wp, re: slowa.map(function (s) { return new RegExp('^(?:' + s + ')'); }), dl: slowa.length, waga: f.length};
        var k = pierwsza(slowa[0]);
        (kosze[k] = kosze[k] || []).push(fr);
      });
    });
    return {kosze: kosze, stop: stop, wpisy: wpisy};
  }

  /* tekst + słownik → {norm, tokeny, trafienia: [{wpis, i0, i1, od, do, seg, neg, negOd, liczba}], nieznane: [słowo]}.
     Najdłuższa fraza wygrywa (potem dłuższy wzorzec). Przeczenie (wpis z neg) obejmuje pierwsze trafienie,
     które może być zaprzeczone (negCel !== false), do 3 słów dalej w tym samym odcinku, i kolejne połączone „i”, „ani”, „oraz”.
     Liczba (słownie albo cyframi) do 2 słów przed trafieniem trafia do jego pola liczba. */
  function analizuj(tekst, sl) {
    var n = normalizuj(tekst), tk = tokeny(n), tr = [], uzyty = new Array(tk.length), lb = new Array(tk.length);
    for (var i = 0; i < tk.length;) {
      var naj = null, k1 = sl.kosze[tk[i].s[0]] || [], k2 = sl.kosze['*'] || [];
      for (var k = 0; k < k1.length + k2.length; k++) {
        var f = k < k1.length ? k1[k] : k2[k - k1.length];
        if (i + f.dl > tk.length || (naj && (f.dl < naj.dl || (f.dl === naj.dl && f.waga <= naj.waga)))) continue;
        var ok = true;
        for (var j = 0; j < f.dl && ok; j++) ok = tk[i + j].seg === tk[i].seg && f.re[j].test(tk[i + j].s);
        if (ok) naj = f;
      }
      if (naj) {
        var a = tk[i], b = tk[i + naj.dl - 1];
        tr.push({wpis: naj.wpis, i0: i, i1: i + naj.dl, od: a.od, do: b.do, seg: a.seg, neg: false, negOd: null, liczba: null});
        for (var u = i; u < i + naj.dl; u++) uzyty[u] = tr.length - 1;
        i += naj.dl;
      } else {
        var lz = liczba(tk[i].s);
        if (lz !== null) lb[i] = lz;
        i++;
      }
    }
    // przeczenia
    for (var p = 0; p < tr.length; p++) {
      if (!tr[p].wpis.neg) continue;
      var cel = null;
      for (var q = p + 1; q < tr.length && tr[q].seg === tr[p].seg && tr[q].i0 - tr[p].i1 <= 3; q++) {
        if (tr[q].wpis.neg) break;
        if (tr[q].wpis.negCel !== false) { cel = q; break; }
      }
      if (cel === null) continue;
      tr[cel].neg = true; tr[cel].negOd = tr[p].od;
      for (var r = cel + 1; r < tr.length && tr[r].seg === tr[cel].seg; r++) {
        var luka = tk.slice(tr[r - 1].i1, tr[r].i0);
        if (!luka.length || !luka.every(function (t) { return LACZNIKI[t.s]; }) || tr[r].wpis.negCel === false) break;
        tr[r].neg = true; tr[r].negOd = tr[r].od;
        cel = r;
      }
    }
    // liczby przed trafieniem („pięć guzików”), a gdy ich nie ma, tuż po nim („guziki 5”), jeśli nie stoją przed następnym trafieniem
    var wziete = {};
    tr.forEach(function (t) {
      for (var x = t.i0 - 1; x >= 0 && x >= t.i0 - 2 && tk[x].seg === t.seg && uzyty[x] === undefined; x--) {
        if (lb[x] !== undefined) { t.liczba = lb[x]; wziete[x] = 1; break; }
      }
    });
    tr.forEach(function (t) {
      var x = t.i1;
      if (t.liczba !== null || x >= tk.length || lb[x] === undefined || wziete[x] || tk[x].seg !== t.seg) return;
      if (x + 1 < tk.length && tk[x + 1].seg === t.seg && uzyty[x + 1] !== undefined) return;
      t.liczba = lb[x]; wziete[x] = 1;
    });
    var niez = [], byly = {};
    tk.forEach(function (t, x) {
      if (uzyty[x] !== undefined || lb[x] !== undefined || sl.stop[t.s] || t.s.length < 2 || /^\d/.test(t.s)) return;
      var s = n.male.slice(t.od, t.do);
      if (!byly[s]) { byly[s] = 1; niez.push(s); }
    });
    return {norm: n, tokeny: tk, trafienia: tr, nieznane: niez};
  }

  // najbliższe trafienie spełniające filtr w tym samym odcinku (odległość w słowach; remis: to, które stoi dalej w tekście)
  function najblizszy(t, lista, filtr) {
    var k = lista.indexOf(t), naj = null, nd = Infinity, x, d, j;
    if (k < 0) { // trafienie spoza listy: pełne przejście
      lista.forEach(function (x) {
        if (x.seg !== t.seg || !filtr(x)) return;
        var d = x.i0 >= t.i1 ? x.i0 - t.i1 : t.i0 - x.i1;
        if (d < nd || (d === nd && x.i0 > t.i0)) { naj = x; nd = d; }
      });
      return naj;
    }
    for (j = k + 1; j < lista.length && lista[j].seg === t.seg; j++) { x = lista[j]; if (filtr(x)) { naj = x; nd = x.i0 - t.i1; break; } }
    for (j = k - 1; j >= 0 && lista[j].seg === t.seg; j--) { x = lista[j]; if (filtr(x)) { d = t.i0 - x.i1; if (d < nd) naj = x; break; } }
    return naj;
  }

  root.OpisRdzen = {PRZECZENIA: PRZECZENIA, normalizuj: normalizuj, tokeny: tokeny, liczba: liczba, slownik: slownik, analizuj: analizuj, najblizszy: najblizszy, STOP: STOP};

  /* =====================================================================
     2. SŁOWNIK CZĘŚCI RYSUNKU TECHNICZNEGO
     typ: 'ubranie' {baza, ust: opcje dorozumiane}, 'temat' {t}, 'ustaw' {pole, wartosc, t?}, 'dl' {dl, ub: tylko ubranie},
          'kroj' {k}, 'miejsce' {m}, 'kieszen' {kt}, 'falbana', 'dzwon', 'wypustka', 'pomin' {nazwa, rodz, ust?, t?}, 'neutralne'
     ===================================================================== */
  var NEG = {neg: true, negCel: false};
  function U(baza, w, ust, przybl) { return {typ: 'ubranie', baza: baza, w: w, ust: ust || null, przybl: !!przybl, negCel: false}; }
  function S(pole, wartosc, w, t, przybl) { return {typ: 'ustaw', pole: pole, wartosc: wartosc, w: w, t: t || null, przybl: !!przybl}; }
  function T(t, w) { return {typ: 'temat', t: t, w: w}; }
  function DL(dl, w, ub) { return {typ: 'dl', dl: dl, w: w, ub: !!ub, negCel: false}; }
  function K(k, w) { return {typ: 'kroj', k: k, w: w, negCel: false}; }
  function P(nazwa, w, rodz, ust, t) { return {typ: 'pomin', nazwa: nazwa, w: w, rodz: rodz || 'm', ust: ust || null, t: t || 'pomin'}; }
  var NEUTRALNE = {typ: 'neutralne', negCel: false, w: [
    // kolory, tkaniny, wzory i słowa bez kształtu
    'czarn', 'bial', 'czerwon', 'niebiesk', 'granat', 'zielon', 'zolt', 'roz(ow|owa|owy|owe)', 'szar', 'bezow', 'brazow', 'fiolet', 'kremow',
    'pastel', 'kolor', 'zlot', 'srebrn', 'baweln', 'lnian', 'len$', 'weln', 'jedwab', 'kaszmir', 'wiskoz', 'poliester', 'elastan', 'dzianin',
    'dzersej', 'jersey', 'denim', 'szyfon', 'satyn', 'tiul', 'koronk', 'aksamit', 'welur', 'sztruks', 'skor', 'zamsz', 'tweed', 'flanel',
    'muslin', 'organz', 'krep', 'popelin', 'drelich', 'tkanin', 'material', 'w pask', 'w krat', 'w kwiat', 'w grosz', 'w prazk', 'w jodelk',
    'w pepitk', 'gladk', 'wzor', 'nadruk', 'damsk', 'mesk', 'dziewcz', 'letni', 'zimow', 'codzienn', 'wieczorow', 'elegan', 'casual',
    'kroj(u|em)?$', 'dol(u|em)?$', 'w talii', 'tali(a|i)$', 'rekawiczk', 'dziurk', 'jednorzedow', 'klasyczn', 'damsk', 'ubrani', 'rzecz'
  ]};
  var SLOWNIK = [
    // ubrania (ust: opcje dorozumiane, słabsze niż te napisane wprost)
    U('sukienka', ['sukien', 'sukni']),
    U('sukienka', ['sukn(ia|i|ie)$ wieczorow', 'sukien wieczorow'], {dlugosc: 'maxi'}),
    U('sukienka', ['sukien koszulow', 'sukni koszulow'], {dekolt: 'koszulowy', zapiecie: 'guziki', miejsce: 'przod'}),
    U('spodnica', ['spodnic']),
    U('spodnie', ['spodn(ie|i|iach|iami|iom)$', 'dzins', 'jeans', 'chino']),
    U('spodnie', ['spoden', 'szort'], {dlugosc: 'szorty'}),
    U('spodnie', ['bermud'], {dlugosc: 'bermudy'}),
    U('spodnie', ['rurk', 'legg?ins', 'skinny'], {nogawka: 'waskie'}, true),
    U('spodnie', ['cygaretk'], {nogawka: 'waskie', dlugosc: 'siedem'}, true),
    U('spodnie', ['palazzo'], {nogawka: 'szerokie', dlugosc: 'dlugie'}, true),
    U('spodnie', ['culott', 'kulot'], {nogawka: 'szerokie', dlugosc: 'siedem'}, true),
    U('top', ['top(y|u|ie|em|ow|ami|ach|ik|iki|ika|ikiem)?$', 'bluzk', 'bluzecz', 'body$']),
    U('top', ['crop top', 'crop-top', 'croptop'], {dlugosc: 'krotka'}),
    U('top', ['koszulk', 't-shirt', 'tshirt', 't shirt', 'tiszert', 'podkoszul'], {rekawDl: 'krotki', dekolt: 'okragly'}),
    U('top', ['tunik'], {dlugosc: 'tunika'}),
    U('top', ['bluz(a|y|e|ie|o|ami|ach)?$', 'sweter', 'swetr', 'sweterek'], {kroj: 'luzny', rekawDl: 'dlugi', mankiet: 'sciagacz'}, true),
    U('top', ['kardigan', 'kardigan'], {rekawDl: 'dlugi', zapiecie: 'guziki', dekolt: 'serek'}, true),
    U('top', ['bluzk koszulow'], {dekolt: 'koszulowy', zapiecie: 'guziki', miejsce: 'przod'}),
    U('koszula', ['koszul(a|i|e|ami|ach|om|o)?$']),
    U('zakiet', ['zakie(t|c)', 'marynark', 'blezer', 'garnitur', 'kostium']),
    U('zakiet', ['plaszcz', 'trencz'], {dlugosc: 'plaszcz'}, true),
    U('zakiet', ['kurt(k|ecz)'], {dlugosc: 'biodra'}, true),
    // tematy (do nich przypinają się przymiotniki z tego samego odcinka)
    T('rekaw', ['rekaw']), T('nogawka', ['nogaw']), T('dekolt', ['dekolt', 'podkroj szyi', 'podkroj']),
    T('kolnierz', ['kolnierz']), T('kieszen', ['kiesze', 'kieszon']), T('zapiecie', ['zapi(ec|et|n)', 'listw zapi', 'listw']),
    T('mankiet', ['mankie(t|c)']),
    // zapięcie
    S('zapiecie', 'guziki', ['guzik', 'guziczk'], 'zapiecie'),
    Object.assign(S('zapiecie', 'zamek-kryty', ['zam(ek|k)', 'zam(ek|k) blyskawicz', 'rozpor'], 'zapiecie'), {ogolne: true}),
    S('zapiecie', 'zamek-kryty', ['zam(ek|k) (u)?kryt', '(u)?kryt(y|ym)? zam(ek|k)', 'zam(ek|k) typu kryt'], 'zapiecie'),
    S('zapiecie', 'zamek-widoczny', ['zam(ek|k) (widoczn|metal|ozdob)', 'zam(ek|k) na wierzch', '(widoczn|metal|ozdob)\\w* zam(ek|k)', 'suwak'], 'zapiecie'),
    S('zapiecie', 'napy', ['nap(a|y|ach|ami|e|om)?$', 'zatrzask'], 'zapiecie'),
    S('zapiecie', 'brak', ['wciagan', 'wkladan', 'bez zapiec'], 'zapiecie'),
    // dekolt i kołnierz
    S('dekolt', 'okragly', ['okragl']), S('dekolt', 'lodka', ['lodk', 'w lodke']),
    S('dekolt', 'serek', ['serek', 'w serek', 'w szpic', 'szpic', 'v-neck', 'dekolt v$', 'w v$', 'w ksztalcie v$', 'v$']),
    S('dekolt', 'karo', ['karo$', 'kwadrat'], null), S('dekolt', 'golf', ['golf']),
    S('dekolt', 'stojka', ['stojk', 'kolnierz stojk', 'kolnierz typu stojk']),
    S('dekolt', 'koszulowy', ['koszulow', 'kolnierz koszulow', 'kolnierz (klasyczn|meski)']),
    S('dekolt', 'bebe', ['bebe', 'peter pan', 'kolnierz bebe', 'kolnierz typu bebe']),
    S('dekolt', 'klapy', ['klap', 'wylog', 'kolnierz z klap', 'kolnierz klapow', 'kolnierz szalow']),
    // rękaw
    S('rekawRodzaj', 'bufka', ['buf'], 'rekaw'), S('rekawRodzaj', 'biskupi', ['biskup'], 'rekaw'),
    S('rekawDl', 'brak', ['bezrekaw'], 'rekaw'),
    // mankiet
    S('mankiet', 'podwiniecie', ['podwini', 'wywini'], 'mankiet'), S('mankiet', 'sciagacz', ['sciagacz'], 'mankiet'),
    S('mankiet', 'koszulowy', ['mankie(t|c) koszulow'], 'mankiet'),
    // długości
    DL('krotki', ['krot(k|sz)', 'crop', 'do pasa', 'do talii']), DL('dlugi', ['dlug', 'dluzs', 'przedluz']),
    DL('34', ['3/4', 'trzy czwart', 'trzyczwart']), DL('lokiec', ['do lokci', 'za lokiec', 'do lokcia']),
    DL('mini', ['mini$', 'do polowy uda', 'do ud', 'przed kolan'], true), DL('midi', ['midi$', 'za kolan', 'do lydk', 'za lydk', 'do polowy lydk'], true),
    DL('maxi', ['maxi$', 'maksi$', 'do ziemi', 'do kost', 'do podlog', 'za kostk'], true), DL('kolano', ['do kolan', 'na kolan', 'kolan$'], true),
    DL('biodra', ['do biod', 'na biod'], true), DL('tunika', ['za biod', 'poza biod', 'ponizej biod'], true),
    DL('siedem', ['7/8', 'siedem osm'], true),
    // krój, dół, nogawka (zależnie od tego, do czego przymiotnik się odnosi)
    K('dopasowany', ['dopasowan', 'taliowan', 'obcisl', 'przylegaj', 'slim$', 'wciet']), K('prosty', ['prost(y|a|e|ego|ej|ym|ymi|ych)?$']),
    K('luzny', ['luzn', 'oversize', 'oversiz', 'obszern', 'workowat']), K('szeroki', ['szerok']), K('waski', ['wask']),
    K('olowkowy', ['olowkow']), K('trapezowy', ['trapez', 'linia a$', 'w linii a$', 'linii a$', 'litera a$', 'w ksztalcie litery a$']),
    K('rozkloszowany', ['rozklosz', 'kloszow', 'z kola$', 'z polkol']), K('rozszerzany', ['rozszerz']),
    // miejsce
    {typ: 'miejsce', m: 'przod', w: ['z przodu', 'na przodzie', 'przod$', 'z przod', 'na przod'], negCel: false},
    {typ: 'miejsce', m: 'bok', w: ['z boku', 'na boku', 'z boku$', 'po bokach', 'z bokow', 'bok$'], negCel: false},
    {typ: 'miejsce', m: 'tyl', w: ['z tylu', 'na plecach', 'tyl$', 'z tyl', 'na tyle', 'na tylu', 'w tyle', 'plecy'], negCel: false},
    // kieszenie
    S('kieszenie', 'piersiowa', ['piersiow', 'na piersi'], 'kieszen'), S('kieszenie', 'nakladane', ['nakladan', 'naszyw'], 'kieszen'),
    S('kieszenie', 'patki', ['patk', 'klapk', 'z klapk'], 'kieszen'),
    {typ: 'kieszen', kt: 'ciete', w: ['ciet', 'wpuszczan', 'boczn', 'w szwie', 'w szwach'], negCel: false},
    {typ: 'kieszen', kt: 'tylne', w: ['tyln'], negCel: false},
    {typ: 'wypustka', w: ['wypustk']},
    // detale
    S('detale', 'zaszewki', ['zaszew']), S('detale', 'ksiezniczki', ['ciec(ia|iami|iem)? (francusk|ksiezn)', 'ksiezniczk', 'francusk']),
    S('detale', 'karczek', ['karcz(ek|k)']), S('detale', 'plisy', ['plis', 'fald', 'zakladk', 'kontrafald', 'zaklad(y|ow|ami)$']),
    S('detale', 'pasek', ['pas(ek|k)', 'pasek w talii', 'szlufk']), S('detale', 'odciecie', ['odci(ec|et|n)', 'odci(ec|et|n)\\w* w talii']),
    {typ: 'falbana', w: ['falban', 'falbank']},
    {typ: 'dzwon', w: ['dzwon']},
    // znane, ale bez części (Dorysujesz je w trybie Własny)
    P('kaptur', ['kaptur']), P('rękaw raglanowy', ['raglan', 'rekaw raglan']), P('rękaw kimono', ['kimon', 'rekaw kimon']),
    P('rękaw nietoperz', ['nietoperz', 'rekaw nietoperz']), P('ramiączka', ['ramiacz'], 'mn', {rekawDl: 'brak'}),
    P('gorset', ['gorset']), P('dekolt bez ramion', ['bez ramion', 'odkryt\\w* ramion', 'off shoulder'], 'm', {rekawDl: 'brak'}),
    P('dekolt hiszpański', ['hiszpank', 'hiszpansk']), P('na jedno ramię', ['na jedno rami', 'jedno rami', 'jednego ramienia']),
    P('wysoki stan', ['wysok\\w* stan', 'wysoko w pasie', 'wysoki pas']), P('obniżona talia', ['obnizon\\w* tali', 'obnizon\\w* stan', 'niski stan', 'niskim stanem']),
    P('talia empire', ['empire', 'tali empire', 'tali w stylu empire']), P('krój kopertowy', ['kopert']),
    P('zapięcie dwurzędowe', ['dwurzedow'], 'n'), P('baskinka', ['baskin'], 'z'),
    P('rozcięcie', ['rozci(ec|et)'], 'n'), P('wiązanie', ['wiaz(an|any|ana|ane|aniem|ania)$', 'wiazan'], 'n'), P('sznurowanie', ['sznurow'], 'n'),
    P('kokarda', ['kokard'], 'z'), P('epolety', ['epolet'], 'mn'), P('asymetria', ['asymetr'], 'z'),
    P('krój syrena', ['syren']), P('krój tulipan', ['tulipan']), P('krój bombka', ['bombk']),
    P('kombinezon', ['kombinezon', 'ogrodniczk']), P('kamizelka', ['kamizel', 'bezrekawnik(?!iem)'], 'z'), P('peleryna', ['peleryn'], 'z'),
    P('cekiny', ['cekin'], 'mn'), P('aplikacja', ['aplikac'], 'z'), P('frędzle', ['fredzl'], 'mn'), P('koraliki', ['koralik'], 'mn'),
    P('haft', ['haft$', 'hafte', 'haftowan']), P('haftki', ['haftk'], 'mn'), P('marszczenie', ['marszcz'], 'n'),
    P('lamówka', ['lamow'], 'z'), P('tunel ze sznurkiem', ['tunel', 'tunel ze sznurk', 'sznurk']),
    P('nogawki dzwony', ['dzwony$ nogaw'], 'mn'),
    NEUTRALNE
  ];

  /* =====================================================================
     3. SKŁADANIE OPCJI
     ===================================================================== */
  var RC = function () { return root.RysunekCzesci; };
  var GORA = {top: 1, koszula: 1, sukienka: 1, zakiet: 1};
  var PYTANIE = 'Napisz, co to za ubranie: sukienka, spódnica, spodnie, top, koszula albo żakiet.';
  var SL = null;
  function sl() { return SL || (SL = slownik(SLOWNIK)); }

  var DL_BAZA = {
    sukienka: {krotki: 'mini', mini: 'mini', kolano: 'kolano', midi: 'midi', maxi: 'maxi', dlugi: 'maxi', biodra: 'mini'},
    top: {krotki: 'krotka', mini: 'krotka', biodra: 'biodra', tunika: 'tunika', dlugi: 'tunika', kolano: 'tunika', midi: 'tunika'},
    zakiet: {krotki: 'krotki', mini: 'krotki', biodra: 'biodra', dlugi: 'dlugi', tunika: 'dlugi', kolano: 'plaszcz', midi: 'plaszcz', maxi: 'plaszcz'},
    spodnie: {krotki: 'szorty', mini: 'szorty', kolano: 'bermudy', siedem: 'siedem', '34': 'siedem', dlugi: 'dlugie', maxi: 'dlugie'}
  };
  DL_BAZA.spodnica = DL_BAZA.sukienka; DL_BAZA.koszula = DL_BAZA.top;
  var DL_REKAW = {krotki: 'krotki', dlugi: 'dlugi', '34': 'trzyczwarte', lokiec: 'trzyczwarte'};
  var KROJ = {
    rekaw: {prosty: ['rekawRodzaj', 'prosty'], szeroki: ['rekawRodzaj', 'dzwon'], rozszerzany: ['rekawRodzaj', 'dzwon'], rozkloszowany: ['rekawRodzaj', 'dzwon']},
    spodnie: {prosty: ['nogawka', 'proste'], szeroki: ['nogawka', 'szerokie'], luzny: ['nogawka', 'szerokie'], rozszerzany: ['nogawka', 'szerokie'],
      rozkloszowany: ['nogawka', 'szerokie'], trapezowy: ['nogawka', 'szerokie'], waski: ['nogawka', 'waskie'], dopasowany: ['nogawka', 'waskie'], olowkowy: ['nogawka', 'waskie']},
    spodnica: {olowkowy: ['dol', 'olowkowa'], waski: ['dol', 'olowkowa'], dopasowany: ['dol', 'olowkowa'], prosty: ['dol', 'olowkowa'],
      trapezowy: ['dol', 'trapezowa'], rozszerzany: ['dol', 'trapezowa'], luzny: ['dol', 'trapezowa'], rozkloszowany: ['dol', 'rozkloszowana'], szeroki: ['dol', 'rozkloszowana']},
    sukienka: {dopasowany: ['kroj', 'dopasowany'], waski: ['kroj', 'dopasowany'], prosty: ['kroj', 'prosty'], luzny: ['kroj', 'luzny'], szeroki: ['kroj', 'luzny'],
      olowkowy: ['dol', 'olowkowa'], trapezowy: ['dol', 'trapezowa'], rozszerzany: ['dol', 'trapezowa'], rozkloszowany: ['dol', 'rozkloszowana']},
    gora: {dopasowany: ['kroj', 'dopasowany'], waski: ['kroj', 'dopasowany'], prosty: ['kroj', 'prosty'], luzny: ['kroj', 'luzny'], szeroki: ['kroj', 'luzny'],
      rozkloszowany: ['kroj', 'luzny'], rozszerzany: ['kroj', 'luzny'], trapezowy: ['kroj', 'luzny']}
  };
  var SKALARNE = ['kroj', 'dol', 'nogawka', 'dlugosc', 'dekolt', 'rekawDl', 'rekawRodzaj', 'mankiet', 'zapiecie', 'miejsce', 'guziki'];

  function nazwa(lista, v) { for (var i = 0; i < (lista || []).length; i++) if (lista[i][0] === v) return lista[i][1]; return String(v); }
  function mala(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  var BEZ_DETALI = {zaszewki: 'zaszewek', ksiezniczki: 'cięć francuskich', karczek: 'karczku', plisy: 'fałd i zakładek', falbany: 'falbany', pasek: 'paska', odciecie: 'odcięcia w talii'};
  var KIESZ = {piersiowa: 'Kieszeń piersiowa', nakladane: 'Kieszenie nakładane', patki: 'Kieszenie z patką', ciete: 'Kieszenie cięte, boczne', tylne: 'Kieszenie tylne'};
  function etykieta(pole, w, baza, bez) {
    var O = RC().OPCJE;
    if (pole === 'baza') return nazwa(O.baza, w);
    if (pole === 'dlugosc') return nazwa(O.dlugosc[baza], w);
    if (pole === 'dekolt') { var d = nazwa(O.dekolt, w); return /^(W |Łódka|Karo)/.test(d) ? 'Dekolt ' + mala(d) : d; }
    if (pole === 'rekawDl') return w === 'brak' ? 'Bez rękawów' : 'Rękaw ' + mala(nazwa(O.rekawDl, w));
    if (pole === 'rekawRodzaj') return 'Rękaw ' + mala(nazwa(O.rekawRodzaj, w));
    if (pole === 'kroj') return 'Krój ' + mala(nazwa(O.kroj, w));
    if (pole === 'dol') return 'Dół ' + mala(nazwa(O.dol, w));
    if (pole === 'nogawka') return 'Nogawka ' + mala(nazwa(O.nogawka, w));
    if (pole === 'mankiet') return nazwa(O.mankiet, w);
    if (pole === 'zapiecie') return nazwa(O.zapiecie, w);
    if (pole === 'miejsce') return nazwa(O.miejsce, w);
    if (pole === 'guziki') return 'Guziki: ' + w;
    if (pole === 'kieszenie') return bez ? 'Bez kieszeni' : KIESZ[w] || nazwa(O.kieszenie, w);
    if (pole === 'detale') return bez ? 'Bez ' + (BEZ_DETALI[w] || mala(nazwa(O.detale, w))) : nazwa(O.detale, w);
    return String(w);
  }

  /* parsuj(tekst, {domyslne, wylaczone}) → {opcje|null, rozpoznane, pominiete, nieznane, sprzeczne, pytanie,
       ubrania, cechy, ilosci}. domyslne: baza (napis) albo opcje; używane, gdy opis nie mówi, jakie to ubranie,
     a dla tej samej bazy jako punkt wyjścia zamiast RysunekCzesci.domyslne. wylaczone: klucze zetonów ('pole=wartosc',
     przeczenie 'pole=-wartosc'), które nie trafiają do opcji. Pozycje od/do liczone w tekst.normalize('NFC'). */
  function parsuj(tekst, ust) {
    ust = ust || {};
    var a = analizuj(tekst, sl()), tr = a.trafienia, n = a.norm, R = RC();
    var wyl = {}; (Array.isArray(ust.wylaczone) ? ust.wylaczone : []).forEach(function (k) { wyl[k] = 1; });
    var wynik = {opcje: null, rozpoznane: [], pominiete: [], nieznane: a.nieznane, sprzeczne: [], pytanie: null, ubrania: [], cechy: {}, ilosci: {}};
    function fraza(od, d) { return n.tekst.slice(od, d); }

    // 1. ubrania i baza
    var ubr = tr.filter(function (t) { return t.wpis.typ === 'ubranie' && !t.neg; });
    ubr.forEach(function (t) { wynik.ubrania.push({baza: t.wpis.baza, od: t.od, do: t.do, fraza: fraza(t.od, t.do)}); });
    var baza = ubr.length ? ubr[ubr.length - 1].wpis.baza : null, bazaT = baza ? ubr[ubr.length - 1] : null, zgad = false;
    var rozne = ubr.map(function (t) { return t.wpis.baza; }).filter(function (b, i, l) { return l.indexOf(b) === i; });
    if (rozne.length > 1) wynik.sprzeczne.push({pole: 'baza', wartosci: rozne});
    function jest(f) { return tr.some(f); }
    if (!baza) { // zgadywanie po cechach
      var gora = jest(function (t) { return !t.neg && (t.wpis.t === 'rekaw' || t.wpis.t === 'dekolt' || t.wpis.t === 'kolnierz' || t.wpis.pole === 'dekolt' || t.wpis.pole === 'rekawRodzaj'); });
      var spod = tr.filter(function (t) { return t.wpis.t === 'nogawka' || t.wpis.dl === 'siedem'; })[0];
      var dolT = tr.filter(function (t) { return t.wpis.typ === 'kroj' && /olowkowy|trapezowy|rozkloszowany/.test(t.wpis.k); })[0];
      var spDl = tr.filter(function (t) { return t.wpis.typ === 'dl' && /mini|midi|maxi|kolano/.test(t.wpis.dl); })[0];
      var klapy = tr.filter(function (t) { return t.wpis.pole === 'dekolt' && t.wpis.wartosc === 'klapy'; })[0];
      if (spod) { baza = 'spodnie'; bazaT = spod; }
      else if (klapy) { baza = 'zakiet'; bazaT = klapy; }
      else if ((dolT || spDl) && gora) { baza = 'sukienka'; bazaT = dolT || spDl; }
      else if (dolT && !gora) { baza = 'spodnica'; bazaT = dolT; }
      if (baza) zgad = true;
    }
    var dom = ust.domyslne, domBaza = typeof dom === 'string' ? dom : dom && dom.baza;
    if (!baza && domBaza && R.OPCJE.baza.some(function (b) { return b[0] === domBaza; })) baza = domBaza;

    // 2. ustawienia z siłą: 0 dorozumiane z nazwy ubrania, 1 ogólne („z kołnierzem”), 2 wprost
    var skal = {}, kiesz = [], kieszOg = null, kieszBez = null, detDod = [], detUsun = [], pomin = [];
    function ustaw(pole, w, sila, t, od, d, przybl) {
      var k = pole + '=' + w;
      if (wyl[k]) return;
      var s = skal[pole];
      if (s && s.sila > sila) return;
      if (s && s.sila === sila && s.w !== w && sila > 0) {
        var sp = wynik.sprzeczne.filter(function (x) { return x.pole === pole; })[0];
        if (!sp) wynik.sprzeczne.push(sp = {pole: pole, wartosci: [s.w]});
        if (sp.wartosci.indexOf(w) < 0) sp.wartosci.push(w);
      }
      skal[pole] = {w: w, sila: sila, t: t, od: od === undefined ? (t && t.od) : od, do: d === undefined ? (t && t.do) : d, przybl: !!przybl};
    }
    function odNeg(t) { return t.negOd !== null ? t.negOd : t.od; }
    if (bazaT && bazaT.wpis.ust) Object.keys(bazaT.wpis.ust).forEach(function (k) { ustaw(k, bazaT.wpis.ust[k], 0, bazaT); });
    var tematy = function (lista) { return function (x) { return !x.neg && lista.indexOf(x.wpis.t || (x.wpis.typ === 'ubranie' ? 'ubranie' : '')) >= 0; }; };
    var R_ = function (x) { return x.wpis.t === 'rekaw' && !x.neg; };

    tr.forEach(function (t) {
      var w = t.wpis;
      if (w.typ === 'ustaw') {
        if (t.neg) { // „bez guzików”, „bez paska”, „bez zaszewek”, „bez kieszeni nakładanych”
          if (w.pole === 'detale') { if (!wyl['detale=-' + w.wartosc]) detUsun.push({w: w.wartosc, t: t}); }
          else if (w.pole === 'zapiecie') ustaw('zapiecie', 'brak', 1, t, odNeg(t)); // „bez guzików, z zamkiem” to nie sprzeczność
          else if (w.pole === 'kieszenie') { if (!wyl['kieszenie=-']) kieszBez = t; }
          return;
        }
        if (w.pole === 'kieszenie') { if (!wyl['kieszenie=' + w.wartosc]) kiesz.push({w: w.wartosc, t: t}); }
        else if (w.pole === 'detale') { if (!wyl['detale=' + w.wartosc]) detDod.push({w: w.wartosc, t: t}); }
        else ustaw(w.pole, w.wartosc, w.ogolne ? 1 : 2, t, undefined, undefined, w.przybl);
        if (w.pole === 'zapiecie' && t.liczba !== null && (w.wartosc === 'guziki' || w.wartosc === 'napy')) {
          wynik.ilosci[w.wartosc] = t.liczba;
          if (t.liczba > 16) pomin.push({fraza: t.liczba + (w.wartosc === 'napy' ? ' nap' : ' guzików'), powod: 'za-duzo', od: t.od, do: t.do});
          ustaw('guziki', Math.min(16, Math.max(0, t.liczba)), 2, t);
        }
      } else if (w.typ === 'temat') {
        if (t.neg) {
          if (w.t === 'rekaw') ustaw('rekawDl', 'brak', 2, t, odNeg(t));
          else if (w.t === 'kieszen') { if (!wyl['kieszenie=-']) kieszBez = t; }
          else if (w.t === 'zapiecie') ustaw('zapiecie', 'brak', 2, t, odNeg(t));
          else if (w.t === 'mankiet') ustaw('mankiet', 'brak', 2, t, odNeg(t));
          else if (w.t === 'kolnierz') ustaw('dekolt', 'okragly', 2, t, odNeg(t));
          return;
        }
        if (w.t === 'kieszen') { if (!kieszOg) kieszOg = t; if (t.liczba !== null) wynik.ilosci.kieszenie = t.liczba; }
        if (w.t === 'kolnierz') ustaw('dekolt', baza === 'zakiet' ? 'klapy' : 'koszulowy', 1, t);
        if (w.t === 'mankiet') ustaw('mankiet', 'koszulowy', 1, t);
      } else if (w.typ === 'dl') {
        var cel = najblizszy(t, tr, function (x) { return !x.neg && (x.wpis.typ === 'ubranie' || (!w.ub && (R_(x) || x.wpis.t === 'nogawka'))); });
        var doRek = cel ? R_(cel) : (!w.ub && (w.dl === '34' || w.dl === 'lokiec') && baza !== 'spodnie');
        if (doRek) { if (DL_REKAW[w.dl]) ustaw('rekawDl', DL_REKAW[w.dl], 2, t); }
        else if (baza && DL_BAZA[baza][w.dl]) ustaw('dlugosc', DL_BAZA[baza][w.dl], 2, t);
      } else if (w.typ === 'kroj') {
        var c2 = najblizszy(t, tr, tematy(['rekaw', 'nogawka', 'ubranie']));
        var tab = c2 && c2.wpis.t === 'rekaw' ? KROJ.rekaw : c2 && c2.wpis.t === 'nogawka' ? KROJ.spodnie :
          baza === 'spodnie' || baza === 'spodnica' || baza === 'sukienka' ? KROJ[baza] : baza ? KROJ.gora : null;
        var u = tab && tab[w.k];
        if (u) ustaw(u[0], u[1], 2, t);
      } else if (w.typ === 'miejsce') {
        var c3 = najblizszy(t, tr, function (x) { return !x.neg && (x.wpis.t === 'zapiecie' || x.wpis.t === 'kieszen' || x.wpis.typ === 'pomin' || x.wpis.t === 'dekolt' || x.wpis.t === 'rekaw'); });
        if (!c3 && jest(function (x) { return x.wpis.t === 'zapiecie' && !x.neg; })) c3 = {wpis: {t: 'zapiecie'}};
        if (!c3) return;
        if (c3.wpis.t === 'zapiecie' && w.m !== 'bok') ustaw('miejsce', w.m, 2, t);
        else if (c3.wpis.t === 'kieszen' && w.m === 'tyl') { if (!wyl['kieszenie=tylne']) kiesz.push({w: 'tylne', t: t}); }
        else if (c3.wpis.typ === 'pomin') c3.miejsce = t;
      } else if (w.typ === 'kieszen') {
        var c4 = najblizszy(t, tr, function (x) { return x.wpis.t === 'kieszen'; });
        if (c4 && !c4.neg && !wyl['kieszenie=' + w.kt]) kiesz.push({w: w.kt, t: t});
      } else if (w.typ === 'wypustka') {
        if (najblizszy(t, tr, function (x) { return x.wpis.t === 'kieszen'; })) { if (!t.neg && !wyl['kieszenie=patki']) kiesz.push({w: 'patki', t: t, przybl: true}); }
        else if (!t.neg) pomin.push({fraza: 'wypustka', powod: 'brak-czesci', rodz: 'z', od: t.od, do: t.do});
      } else if (w.typ === 'falbana') {
        var c5 = najblizszy(t, tr, function (x) { return x.wpis.t === 'rekaw' || x.wpis.t === 'mankiet'; });
        if (!c5 && /^falbank/.test(n.ascii.slice(t.od, t.do)) && jest(function (x) { return R_(x) || x.wpis.t === 'mankiet'; })) c5 = true;
        if (c5) { if (!t.neg) ustaw('mankiet', 'falbanka', 2, t); else ustaw('mankiet', 'brak', 2, t, odNeg(t)); }
        else if (t.neg) detUsun.push({w: 'falbany', t: t});
        else if (!wyl['detale=falbany']) detDod.push({w: 'falbany', t: t});
      } else if (w.typ === 'dzwon') {
        var c6 = najblizszy(t, tr, R_);
        if (c6 || (baza !== 'spodnie' && jest(R_))) ustaw('rekawRodzaj', 'dzwon', 2, t);
        else if (!t.neg) pomin.push({fraza: 'nogawki dzwony', powod: 'brak-czesci', rodz: 'mn', od: t.od, do: t.do});
      } else if (w.typ === 'pomin' && !t.neg) {
        pomin.push({fraza: w.nazwa, powod: 'brak-czesci', rodz: w.rodz, od: t.od, do: t.do, t: t});
        if (w.ust) Object.keys(w.ust).forEach(function (k) { ustaw(k, w.ust[k], 1, t, undefined, undefined, true); });
      }
    });
    // przy pominiętym zostaje słowo miejsca z opisu: „rozcięcie z tyłu”
    pomin.forEach(function (p) {
      if (p.t && p.t.miejsce) { p.fraza += ' ' + fraza(p.t.miejsce.od, p.t.miejsce.do).toLowerCase(); p.do = Math.max(p.do, p.t.miejsce.do); }
      delete p.t;
    });
    // zapięcie na guziki z liczbą, ale bez słowa „guziki” jako zapięcia nie ma; guziki bez zapięcia wprost: zapięcie na guziki
    if (!baza) {
      wynik.pominiete = pomin;
      wynik.pytanie = a.tokeny.length ? PYTANIE : null;
      wynik.cechy = cechy(skal, kiesz, detDod, null);
      return wynik;
    }

    // 3. opcje
    var o = dom && typeof dom === 'object' && dom.baza === baza ? R.popraw(dom) : R.domyslne(baza);
    o = JSON.parse(JSON.stringify(o));
    SKALARNE.forEach(function (k) { if (skal[k]) o[k] = skal[k].w; });
    if (skal.guziki && !skal.zapiecie) o.zapiecie = 'guziki';
    var kw = kiesz.map(function (k) { return k.w; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
    if (kieszBez) o.kieszenie = [];
    else if (kw.length) o.kieszenie = kw;
    else if (kieszOg && !o.kieszenie.length && !wyl['kieszenie=' + (GORA[baza] && baza !== 'sukienka' ? 'nakladane' : 'ciete')]) {
      var og = GORA[baza] && baza !== 'sukienka' ? 'nakladane' : 'ciete';
      o.kieszenie = [og]; kiesz.push({w: og, t: kieszOg, ogolne: true});
    }
    detDod.forEach(function (d) { if (o.detale.indexOf(d.w) < 0) o.detale.push(d.w); });
    detUsun.forEach(function (d) { o.detale = o.detale.filter(function (v) { return v !== d.w; }); });
    var p = R.popraw(o), dost = R.dostepne(p);

    // 4. rozpoznane (to, co poszło do rysunku), reszta do pominiętych
    var roz = [];
    function dodaj(pole, w, od, d, extra) {
      var r = {od: od, do: d, fraza: fraza(od, d), pole: pole, wartosc: w, etykieta: etykieta(pole, w, baza, extra && extra.bez)};
      if (extra) Object.keys(extra).forEach(function (k) { if (extra[k]) r[k] = extra[k]; });
      roz.push(r);
    }
    if (bazaT) dodaj('baza', baza, bazaT.od, bazaT.do, {zgadniete: zgad, przybl: bazaT.wpis.przybl});
    var POLE_DOST = {kroj: 'kroj', dol: 'dol', nogawka: 'nogawka', dekolt: 'dekolt', rekawDl: 'rekaw', rekawRodzaj: 'rekaw', mankiet: 'mankiet'};
    SKALARNE.forEach(function (k) {
      var s = skal[k];
      if (!s || s.sila === 0 || !s.t) return;
      var pole = POLE_DOST[k];
      if (pole && !dost[pole]) {
        if (s.w !== 'brak') pomin.push({fraza: mala(etykieta(k, s.w, baza)), powod: 'nie-pasuje', od: s.od, do: s.do});
        return;
      }
      dodaj(k, s.w, s.od, s.do, {przybl: s.przybl, bez: s.w === 'brak' && s.t.neg});
    });
    if (kieszBez) dodaj('kieszenie', null, odNeg(kieszBez), kieszBez.do, {bez: true});
    else kiesz.forEach(function (k, i, l) {
      if (l.findIndex(function (x) { return x.w === k.w; }) !== i) return;
      if (p.kieszenie.indexOf(k.w) >= 0) dodaj('kieszenie', k.w, k.t.od, k.t.do, {przybl: k.przybl, ogolne: k.ogolne});
      else pomin.push({fraza: mala(etykieta('kieszenie', k.w, baza)), powod: 'nie-pasuje', od: k.t.od, do: k.t.do});
    });
    detDod.forEach(function (d) {
      if (p.detale.indexOf(d.w) >= 0) dodaj('detale', d.w, d.t.od, d.t.do);
      else if (!detUsun.some(function (x) { return x.w === d.w; })) pomin.push({fraza: mala(etykieta('detale', d.w, baza)), powod: 'nie-pasuje', od: d.t.od, do: d.t.do});
    });
    detUsun.forEach(function (d) { dodaj('detale', d.w, odNeg(d.t), d.t.do, {bez: true}); });
    roz.sort(function (x, y) { return x.od - y.od; });
    roz.forEach(function (r) { r.klucz = r.pole + '=' + (r.bez && (r.pole === 'detale' || r.pole === 'kieszenie') ? '-' + (r.wartosc || '') : r.wartosc); });
    // wyłączone zetony zostają na liście (żeby dało się je włączyć), z wyl: true
    Object.keys(wyl).forEach(function (k) {
      var m = /^([a-zA-Z]+)=(-?)(.*)$/.exec(k);
      if (!m || roz.some(function (r) { return r.klucz === k; })) return;
      var oryg = parsuj(tekst, {domyslne: ust.domyslne}).rozpoznane.filter(function (r) { return r.klucz === k; })[0];
      if (oryg) { oryg.wyl = true; roz.push(oryg); }
    });
    roz.sort(function (x, y) { return x.od - y.od; });
    wynik.opcje = p;
    wynik.rozpoznane = roz;
    wynik.pominiete = pomin;
    wynik.cechy = cechy(skal, kiesz, detDod, p);
    if (zgad || !bazaT) wynik.cechy.zgadniete = true;
    return wynik;
  }

  // surowe cechy dla innych narzędzi (Wycena, Plan kolekcji): wartości z opisu przed poprawieniem, plus zapięcie wprost
  function cechy(skal, kiesz, detDod, p) {
    var c = {};
    Object.keys(skal).forEach(function (k) { if (skal[k].sila > 0) c[k] = skal[k].w; });
    if (p) c.baza = p.baza;
    var z = skal.zapiecie && skal.zapiecie.w;
    if (z === 'guziki') c.guziki = skal.guziki ? skal.guziki.w : true;
    else if (skal.guziki) c.guziki = skal.guziki.w;
    if (z === 'napy') c.napy = skal.guziki ? skal.guziki.w : true;
    if (z === 'zamek-kryty' || z === 'zamek-widoczny') { c.zamek = z === 'zamek-kryty' ? 'kryty' : 'widoczny'; c.suwak = true; }
    if (kiesz.length) c.kieszenie = kiesz.map(function (k) { return k.w; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
    if (detDod.length) c.detale = detDod.map(function (d) { return d.w; });
    return c;
  }

  /* =====================================================================
     4. TREŚĆ ARKUSZA „Z OPISU” (M3)
     ===================================================================== */
  var STYL = '.opis-pole textarea{width:100%;min-height:96px;box-sizing:border-box;font:400 var(--t-m)/1.4 var(--tekstowy);resize:vertical}' +
    '.opis-wynik{display:grid;grid-template-columns:minmax(0,1fr) 132px;gap:var(--o-4);align-items:start}' +
    '.opis-wynik .podglad-mini{width:132px;aspect-ratio:3/4;background:#fff;border:1px solid var(--rama);border-radius:var(--r-male);overflow:hidden}' +
    '.opis-wynik .podglad-mini svg{display:block;width:100%;height:100%}' +
    '.opis-wynik .podglad-mini:empty{background:transparent;border-style:dashed}' +
    '.opis-wynik h3{margin:0 0 var(--o-2);font:600 var(--t-xs)/1.3 var(--tekstowy);color:var(--tekst-2)}' +
    '.opis-wynik .zetony{display:flex;flex-wrap:wrap;gap:0 var(--o-2);align-items:center}.opis-wynik span.zeton{margin:5px 0}' +
    '.opis-wynik .uwaga{margin:var(--o-3) 0 0}.opis-wynik .male{margin:var(--o-3) 0 0}' +
    '.opis-wynik .zeton[aria-pressed="false"]{color:var(--tekst-2)}';
  function wstawStyl(doc) {
    if (doc.getElementById('rysunek-opis-styl')) return;
    var s = doc.createElement('style'); s.id = 'rysunek-opis-styl'; s.textContent = STYL;
    (doc.head || doc.documentElement).appendChild(s);
  }
  var GRUPY = {rekawDl: 'rekaw', rekawRodzaj: 'rekaw', zapiecie: 'zapiecie', miejsce: 'zapiecie', guziki: 'zapiecie'};
  // zetony: rękaw i zapięcie w jednym („Rękaw bufka, krótki”, „Guziki z przodu”), reszta osobno
  function zetony(w) {
    var O = RC().OPCJE, o = w.opcje, gr = [], idx = {};
    w.rozpoznane.forEach(function (r) {
      var g = GRUPY[r.pole] || r.klucz;
      if (!(g in idx)) { idx[g] = gr.length; gr.push({klucze: [], roz: [], wyl: true, baza: r.pole === 'baza'}); }
      var z = gr[idx[g]]; z.klucze.push(r.klucz); z.roz.push(r); if (!r.wyl) z.wyl = false;
    });
    gr.forEach(function (z) {
      var pola = {}; z.roz.forEach(function (r) { pola[r.pole] = r; });
      if (pola.rekawRodzaj || (pola.rekawDl && pola.rekawDl.wartosc !== 'brak')) {
        var rr = pola.rekawRodzaj ? pola.rekawRodzaj.wartosc : o && o.rekawRodzaj, dl = pola.rekawDl ? pola.rekawDl.wartosc : o && o.rekawDl;
        z.tekst = 'Rękaw ' + (pola.rekawRodzaj ? mala(nazwa(O.rekawRodzaj, rr)) + (dl && dl !== 'brak' ? ', ' + mala(nazwa(O.rekawDl, dl)) : '') : mala(nazwa(O.rekawDl, dl)));
      } else if (pola.zapiecie || pola.guziki || pola.miejsce) {
        var zp = pola.zapiecie ? pola.zapiecie.wartosc : o && o.zapiecie;
        z.tekst = (pola.zapiecie || !pola.guziki ? nazwa(O.zapiecie, zp) : 'Guziki') + (pola.guziki ? ' (' + pola.guziki.wartosc + ')' : '') + (pola.miejsce ? ' ' + mala(nazwa(O.miejsce, pola.miejsce.wartosc)) : '');
      } else z.tekst = z.roz.map(function (r) { return r.etykieta; }).join(', ');
    });
    return gr.filter(function (z) { return z.baza; }).concat(gr.filter(function (z) { return !z.baza; }));
  }
  function zaimek(p) { return p.length > 1 ? 'je' : ({m: 'go', z: 'ją', n: 'je', mn: 'je'})[p[0].rodz || 'm'] || 'je'; }
  function lista(t) { return t.length > 1 ? t.slice(0, -1).join(', ') + ' i ' + t[t.length - 1] : t[0]; }

  /* wypelnij(trescEl, {podglad(opcje) → svg (napis albo element), onZmiana({opcje, gotowe, wynik}), tekst, domyslne})
     → {tekst(), ustawTekst(t), wynik(), zniszcz()}. Przycisk „Utwórz” jest w arkuszu strony (gotowe = są opcje). */
  function wypelnij(el, o) {
    o = o || {};
    var doc = el.ownerDocument; wstawStyl(doc);
    var wyl = [], ost = null, czas = 0;
    el.innerHTML = '';
    function E(tag, kl, tekst) { var x = doc.createElement(tag); if (kl) x.className = kl; if (tekst !== undefined) x.textContent = tekst; return x; }
    var pole = E('label', 'pole opis-pole'), pt = E('span', '', 'Opisz ubranie'), ta = E('textarea');
    ta.rows = 3; ta.maxLength = 5000; ta.spellcheck = true; ta.setAttribute('autocapitalize', 'off');
    ta.placeholder = 'np. sukienka midi, dekolt w serek, bufiaste rękawy, kieszenie cięte';
    pole.appendChild(pt); pole.appendChild(ta);
    var wyn = E('div', 'opis-wynik'), lewa = E('div'), h = E('h3', '', 'Rozpoznane części'), zet = E('div', 'zetony'), uw = E('div', 'uwaga'), mal = E('p', 'male');
    zet.setAttribute('role', 'group'); zet.setAttribute('aria-label', 'Rozpoznane części');
    var mini = E('div', 'podglad-mini'); mini.setAttribute('role', 'img');
    lewa.appendChild(h); lewa.appendChild(zet); lewa.appendChild(uw); lewa.appendChild(mal);
    wyn.appendChild(lewa); wyn.appendChild(mini);
    el.appendChild(pole); el.appendChild(wyn);
    if (o.tekst) ta.value = String(o.tekst).slice(0, 5000);

    function rysuj() {
      var t = ta.value, w = parsuj(t, {domyslne: o.domyslne, wylaczone: wyl});
      ost = w;
      zet.innerHTML = '';
      var gr = zetony(w);
      gr.forEach(function (z) {
        var b;
        if (z.baza) { b = E('span', 'zeton on', z.tekst); }
        else {
          b = E('button', 'zeton', z.tekst); b.type = 'button'; b.setAttribute('aria-pressed', z.wyl ? 'false' : 'true');
          b.addEventListener('click', function () {
            if (z.wyl) wyl = wyl.filter(function (k) { return z.klucze.indexOf(k) < 0; });
            else z.klucze.forEach(function (k) { if (wyl.indexOf(k) < 0) wyl.push(k); });
            rysuj();
          });
        }
        zet.appendChild(b);
      });
      h.hidden = !gr.length;
      // uwaga: pytanie o ubranie albo części spoza listy
      var brak = w.pominiete.filter(function (p) { return p.powod === 'brak-czesci'; }), niep = w.pominiete.filter(function (p) { return p.powod === 'nie-pasuje'; });
      var u = [];
      if (w.pytanie) u.push(w.pytanie);
      if (brak.length) u.push('Nie ma tego w częściach: ' + brak.map(function (p) { return p.fraza; }).join(', ') + '. Dorysujesz ' + zaimek(brak) + ' w trybie Własny.');
      if (niep.length && w.opcje) u.push('Do tego ubrania części nie pasują: ' + niep.map(function (p) { return p.fraza; }).join(', ') + '.');
      uw.textContent = u.join(' '); uw.hidden = !u.length;
      // notka: jak działa, sprzeczności, domyślny rękaw, za dużo guzików, nieznane słowa
      var m = [];
      if (!t.trim()) m.push('Napisz rodzaj ubrania i jego części: długość, dekolt, rękawy, kieszenie, zapięcie.');
      else {
        if (gr.some(function (z) { return !z.baza; })) m.push('Dotknij części, żeby jej nie dodawać.');
        var rr = w.rozpoznane.some(function (r) { return r.pole === 'rekawRodzaj' && !r.wyl; }), rd = w.rozpoznane.some(function (r) { return r.pole === 'rekawDl'; });
        if (w.opcje && rr && !rd) m.push('Rękaw bez długości w opisie dostaje ' + mala(nazwa(RC().OPCJE.rekawDl, w.opcje.rekawDl)) + '.');
        w.sprzeczne.forEach(function (s) {
          var et = s.wartosci.map(function (v) { return s.pole === 'baza' ? mala(nazwa(RC().OPCJE.baza, v)) : mala(etykieta(s.pole, v, w.opcje ? w.opcje.baza : 'top')); });
          m.push('Opis podaje ' + lista(et) + '. Rysunek bierze ostatnie: ' + et[et.length - 1] + '.');
        });
        if (w.pominiete.some(function (p) { return p.powod === 'za-duzo'; })) m.push('Najwięcej 16 guzików.');
        if (w.nieznane.length) m.push('Nie rozpoznano: ' + w.nieznane.slice(0, 6).join(', ') + (w.nieznane.length > 6 ? ' i innych' : '') + '.');
      }
      mal.textContent = m.join(' ');
      mal.hidden = !m.length;
      // miniatura
      mini.innerHTML = '';
      if (w.opcje && o.podglad) {
        var s = o.podglad(w.opcje);
        if (typeof s === 'string') mini.innerHTML = s; else if (s && s.nodeType) mini.appendChild(s);
        mini.setAttribute('aria-label', 'Podgląd: ' + RC().opis(w.opcje));
      } else mini.setAttribute('aria-label', 'Podgląd pojawi się, gdy opis powie, jakie to ubranie');
      if (o.onZmiana) o.onZmiana({opcje: w.opcje, gotowe: !!w.opcje, wynik: w});
    }
    function naWpis() { clearTimeout(czas); czas = setTimeout(function () { wyl = []; rysuj(); }, 120); }
    ta.addEventListener('input', naWpis);
    rysuj();
    return {
      tekst: function () { return ta.value; },
      ustawTekst: function (t) { ta.value = String(t || '').slice(0, 5000); wyl = []; rysuj(); },
      wynik: function () { return ost; },
      pole: ta,
      zniszcz: function () { clearTimeout(czas); ta.removeEventListener('input', naWpis); el.innerHTML = ''; }
    };
  }

  root.RysunekOpis = {parsuj: parsuj, wypelnij: wypelnij, SLOWNIK: SLOWNIK, PYTANIE: PYTANIE, zetony: zetony};
})(typeof window !== 'undefined' ? window : this);
