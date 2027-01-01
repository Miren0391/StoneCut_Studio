'use strict';
// Everything that leaves the tool: DXF export, garment preview, work order, and the tracing photo.

for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

function groupStones(stones) {
  const m = new Map();
  for (const s of stones) { const k = s.size + '|' + s.color; if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  const order = Object.keys(E.STONES);
  return [...m].map(([k, list]) => { const [size, color] = k.split('|'); return { size, color, list }; })
    .sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size) || b.list.length - a.list.length);
}

// ---------- DXF ----------

$('export').onclick = () => {
  const stones = allStones(), cuts = cutLines();
  if (!stones.length && !cuts.length) return toast('પહેલાં કોઈ ડિઝાઇન ઉમેરો.');
  const out = outside(stones).length, cutOut = cuts.some((c) => c.pts.some((p) => p.x < 0 || p.y < 0 || p.x > doc.sheet.w || p.y > doc.sheet.h));
  const warn = [];
  if (bad.size) warn.push(T('{0} સ્ટોન એકબીજાને અડે છે, ત્યાં શીટ ફાટી શકે.', bad.size));
  if (out) warn.push(T('{0} સ્ટોન શીટની બહાર છે.', out));
  if (cutOut) warn.push(T('કટ લાઇન શીટની બહાર જાય છે.'));
  const hidden = doc.objects.length - shown().length;
  if (hidden) warn.push(T('{0} છુપાવેલી ડિઝાઇન ફાઇલમાં નહીં આવે.', hidden));
  $('exInfo').textContent = T('{0} સ્ટોન, {1} સાઇઝ/રંગ, {2} કટ લાઇન. શીટ {3} × {4} mm.', stones.length, groupStones(stones).length, cuts.length, doc.sheet.w, doc.sheet.h);
  $('exWarn').textContent = warn.join(' ');
  $('exportBox').showModal();
};
$('exGo').onclick = () => busy('DXF ફાઇલ બને છે…', () => {
  const stones = allStones(), cuts = cutLines(), border = $('exBorder').checked;
  const dxf = (list, lines) => E.toDXF(list, doc.holes, doc.sheet, { border, cuts: lines });
  if (document.querySelector('[name=exKind]:checked').value === 'one') {
    download(dxf(stones, cuts), `stone_${stamp()}_mm.dxf`, 'application/dxf');
  } else { // every file keeps the same sheet position, so the templates line up
    const files = groupStones(stones).map((g) => [`${g.size}_${g.color}_${g.list.length}pcs_mm.dxf`, dxf(g.list, [])]);
    if (cuts.length) files.push(['cut_lines_mm.dxf', dxf([], cuts)]);
    files.push(['design.json', JSON.stringify(doc)]);
    download(E.zip(files), `stone_${stamp()}.zip`, 'application/zip');
  }
  $('exportBox').close();
  toast('ફાઇલ Downloads માં આવી. કટર સોફ્ટવેરમાં યુનિટ mm રાખો.');
});

// ---------- Garment preview ----------

(() => {
  const c = $('mockCanvas'), g = c.getContext('2d');
  let photo = null;
  const SHIRT = new Path2D('M360 70C400 125 600 125 640 70L760 110L960 300L840 420L765 355L770 930C600 950 400 950 230 930L235 355L160 420L40 300L240 110Z');

  function paint() {
    const W = c.width, H = c.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#d9dce1'; g.fillRect(0, 0, W, H);
    if (photo) {
      const k = Math.min(W / photo.width, H / photo.height);
      g.drawImage(photo, (W - photo.width * k) / 2, (H - photo.height * k) / 2, photo.width * k, photo.height * k);
    } else {
      g.fillStyle = $('mockColor').value; g.fill(SHIRT);
      g.save(); g.clip(SHIRT);
      for (const [x0, x1, a] of [[230, 380, 0.28], [770, 620, 0.28]]) {
        const s = g.createLinearGradient(x0, 0, x1, 0);
        s.addColorStop(0, `rgba(0,0,0,${a})`); s.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = s; g.fillRect(0, 0, W, H);
      }
      const s = g.createRadialGradient(440, 330, 20, 500, 480, 420);
      s.addColorStop(0, 'rgba(255,255,255,.13)'); s.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = s; g.fillRect(0, 0, W, H);
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke(SHIRT);
      g.beginPath(); g.moveTo(345, 78); g.bezierCurveTo(390, 155, 610, 155, 655, 78); g.strokeStyle = 'rgba(128,128,128,.6)'; g.lineWidth = 4; g.stroke();
    }
    const stones = allStones();
    if (!stones.length) return;
    const b = E.bounds([{ pts: stones }]);
    // The drawn shirt is 535 px across the chest, about 520 mm for a medium; a photo has no known scale.
    const k = (photo ? W * 0.35 / Math.max(b.w, b.h, 1) : 535 / 520) * $('mockSize').value / 100;
    g.translate(W * $('mockX').value / 100, H * $('mockY').value / 100); g.scale(k, k);
    g.translate(-(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2);
    drawGems(g, stones);
    $('mockNote').textContent = T(photo ? 'ફોટા પર કદ અંદાજે ગોઠવો.' : 'કદ 100 પર હોય ત્યારે M સાઇઝ ટી-શર્ટ સામે અંદાજે સાચું માપ.');
  }

  $('mockup').onclick = () => {
    if (!allStones().length) return toast('પહેલાં કોઈ ડિઝાઇન ઉમેરો.');
    $('mockBox').showModal(); paint();
  };
  $('mockBox').addEventListener('input', paint);
  $('mockShirt').onclick = () => { photo = null; $('mockSize').value = 100; paint(); };
  $('mockPhoto').onclick = () => pickFile('image/*', async (f) => {
    try { photo = await createImageBitmap(f); } catch (e) { return toast('આ ફોટો ખૂલ્યો નહીં.'); }
    $('mockSize').value = 100; paint();
  }, true);
  $('mockSave').onclick = () => busy('ફોટો બને છે…', () => new Promise((done) => c.toBlob((blob) => { download(blob, `preview_${stamp()}.png`, 'image/png'); done(); })));
})();

// ---------- Work order ----------

(() => {
  const KEY = 'stone-prices'; // prices belong to the shop, not to one design
  let prices = {};
  try { prices = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* start empty */ }
  const num = (id, min = 0) => Math.max(min, parseFloat($(id).value) || 0);
  const money = (v) => '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 });

  function calc() {
    const qty = Math.floor(num('orQty', 1)), extra = num('orExtra') / 100;
    const rows = groupStones(allStones()).map((g) => {
      const need = Math.ceil(g.list.length * qty * (1 + extra) - 1e-9);
      return { ...g, one: g.list.length, need, cost: need * (+prices[g.size] || 0) / 1000 };
    });
    const stones = rows.reduce((t, r) => t + r.cost, 0), labour = num('orLabour') * qty;
    return { qty, rows, stones, labour, total: stones + labour };
  }
  function show() {
    const r = calc();
    $('orTotal').textContent = T('કુલ સ્ટોન: {0} · સ્ટોન ખર્ચ: {1} · મજૂરી: {2} · કુલ: {3} (પીસ દીઠ {4})',
      r.rows.reduce((t, k) => t + k.need, 0).toLocaleString('en-IN'), money(r.stones), money(r.labour), money(r.total), money(r.total / r.qty));
  }
  $('order').onclick = () => {
    if (!allStones().length) return toast('પહેલાં કોઈ ડિઝાઇન ઉમેરો.');
    const used = [...new Set(groupStones(allStones()).map((g) => g.size))];
    $('orPrices').replaceChildren(...used.map((k) => {
      const i = el('input', { type: 'number', min: 0, step: 1, value: prices[k] || '' });
      i.oninput = () => {
        prices[k] = Math.max(0, parseFloat(i.value) || 0);
        try { localStorage.setItem(KEY, JSON.stringify(prices)); } catch (e) { /* not essential */ }
      };
      return el('label', {}, k, i);
    }));
    show(); $('orderBox').showModal();
  };
  $('orderBox').addEventListener('input', show);

  function picture() {
    const stones = allStones(), b = E.bounds([{ pts: stones }]), pad = 8, c = document.createElement('canvas');
    const k = Math.min(1400 / (b.w + 2 * pad), 1000 / (b.h + 2 * pad), 12);
    c.width = Math.ceil((b.w + 2 * pad) * k); c.height = Math.ceil((b.h + 2 * pad) * k);
    const g = c.getContext('2d');
    g.fillStyle = '#23272f'; g.fillRect(0, 0, c.width, c.height);
    g.scale(k, k); g.translate(pad - b.x0, pad - b.y0);
    drawGems(g, stones);
    return { src: c.toDataURL('image/png'), b };
  }
  $('orPrint').onclick = () => busy('કામની શીટ બને છે…', async () => {
    const r = calc(), { src, b } = picture(), img = el('img', { src, alt: '' });
    const table = el('table', {}, el('tr', {}, ...['સાઇઝ', 'રંગ', 'એક પીસમાં', 'કુલ જોઈશે', 'ખર્ચ'].map((t) => el('th', { textContent: t }))));
    for (const k of r.rows) {
      const dot = el('span', { className: 'dot' });
      dot.style.background = COLOR[k.color].hex;
      table.append(el('tr', {}, el('td', { textContent: k.size }), el('td', {}, dot, COLOR[k.color].name), ...[k.one, k.need, money(k.cost)].map((t) => el('td', { textContent: t }))));
    }
    $('printSheet').replaceChildren(
      el('h1', {}, document.createTextNode($('orName').value.trim() || T('સ્ટોન ડિઝાઇન'))),
      el('div', { textContent: T('{0} · {1} પીસ · ડિઝાઇન {2} × {3} mm · શીટ {4} × {5} mm', new Date().toLocaleDateString('en-IN'), r.qty, b.w.toFixed(0), b.h.toFixed(0), doc.sheet.w, doc.sheet.h) }),
      img, table, el('p', { textContent: T('સ્ટોન {0} + મજૂરી {1} = કુલ {2}', money(r.stones), money(r.labour), money(r.total)) }));
    await img.decode();
    $('orderBox').close();
  }).then(() => print());
})();

// ---------- Photo under the sheet, to trace by hand ----------

$('importRef').onclick = () => pickFile('image/*', async (f) => {
  let bmp;
  try { bmp = await createImageBitmap(f); } catch (e) { return toast('આ ફોટો ખૂલ્યો નહીં.'); }
  const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const scale = 0.9 * Math.min(doc.sheet.w / c.width, doc.sheet.h / c.height);
  commit({ ...doc, ref: { src: c.toDataURL('image/jpeg', 0.8), w: c.width, h: c.height, k: scale, opacity: 0.4 } });
  setTool('draw');
  toast('ફોટા ઉપર માઉસથી દોરો. ફોટો DXF માં જશે નહીં.');
}, true);
$('refOpacity').onchange = (e) => commit({ ...doc, ref: { ...doc.ref, opacity: e.target.value / 100 } });
$('refW').onchange = (e) => {
  const v = parseFloat(e.target.value);
  if (v >= 10) commit({ ...doc, ref: { ...doc.ref, k: Math.min(5000, v) / doc.ref.w } }); else refreshPanels();
};
$('refRemove').onclick = () => { const { ref, ...rest } = doc; commit(rest); };

// ---------- Guide ----------

// The PDFs are kept inside scripts, loaded only when asked for: a plain link to a PDF opens instead of
// downloading when the tool runs from a file (.bat). Built by `npm run guide`.
$('guide').onclick = () => busy('ગાઇડ આવે છે…', async () => {
  const key = 'GUIDE_' + LANG;
  if (!window[key]) {
    await new Promise((done) => {
      const s = document.createElement('script');
      s.src = `guide-${LANG}.js`; s.onload = s.onerror = done;
      document.head.append(s);
    });
  }
  if (!window[key]) return toast('ગાઇડ ખૂલી નહીં. પેજ રિફ્રેશ કરીને ફરી કરો.');
  const bytes = Uint8Array.from(atob(window[key]), (c) => c.charCodeAt(0));
  download(bytes, `Stone-Designer-Guide-${LANG}.pdf`, 'application/pdf');
  toast('ગાઇડ Downloads માં આવી.');
});

window.STONE_READY = true; // checked in compat.js
$('busy').hidden = true; // it shows "opening" until here
