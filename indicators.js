/* js/chart/indicators.js - Replay Chart, 6 INDICATORS. Loaded after js/core/view.js. */
'use strict';
/* ---------- 6. INDICATORS: plugins. To add one, push {name, draw(A)} (A.a..A.b = visible candle range) ---------- */
const g = $('c').getContext('2d');
const mark = (x, y, col, up) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y + (up ? -4 : 4)); g.lineTo(x - 4, y + (up ? 4 : -4)); g.lineTo(x + 4, y + (up ? 4 : -4)); g.fill(); };
const Indicators = [
  { name: 'Moving averages', draw(A) {
    S.ma.forEach(m => { if (!m.on) return; const ema = String(m.type).toUpperCase() === 'EMA'; g.strokeStyle = m.color; g.lineWidth = 1.5; g.beginPath();
      let e = null, go = false; const k = 2 / (m.n + 1), from = Math.max(0, A.a - (ema ? 5 * m.n : 0));
      for (let i = from; i <= A.b; i++) { const c = candles[i].c; let v = null;
        if (ema) { e = e === null ? c : c * k + e * (1 - k); v = i >= m.n - 1 ? e : null; }
        else if (i >= m.n - 1) { v = 0; for (let j = i - m.n + 1; j <= i; j++) v += candles[j].c; v /= m.n; }
        if (v !== null && i >= A.a) { go ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); go = true; } }
      g.stroke(); g.lineWidth = 1; }); } },
  { name: 'Fractals (5-bar, confirmed only)', draw(A) {
    if (!S.fractals) return;
    for (let i = Math.max(2, A.a); i <= Math.min(A.b, candles.length - 3); i++) { const c = candles[i];
      if ([-2, -1, 1, 2].every(d => candles[i + d].h < c.h)) mark(X(i), Y(c.h) - 9, S.down, true);
      if ([-2, -1, 1, 2].every(d => candles[i + d].l > c.l)) mark(X(i), Y(c.l) + 9, S.up, false); } } },
  { name: 'High/low of period', draw() {      // current + previous period high/low; each line starts at the wick that formed it and runs to the right edge
    const L = candles.length - 1; if (L < 0) return;
    S.periodHL.forEach(m => { if (!m.on) return; const P = m.min * 6e4, bk = t => bucket(t, P), cur = bk(candles[L].t);
      let h = -1e18, l = 1e18, ph = -1e18, pl = 1e18, hi = -1, li = -1, phi = -1, pli = -1, pb = null;
      for (let i = L; i >= 0; i--) { const b = bk(candles[i].t), c = candles[i];     // walking backwards, >= / <= keeps the EARLIEST candle that touched the extreme
        if (b === cur) { if (c.h >= h) { h = c.h; hi = i; } if (c.l <= l) { l = c.l; li = i; } }
        else { if (pb === null) pb = b; if (b !== pb) break; if (c.h >= ph) { ph = c.h; phi = i; } if (c.l <= pl) { pl = c.l; pli = i; } } }
      g.strokeStyle = g.fillStyle = m.color;
      [[h, hi, 'H', []], [l, li, 'L', []], [ph, phi, 'pH', [4, 4]], [pl, pli, 'pL', [4, 4]]].forEach(([v, idx, n, d]) => { if (idx < 0 || Math.abs(v) > 1e17) return;
        const x = X(idx), y = Y(v);                                                  // X() takes a candle INDEX (not a time)
        g.setLineDash(d); g.beginPath(); g.moveTo(x, y); g.lineTo(PW, y); g.stroke(); g.setLineDash([]);
        g.textAlign = 'right'; g.fillText(m.label + ' ' + n, PW - 4, y - 6); g.textAlign = 'left'; }); }); } },
  { name: 'Session / custom vertical lines', draw(A) {
    S.sessions.forEach(s => { if (!s.on) return; try { const [hh, mm] = s.time.split(':').map(Number), Tm = hh * 60 + mm, w = Math.max(tfMs / 6e4, 1 / 60);
      g.strokeStyle = g.fillStyle = s.color; g.setLineDash([5, 4]);
      for (let i = A.a; i <= A.b; i++) { const o = parts(candles[i].t, s.tz), m = o.hour * 60 + o.minute + o.second / 60;
        if (m <= Tm && Tm < m + w) { g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), PH); g.stroke(); g.fillText(s.label, X(i) + 3, 24); } }
      } catch (e) { console.error('session line', s.label, e); } g.setLineDash([]); }); } }
];

