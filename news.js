/* js/chart/news.js - Replay Chart, 8 NEWS. Loaded after js/chart/drawings.js. */
'use strict';
/* ---------- 8. NEWS ----------
   Calendar rows (CSV, tab- or comma-separated):  M/D/YYYY  H:MM  CUR  H|M|L|N  Title  (2 empty cols)  Actual  Forecast  Previous
   The old format YYYYMMDD,HHMMSS,CUR,IMPACT,TITLE still works.
   * The News tab shows the WEEK of the replay clock: today in bold, other days dimmed. Events not yet released show their
     schedule + forecast but never the Actual (no look-ahead).  * Chart markers appear only once an event has been released.
   * CSV news is stored in IndexedDB (not localStorage) so files with 100k+ rows work and survive a refresh. */
const NEWS_COL = { high: '#f23645', med: '#f57c00', low: '#9e9e9e', none: '#bdbdbd' }, IMPN = { high: 3, med: 2, low: 1, none: 0 };
const NEWS = { csv: [], all: [], ver: 0 };              // csv: loaded from files; all: csv + manual, sorted by effective time n.e
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// k = clock kind: 'n' news-file clock (S.newsOffset), 'd' price-data clock (S.dataOffset, old format), 'r' real UTC (manual)
const newsEff = n => n.k === 'd' ? n.t - OFF() : n.k === 'r' ? n.t : n.t - S.newsOffset * 36e5;
let lastRv = -1, nfv = 0, lastDay = null;                // lastRv: News-tab cache key (-1 forces a redraw); nfv: bumps when filters change
function rebuildNews() {
  const man = S.news.map(m => ({ t: m.t, k: m.raw ? 'd' : 'r', cur: m.cur || '', impact: m.impact, title: m.title, a: '', f: '', p: '' }));
  const all = NEWS.csv.concat(man); for (const n of all) n.e = newsEff(n);
  all.sort((x, y) => x.e - y.e); NEWS.all = all; NEWS.ver++; lastRv = -1;
}
const sortNews = rebuildNews;
const impOf = s => { const c = String(s || '').trim().charAt(0).toUpperCase(); return c === 'H' ? 'high' : c === 'M' ? 'med' : c === 'L' ? 'low' : 'none'; };
function splitCsv(line) {
  if (line.indexOf('"') < 0) return line.split(',');
  const o = []; let cur = '', q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(cur); cur = ''; } else cur += ch; }
  o.push(cur); return o;
}
function parseNewsLine(line) {
  const f = line.indexOf('\t') >= 0 ? line.split('\t') : splitCsv(line), d0 = (f[0] || '').replace(/^\uFEFF/, '').trim();
  let y, mo, d, hh = 0, mm = 0, k = 'n', title, m;
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(d0))) {          // old format: YYYYMMDD,HHMMSS,CUR,IMPACT,TITLE
    if (f.length < 5) return null;
    y = +m[1]; mo = +m[2]; d = +m[3]; const tm = (f[1] || '').trim().padStart(6, '0'); hh = +tm.slice(0, 2); mm = +tm.slice(2, 4); k = 'd';
    title = f.slice(4).join(',').trim();
    return chk(y, mo, d, hh, mm) ? { t: Date.UTC(y, mo - 1, d, hh, mm), k, cur: (f[2] || '').trim().toUpperCase(), impact: impOf(f[3]), title, a: '', f: '', p: '' } : null;
  }
  if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(d0))) { const a = +m[1], b = +m[2]; if (a > 12) { d = a; mo = b; } else { mo = a; d = b; } y = +m[3]; }   // M/D/YYYY (D/M/YYYY if the first number is > 12)
  else if ((m = /^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/.exec(d0))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else return null;
  const t = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i.exec(f[1] || '');   // "All Day" / "Tentative" -> 00:00
  if (t) { hh = +t[1]; mm = +t[2]; if (t[3]) { const pm = t[3].toLowerCase() === 'pm'; hh = hh % 12 + (pm ? 12 : 0); } }
  if (!chk(y, mo, d, hh, mm)) return null;
  return { t: Date.UTC(y, mo - 1, d, hh, mm), k, cur: (f[2] || '').trim().toUpperCase(), impact: impOf(f[3]), title: (f[4] || '').trim(),
           a: (f[7] || '').trim(), f: (f[8] || '').trim(), p: (f[9] || '').trim() };
}
const chk = (y, mo, d, hh, mm) => mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && hh < 24 && mm < 60 && y > 1970;
function loadNewsCSV(text) {
  const seen = new Set(NEWS.csv.map(n => n.t + '|' + n.cur + '|' + n.title)); let add = 0, bad = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const n = parseNewsLine(line); if (!n) { bad++; continue; }
    const key = n.t + '|' + n.cur + '|' + n.title; if (seen.has(key)) continue;       // loading the same file twice does not double the events
    seen.add(key); NEWS.csv.push(n); add++;
  }
  rebuildNews(); persistNews(); return { add, bad };
}
async function readText(file) {                         // UTF-8, or UTF-16 (Excel "Unicode Text") detected from the BOM
  const b = new Uint8Array(await file.arrayBuffer());
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
  if (b.length > 3 && b[1] === 0 && b[3] === 0) return new TextDecoder('utf-16le').decode(b);
  return new TextDecoder('utf-8').decode(b);
}
// IndexedDB storage for CSV news
const idbOpen = () => new Promise((ok, no) => { const r = indexedDB.open('rc_replay', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idbPut(k, v) { try { const db = await idbOpen(); await new Promise((ok, no) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); }); db.close(); } catch (e) { console.warn('IndexedDB:', e); } }
async function idbGet(k) { try { const db = await idbOpen(); const v = await new Promise((ok, no) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); db.close(); return v; } catch (e) { return undefined; } }
const persistNews = () => idbPut('news', NEWS.csv.map(n => [n.t, n.k, n.cur, n.impact, n.title, n.a, n.f, n.p]));
function addNews(n) { S.news.push(n); rebuildNews(); save(); }
rebuildNews();
try { idbGet('news').then(rows => { if (Array.isArray(rows) && rows.length && !NEWS.csv.length) { NEWS.csv = rows.map(r => ({ t: r[0], k: r[1], cur: r[2], impact: r[3], title: r[4], a: r[5], f: r[6], p: r[7] })); rebuildNews(); } }); } catch (e) {}

const curSet = () => { const s = (S.nf.cur || '').toUpperCase().split(/[^A-Z]+/).filter(Boolean); return s.length ? new Set(s) : null; };
const newsOk = (n, cs) => S.nf[n.impact] !== false && (!cs || !n.cur || cs.has(n.cur));
const wallMidnight = t => { const o = parts(t, S.tz); return Date.UTC(o.year, o.month - 1, o.day); };      // calendar day of t in the display tz (as a UTC number)
const wallToEpoch = w => { const d = new Date(w); return zonedToEpoch(`${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}T00:00:00`, S.tz); };
function weekOf(t) {                                    // Monday..Sunday of t in the display timezone
  const w = wallMidnight(t), mon = w - ((new Date(w).getUTCDay() + 6) % 7) * 864e5;
  return { w0: mon, s: wallToEpoch(mon), e: wallToEpoch(mon + 7 * 864e5), today: w };
}
const wallStr = w => { const d = new Date(w); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
function renderNews() {
  const box = $('nl'); if (!box) return;
  if (!R.bars) { if (lastRv !== -2) { lastRv = -2; $('nwk').textContent = ''; box.innerHTML = '<small>Press Start: this tab then follows the replay day and week.</small>'; } return; }
  const wk = weekOf(R.clock), rel = lb(NEWS.all, n => n.e > R.clock), key = [wk.s, wk.today, rel, NEWS.ver, nfv, S.tz, S.nup].join('|');
  const nn = box.querySelector('.nnow'); if (nn) { const o = parts(R.clock, S.tz), tx = `now ${p2(o.hour)}:${p2(o.minute)}`; if (nn.textContent !== tx) nn.textContent = tx; }   // live clock on the divider, no rebuild
  if (key === lastRv) return; lastRv = key;
  const lo = lb(NEWS.all, n => n.e >= wk.s), hi = lb(NEWS.all, n => n.e >= wk.e), cs = curSet(), days = []; let cur = null, shown = 0;
  for (let i = lo; i < hi; i++) { const n = NEWS.all[i];
    if (!newsOk(n, cs) || (n.e > R.clock && !S.nup)) continue;
    const dk = wallMidnight(n.e); if (!cur || cur.dk !== dk) days.push(cur = { dk, rows: [] }); cur.rows.push(n); shown++; }
  if (!days.some(d => d.dk === wk.today)) { days.push({ dk: wk.today, rows: [] }); days.sort((a, b) => a.dk - b.dk); }
  $('nwk').innerHTML = `<b>Week ${wallStr(wk.w0)} - ${wallStr(wk.w0 + 6 * 864e5)} ${new Date(wk.w0).getUTCFullYear()}</b> <small>${shown} events · ${S.tz}</small>`;
  let html = '';
  for (const d of days) { const isT = d.dk === wk.today, dt = new Date(d.dk), nowO = parts(R.clock, S.tz); let marked = false;
    html += `<div class="nday ${isT ? 'today' : 'other'}"><div class="ndh">${DAYS[dt.getUTCDay()]} ${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]}${isT ? ' - replay day' : ''}</div>`;
    if (!d.rows.length) html += '<div class="nr"><small>No events</small></div>';
    for (const n of d.rows) { const done = n.e <= R.clock, o = parts(n.e, S.tz);
      if (isT && !done && !marked) { html += `<div class="nnow">now ${p2(nowO.hour)}:${p2(nowO.minute)}</div>`; marked = true; }
      const v = (done && n.a ? `Actual <b>${esc(n.a)}</b>  ` : '') + (n.f ? `Forecast ${esc(n.f)}  ` : '') + (n.p ? `Prev ${esc(n.p)}` : '');
      html += `<div class="nr ${done ? 'rel' : 'up'}"><span style="color:${NEWS_COL[n.impact]}">●</span> <span class="nt">${p2(o.hour)}:${p2(o.minute)}</span> <b class="nc">${esc(n.cur)}</b> ${esc(n.title)}${v ? `<div class="nv">${v}</div>` : ''}</div>`; }
    html += '</div>'; }
  const top = box.scrollTop, newDay = lastDay !== wk.today; box.innerHTML = html; lastDay = wk.today;
  if (newDay) { const t = box.querySelector('.today'); if (t) box.scrollTop = Math.max(0, t.offsetTop - 4); } else box.scrollTop = top;
}
const newsLine = n => `${n.cur} ${n.title}` + (n.a || n.f || n.p ? ` [${n.a ? 'A ' + n.a + ' ' : ''}${n.f ? 'F ' + n.f + ' ' : ''}${n.p ? 'P ' + n.p : ''}]`.replace(' ]', ']') : '');
function drawNews(A) {                                  // markers for RELEASED events inside the visible time range
  tip = null; if (!candles.length || !R.bars) return;
  const tLo = candles[A.a].t, tHi = Math.min(R.clock, candles[A.b].t + tfMs), lo = lb(NEWS.all, n => n.e >= tLo), hi = lb(NEWS.all, n => n.e > tHi);
  if (hi <= lo) return;
  const cs = curSet(), big = hi - lo > 4000, G = new Map();
  for (let i = lo; i < hi; i++) { const n = NEWS.all[i];
    if (n.impact === 'none' || !newsOk(n, cs) || (big && n.impact !== 'high')) continue;
    const x = Math.round(X(tToIdx(n.e))); let o = G.get(x); if (!o) G.set(x, o = { imp: 0, list: [] });
    o.imp = Math.max(o.imp, IMPN[n.impact]); o.list.push(n); }
  G.forEach((o, x) => { const c = o.imp === 3 ? NEWS_COL.high : o.imp === 2 ? NEWS_COL.med : NEWS_COL.low;
    if (o.imp >= 2) { g.strokeStyle = c; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x, 12); g.lineTo(x, PH); g.stroke(); g.setLineDash([]); }
    g.fillStyle = c; g.beginPath(); g.arc(x, 8, o.list.length > 1 ? 5 : 4, 0, 7); g.fill();
    if (Math.abs(V.mx - x) < 6 && V.my < 20) { const L = o.list.slice().sort((p, q) => IMPN[q.impact] - IMPN[p.impact]);
      tip = L.slice(0, 3).map(newsLine).join('  |  ') + (L.length > 3 ? `  +${L.length - 3} more` : '') + '  (' + fmtFull(L[0].e) + ')'; } });
}

