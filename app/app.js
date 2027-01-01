'use strict';
const E = window.Engine;
const $ = (id) => document.getElementById(id);

const COLORS = [
  ['crystal', 'ક્રિસ્ટલ', '#e6f1f7'], ['pearl', 'મોતી', '#f4ecd8'], ['silver', 'સિલ્વર', '#aab4bf'], ['grey', 'ગ્રે', '#707985'],
  ['black', 'કાળો', '#4c515b'], ['champagne', 'શેમ્પેન', '#d8c39a'], ['gold', 'ગોલ્ડ', '#e0ae3e'], ['yellow', 'પીળો', '#f6dd3d'],
  ['orange', 'નારંગી', '#f08a33'], ['peach', 'પીચ', '#f6c6a8'], ['rosegold', 'રોઝ ગોલ્ડ', '#dc9c86'], ['brown', 'બ્રાઉન', '#80512f'],
  ['red', 'લાલ', '#dc3040'], ['maroon', 'મરૂન', '#82203a'], ['magenta', 'રાણી', '#d0207e'], ['pink', 'ગુલાબી', '#ef71ad'],
  ['lightpink', 'આછો ગુલાબી', '#f7bcd2'], ['lavender', 'લવન્ડર', '#c3aee8'], ['purple', 'જાંબલી', '#9660d6'], ['navy', 'નેવી બ્લુ', '#2c4a96'],
  ['blue', 'વાદળી', '#3f74e8'], ['sky', 'આકાશી', '#9cc4ee'], ['aqua', 'આછો વાદળી', '#5ecbe6'], ['teal', 'મોરપીંછ', '#1f8a90'],
  ['mint', 'મિન્ટ', '#a6dcc8'], ['green', 'લીલો', '#40b46a'], ['emerald', 'ઘેરો લીલો', '#12734c'], ['olive', 'મહેંદી', '#7d863c'],
];
const COLOR = Object.fromEntries(COLORS.map(([id, name, hex]) => [id, { name, hex }]));

const SHAPES = {
  'ગોળ': 'M50 0A50 50 0 1 1 -50 0A50 50 0 1 1 50 0Z',
  'ચોરસ': 'M0 0H80V80H0Z',
  'લંબચોરસ': 'M0 0H110V70H0Z',
  'ત્રિકોણ': 'M50 0L100 86.6H0Z',
  'હાર્ટ': 'M50 90C-25 40 5 -5 30 0C42 1 48 10 50 20C52 10 58 1 70 0C95 -5 125 40 50 90Z',
  'તારો': 'M' + Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 22 : 50, a = -Math.PI / 2 + i * Math.PI / 5;
    return `${r * Math.cos(a)} ${r * Math.sin(a)}`;
  }).join('L') + 'Z',
  'ડાયમંડ': 'M40 0L80 50L40 100L0 50Z',
  'ફૂલ': 'M' + Array.from({ length: 361 }, (_, i) => {
    const a = i * Math.PI / 180, r = 36 + 14 * Math.cos(6 * a);
    return `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
  }).join('L') + 'Z',
  'કેરી': 'M74 8C48 -8 8 12 6 58C4 98 34 114 60 106C90 96 94 60 72 45C56 34 46 30 53 19C58 11 66 9 74 8Z',
  'તાજ': 'M0 80L-6 18L24 46L50 0L76 46L106 18L100 80Z',
  'ચંદ્ર': 'M62 4A50 50 0 1 0 62 96A40 40 0 1 1 62 4Z',
  'પંજો': 'M50 52C66 52 86 76 82 90C78 102 62 94 50 94C38 94 22 102 18 90C14 76 34 52 50 52Z' +
    [[14, 48, 9, 13], [36, 24, 10, 15], [64, 24, 10, 15], [86, 48, 9, 13]].map(([x, y, a, b]) => `M${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}Z`).join(''),
  'પાન': 'M50 0C90 30 90 75 50 110C10 75 10 30 50 0Z',
  'ષટ્કોણ': 'M25 0H75L100 43.3L75 86.6H25L0 43.3Z',
  'લીટી': 'M0 0H100',
};

// ---------- Waiting ----------

// Runs slow work behind a moving "please wait" card. Until it is done every click and key is swallowed,
// and asking again for anything is ignored, so impatient clicking cannot start the same job twice.
let busyNow = null;
function busy(text, work) {
  if (busyNow) return busyNow;
  const box = $('busy');
  $('busyText').textContent = T(text);
  (document.querySelector('dialog[open]') || document.body).appendChild(box); // an open window covers the page, so go inside it
  box.hidden = false;
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  busyNow = (async () => {
    try {
      await pause(40); // let the card be drawn before the work holds up the page
      return await work();
    } finally {
      await pause(40); // clicks made meanwhile arrive now and must still hit the cover
      document.body.appendChild(box);
      box.hidden = true;
      busyNow = null;
    }
  })();
  return busyNow;
}
addEventListener('keydown', (e) => { if (busyNow) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

// ---------- State ----------
// Objects and their stone arrays are replaced, never mutated, so an undo step is a shallow copy.

const defaultHoles = () => Object.fromEntries(Object.entries(E.STONES).map(([k, d]) => [k, +(d + 0.4).toFixed(2)]));
const freshDoc = () => ({
  sheet: { w: 300, h: 300 },
  holes: defaultHoles(),
  objects: [],
});
let doc = freshDoc();
let undoStack = [], redoStack = [];
let welcomeClosed = false; // the start card stays away once closed, until New or the next visit
let mateId = null; // second design for joining and cutting
let selId = null, picked = new Set(), tool = 'select', nextId = 1;
let view = { s: 2, x: 20, y: 20 }, drag = null, bad = new Set();
let sparkle = true; // gem look on screen only
try { sparkle = localStorage.getItem('stone-sparkle') !== 'off'; } catch (e) { /* keep it on */ }
const afterRefresh = []; // extra screen parts that follow the selection, see ui.js
let dirty = false, autoFit = true; // keep the whole sheet in view until the user zooms or pans

const selected = () => doc.objects.find((o) => o.id === selId);
const shown = () => doc.objects.filter((o) => !o.hidden);
const allStones = () => shown().flatMap((o) => o.stones.map((s) => ({ ...s, x: s.x + o.x, y: s.y + o.y })));

function commit(next) {
  undoStack.push(doc);
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
  doc = next;
  changed();
}
function changed() {
  dirty = true;
  if (!selected()) { selId = null; picked.clear(); }
  try { localStorage.setItem('stone-doc', JSON.stringify(doc)); } catch (e) { /* autosave is best effort */ }
  refresh();
}
function step(from, to) {
  if (!from.length) return;
  to.push(doc); doc = from.pop(); picked.clear(); changed();
}
const replaceObj = (o) => ({ ...doc, objects: doc.objects.map((p) => (p.id === o.id ? o : p)) });

// Contours placed at the object's size and angle, relative to its centre.
function shaped(o) {
  const a = (o.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const kx = o.bw ? o.w / o.bw : 1, ky = o.bh ? o.h / o.bh : 1;
  return o.contours.map((k) => ({
    closed: k.closed,
    pts: k.pts.map((p) => ({ x: p.x * kx * c - p.y * ky * s, y: p.x * kx * s + p.y * ky * c })),
  }));
}
function regenerate(o, holes = doc.holes) {
  if (o.baked) return o;
  const stones = E.placeStones(shaped(o), o, holes);
  return { ...o, stones: o.image ? E.colorFromImage(stones, o.image, o) : stones };
}

const cutLines = () => shown().filter((o) => o.mode === 'cut').flatMap((o) => shaped(o).map((c) => ({ closed: c.closed, pts: c.pts.map((p) => ({ x: p.x + o.x, y: p.y + o.y })) })));

function makeObject(name, contours, size, extra = {}) {
  const b = E.bounds(contours);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const last = selected() || {};
  return regenerate({
    id: nextId++, name, bw: b.w, bh: b.h, w: b.w * size, h: b.h * size, rot: 0,
    x: doc.sheet.w / 2, y: doc.sheet.h / 2,
    contours: contours.map((c) => ({ closed: c.closed, pts: c.pts.map((p) => ({ x: p.x - cx, y: p.y - cy })) })),
    mode: last.mode || 'outline', size: last.size || 'SS6', fillSize: last.fillSize || 'SS6',
    gap: last.gap || 0.5, pattern: last.pattern || 'hex',
    color: last.color || 'crystal', fillColor: last.fillColor || 'aqua', baked: false, stones: [],
    ...extra, ...(extra.image && { image: { ...extra.image, ox: cx, oy: cy } }),
  });
}
function addObjects(list) {
  selId = list.at(-1).id; picked.clear();
  commit({ ...doc, objects: [...doc.objects, ...list] });
  if (document.body.classList.contains('show-left')) showSheet('right'); // on phones, go on to its settings
}
function addObject(name, contours, size, extra) {
  const b = E.bounds(contours);
  if (!(b.w > 0 || b.h > 0)) return toast('આ ડિઝાઇનમાં કોઈ લીટી મળી નહીં.');
  addObjects([makeObject(name, contours, size, extra)]);
  setTool('select');
}

function setProp(patch) {
  const o = selected();
  if (o) commit(replaceObj(regenerate({ ...o, ...patch })));
}

// Arches the design. The straight outline is kept so that the bend can be changed or undone later.
function bent(o, arc) {
  const flat = o.flat || o.contours, c = arc ? E.bend(flat, arc) : flat, b = E.bounds(c);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  return {
    ...o, arc, flat: arc ? flat : undefined,
    contours: c.map((k) => ({ closed: k.closed, pts: k.pts.map((p) => ({ x: p.x - cx, y: p.y - cy })) })),
    bw: b.w, bh: b.h, w: b.w * (o.bw ? o.w / o.bw : 1), h: b.h * (o.bh ? o.h / o.bh : 1),
  };
}

function mirror(o, ax) {
  const f = (p) => ({ ...p, [ax]: -p[ax] }), g = (cs) => cs && cs.map((c) => ({ closed: c.closed, pts: c.pts.map(f) }));
  let image = o.image;
  if (image) {
    const { w, h, data } = image, rows = Array.from({ length: h }, (_, y) => data.slice(y * w, y * w + w));
    image = ax === 'x' ? { ...image, ox: w - 1 - image.ox, data: rows.map((r) => [...r].reverse().join('')).join('') }
      : { ...image, oy: h - 1 - image.oy, data: rows.reverse().join('') };
  }
  // An upside-down arch is an arch the other way; mirroring left to right leaves the arch alone.
  return { ...o, contours: g(o.contours), flat: g(o.flat), arc: ax === 'y' && o.arc ? -o.arc : o.arc, rot: -(o.rot || 0), stones: o.stones.map(f), ...(image && { image }) };
}

// ---------- Joining and cutting shapes ----------

const canCombine = (o) => o && !o.hidden && !o.locked && !o.free && o.contours.length > 0 && o.contours.every((c) => c.closed);
const matesOf = (o) => (canCombine(o) ? doc.objects.filter((k) => k !== o && canCombine(k)) : []);
function currentMate(o) {
  const list = matesOf(o);
  return list.find((k) => k.id === mateId) || list.find((k) => {
    const a = objBounds(o), b = objBounds(k);
    return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  }) || list.at(-1);
}

/**
 * Combines the areas of two designs. Done on a fine bitmap and traced back with sub-pixel accuracy,
 * which stays reliable where exact polygon clipping breaks down (shared edges, self-crossing outlines).
 * op is a canvas compositing mode: source-over = join, destination-out = a minus b,
 * destination-in = common part, xor = all but the common part. Returns contours in sheet mm.
 */
function combineAreas(a, b, op) {
  const A = objBounds(a), B = objBounds(b), pad = 1;
  const x0 = Math.min(A.x0, B.x0) - pad, y0 = Math.min(A.y0, B.y0) - pad;
  const w = Math.max(A.x1, B.x1) + pad - x0, h = Math.max(A.y1, B.y1) + pad - y0, k = Math.min(12, 3000 / Math.max(w, h));
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const paint = (o) => {
    const path = new Path2D();
    for (const c of shaped(o)) { c.pts.forEach((p, i) => path[i ? 'lineTo' : 'moveTo']((p.x + o.x - x0) * k, (p.y + o.y - y0) * k)); path.closePath(); }
    g.fill(path, 'evenodd');
  };
  paint(a); g.globalCompositeOperation = op; paint(b);
  const rgba = g.getImageData(0, 0, cv.width, cv.height).data, val = new Uint8Array(cv.width * cv.height);
  for (let i = 0; i < val.length; i++) val[i] = rgba[i * 4 + 3];
  // Where edges coincide, xor leaves exactly half coverage; a higher level keeps that from becoming a sliver.
  return E.traceBitmap(val, cv.width, cv.height, op === 'xor' ? 150 : 127.5)
    .map((c) => E.simplify(c, 0.15))
    .map((c) => ({ closed: true, pts: c.pts.map((p) => ({ x: (p.x + 0.5) / k + x0, y: (p.y + 0.5) / k + y0 })) }))
    .filter((c) => c.pts.length > 2 && E.area(c) > 0.5);
}

function combine(op) {
  const o = selected(), m = currentMate(o);
  if (!m) return;
  const world = combineAreas(o, m, op);
  if (!world.length) return toast('કંઈ બચતું નથી. બંને આકાર એકબીજા પર મૂકીને ફરી કરો.');
  // Back into the first design's own frame, so its angle, size and photo colours carry on working.
  const r = -(o.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), kx = o.w / o.bw, ky = o.h / o.bh;
  const local = world.map((k) => ({ closed: true, pts: k.pts.map((p) => {
    const x = p.x - o.x, y = p.y - o.y;
    return { x: (x * c - y * s) / kx, y: (x * s + y * c) / ky };
  }) }));
  const b = E.bounds(local), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const n = regenerate({
    ...o, baked: false, text: undefined, arc: undefined, flat: undefined, bw: b.w, bh: b.h, w: b.w * kx, h: b.h * ky,
    x: o.x + cx * kx * c + cy * ky * s, y: o.y - cx * kx * s + cy * ky * c,
    contours: local.map((k) => ({ closed: true, pts: k.pts.map((p) => ({ x: p.x - cx, y: p.y - cy })) })),
    ...(o.image && { image: { ...o.image, ox: o.image.ox + cx, oy: o.image.oy + cy } }),
  });
  mateId = null; picked.clear();
  commit({ ...doc, objects: doc.objects.filter((k) => k !== m).map((k) => (k === o ? n : k)) });
  toast(o.baked || m.baked ? 'થઈ ગયું. સ્ટોન ફરી ગોઠવાયા છે, એટલે હાથથી કરેલા સુધારા ગયા. પાછું લેવા Ctrl+Z.' : 'થઈ ગયું. પાછું લેવા Ctrl+Z.');
}

function removeOverlaps() {
  const list = shown().flatMap((o) => o.stones.map((s, i) => ({ x: s.x + o.x, y: s.y + o.y, size: s.size, id: o.id, i })));
  const gap = Math.min(0.3, ...shown().map((o) => o.gap));
  const gone = new Map();
  for (const k of E.dropOverlaps(list, doc.holes, gap)) {
    const { id, i } = list[k];
    if (!gone.has(id)) gone.set(id, new Set());
    gone.get(id).add(i);
  }
  const n = [...gone.values()].reduce((t, g) => t + g.size, 0);
  if (!n) return toast('કોઈ સ્ટોન અડતા નથી.');
  picked.clear();
  commit({ ...doc, objects: doc.objects.map((o) => (gone.has(o.id) ? { ...o, baked: true, stones: o.stones.filter((_, i) => !gone.get(o.id).has(i)) } : o)) });
  toast(T('{0} અડતા સ્ટોન કાઢ્યા. ઉપરની ડિઝાઇન આખી રાખી છે.', n));
}

// ---------- Import ----------

function importSVG(text, name) {
  const svgDoc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const src = svgDoc.documentElement;
  if (svgDoc.querySelector('parsererror') || src.localName !== 'svg') return toast('આ SVG ફાઇલ વાંચી શકાઈ નહીં.');
  // The file is untrusted: rebuild it from plain geometry and transforms only.
  const NS = 'http://www.w3.org/2000/svg';
  const GEO = { path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], polyline: ['points'], polygon: ['points'] };
  const shapes = [];
  let skipped = 0;
  const copy = (el, parent) => {
    const hidden = el.getAttribute('display') === 'none' || /display\s*:\s*none/.test(el.getAttribute('style') || '');
    if (hidden) return;
    const tag = el.localName;
    if (['text', 'use', 'image'].includes(tag)) { skipped++; return; }
    if (!['svg', 'g', 'a', 'switch'].includes(tag) && !GEO[tag]) return;
    const n = document.createElementNS(NS, tag === 'svg' ? 'svg' : GEO[tag] ? tag : 'g');
    const attrs = tag === 'svg' ? ['viewBox', 'width', 'height', 'x', 'y', 'preserveAspectRatio'] : ['transform', ...(GEO[tag] || [])];
    for (const a of attrs) if (el.hasAttribute(a)) n.setAttribute(a, el.getAttribute(a));
    parent.appendChild(n);
    if (GEO[tag]) shapes.push(n);
    else for (const c of el.children) copy(c, n);
  };
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none';
  document.body.appendChild(host);
  const contours = [];
  try {
    copy(src, host);
    const svg = host.firstChild, vb = svg.viewBox.baseVal;
    for (const [a, v] of [['width', vb && vb.width], ['height', vb && vb.height]]) {
      if (v && (!svg.hasAttribute(a) || svg.getAttribute(a).includes('%'))) svg.setAttribute(a, v);
    }
    const mm = 25.4 / 96;
    for (const el of shapes) {
      const m = el.getScreenCTM();
      if (!m) continue;
      try {
        const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * mm || 1;
        for (const c of E.parsePath(toPathData(el), 0.02 / scale)) {
          contours.push(E.simplify({
            closed: c.closed || Math.hypot(c.pts[0].x - c.pts.at(-1).x, c.pts[0].y - c.pts.at(-1).y) * scale < 0.01,
            pts: c.pts.map((p) => ({ x: (m.a * p.x + m.c * p.y + m.e) * mm, y: (m.b * p.x + m.d * p.y + m.f) * mm })),
          }, 0.01));
        }
      } catch (e) { skipped++; }
    }
  } finally { host.remove(); }
  if (!contours.length) return toast('SVG માં કોઈ આકાર મળ્યો નહીં. લખાણને પહેલાં path / curves માં ફેરવો.');
  const b = E.bounds(contours), max = Math.max(b.w, b.h);
  const tooBig = b.w > doc.sheet.w || b.h > doc.sheet.h;
  addObject(name, contours, tooBig ? 0.9 * Math.min(doc.sheet.w, doc.sheet.h) / max : 1);
  if (tooBig) toast('ડિઝાઇન શીટથી મોટી હતી એટલે નાની કરી છે. જમણે સાચું માપ લખો.');
  else if (skipped) toast(T('{0} ભાગ આવ્યા નથી (લખાણ, ફોટો અથવા લિંક). એને path માં ફેરવીને ફરી લાવો.', skipped));
}

function toPathData(el) {
  const v = (a) => el[a].baseVal.value;
  switch (el.localName) {
    case 'path': return el.getAttribute('d') || '';
    case 'line': return `M${v('x1')} ${v('y1')}L${v('x2')} ${v('y2')}`;
    case 'polyline': case 'polygon': {
      const p = [...el.points].map((q) => `${q.x} ${q.y}`).join('L');
      return p ? 'M' + p + (el.localName === 'polygon' ? 'Z' : '') : '';
    }
    case 'circle': case 'ellipse': {
      const x = v('cx'), y = v('cy'), rx = el.localName === 'circle' ? v('r') : v('rx'), ry = el.localName === 'circle' ? rx : v('ry');
      return `M${x + rx} ${y}A${rx} ${ry} 0 1 1 ${x - rx} ${y}A${rx} ${ry} 0 1 1 ${x + rx} ${y}Z`;
    }
    case 'rect': {
      const x = v('x'), y = v('y'), w = v('width'), h = v('height');
      let rx = el.hasAttribute('rx') ? v('rx') : v('ry'), ry = el.hasAttribute('ry') ? v('ry') : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      const a = (dx, dy) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`;
      return `M${x + rx} ${y}H${x + w - rx}${a(rx, ry)}V${y + h - ry}${a(-rx, ry)}H${x + rx}${a(-rx, -ry)}V${y + ry}${a(rx, -ry)}Z`;
    }
  }
}

// Letters with the signs that belong to them, so that spacing never tears a Gujarati or Hindi syllable apart.
function syllables(text) {
  const out = [];
  for (const ch of text) {
    const c = ch.codePointAt(0), last = out[out.length - 1];
    const sign = (c >= 0x300 && c <= 0x36F) || c === 0x200C || c === 0x200D || (c >= 0xA81 && c <= 0xA83) || c === 0xABC || (c >= 0xABE && c <= 0xACD) ||
      (c >= 0x900 && c <= 0x903) || c === 0x93C || (c >= 0x93E && c <= 0x94F) || (c >= 0x951 && c <= 0x957);
    if (last && (sign || /[\u0ACD\u094D][\u200C\u200D]?$/.test(last))) out[out.length - 1] += ch; else out.push(ch);
  }
  return out;
}

// Outline of one line of text, in units of the font size, traced from the screen's own rendering.
function traceText(text) {
  const em = (+$('spacing').value || 0) / 100;
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  const native = 'letterSpacing' in g, parts = em && !native ? syllables(text) : [text];
  const setFont = (px) => {
    g.font = `${$('bold').checked ? 'bold ' : ''}${px}px ${$('font').value ? `"${$('font').value}", ` : ''}"Nirmala UI", sans-serif`;
    if (native) g.letterSpacing = em * px + 'px';
  };
  setFont(100);
  const px = Math.max(20, Math.min(400, 100 * 6000 / (g.measureText(text).width + em * 100 * parts.length)));
  setFont(px);
  const m = g.measureText(text), pad = Math.ceil(px * 0.3), known = m.actualBoundingBoxAscent !== undefined;
  const left = known ? m.actualBoundingBoxLeft : 0, right = known ? m.actualBoundingBoxRight : m.width;
  const up = known ? m.actualBoundingBoxAscent : px * 1.1, down = known ? m.actualBoundingBoxDescent : px * 0.5;
  cv.width = Math.ceil(left + right + Math.max(0, em * px * (parts.length - 1))) + 2 * pad;
  cv.height = Math.ceil(up + down) + 2 * pad;
  setFont(px);
  let x = pad + left;
  for (const p of parts) { g.fillText(p, x, pad + up); x += g.measureText(p).width + em * px; }
  const rgba = g.getImageData(0, 0, cv.width, cv.height).data;
  const val = new Uint8Array(cv.width * cv.height);
  for (let i = 0; i < val.length; i++) val[i] = rgba[i * 4 + 3];
  return E.traceBitmap(val, cv.width, cv.height).map((c) => {
    const k = E.simplify(c, 0.35);
    return { closed: true, pts: k.pts.map((p) => ({ x: p.x / px, y: p.y / px })) };
  });
}

// Every line becomes its own design at one common letter size, e.g. a list of team names.
function addText() {
  const lines = $('text').value.split('\n').map((t) => t.trim()).filter(Boolean);
  if (!lines.length) { $('text').focus(); return toast('પહેલાં લખાણ લખો.'); }
  const made = lines.map((t) => ({ t, c: traceText(t) })).filter((l) => l.c.length);
  if (!made.length) return toast('આ લખાણ બની શક્યું નહીં. બીજો ફોન્ટ પસંદ કરો.');
  const boxes = made.map((l) => E.bounds(l.c)), want = Math.min(1000, Math.max(5, parseFloat($('textH').value) || 50));
  const k = Math.min(want / Math.max(...boxes.map((b) => b.h)), 0.95 * doc.sheet.w / Math.max(...boxes.map((b) => b.w)));
  const gap = 8, total = boxes.reduce((t, b) => t + b.h * k + gap, -gap);
  let y = Math.max(gap, (doc.sheet.h - total) / 2);
  addObjects(made.map((l, i) => {
    const h = boxes[i].h * k, o = makeObject(l.t, l.c, k, { text: true, y: y + h / 2 });
    y += h + gap;
    return o;
  }));
  setTool('select');
  if (total > doc.sheet.h) toast('બધી લાઇન શીટમાં સમાતી નથી. અક્ષરની ઊંચાઈ ઘટાડો અથવા શીટ મોટી કરો.');
}

// ---------- Files ----------

function download(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); // older Firefox ignores clicks on links outside the page
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const stamp = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

const outside = (stones) => stones.filter((s) => {
  const r = doc.holes[s.size] / 2;
  return s.x < r || s.y < r || s.x > doc.sheet.w - r || s.y > doc.sheet.h - r;
});

function loadDoc(d) {
  const num = (...v) => v.every(Number.isFinite);
  const okPts = (a) => Array.isArray(a) && a.every((p) => num(p.x, p.y));
  const okImage = (m) => m === undefined || (m && num(m.w, m.h, m.ox, m.oy) && typeof m.data === 'string' && m.data.length === m.w * m.h &&
    Array.isArray(m.colors) && m.colors.every((c) => COLOR[c]));
  const okLines = (a) => Array.isArray(a) && a.every((c) => okPts(c.pts));
  const okRef = (r) => r === undefined || (r && typeof r.src === 'string' && r.src.startsWith('data:image/') && num(r.w, r.h, r.k, r.opacity));
  // Files from older versions do not know the newer stone sizes.
  const holes = defaultHoles();
  for (const k in holes) if (d && d.holes && d.holes[k] > 0) holes[k] = d.holes[k];
  const ok = d && d.sheet && num(d.sheet.w, d.sheet.h) && okRef(d.ref) &&
    Array.isArray(d.objects) && d.objects.every((o) => okImage(o.image) && num(o.id, o.x, o.y, o.w, o.h, o.bw, o.bh, o.gap) &&
      E.STONES[o.size] && E.STONES[o.fillSize] && COLOR[o.color] && COLOR[o.fillColor] &&
      okLines(o.contours) && (o.flat === undefined || okLines(o.flat)) &&
      okPts(o.stones) && o.stones.every((s) => E.STONES[s.size] && COLOR[s.color]));
  if (!ok) throw new Error('invalid project');
  nextId = Math.max(0, ...d.objects.map((o) => o.id)) + 1;
  return { ...d, holes };
}

// Blob.text() is missing before Chrome 76 and Safari 14.
const readText = (file) => new Promise((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(r.result); r.onerror = () => fail(r.error);
  r.readAsText(file);
});

function pickFile(accept, done, asFile = false) {
  const f = $('file');
  f.accept = accept; f.value = '';
  f.onchange = () => { const x = f.files[0]; if (x) busy('ફાઇલ ખૂલે છે…', async () => done(asFile ? x : await readText(x), x.name.replace(/\.[^.]+$/, ''))); };
  f.click();
}

// ---------- Drawing ----------

// A cut-glass look, drawn once per colour and rotation and then stamped.
const gems = new Map();
function gem(color, variant = 0) {
  const key = color + variant;
  if (gems.has(key)) return gems.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = 32;
  c.width = c.height = 2 * R;
  g.translate(R, R);
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip();
  g.fillStyle = COLOR[color].hex; g.fillRect(-R, -R, 2 * R, 2 * R);
  g.rotate(variant * 0.35);
  const at = (a, r) => [r * Math.cos(a), r * Math.sin(a)], q = Math.PI / 4;
  for (let i = 0; i < 8; i++) {
    const light = Math.cos(i * q + variant * 0.35 + 2.3); // brightest towards the upper left
    for (const [pts, v] of [[[at(i * q, R * 1.1), at((i + 1) * q, R * 1.1), at((i + 0.5) * q, R * 0.5)], light * 0.5 + (i % 2 ? 0.12 : -0.12)],
      [[at((i - 0.5) * q, R * 0.5), at((i + 0.5) * q, R * 0.5), at(i * q, R * 1.1)], light * 0.3 + (i % 2 ? -0.1 : 0.16)]]) {
      g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fill();
    }
  }
  g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(...at((i + 0.5) * q, R * 0.5)); g.closePath();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fill();
  g.rotate(-variant * 0.35);
  g.beginPath(); g.arc(-R * 0.3, -R * 0.35, R * 0.14, 0, 7); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill();
  gems.set(key, c);
  return c;
}
/** Draws stones as gems on any canvas whose unit is mm; a few get a star glint. */
function drawGems(g, stones) {
  stones.forEach((s, i) => { const r = E.STONES[s.size] / 2; g.drawImage(gem(s.color, i % 3), s.x - r, s.y - r, 2 * r, 2 * r); });
  g.fillStyle = 'rgba(255,255,255,.9)';
  stones.forEach((s, i) => {
    if ((i * 7919) % 23) return;
    const r = E.STONES[s.size] * 0.75, t = r * 0.1, x = s.x - r * 0.2, y = s.y - r * 0.2;
    g.beginPath();
    for (let k = 0; k < 8; k++) { const d = k % 2 ? t : r, a = k * Math.PI / 4; g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)); }
    g.fill();
  });
}

const gemURLs = {};
const gemURL = (color) => gemURLs[color] || (gemURLs[color] = gem(color).toDataURL());

// All stones of one colour go into a single path: several times faster than drawing them one by one.
function drawFlat(g, dots) {
  const byColor = new Map();
  for (const d of dots) { if (!byColor.has(d.color)) byColor.set(d.color, []); byColor.get(d.color).push(d); }
  byColor.forEach((list, color) => {
    g.beginPath();
    for (const d of list) { g.moveTo(d.x + d.r, d.y); g.arc(d.x, d.y, d.r, 0, 7); }
    g.fillStyle = COLOR[color].hex; g.fill();
  });
}

const refImage = new Image();
refImage.onload = () => draw();
function syncRef() { if (doc.ref && refImage.src !== doc.ref.src) refImage.src = doc.ref.src; }

const canvas = $('canvas'), ctx = canvas.getContext('2d');
const toMM = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - view.x) / view.s, y: (e.clientY - r.top - view.y) / view.s };
};

function draw() {
  const dpr = Math.min(3, window.devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0b1214'; ctx.fillRect(0, 0, W, H);
  ctx.translate(view.x, view.y); ctx.scale(view.s, view.s);
  const px = 1 / view.s, { w, h } = doc.sheet;
  ctx.fillStyle = '#04090a'; ctx.fillRect(5 * px, 7 * px, w, h); // the sheet lies a little above the table
  ctx.fillStyle = '#18262a'; ctx.fillRect(0, 0, w, h);
  if (doc.ref && refImage.complete && refImage.naturalWidth) {
    const r = doc.ref, rw = r.w * r.k, rh = r.h * r.k;
    ctx.globalAlpha = r.opacity; ctx.drawImage(refImage, (w - rw) / 2, (h - rh) / 2, rw, rh); ctx.globalAlpha = 1;
  }
  for (const [gap, col] of [[10, '#213338'], [50, '#33494f']]) {
    if (gap * view.s < 6) continue;
    ctx.beginPath();
    for (let x = gap; x < w; x += gap) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = gap; y < h; y += gap) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.strokeStyle = col; ctx.lineWidth = px; ctx.stroke();
  }
  ctx.strokeStyle = '#6f8a90'; ctx.lineWidth = px; ctx.strokeRect(0, 0, w, h);

  const seen = { x0: -view.x * px, y0: -view.y * px, x1: (W - view.x) * px, y1: (H - view.y) * px };
  const mate = tool === 'select' && selected() && currentMate(selected());
  let idx = 0;
  for (const obj of shown()) {
    const isSel = obj.id === selId, o = isSel && drag && drag.preview ? { ...obj, ...drag.preview } : obj;
    ctx.beginPath();
    for (const c of shaped(o)) {
      c.pts.forEach((p, i) => (i ? ctx.lineTo(p.x + o.x, p.y + o.y) : ctx.moveTo(p.x + o.x, p.y + o.y)));
      if (c.closed) ctx.closePath();
    }
    ctx.strokeStyle = o.mode === 'cut' ? '#ffa94d' : isSel ? '#3fd6bd' : '#5f777d'; ctx.lineWidth = o.mode === 'cut' ? 2 * px : px;
    if (!sparkle || o.mode === 'cut') ctx.stroke();
    const flat = [], marks = [];
    obj.stones.forEach((s, i) => {
      const k = idx++;
      if (drag && drag.scaling && isSel) return; // stones are laid out again when the drag ends
      const mv = isSel && drag && drag.stoneMove && picked.has(i) ? drag.stoneMove : { x: 0, y: 0 };
      const x = s.x + o.x + mv.x, y = s.y + o.y + mv.y, r = E.STONES[s.size] / 2;
      if (x + r < seen.x0 || x - r > seen.x1 || y + r < seen.y0 || y - r > seen.y1) return;
      // Facets cannot be seen on stones of a few pixels, so those are drawn plain.
      if (sparkle && view.s * r > 2.2) ctx.drawImage(gem(s.color, i % 3), x - r, y - r, 2 * r, 2 * r);
      else flat.push({ x, y, r, color: s.color });
      if (bad.has(k) && !drag) marks.push({ x, y, r: r + 1.5 * px });
      if (isSel && picked.has(i)) { ctx.beginPath(); ctx.arc(x, y, r + 3 * px, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * px; ctx.stroke(); }
    });
    drawFlat(ctx, flat);
    if (marks.length) {
      ctx.beginPath();
      for (const m of marks) { ctx.moveTo(m.x + m.r, m.y); ctx.arc(m.x, m.y, m.r, 0, 7); }
      ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 2.5 * px; ctx.stroke();
    }
    if (isSel && tool === 'select') {
      const b = objBounds(o);
      ctx.setLineDash([5 * px, 4 * px]); ctx.strokeStyle = '#3fd6bd'; ctx.lineWidth = px;
      ctx.strokeRect(b.x0, b.y0, b.w, b.h); ctx.setLineDash([]);
      if (!o.baked && !o.locked) {
        ctx.beginPath(); ctx.arc(b.x1, b.y1, 7 * px, 0, 7); ctx.fillStyle = '#f5b83d'; ctx.fill();
        ctx.strokeStyle = '#0b1214'; ctx.lineWidth = 2 * px; ctx.stroke();
      }
    }
  }
  if (mate && !drag) {
    const b = objBounds(mate);
    ctx.setLineDash([2 * px, 4 * px]); ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 1.5 * px;
    ctx.strokeRect(b.x0, b.y0, b.w, b.h); ctx.setLineDash([]);
  }
  if (drag && drag.stroke) {
    ctx.beginPath(); drag.stroke.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = '#3fd6bd'; ctx.lineWidth = 2 * px; ctx.stroke();
  }
  if (drag && drag.box) {
    const { a, b } = drag.box;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = px; ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  $('zoom').value = Math.round(view.s / (96 / 25.4) * 100) + '%';
}

function objBounds(o) {
  const c = shaped(o);
  const b = E.bounds(c.length ? c : [{ pts: o.stones }]);
  return { x0: b.x0 + o.x, y0: b.y0 + o.y, x1: b.x1 + o.x, y1: b.y1 + o.y, w: b.w, h: b.h };
}

function zoomAt(f, cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2) {
  autoFit = false;
  const s = Math.max(0.1, Math.min(60, view.s * f)), k = s / view.s;
  view = { s, x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k };
  draw();
}
function fit() {
  autoFit = true;
  const W = canvas.clientWidth, H = canvas.clientHeight, edge = H > 360 ? 64 : 20; // room for the quick buttons above and the zoom bar below
  const s = Math.max(0.1, Math.min((W - 40) / doc.sheet.w, (H - 2 * edge) / doc.sheet.h));
  view = { s, x: (W - doc.sheet.w * s) / 2, y: (H - doc.sheet.h * s) / 2 };
  draw();
}

// ---------- Mouse and keyboard ----------

function hitObject(p) {
  for (const o of shown().filter((k) => !k.locked).reverse()) {
    const q = { x: p.x - o.x, y: p.y - o.y }, slack = 5 * reach / view.s;
    if (o.stones.some((s) => Math.hypot(s.x - q.x, s.y - q.y) < E.STONES[s.size] / 2 + slack / 2)) return o;
    for (const c of shaped(o)) {
      if (c.closed && E.inside(q, c.pts)) return o;
      if (c.pts.some((a, i) => i && E.segDist(q, c.pts[i - 1], a) < slack)) return o;
    }
  }
}
function hitStone(o, p) { // the nearest one, as a finger can cover several
  let best = -1, bd = Infinity;
  o.stones.forEach((s, i) => {
    const d = Math.hypot(s.x + o.x - p.x, s.y + o.y - p.y);
    if (d < bd && d < Math.max(E.STONES[s.size] / 2, 4 * reach / view.s)) { bd = d; best = i; }
  });
  return best;
}

// Two fingers always zoom and move the sheet, whatever tool is chosen.
const fingers = new Map();
let pinch = null, reach = 1; // reach: how much further off a finger may be than a mouse
function pinchState() {
  const [a, b] = [...fingers.values()], r = canvas.getBoundingClientRect();
  return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus({ preventScroll: true });
  showMenu(false);
  if (!welcomeClosed && !doc.objects.length) { welcomeClosed = true; refreshPanels(); }
  reach = e.pointerType === 'touch' ? 2.4 : 1;
  if (e.pointerType === 'touch') {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) { drag = null; pinch = fingers.size === 2 ? { from: pinchState(), view } : pinch; draw(); return; }
  }
  if (e.button === 2) return;
  canvas.setPointerCapture(e.pointerId);
  const p = toMM(e);
  if (e.button === 1) { e.preventDefault(); drag = { pan: { x: e.clientX - view.x, y: e.clientY - view.y } }; return; }
  let o = selected();
  if (tool === 'select') {
    if (o && !o.baked && !o.locked && !o.hidden) {
      const b = objBounds(o);
      if (Math.hypot(p.x - b.x1, p.y - b.y1) * view.s < 11 * reach) { drag = { scaling: true, d0: Math.hypot(p.x - o.x, p.y - o.y), o }; return; }
    }
    if (e.shiftKey && o) { // Shift+click picks the second design
      const q = hitObject(p);
      if (matesOf(o).includes(q)) { mateId = q.id; refreshPanels(); draw(); }
      return;
    }
    o = hitObject(p);
    selId = o ? o.id : null; picked.clear();
    drag = o ? { move: p, o } : { pan: { x: e.clientX - view.x, y: e.clientY - view.y } };
    refreshPanels();
  } else if (tool === 'add') drag = { tap: p }; // placed on release, so that a pinch does not leave a stone behind
  else if (tool === 'draw') drag = { stroke: [p] };
  else {
    if (o && (o.locked || o.hidden)) { o = undefined; selId = null; picked.clear(); }
    let i = o ? hitStone(o, p) : -1;
    if (i < 0) { // the stone may belong to another design
      const other = shown().find((k) => !k.locked && hitStone(k, p) >= 0);
      if (other) { selId = other.id; picked.clear(); o = other; i = hitStone(o, p); }
    }
    if (i < 0) { if (!e.shiftKey) picked.clear(); drag = { box: { a: p, b: p } }; }
    else {
      if (e.shiftKey) { if (!picked.delete(i)) picked.add(i); }
      else if (!picked.has(i)) picked = new Set([i]);
      drag = { stoneFrom: p };
    }
    refreshPanels();
  }
  draw();
});

canvas.addEventListener('pointermove', (e) => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && fingers.size === 2) {
    const now = pinchState(), { from, view: v } = pinch, s = Math.max(0.1, Math.min(60, v.s * now.d / from.d)), k = s / v.s;
    autoFit = false;
    view = { s, x: now.x - (from.x - v.x) * k, y: now.y - (from.y - v.y) * k };
    draw();
  }
  if (!drag) return;
  const p = toMM(e);
  if (drag.pan) { autoFit = false; view.x = e.clientX - drag.pan.x; view.y = e.clientY - drag.pan.y; }
  else if (drag.stroke) { for (const m of (e.getCoalescedEvents && e.getCoalescedEvents()) || []) drag.stroke.push(toMM(m)); drag.stroke.push(p); }
  else if (drag.scaling) {
    const k = Math.max(0.05, Math.hypot(p.x - drag.o.x, p.y - drag.o.y) / (drag.d0 || 1));
    drag.preview = { w: drag.o.w * k, h: drag.o.h * k };
  } else if (drag.move) {
    if (!drag.preview && Math.hypot(p.x - drag.move.x, p.y - drag.move.y) * view.s < 3) return;
    drag.preview = { x: drag.o.x + p.x - drag.move.x, y: drag.o.y + p.y - drag.move.y };
  } else if (drag.stoneFrom) {
    if (!drag.stoneMove && Math.hypot(p.x - drag.stoneFrom.x, p.y - drag.stoneFrom.y) * view.s < 3) return;
    drag.stoneMove = { x: p.x - drag.stoneFrom.x, y: p.y - drag.stoneFrom.y };
  } else if (drag.box) drag.box.b = p;
  draw();
});

canvas.addEventListener('pointerup', (e) => {
  fingers.delete(e.pointerId);
  if (fingers.size < 2) pinch = null;
  const d = drag, o = selected();
  drag = null;
  if (!d) return;
  if (d.tap) addStone(d.tap);
  else if (d.stroke) finishStroke(d.stroke);
  else if (d.preview) commit(replaceObj(d.scaling ? regenerate({ ...d.o, ...d.preview }) : { ...d.o, ...d.preview }));
  else if (d.stoneMove && o && picked.size) editStones((s) => ({ ...s, x: s.x + d.stoneMove.x, y: s.y + d.stoneMove.y }));
  else if (d.box) {
    const { a, b } = d.box;
    const within = (k) => k.stones.flatMap((s, i) => {
      const x = s.x + k.x, y = s.y + k.y;
      return x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x) && y >= Math.min(a.y, b.y) && y <= Math.max(a.y, b.y) ? [i] : [];
    });
    const target = o && within(o).length ? o : shown().find((k) => !k.locked && within(k).length);
    if (target) {
      if (target.id !== selId) { selId = target.id; picked.clear(); }
      within(target).forEach((i) => picked.add(i));
    }
    refreshPanels();
  }
  draw();
});
canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); pinch = null; drag = null; draw(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

function finishStroke(raw) {
  const pts = raw.filter((p, i) => !i || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 1e-6);
  const length = pts.reduce((t, p, i) => (i ? t + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);
  if (length * view.s < 10) return;
  const closed = length * view.s > 60 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y) * view.s < 14 * Math.sqrt(reach);
  const c = E.simplify(E.smoothStroke(pts, Math.max(0.5, 4 / view.s), closed), 0.05);
  const b = E.bounds([c]), last = selected();
  addObjects([makeObject('દોરેલી લાઇન', [c], 1, {
    x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2,
    mode: (last && last.mode === 'cut') || (closed && last) ? last.mode : 'outline', // an open line has no inside to fill
  })]);
}

/** Changes the picked stones; fn returns null to delete. From then on the layout is manual. */
function editStones(fn) {
  const o = selected();
  const stones = o.stones.flatMap((s, i) => (picked.has(i) ? fn(s) || [] : [s]));
  if (stones.length !== o.stones.length) picked.clear();
  if (!stones.length) commit({ ...doc, objects: doc.objects.filter((k) => k !== o) });
  else commit(replaceObj({ ...o, stones, baked: true }));
}

function addStone(p) {
  const o = selected();
  if (o && !o.locked && !o.hidden && o.mode !== 'cut') {
    const s = { x: p.x - o.x, y: p.y - o.y, size: o.size, color: o.color };
    return commit(replaceObj({ ...o, stones: [...o.stones, s], baked: true }));
  }
  const n = {
    id: nextId++, name: 'છૂટા સ્ટોન', x: p.x, y: p.y, w: 0, h: 0, bw: 0, bh: 0, rot: 0, contours: [], baked: true, free: true,
    mode: 'outline', size: 'SS6', fillSize: 'SS6', gap: 0.5, pattern: 'hex', color: 'crystal', fillColor: 'aqua',
    stones: [{ x: 0, y: 0, size: 'SS6', color: 'crystal' }],
  };
  selId = n.id; picked.clear();
  commit({ ...doc, objects: [...doc.objects, n] });
}

function removeSelection() {
  const o = selected();
  if (!o) return;
  if (o.locked) return toast('આ ડિઝાઇન લૉક છે. યાદીમાંથી લૉક ખોલો.');
  if (tool === 'edit') { if (picked.size) editStones(() => null); }
  else commit({ ...doc, objects: doc.objects.filter((k) => k !== o) });
}

addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea') || document.querySelector('dialog[open]')) return;
  const key = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && key === 'z') { e.preventDefault(); e.shiftKey ? step(redoStack, undoStack) : step(undoStack, redoStack); }
  else if (mod && key === 'y') { e.preventDefault(); step(redoStack, undoStack); }
  else if (mod && key === 's') { e.preventDefault(); $('save').click(); }
  else if (mod && key === 'd') { e.preventDefault(); duplicate(); }
  else if (key === 'delete' || key === 'backspace') removeSelection();
  else if (key === 'escape') { welcomeClosed = true; picked.clear(); showMenu(false); refresh(); }
  else if (key.startsWith('arrow') && document.activeElement === canvas && selected() && !selected().locked) {
    e.preventDefault();
    const d = e.shiftKey ? 5 : 0.5, dx = { arrowleft: -d, arrowright: d }[key] || 0, dy = { arrowup: -d, arrowdown: d }[key] || 0;
    if (tool === 'edit') { if (picked.size) editStones((s) => ({ ...s, x: s.x + dx, y: s.y + dy })); }
    else { const o = selected(); commit(replaceObj({ ...o, x: o.x + dx, y: o.y + dy })); }
  }
});

function duplicate() {
  const o = selected();
  if (!o) return;
  const n = { ...o, id: nextId++, x: o.x + 10, y: o.y + 10 };
  selId = n.id; picked.clear();
  commit({ ...doc, objects: [...doc.objects, n] });
}

// ---------- Panels ----------

// Names the tool gave are translated; what the user typed is not.
const nameOf = (o) => (o.text ? o.name : T(o.name));
/** Creates an element. Fixed texts are translated here; pass a text node for anything the user wrote. */
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of ['textContent', 'title']) if (typeof props[k] === 'string') n[k] = T(props[k]);
  if (props.ariaLabel) n.setAttribute('aria-label', T(props.ariaLabel));
  n.append(...kids.map((k) => (typeof k === 'string' ? T(k) : k)));
  return n;
}
const numField = (label, value, min, max, stepBy, set, disabled) => {
  const i = el('input', { type: 'number', value: +value.toFixed(2), min, max, step: stepBy, disabled });
  i.onchange = () => {
    const v = parseFloat(i.value);
    if (Number.isFinite(v)) set(Math.min(max, Math.max(min, v))); else refreshPanels();
  };
  return el('label', {}, label, i);
};
const selField = (label, value, options, set, disabled) => {
  const s = el('select', { disabled }, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
  s.value = value; s.onchange = () => set(s.value);
  return el('label', {}, label, s);
};
const swatches = (label, value, set) => el('div', {}, el('label', { textContent: label }),
  el('div', { className: 'swatches' }, ...COLORS.map(([id, name, hex]) => {
    const b = el('button', { title: name, onclick: () => set(id) });
    b.style.backgroundColor = hex; b.style.backgroundImage = `url(${gemURL(id)})`; b.setAttribute('aria-label', T(name)); b.setAttribute('aria-pressed', value === id);
    return b;
  })));
const sizes = Object.entries(E.STONES).map(([k, d]) => [k, `${k} (${d} mm)`]);

function refreshPanels() {
  const o = selected(), P = $('props');
  P.replaceChildren();
  if (!o) P.append(el('h2', { textContent: 'સેટિંગ' }), el('p', { className: 'note', textContent: doc.objects.length ? 'શીટમાં કોઈ ડિઝાઇન પર ક્લિક કરો, એટલે કૉપી, જોડો અને બીજાં સેટિંગ અહીં ખૂલશે.' : 'ડાબેથી આકાર, લખાણ અથવા SVG ઉમેરો. પછી એને પસંદ કરશો એટલે સેટિંગ અહીં દેખાશે.' }));
  else if (tool === 'edit' && picked.size) {
    const s = o.stones[[...picked][0]];
    P.append(el('h2', { textContent: T('{0} સ્ટોન પસંદ કર્યા', picked.size) }),
      selField('સાઇઝ', s.size, sizes, (size) => editStones((k) => ({ ...k, size }))),
      swatches('રંગ', s.color, (color) => editStones((k) => ({ ...k, color }))),
      el('button', { className: 'wide', textContent: 'આ સ્ટોન કાઢી નાખો', onclick: removeSelection }));
  } else {
    P.append(el('h2', {}, document.createTextNode(nameOf(o))));
    if (o.baked && !o.free) {
      P.append(el('p', { className: 'note', textContent: 'સ્ટોન હાથથી સુધારેલા છે, એટલે માપ અને ગોઠવણી લૉક છે.' }),
        el('button', { className: 'wide', textContent: 'ફરી આપોઆપ ગોઠવો', onclick: () => setProp({ baked: false }) }));
    }
    const lock = o.baked;
    if (!o.free) {
      P.append(el('div', { className: 'row2' },
        numField('પહોળાઈ mm', o.w, 1, 3000, 1, (w) => setProp({ w, h: o.w ? o.h * w / o.w : o.h }), lock || !o.bw),
        numField('ઊંચાઈ mm', o.h, 1, 3000, 1, (h) => setProp({ h, w: o.h ? o.w * h / o.h : o.w }), lock || !o.bh)),
      el('div', { className: 'row2' },
        numField('ફેરવો °', o.rot, -360, 360, 5, (rot) => setProp({ rot }), lock),
        numField('વચ્ચેનું અંતર mm', o.gap, 0.2, 20, 0.1, (gap) => setProp({ gap }), lock)),
      selField('સ્ટોન ક્યાં મૂકવા', o.mode, [['outline', 'ફક્ત કિનારી'], ['fill', 'ફક્ત અંદર'], ['both', 'કિનારી અને અંદર'], ['cut', 'સ્ટોન નહીં, ફક્ત કટ લાઇન']], (mode) => setProp({ mode }), lock));
      if (o.text || o.arc) {
        const r = el('input', { type: 'range', min: -300, max: 300, step: 5, value: o.arc || 0, disabled: lock });
        r.onchange = () => { const k = selected(); commit(replaceObj(regenerate(bent(k, Math.abs(r.value) < 8 ? 0 : +r.value)))); };
        P.append(el('label', {}, 'વળાંક (વચ્ચે રાખો એટલે સીધું)', r));
      }
    }
    if (o.mode === 'cut') P.append(el('p', { className: 'note', textContent: 'આ લાઇન DXF માં CUT_LINE નામના અલગ લેયરમાં જશે.' }));
    if (o.mode === 'outline' || o.mode === 'both') {
      P.append(selField(o.free ? 'નવા સ્ટોનની સાઇઝ' : 'કિનારીની સાઇઝ', o.size, sizes, (size) => setProp({ size }), lock && !o.free));
      if (!o.image) P.append(swatches(o.free ? 'નવા સ્ટોનનો રંગ' : 'કિનારીનો રંગ', o.color, (color) => setProp({ color })));
    }
    if (o.mode === 'fill' || o.mode === 'both') {
      P.append(selField('અંદરની સાઇઝ', o.fillSize, sizes, (fillSize) => setProp({ fillSize }), lock),
        selField('અંદરની ગોઠવણી', o.pattern, [['hex', 'મધપૂડો (વધુ સ્ટોન)'], ['square', 'સીધી લાઇન']], (pattern) => setProp({ pattern }), lock));
      if (!o.image) P.append(swatches('અંદરનો રંગ', o.fillColor, (fillColor) => setProp({ fillColor })));
    }
    if (o.image && o.mode !== 'cut') {
      P.append(el('p', { className: 'note', textContent: 'ફોટાના રંગ. કોઈ રંગ બદલવો હોય તો અહીં બદલો.' }));
      o.image.colors.forEach((c, i) => {
        const dot = el('span', { className: 'dot' });
        dot.style.background = COLOR[c].hex;
        P.append(el('div', { className: 'holeRow' }, el('span', {}, dot, COLOR[c].name),
          selField('', c, COLORS.map(([id, name]) => [id, name]), (to) => {
            const colors = o.image.colors.map((k, j) => (j === i ? to : k));
            const stones = o.baked ? o.stones.map((s) => (s.color === c ? { ...s, color: to } : s)) : o.stones;
            setProp({ image: { ...o.image, colors }, stones });
          })));
      });
    }
    const mates = matesOf(o);
    if (mates.length) {
      const names = mates.map((k) => [String(k.id), nameOf(k)]);
      const act = (label, op, title) => el('button', { className: 'wide', textContent: label, title, onclick: () => busy('આકાર બને છે…', () => combine(op)) });
      P.append(el('h2', { textContent: 'આકાર જોડો / કાપો' }),
        selField('બીજી ડિઝાઇન (અથવા Shift + ક્લિક)', String(currentMate(o).id), names, (id) => { mateId = +id; refreshPanels(); draw(); }),
        el('div', { className: 'row2' },
          act('જોડો', 'source-over', 'બંનેને ભેગા કરીને એક આકાર બનાવો'),
          act('આમાંથી કાપો', 'destination-out', 'પસંદ કરેલી ડિઝાઇનમાંથી બીજી ડિઝાઇન જેટલો ભાગ કાપો'),
          act('ફક્ત વચ્ચેનો ભાગ', 'destination-in', 'બંને જ્યાં ભેગા થાય એટલો જ ભાગ રાખો'),
          act('વચ્ચેનો ભાગ કાઢો', 'xor', 'બંને જ્યાં ભેગા થાય એ ભાગ કાઢો')));
    }
    const place = (patch) => commit(replaceObj({ ...o, ...patch }));
    P.append(el('div', { className: 'row2' },
      el('button', { className: 'wide', textContent: 'આડું વચ્ચે', title: 'શીટની પહોળાઈમાં વચ્ચે મૂકો', disabled: o.locked, onclick: () => place({ x: doc.sheet.w / 2 }) }),
      el('button', { className: 'wide', textContent: 'ઊભું વચ્ચે', title: 'શીટની ઊંચાઈમાં વચ્ચે મૂકો', disabled: o.locked, onclick: () => place({ y: doc.sheet.h / 2 }) }),
      el('button', { className: 'wide', textContent: 'ડાબું-જમણું ઊલટાવો', onclick: () => commit(replaceObj(regenerate(mirror(o, 'x')))) }),
      el('button', { className: 'wide', textContent: 'ઉપર-નીચે ઊલટાવો', onclick: () => commit(replaceObj(regenerate(mirror(o, 'y')))) })));
    P.append(el('div', { className: 'row2' },
      el('button', { className: 'wide', textContent: 'કૉપી', onclick: duplicate }),
      el('button', { className: 'wide', textContent: 'કાઢી નાખો', onclick: () => commit({ ...doc, objects: doc.objects.filter((k) => k !== o) }) })));
  }

  const toggle = (k, prop) => commit({ ...doc, objects: doc.objects.map((m) => (m.id === k.id ? { ...m, [prop]: !m[prop] } : m)) });
  $('objects').replaceChildren(...doc.objects.map((k) => el('li', {}, el('button', {
    textContent: `${nameOf(k)} · ${k.stones.length}`, className: 'name' + (k.id === selId ? ' on' : '') + (k.hidden ? ' off' : ''),
    onclick: () => { selId = k.id; picked.clear(); refresh(); },
  }), el('button', { textContent: k.hidden ? 'બતાવો' : 'છુપાવો', title: 'છુપાવેલી ડિઝાઇન DXF માં જતી નથી', onclick: () => toggle(k, 'hidden') }),
  el('button', { textContent: k.locked ? 'અનલૉક' : 'લૉક', title: 'લૉક કરેલી ડિઝાઇન માઉસથી ખસતી નથી', onclick: () => toggle(k, 'locked') }))));
  $('refBox').hidden = !doc.ref;
  if (doc.ref) { $('refOpacity').value = doc.ref.opacity * 100; $('refW').value = Math.round(doc.ref.w * doc.ref.k); }
  $('sheetW').value = doc.sheet.w; $('sheetH').value = doc.sheet.h;
  $('holes').replaceChildren(...Object.entries(E.STONES).map(([k, d]) => {
    const i = el('input', { type: 'number', step: 0.05, min: d, max: d + 2, value: doc.holes[k], ariaLabel: T('{0} કાણું', k) });
    i.onchange = () => {
      const v = parseFloat(i.value);
      if (!Number.isFinite(v)) return refreshPanels();
      const holes = { ...doc.holes, [k]: Math.min(d + 2, Math.max(d, v)) };
      commit({ ...doc, holes, objects: doc.objects.map((o) => regenerate(o, holes)) });
    };
    return el('div', { className: 'holeRow' }, T('{0} (સ્ટોન {1})', k, d), i);
  }));

  const stones = allStones(), groups = new Map(), out = outside(stones).length;
  for (const s of stones) groups.set(s.size + '|' + s.color, (groups.get(s.size + '|' + s.color) || 0) + 1);
  const table = el('table');
  for (const [k, n] of [...groups].sort()) {
    const [size, color] = k.split('|'), dot = el('span', { className: 'dot' });
    dot.style.background = COLOR[color].hex;
    table.append(el('tr', {}, el('td', {}, dot, `${size} ${T(COLOR[color].name)}`), el('td', { textContent: n })));
  }
  table.append(el('tr', {}, el('td', { textContent: 'કુલ' }), el('td', { textContent: stones.length })));
  $('counts').replaceChildren(table);
  if (bad.size) $('counts').append(el('p', { className: 'note bad', textContent: T('{0} સ્ટોન એકબીજાને અડે છે', bad.size) }),
    el('button', { className: 'wide', textContent: 'અડતા સ્ટોન કાઢો', onclick: removeOverlaps }));
  if (out) $('counts').append(el('p', { className: 'note bad', textContent: T('{0} સ્ટોન શીટની બહાર છે', out) }));
  $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length;
  for (const b of $('tools').children) { b.classList.toggle('on', b.dataset.tool === tool); b.setAttribute('aria-pressed', b.dataset.tool === tool); }
  for (const f of afterRefresh) f();
}
function refresh() {
  syncRef();
  bad = E.findOverlaps(allStones(), doc.holes);
  refreshPanels(); draw();
}
function setTool(t) {
  tool = t; picked.clear();
  canvas.style.cursor = t === 'add' || t === 'draw' ? 'crosshair' : 'default';
  refreshPanels(); draw();
}
let toastTimer;
function toast(msg) {
  $('toast').textContent = T(msg); $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 5000);
}

// On small screens the side panels open one at a time under the sheet; on large ones these classes do nothing.
function showSheet(side) {
  for (const s of ['left', 'right']) document.body.classList.toggle('show-' + s, s === side);
  for (const b of $('tabs').children) { b.classList.toggle('on', b.dataset.side === side); b.setAttribute('aria-pressed', b.dataset.side === side); }
}
function showMenu(on) { document.body.classList.toggle('menu', on); $('menu').classList.toggle('on', on); $('menu').setAttribute('aria-expanded', on); }

// Offers only fonts this device has. The last entry, its own default font, always works.
function checkFonts() {
  const g = document.createElement('canvas').getContext('2d'), width = (f) => { g.font = '40px ' + f; return g.measureText('mmWWii10 Rag').width; };
  for (const o of [...$('font').options]) {
    if (o.value && !['monospace', 'serif'].some((base) => width(`"${o.value}", ${base}`) !== width(base))) o.remove();
  }
  $('font').selectedIndex = 0;
}

// ---------- Wiring ----------

for (const b of $('tabs').children) b.onclick = () => showSheet(document.body.classList.contains('show-' + b.dataset.side) ? '' : b.dataset.side);
$('menu').onclick = () => showMenu(!document.body.classList.contains('menu'));
for (const b of document.querySelectorAll('header .more')) b.addEventListener('click', () => showMenu(false));
checkFonts();

// A shape drawn in little stones, for its button.
const ICON_COLORS = ['gold', 'aqua', 'pink', 'mint', 'red', 'yellow', 'sky', 'magenta', 'orange', 'gold', 'crystal', 'aqua', 'green', 'lavender', 'silver'];
// Drawn one by one after the page is up, and only once, so that opening stays quick.
const shapeIcons = {};
function shapeIcon(name, d) {
  if (shapeIcons[name]) return shapeIcons[name];
  const c = shapeIcons[name] = document.createElement('canvas'), g = c.getContext('2d'), size = 34, color = ICON_COLORS[Object.keys(SHAPES).indexOf(name) % ICON_COLORS.length];
  c.width = c.height = size * 2;
  setTimeout(() => {
    const shape = E.parsePath(d), b = E.bounds(shape), k = (size * 2 - 10) / Math.max(b.w, b.h);
    const put = (p) => ({ x: (p.x - (b.x0 + b.x1) / 2) * k + size, y: (p.y - (b.y0 + b.y1) / 2) * k + size });
    const dots = shape.flatMap((s) => E.outlinePoints({ closed: s.closed, pts: s.pts.map(put) }, 8.6));
    // Two quick fills, body and glint: at this size real facets would look the same and take far longer.
    for (const [r, off, fill] of [[4, 0, COLOR[color].hex], [1.3, -1.2, 'rgba(255,255,255,.85)']]) {
      g.beginPath();
      for (const p of dots) { g.moveTo(p.x + off + r, p.y + off); g.arc(p.x + off, p.y + off, r, 0, 7); }
      g.fillStyle = fill; g.fill();
    }
  }, 250 + 25 * Object.keys(shapeIcons).length);
  return c;
}

function setLanguage(l) {
  LANG = l;
  try { localStorage.setItem('stone-lang', l); } catch (e) { /* lasts until the page closes */ }
  translatePage();
  $('toast').classList.remove('show');
  $('shapes').replaceChildren(...Object.entries(SHAPES).map(([name, d]) => el('button', { className: 'tile', onclick: () => addObject(name, E.parsePath(d), 1) }, shapeIcon(name, d), el('span', { textContent: name }))));
  for (const b of $('lang').children) { b.classList.toggle('on', b.dataset.lang === l); b.setAttribute('aria-pressed', b.dataset.lang === l); }
  refreshPanels();
}
for (const b of $('lang').children) b.onclick = () => setLanguage(b.dataset.lang);
for (const b of $('tools').children) b.onclick = () => setTool(b.dataset.tool);
$('addText').onclick = () => busy('લખાણ બને છે…', addText);
$('importSvg').onclick = () => pickFile('.svg,image/svg+xml', importSVG);
$('new').onclick = () => {
  if (doc.objects.length && !confirm(T('હાલની ડિઝાઇન બંધ કરીને નવી શરૂ કરવી છે?'))) return;
  welcomeClosed = false; setTool('select');
  commit({ ...freshDoc(), holes: doc.holes, sheet: doc.sheet }); // measured hole sizes carry over
  fit();
};
$('open').onclick = () => pickFile('.json', (text) => {
  try { const d = loadDoc(JSON.parse(text)); selId = null; commit(d); dirty = false; fit(); }
  catch (e) { toast('આ ફાઇલ ખૂલી નહીં. આ ટૂલમાંથી સેવ કરેલી .json ફાઇલ પસંદ કરો.'); }
});
$('save').onclick = () => { download(JSON.stringify(doc), `design_${stamp()}.json`, 'application/json'); dirty = false; toast('ડિઝાઇન Downloads માં સેવ થઈ.'); };
$('undo').onclick = () => step(undoStack, redoStack);
$('redo').onclick = () => step(redoStack, undoStack);
$('zoomIn').onclick = () => zoomAt(1.25);
$('zoomOut').onclick = () => zoomAt(0.8);
$('fit').onclick = fit;
function showSparkle() { $('sparkle').classList.toggle('on', sparkle); $('sparkle').setAttribute('aria-pressed', sparkle); }
showSparkle();
$('sparkle').onclick = () => {
  sparkle = !sparkle;
  try { localStorage.setItem('stone-sparkle', sparkle ? 'on' : 'off'); } catch (e) { /* lasts until the page closes */ }
  showSparkle(); draw();
};
for (const [id, k] of [['sheetW', 'w'], ['sheetH', 'h']]) $(id).onchange = (e) => {
  const v = parseFloat(e.target.value);
  if (!Number.isFinite(v)) return refreshPanels();
  commit({ ...doc, sheet: { ...doc.sheet, [k]: Math.min(3000, Math.max(20, v)) } });
  fit();
};
$('testSheet').onclick = () => {
  const size = (selected() || {}).size || 'SS6';
  download(E.testSheetDXF(size), `test_${size}_mm.dxf`, 'application/dxf');
  toast(T('{0} ટેસ્ટ શીટ: ઉપરથી નીચે કાણાં {1} mm', size, E.TEST_CLEARANCES.map((c) => (E.STONES[size] + c).toFixed(1)).join(', ')));
};
addEventListener('beforeunload', (e) => { if (dirty && doc.objects.length) e.preventDefault(); });
new ResizeObserver(() => (autoFit ? fit() : draw())).observe(canvas);

try { const saved = localStorage.getItem('stone-doc'); if (saved) doc = loadDoc(JSON.parse(saved)); } catch (e) { doc = freshDoc(); }
tool = 'select';
bad = E.findOverlaps(allStones(), doc.holes); syncRef();
setLanguage(LANG); fit();
