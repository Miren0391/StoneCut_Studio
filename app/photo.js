'use strict';
// Photo dialog: turns a picture into contours (and stone colours) and shows the real stones before adding.
(() => {
  // The screen shows black stones as grey so they stay visible; match photos against true black.
  const PALETTE = COLORS.map(([id, , hex]) => {
    const h = id === 'black' ? '#14161a' : hex;
    return [id, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))];
  });
  let pic = null, result = null, timer;

  function pixels(max) {
    const k = Math.min(1, max / Math.max(pic.bmp.width, pic.bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(pic.bmp.width * k)); c.height = Math.max(1, Math.round(pic.bmp.height * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(pic.bmp, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, rgba: g.getImageData(0, 0, c.width, c.height).data };
  }

  async function open(file, name) {
    try { pic = { bmp: await createImageBitmap(file), name }; }
    catch (e) { return toast('આ ફોટો ખૂલ્યો નહીં. JPG, PNG અથવા WebP ફોટો વાપરો.'); }
    pic.big = pixels(900); pic.small = pixels(480);

    // Transparent areas become the opposite of the subject, so white logos work too.
    const { rgba } = pic.big, n = rgba.length / 4;
    let sum = 0, solid = 0, colourful = 0;
    for (let i = 0; i < n; i++) if (rgba[i * 4 + 3] > 127) {
      const [r, g, b] = [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]];
      sum += E.luminance(r, g, b); solid++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 60) colourful++;
    }
    const clear = solid < n * 0.98, light = sum / solid > 127, under = light ? 0 : 255;
    pic.lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rgba[i * 4 + 3] / 255;
      pic.lum[i] = E.luminance(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) * a + under * (1 - a);
    }
    $('phLevel').value = E.autoThreshold(pic.lum);
    $('phInvert').checked = clear && light;
    $('phMode').value = colourful > n * 0.08 ? 'color' : 'single';
    $('phFill').value = $('phMode').value === 'color' ? 'fill' : 'both';
    $('phWidth').value = Math.round(Math.min(doc.sheet.w, doc.sheet.h * pic.bmp.width / pic.bmp.height) * 0.8);
    $('phSize').value = 'SS6';
    paint($('phOrig'), (g, W, H) => {
      const k = Math.min(W / pic.bmp.width, H / pic.bmp.height), w = pic.bmp.width * k, h = pic.bmp.height * k;
      g.drawImage(pic.bmp, (W - w) / 2, (H - h) / 2, w, h);
    });
    $('photo').showModal();
    build();
  }

  function paint(c, fn) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    fn(g, c.width, c.height);
  }

  function build() {
    const colour = $('phMode').value === 'color', smooth = +$('phSmooth').value;
    for (const d of document.querySelectorAll('[data-for]')) d.hidden = d.dataset.for !== $('phMode').value;
    $('phTol').disabled = !$('phCut').checked;
    const width = Math.min(3000, Math.max(10, parseFloat($('phWidth').value) || 100));
    const size = $('phSize').value;
    let contours, image, src;
    if (colour) {
      src = pic.small;
      const mask = E.foreground(src.rgba, src.w, src.h, $('phCut').checked ? +$('phTol').value : 0);
      contours = E.traceBitmap(E.blur(mask.map((v) => v * 255), src.w, src.h, smooth), src.w, src.h);
      image = { w: src.w, h: src.h, ...E.reduceColors(src.rgba, mask, PALETTE, +$('phColors').value) };
    } else {
      src = pic.big;
      const inv = $('phInvert').checked, level = +$('phLevel').value;
      const v = E.blur(pic.lum, src.w, src.h, smooth).map((x) => (inv ? x : 255 - x));
      contours = E.traceBitmap(v, src.w, src.h, inv ? level : 255 - level);
    }
    result = null;
    $('phPrev').classList.remove('working');
    if (contours.length) {
      // Specks smaller than a stone only add noise. The width refers to what is left after that.
      const big = contours.reduce((m, c) => Math.max(m, E.area(c)), 0);
      contours = contours.filter((c) => E.area(c) > big * 1e-4);
      let k = width / E.bounds(contours).w;
      const hole = doc.holes[size];
      contours = contours.filter((c) => E.area(c) * k * k > hole * hole * 0.5).map((c) => E.simplify(c, 0.35));
      if (contours.length) {
        const b = E.bounds(contours);
        k = width / b.w;
        const extra = { mode: $('phFill').value, size, fillSize: size, gap: 0.5, pattern: 'hex', color: 'crystal', fillColor: 'crystal', ...(image && { image }) };
        const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
        const o = regenerate({
          ...extra, ...(image && { image: { ...image, ox: cx, oy: cy } }), bw: b.w, bh: b.h, w: width, h: b.h * k, rot: 0,
          contours: contours.map((c) => ({ closed: true, pts: c.pts.map((p) => ({ x: p.x - cx, y: p.y - cy })) })),
        });
        if (o.stones.length || o.mode === 'cut') result = { contours, k, extra, o };
      }
    }
    $('phAdd').disabled = !result;
    $('phInfo').textContent = result
      ? T('{0} સ્ટોન, {1} × {2} mm', result.o.stones.length, Math.round(width), Math.round(result.o.h)) + (result.o.h > doc.sheet.h || width > doc.sheet.w ? '. ' + T('શીટથી મોટું છે, પહોળાઈ ઘટાડો.') : '')
      : T('કંઈ મળ્યું નહીં. ઉપરના સ્લાઇડર બદલી જુઓ.');
    paint($('phPrev'), (g, W, H) => {
      if (!result) return;
      const { o } = result, s = Math.min((W - 16) / o.w, (H - 16) / o.h);
      g.translate(W / 2, H / 2); g.scale(s, s);
      for (const p of o.stones) { g.beginPath(); g.arc(p.x, p.y, E.STONES[p.size] / 2, 0, 7); g.fillStyle = COLOR[p.color].hex; g.fill(); }
      if (o.mode === 'cut') {
        g.beginPath();
        for (const c of shaped(o)) { c.pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); }
        g.strokeStyle = '#ffa94d'; g.lineWidth = 1.5 / s; g.stroke();
      }
    });
  }

  $('phSize').append(...sizes.map(([v, t]) => el('option', { value: v, textContent: t })));
  $('photo').addEventListener('input', () => {
    $('phPrev').classList.add('working');
    clearTimeout(timer); timer = setTimeout(build, 120);
  });
  $('phCancel').onclick = () => $('photo').close();
  $('phAdd').onclick = () => busy('સ્ટોન ગોઠવાય છે…', () => {
    clearTimeout(timer); build(); // a change made just before the click must count
    if (!result) return;
    const { contours, k, extra } = result;
    $('photo').close();
    addObject(pic.name, contours, k, extra);
  });
  $('importPhoto').onclick = () => pickFile('image/png,image/jpeg,image/webp,image/bmp,image/gif', open, true);
  window.openPhoto = open;
})();
