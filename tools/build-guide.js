// Builds the PDF guides: runs the real tool in a hidden Edge window, takes screenshots in both languages,
// prints the guide to PDF, and stores it in app/guide-gu.js and app/guide-en.js.
// Run `npm run guide` after changing the screen or tools/guide-content.js. Needs Microsoft Edge on Windows.
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const E = require('../app/engine.js');
const content = require('./guide-content.js');
const root = path.join(__dirname, '..');
const i18n = fs.readFileSync(path.join(root, 'app/i18n.js'), 'utf8');
const EN = new Function(i18n.slice(i18n.indexOf('const EN'), i18n.indexOf('let LANG')) + 'return EN;')();
const PORT = 5193;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openEdge() {
  const exe = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map((d) => path.join(d || '', 'Microsoft/Edge/Application/msedge.exe')).find((f) => fs.existsSync(f));
  if (!exe) throw new Error('Microsoft Edge was not found');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stone-guide-'));
  const proc = spawn(exe, ['--headless', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(300);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const wait = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise((ok, no) => {
    wait.set(++id, (d) => (d.error ? no(new Error(method + ': ' + d.error.message)) : ok(d.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (code) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const close = async () => { await send('Browser.close').catch(() => {}); await sleep(800); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); };
  return { send, run, close, proc };
}

const SCENES = {
  main: `
    doc = freshDoc(); sparkle = false; selId = null;
    addObject('હાર્ટ', E.parsePath(SHAPES['હાર્ટ']), 1.25); setProp({ mode: 'both', size: 'SS10', color: 'gold', fillColor: 'red', x: 150, y: 95 });
    $('text').value = LANG === 'gu' ? 'શ્રી ગણેશ' : 'Rajkot'; $('font').value = LANG === 'gu' ? 'Nirmala UI' : 'Arial Black'; $('textH').value = 55;
    selId = null; addText(); commit(replaceObj(regenerate(bent(selected(), -70)))); setProp({ x: 150, y: 225, size: 'SS10', color: 'aqua' });
    selId = doc.objects[0].id; refresh(); fit(); $('toast').classList.remove('show');`,
  photo: `
    const c = new OffscreenCanvas(600, 600), g = c.getContext('2d');
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 600, 600);
    g.fillStyle = '#2f9e5b'; g.fillRect(288, 330, 24, 240); g.beginPath(); g.ellipse(365, 470, 65, 24, -0.5, 0, 7); g.ellipse(235, 500, 65, 24, 0.5, 0, 7); g.fill();
    for (let i = 0; i < 8; i++) { g.save(); g.translate(300, 220); g.rotate(i * Math.PI / 4); g.fillStyle = i % 2 ? '#e0559a' : '#cf2f45'; g.beginPath(); g.ellipse(0, -108, 46, 88, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(300, 220, 52, 0, 7); g.fill();
    await openPhoto(await c.convertToBlob(), 'flower');
    $('phWidth').value = 180; $('photo').dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 500));`,
  join: `
    $('photo').close(); doc = freshDoc(); selId = null;
    $('text').value = LANG === 'gu' ? 'મા' : 'MAA'; $('font').value = LANG === 'gu' ? 'Nirmala UI' : 'Arial Black'; $('textH').value = LANG === 'gu' ? 60 : 34; addText(); setProp({ x: 150, y: 135 });
    addObject('હાર્ટ', E.parsePath(SHAPES['હાર્ટ']), 2); setProp({ mode: 'both', size: 'SS10', color: 'gold', fillColor: 'maroon', x: 150, y: 150 });
    combine('destination-out');
    addObject('તારો', E.parsePath(SHAPES['તારો']), 0.5); setProp({ x: 262, y: 48, mode: 'both', fillColor: 'yellow' });
    fit(); $('toast').classList.remove('show'); $('right').scrollTop = 560; await new Promise((r) => setTimeout(r, 300));`,
  garment: `$('right').scrollTop = 0; $('mockup').click(); await new Promise((r) => setTimeout(r, 300));`,
  export: `$('mockBox').close(); $('export').click(); await new Promise((r) => setTimeout(r, 200));`,
};

function html(lang, shots, facts) {
  const k = lang === 'gu' ? 0 : 1;
  const label = (gu) => { if (k && !EN[gu] && /[\u0A80-\u0AFF]/.test(gu) && gu !== 'ગુજરાતી') throw new Error('unknown label ' + gu); return `<b>${k ? EN[gu] || gu : gu}</b>`; };
  const t = (pair) => pair[k].replace(/\[\[(.+?)\]\]/g, (_, g) => label(g)).replace(/\{(\w+)\}/g, (_, n) => { if (!(n in facts)) throw new Error('unknown fact ' + n); return facts[n]; });
  const holes = Object.entries(E.STONES).map(([n, d]) => `<tr><td>${n}</td>${E.TEST_CLEARANCES.map((c) => `<td>${(d + c).toFixed(1)} mm</td>`).join('')}</tr>`).join('');
  const block = (b) => {
    if (b.p) return `<p>${t(b.p)}</p>`;
    if (b.note) return `<p class="note">${t(b.note)}</p>`;
    if (b.steps) return `<ol>${b.steps.map((x) => `<li>${t(x)}</li>`).join('')}</ol>`;
    if (b.list) return `<ul>${b.list.map((x) => `<li>${t(x)}</li>`).join('')}</ul>`;
    if (b.img) return `<figure>${[].concat(shots[b.img]).map((d, _, all) => `<img${all.length > 1 ? ' class="phone"' : ''} src="data:image/jpeg;base64,${d}">`).join('')}<figcaption>${t(b.cap)}</figcaption></figure>`;
    if (b.tests) return `<table class="tests"><tr><th></th><th>${k ? 'Do this' : 'આ કરો'}</th><th>${k ? 'You should see' : 'આવું દેખાવું જોઈએ'}</th><th>${k ? 'OK' : 'બરાબર'}</th></tr>${b.tests.map(([a, c], i) => `<tr><td>${i + 1}</td><td>${t(a)}</td><td>${t(c)}</td><td><i></i></td></tr>`).join('')}</table>`;
    const [head, ...rows] = b.table;
    return `<table><tr>${head.map((h) => `<th>${t(h)}</th>`).join('')}</tr>${rows[0] === 'HOLES' ? holes : rows.map((r) => `<tr>${r.map((c) => `<td>${t(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  };
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>Stone Designer Guide</title><style>
    body { font: 11.5pt/1.55 "Nirmala UI", "Segoe UI", sans-serif; color: #1c2026; margin: 0; }
    h1 { font-size: 25pt; line-height: 1.25; margin: 0 0 2mm; } .sub { color: #555; margin: 0 0 7mm; }
    h2 { font-size: 15pt; margin: 8mm 0 2mm; padding-bottom: 1mm; border-bottom: 1.5px solid #2f9e6e; break-after: avoid; }
    .toc { columns: 2; margin: 0 0 4mm; } p { margin: 2mm 0; } ol, ul { margin: 2mm 0; padding-left: 7mm; } li { margin: 1.2mm 0; break-inside: avoid; }
    figure { margin: 3mm 0; break-inside: avoid; } img { width: 100%; border: 1px solid #bbb; border-radius: 4px; display: block; } figcaption { font-size: 10pt; color: #555; margin-top: 1mm; }
    img.phone { display: inline-block; width: 30%; margin-right: 3%; }
    table { width: 100%; border-collapse: collapse; margin: 3mm 0; font-size: 11pt; } th, td { border: 1px solid #c4c9d0; padding: 1.6mm 2.4mm; text-align: left; vertical-align: top; } th { background: #e9f4ef; } tr { break-inside: avoid; }
    table:not(.tests) { break-inside: avoid; } li:first-child { break-after: avoid; } .newpage { break-before: page; }
    .note { background: #fff6dc; border: 1px solid #ecd58f; border-radius: 4px; padding: 2mm 3mm; break-inside: avoid; }
    .tests td:first-child { width: 6mm; } .tests td:last-child, .tests th:last-child { width: 15mm; text-align: center; } .tests i { display: inline-block; width: 4.5mm; height: 4.5mm; border: 1.3px solid #333; }
  </style></head><body><h1>${k ? 'Stone Designer guide' : 'સ્ટોન ડિઝાઇનર ગાઇડ'}</h1><p class="sub">${k ? 'How to use the tool, and how to test it' : 'ટૂલ કેવી રીતે વાપરવું અને કેવી રીતે ટેસ્ટ કરવું'}</p>
  <ol class="toc">${content.map((c) => `<li>${t(c.title)}</li>`).join('')}</ol>
  ${content.map((c, i) => `<h2${c.body.some((b) => b.tests) ? ' class="newpage"' : ''}>${i + 1}. ${t(c.title)}</h2>${c.body.map(block).join('')}`).join('')}</body></html>`;
}

async function main() {
  const server = spawn(process.execPath, [path.join(root, 'dev-server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' });
  const edge = await openEdge();
  try {
    await edge.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1, mobile: false });
    for (const lang of ['gu', 'en']) {
      await edge.send('Page.navigate', { url: `http://localhost:${PORT}/` });
      await sleep(1500);
      await edge.run(`setLanguage('${lang}')`);
      const facts = await edge.run(`doc = freshDoc(); selId = null; addObject('ગોળ', E.parsePath(SHAPES['ગોળ']), 1); const a = selected().stones.length; setProp({ size: 'SS10' }); return { circle6: a, circle10: selected().stones.length };`);
      const shots = {};
      for (const [name, code] of Object.entries(SCENES)) {
        await edge.run(code);
        await sleep(400);
        shots[name] = (await edge.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data;
      }
      // Three phone pictures side by side
      await edge.run(`$('exportBox').close(); doc = freshDoc(); selId = null; addObject('હાર્ટ', E.parsePath(SHAPES['હાર્ટ']), 2); setProp({ mode: 'both', size: 'SS10', color: 'gold', fillColor: 'red' }); $('toast').classList.remove('show');`);
      await edge.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1.5, mobile: true });
      const phones = [];
      for (const view of [`showSheet('left')`, `showSheet('right'); $('right').scrollTop = 0`, `showSheet(''); showMenu(true)`]) {
        await edge.run(view); await sleep(500);
        phones.push((await edge.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data);
      }
      shots.phone = phones;
      await edge.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1, mobile: false });
      await edge.run(`dirty = false; localStorage.clear(); dirty = false;`);
      await edge.send('Page.navigate', { url: 'about:blank' });
      await sleep(400);
      const { frameTree } = await edge.send('Page.getFrameTree');
      await edge.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: html(lang, shots, facts) });
      await edge.run('await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode()));');
      const { data } = await edge.send('Page.printToPDF', {
        paperWidth: 8.27, paperHeight: 11.69, marginTop: 0.6, marginBottom: 0.7, marginLeft: 0.65, marginRight: 0.65, printBackground: true, displayHeaderFooter: true,
        headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#666"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      });
      fs.writeFileSync(path.join(root, `app/guide-${lang}.js`), `// Generated by \`npm run guide\`. Do not edit.\nwindow.GUIDE_${lang} = '${data}';\n`);
      if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], `guide-${lang}.pdf`), Buffer.from(data, 'base64'));
      console.log(lang, Math.round(data.length * 0.75 / 1024) + ' KB', facts);
    }
  } finally { await edge.close(); server.kill(); }
}

module.exports = { openEdge };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
