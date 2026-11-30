// Tile baker. In the development page it loads the source files itself; tools/inline.mjs builds a Blob worker
// from the same files for saver.html (the importScripts line is replaced by the bundled source).
'use strict';
/*SRC-IMPORTS*/ importScripts('src/1-support.js', 'src/2-nature.js', 'src/3-buildings.js', 'src/4-santa.js', 'src/5-world.js', 'src/6-engine.js'); /*SRC-IMPORTS-END*/

const _cache = new SceneCache();
onmessage = ev => {
  const m = ev.data;
  const t0 = performance.now();
  try {
    const r = bakeTile(_cache, m.kind, m.index, m.scale);
    r.gen = m.gen; r.ms = performance.now() - t0;
    postMessage(r, [r.bitmap]);
  } catch (e) {
    postMessage({ error: String(e && e.stack || e), kind: m.kind, index: m.index, gen: m.gen });
  }
};
