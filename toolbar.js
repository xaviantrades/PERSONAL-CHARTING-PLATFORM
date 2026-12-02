/* js/ui/toolbar.js - Replay Chart, 10 UI: top bar (file, ticker, start, timeframe, speed) + drawing tool buttons. Loaded after js/ui/sidebar.js. */
'use strict';
// top bar
const toolBtns = [];
for (const k in TOOLS) { const b = document.createElement('button'); b.textContent = TOOLS[k].label; b.title = TOOLS[k].shiftH ? 'Hold Shift to keep it horizontal' : '';
  b.onclick = () => { D.tool = D.tool === k ? null : k; D.pts = []; D.sel = null; sync(); }; toolBtns.push([k, b]); $('tools').append(b); }
const sync = () => toolBtns.forEach(([k, b]) => b.classList.toggle('on', D.tool === k));
$('undo').onclick = () => { if (D.pts.length) D.pts.pop(); else { D.sel = null; D.list.pop(); } saveDrawings(); };
$('del').onclick = delSel;
$('clr').onclick = () => { D.list = []; D.pts = []; D.sel = null; saveDrawings(); };
$('file').onchange = async e => { for (const f of e.target.files) await loadFile(f); e.target.value = ''; };
$('ticker').onchange = () => { S.ticker = $('ticker').value; save(); setStartInput(); loadDrawings(); };
$('start').onchange = () => { const ep = startEpoch(); if (ep != null) { S.start = ep; save(); } };
$('go').onclick = () => { const tk = $('ticker').value; if (!tk) return alert('Load a CSV file first.');
  if (window.Trade && !Trade.beforeStart()) return;                            // open trades: confirm + close them before a new session
  const ep = startEpoch() ?? firstT(tk); S.start = ep; save();
  if (ep > lastT(tk)) note('Start time is after the end of the data - showing the last bars', 6000); else if (ep < firstT(tk)) note('Start time is before the data begins', 6000);
  startAt(ep); R.playing = true; };
$('tf').value = tfLabel(tfMs);
$('tf').onchange = () => { const ms = parseTF($('tf').value);
  if (!ms) { $('tf').value = tfLabel(tfMs); $('tf').style.outline = '2px solid #f23645'; setTimeout(() => $('tf').style.outline = '', 900); return; }   // bad text -> keep old timeframe
  $('tf').value = tfLabel(ms); S.tf = $('tf').value; save(); if (R.bars) startAt(R.clock); else tfMs = ms; };                                           // same replay position
['5s', '15s', '1m', '5m', '15m', '1h', '4h', '1d'].forEach(v => { const b = document.createElement('button'); b.textContent = v; b.onclick = () => { $('tf').value = v; $('tf').onchange(); }; $('tfq').append(b); });
$('play').onclick = () => R.playing = !R.playing;
$('latest').onclick = () => V.off = 0;
$('speed').value = S.speed; $('speed').onchange = () => { S.speed = Math.max(.1, +$('speed').value || 1); $('speed').value = S.speed; save(); };

