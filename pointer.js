/* js/ui/pointer.js - Replay Chart, 10 UI: chart mouse + keyboard. Loaded after js/ui/news-panel.js. */
'use strict';
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });   // so Space never re-triggers the last button

// chart mouse + keyboard
const cv = $('c');
cv.onmousedown = e => { if (e.button !== 0) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; V.shift = e.shiftKey;
  if (D.tool) { addPoint(x, y, e.shiftKey); return; }
  if (window.Trade && Trade.down(x, y, e)) return;                              // grab an SL / TP / pending-order line or label
  const d = pick(x, y); D.sel = d;
  if (d) V.mv = { d, i0: idxAt(x), p0: priceAt(y), orig: d.pts.map(q => ({ t: q.t, p: q.p })) }; else V.drag = { x: e.clientX, off: V.off }; };
window.onmouseup = () => { if (window.Trade) Trade.up(); if (V.mv) saveDrawings(); V.drag = null; V.mv = null; };
cv.onmousemove = e => { const r = cv.getBoundingClientRect(); V.mx = e.clientX - r.left; V.my = e.clientY - r.top; V.shift = e.shiftKey;
  const trc = window.Trade ? Trade.move(V.mx, V.my) : '';
  if (V.drag) V.off = V.drag.off + (e.clientX - V.drag.x) / V.bw;          // drag left = shift the chart left (blank space on the right is allowed)
  else if (V.mv && candles.length) { const di = idxAt(V.mx) - V.mv.i0, dp = priceAt(V.my) - V.mv.p0; V.mv.d.pts = V.mv.orig.map(q => ({ t: idxToT(tToIdx(q.t) + di), p: q.p + dp })); }
  cv.style.cursor = trc && !D.tool ? trc : D.tool ? 'crosshair' : V.drag ? 'grabbing' : V.mv || pick(V.mx, V.my) ? 'move' : 'default'; };
cv.onmouseleave = () => V.mx = -1;
cv.ondblclick = () => V.off = 0;
cv.onwheel = e => { e.preventDefault(); V.bw = Math.max(2, Math.min(40, V.bw * (e.deltaY < 0 ? 1.1 : .9))); S.bw = V.bw; saveSoon(); };
window.addEventListener('keydown', e => {
  if (e.key === 'Shift') V.shift = true;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === ' ') { R.playing = !R.playing; e.preventDefault(); }
  else if (e.key === 'Escape') { D.pts = []; D.tool = null; D.sel = null; sync(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') delSel();
  else if (e.key === 'ArrowLeft') V.off += 3; else if (e.key === 'ArrowRight') V.off -= 3;   // arrows pan the view
});
window.addEventListener('keyup', e => { if (e.key === 'Shift') V.shift = false; });
window.addEventListener('blur', () => V.shift = false);

