// Builds web/dist/saver.html: ONE self-contained file (all scripts inline; the tile-baking worker is made from a Blob).
// It bundles exactly the files listed in web/index.html between SRC-BEGIN and SRC-END.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'web');
const index = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const m = index.match(/<!--SRC-BEGIN-->([\s\S]*?)<!--SRC-END-->/);
if (!m) throw new Error('SRC-BEGIN / SRC-END markers not found in index.html');
const files = [...m[1].matchAll(/<script src="([^"]+)"/g)].map(x => x[1]);
const read = f => fs.readFileSync(path.join(web, f), 'utf8');
const strip = s => s.replace(/<\/script/gi, '<\\/script');

// the worker needs the scene and engine files (not main.js or the audio)
const engineFiles = files.filter(f => /^src\/[1-6]-/.test(f));
const workerBody = read('worker.js').replace(/\/\*SRC-IMPORTS\*\/[\s\S]*?\/\*SRC-IMPORTS-END\*\//, '');
const workerSrc = engineFiles.map(read).join('\n;\n') + '\n;\n' + workerBody;
const mainSrc = files.map(read).join('\n;\n');

let html = index.replace(/<!--SRC-BEGIN-->[\s\S]*?<!--SRC-END-->/,
  '<script type="text/plain" id="worker-src">' + strip(workerSrc) + '</script>\n' +
  '<script>window.__WORKER_SRC = document.getElementById("worker-src").textContent;</script>\n' +
  '<script>' + strip(mainSrc) + '</script>');
fs.mkdirSync(path.join(web, 'dist'), { recursive: true });
const out = path.join(web, 'dist', 'saver.html');
fs.writeFileSync(out, html);
console.log('wrote ' + path.relative(root, out) + ' (' + Math.round(html.length / 1024) + ' KB, ' + files.length + ' scripts)');
