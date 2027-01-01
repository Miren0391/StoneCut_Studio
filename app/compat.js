/* Makes older browsers good enough for the tool (Chrome 60, Firefox 55, Safari and iOS 11.3, or newer).
   Plain ES5 on purpose: this file must run everywhere, so that it can at least say "please update". */
(function () {
  'use strict';
  function add(obj, name, fn) {
    if (!obj[name]) Object.defineProperty(obj, name, { value: fn, configurable: true, writable: true });
  }
  add(Array.prototype, 'at', function (i) { return this[i < 0 ? this.length + i : i]; });
  add(Array.prototype, 'flatMap', function (fn) { return Array.prototype.concat.apply([], this.map(fn)); });
  add(Object, 'fromEntries', function (list) { var o = {}; Array.from(list).forEach(function (e) { o[e[0]] = e[1]; }); return o; });
  add(Element.prototype, 'replaceChildren', function () {
    while (this.firstChild) this.removeChild(this.firstChild);
    for (var i = 0; i < arguments.length; i++) this.appendChild(typeof arguments[i] === 'string' ? document.createTextNode(arguments[i]) : arguments[i]);
  });
  add(Element.prototype, 'setPointerCapture', function () {});
  add(window, 'createImageBitmap', function (blob) {
    return new Promise(function (done, fail) {
      var img = new Image();
      img.onload = function () { done(img); };
      img.onerror = fail;
      img.src = URL.createObjectURL(blob);
    });
  });
  add(HTMLImageElement.prototype, 'decode', function () {
    var img = this;
    return new Promise(function (done, fail) { if (img.complete) done(); else { img.onload = done; img.onerror = fail; } });
  });
  add(window, 'ResizeObserver', function (fn) {
    this.observe = function () { window.addEventListener('resize', fn); window.addEventListener('orientationchange', fn); setInterval(check, 400); };
    var c = document.getElementById('canvas'), w = 0, h = 0;
    function check() { if (c.clientWidth !== w || c.clientHeight !== h) { w = c.clientWidth; h = c.clientHeight; fn(); } }
  });

  // Dialogs
  var boxes = document.getElementsByTagName('dialog');
  for (var i = 0; i < boxes.length; i++) if (!boxes[i].showModal) {
    boxes[i].className += ' shim';
    boxes[i].showModal = function () { this.setAttribute('open', ''); };
    boxes[i].close = function () { this.removeAttribute('open'); };
  }

  // Pointer events from touch and mouse events
  if (!window.PointerEvent) {
    var canvas = document.getElementById('canvas'), touched = 0, mouse = false;
    var send = function (type, at, id, kind, e) {
      var p = document.createEvent('Event');
      p.initEvent(type, true, true);
      p.clientX = at.clientX; p.clientY = at.clientY; p.pointerId = id; p.pointerType = kind;
      p.button = e.button || 0; p.shiftKey = e.shiftKey;
      canvas.dispatchEvent(p);
    };
    [['touchstart', 'pointerdown'], ['touchmove', 'pointermove'], ['touchend', 'pointerup'], ['touchcancel', 'pointercancel']].forEach(function (m) {
      canvas.addEventListener(m[0], function (e) {
        e.preventDefault(); touched = Date.now();
        for (var k = 0; k < e.changedTouches.length; k++) send(m[1], e.changedTouches[k], e.changedTouches[k].identifier + 10, 'touch', e);
      }, { passive: false });
    });
    canvas.addEventListener('mousedown', function (e) { if (Date.now() - touched > 800) { mouse = true; send('pointerdown', e, 1, 'mouse', e); } });
    window.addEventListener('mousemove', function (e) { if (mouse) send('pointermove', e, 1, 'mouse', e); });
    window.addEventListener('mouseup', function (e) { if (mouse) { mouse = false; send('pointerup', e, 1, 'mouse', e); } });
  }

  // The last script sets STONE_READY. If it never ran, the browser could not understand the tool.
  window.addEventListener('load', function () {
    if (window.STONE_READY) return;
    document.getElementById('tooOld').style.display = 'block';
    document.getElementById('busy').style.display = 'none';
  });
})();
