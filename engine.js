/* js/trading/engine.js - trading simulator, 3 ORDER ENGINE. Loaded after js/trading/market.js. */
'use strict';
(() => {
/* ---- from the earlier trading files (js/trading/...) ---- */
const { ST, cfg, persist, dirty } = TR;  // state.js
const { f2, sgn, rl, pr, rp, pipOf, toBid, sprPx, bidNow, askNow, gross, exitPx, floating, marginOf, acct, now } = TR;  // market.js
/* ---------- 3. ORDER ENGINE ---------- */
let toastT = 0;
function toast(m, bad) { const t = $('trtoast'); if (!t) return false; t.textContent = m; t.style.background = bad ? '#f23645' : '#131722'; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', 4500); return false; }
const find = (kind, id) => (kind === 'pos' ? ST.pos : ST.ord).find(o => o.id === id);
function closePos(p, exit, t, reason) {
  const gr = gross(p.side, p.sym, p.lots, p.entry, exit), comm = 2 * p.cs, pnl = gr - comm;
  ST.balance += pnl; ST.pos.splice(ST.pos.indexOf(p), 1);
  ST.hist.push({ id: p.id, sym: p.sym, side: p.side, lots: p.lots, entry: p.entry, t: p.t, sl: p.sl, tp: p.tp, exit, tc: t, reason, gross: gr, comm, pnl, kind: p.kind });
  if (ST.hist.length > 1500) ST.hist.shift();
  persist(); dirty(); return pnl;
}
const closeNow = p => { const e = exitPx(p); const pnl = closePos(p, e == null || e !== e ? p.entry : e, now(), 'manual'); toast(`Closed ${p.side.toUpperCase()} ${p.lots.toFixed(2)} ${p.sym}  ${sgn(pnl)}`); };
function openMarket(side, lots, sl, tp) {
  const sym = R.sym; if (!R.bars || !candles.length || !sym) return toast('Press Start on the chart first', 1);
  lots = rl(lots); if (!(lots >= 0.01)) return toast('Minimum size is 0.01 lots', 1);
  const bid = bidNow(sym), ask = askNow(sym), px = side === 'buy' ? ask : bid;
  if (sl != null && (side === 'buy' ? sl >= bid : sl <= ask)) return toast('Stop loss is on the wrong side of the price', 1);
  if (tp != null && (side === 'buy' ? tp <= bid : tp >= ask)) return toast('Take profit is on the wrong side of the price', 1);
  const need = marginOf(sym, lots, px), a = acct();
  if (need > a.free) return toast(`Not enough free margin: need $${f2(need)}, free $${f2(Math.max(0, a.free))}`, 1);
  const p = { id: ST.nextId++, sym, side, lots, entry: px, t: R.clock, sl, tp, cs: cfg.comm * lots, kind: 'market' };
  ST.pos.push(p); persist(); dirty(); toast(`${side.toUpperCase()} ${lots.toFixed(2)} ${sym} @ ${pr(sym, px)}`); return true;
}
function placePending(side, kind, lots, price, sl, tp) {
  const sym = R.sym; if (!R.bars || !candles.length || !sym) return toast('Press Start on the chart first', 1);
  lots = rl(lots); if (!(lots >= 0.01)) return toast('Minimum size is 0.01 lots', 1);
  const bid = bidNow(sym), ask = askNow(sym); price = rp(sym, price);
  const bad = side === 'buy' ? (kind === 'limit' ? price >= ask : price <= ask) : (kind === 'limit' ? price <= bid : price >= bid);
  if (bad) return toast(`${side} ${kind} must be ${side === 'buy' ? (kind === 'limit' ? 'below' : 'above') : (kind === 'limit' ? 'above' : 'below')} the current ${side === 'buy' ? 'ask' : 'bid'} price`, 1);
  if (sl != null && (side === 'buy' ? sl >= price : sl <= price)) return toast('Stop loss is on the wrong side of the order price', 1);
  if (tp != null && (side === 'buy' ? tp <= price : tp >= price)) return toast('Take profit is on the wrong side of the order price', 1);
  ST.ord.push({ id: ST.nextId++, sym, side, kind, lots, price, sl, tp, t: R.clock }); persist(); dirty();
  toast(`${side.toUpperCase()} ${kind.toUpperCase()} ${lots.toFixed(2)} ${sym} @ ${pr(sym, price)}`); return true;
}
function fillOrder(o, px, t) {
  ST.ord.splice(ST.ord.indexOf(o), 1);
  const need = marginOf(o.sym, o.lots, px);
  if (need > acct().free) { toast(`${o.side} ${o.kind} #${o.id} cancelled: not enough margin`, 1); persist(); dirty(); return; }
  ST.pos.push({ id: o.id, sym: o.sym, side: o.side, lots: o.lots, entry: px, t, sl: o.sl, tp: o.tp, cs: cfg.comm * o.lots, kind: o.kind });
  persist(); dirty(); toast(`${o.side.toUpperCase()} ${o.kind.toUpperCase()} filled @ ${pr(o.sym, px)}`);
}
function ref(o) { const buy = o.side === 'buy'; return ST.pos.includes(o) ? (buy ? bidNow(o.sym) : askNow(o.sym)) : o.price; }
function clampLevel(o, w, v) {                        // keeps SL / TP on the correct side of the price
  const e = pipOf(o.sym) * .1, r = ref(o); if (r == null || r !== r) return v;
  return (w === 'sl') === (o.side === 'buy') ? Math.min(v, r - e) : Math.max(v, r + e);
}
function clampPending(o, v) {
  const e = pipOf(o.sym) * .1, bid = bidNow(o.sym), ask = askNow(o.sym);
  if (o.side === 'buy') return o.kind === 'limit' ? Math.min(v, ask - e) : Math.max(v, ask + e);
  return o.kind === 'limit' ? Math.max(v, bid + e) : Math.min(v, bid - e);
}
function setLevel(o, w, v) {                          // typed value from the dock; v null removes it
  if (v == null) { o[w] = null; persist(); dirty(); return true; }
  v = rp(o.sym, v); if (Math.abs(clampLevel(o, w, v) - v) > 1e-12) { dirty(); return toast(`${w.toUpperCase()} is on the wrong side of the price`, 1); }
  o[w] = v; persist(); dirty(); return true;
}
function addDefault(o, w) {
  const pips = w === 'sl' ? cfg.defSL : cfg.defTP, d = (w === 'sl') === (o.side === 'buy') ? -1 : 1, r = ref(o);
  if (r == null || r !== r) return; o[w] = rp(o.sym, clampLevel(o, w, r + d * pips * pipOf(o.sym))); persist(); dirty();
}
let prevT = null;
function tick(t, cp) {
  const sym = R.sym; if (!sym) return;
  const bid = toBid(cp, sym), ask = bid + sprPx(sym), gap = prevT !== null && t - prevT > 70000;   // gap = missing data (weekend ...): fill at the new price, not at the level
  prevT = t; ST.bid[sym] = bid;
  if (!ST.pos.length && !ST.ord.length) return;
  for (const o of ST.ord.slice()) { if (o.sym !== sym) continue;
    const hit = o.side === 'buy' ? (o.kind === 'limit' ? ask <= o.price : ask >= o.price) : (o.kind === 'limit' ? bid >= o.price : bid <= o.price);
    if (hit) fillOrder(o, gap ? (o.side === 'buy' ? ask : bid) : o.price, t); }
  for (const p of ST.pos.slice()) { if (p.sym !== sym) continue;
    const px = p.side === 'buy' ? bid : ask, buy = p.side === 'buy';
    const slHit = p.sl != null && (buy ? px <= p.sl : px >= p.sl), tpHit = p.tp != null && (buy ? px >= p.tp : px <= p.tp);
    if (slHit) { const pnl = closePos(p, gap ? px : p.sl, t, 'sl'); toast(`Stop loss hit  ${p.side.toUpperCase()} ${p.sym}  ${sgn(pnl)}`, 1); }
    else if (tpHit) { const pnl = closePos(p, gap ? px : p.tp, t, 'tp'); toast(`Take profit hit  ${p.side.toUpperCase()} ${p.sym}  ${sgn(pnl)}`); } }
  let a = acct();
  while (ST.pos.length && a.ml !== null && a.ml < cfg.stopOut) {            // stop-out: close the worst position until the margin level recovers
    const w = ST.pos.slice().sort((x, y) => floating(x) - floating(y))[0], e = exitPx(w);
    closePos(w, e == null || e !== e ? w.entry : e, t, 'stop out'); toast(`STOP OUT: closed ${w.side.toUpperCase()} ${w.sym}`, 1); a = acct(); }
}
function beforeStart() {
  if (ST.pos.length || ST.ord.length) {
    if (!confirm('Starting a new session closes open positions at the last price and cancels pending orders.\nContinue?')) return false;
    ST.pos.slice().forEach(p => { const e = exitPx(p); closePos(p, e == null || e !== e ? p.entry : e, now(), 'session'); }); ST.ord = []; persist(); dirty();
  }
  prevT = null; return true;
}
function deposit(a) { a = +a; if (!(a > 0)) return toast('Enter an amount', 1); ST.balance += a; ST.txn.push({ id: ST.txn.length + 1, t: now(), type: 'deposit', amount: a, bal: ST.balance }); persist(); dirty(); toast(`Deposited $${f2(a)}`); }
function withdraw(a) {
  a = +a; if (!(a > 0)) return toast('Enter an amount', 1);
  const free = Math.min(acct().free, ST.balance); if (a > free + 1e-9) return toast(`You can withdraw at most $${f2(Math.max(0, free))} (free margin)`, 1);
  ST.balance -= a; ST.txn.push({ id: ST.txn.length + 1, t: now(), type: 'withdraw', amount: a, bal: ST.balance }); persist(); dirty(); toast(`Withdrew $${f2(a)} (simulation)`);
}
function resetAccount(b) { if (!confirm('Reset the account? All positions, orders, history and transactions will be deleted.')) return; ST.balance = ST.start = b > 0 ? +b : 10000; ST.pos = []; ST.ord = []; ST.hist = []; ST.txn = []; ST.nextId = 1; persist(); dirty(); toast('Account reset'); }
const rebuilt = () => { prevT = null; };      // called by the chart whenever it rebuilds (timeframe, timezone ...)
/* ---- for the later trading files ---- */
Object.assign(TR, { toast, find, closeNow, openMarket, placePending, clampLevel, clampPending, setLevel, addDefault, tick,
  beforeStart, deposit, withdraw, resetAccount, rebuilt });
})();

