const test = require('node:test');
const assert = require('node:assert');
const E = require('../app/engine.js');

const holes = Object.fromEntries(Object.entries(E.STONES).map(([k, d]) => [k, d + 0.4]));
const opts = (o) => ({ mode: 'both', size: 'SS6', fillSize: 'SS6', gap: 0.5, pattern: 'hex', color: 'a', fillColor: 'b', ...o });

const SHAPES = {
  circle: 'M50 0A50 50 0 1 1 -50 0A50 50 0 1 1 50 0Z',
  square: 'M0 0H60V60H0Z',
  heart: 'M0 30C-50 0 -30 -40 0 -15C30 -40 50 0 0 30Z',
  star: 'M' + Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 19 : 50, a = -Math.PI / 2 + i * Math.PI / 5;
    return `${r * Math.cos(a)} ${r * Math.sin(a)}`;
  }).join('L') + 'Z',
  donut: 'M40 0A40 40 0 1 1 -40 0A40 40 0 1 1 40 0ZM20 0A20 20 0 1 1 -20 0A20 20 0 1 1 20 0Z',
};

function minGap(stones) {
  let m = Infinity;
  for (let i = 0; i < stones.length; i++) for (let j = 0; j < i; j++) {
    const a = stones[i], b = stones[j];
    m = Math.min(m, Math.hypot(a.x - b.x, a.y - b.y) - (holes[a.size] + holes[b.size]) / 2);
  }
  return m;
}

function readDXF(text) {
  const lines = text.trimEnd().split('\r\n');
  assert.equal(lines.length % 2, 0);
  const pairs = [];
  for (let i = 0; i < lines.length; i += 2) pairs.push([+lines[i], lines[i + 1]]);
  const ents = [];
  let sec = '', cur = null;
  pairs.forEach(([c, v], i) => {
    if (c === 0) { cur = null; if (v === 'SECTION') sec = pairs[i + 1][1]; else if (sec === 'ENTITIES' && v !== 'ENDSEC' && v !== 'EOF') ents.push(cur = { type: v }); }
    else if (cur) cur[c] = c === 8 ? v : +v;
  });
  assert.deepEqual(pairs.at(-1), [0, 'EOF']);
  return ents;
}

for (const [name, d] of Object.entries(SHAPES)) {
  for (const mode of ['outline', 'fill', 'both']) for (const size of ['SS6', 'SS16']) for (const pattern of ['hex', 'square']) {
    test(`${name} ${mode} ${size} ${pattern}: gap is never below the setting`, () => {
      const s = E.placeStones(E.parsePath(d), opts({ mode, size, pattern }), holes);
      assert.ok(s.length > 5);
      assert.ok(minGap(s) >= 0.5 - 1e-5, 'gap ' + minGap(s));
      assert.equal(E.findOverlaps(s, holes).size, 0);
    });
  }
}

test('circle outline is on the line and evenly spaced', () => {
  const s = E.placeStones(E.parsePath(SHAPES.circle), opts({ mode: 'outline' }), holes);
  assert.equal(s.length, Math.floor(Math.PI / Math.asin(2.9 / 100)));
  for (const p of s) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 50) < 0.03);
  const gaps = s.map((p, i) => Math.hypot(p.x - s[(i + 1) % s.length].x, p.y - s[(i + 1) % s.length].y));
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.01, `${Math.min(...gaps)}..${Math.max(...gaps)}`);
});

test('square has a stone on each corner and equal spacing', () => {
  const s = E.placeStones(E.parsePath(SHAPES.square), opts({ mode: 'outline' }), holes);
  assert.equal(s.length, 4 * Math.floor(60 / 2.9));
  for (const [x, y] of [[0, 0], [60, 0], [60, 60], [0, 60]]) assert.ok(s.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-6));
});

test('star outline is mirror symmetric and has all ten corners', () => {
  const c = E.parsePath(SHAPES.star), s = E.placeStones(c, opts({ mode: 'outline' }), holes);
  for (const p of s) assert.ok(s.some((q) => Math.hypot(q.x + p.x, q.y - p.y) < 0.02), JSON.stringify(p));
  for (const v of c[0].pts) assert.ok(s.some((q) => Math.hypot(q.x - v.x, q.y - v.y) < 1e-6));
});

test('fill stays out of holes and, alone, never crosses the line', () => {
  const s = E.placeStones(E.parsePath(SHAPES.donut), opts({ mode: 'fill' }), holes);
  for (const p of s) {
    const r = Math.hypot(p.x, p.y);
    assert.ok(r >= 20 + 1.2 - 0.03 && r <= 40 - 1.2 + 0.03, 'r ' + r);
  }
});

test('path parser: relative commands, compact arc flags, sub-paths', () => {
  const c = E.parsePath('m10 10 10 0 0 10zm20 0h5v5h-5z');
  assert.equal(c.length, 2);
  assert.deepEqual(c[1].pts[0], { x: 30, y: 10 });
  const a = E.parsePath('M0 0a5 5 0 0110 0');
  assert.deepEqual(a[0].pts.at(-1), { x: 10, y: 0 });
  assert.ok(Math.abs(E.bounds(a).y0 + 5) < 0.05);
  assert.throws(() => E.parsePath('M0 0 L5'));
});

test('bitmap trace recovers a circle and its hole to sub-pixel accuracy', () => {
  const W = 200, v = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const r = Math.hypot(x - 100, y - 100);
    v[y * W + x] = 255 * Math.max(0, Math.min(1, 80.5 - r)) * Math.max(0, Math.min(1, r - 39.5));
  }
  const c = E.traceBitmap(v, W, W);
  assert.equal(c.length, 2);
  for (const k of c) for (const p of k.pts) {
    const r = Math.hypot(p.x - 100, p.y - 100);
    assert.ok(Math.min(Math.abs(r - 80), Math.abs(r - 40)) < 0.1);
  }
});

test('DXF holds every hole at the right place and size, y up', () => {
  const s = E.placeStones(E.parsePath(SHAPES.heart), opts({ size: 'SS10' }), holes).map((p) => ({ ...p, x: p.x + 100, y: p.y + 100 }));
  const ents = readDXF(E.toDXF(s, holes, { w: 300, h: 200 }, { border: true }));
  const circles = ents.filter((e) => e.type === 'CIRCLE');
  assert.equal(circles.length, s.length);
  assert.equal(ents.filter((e) => e.type === 'LINE').length, 4);
  for (const p of s) {
    assert.ok(circles.some((c) => Math.abs(c[10] - p.x) < 1e-4 && Math.abs(c[20] - (200 - p.y)) < 1e-4 &&
      Math.abs(c[40] * 2 - holes[p.size]) < 1e-4 && c[8] === (p.size + '_' + p.color).toUpperCase()));
  }
});

test('test sheet has five rows of ten growing holes', () => {
  const c = readDXF(E.testSheetDXF('SS6')).filter((e) => e.type === 'CIRCLE');
  assert.equal(c.length, 50);
  assert.deepEqual([...new Set(c.map((e) => (e[40] * 2).toFixed(1)))].sort(), ['2.2', '2.3', '2.4', '2.5', '2.6']);
  const top = c.reduce((a, b) => (b[20] > a[20] ? b : a));
  assert.equal((top[40] * 2).toFixed(1), '2.2');
});

function picture(W, H, f) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set(f(x, y), (y * W + x) * 4);
  return d;
}

test('threshold lands between dark and light', () => {
  const t = E.autoThreshold([...Array(300).fill(30), ...Array(700).fill(220)]);
  assert.ok(t > 31 && t < 220, String(t));
});

test('background removal keeps same-coloured areas inside the subject', () => {
  const rgba = picture(60, 60, (x, y) => {
    const r = Math.hypot(x - 30, y - 30);
    return r < 20 && r > 8 ? [200, 30, 40, 255] : [250, 250, 250, 255];
  });
  const m = E.foreground(rgba, 60, 60, 60);
  assert.equal(m[0], 0);
  assert.equal(m[30 * 60 + 30], 1);
  assert.equal(m[30 * 60 + 15], 1);
  assert.equal(E.foreground(rgba, 60, 60, 0).every((v) => v === 1), true);
});

test('stones take the picture colour at their own place, also when rotated and resized', () => {
  const W = 100, rgba = picture(W, W, (x) => (x < 50 ? [220, 48, 64, 255] : [63, 116, 232, 255]));
  const { colors, data } = E.reduceColors(rgba, new Uint8Array(W * W).fill(1), [['red', [220, 48, 64]], ['blue', [63, 116, 232]], ['gold', [224, 174, 62]]], 4);
  assert.deepEqual([...colors].sort(), ['blue', 'red']);
  const img = { w: W, h: W, ox: 49.5, oy: 49.5, data, colors }, o = { bw: W, bh: W, w: 200, h: 200, rot: 90 };
  // Turned 90 degrees clockwise, the picture's left half is at the top.
  const s = E.colorFromImage([{ x: 0, y: -50, size: 'SS6' }, { x: 0, y: 50, size: 'SS6' }], img, o);
  assert.deepEqual(s.map((p) => p.color), ['red', 'blue']);
});

test('muted blue-grey is not matched to green, and a small accent survives', () => {
  const pal = [['silver', [170, 180, 191]], ['green', [64, 180, 106]], ['teal', [31, 138, 144]], ['navy', [31, 58, 128]], ['sky', [156, 196, 238]], ['red', [220, 48, 64]], ['grey', [107, 115, 125]]];
  const one = (c) => E.reduceColors(picture(4, 4, () => [...c, 255]), new Uint8Array(16).fill(1), pal, 5).colors[0];
  assert.notEqual(one([95, 135, 155]), 'green');
  assert.notEqual(one([60, 90, 120]), 'green');
  const rgba = picture(40, 40, (x, y) => (x < 8 && y < 8 ? [220, 40, 60, 255] : x < 20 ? [170, 180, 190, 255] : [156, 196, 236, 255]));
  assert.ok(E.reduceColors(rgba, new Uint8Array(1600).fill(1), pal, 2).colors.includes('red'));
});

test('overlapping designs: the later one stays whole', () => {
  const a = E.placeStones(E.parsePath(SHAPES.circle), opts({}), holes), b = E.placeStones(E.parsePath('M-30 1H30'), opts({ mode: 'outline' }), holes);
  const all = [...a, ...b], drop = E.dropOverlaps(all, holes, 0.3);
  assert.ok(drop.size > 0 && Math.max(...drop) < a.length);
  assert.equal(E.findOverlaps(all.filter((_, i) => !drop.has(i)), holes).size, 0);
});

test('bend: middle line keeps its length, positive arches up', () => {
  const c = E.bend([{ closed: false, pts: [{ x: 0, y: 5 }, { x: 100, y: 5 }] }, { closed: false, pts: [{ x: 50, y: 0 }, { x: 50, y: 10 }] }], 90);
  const len = c[0].pts.reduce((t, p, i, a) => (i ? t + Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) : 0), 0);
  assert.ok(Math.abs(len - 100) < 0.05, String(len));
  assert.ok(c[0].pts[100].y < c[0].pts[0].y);
});

test('cut lines and zip', () => {
  const sq = [{ closed: true, pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] }];
  assert.deepEqual(E.placeStones(sq, opts({ mode: 'cut' }), holes), []);
  const ents = readDXF(E.toDXF([], holes, { w: 100, h: 50 }, { cuts: sq }));
  assert.deepEqual(ents.map((e) => e.type), ['POLYLINE', 'VERTEX', 'VERTEX', 'VERTEX', 'SEQEND']);
  assert.deepEqual([ents[3][10], ents[3][20]], [10, 40]);
  const z = Buffer.from(E.zip([['a.dxf', '123456789']]));
  assert.equal(z.readUInt32LE(14), 0xCBF43926); // the published CRC-32 check value
  assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
});

test('blur keeps a flat picture flat', () => {
  for (const v of E.blur(new Float32Array(200).fill(100), 20, 10, 2)) assert.ok(Math.abs(v - 100) < 1e-3);
});

test('overlap check flags touching holes only', () => {
  const s = [{ x: 0, y: 0, size: 'SS6' }, { x: 2.3, y: 0, size: 'SS6' }, { x: 20, y: 0, size: 'SS6' }];
  assert.deepEqual([...E.findOverlaps(s, holes)].sort(), [0, 1]);
});
