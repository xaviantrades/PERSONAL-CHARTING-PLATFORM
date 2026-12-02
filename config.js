/* js/core/config.js - Replay Chart, 1 CONFIG. Loaded first: every other app file reads $, S, CONFIG, save, T from here. */
'use strict';
const $ = id => document.getElementById(id), p2 = n => String(n).padStart(2, '0');

/* ---------- 1. CONFIG: defaults. Everything you change in the UI is saved automatically in
   localStorage (key rc_prefs_v2). After editing defaults here, press "Reset saved settings". ---------- */
const CONFIG = {
  tz: 'Africa/Kampala',        // display timezone
  dataOffset: 0,               // hours: how far the CSV clock is ahead of UTC (broker time)
  backfill: 300,               // candles of history shown before the start time
  theme: 'light',              // 'light' | 'dark'
  grid: false,                 // grid lines on the chart
  up: '#089981', down: '#f23645', drawColor: '#2962ff',
  fractals: true,
  ma: [{ on: true, type: 'EMA', n: 20, color: '#e67e00' }, { on: false, type: 'SMA', n: 50, color: '#8e24aa' }],
  periodHL: [{ on: true, label: 'Day', min: 1440, color: '#607d8b' }, { on: false, label: '4H', min: 240, color: '#00897b' },
             { on: false, label: '1H', min: 60, color: '#5c6bc0' }, { on: false, label: '30m', min: 30, color: '#d81b60' }],
  // Vertical lines. tz is an IANA zone, so US spring/fall and UK clock changes are handled automatically.
  sessions: [
    { on: true,  label: 'London open', tz: 'Europe/London',    time: '08:00', color: '#f57c00' },
    { on: true,  label: 'NY open',     tz: 'America/New_York', time: '09:30', color: '#1976d2' },
    { on: false, label: 'NY close',    tz: 'America/New_York', time: '16:00', color: '#8e24aa' },
    { on: false, label: 'Kampala 9am', tz: 'Africa/Kampala',   time: '09:00', color: '#388e3c' }],
  news: [],                    // manual headlines only (CSV news is kept in IndexedDB, see section 8)
  newsOffset: 0,               // hours: the news file's clock vs UTC (ForexFactory-style files are GMT = 0)
  nf: { high: true, med: true, low: true, none: true, cur: '' },   // news tab filters
  nup: true,                   // show the not-yet-released events of the replay week (their Actual stays hidden)
  // remembered between visits
  tf: '1m', speed: 1, start: null, ticker: '', bw: 8, tab: 't1'
};
const TZLIST = { UTC: 'UTC', Kampala: 'Africa/Kampala', Lagos: 'Africa/Lagos', Johannesburg: 'Africa/Johannesburg', London: 'Europe/London',
  'New York': 'America/New_York', Chicago: 'America/Chicago', Dubai: 'Asia/Dubai', Mumbai: 'Asia/Kolkata', Singapore: 'Asia/Singapore',
  Tokyo: 'Asia/Tokyo', Sydney: 'Australia/Sydney' };
const THEMES = {
  light: { bg: '#ffffff', text: '#434651', axis: '#d1d4dc', cross: '#9598a1', tag: '#131722', tagText: '#ffffff', grid: '#eceff3' },
  dark:  { bg: '#131722', text: '#b2b5be', axis: '#2e3441', cross: '#787b86', tag: '#363a45', tagText: '#ffffff', grid: '#222733' }
};
const STORE = 'rc_prefs_v2';
const TICKS_PER_BAR = 12;      // each 1-min bar becomes 12 synthetic ticks (5s apart) -> smallest timeframe 5s
const MIN_TF = 6e4 / TICKS_PER_BAR;
const GAP_JUMP = 120000;       // skip idle gaps (weekends) longer than 2 min of data time
const MAX_BARS = 200000;       // safety cap on how many 1-min bars a backfill may rebuild
const ALIGN_MIN = 18e5;        // timeframes >= 30 min align to the DISPLAY timezone, smaller ones to UTC (identical for 15-min-multiple zones)

let S = JSON.parse(JSON.stringify(CONFIG));
try { const sv = JSON.parse(localStorage.getItem(STORE) || '{}'); for (const k in sv) if (k in CONFIG) S[k] = sv[k]; } catch (e) {}
['ma', 'periodHL', 'sessions', 'news'].forEach(k => { if (!Array.isArray(S[k])) S[k] = JSON.parse(JSON.stringify(CONFIG[k])); });
if (!THEMES[S.theme]) S.theme = 'light';
S.nf = Object.assign({}, CONFIG.nf, S.nf && typeof S.nf === 'object' ? S.nf : {});
if (!isFinite(S.newsOffset)) S.newsOffset = 0;
if (!(S.backfill >= 0)) S.backfill = CONFIG.backfill;
if (!(S.speed > 0)) S.speed = 1;
S.bw = Math.max(2, Math.min(40, +S.bw || 8));
try { new Intl.DateTimeFormat('en', { timeZone: S.tz }); } catch (e) { S.tz = 'UTC'; }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} };
let saveT = 0; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 300); };
window.addEventListener('beforeunload', save);
const T = () => THEMES[S.theme] || THEMES.light;
const applyTheme = () => { document.documentElement.dataset.theme = S.theme; };
applyTheme();

