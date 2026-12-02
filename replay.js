/* js/core/replay.js - Replay Chart, 4 REPLAY. Loaded after js/core/data.js. */
'use strict';
/* ---------- 4. REPLAY: aggregate ticks into candles of any timeframe ---------- */
let tfMs = parseTF(S.tf) || 6e4, candles = [];
const R = { bars: null, i: 0, q: [], qi: 0, clock: 0, playing: false, last: 0 };
function pushTick(t, p) {
  const k = bucket(t, tfMs), c = candles[candles.length - 1];
  if (c && c.t === k) { c.h = Math.max(c.h, p); c.l = Math.min(c.l, p); c.c = p; } else candles.push({ t: k, o: p, h: p, l: p, c: p });
}
function nextTick() {
  if (R.qi >= R.q.length) { if (!R.bars || R.i >= R.bars.n) return null; R.q = [...barTicks(barAt(R.bars, R.i++))]; R.qi = 0; }
  return R.q[R.qi];
}
function step(dt) {                            // advance the replay clock; dt in real ms, S.speed multiplies it
  R.clock += dt * S.speed; let k;
  while ((k = nextTick())) { if (k.t - R.clock > GAP_JUMP) R.clock = k.t; if (k.t > R.clock) break; pushTick(k.t, k.p); R.qi++; if (!R.mute && window.Trade) Trade.onTick(k.t, k.p); }
  if (!k) R.playing = false;
}
function startAt(ep) {                         // rebuild chart: backfill history before ep, then replay from ep
  const bars = DB[$('ticker').value]; if (!bars) return false;
  tfMs = parseTF($('tf').value) || tfMs; R.bars = bars; R.sym = $('ticker').value; candles = []; lastRv = -1; if (window.Trade) Trade.rebuilt();
  const j = lbStore(bars, ep - 6e4), off = OFF(), need = Math.max(0, S.backfill | 0), per = tfMs < 6e4 ? Math.ceil(6e4 / tfMs) : 0;
  let a = j, cnt = 0, prev = NaN;              // walk back until exactly `backfill` candles are covered (gaps/weekends don't eat into it)
  while (a > 0 && j - a < MAX_BARS) {
    const b = a - 1; let add = 0;
    if (per) add = per; else { const k = bucket(bars.t[b] * 1000 - off, tfMs); if (k !== prev) { add = 1; prev = k; } }
    if (cnt + add > need) break; cnt += add; a = b;
  }
  for (let i = a; i < j; i++) for (const k of barTicks(barAt(bars, i))) pushTick(k.t, k.p);
  R.i = j; R.q = []; R.qi = 0; R.clock = ep; V.off = 0; V.lastN = 0; R.mute = 1; step(0); R.mute = 0;   // muted: these ticks were already seen by the trading engine
  return true;
}

