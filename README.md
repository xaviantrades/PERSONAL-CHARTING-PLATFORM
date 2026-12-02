# Replay Chart

Replays historical data like a live feed. Previous history stays on the chart (backfill), then new candles form tick by tick.

**Files:** `index.html` (UI only) · `js/` (all logic: one file per feature) · `README.md`

## Run
Open `index.html` in a browser (no server needed). To host it, upload the folder to your site.

## Code layout
Everything is plain `<script>` files (no build step, no modules), so the app still runs straight from `file://`.
The app files share one global scope, so **the load order in `index.html` matters**; the first line of each file
says what it must be loaded after. The trading files are each wrapped in their own function and share a private
`TR` namespace: every file lists what it takes from the earlier ones and what it gives to the later ones.

| File | Section | What it holds |
|---|---|---|
| `js/core/config.js` | 1 CONFIG | defaults, saved settings (`S`), `$`, `save` |
| `js/core/time.js` | 2 TIME | timezone helpers, timeframe parsing |
| `js/core/data.js` | 3 DATA | CSV streaming, bar store, synthetic ticks |
| `js/core/replay.js` | 4 REPLAY | ticks -> candles, `startAt()` |
| `js/core/view.js` | 5 VIEW | pan / zoom state, price and index scales |
| `js/chart/indicators.js` | 6 INDICATORS | the `Indicators` plugins |
| `js/chart/drawings.js` | 7 DRAWING TOOLS | `TOOLS`, hit testing, saved drawings |
| `js/chart/news.js` | 8 NEWS | calendar parsing, IndexedDB, News tab and chart markers |
| `js/chart/render.js` | 9 RENDER | canvas drawing, frame loop |
| `js/ui/sidebar.js` | 10 UI | Settings / Indicators / Lines tabs, tab switcher |
| `js/ui/toolbar.js` | 10 UI | top bar: file, ticker, start, timeframe, speed, tool buttons |
| `js/ui/news-panel.js` | 10 UI | News tab controls |
| `js/ui/pointer.js` | 10 UI | chart mouse and keyboard |
| `js/main.js` | start-up | resize observer, first frame |
| `js/trading/state.js` | T1 STATE | account, positions, orders, history, settings |
| `js/trading/market.js` | T2 MARKET MATHS | pips, spread, margin, P/L, currency rates |
| `js/trading/engine.js` | T3 ORDER ENGINE | open / close / fill, SL / TP, stop-out |
| `js/trading/chart-ui.js` | T4 ON-CHART UI | draggable SL / TP / order lines, closed trades |
| `js/trading/panels.js` | T5 PANELS | HUD, quick ticket, Trade + Order settings tabs, dock |
| `js/trading/api.js` | hooks | `window.Trade`, the only thing the chart calls |

## Use
1. **Load CSV** (top-left). Format: `TICKER,YYYYMMDD,HHMMSS,OPEN,HIGH,LOW,CLOSE,VOL`. Header line is ignored.
2. Pick **start time** (in the display timezone, shown next to the box), choose a **timeframe** (type `10s`, `20s`, `1m`, `15m`, `4h`, `1d` or use the quick buttons) and press **Start**.
3. Change the timeframe any time: the chart rebuilds at the same replay position.
4. **Speed**: the `x` box (1 = real time, 60 = one minute of data per second). Space = pause/play. `⏭` = jump to latest.
5. Mouse: drag = pan (you can drag **left** to leave empty space on the right), wheel = zoom, double-click = jump to latest. Arrow keys also pan.
6. **Tools**: Line, Arrow, H-Line, H-Ray (horizontal ray, extends right from the click), Rectangle, Fib, Triangle. Click the points; Esc cancels.
   Hold **Shift** while placing the next point of a Line / Arrow / Triangle to keep it perfectly horizontal.
   With no tool active, click a drawing to select it, drag to move it, press Delete to remove it. Undo / Clear. Drawings are saved per ticker.
7. **Settings tab**: theme (light/dark), display timezone, data offset, backfill, grid lines, colours.
8. **Indicators tab**: fractals, EMA/SMA, high/low of Day/4H/1H/30m or any minutes (solid = current period, dashed = previous).
9. **Lines tab**: vertical lines at session times. Each has its own IANA timezone, so DST changes happen automatically.
10. **News tab**: shows the **week of the replay clock** (Mon-Sun, display timezone). The replay day is bold with a highlighted header, the other days are dimmed, and a red "now" line marks the clock. Events not yet released show time, forecast and previous but **never the Actual** (no look-ahead). Chart markers (dots; dotted lines for high/medium) appear only after release; hover for Actual / Forecast / Previous. Filters: impact, currencies (the `pair` button keeps only the chart pair's two currencies), show/hide upcoming events.
    **CSV format** (tab or comma separated, one event per line, no header needed):
    `M/D/YYYY  H:MM  CUR  H|M|L|N  Title  (2 empty columns)  Actual  Forecast  Previous` e.g. `1/3/2007<TAB>15:00<TAB>USD<TAB>H<TAB>ISM Manufacturing PMI<TAB><TAB><TAB>51.4<TAB>51<TAB>49.5`.
    N = holiday / non-economic. Times are read as **GMT** by default; use *News file clock (h from UTC)* if your file uses another clock. Several files can be loaded (duplicates are skipped). News is stored in IndexedDB, so 100k+ rows are fine and survive a refresh. UTF-8 and UTF-16 ("Unicode text" from Excel) files work. The old `YYYYMMDD,HHMMSS,CUR,IMPACT,TITLE` format still loads.

## Saved automatically (localStorage)
Theme, timezone, data offset, backfill, grid, colours, timeframe, speed, ticker, start time, zoom, indicators, session lines, news, open tab, and drawings. "Reset saved settings" clears the settings (not drawings). CSV data itself is not stored; reload your file after a refresh.

## Time handling
- Everything on the chart (axis, crosshair, clock, start box) uses the **display timezone**.
- Candles of 30 min and above are aligned to the display timezone: in Kampala a 4h candle opens at 00:00, 04:00, 08:00... and a 1d candle at 00:00. Same for the Day/4H/1H high-low lines.
- Changing the timezone keeps the same moment: the start box is converted and the chart is rebuilt.
- **Data time offset** (broker clock vs UTC) now applies instantly (the chart restarts at the Start time); no reload needed.
- Changing **Backfill** or the timeframe rebuilds the history immediately. Backfill counts real candles, so weekends/gaps don't reduce it.

## Big files
Files are streamed in chunks and stored in compact typed arrays (about 20 bytes per row, so a 544 MB CSV needs roughly 200 MB of RAM). Use desktop Chrome/Edge/Firefox. Prices are 32-bit floats (about 7 significant digits).

## Important notes
- Your file has 1-minute bars, so ticks are **synthetic**: each bar becomes 12 ticks (O → low/high → high/low → C). Smallest timeframe is 5s. Raise `TICKS_PER_BAR` (`js/core/config.js`) for finer detail.
- Next step for very large files: keep them in IndexedDB so you don't re-load after refresh. Only `loadFile()` in `js/core/data.js` needs to change.

## Customising (where to edit)
- New indicator: push `{name, draw(A)}` into `Indicators` (`js/chart/indicators.js`).
- New drawing tool: add an entry to `TOOLS` (`js/chart/drawings.js`; give it `draw`, `hit`, and `shiftH:true` if Shift should keep it level).
- Defaults, timezones, colours, themes: `CONFIG` / `THEMES` (`js/core/config.js`). Press "Reset saved settings" afterwards.
- New file: create it under `js/`, then add its `<script>` tag to `index.html` after the files it depends on.


## Trading simulator (`js/trading/`)
A simulated forex account on top of the replay. No real money, no broker. Everything is saved in the browser (balance, positions, orders, history, settings).

* **Quick ticket** (top-left of the chart): `SELL bid | lots | BUY ask`, optional SL / TP in pips. **Trade tab**: account numbers (balance, equity, floating P/L, used / free margin, margin level), **Deposit / Withdraw** (simulated, withdrawal limited to free margin), full order ticket (Market / Limit / Stop, lots, price, SL, TP, margin and risk preview), reset account.
* **On the chart (TradingView style)**: each position shows a label with live P/L, size, `+SL` / `+TP` (adds a line at the default distance) and `✕` (close). **Drag the SL / TP lines** (or their labels) to move them; the label shows the P/L you would get at that price. Pending orders are dashed lines you can drag. **Right-click the chart** for market, limit or stop orders at that price. Closed trades stay on the chart (entry arrow, dashed line, exit dot; hover for details).
* **Bottom dock**: Positions (edit SL / TP by typing), Orders, History (entry / exit price and time, reason sl / tp / manual / stop out, commission, P/L, win rate), Transactions.
* **Order settings tab**: leverage (default 1:100), default spread and per-symbol spread (pips), commission ($ per lot per side, charged on open and close), stop-out level, whether the CSV prices are bid / mid / ask, default +SL / +TP distance, per-symbol contract size and pip size, extra USD rates for cross pairs.
* **Execution model**: BUY opens at ask (= bid + spread) and closes at bid; SELL opens at bid and closes at ask. SL / TP / stops fill at their level, or at the new price if the data jumped (gap of more than 70 s). Buy limit / stop trigger on ask, sell limit / stop on bid. Margin = lots x contract x price / leverage. New orders are rejected without enough free margin; positions are closed worst-first when margin level falls below the stop-out level.
* Pressing **Start** with open trades asks to close them at the last price and cancel pending orders (a new session starts from a different time). Changing timeframe or timezone keeps trades untouched.
* Instrument auto-detection from the ticker name: 6-letter pairs = 100,000 units, pip 0.0001 (0.01 for JPY); XAU = 100 oz; others can be set in Order settings.
