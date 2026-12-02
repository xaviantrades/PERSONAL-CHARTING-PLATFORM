/* js/chart/render.js - Replay Chart, 9 RENDER. Loaded after js/chart/news.js. */
'use strict';
/* ---------- 9. RENDER ---------- */
function resize() { const r = $('cv').getBoundingClientRect(), d = devicePixelRatio || 1; W = r.width; H = r.height;
  $('c').width = W * d; $('c').height = H * d; g.setTransform(d, 0, 0, d, 0, 0); PW = Math.max(50, W - AX); PH = Math.max(50, H - AY); }
// time-axis label steps: pick the smallest step that leaves >= 90px between labels
const TSTEPS = [[1e3], [5e3], [15e3], [3e4], [6e4], [3e5], [9e5], [18e5], [36e5], [72e5], [144e5], [432e5], [864e5], [1728e5], [432e6], [864e6], [0, 1], [0, 3], [0, 12]];  // [ms] or [0, months]
function render() {
  const th = T(); g.fillStyle = th.bg; g.fillRect(0, 0, W, H); g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  const n = candles.length;
  if (!n) { g.fillStyle = th.text; g.fillText('Load a CSV, choose a start time, then press Start.', 20, 30); return; }
  if (V.off > 0 && n > V.lastN) V.off += n - V.lastN; V.lastN = n;                 // keep view still when scrolled back
  const minOff = Math.min(0, 2 + PAD - PW / V.bw);                                  // negative offset = chart shifted LEFT (empty space on the right)
  V.off = Math.max(minOff, Math.min(V.off, Math.max(0, n - 5)));
  const ia = Math.floor(n - 1 + PAD - V.off - PW / V.bw), ib = Math.ceil(n - 1 + PAD - V.off);
  const A = { a: Math.max(0, ia), b: Math.min(n - 1, ib) }; if (A.a > A.b) A.a = A.b;
  X = i => PW - (n - 1 - i + PAD - V.off) * V.bw;
  let hi = -1e18, lo = 1e18; for (let i = A.a; i <= A.b; i++) { hi = Math.max(hi, candles[i].h); lo = Math.min(lo, candles[i].l); }
  if (window.Trade) { const r = Trade.range(lo, hi); lo = r[0]; hi = r[1]; }          // keep open trade lines (SL / TP / entry) in view
  const pad = ((hi - lo) || Math.abs(hi) * 1e-3 || 1e-3) * .08; hi += pad; lo -= pad; V.hi = hi; V.lo = lo; Y = p => (hi - p) / (hi - lo) * PH;
  // price axis (+ optional grid)
  const rough = (hi - lo) / 8, mag = 10 ** Math.floor(Math.log10(rough)), st = [1, 2, 5, 10].map(m => m * mag).find(s => s >= rough) || mag;
  for (let p = Math.ceil(lo / st) * st; p < hi; p += st) { const y = Y(p);
    if (S.grid) { g.strokeStyle = th.grid; g.beginPath(); g.moveTo(0, y); g.lineTo(PW, y); g.stroke(); }
    g.fillStyle = th.text; g.fillText(fmtP(p), PW + 6, y); }
  // time axis: labels on round times in the DISPLAY timezone (dates at midnight), generated for candles and the empty future area
  const it = TSTEPS.find(s => (s[0] ? s[0] >= tfMs && s[0] / tfMs * V.bw >= 90 : (s[1] * 30.4 * 864e5) / tfMs * V.bw >= 90)) || TSTEPS[TSTEPS.length - 1];
  const key = t => it[0] ? bucket(t, it[0]) : (o => Math.floor((o.year * 12 + o.month - 1) / it[1]))(parts(t, S.tz));
  const i0 = Math.max(0, ia); let pk = i0 > 0 ? key(ct(i0 - 1)) : null; g.textAlign = 'center';
  for (let i = i0; i <= ib; i++) { const t = ct(i), k = key(t); if (k === pk) continue; pk = k; const x = X(i); if (x < 10 || x > PW - 10) continue;
    let txt, bold = false;
    if (it[0]) { const o = parts(bucket(t, it[0]), S.tz);
      if (it[0] >= 864e5 || (!o.hour && !o.minute && !o.second)) { txt = o.day === 1 && it[0] >= 864e5 ? MONTHS[o.month - 1] : o.day + ' ' + MONTHS[o.month - 1]; bold = true; }
      else txt = p2(o.hour) + ':' + p2(o.minute) + (it[0] < 6e4 ? ':' + p2(o.second) : ''); }
    else { const o = parts(t, S.tz); txt = o.month === 1 || it[1] === 12 ? String(o.year) : MONTHS[o.month - 1]; bold = true; }
    if (S.grid) { g.strokeStyle = th.grid; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, PH); g.stroke(); }
    g.strokeStyle = th.axis; g.beginPath(); g.moveTo(x, PH); g.lineTo(x, PH + 4); g.stroke();
    g.font = (bold ? 'bold ' : '') + '11px system-ui, sans-serif'; g.fillStyle = th.text; g.fillText(txt, x, PH + 13); }
  g.textAlign = 'left'; g.font = '11px system-ui, sans-serif';
  g.strokeStyle = th.axis; g.beginPath(); g.moveTo(PW + .5, 0); g.lineTo(PW + .5, PH + .5); g.lineTo(0, PH + .5); g.stroke();   // axis borders (no grid)
  // candles + overlays (clipped to the plot area)
  g.save(); g.beginPath(); g.rect(0, 0, PW, PH); g.clip();
  const bw = Math.max(1, V.bw * .7);
  for (let i = A.a; i <= A.b; i++) { const c = candles[i], x = X(i); g.strokeStyle = g.fillStyle = c.c >= c.o ? S.up : S.down;
    g.beginPath(); g.moveTo(x, Y(c.h)); g.lineTo(x, Y(c.l)); g.stroke(); g.fillRect(x - bw / 2, Math.min(Y(c.o), Y(c.c)), bw, Math.max(1, Math.abs(Y(c.o) - Y(c.c)))); }
  Indicators.forEach(ind => { try { ind.draw(A); } catch (e) { console.error(ind.name, e); } });
  drawDrawings(); drawNews(A); g.restore();
  // last price line + tag
  const L = candles[n - 1], ly = Y(L.c), lc = L.c >= L.o ? S.up : S.down;
  g.strokeStyle = lc; g.globalAlpha = .5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, ly); g.lineTo(PW, ly); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  g.fillStyle = lc; g.fillRect(PW, ly - 8, AX, 16); g.fillStyle = '#fff'; g.fillText(fmtP(L.c), PW + 6, ly);
  if (window.Trade) Trade.draw();                                                    // on-chart orders (trading.js)
  // crosshair
  let hc = L;
  if (V.mx >= 0 && V.mx < PW && V.my < PH) {
    g.strokeStyle = th.cross; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(V.mx, 0); g.lineTo(V.mx, PH); g.moveTo(0, V.my); g.lineTo(PW, V.my); g.stroke(); g.setLineDash([]);
    const ci = Math.round(idxAt(V.mx)), tt = fmtFull(idxToT(ci)), tw = g.measureText(tt).width + 12, tx = Math.max(0, Math.min(PW - tw, V.mx - tw / 2));
    g.fillStyle = th.tag; g.fillRect(PW, V.my - 8, AX, 16); g.fillRect(tx, PH + 2, tw, 17); g.fillStyle = th.tagText;
    g.fillText(fmtP(priceAt(V.my)), PW + 6, V.my); g.fillText(tt, tx + 6, PH + 11);
    hc = candles[Math.max(0, Math.min(n - 1, ci))];
  }
  g.fillStyle = th.text; g.fillText(`${$('ticker').value} ${tfLabel(tfMs)}  O ${fmtP(hc.o)}  H ${fmtP(hc.h)}  L ${fmtP(hc.l)}  C ${fmtP(hc.c)}`, 8, 10);
  if (tip) { const w = g.measureText(tip).width + 12; const tx = Math.max(0, Math.min(PW - w, V.mx - w / 2)); g.fillStyle = th.tag; g.fillRect(tx, 24, w, 18); g.fillStyle = th.tagText; g.fillText(tip, tx + 6, 33); }
}
function frame(now) {
  const dt = Math.min(now - R.last, 250); R.last = now; if (R.playing) step(dt);
  $('play').textContent = R.playing ? '⏸' : '▶'; $('clock').textContent = loadMsg || (R.bars ? fmtFull(R.clock, 1) + '  ' + S.tz : '');
  renderNews(); render(); requestAnimationFrame(frame);
}

