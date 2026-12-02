/* js/trading/market.js - trading simulator, 2 MARKET MATHS. Loaded after js/trading/state.js. */
'use strict';
(() => {
/* ---- from the earlier trading files (js/trading/...) ---- */
const { ST, cfg } = TR;  // state.js
/* ---------- 2. MARKET MATHS ---------- */
const f2 = v => (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = v => (v < 0 ? '-' : '+') + '$' + f2(Math.abs(v));
const cls = v => v >= 0 ? 'pu' : 'pd';
const rl = v => Math.round(v * 100) / 100;
const curSym = () => R.sym || $('ticker').value || '';
const fmtT = t => fmtFull(t, 1);
const now = () => R.bars ? R.clock : Date.now();
function spec(sym) {                                  // contract size, pip size, base / quote currency (auto from the ticker name, overridable)
  const u = String(sym).toUpperCase(), m = /([A-Z]{3})[\/_.\- ]?([A-Z]{3})/.exec(u);
  let base = m ? m[1] : u, quote = m ? m[2] : 'USD', pip = 0.0001, contract = 100000;
  if (base === 'XAU') { pip = 0.1; contract = 100; } else if (base === 'XAG') { pip = 0.01; contract = 5000; }
  else if (!m) { pip = 0.01; contract = 1; } else if (quote === 'JPY') pip = 0.01;
  return { base, quote, pip: cfg.pip[sym] > 0 ? +cfg.pip[sym] : pip, contract: cfg.contract[sym] > 0 ? +cfg.contract[sym] : contract };
}
const pipOf = sym => spec(sym).pip;
const dg = sym => Math.max(2, Math.round(-Math.log10(pipOf(sym))) + 1);
const rp = (sym, v) => +(+v).toFixed(dg(sym));
const pr = (sym, v) => (+v).toFixed(dg(sym));
const sprPips = sym => Math.max(0, +(sym in cfg.spreadSym ? cfg.spreadSym[sym] : cfg.spread) || 0);
const sprPx = sym => sprPips(sym) * pipOf(sym);
const toBid = (p, sym) => cfg.price === 'ask' ? p - sprPx(sym) : cfg.price === 'mid' ? p - sprPx(sym) / 2 : p;
const bidNow = sym => (sym === R.sym && candles.length) ? toBid(candles[candles.length - 1].c, sym) : ST.bid[sym];
const askNow = sym => bidNow(sym) + sprPx(sym);

let rcStr = null, rcObj = {};
const manual = () => { if (rcStr !== cfg.rates) { rcStr = cfg.rates; rcObj = {}; String(rcStr).split(/[,;\s]+/).forEach(s => { const m = /^([A-Za-z]{3})=([\d.]+)$/.exec(s); if (m && +m[2] > 0) rcObj[m[1].toUpperCase()] = +m[2]; }); } return rcObj; };
let rateMemo = {}, rateMin = -1;
const closeAt = k => { const s = DB[k], i = lbStore(s, R.clock || 0) - 1; return i >= 0 ? s.c[i] : s.c[0]; };
function rate(ccy) {                                  // value of 1 unit of ccy in USD (manual rate, else from a loaded XXXUSD / USDXXX file, else 1)
  if (ccy === 'USD') return 1;
  const man = manual()[ccy]; if (man) return man;
  const mn = Math.floor((R.clock || 0) / 6e4); if (mn !== rateMin) { rateMemo = {}; rateMin = mn; }
  if (ccy in rateMemo) return rateMemo[ccy];
  let v = 1;
  for (const k in DB) { if (!DB[k].n) continue; const sp = spec(k);
    if (sp.base === ccy && sp.quote === 'USD') { v = closeAt(k) || 1; break; }
    if (sp.base === 'USD' && sp.quote === ccy) { v = 1 / (closeAt(k) || 1); break; } }
  return rateMemo[ccy] = v;
}
const q2u = (sym, px) => { const s = spec(sym); return s.quote === 'USD' ? 1 : s.base === 'USD' ? 1 / px : rate(s.quote); };
const b2u = (sym, px) => { const s = spec(sym); return s.base === 'USD' ? 1 : s.quote === 'USD' ? px : rate(s.base); };
const gross = (side, sym, lots, entry, exit) => (side === 'buy' ? exit - entry : entry - exit) * lots * spec(sym).contract * q2u(sym, exit);
const netIf = (side, sym, lots, entry, exit, cs) => gross(side, sym, lots, entry, exit) - 2 * cs;     // commission: charged on open and on close
const exitPx = p => p.side === 'buy' ? bidNow(p.sym) : askNow(p.sym);                                  // the price a position would close at
const floating = p => { const e = exitPx(p); return e == null || e !== e ? -2 * p.cs : netIf(p.side, p.sym, p.lots, p.entry, e, p.cs); };
const marginOf = (sym, lots, px) => lots * spec(sym).contract * b2u(sym, px) / cfg.leverage;
function acct() {
  let fl = 0, used = 0;
  for (const p of ST.pos) { fl += floating(p); used += marginOf(p.sym, p.lots, p.entry); }
  const eq = ST.balance + fl; return { bal: ST.balance, fl, eq, used, free: eq - used, ml: used > 0 ? eq / used * 100 : null };
}
const levels = (side, entry, slp, tpp, sym) => { const pip = pipOf(sym), d = side === 'buy' ? 1 : -1;
  return { sl: +slp > 0 ? rp(sym, entry - d * slp * pip) : null, tp: +tpp > 0 ? rp(sym, entry + d * tpp * pip) : null }; };
/* ---- for the later trading files ---- */
Object.assign(TR, { f2, sgn, cls, rl, curSym, fmtT, now, spec, pipOf, rp, pr, sprPips, sprPx, toBid, bidNow, askNow, q2u, gross,
  netIf, exitPx, floating, marginOf, acct, levels });
})();

