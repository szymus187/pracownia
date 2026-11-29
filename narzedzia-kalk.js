/* =====================================================================
   Narzędzia — 3. Kalkulator płótna
   Źródło prawdy: wymiar w milimetrach (wMm, hMm). Pola tylko wyświetlają
   wartość w bieżącej jednostce, więc zmiana jednostki niczego nie zaokrągla.
   ===================================================================== */
(function () {
  'use strict';
  const { $, store, seg, segUstaw, copy, liczba } = NZ;
  const MM = { cm: 10, mm: 1, in: 25.4 };
  const POKAZ = { cm: 2, mm: 1, in: 2 };   // miejsca po przecinku tylko do wyświetlenia
  const A4_MP = 2480 * 3508 / 1e6;         // punkt kalibracji warstw: A4 300 dpi

  // presety: mm (druk) albo px (Procreate, social)
  const DRUK = [['A6', 105, 148], ['A5', 148, 210], ['A4', 210, 297], ['A3', 297, 420], ['A2', 420, 594]];
  const PRO = [['ipad', 'Ekran iPada Pro 11"', 2388, 1668, 264], ['k2048', 'Kwadrat 2048', 2048, 2048, 300], ['k4096', 'Kwadrat 4096', 4096, 4096, 300], ['szkic', 'Szkic 3000 × 3000', 3000, 3000, 300]];
  const SOC = [['ig45', 'Post 4:5', 1080, 1350], ['igk', 'Kwadrat 1080', 1080, 1080], ['story', 'Stories i Reels', 1080, 1920], ['pin', 'Pinterest', 1000, 1500], ['p169', 'Prezentacja 16:9', 1920, 1080]];

  const s = Object.assign({ wMm: 210, hMm: 297, unit: 'cm', dpi: 300, orient: 'p', preset: 'A4' }, store.get('kalk', {}));
  const zapisz = () => store.set('kalk', s);
  const px = mm => Math.round(mm / 25.4 * s.dpi);

  $('#prDruk').innerHTML = DRUK.map(([n]) => `<button type="button" data-p="${n}" aria-pressed="false">${n}</button>`).join('');
  $('#prPro').innerHTML = PRO.map(([id, n]) => `<button type="button" data-p="${id}" aria-pressed="false">${n}</button>`).join('');
  $('#prSoc').innerHTML = SOC.map(([id, n]) => `<button type="button" data-p="${id}" aria-pressed="false">${n}</button>`).join('');
  const SEGI = ['#prDruk', '#prPro', '#prSoc'].map(x => $(x));

  function ustawDpi(d) {
    const sel = $('#cD');
    if (![...sel.options].some(o => +o.value === d)) { const o = document.createElement('option'); o.textContent = String(d); sel.appendChild(o); }
    sel.value = String(d); s.dpi = d;
  }
  function preset(id) {
    const dr = DRUK.find(p => p[0] === id), pr = PRO.find(p => p[0] === id), so = SOC.find(p => p[0] === id);
    if (dr) {
      const [a, b] = [dr[1], dr[2]];
      [s.wMm, s.hMm] = s.orient === 'l' ? [b, a] : [a, b]; ustawDpi(300);
    } else if (pr || so) {
      const [, , w, h, d] = pr || so; const dpi = d || 72;
      ustawDpi(dpi); s.wMm = w / dpi * 25.4; s.hMm = h / dpi * 25.4;
      if (w !== h) s.orient = w > h ? 'l' : 'p';
    } else return;
    s.preset = id;
  }
  function pokazPola() {
    const k = MM[s.unit], m = Math.pow(10, POKAZ[s.unit]);
    $('#cW').value = String(Math.round(s.wMm / k * m) / m);
    $('#cH').value = String(Math.round(s.hMm / k * m) / m);
    $('#cU').value = s.unit; $('#cD').value = String(s.dpi);
  }
  function oznacz() {
    SEGI.forEach(g => [...g.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', b.dataset.p === s.preset ? 'true' : 'false')));
    segUstaw($('#orient'), 'o', s.orient);
  }
  function licz() {
    const w = px(s.wMm), h = px(s.hMm), ok = w > 0 && h > 0;
    $('#cOut').textContent = ok ? w + ' × ' + h + ' px' : '–';
    const mp = w * h / 1e6;
    const mpT = liczba(mp, 1), odmK = (n, j, d, w) => n === 1 ? j : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? d : w;
    $('#cOut2').textContent = ok ? mpT + (mpT.includes(',') ? ' megapiksela' : ' ' + odmK(+mpT, 'megapiksel', 'megapiksele', 'megapikseli')) + ' przy ' + s.dpi + ' dpi, czyli ' + liczba(s.wMm / 10, 2) + ' × ' + liczba(s.hMm / 10, 2) + ' cm.' : 'Wpisz szerokość i wysokość.';
    const p150 = [Math.round(s.wMm / 25.4 * 150), Math.round(s.hMm / 25.4 * 150)], p300 = [Math.round(s.wMm / 25.4 * 300), Math.round(s.hMm / 25.4 * 300)];
    $('#cDpiRow').textContent = ok ? 'Przy 150 dpi (podgląd): ' + p150.join(' × ') + ' px, przy 300 dpi (druk): ' + p300.join(' × ') + ' px.' : '';
    ['#cCopy', '#cCopyW', '#cCopyH'].forEach(x => { $(x).disabled = !ok; });
    const ostrz = [];
    if (Math.max(w, h) > 16384) ostrz.push('Procreate nie utworzy płótna powyżej 16 384 px na bok.');
    if (mp > 100) ostrz.push('Bardzo duże płótno, w Procreate zmieści się najwyżej kilka warstw.');
    $('#cWarn').hidden = !ostrz.length; $('#cWarn').innerHTML = ostrz.length ? '<b>Uwaga.</b> ' + ostrz.join(' ') : '';
    const kal = +$('#cKal').value;
    $('#cLayers').textContent = !ok ? '' : kal > 0
      ? (n => '≈ ' + n + ' ' + odmK(n, 'warstwa', 'warstwy', 'warstw') + ' (orientacyjnie)')(Math.min(999, Math.max(1, Math.round(kal * A4_MP / mp))))
      : 'Wpisz raz liczbę z Procreate, a kalkulator oszacuje warstwy dla każdego płótna.';
    // druga karta zasilana tym samym stanem
    if (ok) { $('#pW').value = w; $('#pH').value = h; $('#pD').value = s.dpi; }
    odwrotnie(); zapisz();
  }
  function odwrotnie() {
    const pw = +$('#pW').value, ph = +$('#pH').value, pd = +$('#pD').value || 1;
    const ok = pw > 0 && ph > 0;
    $('#pOut').textContent = ok ? liczba(pw / pd * 2.54, 2) + ' × ' + liczba(ph / pd * 2.54, 2) + ' cm' : '–';
    $('#pOut2').textContent = ok ? liczba(pw / pd, 2) + ' × ' + liczba(ph / pd, 2) + ' cala przy ' + pd + ' dpi.' : '';
  }

  SEGI.forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; preset(b.dataset.p); pokazPola(); oznacz(); licz(); }));
  seg($('#orient'), b => {
    const o = b.dataset.o; if (o === s.orient) return;
    s.orient = o;
    if ((o === 'l') !== (s.wMm > s.hMm) && s.wMm !== s.hMm) [s.wMm, s.hMm] = [s.hMm, s.wMm];
    pokazPola(); oznacz(); licz();
  });
  function edycja(e, klucz) {
    const v = parseFloat(String(e.target.value).replace(',', '.'));
    if (!(v >= 0)) return;
    s[klucz] = v * MM[s.unit]; s.preset = null; oznacz(); licz();
  }
  $('#cW').addEventListener('input', e => edycja(e, 'wMm'));
  $('#cH').addEventListener('input', e => edycja(e, 'hMm'));
  $('#cU').addEventListener('change', () => { s.unit = $('#cU').value; pokazPola(); licz(); });
  $('#cD').addEventListener('change', () => { s.dpi = +$('#cD').value; if (s.preset && !DRUK.some(p => p[0] === s.preset)) s.preset = null; oznacz(); licz(); });
  ['#pW', '#pH', '#pD'].forEach(x => $(x).addEventListener('input', odwrotnie));
  $('#cKal').value = store.get('kalkWarstwy', '') || '';
  $('#cKal').addEventListener('input', () => { store.set('kalkWarstwy', $('#cKal').value); licz(); });
  $('#cCopy').addEventListener('click', () => { const t = px(s.wMm) + ' × ' + px(s.hMm); copy(t, 'Skopiowano ' + t); });
  $('#cCopyW').addEventListener('click', () => copy(String(px(s.wMm)), 'Skopiowano szerokość ' + px(s.wMm)));
  $('#cCopyH').addEventListener('click', () => copy(String(px(s.hMm)), 'Skopiowano wysokość ' + px(s.hMm)));

  ustawDpi(s.dpi); pokazPola(); oznacz(); licz();
  NZ.kalk = s;
})();
