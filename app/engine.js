// Geometry, stone placement and DXF output. No DOM access, so it also runs under Node for tests.
// All units are millimetres; y grows downwards (screen), and is flipped only when writing DXF.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Nominal stone diameters. Real stones vary by brand, so hole size is a user setting.
  const STONES = { SS6: 2.0, SS8: 2.4, SS10: 2.8, SS12: 3.1, SS16: 3.9, SS20: 4.7, SS30: 6.4 };
  const MIN_BRIDGE = 0.1; // below this much material between two holes the template tears

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function bounds(contours) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of contours) for (const p of c.pts) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }

  // ---------- SVG path data -> polylines ----------

  function parsePath(d, tol = 0.02) {
    const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
    const argCount = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
    const out = [];
    let i = 0, cmd = '', cur = { x: 0, y: 0 }, start = cur, pts = null, ctrl = null, prev = '';

    // Arc flags may be written without separators ("a1 1 0 01.5.5"), so read them digit by digit.
    const num = () => {
      const t = tokens[i++];
      if (t === undefined || /^[a-zA-Z]$/.test(t)) throw new Error('bad path data');
      return parseFloat(t);
    };
    const flag = () => {
      const t = tokens[i];
      if (t === undefined || !/^[01]/.test(t)) throw new Error('bad arc flag');
      if (t.length > 1) tokens[i] = t.slice(1); else i++;
      return t[0] === '1';
    };
    const finish = (closed) => {
      if (pts && pts.length > 1) out.push({ pts, closed });
      pts = null;
    };
    const add = (p) => { if (!pts) pts = [cur]; pts.push(p); cur = p; };
    const curve = (f, size) => {
      const n = Math.max(4, Math.min(400, Math.ceil(Math.sqrt(size / (8 * tol)) * 2)));
      for (let k = 1; k <= n; k++) add(f(k / n));
    };
    const cubic = (a, b, c, e) => {
      const size = dist(a, b) + dist(b, c) + dist(c, e);
      curve((t) => {
        const u = 1 - t;
        return {
          x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * e.x,
          y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * e.y,
        };
      }, size);
    };

    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) {
        cmd = tokens[i++];
        if (!(cmd.toUpperCase() in argCount)) throw new Error('unknown path command ' + cmd);
      } else if (!cmd || cmd === 'z' || cmd === 'Z') throw new Error('bad path data');
      const C = cmd.toUpperCase(), rel = cmd !== C;
      const ox = rel ? cur.x : 0, oy = rel ? cur.y : 0;
      const pt = () => { const x = num(); const y = num(); return { x: x + ox, y: y + oy }; };
      let nextCtrl = null;
      if (C === 'Z') { finish(true); cur = start; }
      else if (C === 'M') {
        finish(false); cur = pt(); start = cur;
        cmd = rel ? 'l' : 'L'; // further pairs are implicit line-tos
      }
      else if (C === 'L') add(pt());
      else if (C === 'H') add({ x: num() + ox, y: cur.y });
      else if (C === 'V') add({ x: cur.x, y: num() + oy });
      else if (C === 'C' || C === 'S') {
        const a = cur;
        const b = C === 'C' ? pt() : ('CS'.includes(prev) && ctrl ? { x: 2 * cur.x - ctrl.x, y: 2 * cur.y - ctrl.y } : cur);
        const c = pt(), e = pt();
        cubic(a, b, c, e); nextCtrl = c;
      } else if (C === 'Q' || C === 'T') {
        const a = cur;
        const q = C === 'Q' ? pt() : ('QT'.includes(prev) && ctrl ? { x: 2 * cur.x - ctrl.x, y: 2 * cur.y - ctrl.y } : cur);
        const e = pt();
        cubic(a, { x: a.x + 2 / 3 * (q.x - a.x), y: a.y + 2 / 3 * (q.y - a.y) },
          { x: e.x + 2 / 3 * (q.x - e.x), y: e.y + 2 / 3 * (q.y - e.y) }, e);
        nextCtrl = q;
      } else if (C === 'A') {
        const rx = Math.abs(num()), ry = Math.abs(num()), phi = num() * Math.PI / 180;
        const large = flag(), sweep = flag(), e = pt();
        arc(cur, e, rx, ry, phi, large, sweep, curve, add);
      }
      ctrl = nextCtrl; prev = C;
    }
    finish(false);
    return out;
  }

  // SVG spec appendix B.2.4: endpoint to centre parameterisation.
  function arc(a, e, rx, ry, phi, large, sweep, curve, add) {
    if (!rx || !ry || dist(a, e) === 0) { add(e); return; }
    const cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (a.x - e.x) / 2, dy = (a.y - e.y) / 2;
    const x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
    const cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx;
    const cx = cos * cx1 - sin * cy1 + (a.x + e.x) / 2, cy = sin * cx1 + cos * cy1 + (a.y + e.y) / 2;
    const t1 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx);
    let dt = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t1;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    curve((t) => {
      if (t === 1) return e;
      const q = t1 + dt * t, u = rx * Math.cos(q), v = ry * Math.sin(q);
      return { x: cx + cos * u - sin * v, y: cy + sin * u + cos * v };
    }, Math.abs(dt) * Math.max(rx, ry) * 4);
  }

  // ---------- Bitmap -> polylines (used for text, so every installed font and script works) ----------

  // Marching squares with interpolation on the anti-aliased edge, which gives sub-pixel accuracy.
  function traceBitmap(val, W, H, level = 127.5) {
    const next = new Map();
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : val[y * W + x]);
    const S = W + 2; // the grid is padded by one cell so shapes touching the border still close
    const hEdge = (x, y) => 2 * ((y + 1) * S + x + 1);
    const vEdge = (x, y) => 2 * ((y + 1) * S + x + 1) + 1;
    for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
      const k = (at(x, y) > level ? 8 : 0) | (at(x + 1, y) > level ? 4 : 0) |
        (at(x + 1, y + 1) > level ? 2 : 0) | (at(x, y + 1) > level ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const T = hEdge(x, y), B = hEdge(x, y + 1), L = vEdge(x, y), R = vEdge(x + 1, y);
      // Directed so that the inside is always on the same side; each edge starts one segment.
      switch (k) {
        case 1: next.set(L, B); break;
        case 2: next.set(B, R); break;
        case 3: next.set(L, R); break;
        case 4: next.set(R, T); break;
        case 5: next.set(L, B); next.set(R, T); break;
        case 6: next.set(B, T); break;
        case 7: next.set(L, T); break;
        case 8: next.set(T, L); break;
        case 9: next.set(T, B); break;
        case 10: next.set(T, L); next.set(B, R); break;
        case 11: next.set(T, R); break;
        case 12: next.set(R, L); break;
        case 13: next.set(R, B); break;
        case 14: next.set(B, L); break;
      }
    }
    const point = (id) => {
      const n = id >> 1, x = (n % S) - 1, y = Math.floor(n / S) - 1;
      const a = at(x, y), b = id & 1 ? at(x, y + 1) : at(x + 1, y);
      const t = (level - a) / (b - a);
      return id & 1 ? { x, y: y + t } : { x: x + t, y };
    };
    const out = [];
    while (next.size) {
      const first = next.keys().next().value;
      const pts = [];
      let id = first;
      while (next.has(id)) { pts.push(point(id)); const n = next.get(id); next.delete(id); id = n; }
      if (pts.length > 3) out.push({ pts, closed: true });
    }
    return out;
  }

  function simplify(c, tol) {
    const pts = c.closed ? c.pts.concat([c.pts[0]]) : c.pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    let split = 0;
    if (c.closed) { // a closed loop needs a second fixed point
      for (let i = 1; i < pts.length; i++) if (dist(pts[0], pts[i]) > dist(pts[0], pts[split])) split = i;
      keep[split] = 1;
    }
    const stack = split ? [[0, split], [split, pts.length - 1]] : [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let worst = tol, idx = -1;
      for (let i = a + 1; i < b; i++) {
        const d = segDist(pts[i], pts[a], pts[b]);
        if (d > worst) { worst = d; idx = i; }
      }
      if (idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
    }
    const res = pts.filter((_, i) => keep[i]);
    if (c.closed) res.pop();
    return { pts: res, closed: c.closed };
  }

  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }

  // ---------- Photos ----------

  const luminance = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

  // Otsu's method: the brightness that best separates dark from light.
  function autoThreshold(lum) {
    const hist = new Float64Array(256);
    let sum = 0;
    for (const v of lum) { hist[Math.round(v)]++; sum += Math.round(v); }
    let n0 = 0, s0 = 0, best = -1, first = 128, last = 128;
    for (let t = 0; t < 255; t++) {
      n0 += hist[t]; s0 += t * hist[t];
      const n1 = lum.length - n0;
      if (!n0 || !n1) continue;
      const score = n0 * n1 * (s0 / n0 - (sum - s0) / n1) ** 2;
      if (score > best * (1 + 1e-9)) { best = score; first = last = t; }
      else if (score >= best * (1 - 1e-9)) last = t;
    }
    return (first + last + 1) / 2; // the middle of the gap when there is nothing in between
  }

  function blur(val, W, H, radius) {
    let src = Float32Array.from(val);
    if (radius < 1) return src;
    const pass = (from, n, lines, stepIn, stepLine) => {
      const to = new Float32Array(from.length);
      for (let l = 0; l < lines; l++) {
        const at = (i) => from[l * stepLine + Math.max(0, Math.min(n - 1, i)) * stepIn];
        let sum = 0;
        for (let i = -radius; i <= radius; i++) sum += at(i);
        for (let i = 0; i < n; i++) { to[l * stepLine + i * stepIn] = sum / (2 * radius + 1); sum += at(i + radius + 1) - at(i - radius); }
      }
      return to;
    };
    for (let k = 0; k < 2; k++) { src = pass(src, W, H, 1, W); src = pass(src, H, W, W, 1); }
    return src;
  }

  // Redmean: a cheap colour distance that is much closer to the eye than plain RGB. Range 0..~765.
  function colorDist(a, b) {
    const m = (a[0] + b[0]) / 2, r = a[0] - b[0], g = a[1] - b[1], c = a[2] - b[2];
    return Math.sqrt((2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * c * c);
  }

  // 1 = keep. Transparent pixels go, and so does everything reachable from the edge of the picture
  // that looks like the edge. Similar colours inside the subject are kept.
  function foreground(rgba, W, H, tolerance) {
    const mask = new Uint8Array(W * H).fill(1);
    for (let i = 0; i < mask.length; i++) if (rgba[i * 4 + 3] < 128) mask[i] = 0;
    if (!(tolerance > 0)) return mask;
    const edge = [];
    for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1);
    const solid = edge.filter((i) => mask[i]);
    if (solid.length < edge.length / 2) return mask; // already cut out
    const ref = [0, 1, 2].map((c) => solid.map((i) => rgba[i * 4 + c]).sort((a, b) => a - b)[solid.length >> 1]);
    const like = (i) => mask[i] && colorDist([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]], ref) < tolerance;
    const stack = [];
    for (const i of solid) if (like(i)) { mask[i] = 0; stack.push(i); }
    while (stack.length) {
      const i = stack.pop(), x = i % W;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j >= 0 && j < mask.length && like(j)) { mask[j] = 0; stack.push(j); }
      }
    }
    return mask;
  }

  // OKLab: equal distances look equally different to the eye, so muted tones find the right stone.
  function oklab([r, g, b]) {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const R = f(r), G = f(g), B = f(b);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }

  // Maps every kept pixel to one of at most `max` stone colours. palette: [[id, [r,g,b]], ...]
  function reduceColors(rgba, mask, palette, max) {
    // Work on groups of nearly equal colours instead of single pixels.
    const bins = new Map(), key = (i) => (rgba[i * 4] >> 3) << 10 | (rgba[i * 4 + 1] >> 3) << 5 | rgba[i * 4 + 2] >> 3;
    for (let i = 0; i < mask.length; i++) if (mask[i]) {
      const k = key(i);
      let b = bins.get(k);
      if (!b) bins.set(k, b = { n: 0, sum: [0, 0, 0] });
      b.n++;
      for (let c = 0; c < 3; c++) b.sum[c] += rgba[i * 4 + c];
    }
    const labs = palette.map((p) => oklab(p[1]));
    for (const b of bins.values()) {
      const q = oklab(b.sum.map((v) => v / b.n));
      b.d = labs.map((l) => (l[0] - q[0]) ** 2 + (l[1] - q[1]) ** 2 + (l[2] - q[2]) ** 2);
    }
    const nearest = (b, set) => set.reduce((m, k) => (b.d[k] < b.d[m] ? k : m), set[0]);
    const all = palette.map((_, k) => k);
    let used = [...new Set([...bins.values()].map((b) => nearest(b, all)))];
    // Drop the colour that is missed least, so a small but distinct accent outlives a near duplicate.
    while (used.length > max) {
      let best = Infinity, drop = 0;
      for (const k of used) {
        const rest = used.filter((u) => u !== k);
        let cost = 0;
        for (const b of bins.values()) if (nearest(b, used) === k) cost += b.n * (b.d[nearest(b, rest)] - b.d[k]);
        if (cost < best) { best = cost; drop = k; }
      }
      used = used.filter((u) => u !== drop);
    }
    const count = new Map(used.map((k) => [k, 0]));
    for (const b of bins.values()) { b.k = nearest(b, used); count.set(b.k, count.get(b.k) + b.n); }
    used.sort((a, b) => count.get(b) - count.get(a));
    for (const b of bins.values()) b.ch = used.indexOf(b.k).toString(36);
    let data = '';
    for (let i = 0; i < mask.length; i++) data += mask[i] ? bins.get(key(i)).ch : '.';
    return { colors: used.map((k) => palette[k][0]), data };
  }

  // Gives each stone the commonest picture colour under it. img: {w,h,ox,oy,data,colors}
  // o: {w,h,bw,bh,rot}, the same size and angle that the outline was drawn with.
  function colorFromImage(stones, img, o) {
    const a = -(o.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const kx = o.bw / o.w, ky = o.bh / o.h;
    return stones.map((p) => {
      const cx = (p.x * c - p.y * s) * kx + img.ox, cy = (p.x * s + p.y * c) * ky + img.oy;
      let r = Math.max(1, STONES[p.size] / 2 * Math.max(kx, ky));
      for (let tries = 0; tries < 5; tries++, r *= 2) { // look wider when only background is below
        const votes = new Map();
        for (let y = Math.ceil(cy - r); y <= cy + r; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
          if (x < 0 || y < 0 || x >= img.w || y >= img.h || Math.hypot(x - cx, y - cy) > r) continue;
          const v = img.data[y * img.w + x];
          if (v !== '.') votes.set(v, (votes.get(v) || 0) + 1);
        }
        if (votes.size) {
          const top = [...votes].reduce((m, v) => (v[1] > m[1] ? v : m))[0];
          return { ...p, color: img.colors[parseInt(top, 36)] };
        }
      }
      return p;
    });
  }

  function area(c) {
    let a = 0;
    c.pts.forEach((p, i) => { const q = c.pts[(i + 1) % c.pts.length]; a += p.x * q.y - q.x * p.y; });
    return Math.abs(a / 2);
  }

  // ---------- Placement ----------

  // Spatial hash that refuses stones closer than the required gap.
  class StoneSet {
    constructor(holes, gap) {
      this.holes = holes; this.gap = gap; this.items = [];
      this.cell = Math.max(...Object.values(holes)) + Math.max(gap, 0);
      this.map = new Map();
    }
    near(x, y, size) {
      const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell), hits = [];
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
        for (const s of this.map.get(i + ',' + j) || []) {
          const need = (this.holes[size] + this.holes[s.size]) / 2 + this.gap;
          if (Math.hypot(s.x - x, s.y - y) < need - 1e-6) hits.push(s);
        }
      }
      return hits;
    }
    force(s) {
      const k = Math.floor(s.x / this.cell) + ',' + Math.floor(s.y / this.cell);
      if (!this.map.has(k)) this.map.set(k, []);
      this.map.get(k).push(s);
      this.items.push(s);
    }
    tryAdd(s) {
      if (this.near(s.x, s.y, s.size).length) return false;
      this.force(s);
      return true;
    }
  }

  function measure(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    return cum;
  }

  function pointAt(pts, cum, s) {
    let lo = 0, hi = cum.length - 1;
    if (s <= 0) return pts[0];
    if (s >= cum[hi]) return pts[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const t = (s - cum[lo]) / (cum[hi] - cum[lo]);
    return { x: pts[lo].x + t * (pts[hi].x - pts[lo].x), y: pts[lo].y + t * (pts[hi].y - pts[lo].y) };
  }

  function subPath(pts, cum, a, b) {
    const out = [pointAt(pts, cum, a)];
    for (let i = 0; i < pts.length; i++) if (cum[i] > a + 1e-9 && cum[i] < b - 1e-9) out.push(pts[i]);
    out.push(pointAt(pts, cum, b));
    return out;
  }

  // Steps along the line so that neighbours are exactly d apart in a straight line, not along the
  // curve; otherwise stones on tight curves would sit too close.
  function walk(pts, d) {
    const out = [pts[0]];
    let cur = pts[0], from = pts[0], i = 1;
    while (i < pts.length) {
      const b = pts[i];
      if (dist(cur, b) < d) { from = b; i++; continue; }
      const dx = b.x - from.x, dy = b.y - from.y, fx = from.x - cur.x, fy = from.y - cur.y;
      const A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - d * d;
      const t = Math.min(1, (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A));
      cur = { x: from.x + t * dx, y: from.y + t * dy };
      from = cur;
      out.push(cur);
    }
    return out;
  }

  // Widens the spacing just enough that the last stone lands exactly on the end of the line.
  function spread(pts, pitch) {
    const n = walk(pts, pitch).length - 1;
    if (n < 1) return [pts[0], pts[pts.length - 1]];
    let lo = pitch, hi = pitch * (1 + 2 / n);
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (walk(pts, mid).length - 1 >= n) lo = mid; else hi = mid;
    }
    const res = walk(pts, lo).slice(0, n + 1);
    res[n] = pts[pts.length - 1];
    return res;
  }

  // Corners, measured over a short window so that slightly rounded corners count too.
  function findCorners(pts, cum, closed, win) {
    const L = cum[cum.length - 1], found = [];
    const at = (s) => pointAt(pts, cum, closed ? ((s % L) + L) % L : s);
    const last = pts.length - (closed ? 1 : 0);
    const w = Math.min(win, L / 6);
    for (let i = 0; i < last; i++) {
      const s = cum[i];
      if (!closed && (s < w || s > L - w)) continue;
      const a = at(s - w), b = at(s + w), p = pts[i];
      const u = Math.atan2(p.y - a.y, p.x - a.x), v = Math.atan2(b.y - p.y, b.x - p.x);
      const turn = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u)));
      if (turn > 0.7) found.push({ s, turn });
    }
    found.sort((a, b) => b.turn - a.turn);
    const kept = [];
    for (const f of found) {
      if (kept.every((k) => { let d = Math.abs(k.s - f.s); if (closed) d = Math.min(d, L - d); return d > 2 * w; })) kept.push(f);
    }
    return kept.sort((a, b) => a.s - b.s);
  }

  function outlinePoints(contour, pitch) {
    let pts = contour.pts;
    const first = [], rest = [];
    if (contour.closed) {
      let top = 0; // start smooth loops at the top so symmetric shapes get symmetric stones
      pts.forEach((p, i) => { if (p.y < pts[top].y) top = i; });
      pts = pts.slice(top).concat(pts.slice(0, top));
      pts.push(pts[0]);
    }
    pts = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 1e-9);
    if (pts.length < 2) return [];
    let cum = measure(pts);
    if (contour.closed && walk(pts, pitch).length - 1 < 3) {
      const b = bounds([{ pts }]);
      return [{ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }]; // too small for a ring, e.g. the dot of an i
    }
    let corners = findCorners(pts, cum, contour.closed, pitch * 0.4);
    if (!corners.length) {
      const res = spread(pts, pitch);
      if (contour.closed) res.pop();
      return res;
    }
    if (contour.closed) { // rotate so that the loop starts on a corner
      const L = cum[cum.length - 1], s0 = corners[0].s;
      if (s0 > 0) {
        pts = subPath(pts, cum, s0, L).concat(subPath(pts, cum, 0, s0).slice(1));
        cum = measure(pts);
        corners = corners.map((c) => ({ s: c.s - s0, turn: c.turn }));
      }
      corners.push({ s: L, turn: corners[0].turn });
    } else {
      corners = [{ s: 0, turn: 0 }, ...corners, { s: cum[cum.length - 1], turn: 0 }];
    }
    // At a sharp tip both neighbours of the corner stone would collide, so move both back equally.
    const trim = (turn) => {
      const half = (Math.PI - turn) / 2;
      return turn > 2 * Math.PI / 3 ? Math.min(pitch * 4, pitch / (2 * Math.sin(half)) + 1e-4) : 0;
    };
    for (let i = 0; i + 1 < corners.length; i++) {
      const a = corners[i], b = corners[i + 1];
      first.push(pointAt(pts, cum, a.s), pointAt(pts, cum, b.s));
      const s = a.s + trim(a.turn), e = b.s - trim(b.turn);
      if (e - s > 1e-6) {
        const seg = spread(subPath(pts, cum, s, e), pitch);
        // Work inwards from both ends so that anything dropped is dropped in the middle.
        for (let l = 0, r = seg.length - 1; l <= r; l++, r--) { rest.push(seg[l]); if (r > l) rest.push(seg[r]); }
      }
    }
    return first.concat(rest);
  }

  function inside(p, pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  }

  // Groups closed contours into islands (an outer line plus its holes) so each is centred by itself.
  function islands(contours) {
    const cs = contours.filter((c) => c.closed && c.pts.length > 2).map((c) => {
      return { c, area: area(c) };
    }).sort((a, b) => b.area - a.area);
    const res = [];
    cs.forEach((m, i) => {
      const parents = cs.slice(0, i).filter((o) => inside(m.c.pts[0], o.c.pts));
      if (parents.length % 2 === 0) { m.group = [m.c]; res.push(m.group); }
      else { const p = parents[parents.length - 1]; (p.group || parents[0].group).push(m.c); }
    });
    return res;
  }

  function fillIsland(group, set, size, pattern, margin) {
    const pitch = set.holes[size] + set.gap;
    const b = bounds([group[0]]), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const rowH = pattern === 'square' ? pitch : pitch * Math.sqrt(3) / 2;
    const segs = [];
    for (const c of group) c.pts.forEach((p, i) => segs.push([p, c.pts[(i + 1) % c.pts.length]]));

    const attempt = (ox, oy) => {
      const got = [];
      const rows = Math.ceil(b.h / 2 / rowH) + 1, cols = Math.ceil(b.w / 2 / pitch) + 1;
      for (let r = -rows; r <= rows; r++) {
        const y = cy + (r + oy) * rowH;
        if (y < b.y0 || y > b.y1) continue;
        const xs = [], close = [];
        for (const s of segs) {
          const [p, q] = s;
          if ((p.y > y) !== (q.y > y)) xs.push((q.x - p.x) * (y - p.y) / (q.y - p.y) + p.x);
          if (Math.min(p.y, q.y) <= y + margin && Math.max(p.y, q.y) >= y - margin) close.push(s);
        }
        xs.sort((m, n) => m - n);
        const shift = ox + (pattern !== 'square' && r & 1 ? 0.5 : 0);
        for (let k = -cols; k <= cols; k++) {
          const x = cx + (k + shift) * pitch;
          let n = 0;
          while (n < xs.length && xs[n] <= x) n++;
          if (!(n & 1)) continue;
          if (margin && close.some(([p, q]) => segDist({ x, y }, p, q) < margin - 1e-6)) continue;
          if (!set.near(x, y, size).length) got.push({ x, y });
        }
      }
      return got;
    };
    // All four offsets keep the pattern symmetric about the centre; take whichever fits most stones.
    let best = [];
    for (const ox of [0, 0.5]) for (const oy of [0, 0.5]) {
      const g = attempt(ox, oy);
      if (g.length > best.length) best = g;
    }
    return best;
  }

  /** opts: {mode:'outline'|'fill'|'both', size, fillSize, gap, pattern:'hex'|'square', color, fillColor} */
  function placeStones(contours, opts, holes) {
    const set = new StoneSet(holes, opts.gap);
    if (opts.mode === 'cut') return []; // only a blade line, no stones
    if (opts.mode !== 'fill') {
      for (const c of contours) for (const p of outlinePoints(c, holes[opts.size] + opts.gap)) {
        set.tryAdd({ x: p.x, y: p.y, size: opts.size, color: opts.color });
      }
    }
    if (opts.mode !== 'outline') {
      const margin = opts.mode === 'fill' ? holes[opts.fillSize] / 2 : 0;
      for (const g of islands(contours)) for (const p of fillIsland(g, set, opts.fillSize, opts.pattern, margin)) {
        set.tryAdd({ x: p.x, y: p.y, size: opts.fillSize, color: opts.fillColor });
      }
    }
    return set.items;
  }

  // Indexes of stones whose holes touch or nearly touch.
  function findOverlaps(stones, holes) {
    const set = new StoneSet(holes, MIN_BRIDGE), bad = new Set();
    stones.forEach((s, i) => {
      for (const h of set.near(s.x, s.y, s.size)) { bad.add(i); bad.add(h.i); }
      set.force({ x: s.x, y: s.y, size: s.size, i });
    });
    return bad;
  }

  // Where designs lie on top of each other, keeps the later stone and returns the others' indexes.
  function dropOverlaps(stones, holes, gap) {
    const set = new StoneSet(holes, gap), drop = new Set();
    for (let i = stones.length - 1; i >= 0; i--) if (!set.tryAdd(stones[i])) drop.add(i);
    return drop;
  }

  // Bends contours around a circle; degrees > 0 arches upwards. Heights and widths along the middle stay true.
  function bend(contours, degrees) {
    const b = bounds(contours), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const limit = 0.9 * b.w / (b.h / 2); // beyond this the inner edge would fold over itself
    const t = Math.max(-limit, Math.min(limit, degrees * Math.PI / 180));
    if (Math.abs(t) < 1e-3 || !b.w) return contours;
    const R = b.w / t, step = b.w / 200;
    return contours.map((c) => {
      const pts = [], n = c.pts.length;
      for (let i = 0; i < (c.closed ? n : n - 1); i++) {
        const p = c.pts[i], q = c.pts[(i + 1) % n], m = Math.max(1, Math.ceil(dist(p, q) / step));
        for (let k = 0; k < m; k++) pts.push({ x: p.x + (q.x - p.x) * k / m, y: p.y + (q.y - p.y) * k / m });
      }
      if (!c.closed) pts.push(c.pts[n - 1]);
      return {
        closed: c.closed,
        pts: pts.map((p) => { const a = (p.x - cx) / R, r = R - (p.y - cy); return { x: r * Math.sin(a), y: R - r * Math.cos(a) }; }),
      };
    });
  }

  // Evens out a hand-drawn line. All distances in mm.
  function smoothStroke(pts, step, closed) {
    const line = closed ? pts.concat([pts[0]]) : pts, cum = measure(line), L = cum[cum.length - 1];
    const n = Math.max(2, Math.round(L / step));
    let res = Array.from({ length: closed ? n : n + 1 }, (_, i) => pointAt(line, cum, L * i / n));
    for (let k = 0; k < 6; k++) {
      res = res.map((p, i) => {
        if (!closed && (i === 0 || i === res.length - 1)) return p;
        const a = res[(i - 1 + res.length) % res.length], b = res[(i + 1) % res.length];
        return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
      });
    }
    return { pts: res, closed };
  }

  // ---------- DXF ----------

  // Shortens blade travel: always cut the nearest remaining hole next.
  function cutOrder(items) {
    const left = items.slice(), out = [];
    let cur = { x: 0, y: 0 };
    while (left.length) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < left.length; i++) {
        const d = (left[i].x - cur.x) ** 2 + (left[i].y - cur.y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
      cur = left[bi];
      left[bi] = left[left.length - 1]; left.pop();
      out.push(cur);
    }
    return out;
  }

  /**
   * Writes AutoCAD R12 ASCII, the most widely accepted DXF. One layer per stone size and colour.
   * opts.cuts: contours for the blade, on their own layer. opts.border: also cut the sheet edge.
   */
  function toDXF(stones, holes, sheet, opts = {}) {
    const f = (n) => { const s = n.toFixed(4); return s === '-0.0000' ? '0.0000' : s; };
    const layers = new Map();
    for (const s of stones) {
      const name = (s.size + '_' + s.color).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      if (!layers.has(name)) layers.set(name, []);
      layers.get(name).push({ x: s.x, y: sheet.h - s.y, r: holes[s.size] / 2 });
    }
    const names = [...layers.keys()].sort();
    const o = [];
    const w = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(String(a[i]), String(a[i + 1])); };
    w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009',
      9, '$EXTMIN', 10, f(0), 20, f(0), 30, f(0),
      9, '$EXTMAX', 10, f(sheet.w), 20, f(sheet.h), 30, f(0), 0, 'ENDSEC');
    const cuts = opts.cuts || [];
    const all = [...names, ...(cuts.length ? ['CUT_LINE'] : []), ...(opts.border ? ['SHEET_BORDER'] : [])];
    w(0, 'SECTION', 2, 'TABLES',
      0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, f(0), 0, 'ENDTAB',
      0, 'TABLE', 2, 'LAYER', 70, all.length + 1, 0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS');
    all.forEach((n, i) => w(0, 'LAYER', 2, n, 70, 0, 62, (i % 6) + 1, 6, 'CONTINUOUS'));
    w(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    for (const n of names) for (const c of cutOrder(layers.get(n))) {
      w(0, 'CIRCLE', 8, n, 10, f(c.x), 20, f(c.y), 30, f(0), 40, f(c.r));
    }
    for (const c of cuts) {
      w(0, 'POLYLINE', 8, 'CUT_LINE', 66, 1, 10, f(0), 20, f(0), 30, f(0), 70, c.closed ? 1 : 0);
      for (const p of c.pts) w(0, 'VERTEX', 8, 'CUT_LINE', 10, f(p.x), 20, f(sheet.h - p.y), 30, f(0));
      w(0, 'SEQEND', 8, 'CUT_LINE');
    }
    if (opts.border) {
      const q = [[0, 0], [sheet.w, 0], [sheet.w, sheet.h], [0, sheet.h]];
      q.forEach((p, i) => {
        const e = q[(i + 1) % 4];
        w(0, 'LINE', 8, 'SHEET_BORDER', 10, f(p[0]), 20, f(p[1]), 30, f(0), 11, f(e[0]), 21, f(e[1]), 31, f(0));
      });
    }
    w(0, 'ENDSEC', 0, 'EOF');
    return o.join('\r\n') + '\r\n';
  }

  // Five rows of ten holes, each row 0.1 mm larger, to find the hole size that suits the real stones.
  const TEST_CLEARANCES = [0.2, 0.3, 0.4, 0.5, 0.6];
  function testSheetDXF(size) {
    const holes = {}, stones = [], step = STONES[size] + 3;
    TEST_CLEARANCES.forEach((c, r) => {
      const key = 'ROW' + (r + 1);
      holes[key] = STONES[size] + c;
      for (let k = 0; k < 10; k++) stones.push({ x: step * (k + 1), y: step * (r + 1), size: key, color: size });
    });
    return toDXF(stones, holes, { w: step * 11, h: step * 6 }, { border: true });
  }

  // ---------- ZIP (stored, no compression) ----------

  function crc32(bytes) {
    let c = ~0;
    for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; }
    return ~c >>> 0;
  }

  /** files: [[name, text], ...] with ASCII names */
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let at = 0;
    const rec = (size, fields) => {
      const u = new Uint8Array(size), v = new DataView(u.buffer);
      for (const [o, n, bytes] of fields) bytes === 4 ? v.setUint32(o, n, true) : v.setUint16(o, n, true);
      return u;
    };
    const DATE = (47 << 9) | (1 << 5) | 1; // fixed date; the file names carry the real one
    for (const [name, text] of files) {
      const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
      const common = (o) => [[o, 20, 2], [o + 8, DATE, 2], [o + 10, crc, 4], [o + 14, d.length, 4], [o + 18, d.length, 4], [o + 22, n.length, 2]];
      parts.push(rec(30, [[0, 0x04034b50, 4], ...common(4)]), n, d);
      central.push(rec(46, [[0, 0x02014b50, 4], [4, 20, 2], ...common(6), [42, at, 4]]), n);
      at += 30 + n.length + d.length;
    }
    const size = central.reduce((t, u) => t + u.length, 0);
    const all = [...parts, ...central, rec(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, at, 4]])];
    const out = new Uint8Array(at + size + 22);
    let o = 0;
    for (const u of all) { out.set(u, o); o += u.length; }
    return out;
  }

  return {
    STONES, MIN_BRIDGE, TEST_CLEARANCES, bounds, parsePath, traceBitmap, simplify, segDist, inside,
    luminance, autoThreshold, blur, foreground, reduceColors, colorFromImage, area,
    dropOverlaps, bend, smoothStroke, zip,
    outlinePoints, placeStones, findOverlaps, toDXF, testSheetDXF,
  };
});
