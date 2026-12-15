/* =====================================================================
   Pracownia: edytor ścieżek „Własny” (window.RysunekWlasny)
   Rysowanie flatu Pencilem i palcem na modelu ścieżek z flat-sciezki.js (window.FlatSciezki).
   Wygląd: rysunek-wlasny.css (klasy rw-*), makiety M2 i M5 planu „Rysunek własny”.

     RysunekWlasny.zamontuj(scenaEl, inspektorEl, opcje) → uchwyt
       scenaEl      tafla płótna (position:relative); moduł dokłada w niej kartkę, SVG, nakładkę kreski,
                    pasek narzędzi, Cofnij/Ponów i notkę pustego stanu
       inspektorEl  panel, którego treść moduł buduje sam (sekcje .in-sekcja)
       opcje (wszystko poza rysunkiem ma wartości domyślne = Rysunek techniczny):
         rysunek        Rysunek (model z FlatSciezki), wymagany
         strona         'przod' | 'tyl' (domyślnie 'przod')
         onZmiana(r, podpis)   każdy krok historii (także cofnięcie i ponowienie)
         onZaznaczenie(z)      {id, i} | {id} | null
         narzedzia      kolejność i widoczność: domyślnie zaznacz, olowek, krzywa, zaszewka (ukryte), okucie (ukryte), gumka
         style          rodzaje linii w inspektorze: [{styl, nazwa, opis}] (domyślnie 7 z planu)
         lustro         'pionowa' | 'pozioma' | 'obie' | 'brak' albo oś silnika ({typ: 'pion', x} i reszta z FlatSciezki.utworz);
                        domyślnie oś z silnika (rysunek techniczny: pionowa x = 1240); inna oś bez własnego silnika
                        tworzy go przez FlatSciezki.utworz({os, szer, wys}) z granic płótna
         granice        {w, h} płótna w jego jednostkach (domyślnie A4 300 dpi: 2480 × 3508)
         tlo(strona, r) → {svg: '<path…>'} | {obraz: url, x, y, w, h} | null  (domyślnie sylwetka z RysunekCzesci, gdy r.croquis)
         linie          linie pomocnicze do przyciągania [{y, nazwa}] (domyślnie ramiona, talia, biodra, kolano sylwetki)
         margines       {g, d, l, p} w px ekranu przy „całości” (miejsce na pasek i przełączniki strony)
         silnik         obiekt z API FlatSciezki (domyślnie window.FlatSciezki)
         styleRysunku   STYL z rysunek-techniczny-czesci.js (domyślnie RysunekCzesci.STYL)
         teksty         {pustyTytul, pustyOpis}
       uchwyt: {ustaw(r), strona(s), narzedzie(n), styl(s), lustro(bool), cofnij(), ponow(), przybliz('calosc'|z), zniszcz(), stan()}
         ustaw(r): ten sam rysunek (to samo id) = krok historii „Zmiana”; inny rysunek = nowa historia.

   Gesty (funkcja gestyPlotna niżej, bez stanu edytora; do przeniesienia do dotyk.js):
     rysik rysuje i edytuje bieżącym narzędziem; palec: jeden przesuwa kartkę, gdy na urządzeniu użyto rysika
     (bez rysika jeden palec rysuje), dwa przybliżają (0,25–8×) i przesuwają, stuknięcie dwoma cofa, trzema ponawia
     (Dotyk.chron), ⌘Z / ⇧⌘Z (Dotyk.skroty). Kreska na żywo na płótnie wielkości okna z getCoalescedEvents.
   ===================================================================== */
(function (g) {
  'use strict';

  const STYLE_DOMYSLNE = [
    {styl: 'kontur', nazwa: 'Kontur', opis: 'krawędź ubrania'},
    {styl: 'szew', nazwa: 'Szew', opis: 'cięcie, karczek'},
    {styl: 'steb', nazwa: 'Przeszycie', opis: 'stębnówka'},
    {styl: 'steb2', nazwa: 'Podwójne przeszycie', opis: 'dwie igły'},
    {styl: 'falda', nazwa: 'Fałda', opis: 'zaginanie, plisa'},
    {styl: 'marszczenie', nazwa: 'Marszczenie', opis: 'kreski wzdłuż linii'},
    {styl: 'pomocnicza', nazwa: 'Pomocnicza', opis: 'oś, znaczniki'}
  ];
  const NAZWY_STYLU = {krawedz: 'krawędź', detal: 'detal', detalLinia: 'detal', detalCienki: 'detal', detalSteb: 'przeszycie detalu', pelny: 'detal'};
  const NARZEDZIA = {
    zaznacz: {nazwa: 'Zaznacz', ik: '<path d="M6 3l12 9-5.5 1.2L15 20l-2.6 1-2.4-6.6L6 18z"/>'},
    olowek: {nazwa: 'Ołówek', ik: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'},
    krzywa: {nazwa: 'Krzywa', ik: '<path d="M12 3l5 8-5 10-5-10z"/><circle cx="12" cy="12" r="1.6"/><path d="M12 3v7"/>'},
    zaszewka: {nazwa: 'Zaszewka', ik: '<path d="M7 4l5 16 5-16"/><path d="M5 4h14" stroke-dasharray="2.5 2.5"/>'},
    okucie: {nazwa: 'Okucie', ik: '<circle cx="12" cy="12" r="7"/><circle cx="10" cy="10" r=".9"/><circle cx="14" cy="10" r=".9"/><circle cx="10" cy="14" r=".9"/><circle cx="14" cy="14" r=".9"/>'},
    gumka: {nazwa: 'Gumka', ik: '<path d="M9 20h11"/><path d="M4 15l9-9 6 6-8 8H8z"/><path d="M8.5 10.5l6 6"/>'}
  };
  const NARZEDZIA_DOMYSLNE = [{id: 'zaznacz'}, {id: 'olowek'}, {id: 'krzywa'}, {id: 'zaszewka', ukryte: true}, {id: 'okucie', ukryte: true}, {id: 'gumka'}];
  const IK_LUSTRO = '<path d="M12 3v18" stroke-dasharray="2.5 2"/><path d="M9 6L4 12l5 6z"/><path d="M15 6l5 6-5 6z"/>';
  const IK_COFNIJ = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
  const IK_PONOW = '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>';
  // linie sylwetki 9 głów z rysunek-techniczny-czesci.js (CROQUIS_Z, CROQUIS_D): ramiona, talia, biodra, kolano
  const LINIE_DOMYSLNE = [{y: 690, nazwa: 'Ramiona'}, {y: 1180, nazwa: 'Talia'}, {y: 1440, nazwa: 'Biodra'}, {y: 2260, nazwa: 'Kolano'}];
  const CEL = 22;          // promień trafienia w px ekranu (cel 44 px)
  const PRZYC = 12;        // tolerancja przyciągania w px ekranu
  const PUNKT = 11;        // bok punktu w px ekranu
  const ZOOM = [0.25, 8];
  const PRZYTRZYMAJ = 450; // ms bez ruchu na końcu kreski: prostowanie
  const ns = 'http://www.w3.org/2000/svg';

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const f1 = (v) => Math.round(v * 100) / 100;
  const ik = (tresc, kl) => '<svg class="piktogram' + (kl ? ' ' + kl : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + tresc + '</svg>';
  const plotno = () => (g.Kolor && g.Kolor.plotno ? g.Kolor.plotno() : {linia: '#FF2E93', jasny: '#FFB0D3', fuksja: '#D6006E'});

  /* ---------------------------------------------------------------------
     gestyPlotna(el, o): rysik, palec i mysz na powierzchni rysowania. Bez stanu edytora, więc może przejść do dotyk.js.
       o.rysuje(ev) → bool       czy ten wskaźnik rysuje (domyślnie: rysik i mysz zawsze, palec tylko bez rysika na urządzeniu)
       o.start(ev) / o.ruch(ev, probki[]) / o.koniec(ev) / o.anuluj()   kreska jednego wskaźnika
       o.przesun(dx, dy), o.skaluj(k, x, y)                             widok (px ekranu, x/y względem el)
       o.cofnij / o.ponow                                               dwa i trzy palce (przez Dotyk.chron)
     → {zniszcz()}
     --------------------------------------------------------------------- */
  function gestyPlotna(el, o) {
    const D = g.Dotyk;
    const rodzaj = (ev) => D ? D.rodzaj(ev) : ev.pointerType === 'pen' ? 'rysik' : ev.pointerType === 'touch' ? 'palec' : 'mysz';
    const rysuje = o.rysuje || ((ev) => { const r = rodzaj(ev); return r !== 'palec' || !(D && D.rysikUzyty()); });
    let kreska = null;           // pointerId wskaźnika, który rysuje
    const palce = new Map();     // pointerId → {x, y}
    let pan = null;              // {x, y} ostatni środek
    let szczypanie = null;       // {odl, x, y}
    const xy = (ev) => { const b = el.getBoundingClientRect(); return {x: ev.clientX - b.left, y: ev.clientY - b.top}; };
    function srodek() { const p = [...palce.values()]; return {x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, odl: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)}; }
    function dol(ev) {
      if (ev.button > 0) return;
      const r = rodzaj(ev);
      if (r === 'palec') {
        palce.set(ev.pointerId, xy(ev));
        if (palce.size >= 2) {
          if (kreska !== null && palce.has(kreska)) { kreska = null; o.anuluj && o.anuluj(); }
          pan = null; if (palce.size === 2) szczypanie = srodek();
          return;
        }
      }
      if (kreska !== null) return;
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* wskaźnik już zniknął */ }
      if (rysuje(ev)) { kreska = ev.pointerId; ev.preventDefault(); o.start && o.start(ev); }
      else if (r === 'palec') { pan = xy(ev); }
    }
    function ruch(ev) {
      if (palce.has(ev.pointerId)) palce.set(ev.pointerId, xy(ev));
      if (ev.pointerId === kreska) {
        const lista = ev.getCoalescedEvents ? ev.getCoalescedEvents() : null;
        o.ruch && o.ruch(ev, lista && lista.length ? lista : [ev]);
        return;
      }
      if (szczypanie && palce.size >= 2) {
        const s = srodek();
        if (szczypanie.odl > 0 && s.odl > 0) o.skaluj && o.skaluj(s.odl / szczypanie.odl, s.x, s.y);
        o.przesun && o.przesun(s.x - szczypanie.x, s.y - szczypanie.y);
        szczypanie = s; return;
      }
      if (pan && palce.size === 1 && palce.has(ev.pointerId)) {
        const p = xy(ev); o.przesun && o.przesun(p.x - pan.x, p.y - pan.y); pan = p;
      }
    }
    function gora(ev) {
      if (ev.pointerId === kreska) { kreska = null; if (ev.type === 'pointercancel') { o.anuluj && o.anuluj(); } else { o.koniec && o.koniec(ev); } }
      palce.delete(ev.pointerId);
      if (palce.size < 2) szczypanie = null;
      if (!palce.size) pan = null;
      else if (palce.size === 1 && !szczypanie) pan = [...palce.values()][0];
    }
    function kolko(ev) {
      ev.preventDefault();
      const p = xy(ev);
      if (ev.ctrlKey || ev.metaKey) o.skaluj && o.skaluj(Math.exp(-ev.deltaY * 0.01), p.x, p.y);
      else o.przesun && o.przesun(-ev.deltaX, -ev.deltaY);
    }
    const blokuj = (ev) => ev.preventDefault();
    el.addEventListener('pointerdown', dol);
    el.addEventListener('pointermove', ruch);
    el.addEventListener('pointerup', gora);
    el.addEventListener('pointercancel', gora);
    el.addEventListener('wheel', kolko, {passive: false});
    el.addEventListener('gesturestart', blokuj);
    el.addEventListener('gesturechange', blokuj);
    if (D) D.chron(el, {cofnij: o.cofnij, ponow: o.ponow});
    return {
      zniszcz() {
        el.removeEventListener('pointerdown', dol); el.removeEventListener('pointermove', ruch);
        el.removeEventListener('pointerup', gora); el.removeEventListener('pointercancel', gora);
        el.removeEventListener('wheel', kolko); el.removeEventListener('gesturestart', blokuj); el.removeEventListener('gesturechange', blokuj);
        if (el.__dotyk) el.__dotyk.opcje = {};
      }
    };
  }

  // ⌘Z dla edytora, który ostatnio dostał fokus (Dotyk.skroty dokłada słuchacza na stałe, więc jeden na stronę)
  let aktywny = null, skrotyPodpiete = false;
  function podepnijSkroty() {
    if (skrotyPodpiete) return; skrotyPodpiete = true;
    const s = {cofnij: () => aktywny && aktywny.cofnij(), ponow: () => aktywny && aktywny.ponow()};
    if (g.Dotyk && g.Dotyk.skroty) g.Dotyk.skroty(s);
    document.addEventListener('keydown', (ev) => {
      if (!aktywny || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const t = ev.target;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (document.documentElement.hasAttribute('data-pyta')) return;
      if (ev.key === 'Escape') { if (aktywny._klawisz('esc')) ev.preventDefault(); }
      else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (aktywny._klawisz('usun')) ev.preventDefault(); }
      else if (ev.key === 'Enter') { if (aktywny._klawisz('enter')) ev.preventDefault(); }
    });
  }

  // sylwetka pod spodem: ścieżki z RysunekCzesci.svg (jedyne publiczne wyjście CROQUIS_Z i CROQUIS_D)
  const croquisCache = {};
  function croquis(strona) {
    if (croquisCache[strona] !== undefined) return croquisCache[strona];
    let wynik = null;
    const RC = g.RysunekCzesci;
    if (RC && RC.svg) {
      try {
        const s = RC.svg({opcje: {}, warstwy: {croquis: true}, widoki: [{strona, el: [], bb: [0, 0, 0, 0], tx: 0, ty: 0, k: 1, cx: 0, podpisY: 0}]}, {tytul: ''});
        const gr = s.match(/<g id="sylwetka"[\s\S]*?<\/g>\s*<\/g>/);
        const d = gr ? (gr[0].match(/ d="[^"]+"/g) || []).map((x) => x.slice(4, -1)) : [];
        if (d.length) wynik = {svg: d.map((x) => '<path d="' + x + '" fill="none" stroke="#000" stroke-width="3" stroke-opacity=".2" stroke-linejoin="round" stroke-linecap="round"/>').join('')};
      } catch (e) { wynik = null; }
    }
    croquisCache[strona] = wynik;
    return wynik;
  }

  // atrybuty stylu jak w RysunekCzesci.svg przy skali widoku 1
  function atrybuty(STYL, st) {
    const s = STYL && STYL[st]; if (!s) return 'fill="none" stroke="#000" stroke-width="2"';
    const a = ['fill="' + (s.f || 'none') + '"'];
    if (s.s) a.push('stroke="' + s.s + '" stroke-width="' + s.w + '"');
    if (s.dash) a.push('stroke-dasharray="' + s.dash.join(' ') + '"');
    if (s.c) a.push('stroke-linecap="' + s.c + '"');
    if (s.j) a.push('stroke-linejoin="' + s.j + '"');
    if (s.o) a.push('stroke-opacity="' + s.o + '"');
    return a.join(' ');
  }
  const WARSTWY = ['obrys', 'kontur', 'szwy', 'stebnowka', 'detale', 'os'];
  const warstwaEl = (e) => e.s === 'obrys' ? 'obrys' : e.s === 'os' ? 'os' : WARSTWY.indexOf(e.g) > 0 ? e.g : 'detale';

  // punkty wzdłuż węzłów (wygładzanie), bez lustra
  function probki(w, zam) {
    const out = [], n = zam ? w.length : w.length - 1;
    for (let i = 0; i < n; i++) {
      const A = w[i], B = w[(i + 1) % w.length];
      const c1 = A.wy ? [A.p[0] + A.wy[0], A.p[1] + A.wy[1]] : A.p, c2 = B.we ? [B.p[0] + B.we[0], B.p[1] + B.we[1]] : B.p;
      const k = A.wy || B.we ? 24 : 8;
      for (let j = i ? 1 : 0; j <= k; j++) {
        const t = j / k, u = 1 - t;
        out.push({x: u * u * u * A.p[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * B.p[0],
          y: u * u * u * A.p[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * B.p[1]});
      }
    }
    return out;
  }

  function zamontuj(scenaEl, inspektorEl, opcje) {
    opcje = opcje || {};
    const GR = opcje.granice || {w: 2480, h: 3508};
    const LUSTRO = opcje.lustro || 'pionowa';
    let F = opcje.silnik || g.FlatSciezki;
    if (!F) throw new Error('RysunekWlasny: brak FlatSciezki');
    // inna oś lustra bez własnego silnika: zestaw z FlatSciezki.utworz (ta sama kartka)
    const OS_Z_OPCJI = typeof LUSTRO === 'object' ? LUSTRO : LUSTRO === 'pozioma' ? {typ: 'poziom', y: GR.h / 2} :
      LUSTRO === 'obie' ? {typ: 'obie', x: GR.w / 2, y: GR.h / 2} : LUSTRO === 'brak' ? {typ: 'brak'} : null;
    if (!opcje.silnik && OS_Z_OPCJI && F.utworz) F = F.utworz({os: OS_Z_OPCJI, szer: GR.w, wys: GR.h});
    const STYL = opcje.styleRysunku || (g.RysunekCzesci && g.RysunekCzesci.STYL) || {};
    const STYLE = opcje.style || STYLE_DOMYSLNE;
    const LISTA_NARZ = (opcje.narzedzia || NARZEDZIA_DOMYSLNE).map((n) => typeof n === 'string' ? {id: n} : n).filter((n) => NARZEDZIA[n.id]);
    const OS = F.OS != null ? F.OS : GR.w / 2;   // tylko zapas dla silnika bez ksztalty() (oś pionowa)
    const LINIE = opcje.linie || LINIE_DOMYSLNE;
    const MARG = Object.assign({g: 72, d: 96, l: 16, p: 16}, opcje.margines || {});
    const TLO = opcje.tlo || ((strona, r) => r && r.croquis ? croquis(strona) : null);
    const TEKSTY = Object.assign({pustyTytul: 'Narysuj połowę ubrania',
      pustyOpis: 'Pencilem rysujesz po jednej stronie osi, druga połowa dorysuje się sama. Palcem przesuwasz i przybliżasz.'}, opcje.teksty || {});
    const onZmiana = opcje.onZmiana || (() => {});
    const onZaznaczenie = opcje.onZaznaczenie || (() => {});

    const st = {
      r: F.popraw ? F.popraw(opcje.rysunek) : opcje.rysunek,
      strona: opcje.strona === 'tyl' ? 'tyl' : 'przod',
      narz: (LISTA_NARZ.find((n) => !n.ukryte && n.id === 'olowek') || LISTA_NARZ.find((n) => !n.ukryte) || {id: 'zaznacz'}).id,
      stylNast: STYLE[0] ? STYLE[0].styl : 'kontur',
      lustro: LUSTRO !== 'brak',
      przyc: true,
      sylwetka: true,
      zazn: null,           // {id, i|null}
      budowa: null,         // krzywa w budowie {id|null, pierwszy, przeciaganie}
      widok: {z: 1, ox: 0, oy: 0, s: 1, w: 0, h: 0, ruszony: false},
      zniszczony: false
    };
    const hist = F.historia(100);
    hist.zrob(st.r, 'Początek');
    let ostatniZapis = st.r;

    /* ---------- DOM ---------- */
    scenaEl.classList.add('rw-scena');
    const kartka = document.createElement('div'); kartka.className = 'rw-kartka'; kartka.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'rw-svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Własny rysunek do rysowania');
    svg.innerHTML = '<g class="rw-tlo"></g><g class="rw-pom"></g>' + WARSTWY.map((w) => '<g data-w="' + w + '"></g>').join('') + '<g class="rw-nakladka"></g>';
    const gTlo = svg.querySelector('.rw-tlo'), gPom = svg.querySelector('.rw-pom'), gNakl = svg.querySelector('.rw-nakladka');
    const gW = {}; WARSTWY.forEach((w) => { gW[w] = svg.querySelector('[data-w="' + w + '"]'); });
    const plotnoK = document.createElement('canvas'); plotnoK.className = 'rw-kreska'; plotnoK.setAttribute('aria-hidden', 'true');
    const pas = document.createElement('div'); pas.className = 'rw-pas'; pas.setAttribute('role', 'toolbar'); pas.setAttribute('aria-label', 'Rysowanie');
    pas.innerHTML = LISTA_NARZ.map((n) => '<button class="rw-narz" type="button" data-narz="' + n.id + '" aria-pressed="false"' + (n.ukryte ? ' hidden' : '') + '>' +
      ik(NARZEDZIA[n.id].ik) + '<span>' + NARZEDZIA[n.id].nazwa + '</span></button>').join('') +
      (LUSTRO !== 'brak' ? '<i class="rw-pas-kreska" aria-hidden="true"></i><button class="rw-narz rw-przel" type="button" data-lustro aria-pressed="true">' + ik(IK_LUSTRO) + '<span>Lustro</span></button>' : '');
    const historia = document.createElement('div'); historia.className = 'rw-historia';
    historia.innerHTML = '<button class="rw-kw" type="button" data-cofnij aria-label="Cofnij" disabled>' + ik(IK_COFNIJ) + '</button>' +
      '<button class="rw-kw" type="button" data-ponow aria-label="Ponów" disabled>' + ik(IK_PONOW) + '</button>';
    const pusto = document.createElement('div'); pusto.className = 'rw-pusto';
    pusto.innerHTML = '<strong>' + esc(TEKSTY.pustyTytul) + '</strong><span>' + esc(TEKSTY.pustyOpis) + '</span>';
    scenaEl.append(kartka, svg, plotnoK, historia, pusto, pas);
    const ctx = plotnoK.getContext('2d');

    /* ---------- widok ---------- */
    function rozmiar() {
      const w = scenaEl.clientWidth, h = scenaEl.clientHeight, dpr = Math.min(g.devicePixelRatio || 1, 3);
      st.widok.w = w; st.widok.h = h;
      plotnoK.width = Math.max(1, Math.round(w * dpr)); plotnoK.height = Math.max(1, Math.round(h * dpr));
      plotnoK.style.width = w + 'px'; plotnoK.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function dopasowanie() {
      const v = st.widok, aw = Math.max(50, v.w - MARG.l - MARG.p), ah = Math.max(50, v.h - MARG.g - MARG.d);
      return {s0: Math.min(aw / GR.w, ah / GR.h), aw, ah};
    }
    function calosc() {
      const v = st.widok, d = dopasowanie();
      v.z = 1; v.s = d.s0; v.ox = MARG.l + (d.aw - GR.w * v.s) / 2; v.oy = MARG.g + (d.ah - GR.h * v.s) / 2; v.ruszony = false;
    }
    function skaluj(k, x, y) {
      const v = st.widok, d = dopasowanie(), z = Math.max(ZOOM[0], Math.min(ZOOM[1], v.z * k)), s = d.s0 * z;
      const px = (x - v.ox) / v.s, py = (y - v.oy) / v.s;
      v.z = z; v.s = s; v.ox = x - px * s; v.oy = y - py * s; v.ruszony = true;
      zaplanuj('widok');
    }
    function przesun(dx, dy) { const v = st.widok; v.ox += dx; v.oy += dy; v.ruszony = true; zaplanuj('widok'); }
    function ustawWidok() {
      const v = st.widok;
      svg.setAttribute('viewBox', f1(-v.ox / v.s) + ' ' + f1(-v.oy / v.s) + ' ' + f1(v.w / v.s) + ' ' + f1(v.h / v.s));
      kartka.style.transform = 'translate(' + f1(v.ox) + 'px,' + f1(v.oy) + 'px)';
      kartka.style.width = f1(GR.w * v.s) + 'px'; kartka.style.height = f1(GR.h * v.s) + 'px';
    }
    const naPlotno = (ev) => { const b = scenaEl.getBoundingClientRect(), v = st.widok; return [(ev.clientX - b.left - v.ox) / v.s, (ev.clientY - b.top - v.oy) / v.s]; };
    const tolJ = (px) => px / st.widok.s;   // px ekranu → jednostki płótna

    /* ---------- rysowanie SVG: ścieżka po ścieżce, tylko zmienione ---------- */
    const wyrenderowane = new Map();   // id → {s, g: {warstwa: element}}
    let kolejnosc = '';
    function elementySciezki(s) {
      const strony = {przod: {sciezki: []}, tyl: {sciezki: []}};
      strony[st.strona] = {sciezki: [s]};
      const sc = F.scena(Object.assign({}, st.r, {strony}), {widok: st.strona, warstwy: {kontur: true, szwy: true, stebnowka: true, detale: true, os: true}});
      return sc && sc.widoki && sc.widoki[0] ? sc.widoki[0].el : [];
    }
    function rysujSciezki() {
      const lista = biezace().sciezki, widziane = new Set();
      lista.forEach((s) => {
        widziane.add(s.id);
        let w = wyrenderowane.get(s.id);
        if (w && w.s === s) return;
        if (!w) { w = {s: null, g: {}}; WARSTWY.forEach((x) => { const e = document.createElementNS(ns, 'g'); e.setAttribute('data-id', s.id); w.g[x] = e; gW[x].appendChild(e); }); wyrenderowane.set(s.id, w); }
        const html = {}; WARSTWY.forEach((x) => { html[x] = ''; });
        elementySciezki(s).forEach((e) => { html[warstwaEl(e)] += '<path d="' + e.d + '" ' + atrybuty(STYL, e.s) + '/>'; });
        WARSTWY.forEach((x) => { if (w.g[x].__h !== html[x]) { w.g[x].innerHTML = html[x]; w.g[x].__h = html[x]; } });
        w.s = s;
      });
      for (const [id, w] of wyrenderowane) if (!widziane.has(id)) { WARSTWY.forEach((x) => w.g[x].remove()); wyrenderowane.delete(id); }
      const k = lista.map((s) => s.id).join(',');
      if (k !== kolejnosc) { kolejnosc = k; lista.forEach((s) => { const w = wyrenderowane.get(s.id); WARSTWY.forEach((x) => gW[x].appendChild(w.g[x])); }); }
    }
    function wyczyscSciezki() { for (const [, w] of wyrenderowane) WARSTWY.forEach((x) => w.g[x].remove()); wyrenderowane.clear(); kolejnosc = ''; }
    function rysujTlo() {
      const t = st.sylwetka ? TLO(st.strona, st.r) : null;
      if (!t) gTlo.innerHTML = '';
      else if (t.svg) gTlo.innerHTML = t.svg;
      else if (t.obraz) gTlo.innerHTML = '<image href="' + esc(t.obraz) + '" x="' + (t.x || 0) + '" y="' + (t.y || 0) + '" width="' + (t.w || GR.w) + '" height="' + (t.h || GR.h) + '" preserveAspectRatio="xMidYMid meet"/>';
    }
    function rysujPomocnicze() {
      const k = plotno(), s = st.widok.s, out = [];
      if (linieWidac()) LINIE.forEach((l) => out.push('<path d="M' + f1(GR.w / 2 - 420) + ' ' + l.y + 'H' + f1(GR.w / 2 + 420) + '" stroke="' + k.jasny + '" stroke-width="' + f1(1.5 / s) + '" stroke-dasharray="' + f1(4 / s) + ' ' + f1(6 / s) + '" fill="none"/>'));
      if (st.lustro && LUSTRO !== 'brak') {
        const atr = '" stroke="' + k.linia + '" stroke-width="' + f1(1.5 / s) + '" stroke-dasharray="' + [12, 5, 2, 5].map((v) => f1(v / s)).join(' ') + '" fill="none"/>';
        osie().forEach((d) => out.push('<path d="' + d + atr));
      }
      gPom.innerHTML = out.join('');
    }
    // linie pomocnicze sylwetki widać (i przyciągają) tylko przy rysowaniu, żeby nie przecinały gotowego rysunku (M2 i M5)
    function linieWidac() { return st.sylwetka && (st.narz === 'olowek' || st.narz === 'krzywa') && !!TLO(st.strona, st.r); }
    function rysujNakladke() {
      const k = plotno(), s = st.widok.s, out = [];
      const sel = zaznaczona();
      const b = st.budowa;
      if (sel) {
        F.rozwin(sel, st.r).forEach((x, i) => {
          if (i === 0) out.push('<path d="' + x.d + '" fill="none" stroke="' + k.linia + '" stroke-width="' + f1(2.5 / s) + '"/>');
          else out.push('<path d="' + x.d + '" fill="none" stroke="' + k.jasny + '" stroke-width="' + f1(2 / s) + '" stroke-dasharray="' + f1(7 / s) + ' ' + f1(4 / s) + '"/>');
        });
        // punkt 11 px; gdy punkty leżą gęsto (rękaw przy całej kartce), mniejszy, ale nie poniżej 6 px. Cel dotyku zostaje 44 px.
        let gest = Infinity;
        for (let i = 1; i < sel.wezly.length; i++) gest = Math.min(gest, Math.hypot(sel.wezly[i].p[0] - sel.wezly[i - 1].p[0], sel.wezly[i].p[1] - sel.wezly[i - 1].p[1]) * s);
        const bok = Math.max(6, Math.min(PUNKT, gest * 0.5)), u = bok * 0.4 / s, p2 = bok / 2 / s;
        sel.wezly.forEach((n, i) => {
          [n.we, n.wy].forEach((h) => {
            if (!h) return;
            const x = n.p[0] + h[0], y = n.p[1] + h[1];
            out.push('<line x1="' + f1(n.p[0]) + '" y1="' + f1(n.p[1]) + '" x2="' + f1(x) + '" y2="' + f1(y) + '" stroke="' + k.linia + '" stroke-width="' + f1(1.2 / s) + '"/>');
            out.push('<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(u) + '" fill="#fff" stroke="' + k.linia + '" stroke-width="' + f1(1.5 / s) + '"/>');
          });
          const wyb = st.zazn && st.zazn.i === i;
          out.push('<rect x="' + f1(n.p[0] - p2) + '" y="' + f1(n.p[1] - p2) + '" width="' + f1(2 * p2) + '" height="' + f1(2 * p2) + '" fill="' + (wyb ? k.linia : '#fff') + '" stroke="' + k.linia + '" stroke-width="' + f1(1.8 / s) + '"/>');
        });
      }
      if (b && b.pierwszy && !b.id) {
        const p2 = PUNKT / 2 / s, n = b.pierwszy;
        out.push('<rect x="' + f1(n.p[0] - p2) + '" y="' + f1(n.p[1] - p2) + '" width="' + f1(2 * p2) + '" height="' + f1(2 * p2) + '" fill="' + k.linia + '" stroke="' + k.linia + '" stroke-width="' + f1(1.8 / s) + '"/>');
      }
      if (st.przyciagniete) { const q = st.przyciagniete; out.push('<circle cx="' + f1(q[0]) + '" cy="' + f1(q[1]) + '" r="' + f1(8 / s) + '" fill="none" stroke="' + k.fuksja + '" stroke-width="' + f1(1.5 / s) + '"/>'); }
      gNakl.innerHTML = out.join('');
    }
    let plan = null, planCo = new Set();
    function zaplanuj(co) {
      planCo.add(co);
      if (plan) return;
      plan = requestAnimationFrame(() => {
        plan = null; if (st.zniszczony) return;
        const c = planCo; planCo = new Set();
        if (c.has('widok')) { ustawWidok(); rysujPomocnicze(); }
        if (c.has('tlo')) { rysujTlo(); rysujPomocnicze(); }
        if (c.has('sciezki')) rysujSciezki();
        rysujNakladke();
      });
    }
    function wszystko() { ustawWidok(); rysujTlo(); rysujPomocnicze(); rysujSciezki(); rysujNakladke(); stanPrzyciskow(); }

    /* ---------- model ---------- */
    const biezace = () => st.r.strony[st.strona] || {sciezki: []};
    const zaznaczona = () => st.zazn ? biezace().sciezki.find((s) => s.id === st.zazn.id) || null : null;
    const nowyId = () => 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    function zamienSciezke(r, id, fn) {
      const n = Object.assign({}, r), l = r.strony[st.strona].sciezki.map((s) => s.id === id ? fn(s) : s).filter(Boolean);
      n.strony = Object.assign({}, r.strony); n.strony[st.strona] = Object.assign({}, r.strony[st.strona], {sciezki: l}); n.zmiana = Date.now();
      return n;
    }
    const lus = (p) => [2 * OS - p[0], p[1]];   // zapas: silnik bez obrazów (zaślepka)
    // oś lustra bieżącego rysunku jako dane silnika
    function osRys() { return (st.r.os && F.poprawOs && F.poprawOs(st.r.os)) || (F.OPCJE && F.OPCJE.os) || {typ: 'pion', x: OS}; }
    function osie() {   // linie osi do narysowania (d), przycięte do płótna
      const o = osRys(), W = GR.w, H = GR.h, d = [];
      const lin = (a, k) => {
        let t0 = -1e9, t1 = 1e9;
        [[a[0], k[0], W], [a[1], k[1], H]].forEach(([p0, kk, m]) => {
          if (Math.abs(kk) < 1e-9) { if (p0 < 0 || p0 > m) { t0 = 1; t1 = 0; } return; }
          const u = -p0 / kk, v = (m - p0) / kk; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
        });
        if (t1 > t0) d.push('M' + f1(a[0] + k[0] * t0) + ' ' + f1(a[1] + k[1] * t0) + 'L' + f1(a[0] + k[0] * t1) + ' ' + f1(a[1] + k[1] * t1));
      };
      if (o.typ === 'pion') lin([o.x, 0], [0, 1]);
      else if (o.typ === 'poziom') lin([0, o.y], [1, 0]);
      else if (o.typ === 'obie') { lin([o.x, 0], [0, 1]); lin([0, o.y], [1, 0]); }
      else if (o.typ === 'linia') lin(o.a, [o.b[0] - o.a[0], o.b[1] - o.a[1]]);
      else if (o.typ === 'obrot' && o.lustro) for (let j = 0; j < o.n; j++) { const a = (o.kat || 0) + Math.PI * j / o.n; lin(o.c, [Math.cos(a), Math.sin(a)]); }
      return d;
    }
    // obrazy odcinka a→b w lustrze (kreska na żywo): przez ksztalty() silnika, inaczej odbicie pionowe
    function obrazyOdcinka(a, b) {
      if (F.ksztalty) {
        const k = F.ksztalty({id: 'k', styl: 'kontur', lustro: 'odbij', zamknieta: false, tk: false, wezly: [{p: a, we: null, wy: null, rog: true}, {p: b, we: null, wy: null, rog: true}]}, st.r);
        return k.slice(1).map((x) => [x.wezly[0].p, x.wezly[1].p]);
      }
      return [[lus(a), lus(b)]];
    }
    // rzut punktu na oś lustra, gdy leży bliżej niż tol; inaczej null
    function naOsi(p, tol) {
      const w = F.przyciagnij(p, {sciezki: []}, {os: true, konce: false, linie: [], tol, r: st.r});
      return w && w.do === 'os' ? w.p : null;
    }
    function krok(podpis) {
      ostatniZapis = st.r;   // anulowany gest wraca do tego stanu
      hist.zrob(st.r, podpis);
      stanPrzyciskow(); pustyStan();
      try { onZmiana(st.r, podpis); } catch (e) { console.warn('RysunekWlasny onZmiana', e); }
    }
    function zaznacz(z) {
      const byl = JSON.stringify(st.zazn); st.zazn = z;
      if (byl !== JSON.stringify(z)) { inspektor(); try { onZaznaczenie(z); } catch (e) { console.warn(e); } }
      zaplanuj('nakladka');
    }
    function stanPrzyciskow() {
      historia.querySelector('[data-cofnij]').disabled = !hist.moznaCofnac;
      historia.querySelector('[data-ponow]').disabled = !hist.moznaPonowic;
      pas.querySelectorAll('[data-narz]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.narz === st.narz)));
      const l = pas.querySelector('[data-lustro]'); if (l) l.setAttribute('aria-pressed', String(st.lustro));
      scenaEl.dataset.rwNarzedzie = st.narz;
    }
    let pustyUkryty = false;
    // niska tafla (iPad pionowo): notka zasłoniłaby nogi sylwetki, więc idzie na górę inspektora
    const pustyNaPlotnie = () => st.widok.h >= 600;
    const pustyWidac = () => !pustyUkryty && biezace().sciezki.length === 0;
    let pustyBylWInspektorze = false;
    function pustyStan() {
      pusto.hidden = !pustyWidac() || !pustyNaPlotnie();
      const wIn = pustyWidac() && !pustyNaPlotnie();
      if (wIn !== pustyBylWInspektorze) inspektor();
    }
    function zastap(r, podpis) {   // cofnij / ponów / ustaw
      st.r = r;
      if (st.zazn && !zaznaczona()) st.zazn = null;
      st.budowa = null;
      zaplanuj('sciezki'); zaplanuj('tlo'); inspektor(); stanPrzyciskow(); pustyStan();
      if (podpis) { try { onZmiana(st.r, podpis); } catch (e) { console.warn('RysunekWlasny onZmiana', e); } }
    }
    function cofnij() { zakonczBudowe(); const r = hist.cofnij(); if (r) zastap(r, 'Cofnięto'); }
    function ponow() { const r = hist.ponow(); if (r) zastap(r, 'Ponowiono'); }
    function przyciagnijP(p, bezId) {
      if (!st.przyc) return {p, do: null};
      const strona = bezId ? {sciezki: biezace().sciezki.filter((s) => s.id !== bezId)} : biezace();
      const o = {os: st.lustro && LUSTRO !== 'brak', konce: true, linie: linieWidac() ? LINIE.map((l) => l.y) : [], tol: tolJ(PRZYC)};
      const w = F.przyciagnij(p, strona, o);
      return w && w.p ? w : {p, do: null};
    }

    /* ---------- kreska na żywo ---------- */
    const kres = {pkt: [], ost: 0, timer: null, prosta: null};
    function czyscKreske() { ctx.clearRect(0, 0, st.widok.w, st.widok.h); }
    function grubKreski() { const s = STYL[st.stylNast === 'steb2' || st.stylNast === 'marszczenie' ? 'szew' : st.stylNast === 'pomocnicza' ? 'os' : st.stylNast]; return Math.max(1, ((s && s.w) || 3) * st.widok.s); }
    function rysujKreskeCala() {
      czyscKreske();
      const v = st.widok, pts = kres.prosta ? probki(kres.prosta, false).map((q) => [q.x, q.y]) : kres.pkt.map((q) => [q.x, q.y]);
      if (pts.length < 2) return;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = grubKreski();
      ctx.beginPath(); pts.forEach((q, i) => { const x = q[0] * v.s + v.ox, y = q[1] * v.s + v.oy; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
      if (st.lustro && LUSTRO !== 'brak') {
        ctx.globalAlpha = 0.45;
        for (let i = 1; i < pts.length; i++) obrazyOdcinka(pts[i - 1], pts[i]).forEach((o) => { ctx.beginPath(); ctx.moveTo(o[0][0] * v.s + v.ox, o[0][1] * v.s + v.oy); ctx.lineTo(o[1][0] * v.s + v.ox, o[1][1] * v.s + v.oy); ctx.stroke(); });
        ctx.globalAlpha = 1;
      }
    }
    function dorysuj(a, b) {   // przyrost: tylko ostatni odcinek, bez przerysowania całości
      const v = st.widok;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = grubKreski();
      ctx.beginPath(); ctx.moveTo(a.x * v.s + v.ox, a.y * v.s + v.oy); ctx.lineTo(b.x * v.s + v.ox, b.y * v.s + v.oy); ctx.stroke();
      if (st.lustro && LUSTRO !== 'brak') {
        ctx.globalAlpha = 0.45;
        obrazyOdcinka([a.x, a.y], [b.x, b.y]).forEach((o) => { ctx.beginPath(); ctx.moveTo(o[0][0] * v.s + v.ox, o[0][1] * v.s + v.oy); ctx.lineTo(o[1][0] * v.s + v.ox, o[1][1] * v.s + v.oy); ctx.stroke(); });
        ctx.globalAlpha = 1;
      }
    }
    function trzymaj() {
      clearTimeout(kres.timer);
      kres.timer = setTimeout(() => {
        if (kres.pkt.length < 3) return;
        const w = F.wyprostuj(kres.pkt);
        if (w) { kres.prosta = w; rysujKreskeCala(); }
      }, PRZYTRZYMAJ);
    }

    /* ---------- narzędzia ---------- */
    let ak = null;   // bieżąca akcja wskaźnika
    // trafienie w punkt (i uchwyty) ścieżki albo jej kopii z lustra. Silnik z obrazami zwraca {obraz, odbicie},
    // które przesunWezel przyjmuje razem z punktem w układzie kopii; zaślepka bez nich: odbicie pionowe tutaj.
    function traf(s, p, tol, uchwyty) {
      const h = F.trafWezel({sciezki: [s]}, p, tol, {uchwyty, os: osRys()});
      if (h) return 'obraz' in h ? Object.assign({silnik: true}, h) : Object.assign({odb: false}, h);
      if (s.lustro === 'brak' || F.ksztalty) return null;
      const m = F.trafWezel({sciezki: [s]}, lus(p), tol);
      return m && (uchwyty || m.uchwyt === 'p') ? Object.assign({odb: true}, m) : null;
    }
    function startNarz(ev) {
      if (!pustyUkryty) { pustyUkryty = true; pustyStan(); }
      aktywny = api;
      const p = naPlotno(ev), tol = tolJ(CEL);
      if (st.narz === 'olowek') {
        kres.pkt = [{x: p[0], y: p[1], t: ev.timeStamp, nacisk: ev.pressure}]; kres.prosta = null; kres.ost = ev.timeStamp;
        ak = {typ: 'olowek'}; czyscKreske(); trzymaj(); return;
      }
      if (st.narz === 'gumka') { ak = {typ: 'gumka', usuniete: 0}; gumkuj(p, tol); return; }
      if (st.narz === 'krzywa') { krzywaStart(p, tol); return; }
      // zaznacz
      const sel = zaznaczona();
      if (sel) {
        const h = traf(sel, p, tol, true);
        if (h) {
          ak = {typ: 'wezel', id: sel.id, i: h.i, uchwyt: h.uchwyt, h, ruszony: false, start: p};
          if (h.uchwyt === 'p') zaznacz({id: sel.id, i: h.i});
          return;
        }
      }
      const tr = F.najblizszy(biezace(), p, tol);
      if (tr) {
        const s = tr.sciezka, h = traf(s, p, tol, false);
        if (h && h.uchwyt === 'p') { zaznacz({id: s.id, i: h.i}); ak = {typ: 'wezel', id: s.id, i: h.i, uchwyt: 'p', h, ruszony: false, start: p}; }
        else { zaznacz({id: s.id, i: null}); ak = {typ: 'nic'}; }
        return;
      }
      zaznacz(null); ak = {typ: 'nic'};
    }
    function ruchNarz(ev, lista) {
      if (!ak) return;
      if (ak.typ === 'olowek') {
        lista.forEach((e) => {
          const p = naPlotno(e), ost = kres.pkt[kres.pkt.length - 1];
          if (Math.hypot(p[0] - ost.x, p[1] - ost.y) * st.widok.s < 0.75) return;
          const q = {x: p[0], y: p[1], t: e.timeStamp, nacisk: e.pressure};
          kres.pkt.push(q);
          if (Math.hypot(p[0] - ost.x, p[1] - ost.y) * st.widok.s > 3) {
            if (kres.prosta) { kres.prosta = null; rysujKreskeCala(); }
            trzymaj();
          }
          if (!kres.prosta) dorysuj(ost, q);
        });
        return;
      }
      const p = naPlotno(lista[lista.length - 1]);
      if (ak.typ === 'gumka') { gumkuj(p, tolJ(CEL)); return; }
      if (ak.typ === 'krzywa') { krzywaRuch(p); return; }
      if (ak.typ === 'wezel') {
        if (!ak.ruszony && Math.hypot(p[0] - ak.start[0], p[1] - ak.start[1]) * st.widok.s < 3) return;
        ak.ruszony = true;
        let q = p;
        st.przyciagniete = null;
        if (ak.uchwyt === 'p') { const w = przyciagnijP(p, ak.id); if (w.do) { q = w.p; st.przyciagniete = w.p; } }
        const h = ak.h;
        st.r = h.silnik ? F.przesunWezel(st.r, st.strona, ak.id, ak.i, q, {uchwyt: h.uchwyt, obraz: h.obraz, odbicie: h.odbicie})
          : F.przesunWezel(st.r, st.strona, ak.id, ak.i, h.odb ? lus(q) : q, {uchwyt: ak.uchwyt});
        zaplanuj('sciezki');
      }
    }
    function koniecNarz() {
      const a = ak; ak = null; st.przyciagniete = null;
      if (!a) return;
      if (a.typ === 'olowek') { clearTimeout(kres.timer); zakonczKreske(); return; }
      if (a.typ === 'gumka') { if (a.usuniete) krok(a.usuniete > 1 ? 'Usunięto linie' : 'Usunięto linię'); return; }
      if (a.typ === 'krzywa') { krzywaKoniec(); return; }
      if (a.typ === 'wezel' && a.ruszony) { krok(a.uchwyt === 'p' ? 'Przesunięto punkt' : 'Zmieniono krzywiznę'); inspektor(); }
      zaplanuj('nakladka');
    }
    function anulujNarz() {
      const a = ak; ak = null; st.przyciagniete = null; clearTimeout(kres.timer); czyscKreske();
      if (a && (a.typ === 'wezel' || a.typ === 'gumka') && st.r !== hist_biezacy()) { st.r = hist_biezacy(); zaplanuj('sciezki'); }
      if (a && a.typ === 'krzywa') { st.r = hist_biezacy(); zaplanuj('sciezki'); }
    }
    function hist_biezacy() { return ostatniZapis; }

    function zakonczKreske() {
      const pts = kres.pkt, prosta = kres.prosta; kres.pkt = []; kres.prosta = null;
      czyscKreske();
      if (pts.length < 2) return;
      let dl = 0; for (let i = 1; i < pts.length; i++) dl += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (dl * st.widok.s < 4) return;
      let w = prosta || F.dopasuj(pts, Math.max(1, Math.min(12, 1.5 / st.widok.s)));
      if (!w || w.length < 2) return;
      w = w.map((n) => ({p: n.p.slice(), we: n.we && n.we.slice(), wy: n.wy && n.wy.slice(), rog: !!n.rog}));
      const tol = tolJ(PRZYC), a = w[0], b = w[w.length - 1];
      let zam = false, lustro = st.lustro && LUSTRO !== 'brak' ? 'odbij' : 'brak';
      const oa = lustro === 'odbij' ? naOsi(a.p, tol) : null, ob = oa ? naOsi(b.p, tol) : null;
      if (oa && ob && pts.some((q) => !naOsi([q.x, q.y], 3 * tol))) {
        a.p = oa; b.p = ob; lustro = 'w-sobie'; zam = true;
      } else if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < tol && dl > 6 * tol && w.length > 3) {
        w.pop(); zam = true;
      } else if (st.przyc) {
        const pa = przyciagnijP(a.p), pb = przyciagnijP(b.p);
        if (pa.do) a.p = pa.p.slice(); if (pb.do) b.p = pb.p.slice();
      }
      const id = nowyId();
      st.r = F.dodajSciezke(st.r, st.strona, {id, styl: st.stylNast, lustro, zamknieta: zam, tk: zam && st.stylNast === 'kontur', wezly: w});
      zaplanuj('sciezki');
      krok(prosta ? 'Narysowano prostą' : 'Narysowano linię');
    }
    function gumkuj(p, tol) {
      const tr = F.najblizszy(biezace(), p, tol);
      if (!tr) return;
      if (st.zazn && st.zazn.id === tr.sciezka.id) zaznacz(null);
      st.r = F.usunSciezke(st.r, st.strona, tr.sciezka.id); ak.usuniete++;
      zaplanuj('sciezki');
    }

    // Krzywa: dotknięcie = narożnik, przeciągnięcie = punkt gładki; dotknięcie pierwszego punktu zamyka, ostatniego kończy
    function krzywaStart(p, tol) {
      const b = st.budowa;
      if (b) {
        const s = b.id ? biezace().sciezki.find((x) => x.id === b.id) : null;
        const pierwszy = s ? s.wezly[0].p : b.pierwszy.p, ostatni = s ? s.wezly[s.wezly.length - 1].p : b.pierwszy.p;
        if (s && s.wezly.length > 2 && Math.hypot(p[0] - pierwszy[0], p[1] - pierwszy[1]) < tol) {
          st.r = zamienSciezke(st.r, s.id, (x) => Object.assign({}, x, {zamknieta: true, tk: x.styl === 'kontur'}));
          st.budowa = null; zaplanuj('sciezki'); krok('Zamknięto linię'); zaznacz({id: s.id, i: null}); ak = {typ: 'nic'}; return;
        }
        if (Math.hypot(p[0] - ostatni[0], p[1] - ostatni[1]) < tol) { zakonczBudowe(); ak = {typ: 'nic'}; return; }
      } else {
        const sel = zaznaczona();
        if (sel) {
          const tr = F.najblizszy({sciezki: [sel]}, p, tol);
          if (tr && !tr.lustro && !F.trafWezel({sciezki: [sel]}, p, tol)) {
            st.r = F.podziel(st.r, st.strona, sel.id, tr.seg, tr.t); zaplanuj('sciezki'); krok('Dodano punkt');
            zaznacz({id: sel.id, i: tr.seg + 1}); ak = {typ: 'nic'}; return;
          }
        }
      }
      const w = przyciagnijP(p), q = w.p.slice();
      const wezel = {p: q, we: null, wy: null, rog: true};
      if (!st.budowa) {
        st.budowa = {id: null, pierwszy: wezel};
        zaznacz(null);
      } else if (!st.budowa.id) {
        const id = nowyId();
        st.r = F.dodajSciezke(st.r, st.strona, {id, styl: st.stylNast, lustro: st.lustro && LUSTRO !== 'brak' ? 'odbij' : 'brak', zamknieta: false, tk: false, wezly: [st.budowa.pierwszy, wezel]});
        st.budowa.id = id; zaznacz({id, i: 1});
      } else {
        st.r = zamienSciezke(st.r, st.budowa.id, (x) => Object.assign({}, x, {wezly: x.wezly.concat([wezel])}));
        zaznacz({id: st.budowa.id, i: biezace().sciezki.find((x) => x.id === st.budowa.id).wezly.length - 1});
      }
      ak = {typ: 'krzywa', start: q, ruszony: false};
      zaplanuj('sciezki');
    }
    function krzywaRuch(p) {
      const b = st.budowa; if (!b) return;
      const a = ak, v = [p[0] - a.start[0], p[1] - a.start[1]];
      if (!a.ruszony && Math.hypot(v[0], v[1]) * st.widok.s < 4) return;
      a.ruszony = true;
      const ustaw = (n) => Object.assign({}, n, {wy: v, we: [-v[0], -v[1]], rog: false});
      if (!b.id) { b.pierwszy = ustaw(b.pierwszy); b.pierwszy.we = null; zaplanuj('nakladka'); return; }
      st.r = zamienSciezke(st.r, b.id, (x) => { const w = x.wezly.slice(); w[w.length - 1] = ustaw(w[w.length - 1]); return Object.assign({}, x, {wezly: w}); });
      zaplanuj('sciezki');
    }
    function krzywaKoniec() {
      const b = st.budowa; if (!b || !b.id) { zaplanuj('nakladka'); return; }
      krok('Dodano punkt');
    }
    function zakonczBudowe() {
      const b = st.budowa; st.budowa = null;
      if (!b || !b.id) { zaplanuj('nakladka'); return; }
      const s = biezace().sciezki.find((x) => x.id === b.id);
      if (s && s.lustro === 'odbij' && s.wezly.length > 2) {
        const tol = tolJ(PRZYC), a = s.wezly[0], z = s.wezly[s.wezly.length - 1];
        const oa = naOsi(a.p, tol), oz = naOsi(z.p, tol);
        if (oa && oz) {
          st.r = zamienSciezke(st.r, s.id, (x) => {
            const w = x.wezly.map((n) => Object.assign({}, n)); w[0].p = oa; w[w.length - 1].p = oz;
            return Object.assign({}, x, {wezly: w, lustro: 'w-sobie', zamknieta: true, tk: x.styl === 'kontur'});
          });
          zaplanuj('sciezki'); krok('Zamknięto linię');
        }
      }
      zaplanuj('nakladka');
    }

    /* ---------- inspektor ---------- */
    function probka(styl) {
      // ta sama fala narysowana silnikiem w danym stylu (prawdziwy wynik stylu), skala 1:5
      const w = [{p: [20, 75], we: null, wy: [70, -55], rog: false}, {p: [220, 70], we: [-70, -50], wy: [70, 50], rog: false}, {p: [380, 60], we: [-50, -30], wy: null, rog: false}];
      const s = {id: 'probka', styl, lustro: 'brak', zamknieta: false, tk: false, wezly: w};
      let el = [];
      try { el = F.scena({strony: {przod: {sciezki: [s]}, tyl: {sciezki: []}}, objasnienia: {przod: [], tyl: []}, pomiary: []}, {widok: 'przod'}).widoki[0].el; } catch (e) { el = []; }
      const p = el.filter((e) => e.s !== 'obrys').map((e) => {
        const S = STYL[e.s] || {w: 2};
        const a = ['fill="none" stroke="currentColor" stroke-width="' + f1(S.w * 3.2) + '" stroke-linecap="' + (S.c || 'round') + '"'];
        if (S.dash) a.push('stroke-dasharray="' + S.dash.map((v) => f1(v * 2.4)).join(' ') + '"');
        return '<path d="' + e.d + '" ' + a.join(' ') + '/>';
      }).join('');
      return '<svg class="rw-probka" viewBox="0 0 400 150" aria-hidden="true">' + p + '</svg>';
    }
    const probkiCache = {};
    function rodzaje(wybrany, etykieta) {
      return '<div class="lista-grupowana rw-rodzaje" role="radiogroup" aria-label="' + etykieta + '">' + STYLE.map((x) => {
        const on = x.styl === wybrany;
        if (!probkiCache[x.styl]) probkiCache[x.styl] = probka(x.styl);
        return '<button class="lg-wiersz" type="button" role="radio" data-styl="' + x.styl + '" aria-checked="' + on + '" aria-selected="' + on + '">' + probkiCache[x.styl] +
          '<span class="rw-lg-tekst"><b>' + esc(x.nazwa) + '</b><small>' + esc(x.opis) + '</small></span></button>';
      }).join('') + '</div>';
    }
    const seg = (nazwa, opcje, wartosc, wyl) => '<div class="segment" role="radiogroup" aria-label="' + nazwa + '" data-seg="' + nazwa + '">' +
      opcje.map((o) => '<button type="button" role="radio" value="' + o[0] + '" aria-checked="' + (o[0] === wartosc) + '"' + (wyl ? ' disabled' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    function nazwaStylu(s) { const x = STYLE.find((y) => y.styl === s); return x ? x.nazwa.toLowerCase() : NAZWY_STYLU[s] || s; }
    function inspektor() {
      if (st.zniszczony) return;
      const sel = zaznaczona(), h = [];
      pustyBylWInspektorze = pustyWidac() && !pustyNaPlotnie();
      if (pustyBylWInspektorze) h.push('<section class="in-sekcja rw-pusto-in"><h3>' + esc(TEKSTY.pustyTytul) + '</h3><p class="rw-uwaga">' + esc(TEKSTY.pustyOpis) + '</p></section>');
      if (sel) {
        h.push('<section class="in-sekcja"><h3>Zaznaczona linia: ' + esc(nazwaStylu(sel.styl)) + '</h3>' + rodzaje(sel.styl, 'Rodzaj linii') + '</section>');
        if (LUSTRO !== 'brak') {
          h.push('<section class="in-sekcja"><h3>Lustro</h3><div class="rw-wiersz"><span>' + (sel.lustro === 'w-sobie' ? 'Linia jest symetryczna sama w sobie' : 'Odbijaj na drugą stronę') + '</span>' +
            seg('Lustro linii', [['tak', 'Tak'], ['nie', 'Nie']], sel.lustro === 'brak' ? 'nie' : 'tak', sel.lustro === 'w-sobie') + '</div></section>');
        }
        const n = st.zazn && st.zazn.i != null ? sel.wezly[st.zazn.i] : null;
        h.push('<section class="in-sekcja"><h3>Zaznaczony punkt</h3>' + (n ? seg('Rodzaj punktu', [['gladki', 'Gładki'], ['rog', 'Narożnik']], n.rog ? 'rog' : 'gladki') :
          '<p class="rw-uwaga">Dotknij punktu na linii, żeby go przesunąć albo zmienić na gładki.</p>') +
          '<div class="rw-przyciski"><button class="kapsula mala druga" type="button" data-akcja="wygladz">Wygładź linię</button>' +
          (n && sel.wezly.length > 2 ? '<button class="kapsula mala druga" type="button" data-akcja="usunPunkt">Usuń punkt</button>' : '') +
          '<button class="kapsula mala cicha" type="button" data-akcja="usun">Usuń linię</button></div></section>');
      } else {
        if (st.narz === 'zaznacz' || st.narz === 'gumka') {
          h.push('<section class="in-sekcja"><h3>' + (st.narz === 'gumka' ? 'Gumka' : 'Zaznaczona linia') + '</h3><p class="rw-uwaga">' +
            (st.narz === 'gumka' ? 'Dotknij linii, żeby ją usunąć. Cofniesz to dwoma palcami.' : 'Najpierw zaznacz linię.') + '</p></section>');
        } else {
          h.push('<section class="in-sekcja"><h3>Następna linia</h3>' + rodzaje(st.stylNast, 'Rodzaj następnej linii') + '</section>');
        }
        h.push('<section class="in-sekcja"><h3>Przyciąganie</h3><div class="rw-wiersz"><span>Do osi i końców linii</span>' + seg('Przyciąganie', [['tak', 'Tak'], ['nie', 'Nie']], st.przyc ? 'tak' : 'nie') + '</div>' +
          (TLO(st.strona, st.r) || !st.sylwetka ? '<div class="rw-wiersz"><span>Sylwetka pod spodem</span>' + seg('Sylwetka', [['tak', 'Widać'], ['nie', 'Schowaj']], st.sylwetka ? 'tak' : 'nie') + '</div>' : '') + '</section>');
      }
      inspektorEl.innerHTML = h.join('');
      inspektorEl.classList.add('rw-inspektor');
      if (g.Arkusz && g.Arkusz.segment) inspektorEl.querySelectorAll('.segment').forEach((s) => g.Arkusz.segment(s));
      else inspektorEl.querySelectorAll('.segment').forEach((s) => s.addEventListener('click', (ev) => {
        const b = ev.target.closest('button'); if (!b || b.disabled || b.getAttribute('aria-checked') === 'true') return;
        s.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        s.dispatchEvent(new CustomEvent('zmiana', {bubbles: true, detail: {wartosc: b.value, przycisk: b}}));
      }));
    }
    function ustawStyl(styl) {
      const sel = zaznaczona();
      if (sel) {
        if (sel.styl === styl) return;
        st.r = F.zmienStyl(st.r, st.strona, sel.id, styl);
        if (sel.zamknieta || sel.lustro === 'w-sobie') st.r = zamienSciezke(st.r, sel.id, (x) => Object.assign({}, x, {tk: styl === 'kontur'}));
        zaplanuj('sciezki'); krok('Zmieniono rodzaj linii');
      } else st.stylNast = styl;
      inspektor();
    }
    function wygladz() {
      const sel = zaznaczona(); if (!sel) return;
      const zam = sel.zamknieta && sel.lustro !== 'w-sobie';
      const pts = probki(sel.wezly, zam);
      let w = F.dopasuj(pts, Math.max(4, 3 / st.widok.s));
      if (!w || w.length < 2) return;
      if (zam && w.length > 3) w = w.slice(0, -1);
      if (sel.lustro === 'w-sobie') [0, w.length - 1].forEach((j) => { const o = naOsi(w[j].p, 1e9); if (o) w[j].p = o; });
      st.r = zamienSciezke(st.r, sel.id, (x) => Object.assign({}, x, {wezly: w}));
      st.zazn = {id: sel.id, i: null};
      zaplanuj('sciezki'); krok('Wygładzono linię'); inspektor();
    }
    function usunLinie() {
      const sel = zaznaczona(); if (!sel) return;
      st.r = F.usunSciezke(st.r, st.strona, sel.id); zaznacz(null); zaplanuj('sciezki'); krok('Usunięto linię');
    }
    function usunPunkt() {
      const sel = zaznaczona(); if (!sel || !st.zazn || st.zazn.i == null) return;
      st.r = F.usunWezel(st.r, st.strona, sel.id, st.zazn.i); zaznacz(zaznaczona() ? {id: sel.id, i: null} : null); zaplanuj('sciezki'); krok('Usunięto punkt');
    }
    inspektorEl.addEventListener('click', onInspektorKlik);
    inspektorEl.addEventListener('zmiana', onInspektorZmiana);
    function onInspektorKlik(ev) {
      const r = ev.target.closest('[data-styl]'); if (r) { ustawStyl(r.dataset.styl); return; }
      const a = ev.target.closest('[data-akcja]'); if (!a) return;
      if (a.dataset.akcja === 'wygladz') wygladz();
      else if (a.dataset.akcja === 'usun') usunLinie();
      else if (a.dataset.akcja === 'usunPunkt') usunPunkt();
    }
    function onInspektorZmiana(ev) {
      const s = ev.target.closest('[data-seg]'); if (!s) return;
      const v = ev.detail && ev.detail.wartosc, sel = zaznaczona();
      if (s.dataset.seg === 'Lustro linii' && sel) {
        st.r = zamienSciezke(st.r, sel.id, (x) => Object.assign({}, x, {lustro: v === 'tak' ? 'odbij' : 'brak'}));
        zaplanuj('sciezki'); krok(v === 'tak' ? 'Włączono lustro linii' : 'Wyłączono lustro linii');
      } else if (s.dataset.seg === 'Rodzaj punktu' && sel && st.zazn && st.zazn.i != null) {
        st.r = F.ustawRog(st.r, st.strona, sel.id, st.zazn.i, v === 'rog'); zaplanuj('sciezki'); krok(v === 'rog' ? 'Punkt narożny' : 'Punkt gładki');
      } else if (s.dataset.seg === 'Przyciąganie') st.przyc = v === 'tak';
      else if (s.dataset.seg === 'Sylwetka') { st.sylwetka = v === 'tak'; zaplanuj('tlo'); }
    }

    /* ---------- pasek, historia ---------- */
    function narzedzie(n) {
      if (!NARZEDZIA[n] || !LISTA_NARZ.some((x) => x.id === n)) return;
      if (st.narz === 'krzywa' && n !== 'krzywa') zakonczBudowe();
      st.narz = n;
      if (n !== 'zaznacz' && n !== 'krzywa') zaznacz(null);
      stanPrzyciskow(); inspektor(); zaplanuj('widok');
    }
    function lustro(on) {
      if (LUSTRO === 'brak') return;
      st.lustro = !!on; stanPrzyciskow(); zaplanuj('widok');
    }
    pas.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      aktywny = api;
      if (b.dataset.narz) narzedzie(b.dataset.narz);
      else if (b.hasAttribute('data-lustro')) lustro(!st.lustro);
    });
    historia.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      aktywny = api;
      if (b.hasAttribute('data-cofnij')) cofnij(); else ponow();
    });

    /* ---------- gesty ---------- */
    const gesty = gestyPlotna(svg, {
      start: startNarz, ruch: ruchNarz, koniec: koniecNarz, anuluj: anulujNarz,
      przesun, skaluj, cofnij: () => cofnij(), ponow: () => ponow()
    });
    podepnijSkroty();

    /* ---------- rozmiar ---------- */
    rozmiar(); calosc();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const v = st.widok, cx = (v.w / 2 - v.ox) / v.s, cy = (v.h / 2 - v.oy) / v.s, z = v.z, rusz = v.ruszony;
      rozmiar();
      if (!rusz) calosc();
      else { const d = dopasowanie(); v.s = d.s0 * z; v.ox = v.w / 2 - cx * v.s; v.oy = v.h / 2 - cy * v.s; }
      zaplanuj('widok'); zaplanuj('tlo'); pustyStan();
    }) : null;
    if (ro) ro.observe(scenaEl);
    const naKolor = () => { zaplanuj('widok'); };
    g.addEventListener('pracownia-kolor', naKolor);
    const naZmianeMotywu = g.matchMedia ? g.matchMedia('(prefers-color-scheme: dark)') : null;
    if (naZmianeMotywu && naZmianeMotywu.addEventListener) naZmianeMotywu.addEventListener('change', naKolor);

    const api = {
      ustaw(r) {
        const n = F.popraw ? F.popraw(r) : r;
        if (n.id === st.r.id) { st.r = n; zastap(n, null); krok('Zmiana'); }
        else {
          const nowa = F.historia(100); Object.keys(nowa).forEach((k) => { hist[k] = nowa[k]; });
          hist.zrob(n, 'Początek'); ostatniZapis = n; st.zazn = null; wyczyscSciezki(); zastap(n, null); pustyUkryty = false; pustyStan();
        }
      },
      strona(s) {
        if (s !== 'przod' && s !== 'tyl') return st.strona;
        if (s === st.strona) return s;
        zakonczBudowe(); st.strona = s; st.zazn = null; wyczyscSciezki(); pustyUkryty = false;
        zaplanuj('sciezki'); zaplanuj('tlo'); inspektor(); pustyStan(); try { onZaznaczenie(null); } catch (e) { /* strona gospodarza */ }
        return s;
      },
      narzedzie, lustro,
      styl(s) { if (STYLE.some((x) => x.styl === s)) ustawStyl(s); },
      cofnij, ponow,
      przybliz(z) {
        if (z === 'calosc') calosc();
        else if (typeof z === 'number' && isFinite(z)) skaluj(Math.max(ZOOM[0], Math.min(ZOOM[1], z)) / st.widok.z, st.widok.w / 2, st.widok.h / 2);
        zaplanuj('widok');
      },
      stan() { return {rysunek: st.r, strona: st.strona, narzedzie: st.narz, zaznaczenie: st.zazn, lustro: st.lustro, przyblizenie: st.widok.z, moznaCofnac: hist.moznaCofnac, moznaPonowic: hist.moznaPonowic}; },
      zniszcz() {
        st.zniszczony = true; if (plan) cancelAnimationFrame(plan);
        gesty.zniszcz(); if (ro) ro.disconnect();
        g.removeEventListener('pracownia-kolor', naKolor);
        if (naZmianeMotywu && naZmianeMotywu.removeEventListener) naZmianeMotywu.removeEventListener('change', naKolor);
        inspektorEl.removeEventListener('click', onInspektorKlik); inspektorEl.removeEventListener('zmiana', onInspektorZmiana);
        [kartka, svg, plotnoK, historia, pusto, pas].forEach((e) => e.remove());
        inspektorEl.innerHTML = ''; inspektorEl.classList.remove('rw-inspektor');
        scenaEl.classList.remove('rw-scena'); delete scenaEl.dataset.rwNarzedzie;
        if (plotnoK.width) { plotnoK.width = plotnoK.height = 0; }
        if (aktywny === api) aktywny = null;
      },
      _klawisz(k) {
        if (k === 'esc') { if (st.budowa) { zakonczBudowe(); return true; } if (st.zazn) { zaznacz(null); return true; } return false; }
        if (k === 'enter') { if (st.budowa) { zakonczBudowe(); return true; } return false; }
        if (k === 'usun') { if (st.zazn && st.zazn.i != null && zaznaczona() && zaznaczona().wezly.length > 2) { usunPunkt(); return true; } if (st.zazn) { usunLinie(); return true; } return false; }
        return false;
      }
    };
    aktywny = api;
    wszystko(); inspektor(); pustyStan();
    return api;
  }

  g.RysunekWlasny = {zamontuj, gestyPlotna};
})(window);
