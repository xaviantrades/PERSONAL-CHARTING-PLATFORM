/* js/trading/state.js - trading simulator, 1 STATE. Loaded first among the trading files: creates the shared TR namespace. */
'use strict';
(() => {
const TR = window.TR = window.TR || {};   // private namespace shared by the js/trading/* files
/* ---------- 1. STATE (saved in localStorage key rc_trade_v1) ---------- */
const KEY = 'rc_trade_v1';
const DEF = { leverage: 100, spread: 1.0, spreadSym: {}, comm: 0, stopOut: 50, price: 'bid', defSL: 20, defTP: 40, lots: 0.1,
              slPips: '', tpPips: '', rates: '', contract: {}, pip: {}, dockTab: 'pos', dockMin: false };
const ST = { balance: 10000, start: 10000, nextId: 1, pos: [], ord: [], hist: [], txn: [], bid: {}, cfg: {} };
try { Object.assign(ST, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
ST.cfg = Object.assign({}, DEF, ST.cfg || {});
['pos', 'ord', 'hist', 'txn'].forEach(k => { if (!Array.isArray(ST[k])) ST[k] = []; });
['spreadSym', 'contract', 'pip'].forEach(k => { if (!ST.cfg[k] || typeof ST.cfg[k] !== 'object') ST.cfg[k] = {}; });
if (!(ST.balance === ST.balance)) ST.balance = 10000;
const cfg = ST.cfg;
const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
let saveT = 0; const persist = () => { clearTimeout(saveT); saveT = setTimeout(flush, 250); };
addEventListener('beforeunload', flush);
let dockVer = 0; const dirty = () => { dockVer++; };
/* ---- for the later trading files ---- */
Object.assign(TR, { ST, cfg, DEF, persist, dirty, dockVersion: () => dockVer });
})();

