/* =====================================================================
   js/trading/api.js - simulated forex account for the replay chart (no real money, no broker).
   Loaded LAST, after the app files and the other js/trading/ files. The chart only calls these hooks
   (all guarded by `window.Trade`):
     Trade.onTick(t,p)   every replay tick          Trade.draw()      once per frame (on-chart orders)
     Trade.range(lo,hi)  chart auto-scale           Trade.down/move/up  mouse: drag SL / TP / pending lines
     Trade.beforeStart() Start button pressed       Trade.rebuilt()   chart rebuilt (timeframe, timezone ...)
   Prices in the CSV are treated as BID (change in Order settings). Ask = bid + spread.
     BUY  opens at ask, closes at bid        SELL opens at bid, closes at ask
     Buy limit/stop trigger on ask; sell limit/stop trigger on bid. SL / TP trigger on the closing side.
   Account currency is USD. P/L, margin and commission are all in USD.
   ===================================================================== */
'use strict';
(() => {
const { ST, acct, openMarket, placePending, deposit, withdraw, tick, beforeStart, rebuilt, draw, range, down, move, up, hitsNow } = TR;
window.Trade = { onTick(t, p) { try { tick(t, p); } catch (e) { console.error('trade tick', e); } }, draw, range, down, move, up, beforeStart, rebuilt,
  hits: hitsNow, state: ST, acct, openMarket, placePending, deposit, withdraw };
})();
