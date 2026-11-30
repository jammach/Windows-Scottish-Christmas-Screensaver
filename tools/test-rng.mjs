// Checks the uint32-pair RNG / hashF in web/src/1-support.js against a BigInt reference that follows Support.swift literally.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, '..', 'web', 'src', '1-support.js'), 'utf8');

const test = `
const M = (1n << 64n) - 1n;
const big = n => BigInt.asUintN(64, BigInt(n));
function refRNG(seed) {
  let s = (big(seed) * 0x9E3779B97F4A7C15n + 0x1234567n) & M;
  return () => {
    s = (s + 0x9E3779B97F4A7C15n) & M;
    let z = s;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M;
    z ^= z >> 31n;
    return Number(z >> 11n) / 2 ** 53;
  };
}
function refHash2(a, b = 0) {
  let x = (big(a) * 0x9E3779B97F4A7C15n + big(b) * 0xC2B2AE3D27D4EB4Fn) & M;
  x = ((x ^ (x >> 33n)) * 0xff51afd7ed558ccdn) & M;
  x = ((x ^ (x >> 33n)) * 0xc4ceb9fe1a85ec53n) & M;
  x ^= x >> 33n;
  return Number(x >> 11n) / 2 ** 53;
}
let bad = 0, n = 0;
const seeds = [0, 1, 2, 7, 99, 9999, 20261125, 20261125 + 7919, -1, -7, -123456789, 2 ** 40 + 5, -(2 ** 40) - 3, 1e9 | 0];
for (const seed of seeds) {
  const a = new RNG(seed), b = refRNG(seed);
  for (let i = 0; i < 20000; i++) { n++; const x = a.u(), y = b(); if (x !== y) { if (bad++ < 5) console.log('RNG mismatch', seed, i, x, y); } }
}
let k = 12345;
for (let i = 0; i < 200000; i++) {
  k = (k * 1103515245 + 12345) & 0x7fffffff;
  const a = (k % 400001) - 200000, b = ((k >> 3) % 2001) - 1000;
  n++;
  const x = hashF(a, b), y = refHash2(a, b);
  if (x !== y) { if (bad++ < 5) console.log('hashF mismatch', a, b, x, y); }
}
console.log('hashF(1, 2) =', hashF(1, 2), ' RNG(20261125).u() =', new RNG(20261125).u());
console.log(bad === 0 ? 'OK: ' + n + ' values identical to the BigInt reference' : 'FAILED: ' + bad + ' mismatches');
process.exit(bad === 0 ? 0 : 1);
`;
vm.runInThisContext(src + '\n' + test, { filename: '1-support.js' });
