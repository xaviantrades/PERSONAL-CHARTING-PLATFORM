/* js/core/data.js - Replay Chart, 3 DATA. Loaded after js/core/time.js. */
'use strict';
/* ---------- 3. DATA: CSV -> bars, bars -> synthetic ticks ---------- */
const DB = {};                                 // ticker -> column store {n, t: Uint32Array (RAW epoch seconds, offset NOT applied), o,h,l,c: Float32Array}
const dayCache = new Map();                    // "YYYYMMDD" -> raw epoch seconds of that day
const newStore = cap => ({ n: 0, t: new Uint32Array(cap), o: new Float32Array(cap), h: new Float32Array(cap), l: new Float32Array(cap), c: new Float32Array(cap) });
function grow(s) { const m = newStore(s.t.length * 2); for (const k of 'tohlc') m[k].set(s[k]); m.n = s.n; return m; }
function trim(s) { if (s.t.length === s.n) return s; const m = newStore(s.n); for (const k of 'tohlc') m[k].set(s[k].subarray(0, s.n)); m.n = s.n; return m; }
function sortStore(s) {                        // only used if a file is not already in time order
  const idx = new Uint32Array(s.n).map((_, i) => i).sort((x, y) => s.t[x] - s.t[y]), m = newStore(s.n);
  idx.forEach((k, i) => { for (const f of 'tohlc') m[f][i] = s[f][k]; }); m.n = s.n; return m;
}
function mergeStores(a, b) {                   // linear merge of two time-sorted stores; same timestamp -> newer file (b) wins
  const m = newStore(a.n + b.n); let i = 0, j = 0;
  while (i < a.n || j < b.n) {
    let src, k;
    if (j >= b.n || (i < a.n && a.t[i] < b.t[j])) { src = a; k = i++; } else { src = b; k = j++; if (i < a.n && a.t[i] === b.t[k]) i++; }
    for (const f of 'tohlc') m[f][m.n] = src[f][k]; m.n++;
  }
  return trim(m);
}
async function loadFile(file) {                // STREAMS the file in chunks, so 500 MB+ files load without hitting browser string/memory limits
  const rd = file.stream().getReader(), dec = new TextDecoder(), add = {}, unsorted = {};
  let rest = '', done = 0, rows = 0, lastYield = performance.now();
  const feed = line => {
    const f = line.split(',');
    if (f.length < 7 || f[1].length !== 8) return;                    // skips header / junk
    let day = dayCache.get(f[1]);
    if (day === undefined) { if (!/^\d{8}$/.test(f[1])) return; day = rawEpoch(f[1], '0') / 1000; dayCache.set(f[1], day); }
    const o = +f[3], h = +f[4], l = +f[5], c = +f[6]; if (o !== o || h !== h || l !== l || c !== c) return;   // skip rows with bad numbers
    const tm = f[2].padStart(6, '0'), t = day + tm.slice(0, 2) * 3600 + tm.slice(2, 4) * 60 + +tm.slice(4, 6), tk = f[0].trim();
    let s = add[tk] || (add[tk] = newStore(1 << 20)); if (s.n === s.t.length) s = add[tk] = grow(s);
    if (s.n && t < s.t[s.n - 1]) unsorted[tk] = 1;
    const i = s.n++; s.t[i] = t; s.o[i] = o; s.h[i] = h; s.l[i] = l; s.c[i] = c; rows++;
  };
  try {
    for (;;) {
      const { value, done: end } = await rd.read(); if (end) break;
      done += value.length; rest += dec.decode(value, { stream: true });
      const lines = rest.split('\n'); rest = lines.pop(); for (const l of lines) feed(l);
      if (performance.now() - lastYield > 60) { loadMsg = `Loading ${file.name} ${Math.round(done / file.size * 100)}%`; await new Promise(r => setTimeout(r)); lastYield = performance.now(); }
    }
    if (rest) feed(rest);
    loadMsg = 'Merging...'; await new Promise(r => setTimeout(r));
    for (const k in add) { let s = trim(add[k]); if (unsorted[k]) s = sortStore(s); DB[k] = DB[k] ? mergeStores(DB[k], s) : s; }
    refreshTickers(); note(`Loaded ${rows.toLocaleString()} rows`, 5000);
  } catch (e) { loadMsg = ''; alert('Could not load ' + file.name + ': ' + e.message); }
}
const firstT = k => DB[k].t[0] * 1000 - OFF(), lastT = k => DB[k].t[DB[k].n - 1] * 1000 - OFF();
function setStartInput() {                     // keep the remembered start time if it lies inside the data, else use the first bar
  const k = $('ticker').value; if (!k || !DB[k]) { $('start').value = ''; return; }
  const f = firstT(k), l = lastT(k); $('start').value = fmtInput(S.start != null && S.start >= f && S.start <= l ? S.start : f);
}
function refreshTickers() {
  const sel = $('ticker'), cur = sel.value || S.ticker; sel.innerHTML = Object.keys(DB).map(k => `<option>${k}</option>`).join('');
  sel.value = cur in DB ? cur : (sel.options[0] ? sel.options[0].value : ''); S.ticker = sel.value; save(); setStartInput(); loadDrawings();
}
const barAt = (s, i) => ({ t: s.t[i] * 1000 - OFF(), o: s.o[i], h: s.h[i], l: s.l[i], c: s.c[i] });
function lbStore(s, ms) { const raw = (ms + OFF()) / 1000; let lo = 0, hi = s.n; while (lo < hi) { const m = lo + hi >> 1; s.t[m] > raw ? hi = m : lo = m + 1; } return lo; }  // first bar with time > ms
function* barTicks(b) {                        // O -> first extreme -> second extreme -> C, so H and L are always hit
  const N = TICKS_PER_BAR, st = 6e4 / N, up = b.c >= b.o, P = [[0, b.o], [N / 3 | 0, up ? b.l : b.h], [N * 2 / 3 | 0, up ? b.h : b.l], [N - 1, b.c]];
  for (let i = 0, s = 0; i < N; i++) { while (s < 2 && i > P[s + 1][0]) s++; const [a, pa] = P[s], [e, pe] = P[s + 1];
    yield { t: b.t + i * st, p: pa + (pe - pa) * (i - a) / ((e - a) || 1) }; }
}

