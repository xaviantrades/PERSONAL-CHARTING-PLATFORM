/* js/core/time.js - Replay Chart, 2 TIME. Loaded after js/core/config.js. */
'use strict';
/* ---------- 2. TIME: timezone helpers built on Intl (handles DST) ---------- */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmts = {}, pc = new Map(), offC = {};
function parts(ts, tz) {                       // {year,month,day,hour,minute,second} of ts in tz
  ts = Math.floor(ts / 1000) * 1000; const k = tz + '|' + ts; let o = pc.get(k); if (o) return o;
  if (pc.size > 5e4) pc.clear();
  const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  o = {}; f.formatToParts(ts).forEach(x => o[x.type] = +x.value); pc.set(k, o); return o;
}
const tzOffset = (ts, tz) => { const o = parts(ts, tz); return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - Math.floor(ts / 1000) * 1000; };
function zonedToEpoch(s, tz) {                 // "2024-03-12T09:30" typed in tz -> epoch ms
  const m = s.match(/\d+/g).map(Number), g0 = Date.UTC(m[0], m[1] - 1, m[2], m[3] || 0, m[4] || 0, m[5] || 0);
  return g0 - tzOffset(g0 - tzOffset(g0, tz), tz);
}
const offAt = (t, tz = S.tz) => { const m = offC[tz] || (offC[tz] = new Map()), k = Math.floor(t / 18e5); let v = m.get(k); if (v === undefined) { v = tzOffset(k * 18e5, tz); m.set(k, v); } return v; };
/* Candle bucket start for time t. Timeframes of 30 min and up are aligned to the display timezone, so a 4h or 1d candle
   opens at 00:00 / 04:00 ... on YOUR clock (not UTC) and its label matches the time you set. DST-safe. */
const bucket = (t, ms) => { if (ms < ALIGN_MIN) return Math.floor(t / ms) * ms; const o = offAt(t), bl = Math.floor((t + o) / ms) * ms; return bl - offAt(bl - o); };
const fmtFull = (t, sec) => { const o = parts(t, S.tz), d = new Date(Date.UTC(o.year, o.month - 1, o.day)).getUTCDay();
  return `${DAYS[d]} ${o.day} ${MONTHS[o.month - 1]} ${o.year} ${p2(o.hour)}:${p2(o.minute)}${sec || tfMs < 6e4 ? ':' + p2(o.second) : ''}`; };
const fmtInput = t => { const o = parts(t, S.tz); return `${o.year}-${p2(o.month)}-${p2(o.day)}T${p2(o.hour)}:${p2(o.minute)}:${p2(o.second)}`; };
const fmtP = p => p.toFixed(p < 10 ? 5 : p < 1000 ? 3 : 2);
const OFF = () => S.dataOffset * 36e5;          // data clock -> UTC; applied when data is READ, so changing it needs no reload
const rawEpoch = (d, tm) => { tm = tm.padStart(6, '0'); return Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +tm.slice(0, 2), +tm.slice(2, 4), +tm.slice(4, 6)); };
const lb = (a, f) => { let lo = 0, hi = a.length; while (lo < hi) { const m = lo + hi >> 1; f(a[m]) ? hi = m : lo = m + 1; } return lo; }; // first index where f is true
function parseTF(s) {                          // "10s" "1m" "4h" "1d" (no unit = minutes) -> ms, or null if invalid
  const m = /^(\d+(?:\.\d+)?)\s*([smhd]?)$/i.exec(String(s).trim()); if (!m) return null;
  const v = +m[1] * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[(m[2] || 'm').toLowerCase()]; return v > 0 ? Math.max(MIN_TF, Math.round(v)) : null;
}
const tfLabel = ms => ms % 864e5 === 0 ? ms / 864e5 + 'd' : ms % 36e5 === 0 ? ms / 36e5 + 'h' : ms % 6e4 === 0 ? ms / 6e4 + 'm' : ms / 1e3 + 's';
const tzOk = s => { try { new Intl.DateTimeFormat('en', { timeZone: s }); return true; } catch (e) { return false; } };
let loadMsg = '', msgT = 0;
const note = (m, ms = 4000) => { loadMsg = m; clearTimeout(msgT); msgT = setTimeout(() => loadMsg = '', ms); };

