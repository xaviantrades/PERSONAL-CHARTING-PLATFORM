/* js/ui/news-panel.js - Replay Chart, 10 UI: News tab controls. Loaded after js/ui/toolbar.js. */
'use strict';
$('nadd').onclick = () => { if (!$('nt').value || !$('nm').value) return; addNews({ t: zonedToEpoch($('nt').value, S.tz), cur: '', impact: $('ni').value, title: $('nm').value }); $('nm').value = ''; };
$('nf').onchange = async e => {
  let add = 0, bad = 0;
  for (const f of e.target.files) { try { const r = loadNewsCSV(await readText(f)); add += r.add; bad += r.bad; } catch (err) { alert('Could not read ' + f.name + ': ' + err.message); } }
  e.target.value = '';
  if (add) note(`News: ${add.toLocaleString()} events loaded` + (bad ? ` (${bad} lines skipped)` : ''), 7000);
  else if (bad) alert('No news events found in the file. Expected one event per line:\nM/D/YYYY  H:MM  CUR  H|M|L|N  Title  ...  Actual  Forecast  Previous  (tab or comma separated)');
};
$('nclr').onclick = () => { if (!confirm('Remove ALL news events?')) return; S.news = []; NEWS.csv = []; persistNews(); rebuildNews(); save(); };
[['nfh', 'high'], ['nfm', 'med'], ['nfl', 'low'], ['nfn', 'none']].forEach(([id, k]) => { $(id).checked = S.nf[k] !== false; $(id).onchange = () => { S.nf[k] = $(id).checked; save(); nfv++; }; });
$('nfc').value = S.nf.cur || ''; $('nfc').onchange = () => { S.nf.cur = $('nfc').value.trim().toUpperCase(); $('nfc').value = S.nf.cur; save(); nfv++; };
$('ncp').onclick = () => { const m = /([A-Z]{3})[\/_.\- ]?([A-Z]{3})/.exec((R.sym || $('ticker').value || '').toUpperCase()); if (m) { S.nf.cur = m[1] + ',' + m[2]; $('nfc').value = S.nf.cur; save(); nfv++; } };
$('nup').checked = S.nup !== false; $('nup').onchange = () => { S.nup = $('nup').checked; save(); nfv++; };
$('nof').value = S.newsOffset; $('nof').onchange = () => { S.newsOffset = +$('nof').value || 0; $('nof').value = S.newsOffset; save(); rebuildNews(); };

