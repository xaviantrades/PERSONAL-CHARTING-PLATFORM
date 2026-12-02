/* js/ui/sidebar.js - Replay Chart, 10 UI: sidebar (Settings / Indicators / Lines tabs + tab switcher). Loaded after js/chart/render.js. */
'use strict';
function listUI(box, arr, fields, mk) {         // generic editable list (MAs, period H/L, session lines); fields = [key, type, width, validator, normaliser]
  box.innerHTML = '';
  arr.forEach((o, i) => { const r = document.createElement('div'); r.className = 'row';
    fields.forEach(([k, type, w, ok, norm]) => { const e = document.createElement('input'); e.type = type; if (w) e.style.width = w;
      type === 'checkbox' ? e.checked = !!o[k] : e.value = o[k];
      e[type === 'color' ? 'oninput' : 'onchange'] = () => {
        let v = type === 'checkbox' ? e.checked : type === 'number' ? +e.value : e.value.trim(); if (norm) v = norm(v);
        if (ok && !ok(v)) { e.value = o[k]; e.style.outline = '2px solid #f23645'; setTimeout(() => e.style.outline = '', 900); return; }   // reject bad input, keep old value
        o[k] = v; if (type === 'text' || type === 'number') e.value = v; save(); }; r.append(e); });
    const x = document.createElement('button'); x.textContent = '×'; x.onclick = () => { arr.splice(i, 1); save(); listUI(box, arr, fields, mk); }; r.append(x); box.append(r); });
  if (mk) { const a = document.createElement('button'); a.textContent = '+ add'; a.onclick = () => { arr.push(mk()); save(); listUI(box, arr, fields, mk); }; box.append(a); }
}
const posNum = v => isFinite(v) && v > 0;
listUI($('lma'), S.ma, [['on', 'checkbox'], ['type', 'text', '44px', v => v === 'EMA' || v === 'SMA', v => String(v).toUpperCase()], ['n', 'number', '54px', posNum], ['color', 'color']], () => ({ on: true, type: 'SMA', n: 100, color: '#000000' }));
listUI($('lhl'), S.periodHL, [['on', 'checkbox'], ['label', 'text', '60px'], ['min', 'number', '64px', posNum], ['color', 'color']], () => ({ on: true, label: '2H', min: 120, color: '#000000' }));
listUI($('lse'), S.sessions, [['on', 'checkbox'], ['label', 'text', '80px'], ['tz', 'text', '120px', tzOk], ['time', 'text', '48px', v => /^([01]?\d|2[0-3]):[0-5]\d$/.test(v)], ['color', 'color']], () => ({ on: true, label: 'New line', tz: 'UTC', time: '12:00', color: '#000000' }));

// settings tab
const zones = Object.assign({}, TZLIST); if (!Object.values(zones).includes(S.tz)) zones[S.tz] = S.tz;
$('stz').innerHTML = Object.entries(zones).map(([n, z]) => `<option value="${z}">${n}</option>`).join(''); $('stz').value = S.tz;
const updTz = () => { $('tzl').textContent = S.tz; $('start').title = 'Start time in ' + S.tz; };
const startEpoch = () => $('start').value ? zonedToEpoch($('start').value, S.tz) : null;
$('stz').onchange = () => {                     // changing timezone keeps the SAME instants: start / news boxes are converted, chart is rebuilt
  const st = startEpoch(), nt = $('nt').value ? zonedToEpoch($('nt').value, S.tz) : null;
  S.tz = $('stz').value; save(); updTz(); if (st != null) $('start').value = fmtInput(st); if (nt != null) $('nt').value = fmtInput(nt);
  lastRv = -1; if (R.bars) startAt(R.clock);
};
$('sth').value = S.theme; $('sth').onchange = () => { S.theme = $('sth').value; save(); applyTheme(); };
$('sdo').value = S.dataOffset; $('sdo').onchange = () => { S.dataOffset = +$('sdo').value || 0; $('sdo').value = S.dataOffset; sortNews(); save(); lastRv = -1; setStartInput();
  if (R.bars) { const ep = startEpoch(); if (ep != null) startAt(ep); } };           // new offset -> chart restarts at the Start time
$('sbf').value = S.backfill; $('sbf').onchange = () => { S.backfill = Math.max(0, Math.round(+$('sbf').value) || 0); $('sbf').value = S.backfill; save(); if (R.bars) startAt(R.clock); };   // rebuild history right away
$('sgr').checked = S.grid; $('sgr').onchange = () => { S.grid = $('sgr').checked; save(); };
[['sdc', 'drawColor'], ['sup', 'up'], ['sdn', 'down']].forEach(([id, k]) => { $(id).value = S[k]; $(id).oninput = () => { S[k] = $(id).value; saveSoon(); }; });
$('sfr').checked = S.fractals; $('sfr').onchange = () => { S.fractals = $('sfr').checked; save(); };
$('reset').onclick = () => { try { localStorage.removeItem(STORE); } catch (e) {} location.reload(); };   // drawings are kept
function showTab(id) { S.tab = id; document.querySelectorAll('.tab').forEach(t => t.classList.toggle('show', t.id === id)); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === id)); saveSoon(); }
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.t));
showTab(document.getElementById(S.tab) ? S.tab : 't1');
updTz();

