'use strict';
// Icons, the start card and the quick buttons. Nothing here touches the design format.

const ICONS = { // 24 x 24, drawn with lines
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  select: 'M5 3l14 8-6 2-3 6z', draw: 'M4 20c5 0 2-7 7-7M14 13l-3-3 7-7 3 3zM11 13l3 0', edit: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3', add: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v8M8 12h8',
  export: 'M12 3v12M7 10l5 5 5-5M4 20h16', menu: 'M4 6h16M4 12h16M4 18h16',
  guide: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', sparkle: 'M12 3l2.2 6.8L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
  mockup: 'M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-7 2-8 0z', order: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  importPhoto: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', importSvg: 'M5 19 19 5M3 17h4v4H3zM17 3h4v4h-4z', importRef: 'M4 4h12v12H4zM8 20h12V8',
  addText: 'M5 6V4h14v2M12 4v16M9 20h6', left: 'M12 5v14M5 12h14', right: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  qCopy: 'M8 8h12v12H8zM4 16V4h12', qCentre: 'M12 3v18M3 12h18M8 8h8v8H8z', qFlip: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z', qDelete: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  close: 'M6 6l12 12M18 6 6 18',
  wShape: 'M12 20C2 13 4 5 8.500 5 11 5 12 8 12 8s1-3 3.500-3C20 5 22 13 12 20z', wText: 'M5 6V4h14v2M12 4v16M9 20h6', wPhoto: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', wSample: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
};
function addIcon(button, name) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICONS[name]);
  svg.appendChild(p); button.insertBefore(svg, button.firstChild);
}
for (const id in ICONS) if ($(id) && $(id).tagName === 'BUTTON') addIcon($(id), id);
for (const b of document.querySelectorAll('.close')) addIcon(b, 'close');
for (const b of $('tools').children) addIcon(b, b.dataset.tool);
for (const b of $('tabs').children) addIcon(b, b.dataset.side);

// Makes buttons sink under a finger on iPhones, which otherwise ignore :active.
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------- Quick buttons over the selected design ----------

$('qCopy').onclick = duplicate;
$('qDelete').onclick = removeSelection;
$('qCentre').onclick = () => { const o = selected(); if (o) commit(replaceObj({ ...o, x: doc.sheet.w / 2, y: doc.sheet.h / 2 })); };
$('qFlip').onclick = () => { const o = selected(); if (o) commit(replaceObj(regenerate(mirror(o, 'x')))); };

// ---------- Start card, only on an empty sheet ----------

function closeWelcome() { welcomeClosed = true; refreshPanels(); }
// Leads to the right place on the left panel and makes it blink, so the eye follows.
function pointTo(el) {
  closeWelcome(); showSheet('left');
  el.scrollIntoView({ block: 'center' });
  el.classList.remove('look'); void el.offsetWidth; el.classList.add('look');
}
$('welcomeClose').onclick = closeWelcome;
$('wShape').onclick = () => pointTo($('shapes'));
$('wText').onclick = () => { pointTo($('text')); $('text').focus({ preventScroll: true }); };
$('wPhoto').onclick = () => $('importPhoto').click();
$('wSample').onclick = () => busy('નમૂનો બને છે…', () => {
  const W = doc.sheet.w, H = doc.sheet.h, u = Math.min(W, H) / 300, look = { gap: 0.5, pattern: 'hex', fillSize: 'SS6' };
  const at = (name, scale, x, y, more) => makeObject(name, E.parsePath(SHAPES[name]), scale * u, { ...look, x: W / 2 + x * u, y: H / 2 + y * u, ...more });
  addObjects([
    at('કેરી', 0.85, -88, 62, { mode: 'both', size: 'SS6', color: 'gold', fillColor: 'teal' }),
    mirror(at('કેરી', 0.85, 88, 62, { mode: 'both', size: 'SS6', color: 'gold', fillColor: 'teal' }), 'x'),
    at('ફૂલ', 0.5, 0, 66, { mode: 'both', size: 'SS6', color: 'yellow', fillColor: 'magenta' }),
    at('તાજ', 1.3, 0, -62, { mode: 'both', size: 'SS10', color: 'gold', fillColor: 'red' }),
  ]);
  setTool('select');
  toast('નમૂનો તૈયાર છે. રંગ, માપ કે લખાણ બદલી જુઓ.');
});

afterRefresh.push(() => {
  const o = selected();
  $('quick').hidden = !(tool === 'select' && o && !o.locked && !o.hidden);
  const empty = doc.objects.length === 0 && tool === 'select' && !doc.ref && !welcomeClosed;
  if (empty && $('welcome').hidden && !autoFit) fit(); // the sheet belongs in the middle, behind the card
  $('welcome').hidden = !empty;
  document.body.classList.toggle('empty', empty);
});
for (const f of afterRefresh) f();

// Gets the colour buttons ready while nothing else is going on.
COLORS.forEach(([id], i) => setTimeout(() => gemURL(id), 1200 + 40 * i));

// ---------- Closing ----------

for (const b of document.querySelectorAll('.sheetClose')) b.onclick = () => showSheet('');
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('cancel', (e) => { if (busyNow) e.preventDefault(); });
  // A press that starts and ends outside the window closes it; not for the photo window, whose settings would be lost.
  let outside = false;
  const isOut = (e) => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  d.addEventListener('mousedown', (e) => { outside = isOut(e); });
  d.addEventListener('click', (e) => { if (outside && isOut(e) && d.id !== 'photo' && !busyNow) d.close(); });
}
addEventListener('keydown', (e) => { // browsers with built-in windows do this themselves
  const open = document.querySelector('dialog.shim[open]');
  if (open && e.key === 'Escape') open.close();
});
