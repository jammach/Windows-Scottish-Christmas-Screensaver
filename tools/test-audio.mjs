// Unit checks for the sound code: every bar of Silent Night adds up to 6 quaver, the verse is 28.8 s, notes are in tune.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'src');
const src = ['1-support', '2-nature', '3-buildings', '4-santa', '5-world', '6-engine', '7-audio'].map(f => readFileSync(path.join(web, f + '.js'), 'utf8')).join('\n;\n');
const test = `
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL: ' + msg); } };
SILENT_NIGHT.bars.forEach((b, i) => {
  const sum = b.notes.reduce((s, n) => s + n[1], 0);
  check(sum === 6, 'bar ' + (i + 1) + ' adds up to ' + sum + ' quavers, not 6');
});
check(SILENT_NIGHT.bars.length === 12, '12 bars');
const ev = silentNightEvents();
check(Math.abs(ev.total - 28.8) < 1e-9, 'verse is ' + ev.total + ' s, expected 28.8');
check(Math.abs(noteFreq('A4') - 440) < 1e-9, 'A4 = 440 Hz');
check(Math.abs(noteFreq('C4') - 261.6256) < 1e-3, 'C4 = 261.63 Hz');
const first = ev.filter(e => !e.bass)[0];
check(Math.abs(first.f - noteFreq('G4') * 2) < 1e-9, 'first melody note is G, an octave above written');
check(SN_START + ev.total < JOURNEY_SECONDS, 'the verse fits inside one journey');
console.log('verse ' + ev.total.toFixed(1) + ' s, starts ' + SN_START + ' s into a ' + JOURNEY_SECONDS + ' s journey, ends at ' + (SN_START + ev.total).toFixed(1) + ' s');
console.log(bad === 0 ? 'OK: sound tables are consistent' : 'FAILED');
process.exit(bad ? 1 : 0);
`;
vm.runInThisContext(src + '\n' + test, { filename: 'audio-test' });
