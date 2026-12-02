/* js/main.js - Replay Chart, start-up. Loaded after js/ui/pointer.js and before js/trading/*. */
'use strict';
new ResizeObserver(resize).observe($('cv')); resize(); requestAnimationFrame(frame);

