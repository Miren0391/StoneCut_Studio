// Opens the tool at many screen sizes, in both languages, and reports anything cut off, off the screen or
// unreachable. Then runs it with newer browser features removed, and with touch. `npm run check:screens`.
// Pass a folder to also save pictures.
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const { openEdge } = require('./build-guide.js');
const root = path.join(__dirname, '..'), PORT = 5195, shots = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// name, width, height, touch
const SCREENS = [
  ['small-old-phone', 320, 480, 1], ['iphone-se', 320, 568, 1], ['android', 360, 740, 1], ['iphone', 390, 844, 1], ['big-phone', 430, 932, 1],
  ['phone-sideways', 740, 360, 1], ['small-phone-sideways', 568, 320, 1], ['foldable', 673, 841, 1],
  ['tablet', 768, 1024, 1], ['tablet-sideways', 1024, 768, 1], ['ipad-pro', 1024, 1366, 1],
  ['netbook', 1024, 600, 0], ['old-monitor', 1024, 768, 0], ['laptop', 1366, 768, 0], ['zoomed-laptop', 911, 512, 0], ['full-hd', 1920, 1080, 0], ['ultrawide', 2560, 1080, 0], ['4k', 3840, 2160, 0],
];

// Runs in the page: what a user could not see or press right now.
const PROBE = `(() => {
  const W = innerWidth, H = innerHeight, out = [], top = document.querySelector('dialog[open]');
  if (document.documentElement.scrollWidth > W) out.push('page is wider than the screen: ' + document.documentElement.scrollWidth);
  for (const n of (top || document.body).querySelectorAll('button, input, select, textarea, h2, label, p, canvas, strong, td')) {
    if (!n.getClientRects().length || getComputedStyle(n).visibility === 'hidden') continue;
    const r = n.getBoundingClientRect(), name = (n.id || n.textContent.trim().slice(0, 24) || n.tagName);
    let scroll = null;
    for (let p = n.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { scroll = p; break; }
    const box = scroll ? scroll.getBoundingClientRect() : { left: 0, right: W, top: 0, bottom: H };
    if (r.left < box.left - 1 || r.right > box.right + 1) out.push(name + ': off to the side');
    if (!scroll && (r.top < -1 || r.bottom > H + 1)) out.push(name + ': off the screen');
    if (n.tagName === 'BUTTON' && !n.classList.contains('name') && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 2)) out.push(name + ': text is cut');
    if (n.tagName === 'BUTTON' && matchMedia('(pointer: coarse)').matches && !n.closest('.swatches') && r.height < 38) out.push(name + ': too small for a finger, ' + Math.round(r.height));
  }
  for (const g of (top || document.body).querySelectorAll('.starts, .photoGrid, .mockGrid, .row2, .swatches')) {
    if (!g.getClientRects().length) continue;
    const p = g.parentElement, s = getComputedStyle(p), room = p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (g.getBoundingClientRect().width < room - 12 && !g.matches('.photoGrid, .mockGrid')) out.push((g.id || g.className) + ': narrower than its window');
  }
  const mid = (n) => { const r = n.getBoundingClientRect(); return (r.top + r.bottom) / 2; }, seen = (n) => n.getClientRects().length > 0;
  for (const x of document.querySelectorAll('.close')) {
    const h = x.parentElement.querySelector('h1, h2');
    if (seen(x) && h && seen(h) && !x.parentElement.scrollTop && Math.abs(mid(x) - mid(h)) > 2) out.push('the X is not level with its heading: ' + Math.round(mid(x) - mid(h)));
  }
  for (const row of document.querySelectorAll('.holeRow')) { const [a, b] = row.children.length > 1 ? row.children : [null, row.querySelector('input')]; if (a && b && seen(b) && Math.abs(mid(a) - mid(b)) > 3) out.push('label not level with its field: ' + row.textContent.slice(0, 12)); }
  for (const g of document.querySelectorAll('.row2')) { // neighbours share a line and a height
    const k = [...g.children].filter(seen);
    for (let i = 0; i + 1 < k.length; i += 2) { const a = k[i].getBoundingClientRect(), b = k[i + 1].getBoundingClientRect(); if (Math.abs(a.bottom - b.bottom) > 1) out.push('uneven pair: ' + k[i].textContent.slice(0, 14)); }
  }
  const bar = [...document.querySelectorAll('header > button, header > .seg')].filter(seen);
  for (const a of bar) for (const b of bar) if (Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) < 14 && Math.abs(mid(a) - mid(b)) > 1) out.push('top bar not level: ' + (a.id || a.textContent) + ' / ' + (b.id || b.textContent));
  if (!top) for (const side of ['left', 'right']) {
    const p = document.getElementById(side); if (!seen(p)) continue;
    const s = getComputedStyle(p), right = p.getBoundingClientRect().left + p.clientLeft + p.clientWidth - parseFloat(s.paddingRight);
    for (const n of p.querySelectorAll('input[type=range], select, button.wide, textarea')) if (seen(n) && n.getBoundingClientRect().right > right + 1) out.push((n.id || n.textContent.slice(0, 14)) + ': sticks out of the margin');
    if (p.scrollWidth > p.clientWidth) out.push(side + ' panel scrolls sideways');
  }
  const zb = document.getElementById('zoomBar');
  if (!top && seen(zb) && autoFit && document.getElementById('canvas').clientHeight > 360) { const z = zb.getBoundingClientRect(), k = document.getElementById('canvas').getBoundingClientRect(); if (k.top + view.y + doc.sheet.h * view.s > z.top + 1 && k.left + view.x + doc.sheet.w * view.s > z.left) out.push('zoom bar covers the sheet'); }
  for (const x of document.querySelectorAll('.close')) {
    const a = x.getBoundingClientRect(), box = x.parentElement;
    if (!x.getClientRects().length || box.scrollTop) continue;
    for (const n of box.querySelectorAll('button, input, select, textarea, canvas')) {
      const b = n.getBoundingClientRect();
      if (n !== x && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('the X lies over ' + (n.id || n.textContent));
    }
  }
  if (top) { const r = top.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push('window is off the screen'); }
  else {
    const c = document.getElementById('canvas').getBoundingClientRect();
    if (!document.body.classList.contains('menu') && (c.width < 180 || c.height < 90)) out.push('sheet is too small: ' + Math.round(c.width) + 'x' + Math.round(c.height));
    for (const id of ['zoomIn', 'export', 'undo']) { if (!document.getElementById(id).getClientRects().length) continue; const r = document.getElementById(id).getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!hit || hit.id !== id) out.push(id + ': covered by something'); }
  }
  return out;
})()`;

const STATES = {
  start: `doc = freshDoc(); selId = null; showSheet(''); showMenu(false); refresh(); fit();`,
  add: `showSheet('left');`,
  settings: `addObject('હાર્ટ', E.parsePath(SHAPES['હાર્ટ']), 1.6); setProp({ mode: 'both', fillColor: 'red' }); duplicate(); showSheet('right'); $('toast').classList.remove('show');`,
  menu: `showSheet(''); showMenu(true);`,
  photo: `showMenu(false); const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200); g.fillStyle = '#c23'; g.beginPath(); g.arc(100, 100, 70, 0, 7); g.fill(); await openPhoto(await new Promise((r) => c.toBlob(r)), 'x');`,
  export: `$('photo').close(); $('export').click();`,
  garment: `$('exportBox').close(); $('mockup').click();`,
  order: `$('mockBox').close(); $('order').click();`,
  end: `$('orderBox').close();`,
};

// What a browser from about 2018 lacks.
const OLD = `for (const [o, k] of [[Array.prototype, 'at'], [Array.prototype, 'flatMap'], [Object, 'fromEntries'], [Object, 'hasOwn'], [Element.prototype, 'replaceChildren'], [Element.prototype, 'setPointerCapture'],
  [window, 'createImageBitmap'], [window, 'ResizeObserver'], [window, 'PointerEvent'], [HTMLDialogElement.prototype, 'showModal'], [HTMLDialogElement.prototype, 'close'], [HTMLImageElement.prototype, 'decode'],
  [CanvasRenderingContext2D.prototype, 'letterSpacing'], [window, 'OffscreenCanvas'], [String.prototype, 'replaceAll'], [String.prototype, 'matchAll']]) delete o[k];
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
  for (const k of ['actualBoundingBoxAscent', 'actualBoundingBoxDescent', 'actualBoundingBoxLeft', 'actualBoundingBoxRight']) Object.defineProperty(TextMetrics.prototype, k, { get: () => undefined });`;

async function main() {
  const server = spawn(process.execPath, [path.join(root, 'dev-server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' });
  let edge = await openEdge();
  await edge.send('Page.enable');
  // Simulated touches can stick from one page to the next, so each touch run gets a browser of its own.
  const restart = async () => { await edge.close(); edge = await openEdge(); await edge.send('Page.enable'); };
  let problems = 0;
  const report = (where, list) => { for (const l of new Set(list)) { problems++; console.log('  ' + where + ' | ' + l); } };
  const open = async (w, h, touch, scale = 1) => {
    await edge.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: !!touch });
    await edge.send('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: touch ? 5 : 1 });
    await edge.send('Page.navigate', { url: `http://localhost:${PORT}/?${Math.random()}` });
    await sleep(700);
  };
  const touch = (type, pts) => edge.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const closing = async (label) => { // everything that opens must close, in each way people try
    report(label, await edge.run(`const bad = []; const ok = (v, t) => { if (!v) bad.push(t); }; window.confirm = () => true;
      const card = () => !$('welcome').hidden, fresh = () => { $('new').click(); ok(card(), 'New does not bring the start card back'); }, W = (e) => getComputedStyle(e).display !== 'none';
      const phone = W($('tabs'));
      fresh(); $('welcomeClose').click(); ok(!card(), 'the X does not close the start card'); refresh(); ok(!card(), 'the start card comes back by itself');
      fresh(); $('wText').click(); ok(!card() && document.activeElement === $('text'), 'name or text: card stays or no cursor in the text box');
      fresh(); $('wShape').click(); ok(!card() && (!phone || document.body.classList.contains('show-left')), 'shape: card stays or shapes do not show');
      fresh(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ok(!card(), 'Esc does not close the start card');
      fresh(); const pc = $('canvas').getBoundingClientRect(); const down = document.createEvent('Event'); down.initEvent('pointerdown', true, true); Object.assign(down, { clientX: pc.left + 5, clientY: pc.top + 5, pointerId: 77, button: 1, pointerType: 'mouse' }); $('canvas').setPointerCapture = () => {}; $('canvas').dispatchEvent(down); drag = null; ok(!card(), 'pressing the sheet does not close the start card');
      view = { s: 1, x: 400, y: 300 }; autoFit = false; fresh(); ok(Math.abs(view.x * 2 + doc.sheet.w * view.s - $('canvas').clientWidth) < 2, 'the sheet is not in the middle behind the card');
      if (phone) for (const s of ['left', 'right']) { showSheet(s); document.querySelector('#' + s + ' .close').click(); ok(!W($(s)), s + ' panel does not close'); }
      $('wSample').click(); await busyNow; ok(!card() && doc.objects.length === 4, 'sample');
      for (const [button, id] of [['export', 'exportBox'], ['mockup', 'mockBox'], ['order', 'orderBox']]) {
        for (const b of [...$(id).querySelectorAll('[data-close]')]) { $(button).click(); ok($(id).hasAttribute('open'), id + ' does not open'); b.click(); ok(!$(id).hasAttribute('open'), id + ' does not close'); }
        ok($(id).querySelectorAll('[data-close]').length === 2, id + ' has no X');
      }
      const c = document.createElement('canvas'); c.width = c.height = 60; c.getContext('2d').fillRect(10, 10, 40, 40); await openPhoto(await new Promise((r) => c.toBlob(r)), 'x');
      $('photo').querySelector('.close').click(); ok(!$('photo').hasAttribute('open'), 'photo window does not close');
      dirty = false; localStorage.clear(); dirty = false; return bad;`));
  };
  const byTouch = async (label) => { // add by button, move with a finger, pinch, draw, place one stone
    const at = (id) => edge.run(`const r = ${id}.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];`);
    const tap = async (id) => { const p = await at(id); await touch('touchStart', [p]); await touch('touchEnd', []); await sleep(250); };
    const bad = [];
    const expect = (ok, what) => { if (!ok) bad.push(what); };
    await edge.run(`localStorage.clear(); doc = freshDoc(); refresh();`);
    await tap(`document.querySelector('#tabs [data-side=left]')`);
    await tap(`$('shapes').children[0]`);
    expect(await edge.run(`return doc.objects.length === 1 && document.body.classList.contains('show-right');`), 'tapping a shape does not add it and open its settings');
    await tap(`document.querySelector('#tabs [data-side=right]')`);
    await sleep(600);
    const [cx, cy] = await at(`$('canvas')`);
    await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 5; i++) await touch('touchMove', [[cx + i * 6, cy]]); await touch('touchEnd', []);
    expect(await edge.run(`return doc.objects[0].x > 155;`), 'a finger does not move the design');
    const s0 = await edge.run(`return view.s;`);
    await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]); for (let i = 1; i <= 5; i++) await touch('touchMove', [[cx - 30 - i * 8, cy], [cx + 30 + i * 8, cy]]); await touch('touchEnd', []);
    expect(await edge.run(`return view.s;`) > s0 * 1.5, 'pinching does not zoom');
    await edge.run(`selId = null; fit();`);
    await sleep(500);
    await tap(`document.querySelector('[data-tool=draw]')`);
    await touch('touchStart', [[cx - 50, cy - 40]]); for (let i = 1; i <= 12; i++) await touch('touchMove', [[cx - 50 + i * 8, cy - 40 + 8 * Math.sin(i)]]); await touch('touchEnd', []);
    expect(await edge.run(`return doc.objects.length === 2 && doc.objects[1].stones.length > 5;`), 'drawing with a finger fails: ' + await edge.run(`return JSON.stringify([tool, doc.objects.map((o) => [o.name, o.stones.length])]);`));
    await edge.run(`selId = null; refresh();`);
    await sleep(500); // browsers ignore a tap in the instant after a swipe
    await tap(`document.querySelector('[data-tool=add]')`);
    await touch('touchStart', [[cx, cy + 40]]); await touch('touchEnd', []);
    expect(await edge.run(`return doc.objects.length === 3 && doc.objects[2].stones.length === 1;`), 'adding one stone fails: ' + await edge.run(`return JSON.stringify([tool, selId, doc.objects.map((o) => [o.name, o.stones.length])]);`));
    await edge.run(`setTool('select'); dirty = false;`);
    report(label, bad);
  };
  try {
    for (const [name, w, h, isTouch] of SCREENS) {
      await open(w, h, isTouch);
      for (const lang of ['gu', 'en']) {
        await edge.run(`setLanguage('${lang}')`);
        for (const [state, code] of Object.entries(STATES)) {
          await edge.run(code); await sleep(150);
          report(`${name} ${w}x${h} ${lang} ${state}`, await edge.run('return ' + PROBE));
          if (shots && lang === 'gu' && state !== 'end') fs.writeFileSync(path.join(shots, `${name}-${state}.jpg`), Buffer.from((await edge.send('Page.captureScreenshot', { format: 'jpeg', quality: 75 })).data, 'base64'));
        }
      }
      await edge.run(`dirty = false; localStorage.clear();`);
    }
    await restart();
    await open(1280, 720, false); await closing('closing, computer');
    await open(390, 844, true); await closing('closing, phone');
    await open(390, 844, true, 3); await byTouch('touch phone');
    await restart();
    const { identifier } = await edge.send('Page.addScriptToEvaluateOnNewDocument', { source: OLD });
    await open(360, 640, true); await byTouch('old phone');
    await open(360, 640, true); await closing('closing, old phone');
    await open(1280, 720, false);
    report('old browser', await edge.run(`const bad = []; const ok = (v, t) => { if (!v) bad.push(t); };
      ok(window.STONE_READY && getComputedStyle($('tooOld')).display === 'none', 'did not start'); ok(!('letterSpacing' in $('canvas').getContext('2d')), 'the old-browser test itself is not set up');
      ${STATES.start} ${STATES.settings} ok(doc.objects.length === 2, 'shapes'); combine('source-over'); ok(doc.objects.length === 1 && !bad.size, 'join');
      $('text').value = 'શ્રી ગણેશ'; $('spacing').value = 0; addText(); const a = selected(); $('spacing').value = 30; addText(); const b = selected(); ok(a.stones.length > 50 && b.w / b.h > a.w / a.h * 1.1, 'text with spacing');
      ok(syllables('શ્રી ગણેશ').join('|') === 'શ્રી| |ગ|ણે|શ', 'syllables: ' + syllables('શ્રી ગણેશ').join('|'));
      ${STATES.photo} ok($('photo').hasAttribute('open') && !$('phAdd').disabled, 'photo'); $('phAdd').click(); await busyNow; ok(!$('photo').hasAttribute('open'), 'photo window stays open');
      ${STATES.export.replace("$('photo').close(); ", '')} ok($('exportBox').hasAttribute('open'), 'export'); $('exGo').click(); await busyNow; ok(!$('exportBox').hasAttribute('open') && $('busy').hidden, 'export does not finish'); dirty = false; localStorage.clear(); return bad;`));
    await edge.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await edge.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded', () => { window.STONE_READY = false; });` });
    await open(800, 600, false);
    report('tool that did not start', await edge.run(`return getComputedStyle($('tooOld')).display === 'block' ? [] : ['no message to update the browser'];`));
    // Slow internet and an impatient user: the card shows, and four clicks give one file.
    await restart();
    await open(390, 844, true);
    await edge.send('Network.enable');
    await edge.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 400 * 1024, uploadThroughput: 100 * 1024 });
    report('impatient clicking', await edge.run(`const bad = []; let files = 0; HTMLAnchorElement.prototype.click = () => { files++; };
      showMenu(true); const g = $('guide'), r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      g.click(); await new Promise((r) => setTimeout(r, 600));
      if ($('busy').hidden || +getComputedStyle(document.querySelector('#busy .card')).opacity < 1) bad.push('no waiting card');
      for (let i = 0; i < 3; i++) { if (!document.elementFromPoint(x, y).closest('#busy')) bad.push('the button can still be pressed'); g.click(); }
      window.waiting = busyNow.then(() => { window.files = files; }); return bad;`));
    if (shots) fs.writeFileSync(path.join(shots, 'waiting.jpg'), Buffer.from((await edge.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
    report('impatient clicking', await edge.run(`await window.waiting; return window.files === 1 && $('busy').hidden ? [] : ['files made: ' + window.files];`));
  } finally { await edge.close(); server.kill(); }
  console.log(problems ? problems + ' problems' : `All ${SCREENS.length} screens are fine in both languages; touch, old-browser and slow-internet runs passed.`);
  process.exit(problems ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
