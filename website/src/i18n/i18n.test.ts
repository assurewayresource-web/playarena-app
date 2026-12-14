// Run: npm test
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

type Dict = { [k: string]: string | Dict };
const dir = new URL('.', import.meta.url).pathname;
const load = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;

function keys(d: Dict, prefix = ''): string[] {
  return Object.entries(d).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : keys(v, `${prefix}${k}.`)));
}

const en = new Set([...keys(load('app.en.json')), ...keys(load('web.en.json'), 'web.')]);

test('English and Tamil have the same keys', () => {
  for (const [a, b] of [
    ['web.en.json', 'web.ta.json'],
    ['app.en.json', 'app.ta.json'],
  ]) {
    const ka = new Set(keys(load(a)));
    const kb = new Set(keys(load(b)));
    assert.deepEqual([...ka].filter((k) => !kb.has(k)), [], `in ${a} but not ${b}`);
    assert.deepEqual([...kb].filter((k) => !ka.has(k)), [], `in ${b} but not ${a}`);
  }
});

test('every literal t("…") key in the code exists', () => {
  const src = join(dir, '..');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f) && !f.endsWith('.test.ts')) files.push(p);
    }
  };
  walk(src);
  const missing: string[] = [];
  for (const f of files) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
      const k = m[1];
      if (!en.has(k) && !en.has(`${k}_other`)) missing.push(`${k} (${f.slice(src.length)})`);
    }
  }
  assert.deepEqual(missing, []);
});
