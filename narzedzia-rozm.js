/* =====================================================================
   Narzędzia — 4. Tabela rozmiarów
   Przyrosty od rozmiaru bazowego, przykłady do edycji, ½ obwodów,
   nadpisywanie komórek, CSV (BOM, ;), TSV do schowka, wydruk.
   ===================================================================== */
(function () {
  'use strict';
  const { $, $$, store, esc, saveFile, copy, slug, printWith } = NZ;
  const R = (n, v, dn, up) => ({ n, v: v == null ? '' : String(v).replace('.', ','), dn: dn == null ? '' : String(dn).replace('.', ','), up: up == null ? '' : String(up).replace('.', ',') });
  const NAZWY = ['Obwód biustu', 'Obwód talii', 'Obwód bioder', 'Szerokość ramion', 'Długość przodu do talii', 'Długość pleców do talii', 'Długość rękawa', 'Długość wyrobu'];
  const DEF_ROWS = () => NAZWY.map(n => R(n));
  const DAMSKIE = () => [[88, 4], [70, 4], [94, 4], [38, 1], [44, .5], [41, .5], [60, 1], [100, 2]].map(([v, d], i) => R(NAZWY[i], v, d, d));
  const PRZYKLADY = {
    damskie: { rows: DAMSKIE, list: '34, 36, 38, 40, 42, 44, 46', base: 2 },
    litery: { rows: DAMSKIE, list: 'XS, S, M, L, XL', base: 2 },
    dzieciece: { rows: () => [R('Wzrost', 122, 6, 6), R('Obwód klatki piersiowej', 62, 2, 2), R('Obwód talii', 58, 1.5, 1.5), R('Obwód bioder', 66, 2, 2), R('Długość rękawa', 42, 2.5, 2.5), R('Długość wyrobu', 48, 3, 3)],
      list: '104, 110, 116, 122, 128, 134, 140', base: 3 }
  };

  const sz = {
    rows: store.get('szRows', null) || DEF_ROWS(), list: store.get('szList', 'XS, S, M, L, XL'), base: store.get('szBase', 2), unit: store.get('szUnit', 'cm'),
    name: store.get('szName', ''), przyklad: store.get('szPrzyklad', ''), half: store.get('szHalf', false), over: store.get('szOver', {})
  };
  $('#szList').value = sz.list; $('#szUnit').value = sz.unit; $('#szName').value = sz.name; $('#szHalf').checked = sz.half;

  const sizes = () => $('#szList').value.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
  const fmt = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
  const czyObwod = n => /^obw[oó]d/i.test(String(n).trim());

  function renderSzIn() {
    $('#szIn tbody').innerHTML = sz.rows.map((r, i) => `<tr data-i="${i}">
      <td><input type="text" class="nazwa" data-k="n" value="${esc(r.n)}" aria-label="Nazwa wymiaru"></td>
      <td><input type="text" data-k="v" inputmode="decimal" value="${esc(r.v)}" placeholder="wpisz" aria-label="${esc(r.n)}, rozmiar bazowy"></td>
      <td><input type="text" data-k="dn" inputmode="decimal" value="${esc(r.dn)}" placeholder="np. 4" aria-label="${esc(r.n)}, skok w dół"></td>
      <td><input type="text" data-k="up" inputmode="decimal" value="${esc(r.up)}" placeholder="np. 4" aria-label="${esc(r.n)}, skok w górę"></td>
      <td><button type="button" class="btn alt kwadrat" aria-label="Usuń wiersz ${esc(r.n)}" data-del="${i}"></button></td></tr>`).join('');
  }
  function renderBaseSel() {
    const L = sizes(); if (sz.base >= L.length) sz.base = Math.max(0, Math.floor(L.length / 2));
    $('#szBase').innerHTML = L.map((x, i) => `<option value="${i}" ${i == sz.base ? 'selected' : ''}>${esc(x)}</option>`).join('');
  }
  // wiersze wyniku: [{n, cells:[{v, over}], polowa, brak, ri}]
  function wiersze() {
    const L = sizes(), b = sz.base, out = [];
    sz.rows.forEach((r, ri) => {
      const v = num(r.v), dn = num(r.dn) ?? 0, up = num(r.up) ?? 0;
      const cells = L.map((_, i) => {
        const o = sz.over[ri + ':' + i];
        if (o != null && o !== '') return { v: o, over: true, x: num(o) };
        if (v == null) return { v: '—', x: null };
        const x = i < b ? v - dn * (b - i) : v + up * (i - b); return { v: fmt(x), x };
      });
      out.push({ n: r.n, cells, brak: v == null, ri });
      if (sz.half && czyObwod(r.n)) out.push({ n: r.n + ' (½)', cells: cells.map(c => ({ v: c.x == null ? '—' : fmt(c.x / 2) })), polowa: true });
    });
    return out;
  }
  function table() {
    const L = sizes();
    return [['Wymiar (' + $('#szUnit').value + ')', ...L], ...wiersze().map(w => [w.n, ...w.cells.map(c => c.v === '—' ? '' : c.v)])];
  }
  function renderSzOut() {
    const L = sizes(), b = sz.base;
    $('#sizeOut').innerHTML = '<thead><tr><th>Wymiar (' + esc($('#szUnit').value) + ')</th>' + L.map((x, i) => `<th class="${i === b ? 'baza' : ''}">${esc(x)}${i === b ? '<span class="sr"> (bazowy)</span>' : ''}</th>`).join('') + '</tr></thead><tbody>' +
      wiersze().map(w => `<tr class="${w.polowa ? 'polowa' : ''} ${w.brak ? 'brak' : ''}"><td>${esc(w.n)}${w.brak ? '<span class="sr"> brak wartości bazowej</span>' : ''}</td>` +
        w.cells.map((c, i) => `<td class="${i === b ? 'baza' : ''} ${c.over ? 'nadpis' : ''}" ${w.polowa ? '' : `data-r="${w.ri}" data-c="${i}"`}>${esc(c.v)}</td>`).join('') + '</tr>').join('') + '</tbody>';
    $('#szClearOver').hidden = !Object.keys(sz.over).length;
    store.set('szRows', sz.rows); store.set('szList', $('#szList').value); store.set('szBase', sz.base); store.set('szUnit', $('#szUnit').value);
    store.set('szName', sz.name); store.set('szPrzyklad', sz.przyklad); store.set('szHalf', sz.half); store.set('szOver', sz.over);
  }
  const maLiczby = () => sz.rows.some(r => num(r.v) != null || num(r.dn) != null || num(r.up) != null);
  const edytowano = () => { if (sz.przyklad) { sz.przyklad = ''; } };

  $('#szIn').addEventListener('input', e => {
    const tr = e.target.closest('tr'); if (!tr || !e.target.dataset.k) return;
    sz.rows[+tr.dataset.i][e.target.dataset.k] = e.target.value; edytowano(); renderSzOut();
  });
  $('#szIn').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    sz.rows.splice(+b.dataset.del, 1); sz.over = {}; edytowano(); renderSzIn(); renderSzOut();
  });
  $('#szAdd').addEventListener('click', () => {
    sz.rows.push(R('Nowy wymiar')); renderSzIn(); renderSzOut();
    const ins = $$('#szIn input.nazwa'); ins[ins.length - 1].focus(); ins[ins.length - 1].select();
  });
  // potwierdzenie w miejscu (Arkusz.potwierdz, bez okna systemowego): pod rzędem przycisków albo pod polem przykładu
  $('#szReset').addEventListener('click', async e => {
    if (maLiczby() && !await Arkusz.potwierdz(e.currentTarget, { pytanie: 'Przywrócić domyślne wiersze? Wpisane liczby znikną.', tak: 'Przywróć wiersze' })) return;
    sz.rows = DEF_ROWS(); sz.over = {}; sz.przyklad = ''; renderSzIn(); renderSzOut();
  });
  $('#szPreset').addEventListener('change', async e => {
    const sel = e.target, id = sel.value, p = PRZYKLADY[id]; if (!p) return;
    if (maLiczby() && !await Arkusz.potwierdz(sel.closest('.pole') || sel, { pytanie: 'Zastąpić obecne wartości przykładem?', tak: 'Zastąp wartości' })) { sel.value = ''; return; }
    sz.rows = p.rows(); $('#szList').value = p.list; sz.base = p.base; sz.over = {}; sz.przyklad = id;
    renderSzIn(); renderBaseSel(); renderSzOut(); sel.value = '';
  });
  $('#szList').addEventListener('input', () => { sz.over = {}; edytowano(); renderBaseSel(); renderSzOut(); });
  $('#szBase').addEventListener('change', () => { sz.base = +$('#szBase').value; edytowano(); renderSzOut(); });
  $('#szUnit').addEventListener('change', renderSzOut);
  $('#szName').addEventListener('input', () => { sz.name = $('#szName').value; renderSzOut(); });
  $('#szHalf').addEventListener('change', () => { sz.half = $('#szHalf').checked; renderSzOut(); });
  $('#szClearOver').addEventListener('click', () => { sz.over = {}; renderSzOut(); });

  // nadpisanie komórki: dwukrotne dotknięcie
  // (iPad: dblclick nie zawsze przychodzi z dotyku, więc liczymy też dwa szybkie dotknięcia)
  let ostatni = { td: null, t: 0 };
  $('#sizeOut').addEventListener('click', e => {
    const td = e.target.closest('td[data-r]'); if (!td) return;
    const t = performance.now();
    if (ostatni.td === td && t - ostatni.t < 400) { ostatni = { td: null, t: 0 }; edytuj(td); } else ostatni = { td, t };
  });
  $('#sizeOut').addEventListener('dblclick', e => { const td = e.target.closest('td[data-r]'); if (td) edytuj(td); });
  function edytuj(td) {
    if (td.querySelector('input')) return;
    const k = td.dataset.r + ':' + td.dataset.c, stara = td.textContent === '—' ? '' : td.textContent;
    td.innerHTML = `<input type="text" inputmode="decimal" value="${esc(stara)}" aria-label="Własna wartość">`;
    const inp = td.querySelector('input'); inp.focus(); inp.select();
    const koniec = zapisz => {
      if (zapisz) { const v = inp.value.trim(); if (v === '') delete sz.over[k]; else sz.over[k] = v.replace('.', ','); }
      renderSzOut();
    };
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') inp.blur(); if (ev.key === 'Escape') { inp.dataset.anuluj = '1'; inp.blur(); } });
    inp.addEventListener('blur', () => koniec(!inp.dataset.anuluj));
  }

  const plik = () => 'tabela-rozmiarow' + (sz.name.trim() ? '-' + slug(sz.name, '') : '') + (sz.przyklad ? '-przyklad' : '') + '.csv';
  $('#szCsv').addEventListener('click', () => {
    const csv = table().map(r => r.map(c => { c = String(c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\r\n');
    saveFile(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), plik(), 'Pobrano CSV');
  });
  $('#szCopy').addEventListener('click', () => copy(table().map(r => r.join('\t')).join('\n'), 'Skopiowano tabelę'));
  $('#szPdf').addEventListener('click', () => {
    const t = table(), L = sizes(), data = new Date().toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    printWith('<h1>' + esc(sz.name.trim() || 'Tabela rozmiarów') + '</h1><p>' + esc(data) + ', rozmiar bazowy ' + esc(L[sz.base] || '') + '</p><table><thead><tr>' +
      t[0].map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + t.slice(1).map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table><p style="margin-top:10pt">Przykład. Wartości i skoki są tylko punktem wyjścia. Sprawdź je z normą (np. PN) albo z prowadzącą.</p>',
      'size:A4 ' + (L.length > 6 ? 'landscape' : 'portrait') + ';margin:12mm');
  });
  renderSzIn(); renderBaseSel(); renderSzOut();
  NZ.rozm = { sz, table };
})();
