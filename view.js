/* js/core/view.js - Replay Chart, 5 VIEW. Loaded after js/core/replay.js. */
'use strict';
/* ---------- 5. VIEW: pan / zoom state ---------- */
const V = { bw: S.bw, off: 0, lastN: 0, mx: -1, my: -1, drag: null, mv: null, shift: false, hi: 1, lo: 0 };
const PAD = 6, AX = 64, AY = 22;               // right padding (bars), axis sizes (px)
let X = i => 0, Y = p => 0, W = 0, H = 0, PW = 0, PH = 0, tip = null;
const idxAt = x => candles.length - 1 + PAD - V.off - (PW - x) / V.bw;
const priceAt = y => V.hi - y / PH * (V.hi - V.lo);
function tToIdx(t) { const n = candles.length, i = lb(candles, c => c.t > t) - 1;
  return i < 0 ? (t - candles[0].t) / tfMs : i === n - 1 ? i + (t - candles[i].t) / tfMs : i + Math.min(1, (t - candles[i].t) / tfMs); }
function idxToT(x) { const n = candles.length, i = Math.floor(x);
  return i < 0 ? candles[0].t + x * tfMs : i >= n - 1 ? candles[n - 1].t + (x - n + 1) * tfMs : candles[i].t + (x - i) * tfMs; }
const ct = i => i < candles.length ? candles[i].t : candles[candles.length - 1].t + (i - candles.length + 1) * tfMs;   // time of candle i (also for future slots)

