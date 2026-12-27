import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const SRC = new URL('../src/', import.meta.url);
const files = readdirSync(SRC, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f));

test('server function yang dimuat dengan import() juga diimpor statis di App, agar tidak menjadi berkas terpisah yang hilang setelah deploy', () => {
  const lazy = new Set();
  for (const f of files) {
    for (const m of readFileSync(new URL(f.replaceAll('\\', '/'), SRC), 'utf8').matchAll(/import\(\s*['"][^'"]*\/server\/([\w.]+?\.functions)(?:\.ts)?['"]\s*\)/g)) lazy.add(m[1]);
  }
  assert.ok(lazy.has('preventive.functions'));
  const app = readFileSync(new URL('components/App.tsx', SRC), 'utf8');
  const eager = new Set([...app.matchAll(/^import\s+['"]\.\.\/lib\/server\/([\w.]+?\.functions)['"];?$/gm)].map((m) => m[1]));
  assert.deepEqual([...lazy].filter((x) => !eager.has(x)), []);
});
