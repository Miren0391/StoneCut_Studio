const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(app, f), 'utf8');
const GU = /[\u0A80-\u0AFF]/;
const src = read('i18n.js');
const EN = new Function(src.slice(src.indexOf('const EN'), src.indexOf('let LANG')) + 'return EN;')();

test('every Gujarati text in the scripts has English', () => {
  for (const f of ['app.js', 'photo.js', 'output.js']) {
    const code = read(f).replace(/^\s*\/\/.*$/gm, '');
    for (const [, s] of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (GU.test(s)) assert.ok(s in EN, `${f}: ${s}`);
    assert.doesNotMatch(code.replace(/'(?:[^'\\\n]|\\.)*'/g, ''), GU, f + ': Gujarati outside a plain string cannot be translated');
  }
});

test('every Gujarati text in the page has English', () => {
  const html = read('index.html').replace(/<title>.*<\/title>/, '').replace(/<(\w+)[^>]*data-notr[^>]*>.*?<\/\1>/g, '');
  const found = [...html.matchAll(/>([^<]+)</g), ...html.matchAll(/(?:placeholder|title|aria-label)="([^"]*)"/g)].map((m) => m[1].trim()).filter((s) => GU.test(s));
  assert.ok(found.length > 50);
  for (const s of found) assert.ok(s in EN, s);
});

test('English has no Gujarati left and keeps the same blanks', () => {
  const blanks = (s) => (s.match(/\{\d\}/g) || []).sort().join();
  for (const [gu, en] of Object.entries(EN)) {
    assert.doesNotMatch(en, GU, gu);
    assert.equal(blanks(en), blanks(gu), gu);
  }
});
