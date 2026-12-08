/* =====================================================================
   Pracownia — pełny podgląd z przybliżaniem (window.PelnyPodglad)
     PelnyPodglad.podepnij(btn, zrodlo, {tytul})
       btn: przycisk „Pełny podgląd”; zrodlo(): element SVG albo canvas do pokazania (kopia, oryginał zostaje na stronie).
       Cały ekran, białe tło (podgląd zostaje biały także w trybie ciemnym). Dwa palce przybliżają do 8×, jeden palec
       albo rysik przesuwa przybliżony rysunek, podwójne dotknięcie przełącza 2,5× i całość, kółko z Ctrl / szczypanie
       na gładziku też przybliża. SVG po każdym ruchu dostaje nowy rozmiar, więc linie zostają ostre (bez skalowania obrazu).
       Escape, „Zamknij” i gest wstecz zamykają.
   ===================================================================== */
(function (g) {
  'use strict';
  let styl = false;
  function dodajStyl() {
    if (styl) return; styl = true;
    const s = document.createElement('style');
    s.textContent =
      '.pelny-podglad{position:fixed;inset:0;z-index:250;display:flex;flex-direction:column;background:var(--papier)}' +
      '.pelny-podglad[hidden]{display:none}' +
      '.pelny-podglad .pp-pasek{flex:none;display:flex;align-items:center;gap:var(--o-3);min-height:56px;padding:0 max(var(--o-4),env(safe-area-inset-right)) 0 max(var(--o-4),env(safe-area-inset-left));border-bottom:var(--linia) solid var(--roz-linia)}' +
      '.pelny-podglad .pp-pasek b{font:700 var(--t-l)/1.1 var(--waski);flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.pelny-podglad .pp-pasek small{font-size:var(--t-xs);color:var(--atrament-2)}' +
      '.pelny-podglad .pp-obszar{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;background:#fff;touch-action:none;-webkit-user-select:none;user-select:none}' +
      '.pelny-podglad .pp-tresc{position:absolute;left:0;top:0;transform-origin:0 0}' +
      '.pelny-podglad .pp-tresc>svg,.pelny-podglad .pp-tresc>canvas,.pelny-podglad .pp-tresc>img{display:block;width:100%;height:100%;max-width:none}' +
      '@media (max-width:700px){.pelny-podglad .pp-pasek small{display:none}}';
    document.head.appendChild(s);
  }
  let el = null, obszar = null, tresc = null, tytulEl = null, otwarte = false, powrot = null;
  const w = { s: 1, x: 0, y: 0, bw: 1, bh: 1, ar: 1 };
  function zbuduj() {
    if (el) return;
    dodajStyl();
    el = document.createElement('section'); el.className = 'pelny-podglad'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pełny podgląd');
    el.innerHTML = '<div class="pp-pasek"><b></b><small>Dwa palce przybliżają, podwójne dotknięcie: 2,5× albo całość.</small>' +
      '<button class="btn alt mala" type="button" data-pp="cale">Całość</button><button class="btn mala" type="button" data-pp="zamknij">Zamknij</button></div>' +
      '<div class="pp-obszar"><div class="pp-tresc"></div></div>';
    document.body.appendChild(el);
    obszar = el.querySelector('.pp-obszar'); tresc = el.querySelector('.pp-tresc'); tytulEl = el.querySelector('.pp-pasek b');
    el.querySelector('[data-pp="zamknij"]').addEventListener('click', () => zamknij());
    el.querySelector('[data-pp="cale"]').addEventListener('click', () => { w.s = 1; srodek(); pokaz(); });
    gesty();
    addEventListener('keydown', (e) => { if (otwarte && e.key === 'Escape') { e.preventDefault(); zamknij(); } });
    addEventListener('popstate', () => { if (otwarte) zamknij(true); });
    addEventListener('resize', () => { if (otwarte) { dopasuj(); pokaz(); } });
    if (g.Dotyk) Dotyk.chron(obszar);   // dłoń przy rysiku nie przesuwa rysunku
  }
  function proporcje(n) {
    if (n instanceof SVGElement) {
      const vb = n.viewBox && n.viewBox.baseVal;
      if (vb && vb.width && vb.height) return vb.width / vb.height;
      const r = n.getBoundingClientRect(); return r.width && r.height ? r.width / r.height : 1;
    }
    return (n.width && n.height) ? n.width / n.height : 1;
  }
  function kopia(n) {
    if (n instanceof SVGElement) {
      const k = n.cloneNode(true);
      k.removeAttribute('width'); k.removeAttribute('height'); k.removeAttribute('style'); k.removeAttribute('id');
      k.querySelectorAll('[id]').forEach((x) => { if (!x.closest('defs') && !x.matches('marker, pattern, clipPath, mask, linearGradient, radialGradient, symbol')) x.removeAttribute('id'); });
      k.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      return k;
    }
    if (n instanceof HTMLCanvasElement) {   // płótno: obraz w pełnej rozdzielczości płótna
      const i = new Image(); i.alt = ''; i.src = n.toDataURL('image/png'); return i;
    }
    return n.cloneNode(true);
  }
  function dopasuj() {
    const aw = obszar.clientWidth, ah = obszar.clientHeight, m = 16;
    if (aw / ah > w.ar) { w.bh = ah - 2 * m; w.bw = w.bh * w.ar; } else { w.bw = aw - 2 * m; w.bh = w.bw / w.ar; }
  }
  function srodek() { const aw = obszar.clientWidth, ah = obszar.clientHeight; w.x = (aw - w.bw * w.s) / 2; w.y = (ah - w.bh * w.s) / 2; }
  function ogranicz() {
    const aw = obszar.clientWidth, ah = obszar.clientHeight, W = w.bw * w.s, H = w.bh * w.s;
    w.x = W <= aw ? (aw - W) / 2 : Math.min(0, Math.max(aw - W, w.x));
    w.y = H <= ah ? (ah - H) / 2 : Math.min(0, Math.max(ah - H, w.y));
  }
  let klatka = 0;
  function pokaz() {
    if (klatka) return;
    klatka = requestAnimationFrame(() => {
      klatka = 0; ogranicz();
      tresc.style.width = (w.bw * w.s) + 'px'; tresc.style.height = (w.bh * w.s) + 'px';
      tresc.style.transform = 'translate(' + w.x + 'px,' + w.y + 'px)';
    });
  }
  // przybliż do skali s, tak żeby punkt (px, py) obszaru został pod palcem
  function przybliz(s, px, py) {
    s = Math.max(1, Math.min(8, s));
    const cx = (px - w.x) / w.s, cy = (py - w.y) / w.s;
    w.s = s; w.x = px - cx * s; w.y = py - cy * s; pokaz();
  }
  function gesty() {
    const palce = new Map(); let g0 = null, ostatnieStukniecie = 0, ruszyl = false;
    const lok = (e) => { const r = obszar.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const start = () => {
      const p = [...palce.values()];
      if (p.length >= 2) g0 = { d: Math.max(1, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])), s: w.s, m: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], x: w.x, y: w.y };
      else if (p.length === 1) g0 = { p: p[0], x: w.x, y: w.y };
      else g0 = null;
    };
    obszar.addEventListener('pointerdown', (e) => {
      e.preventDefault(); try { obszar.setPointerCapture(e.pointerId); } catch (_) {}
      palce.set(e.pointerId, lok(e)); ruszyl = false; start();
    });
    obszar.addEventListener('pointermove', (e) => {
      if (!palce.has(e.pointerId) || !g0) return;
      palce.set(e.pointerId, lok(e));
      const p = [...palce.values()];
      if (p.length >= 2 && g0.d) {
        const m = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], s = Math.max(1, Math.min(8, g0.s * Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) / g0.d));
        const cx = (g0.m[0] - g0.x) / g0.s, cy = (g0.m[1] - g0.y) / g0.s;
        w.s = s; w.x = m[0] - cx * s; w.y = m[1] - cy * s; ruszyl = true; pokaz();
      } else if (p.length === 1 && g0.p) {
        const dx = p[0][0] - g0.p[0], dy = p[0][1] - g0.p[1];
        if (Math.hypot(dx, dy) > 4) ruszyl = true;
        w.x = g0.x + dx; w.y = g0.y + dy; pokaz();
      }
    });
    const koniec = (e) => {
      if (!palce.delete(e.pointerId)) return;
      if (!palce.size && !ruszyl && e.type === 'pointerup') {   // podwójne dotknięcie: 2,5× albo całość
        const t = e.timeStamp;
        if (t - ostatnieStukniecie < 320) { const [px, py] = lok(e); if (w.s > 1.05) { w.s = 1; srodek(); pokaz(); } else przybliz(2.5, px, py); ostatnieStukniecie = 0; }
        else ostatnieStukniecie = t;
      }
      start();
    };
    obszar.addEventListener('pointerup', koniec); obszar.addEventListener('pointercancel', koniec);
    obszar.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [px, py] = lok(e);
      if (e.ctrlKey || e.metaKey) przybliz(w.s * Math.exp(-e.deltaY / 200), px, py);
      else { w.x -= e.deltaX; w.y -= e.deltaY; pokaz(); }
    }, { passive: false });
    for (const t of ['gesturestart', 'gesturechange']) obszar.addEventListener(t, (e) => e.preventDefault());
  }
  function otworz(n, tytul) {
    zbuduj();
    tresc.innerHTML = ''; tresc.appendChild(kopia(n));
    tytulEl.textContent = tytul || 'Pełny podgląd';
    w.ar = proporcje(n) || 1;
    powrot = document.activeElement;
    el.hidden = false; otwarte = true;
    document.documentElement.style.overflow = 'hidden';
    try { history.pushState({ pelnyPodglad: 1 }, ''); } catch (_) {}
    dopasuj(); w.s = 1; srodek(); pokaz();
    el.querySelector('[data-pp="zamknij"]').focus({ preventScroll: true });
  }
  function zamknij(zHistorii) {
    if (!otwarte) return;
    otwarte = false; el.hidden = true; tresc.innerHTML = '';
    document.documentElement.style.overflow = '';
    try { if (!zHistorii && history.state && history.state.pelnyPodglad) history.back(); } catch (_) {}
    if (powrot && powrot.focus) powrot.focus({ preventScroll: true });
  }
  function podepnij(btn, zrodlo, o) {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const n = zrodlo();
      if (!n) return;
      otworz(n, o && (typeof o.tytul === 'function' ? o.tytul() : o.tytul));
    });
  }
  g.PelnyPodglad = { podepnij, otworz, zamknij };
})(window);
