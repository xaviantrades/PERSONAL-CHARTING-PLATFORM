/* js/trading/panels.js - trading simulator, 5 PANELS (HUD, quick ticket, Trade + Order settings tabs, dock). Loaded after js/trading/chart-ui.js. */
'use strict';
(() => {
/* ---- from the earlier trading files (js/trading/...) ---- */
const { ST, cfg, DEF, persist, dirty, dockVersion } = TR;  // state.js
const { f2, sgn, cls, rl, curSym, fmtT, spec, pr, rp, pipOf, sprPips, bidNow, askNow, q2u, netIf, exitPx, floating, marginOf, acct, levels } = TR;  // market.js
const { toast, find, closeNow, openMarket, placePending, setLevel, deposit, withdraw, resetAccount } = TR;  // engine.js
/* ---------- 5. PANELS ---------- */
const el = (tag, props, html) => { const e = document.createElement(tag); if (props) Object.assign(e, props); if (html != null) e.innerHTML = html; return e; };
document.head.append(el('style', null, `
#acct{margin-left:auto;font-variant-numeric:tabular-nums;font-size:12px}#clock{margin-left:10px!important}
.pu{color:#089981}.pd{color:#f23645}.buy{color:#2962ff}.sell{color:#f23645}
#qt{position:absolute;left:8px;top:26px;z-index:5;display:flex;flex-direction:column;gap:3px;font-size:11px;user-select:none}
#qt .r1{display:flex;align-items:stretch;box-shadow:0 1px 4px rgba(0,0,0,.2);border-radius:4px}
#qt button.qs,#qt button.qb{border:0;color:#fff;padding:3px 10px;line-height:1.2;min-width:78px;text-align:center}
#qt .qs{background:#f23645;border-radius:4px 0 0 4px}#qt .qb{background:#2962ff;border-radius:0 4px 4px 0}
#qt .qs:hover,#qt .qb:hover{filter:brightness(1.12)}#qt b{font-size:13px}
#qt .qm{background:var(--bg);border-top:1px solid var(--ln);border-bottom:1px solid var(--ln);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 2px}
#qt .qm input{width:58px;border:0;text-align:center;padding:1px;background:transparent}
#qt .r2{display:flex;gap:4px;align-items:center;background:var(--bg);border:1px solid var(--ln);border-radius:4px;padding:2px 5px;color:var(--mut)}
#qt .r2 input{width:46px;padding:1px 3px}
#trtoast{position:absolute;left:8px;bottom:30px;z-index:6;color:#fff;padding:6px 12px;border-radius:4px;display:none;font-size:12px;max-width:70%;box-shadow:0 2px 8px rgba(0,0,0,.3)}
#trmenu{position:absolute;z-index:9;background:var(--bg);border:1px solid var(--ln);border-radius:4px;box-shadow:0 4px 14px rgba(0,0,0,.25);padding:3px 0;font-size:12px;display:none}
#trmenu div{padding:5px 14px;cursor:pointer;white-space:nowrap}#trmenu div:hover{background:var(--pn)}
button.tbuy{background:#2962ff;border-color:#2962ff;color:#fff;flex:1}button.tsell{background:#f23645;border-color:#f23645;color:#fff;flex:1}
#cvwrap{flex:1;min-width:0;display:flex;flex-direction:column}#cvwrap #cv{min-height:0}
#dock{border-top:1px solid var(--ln);background:var(--pn);display:flex;flex-direction:column;height:200px;flex:none}#dock.min{height:auto}#dock.min #dbody{display:none}
#dtabs{display:flex;gap:4px;padding:4px 6px;align-items:center;border-bottom:1px solid var(--ln)}
#dbody{overflow:auto;flex:1;background:var(--bg)}
#dbody table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:12px}
#dbody th,#dbody td{padding:3px 8px;text-align:right;border-bottom:1px solid var(--ln)}
#dbody th{position:sticky;top:0;background:var(--pn);color:var(--mut);font-weight:500}
#dbody td:nth-child(2),#dbody th:nth-child(2){text-align:left}
#dbody input.lv{width:74px;padding:1px 4px;text-align:right}#dbody button{padding:0 6px}
.dnone{padding:14px;color:var(--mut)}.dsum{padding:5px 8px;color:var(--mut);border-bottom:1px solid var(--ln)}
`));

// --- layout: chart + bottom dock in one column
const cvEl = $('cv'), wrap = el('div', { id: 'cvwrap' });
$('main').insertBefore(wrap, cvEl); wrap.append(cvEl);
const dock = el('div', { id: 'dock' }, `<div id="dtabs"><button data-dt="pos">Positions <span id="dcp"></span></button><button data-dt="ord">Orders <span id="dco"></span></button><button data-dt="hist">History</button><button data-dt="txn">Transactions</button><span style="flex:1"></span><button id="dcall" title="Close every open position at market">Close all</button><button id="dmin" title="Collapse / expand">▾</button></div><div id="dbody"></div>`);
wrap.append(dock);
$('bar').insertBefore(el('span', { id: 'acct' }), $('clock'));
cvEl.append(el('div', { id: 'qt' }, `<div class="r1"><button class="qs" id="qsell">SELL<br><b id="qsb">-</b></button><div class="qm"><input id="qlots" type="number" min="0.01" step="0.01" title="Lots"><small id="qspr"></small></div><button class="qb" id="qbuy">BUY<br><b id="qba">-</b></button></div>
  <div class="r2">SL <input id="qsl" type="number" min="0" step="any" placeholder="pips" title="Stop loss distance in pips (blank = none)"> TP <input id="qtp" type="number" min="0" step="any" placeholder="pips" title="Take profit distance in pips (blank = none)"></div>`));
cvEl.append(el('div', { id: 'trtoast' })); cvEl.append(el('div', { id: 'trmenu' }));

// --- sidebar: Trade tab + Order settings tab
$('t5').innerHTML = `<b>Account (USD, simulated)</b>
<div class="kv"><span>Balance</span><b id="trb"></b></div><div class="kv"><span>Equity</span><b id="tre"></b></div><div class="kv"><span>Floating P/L</span><b id="trf"></b></div>
<div class="kv"><span>Used margin</span><b id="trm"></b></div><div class="kv"><span>Free margin</span><b id="trfm"></b></div><div class="kv"><span>Margin level</span><b id="trl"></b></div>
<div class="row"><input id="trdep" type="number" min="0" step="any" value="1000" style="width:90px"><span><button id="trdb">Deposit</button> <button id="trwb">Withdraw</button></span></div>
<hr><b>New order</b>
<label>Type <select id="trty"><option value="market">Market</option><option value="limit">Limit</option><option value="stop">Stop</option></select></label>
<label>Lots <input id="trlots" type="number" min="0.01" step="0.01" style="width:80px"></label>
<label id="trprw">Price <span><input id="trpr" type="number" step="any" style="width:90px"> <button id="trpc" title="Use the current price">now</button></span></label>
<label>Stop loss (pips) <input id="trsl" type="number" min="0" step="any" style="width:80px" placeholder="none"></label>
<label>Take profit (pips) <input id="trtp" type="number" min="0" step="any" style="width:80px" placeholder="none"></label>
<small id="trpv"></small>
<div class="row"><button id="trsell" class="tsell">SELL</button><button id="trbuy" class="tbuy">BUY</button></div>
<small>Tip: right-click the chart for limit / stop orders at that price. Drag SL / TP lines on the chart.</small>
<hr><label>Starting balance <input id="trsb" type="number" min="0" step="any" style="width:90px"></label><button id="trreset">Reset account</button>`;
$('t6').innerHTML = `<b>Order settings</b>
<label>Leverage <select id="oslv"></select></label>
<label>Default spread (pips) <input id="ospd" type="number" min="0" step="0.1" style="width:70px"></label>
<label>Spread for <b id="osym">-</b> <input id="ospS" type="number" min="0" step="0.1" style="width:70px" placeholder="default"></label>
<label>Commission ($ / lot / side) <input id="ocom" type="number" min="0" step="0.1" style="width:70px"></label>
<small>Charged when a trade opens and again when it closes (round turn = 2x). Included in the position's P/L.</small>
<label>Stop-out level (margin %) <input id="oso" type="number" min="0" step="1" style="width:70px"></label>
<label>Chart prices are <select id="opx"><option value="bid">Bid</option><option value="mid">Mid</option><option value="ask">Ask</option></select></label>
<label>"+SL" / "+TP" distance (pips) <span><input id="odsl" type="number" min="1" step="any" style="width:52px"> <input id="odtp" type="number" min="1" step="any" style="width:52px"></span></label>
<hr><small>Instrument (<span id="osym2">-</span>) - leave empty for automatic:</small>
<label>Contract size (units / lot) <input id="ocs" type="number" min="0" step="any" style="width:130px" placeholder="auto"></label>
<label>Pip size <input id="opp" type="number" min="0" step="any" style="width:130px" placeholder="auto"></label>
<label>Extra USD rates <input id="orates" placeholder="GBP=1.27, CAD=0.73" style="width:130px"></label>
<small>Only needed for cross pairs (e.g. EURGBP) when no GBPUSD / USDGBP file is loaded.</small>
<div id="oinfo" style="margin-top:6px"></div>`;

// --- quick ticket / sidebar ticket share one state
const tk = { type: 'market', lots: cfg.lots, sl: cfg.slPips, tp: cfg.tpPips, price: '' };
function submit(side) {
  if (!R.bars) return toast('Press Start on the chart first', 1);
  const sym = R.sym, type = tk.type, lots = +tk.lots;
  if (type === 'market') { const lv = levels(side, side === 'buy' ? askNow(sym) : bidNow(sym), tk.sl, tk.tp, sym); return openMarket(side, lots, lv.sl, lv.tp); }
  const price = +tk.price; if (!(price > 0)) return toast('Enter a price for the pending order', 1);
  const lv = levels(side, price, tk.sl, tk.tp, sym); return placePending(side, type, lots, price, lv.sl, lv.tp);
}
const quick = side => { const t = tk.type; tk.type = 'market'; submit(side); tk.type = t; };
function syncTk(src) {
  [['lots', 'trlots', 'qlots'], ['sl', 'trsl', 'qsl'], ['tp', 'trtp', 'qtp']].forEach(([k, a, b]) => { [a, b].forEach(id => { if (id !== src && $(id).value !== String(tk[k])) $(id).value = tk[k]; }); });
  cfg.lots = +tk.lots || cfg.lots; cfg.slPips = tk.sl; cfg.tpPips = tk.tp; persist();
}
[['trlots', 'lots'], ['qlots', 'lots'], ['trsl', 'sl'], ['qsl', 'sl'], ['trtp', 'tp'], ['qtp', 'tp']].forEach(([id, k]) => { $(id).value = tk[k]; $(id).oninput = () => { tk[k] = $(id).value; syncTk(id); preview(); }; });
$('trty').onchange = () => { tk.type = $('trty').value; if (tk.type !== 'market' && !$('trpr').value) $('trpc').onclick(); preview(); };
$('trpr').oninput = () => { tk.price = $('trpr').value; preview(); };
$('trpc').onclick = () => { const s = R.sym; if (!s || !R.bars) return; $('trpr').value = tk.price = pr(s, (bidNow(s) + askNow(s)) / 2); preview(); };
$('trsell').onclick = () => submit('sell'); $('trbuy').onclick = () => submit('buy');
$('qsell').onclick = () => quick('sell'); $('qbuy').onclick = () => quick('buy');
$('trdb').onclick = () => deposit($('trdep').value); $('trwb').onclick = () => withdraw($('trdep').value);
$('trsb').value = ST.start; $('trreset').onclick = () => resetAccount(+$('trsb').value);
function preview() {
  $('trprw').style.display = tk.type === 'market' ? 'none' : '';
  const sym = R.sym, lots = rl(+tk.lots || 0); let t = '';
  if (R.bars && sym && lots > 0) {
    const mk = tk.type === 'market', ent = mk ? askNow(sym) : +tk.price;
    if (ent > 0) { const lv = levels('buy', ent, tk.sl, tk.tp, sym), cs = cfg.comm * lots;
      t = `Margin $${f2(marginOf(sym, lots, ent))}` + (lv.sl != null ? ` · SL ${sgn(netIf('buy', sym, lots, ent, lv.sl, cs))}` : '') + (lv.tp != null ? ` · TP ${sgn(netIf('buy', sym, lots, ent, lv.tp, cs))}` : '')
        + (lv.sl != null && lv.tp != null && +tk.sl > 0 ? ` · R:R 1:${(tk.tp / tk.sl).toFixed(2)}` : ''); } }
  $('trpv').textContent = t;
  const mk = tk.type === 'market', nm = mk ? '' : ' ' + tk.type.toUpperCase();
  $('trsell').textContent = 'SELL' + nm + (mk && R.bars && R.sym ? ' @ ' + pr(R.sym, bidNow(R.sym)) : ''); $('trbuy').textContent = 'BUY' + nm + (mk && R.bars && R.sym ? ' @ ' + pr(R.sym, askNow(R.sym)) : '');
}

// --- order settings
[1, 10, 30, 50, 100, 200, 500, 1000].forEach(v => $('oslv').append(el('option', { value: v }, '1:' + v)));
if (![...$('oslv').options].some(o => +o.value === +cfg.leverage)) $('oslv').append(el('option', { value: cfg.leverage }, '1:' + cfg.leverage));
$('oslv').value = cfg.leverage; $('oslv').onchange = () => { cfg.leverage = +$('oslv').value; persist(); dirty(); };
const bindNum = (id, key, min = 0) => { $(id).value = cfg[key]; $(id).onchange = () => { const v = +$(id).value; cfg[key] = v >= min ? v : DEF[key]; $(id).value = cfg[key]; persist(); dirty(); }; };
bindNum('ospd', 'spread'); bindNum('ocom', 'comm'); bindNum('oso', 'stopOut'); bindNum('odsl', 'defSL', 0.1); bindNum('odtp', 'defTP', 0.1);
$('opx').value = cfg.price; $('opx').onchange = () => { cfg.price = $('opx').value; persist(); };
$('orates').value = cfg.rates; $('orates').onchange = () => { cfg.rates = $('orates').value; persist(); };
const perSym = (id, store) => { $(id).onchange = () => { const s = curSym(), v = $(id).value.trim(); if (!s) return; if (v === '' || !(+v >= 0)) delete store()[s]; else store()[s] = +v; persist(); dirty(); }; };
perSym('ospS', () => cfg.spreadSym); perSym('ocs', () => cfg.contract); perSym('opp', () => cfg.pip);
let shownSym = null;
function showSym(sym) {
  shownSym = sym; $('osym').textContent = $('osym2').textContent = sym || '-';
  $('ospS').value = sym in cfg.spreadSym ? cfg.spreadSym[sym] : ''; $('ocs').value = cfg.contract[sym] || ''; $('opp').value = cfg.pip[sym] || '';
  const s = spec(sym || ''); $('ocs').placeholder = 'auto (' + s.contract + ')'; $('opp').placeholder = 'auto (' + s.pip + ')';
}

// --- right-click menu on the chart
const menu = $('trmenu'), hideMenu = () => menu.style.display = 'none';
$('c').addEventListener('contextmenu', e => {
  e.preventDefault(); hideMenu(); if (!R.bars || !candles.length) return;
  const r = $('c').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (x > PW || y > PH) return;
  const sym = R.sym, px = rp(sym, priceAt(y)), bid = bidNow(sym), ask = askNow(sym), eps = pipOf(sym) * .1, lots = (+tk.lots || 0.01).toFixed(2), items = [];
  items.push([`Buy ${lots} @ market  ${pr(sym, ask)}`, () => quick('buy')], [`Sell ${lots} @ market  ${pr(sym, bid)}`, () => quick('sell')]);
  const pend = (side, kind) => () => { const lv = levels(side, px, tk.sl, tk.tp, sym); placePending(side, kind, +tk.lots, px, lv.sl, lv.tp); };
  if (px < ask - eps) items.push([`Buy limit ${lots} @ ${pr(sym, px)}`, pend('buy', 'limit')]); if (px > ask + eps) items.push([`Buy stop ${lots} @ ${pr(sym, px)}`, pend('buy', 'stop')]);
  if (px > bid + eps) items.push([`Sell limit ${lots} @ ${pr(sym, px)}`, pend('sell', 'limit')]); if (px < bid - eps) items.push([`Sell stop ${lots} @ ${pr(sym, px)}`, pend('sell', 'stop')]);
  menu.innerHTML = ''; items.forEach(([t, fn]) => menu.append(el('div', { onclick: () => { hideMenu(); fn(); } }, t)));
  menu.style.left = Math.min(x, PW - 190) + 'px'; menu.style.top = Math.min(y, PH - items.length * 28) + 'px'; menu.style.display = 'block';
});
addEventListener('mousedown', e => { if (!menu.contains(e.target)) hideMenu(); }); addEventListener('keydown', e => { if (e.key === 'Escape') hideMenu(); });

// --- bottom dock
const dbody = $('dbody'); let built = -1, builtTab = '';
function dockHTML(tab) {
  if (tab === 'pos') return !ST.pos.length ? '<div class="dnone">No open positions. Use SELL / BUY on the chart, or right-click the chart for limit / stop orders.</div>'
    : '<table><tr><th>#</th><th>Symbol</th><th>Side</th><th>Lots</th><th>Entry</th><th>Open time</th><th>SL</th><th>TP</th><th>Price</th><th>P/L</th><th></th></tr>' + ST.pos.map(p =>
      `<tr><td>${p.id}</td><td>${esc(p.sym)}</td><td class="${p.side}">${p.side.toUpperCase()}</td><td>${p.lots.toFixed(2)}</td><td>${pr(p.sym, p.entry)}</td><td>${fmtT(p.t)}</td>`
      + ['sl', 'tp'].map(w => `<td><input class="lv" data-k="pos" data-id="${p.id}" data-w="${w}" value="${p[w] == null ? '' : pr(p.sym, p[w])}" placeholder="-"></td>`).join('')
      + `<td id="dpx${p.id}"></td><td id="dpl${p.id}"></td><td><button data-a="close" data-id="${p.id}" title="Close at market">✕</button></td></tr>`).join('') + '</table>';
  if (tab === 'ord') return !ST.ord.length ? '<div class="dnone">No pending orders. Right-click the chart at a price to place a limit / stop order.</div>'
    : '<table><tr><th>#</th><th>Symbol</th><th>Type</th><th>Lots</th><th>Price</th><th>SL</th><th>TP</th><th>Created</th><th></th></tr>' + ST.ord.map(o =>
      `<tr><td>${o.id}</td><td>${esc(o.sym)}</td><td class="${o.side}">${o.side.toUpperCase()} ${o.kind.toUpperCase()}</td><td>${o.lots.toFixed(2)}</td><td>${pr(o.sym, o.price)}</td>`
      + ['sl', 'tp'].map(w => `<td><input class="lv" data-k="ord" data-id="${o.id}" data-w="${w}" value="${o[w] == null ? '' : pr(o.sym, o[w])}" placeholder="-"></td>`).join('')
      + `<td>${fmtT(o.t)}</td><td><button data-a="cancel" data-id="${o.id}" title="Cancel order">✕</button></td></tr>`).join('') + '</table>';
  if (tab === 'hist') { if (!ST.hist.length) return '<div class="dnone">No closed trades yet.</div>';
    const w = ST.hist.filter(h => h.pnl > 0).length, net = ST.hist.reduce((a, h) => a + h.pnl, 0), cm = ST.hist.reduce((a, h) => a + h.comm, 0);
    return `<div class="dsum">Trades ${ST.hist.length} · Wins ${w} (${(w / ST.hist.length * 100).toFixed(0)}%) · Net <b class="${cls(net)}">${sgn(net)}</b> · Commission $${f2(cm)}</div>`
      + '<table><tr><th>#</th><th>Symbol</th><th>Side</th><th>Lots</th><th>Entry</th><th>Open time</th><th>Exit</th><th>Close time</th><th>Closed by</th><th>Comm.</th><th>P/L</th></tr>'
      + ST.hist.slice(-300).reverse().map(h => `<tr><td>${h.id}</td><td>${esc(h.sym)}</td><td class="${h.side}">${h.side.toUpperCase()}</td><td>${h.lots.toFixed(2)}</td><td>${pr(h.sym, h.entry)}</td><td>${fmtT(h.t)}</td><td>${pr(h.sym, h.exit)}</td><td>${fmtT(h.tc)}</td><td>${h.reason}</td><td>${f2(h.comm)}</td><td class="${cls(h.pnl)}">${sgn(h.pnl)}</td></tr>`).join('') + '</table>'; }
  return !ST.txn.length ? '<div class="dnone">No deposits or withdrawals yet.</div>'
    : '<table><tr><th>#</th><th>Type</th><th>Time</th><th>Amount</th><th>Balance after</th></tr>' + ST.txn.slice().reverse().map(x => `<tr><td>${x.id}</td><td>${x.type}</td><td>${fmtT(x.t)}</td><td class="${x.type === 'deposit' ? 'pu' : 'pd'}">${x.type === 'deposit' ? '+' : '-'}$${f2(x.amount)}</td><td>$${f2(x.bal)}</td></tr>`).join('') + '</table>';
}
function renderDock() {
  if (built === dockVersion() && builtTab === cfg.dockTab) return;
  if (dbody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;   // never rebuild while the user types in a cell
  const top = dbody.scrollTop; dbody.innerHTML = dockHTML(cfg.dockTab); dbody.scrollTop = top; built = dockVersion(); builtTab = cfg.dockTab;
  document.querySelectorAll('#dtabs [data-dt]').forEach(b => b.classList.toggle('on', b.dataset.dt === cfg.dockTab));
}
document.querySelectorAll('#dtabs [data-dt]').forEach(b => b.onclick = () => { cfg.dockTab = b.dataset.dt; if (dock.classList.contains('min')) $('dmin').click(); persist(); });
$('dmin').onclick = () => { dock.classList.toggle('min'); cfg.dockMin = dock.classList.contains('min'); $('dmin').textContent = cfg.dockMin ? '▴' : '▾'; persist(); };
if (cfg.dockMin) { dock.classList.add('min'); $('dmin').textContent = '▴'; }
$('dcall').onclick = () => { if (!ST.pos.length) return; ST.pos.slice().forEach(closeNow); };
dbody.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; const id = +b.dataset.id;
  if (b.dataset.a === 'close') { const p = find('pos', id); if (p) closeNow(p); } else { const o = find('ord', id); if (o) { ST.ord.splice(ST.ord.indexOf(o), 1); persist(); dirty(); } } });
dbody.addEventListener('change', e => { const i = e.target; if (!i.classList.contains('lv')) return; const o = find(i.dataset.k, +i.dataset.id); if (!o) return;
  const v = i.value.trim(); if (v !== '' && !(+v > 0)) { i.value = o[i.dataset.w] == null ? '' : pr(o.sym, o[i.dataset.w]); return toast('Enter a price', 1); }
  setLevel(o, i.dataset.w, v === '' ? null : +v); i.blur(); });

// --- live refresh (4x per second)
const setT = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function refresh() {
  const a = acct(), sym = curSym(), live = R.bars && R.sym, bid = live ? bidNow(R.sym) : null;
  $('acct').innerHTML = `Bal <b>$${f2(a.bal)}</b> · Eq <b>$${f2(a.eq)}</b> · P/L <b class="${cls(a.fl)}">${sgn(a.fl)}</b>`;
  $('acct').title = `Used margin $${f2(a.used)} · Free margin $${f2(a.free)} · Margin level ${a.ml == null ? '-' : a.ml.toFixed(0) + '%'}`;
  setT('trb', '$' + f2(a.bal)); setT('tre', '$' + f2(a.eq)); setT('trf', sgn(a.fl)); $('trf').className = cls(a.fl);
  setT('trm', '$' + f2(a.used)); setT('trfm', '$' + f2(a.free)); setT('trl', a.ml == null ? '-' : a.ml.toFixed(0) + '%');
  setT('qsb', live ? pr(R.sym, bid) : '-'); setT('qba', live ? pr(R.sym, askNow(R.sym)) : '-'); setT('qspr', live ? sprPips(R.sym).toFixed(1) + 'p' : '');
  if (sym !== shownSym) showSym(sym);
  const s = spec(sym || ''), pv = s.contract * s.pip * (live ? q2u(sym, bid || 1) : 1);
  setT('oinfo', sym ? `${sym}: 1 lot = ${s.contract.toLocaleString()} units · 1 pip = $${pv.toFixed(2)} per lot · spread ${sprPips(sym).toFixed(1)} pips = $${(sprPips(sym) * pv).toFixed(2)} per lot` : '');
  preview(); renderDock();
  setT('dcp', '(' + ST.pos.length + ')'); setT('dco', '(' + ST.ord.length + ')');
  if (cfg.dockTab === 'pos') ST.pos.forEach(p => { const px = $('dpx' + p.id), pl = $('dpl' + p.id); if (!px) return; const e = exitPx(p), f = floating(p);
    px.textContent = e == null || e !== e ? '-' : pr(p.sym, e); pl.textContent = sgn(f); pl.className = cls(f);
    ['sl', 'tp'].forEach(w => { const i = dbody.querySelector(`input[data-k="pos"][data-id="${p.id}"][data-w="${w}"]`); if (i && i !== document.activeElement) { const v = p[w] == null ? '' : pr(p.sym, p[w]); if (i.value !== v) i.value = v; } }); });
}
setInterval(() => { try { refresh(); } catch (e) { console.error('trading refresh', e); } }, 250);
})();

