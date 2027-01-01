/* NEXORA Landing Page Interactive Glyph Field
 * Adapted from NEXORA.zip (src/field.ts + src/icons.tsx).
 * Scoped strictly to #page-1 (landing page only).
 */
(function () {
  'use strict';

  var canvas = document.getElementById('hero-field-canvas');
  var section = document.getElementById('page-1');
  if (!canvas || !section) return;

  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;

  var glyphs = ['01', 'λ', '::', '++', '=>', '✳', '[]', '%', '//', '{}', '#', '∑', '*', '_', '</>', '&&'];
  var iconPaths = {
    CodeXml: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14.5" y1="4" x2="9.5" y2="20"/>',
    Cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    Braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
    GitBranch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    Layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    ShieldCheck: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    SquareTerminal: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 11 2-2-2-2"/><path d="M11 13h4"/>',
    Cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
    Database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    Binary: '<rect x="14" y="14" width="4" height="6" rx="2"/><rect x="6" y="4" width="4" height="6" rx="2"/><path d="M6 20h4M14 10h4M6 14h2v6M14 4h2v6"/>',
    Search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    Orbit: '<circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10.4 21.9a10 10 0 0 0 9.941-15.416"/><path d="M13.5 2.1a10 10 0 0 0-9.841 15.416"/>'
  };
  var keys = Object.keys(iconPaths);

  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function smooth(x) { return x * x * (3 - 2 * x); }

  function buildField(width, height) {
    var seed = 391;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    var mobile = width < 680;
    var gap = Math.max(mobile ? 64 : 82, Math.sqrt((width * height) / 110));
    var nx = Math.ceil(width / gap / 2);
    var ny = Math.ceil(height / gap / 2);
    var dx = width / (2 * nx);
    var dy = height / (2 * ny);
    var nodes = [];

    for (var j = -ny; j <= ny; j++) {
      for (var i = -nx; i <= nx; i++) {
        var rx = i / Math.max(1, nx);
        var ry = j / Math.max(1, ny);
        var swell = Math.sin(ry * 3.7 + rx * 1.5);
        var u = i * dx + dx * (0.23 * swell + 0.34 * (rand() - 0.5));
        var v = j * dy + dy * (0.43 * Math.sin(rx * 4.6 - ry * 2.1) + 0.35 * (rand() - 0.5));
        var depth = rand();
        var pool = rand() < 0.55 ? keys : glyphs;
        var name = pool[Math.floor(rand() * pool.length)];
        var size = Math.min(gap, 102) * (0.18 + Math.pow(depth, 2) * 0.24);
        var mint = rand() < 0.1;
        var alpha = 0.08 + depth * 0.11 + rand() * 0.05;
        if (mint) alpha += 0.16;
        var dist = Math.min(1, Math.hypot(rx * 0.87, ry * 0.93));
        alpha *= 1 - 0.32 * Math.pow(dist, 4);
        nodes.push({
          u: u, v: v, depth: depth, name: name, size: size, mint: mint, alpha: alpha,
          angle: (rand() - 0.5) * 0.19,
          phase: rand() * Math.PI * 2,
          x: 0, y: 0, vx: 0, vy: 0, heat: 0, spin: 0
        });
      }
    }
    return nodes;
  }

  function createAtlas() {
    var all = keys.concat(glyphs);
    var unit = 96;
    var cols = 8;
    var rowsCount = Math.ceil(all.length / cols);
    var atlas = document.createElement('canvas');
    atlas.width = unit * cols;
    atlas.height = unit * rowsCount * 2;
    var aCtx = atlas.getContext('2d');
    var halfH = atlas.height / 2;

    function loc(i) {
      return [(i % cols) * unit, Math.floor(i / cols) * unit];
    }

    var vec = keys.map(function (k, i) {
      var p = loc(i);
      return '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + (unit / 24) + ')">' + iconPaths[k] + '</g>';
    }).join('');

    var img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + atlas.width + '" height="' + halfH + '" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + vec + '</svg>'
    );

    return img.decode().then(function () {
      aCtx.drawImage(img, 0, 0);
      aCtx.fillStyle = 'white';
      aCtx.textAlign = 'center';
      aCtx.textBaseline = 'middle';
      glyphs.forEach(function (g, i) {
        var p = loc(i + keys.length);
        aCtx.font = '500 ' + (g.length > 2 ? 46 : g.length > 1 ? 62 : 76) + 'px "Source Code Pro", monospace';
        aCtx.fillText(g, p[0] + unit / 2, p[1] + unit / 2, unit);
      });
      aCtx.drawImage(atlas, 0, halfH);
      aCtx.globalCompositeOperation = 'source-atop';
      ['#53635d', '#089969'].forEach(function (color, i) {
        aCtx.fillStyle = color;
        aCtx.fillRect(0, i * halfH, atlas.width, halfH);
      });
      var sprites = {};
      all.forEach(function (name, i) { sprites[name] = loc(i); });
      return function paint(c, name, x, y, size, mint) {
        var pos = sprites[name];
        if (!pos) return;
        c.drawImage(atlas, pos[0], pos[1] + (mint ? halfH : 0), unit, unit, x - size / 2, y - size / 2, size, size);
      };
    });
  }

  var paint = null;
  var frame = 0;
  var prev = 0;
  var time = 0;
  var width = 0;
  var height = 0;
  var ratio = 1;
  var nodes = [];
  var pointer = { x: 0, y: 0, live: false, px: 0, py: 0 };
  var pulse = { x: 0, y: 0, t: -10 };

  var isInView = true;
  function wake() {
    if (!frame && paint && !document.hidden && isInView) frame = requestAnimationFrame(draw);
  }
  if (typeof IntersectionObserver !== 'undefined') {
    var io = new IntersectionObserver(function (entries) {
      isInView = entries[0] ? entries[0].isIntersecting : true;
      if (isInView) {
        prev = 0;
        wake();
      } else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }, { threshold: 0.02 });
    io.observe(section);
  }

  function resize() {
    width = section.clientWidth;
    height = section.clientHeight;
    ratio = Math.min(1.75, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    nodes = buildField(width, height);
    wake();
  }

  function onMove(event) {
    if (event.pointerType === 'touch') return;
    var rect = section.getBoundingClientRect();
    var x = event.clientX - rect.left;
    var y = event.clientY - rect.top;
    if (time - pulse.t > 0.44 && Math.hypot(x - pulse.x, y - pulse.y) > 58) {
      pulse = { x: x, y: y, t: time };
    }
    pointer.x = x;
    pointer.y = y;
    pointer.live = true;
  }

  function onTap(event) {
    var rect = section.getBoundingClientRect();
    pulse = { x: event.clientX - rect.left, y: event.clientY - rect.top, t: time };
  }

  function onLeave() {
    pointer.live = false;
  }

  function draw(now) {
    frame = 0;
    if (!paint) return;
    var elapsed = prev ? (now - prev) / 1000 : 0.016;
    var dt = Math.min(0.036, elapsed);
    prev = now;
    if (!reduced) time += dt;

    var ease = 1 - Math.exp(-dt * 9);
    pointer.px += ((pointer.live ? pointer.x / Math.max(1, width) - 0.5 : 0) - pointer.px) * ease;
    pointer.py += ((pointer.live ? pointer.y / Math.max(1, height) - 0.5 : 0) - pointer.py) * ease;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    var radius = Math.max(116, Math.min(width * 0.16, 175));
    var wave = (time - pulse.t) * 390;

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var x = width / 2 + n.u;
      var y = height / 2 + n.v;
      if (x < -70 || y < -70 || x > width + 70 || y > height + 70) continue;

      var mx = x - pointer.x;
      var my = y - pointer.y;
      var strength = 0, tx = 0, ty = 0, spin = 0;

      if (pointer.live && Math.abs(mx) < radius && Math.abs(my) < radius) {
        var d = Math.hypot(mx, my) || 1;
        strength = smooth(clamp(1 - d / radius));
        tx = (mx / d) * strength * 30;
        ty = (my / d) * strength * 30;
        spin = (mx / d) * strength * 0.34;
      }

      if (wave < 320) {
        var a = x - pulse.x;
        var b = y - pulse.y;
        var pd = Math.hypot(a, b) || 1;
        var ring = Math.max(0, 1 - Math.abs(pd - wave) / 60) * clamp(1 - wave / 320);
        tx += (a / pd) * ring * 14;
        ty += (b / pd) * ring * 14;
        strength = Math.max(strength, ring * 0.6);
      }

      var damping = Math.exp(-dt * 15);
      n.vx = (n.vx + (tx - n.x) * 170 * dt) * damping;
      n.vy = (n.vy + (ty - n.y) * 170 * dt) * damping;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.heat += (strength - n.heat) * ease;
      n.spin += (spin - n.spin) * ease;

      var motion = reduced ? 0 : n.depth;
      var X = x + n.x + motion * (Math.sin(time * 0.35 + n.phase) * 5 - pointer.px * 10);
      var Y = y + n.y + motion * (Math.cos(time * 0.46 + n.phase) * 6 - pointer.py * 10);
      var angle = n.angle + n.spin;
      var cos = Math.cos(angle) * ratio;
      var sin = Math.sin(angle) * ratio;
      ctx.setTransform(cos, sin, -sin, cos, X * ratio, Y * ratio);

      var size = n.size * (1 + n.heat * 0.3);
      var brightness = n.alpha + (1 - n.alpha) * n.heat * 0.65;
      var green = n.mint ? 1 : Math.min(1, n.heat * 2.2);

      if (green < 1) {
        ctx.globalAlpha = brightness * (1 - green);
        paint(ctx, n.name, 0, 0, size, false);
      }
      if (green > 0.002) {
        ctx.globalAlpha = brightness * green;
        paint(ctx, n.name, 0, 0, size, true);
      }
    }

    if (!reduced) wake();
  }

  var observer = new ResizeObserver(resize);
  observer.observe(section);
  document.addEventListener('visibilitychange', function () {
    prev = 0;
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else wake();
  });

  if (!reduced) {
    if (!touch) {
      section.addEventListener('pointermove', onMove, { passive: true });
      section.addEventListener('pointerleave', onLeave, { passive: true });
    } else {
      section.addEventListener('pointerdown', onTap, { passive: true });
    }
  }

  resize();
  createAtlas().then(function (p) {
    paint = p;
    wake();
  }).catch(function () {
    canvas.hidden = true;
  });
})();
