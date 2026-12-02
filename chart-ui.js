/* js/trading/chart-ui.js - trading simulator, 4 ON-CHART UI. Loaded after js/trading/engine.js. */
'use strict';
(() => {
/* ---- from the earlier trading files (js/trading/...) ---- */
const { ST, cfg, persist, dirty } = TR;  // state.js
const { sgn, pr, rp, pipOf, bidNow, floating, netIf, fmtT } = TR;  // market.js
const { find, closeNow, clampLevel, clampPending, addDefault } = TR;  // engine.js
/* ---------- 4. ON-CHART UI (TradingView style: drag the SL / TP / pending lines) ---------- */
const C = { buy: '#2962ff', sell: '#f23645', sl: '#f23645', tp: '#089981' };
let hits = [], lines = [], tags = [], drag = null, rng = [0, 1];
const vis = y => y > -12 && y < PH + 12, sideCol = s => s === 'buy' ? C.buy : C.sell;
function hline(y, x0, col, dash, w) { g.strokeStyle = col; g.lineWidth = w || 1; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y); g.lineTo(PW, y); g.stroke(); g.setLineDash([]); g.lineWidth = 1; }
function zone(x0, y1, y2, col) { g.globalAlpha = .08; g.fillStyle = col; g.fillRect(x0, Math.min(y1, y2), PW - x0, Math.abs(y2 - y1)); g.globalAlpha = 1; }
function label(ax, y, segs) {                         // row of boxes; segments with .hit are clickable
  const ws = segs.map(s => Math.ceil(g.measureText(s.txt).width) + 14), tw = ws.reduce((a, b) => a + b, 0);
  let x = Math.max(6, Math.min(ax, PW - tw - 6));
  segs.forEach((s, i) => {
    g.fillStyle = s.fill; g.fillRect(x, y - 9, ws[i], 18);
    if (s.line) { g.strokeStyle = s.line; g.strokeRect(x + .5, y - 8.5, ws[i] - 1, 17); }
    g.fillStyle = s.col; g.textAlign = 'center'; g.fillText(s.txt, x + ws[i] / 2, y); g.textAlign = 'left';
    if (s.hit) hits.push(Object.assign({ x, y: y - 9, w: ws[i] }, s.hit)); x += ws[i]; });
}
function lvl(o, w, x0, entry, ax, kind) {             // SL or TP line of a position / pending order
  const v = o[w]; if (v == null) return; const y = Y(v); if (!vis(y)) return;
  const col = w === 'sl' ? C.sl : C.tp, th = T(), cs = o.cs != null ? o.cs : cfg.comm * o.lots;
  const net = netIf(o.side, o.sym, o.lots, entry, v, cs), pips = Math.abs(v - entry) / pipOf(o.sym);
  hline(y, x0, col, [5, 4], 1.2); tags.push({ y, col, txt: pr(o.sym, v) });
  label(ax, y, [{ txt: `${w.toUpperCase()}  ${sgn(net)}  ${pips.toFixed(1)}p`, fill: col, col: '#fff', hit: { act: 'drag', kind, id: o.id, lw: w } },
                { txt: '✕', fill: th.bg, line: col, col, hit: { act: 'rm' + w, kind, id: o.id } }]);
  lines.push({ y, x0, kind, id: o.id, w });
}
function drawPos(p) {
  const th = T(), buy = p.side === 'buy', col = sideCol(p.side), id = { kind: 'pos', id: p.id };
  const ex = X(tToIdx(p.t)), x0 = Math.max(0, Math.min(PW - 4, ex)), y = Y(p.entry), fl = floating(p);
  if (p.tp != null) zone(x0, y, Y(p.tp), C.tp); if (p.sl != null) zone(x0, y, Y(p.sl), C.sl);
  if (vis(y)) {
    hline(y, x0, col, [], 1.3); tags.push({ y, col, txt: pr(p.sym, p.entry) });
    const segs = [{ txt: sgn(fl), fill: fl >= 0 ? C.tp : C.sl, col: '#fff' }, { txt: (buy ? 'BUY ' : 'SELL ') + p.lots.toFixed(2), fill: th.bg, line: col, col }];
    if (p.sl == null) segs.push({ txt: '+SL', fill: th.bg, line: C.sl, col: C.sl, hit: Object.assign({ act: 'addsl' }, id) });
    if (p.tp == null) segs.push({ txt: '+TP', fill: th.bg, line: C.tp, col: C.tp, hit: Object.assign({ act: 'addtp' }, id) });
    segs.push({ txt: '✕', fill: th.bg, line: th.axis, col: th.text, hit: Object.assign({ act: 'close' }, id) });
    label(ex + 10, y, segs);
  }
  lvl(p, 'sl', x0, p.entry, ex + 10, 'pos'); lvl(p, 'tp', x0, p.entry, ex + 10, 'pos');
}
function drawOrd(o) {
  const th = T(), col = sideCol(o.side), ex = X(tToIdx(o.t)), x0 = Math.max(0, Math.min(PW - 4, ex)), y = Y(o.price), id = { kind: 'ord', id: o.id };
  if (vis(y)) {
    hline(y, x0, col, [6, 4], 1.3); tags.push({ y, col, txt: pr(o.sym, o.price) });
    label(ex + 10, y, [{ txt: `${o.side.toUpperCase()} ${o.kind.toUpperCase()} ${o.lots.toFixed(2)}`, fill: th.bg, line: col, col, hit: Object.assign({ act: 'drag', lw: 'price' }, id) },
                       { txt: '✕', fill: th.bg, line: th.axis, col: th.text, hit: Object.assign({ act: 'cancel' }, id) }]);
    lines.push({ y, x0, kind: 'ord', id: o.id, w: 'price' });
  }
  lvl(o, 'sl', x0, o.price, ex + 10, 'ord'); lvl(o, 'tp', x0, o.price, ex + 10, 'ord');
}
function drawHist() {                                 // closed trades: entry arrow, exit dot, dashed line; hover for details
  const sym = R.sym;
  for (let i = ST.hist.length - 1; i >= 0; i--) {
    const h = ST.hist[i]; if (h.sym !== sym) continue;
    const xe = X(tToIdx(h.t)), xx = X(tToIdx(h.tc)); if (Math.max(xe, xx) < 0 || Math.min(xe, xx) > PW) continue;
    const ye = Y(h.entry), yx = Y(h.exit), col = h.pnl >= 0 ? C.tp : C.sl, up = h.side === 'buy';
    g.strokeStyle = col; g.globalAlpha = .75; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(xe, ye); g.lineTo(xx, yx); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = sideCol(h.side); g.beginPath(); g.moveTo(xe, ye + (up ? -5 : 5)); g.lineTo(xe - 5, ye + (up ? 5 : -5)); g.lineTo(xe + 5, ye + (up ? 5 : -5)); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(xx, yx, 3.5, 0, 7); g.fill();
    if (Math.hypot(V.mx - xe, V.my - ye) < 8 || Math.hypot(V.mx - xx, V.my - yx) < 8)
      tip = `${h.side.toUpperCase()} ${h.lots.toFixed(2)} ${h.sym}  ${pr(h.sym, h.entry)} -> ${pr(h.sym, h.exit)}  ${sgn(h.pnl)} (${h.reason})  ${fmtT(h.t)} -> ${fmtT(h.tc)}`;
  }
}
function draw() {
  hits = []; lines = []; tags = [];
  if (!R.bars || !candles.length) return;
  const sym = R.sym; ST.bid[sym] = bidNow(sym);
  g.save(); g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.save(); g.beginPath(); g.rect(0, 0, PW, PH); g.clip();
  drawHist(); ST.ord.forEach(o => { if (o.sym === sym) drawOrd(o); }); ST.pos.forEach(p => { if (p.sym === sym) drawPos(p); });
  g.restore();
  tags.forEach(t => { if (t.y < 0 || t.y > PH) return; g.fillStyle = t.col; g.fillRect(PW, t.y - 8, AX, 16); g.fillStyle = '#fff'; g.fillText(t.txt, PW + 6, t.y); });
  g.restore();
}
function ext(lo, hi) {                                // extra price range needed to keep the trade lines in view (only if reasonably close)
  const span = (hi - lo) || 1e-9, band = Math.max(span * 3, 80 * pipOf(R.sym)), a = lo - band, b = hi + band; let l = Infinity, h = -Infinity;   // levels further away than this stay off-screen
  const take = v => { if (v != null && v >= a && v <= b) { l = Math.min(l, v); h = Math.max(h, v); } };
  ST.pos.forEach(p => { if (p.sym === R.sym) { take(p.entry); take(p.sl); take(p.tp); } });
  ST.ord.forEach(o => { if (o.sym === R.sym) { take(o.price); take(o.sl); take(o.tp); } });
  return [l, h];
}
function range(lo, hi) {
  rng = [lo, hi]; if (!R.bars) return [lo, hi];
  const e = drag && drag.ext ? drag.ext : ext(lo, hi); return [Math.min(lo, e[0]), Math.max(hi, e[1])];   // frozen while dragging so the chart does not rescale under the cursor
}
function act(h) {
  const o = find(h.kind, h.id); if (!o) return true;
  if (h.act === 'close') closeNow(o);
  else if (h.act === 'cancel') { ST.ord.splice(ST.ord.indexOf(o), 1); persist(); dirty(); }
  else if (h.act === 'rmsl' || h.act === 'rmtp') { o[h.act.slice(2)] = null; persist(); dirty(); }
  else if (h.act === 'addsl' || h.act === 'addtp') addDefault(o, h.act.slice(3));
  else if (h.act === 'drag') drag = { kind: h.kind, id: h.id, w: h.lw, ext: ext(rng[0], rng[1]) };
  return true;
}
function down(x, y) {
  if (D.tool || !R.bars || x > PW || y > PH) return false;
  for (const h of hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + 18) return act(h);
  for (const l of lines) if (Math.abs(y - l.y) <= 5 && x >= l.x0) { drag = { kind: l.kind, id: l.id, w: l.w, ext: ext(rng[0], rng[1]) }; return true; }
  return false;
}
function move(x, y) {
  if (drag) { const o = find(drag.kind, drag.id); if (!o) { drag = null; return ''; } const px = priceAt(y);
    if (drag.w === 'price') { const np = rp(o.sym, clampPending(o, px)), dl = np - o.price; if (o.sl != null) o.sl = rp(o.sym, o.sl + dl); if (o.tp != null) o.tp = rp(o.sym, o.tp + dl); o.price = np; }
    else o[drag.w] = rp(o.sym, clampLevel(o, drag.w, px));
    dirty(); return 'ns-resize'; }
  if (x < 0 || x > PW || y > PH) return '';
  for (const h of hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + 18) return h.act === 'drag' ? 'ns-resize' : 'pointer';
  for (const l of lines) if (Math.abs(y - l.y) <= 5 && x >= l.x0) return 'ns-resize';
  return '';
}
function up() { if (drag) { drag = null; persist(); dirty(); } }
const hitsNow = () => hits;                  // clickable label areas of the last frame (exposed on window.Trade)
/* ---- for the later trading files ---- */
Object.assign(TR, { draw, range, down, move, up, hitsNow });
})();

