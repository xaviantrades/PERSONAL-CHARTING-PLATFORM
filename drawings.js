/* js/chart/drawings.js - Replay Chart, 7 DRAWING TOOLS. Loaded after js/chart/indicators.js. */
'use strict';
/* ---------- 7. DRAWING TOOLS: stored as {t, p} (time + price) so they survive timeframe changes.
   To add a tool: add an entry {n: clicks needed, label, draw(P), hit(P,x,y), shiftH?}; P = [{x,y,p}].
   shiftH:true = holding Shift while placing the next point keeps it level with the previous one (like TradingView). ---------- */
const HIT = 6;
const seg = (a, b, x, y) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L)) : 0; return Math.hypot(x - a.x - t * dx, y - a.y - t * dy); };
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; };
const line2 = P => { g.beginPath(); g.moveTo(P[0].x, P[0].y); g.lineTo(P[1].x, P[1].y); g.stroke(); };
const FIB = [0, .236, .382, .5, .618, .786, 1];
const fibBox = P => { const xl = Math.min(P[0].x, P[1].x); return { xl, xr: Math.max(Math.max(P[0].x, P[1].x), xl + 40) }; };   // fib spans only between its two points
const TOOLS = {
  trend: { n: 2, label: 'Line', shiftH: true, draw(P) { if (P.length > 1) line2(P); }, hit: (P, x, y) => P.length > 1 && seg(P[0], P[1], x, y) < HIT },
  arrow: { n: 2, label: 'Arrow', shiftH: true, draw(P) { if (P.length < 2) return; line2(P); const a = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
      g.beginPath(); g.moveTo(P[1].x, P[1].y); g.lineTo(P[1].x - 11 * Math.cos(a - .4), P[1].y - 11 * Math.sin(a - .4)); g.lineTo(P[1].x - 11 * Math.cos(a + .4), P[1].y - 11 * Math.sin(a + .4)); g.closePath(); g.fill(); },
    hit: (P, x, y) => P.length > 1 && seg(P[0], P[1], x, y) < HIT },
  hline: { n: 1, label: 'H-Line', draw(P) { g.beginPath(); g.moveTo(0, P[0].y); g.lineTo(PW, P[0].y); g.stroke(); g.fillText(fmtP(P[0].p), 4, P[0].y - 6); }, hit: (P, x, y) => Math.abs(y - P[0].y) < HIT },
  hray:  { n: 1, label: 'H-Ray', draw(P) { g.beginPath(); g.moveTo(P[0].x, P[0].y); g.lineTo(PW, P[0].y); g.stroke(); g.fillText(fmtP(P[0].p), P[0].x + 4, P[0].y - 6); },
    hit: (P, x, y) => Math.abs(y - P[0].y) < HIT && x >= P[0].x - HIT },
  rect:  { n: 2, label: 'Rectangle', draw(P) { if (P.length < 2) return; const x = Math.min(P[0].x, P[1].x), y = Math.min(P[0].y, P[1].y), w = Math.abs(P[1].x - P[0].x), h = Math.abs(P[1].y - P[0].y);
      g.globalAlpha = .12; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.strokeRect(x, y, w, h); },
    hit: (P, x, y) => P.length > 1 && x >= Math.min(P[0].x, P[1].x) - HIT && x <= Math.max(P[0].x, P[1].x) + HIT && y >= Math.min(P[0].y, P[1].y) - HIT && y <= Math.max(P[0].y, P[1].y) + HIT },
  fib:   { n: 2, label: 'Fib', draw(P) { if (P.length < 2) return; const { xl, xr } = fibBox(P);
    FIB.forEach(l => { const p = P[1].p - (P[1].p - P[0].p) * l, y = Y(p); g.beginPath(); g.moveTo(xl, y); g.lineTo(xr, y); g.stroke(); g.fillText(l + '  ' + fmtP(p), xl + 3, y - 6); });
    g.setLineDash([3, 3]); line2(P); g.setLineDash([]); },
    hit(P, x, y) { if (P.length < 2) return false; const { xl, xr } = fibBox(P), ys = [Y(P[0].p), Y(P[1].p)]; return x >= xl - HIT && x <= xr + HIT && y >= Math.min(...ys) - HIT && y <= Math.max(...ys) + HIT; } },
  tri:   { n: 3, label: 'Triangle', shiftH: true, draw(P) { g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y));
    if (P.length > 2) g.closePath(); g.stroke(); if (P.length > 2) { g.globalAlpha = .12; g.fill(); g.globalAlpha = 1; } },
    hit(P, x, y) { if (P.length < 3) return false; return inPoly(P, x, y) || P.some((q, i) => seg(q, P[(i + 1) % P.length], x, y) < HIT); } }
};
const D = { tool: null, pts: [], list: [], sel: null }, PX = new WeakMap();   // PX: last on-screen pixel points of each drawing (for clicking on it)
const dKey = () => 'rc_d_' + $('ticker').value;
const saveDrawings = () => { try { localStorage.setItem(dKey(), JSON.stringify(D.list)); } catch (e) {} };
function loadDrawings() { try { D.list = JSON.parse(localStorage.getItem(dKey()) || '[]').filter(d => TOOLS[d.tool]); } catch (e) { D.list = []; } D.pts = []; D.sel = null; }
function curPt(x, y, shift) {                  // chart position -> {t,p}; Shift keeps the point level with the previous one
  const q = { t: idxToT(idxAt(x)), p: priceAt(y) }, last = D.pts[D.pts.length - 1];
  if (shift && last && TOOLS[D.tool].shiftH) q.p = last.p; return q;
}
function addPoint(x, y, shift) {
  if (!candles.length || x > PW || y > PH) return;
  D.pts.push(curPt(x, y, shift));
  if (D.pts.length === TOOLS[D.tool].n) { D.list.push({ tool: D.tool, pts: D.pts, color: S.drawColor }); D.pts = []; saveDrawings(); }
}
function paint(d, pts, sel) {
  const P = pts.map(q => ({ x: X(tToIdx(q.t)), y: Y(q.p), p: q.p })); PX.set(d, P);
  g.strokeStyle = g.fillStyle = d.color; g.lineWidth = sel ? 2.5 : 1.5; g.setLineDash([]); TOOLS[d.tool].draw(P); g.lineWidth = 1; g.setLineDash([]);
  if (sel) { g.fillStyle = T().bg; g.strokeStyle = d.color; P.forEach(q => { g.beginPath(); g.rect(q.x - 4, q.y - 4, 8, 8); g.fill(); g.stroke(); }); }
}
function drawDrawings() {
  D.list.forEach(d => paint(d, d.pts, d === D.sel));
  if (D.tool && D.pts.length && V.mx >= 0 && V.mx < PW) paint({ tool: D.tool, color: S.drawColor }, [...D.pts, curPt(V.mx, V.my, V.shift)], false);
}
function pick(x, y) { for (let i = D.list.length - 1; i >= 0; i--) { const d = D.list[i], P = PX.get(d); if (P && TOOLS[d.tool].hit(P, x, y)) return d; } return null; }
function delSel() { if (!D.sel) return; D.list = D.list.filter(d => d !== D.sel); D.sel = null; saveDrawings(); }

