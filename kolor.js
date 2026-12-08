// Kolor aplikacji na tym urządzeniu: róż (domyślny) albo tiffany. DESIGN.md, „Kolor aplikacji”.
// Ładuje go każda strona synchronicznie w <head>, zaraz po pracownia.css, więc kolor jest ustawiony przed pierwszym malowaniem.
//
//   localStorage['pracownia-kolor']  'tiffany' | 'roz' (wybrany wprost) | brak = róż. Ustawienie urządzenia: Kopia go nie przenosi.
//   ?kolor=tiffany / ?kolor=roz      ustawia i zapamiętuje wybór, potem znika z paska adresu.
//   ?kolor-domyslny=tiffany          to samo, ale tylko gdy na urządzeniu nic jeszcze nie wybrano
//                                    (start_url w manifest-tiffany.webmanifest: aplikacja z ekranu początkowego
//                                    ma osobną pamięć, a wybór w aplikacji ma potem pierwszeństwo).
//
// window.Kolor:
//   nazwa()          'roz' | 'tiffany'
//   ustaw(nazwa)     zapisuje wybór, przemalowuje stronę, podmienia ikony i manifest; zdarzenie 'pracownia-kolor' na window
//   plotno()         {linia, fuksja, tiul, jasny, nocLinia, nocTiul}: tusz do rysowania na płótnie i w eksportach,
//                    z tokenów --plotno-* w pracownia.css, czytany w chwili rysowania
//   rgb(hex)         [r, g, b];  rgba(hex, a) → 'rgba(r,g,b,a)'
(function () {
  'use strict';
  var KLUCZ = 'pracownia-kolor';
  var html = document.documentElement;

  function zapisany() { try { return localStorage.getItem(KLUCZ); } catch (e) { return null; } }
  function zapisz(k) { try { localStorage.setItem(KLUCZ, k); } catch (e) {} }
  function poprawny(k) { return k === 'tiffany' || k === 'roz'; }

  // podmiana plików zależnych od koloru: ikona karty, ikona ekranu początkowego, manifest
  function linki(k) {
    var t = k === 'tiffany' ? '-tiffany' : '';
    var l = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]');
    for (var i = 0; i < l.length; i++) {
      var h = l[i].getAttribute('href') || '', n;
      if (/\.png$/.test(h)) n = h.replace(/(-tiffany)?\.png$/, t + '.png');
      else if (/manifest(-tiffany)?\.webmanifest$/.test(h)) n = h.replace(/manifest(-tiffany)?\.webmanifest$/, 'manifest' + t + '.webmanifest');
      if (n && n !== h) l[i].setAttribute('href', n);
    }
  }
  function zastosuj(k) {
    if (k === 'tiffany') html.setAttribute('data-kolor', 'tiffany'); else html.removeAttribute('data-kolor');
    linki(k);
  }

  // wybór z adresu. ?kolor=%23RRGGBB to kolor bazowy w kolory.html: ten parametr zostaje nietknięty
  var wybor = zapisany();
  try {
    var p = new URLSearchParams(location.search), z = p.get('kolor'), d = p.get('kolor-domyslny');
    if (z === 'róż') z = 'roz';
    var zKolorem = poprawny(z);
    if (zKolorem) { wybor = z; zapisz(z); }
    else if (poprawny(d) && !poprawny(wybor)) { wybor = d; zapisz(d); }
    if (zKolorem || p.has('kolor-domyslny')) {
      if (zKolorem) p.delete('kolor');
      p.delete('kolor-domyslny');
      var q = p.toString();
      history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
    }
  } catch (e) {}
  var biezacy = wybor === 'tiffany' ? 'tiffany' : 'roz';
  zastosuj(biezacy);
  // linki stojące w <head> za tym skryptem (strona bez nich w zwykłej kolejności)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { linki(biezacy); });

  // inna otwarta strona Pracowni zmieniła kolor albo strona wraca z pamięci gestem cofania
  function odswiez() {
    var k = zapisany() === 'tiffany' ? 'tiffany' : 'roz';
    if (k !== biezacy) { biezacy = k; zastosuj(k); dispatchEvent(new CustomEvent('pracownia-kolor', { detail: k })); }
  }
  addEventListener('storage', function (e) { if (e.key === KLUCZ) odswiez(); });
  addEventListener('pageshow', function (e) { if (e.persisted) odswiez(); });

  var ROZ = { linia: '#FF2E93', fuksja: '#D6006E', tiul: '#FFE1EF', jasny: '#FFB0D3', nocLinia: '#FF5CA8', nocTiul: '#3A1B2B' };
  var TOKENY = { linia: '--plotno-linia', fuksja: '--plotno-fuksja', tiul: '--plotno-tiul', jasny: '--plotno-jasny', nocLinia: '--plotno-noc-linia', nocTiul: '--plotno-noc-tiul' };
  function plotno() {
    var o = {}, s = null;
    try { s = getComputedStyle(html); } catch (e) {}
    for (var k in TOKENY) {
      var v = s ? s.getPropertyValue(TOKENY[k]).trim() : '';
      o[k] = /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : ROZ[k];
    }
    return o;
  }
  function rgb(hex) {
    var h = String(hex || '').replace('#', '');
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function rgba(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  window.Kolor = {
    nazwa: function () { return biezacy; },
    ustaw: function (k) {
      k = k === 'tiffany' ? 'tiffany' : 'roz';
      zapisz(k);
      if (k === biezacy) return;
      biezacy = k; zastosuj(k);
      dispatchEvent(new CustomEvent('pracownia-kolor', { detail: k }));
    },
    plotno: plotno, rgb: rgb, rgba: rgba
  };
})();

// Ręka z rysikiem na tym urządzeniu. 'lewa': panel ustawień w .uklad (zwykle po lewej) przechodzi na prawą stronę,
// żeby lewa dłoń z Pencilem go nie zasłaniała. Panele już po prawej (.uklad.prawy) i układy trzykolumnowe zostają.
//   localStorage['pracownia-reka']  'lewa' | 'prawa' | brak = prawa. Ustawienie urządzenia.
//   ?reka=lewa / ?reka=prawa        ustawia i zapamiętuje wybór, potem znika z paska adresu.
//   window.Reka: nazwa() 'prawa'|'lewa', ustaw(n); zdarzenie 'pracownia-reka' na window
(function () {
  'use strict';
  var KLUCZ = 'pracownia-reka', html = document.documentElement;
  function czytaj() { try { return localStorage.getItem(KLUCZ) === 'lewa' ? 'lewa' : 'prawa'; } catch (e) { return 'prawa'; } }
  function zastosuj(r) { if (r === 'lewa') html.setAttribute('data-reka', 'lewa'); else html.removeAttribute('data-reka'); }
  var biezaca = czytaj();
  try {
    var p = new URLSearchParams(location.search), z = p.get('reka');
    if (z === 'lewa' || z === 'prawa') {
      biezaca = z; try { localStorage.setItem(KLUCZ, z); } catch (e) {}
      p.delete('reka'); var q = p.toString();
      history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
    }
  } catch (e) {}
  zastosuj(biezaca);
  function odswiez() { var r = czytaj(); if (r !== biezaca) { biezaca = r; zastosuj(r); dispatchEvent(new CustomEvent('pracownia-reka', { detail: r })); } }
  addEventListener('storage', function (e) { if (e.key === KLUCZ) odswiez(); });
  addEventListener('pageshow', function (e) { if (e.persisted) odswiez(); });
  window.Reka = {
    nazwa: function () { return biezaca; },
    ustaw: function (r) {
      r = r === 'lewa' ? 'lewa' : 'prawa';
      try { localStorage.setItem(KLUCZ, r); } catch (e) {}
      if (r === biezaca) return;
      biezaca = r; zastosuj(r); dispatchEvent(new CustomEvent('pracownia-reka', { detail: r }));
    }
  };
})();
