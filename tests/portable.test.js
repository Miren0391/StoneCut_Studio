// The same app/ folder must run three ways: opened as a file by the .bat, on localhost, and on Vercel.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..'), app = path.join(root, 'app');
const read = (f) => fs.readFileSync(path.join(app, f), 'utf8');
const html = read('index.html');

test('page loads only its own files, by relative path and exact name', () => {
  const files = fs.readdirSync(app); // exact case matters: Vercel runs on Linux
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4);
  for (const r of refs) assert.ok(files.includes(r), r + ' is not a file in app/');
});

test('nothing that file:// or the security policy would block', () => {
  assert.doesNotMatch(html, /type="module"/, 'modules do not load from file://');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/, 'inline scripts are blocked on the site');
  assert.doesNotMatch(html, /<style|\sstyle=|\son\w+=/, 'inline styles and handlers are blocked on the site');
  for (const f of fs.readdirSync(app).filter((n) => n.endsWith('.js'))) {
    assert.doesNotMatch(read(f), /\bfetch\(|XMLHttpRequest|\bimport\(|\beval\(/, f);
  }
  assert.doesNotMatch(read('style.css'), /@import|url\(/);
});

test('Vercel publishes app/, and the .bat opens it', () => {
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).outputDirectory, 'app');
  assert.match(fs.readFileSync(path.join(root, 'Stone Designer.bat'), 'utf8'), /app\/index\.html/);
});

test('scripts parse in old browsers (2018 language level; compat.js in any)', () => {
  const check = `const { parse } = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs');
    for (const f of JSON.parse(process.argv[1])) try { parse(fs.readFileSync(f[0], 'utf8'), { ecmaVersion: f[1] }); } catch (e) { console.log(f[0] + ': ' + e.message); }`;
  const list = fs.readdirSync(app).filter((f) => f.endsWith('.js')).map((f) => [path.join(app, f), f === 'compat.js' ? 5 : 2018]);
  const out = require('node:child_process').execFileSync(process.execPath, ['--expose-internals', '-e', check, JSON.stringify(list)], { encoding: 'utf8' });
  assert.equal(out, '');
});
