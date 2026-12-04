/**
 * More moving scenes, for the screensaver (aurora, rain, ocean) and a light layer over the home screen's Space background
 * (weather: rain or snow; Christmas: snow and fairy lights). Plain ES5 canvas, drawn in 960x540 units and backed by 1x, 2x
 * or 4x pixels (Prefs.spaceScale), about 20 frames a second. `lite` TVs and Performance mode get fewer of everything, and a
 * scene that can't keep up drops to a smaller size by itself (`slow`).
 */
var Scenes = (function () {
  var W = 960, H = 540, TAU = 6.2832;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function isLite() {
    return /(^| )lite( |$)/.test(document.documentElement.className + ' ' + document.body.className) || Prefs.perf();
  }

  /**
   * The loop all of them share. `draw(ctx, tick)` paints one frame. If frames come slower than 130 ms on average (checked
   * every 40 frames) at a size above 1x, the quality setting steps down and the scene starts over smaller.
   */
  function run(canvas, opts, make) {
    var lite = isLite(), S = lite ? 1 : (opts.maxScale ? Math.min(opts.maxScale, Prefs.spaceScale()) : Prefs.spaceScale());
    var ctx = canvas.getContext('2d'), alive = true, timer = 0, tick = 0, last = Date.now(), spent = 0, handle = {};
    canvas.width = W * S;
    canvas.height = H * S;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    var draw = make(ctx, lite);
    function frame() {
      if (!alive) return;
      if (!document.hidden) {
        var now = Date.now();
        spent += now - last;
        last = now;
        tick++;
        draw(ctx, tick);
        if (tick % 40 === 0) {
          var avg = spent / 40;
          spent = 0;
          if (avg > 130 && S > 1 && !opts.noAuto) {
            Prefs.set('quality', S === 4 ? 'high' : 'standard');
            alive = false;
            var again = run(canvas, opts, make);
            handle.stop = again.stop;
            return;
          }
        }
      } else {
        last = Date.now();
      }
      timer = setTimeout(frame, 50);
    }
    frame();
    handle.stop = function () { alive = false; clearTimeout(timer); };
    return handle;
  }

  function stars(c, n, top) {
    var i;
    for (i = 0; i < n; i++) {
      c.fillStyle = 'rgba(' + (Math.random() < 0.2 ? '200, 215, 255' : '245, 245, 247') + ', ' + rnd(0.1, 0.7) + ')';
      c.fillRect(Math.random() * W, Math.random() * top, Math.random() < 0.1 ? 1.6 : 0.9, Math.random() < 0.1 ? 1.6 : 0.9);
    }
  }

  function vignette(ctx) {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.98);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function baseCanvas(S, paint) {
    var b = document.createElement('canvas'), c = b.getContext('2d');
    b.width = W * S;
    b.height = H * S;
    c.setTransform(S, 0, 0, S, 0, 0);
    paint(c);
    return b;
  }

  /** Northern lights: slow curtains of green, teal and violet over a ridge of dark hills, a lake under them. */
  function aurora(canvas) {
    return run(canvas, {}, function (ctx, lite) {
      var S = canvas.width / W, i, curtains = [], n = lite ? 2 : 4;
      var base = baseCanvas(S, function (c) {
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#02030a');
        g.addColorStop(0.6, '#07101c');
        g.addColorStop(1, '#03070c');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        stars(c, lite ? 120 : 330, H * 0.62);
        // Hills, then the lake with a faint mirror of the sky.
        c.fillStyle = '#010203';
        c.beginPath();
        c.moveTo(0, H * 0.78);
        for (var x = 0; x <= W; x += 16) c.lineTo(x, H * 0.72 + Math.sin(x * 0.011) * 18 + Math.sin(x * 0.037 + 1) * 9 + (x > W * 0.55 ? -(x - W * 0.55) * 0.03 : 0));
        c.lineTo(W, H);
        c.lineTo(0, H);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(30, 70, 80, 0.12)';
        c.fillRect(0, H * 0.82, W, H * 0.18);
      });
      var hues = ['70, 255, 160', '40, 220, 210', '150, 110, 255', '120, 255, 120'];
      for (i = 0; i < n; i++) {
        var g2 = ctx.createLinearGradient(0, 0, 0, 230);
        g2.addColorStop(0, 'rgba(' + hues[i] + ', 0)');
        g2.addColorStop(0.35, 'rgba(' + hues[i] + ', 0.55)');
        g2.addColorStop(1, 'rgba(' + hues[i] + ', 0)');
        curtains.push({g: g2, y: rnd(90, 190), ph: rnd(0, TAU), sp: rnd(0.008, 0.02), amp: rnd(30, 70), fq: rnd(0.006, 0.012), a: rnd(0.35, 0.8)});
      }
      return function (c, tick) {
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.drawImage(base, 0, 0, W, H);
        c.globalCompositeOperation = 'lighter';
        var step = lite ? 12 : 6, k, x;
        for (k = 0; k < curtains.length; k++) {
          var cu = curtains[k];
          for (x = 0; x < W; x += step) {
            var wave = Math.sin(x * cu.fq + cu.ph + tick * cu.sp) * cu.amp + Math.sin(x * cu.fq * 2.3 - tick * cu.sp * 1.4) * cu.amp * 0.4;
            var bright = 0.55 + 0.45 * Math.sin(x * 0.02 + tick * 0.015 + cu.ph);
            c.globalAlpha = cu.a * bright;
            c.save();
            c.translate(x, cu.y + wave);
            c.fillStyle = cu.g;
            c.fillRect(0, 0, step, 230);
            c.restore();
          }
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        vignette(c);
      };
    });
  }

  /** A rainy night behind glass: blurred city lights, streaks of rain, drops sliding down, now and then a far flash. */
  function rain(canvas) {
    return run(canvas, {}, function (ctx, lite) {
      var S = canvas.width / W, i, drops = [], beads = [], flash = 0, nextFlash = 200;
      var base = baseCanvas(S, function (c) {
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#05060d');
        g.addColorStop(1, '#0b0a10');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        var cols = ['255, 170, 90', '255, 120, 90', '90, 160, 255', '255, 220, 140', '120, 255, 200', '200, 120, 255'];
        for (var b = 0; b < (lite ? 40 : 110); b++) {
          var x = Math.random() * W, y = H * rnd(0.45, 0.95), r = rnd(6, 26), col = cols[Math.floor(Math.random() * cols.length)];
          var rg = c.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, 'rgba(' + col + ', ' + rnd(0.18, 0.5) + ')');
          rg.addColorStop(0.7, 'rgba(' + col + ', ' + rnd(0.05, 0.15) + ')');
          rg.addColorStop(1, 'rgba(' + col + ', 0)');
          c.fillStyle = rg;
          c.fillRect(x - r, y - r, r * 2, r * 2);
        }
      });
      for (i = 0; i < (lite ? 70 : 220); i++) drops.push({x: Math.random() * W, y: Math.random() * H, l: rnd(10, 26), v: rnd(10, 18), al: rnd(0.08, 0.3)});
      for (i = 0; i < (lite ? 12 : 42); i++) beads.push({x: Math.random() * W, y: Math.random() * H, r: rnd(1.6, 4), v: 0, wait: rnd(0, 200)});
      return function (c, tick) {
        c.globalCompositeOperation = 'source-over';
        c.drawImage(base, 0, 0, W, H);
        c.lineWidth = 1;
        for (var d = 0; d < drops.length; d++) {
          var p = drops[d];
          p.y += p.v;
          p.x -= p.v * 0.12;
          if (p.y > H) { p.y = -p.l; p.x = Math.random() * W + 40; }
          c.strokeStyle = 'rgba(200, 215, 255, ' + p.al + ')';
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x + p.l * 0.12, p.y - p.l);
          c.stroke();
        }
        // Beads on the glass: stick, then slide a little, leaving a bright dot.
        for (var q = 0; q < beads.length; q++) {
          var bd = beads[q];
          if (bd.wait > 0) bd.wait--;
          else { bd.v = Math.min(2.2, bd.v + 0.06); bd.y += bd.v; if (Math.random() < 0.02) { bd.v = 0; bd.wait = rnd(40, 200); } }
          if (bd.y > H + 6) { bd.y = rnd(-20, 0); bd.x = Math.random() * W; bd.v = 0; bd.wait = rnd(0, 120); }
          var bg = c.createRadialGradient(bd.x - 0.6, bd.y - 0.6, 0, bd.x, bd.y, bd.r);
          bg.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
          bg.addColorStop(0.6, 'rgba(180, 200, 255, 0.12)');
          bg.addColorStop(1, 'rgba(180, 200, 255, 0)');
          c.fillStyle = bg;
          c.fillRect(bd.x - bd.r, bd.y - bd.r, bd.r * 2, bd.r * 2);
        }
        if (tick > nextFlash && flash <= 0) { flash = 1; nextFlash = tick + 200 + Math.random() * 500; }
        if (flash > 0) {
          c.fillStyle = 'rgba(190, 205, 255, ' + (flash * 0.16) + ')';
          c.fillRect(0, 0, W, H);
          flash -= 0.12;
        }
        vignette(c);
      };
    });
  }

  /** Moonlight on a calm sea: a pale moon with a halo, a glittering road of light on the water, slow swells. */
  function ocean(canvas) {
    return run(canvas, {}, function (ctx, lite) {
      var S = canvas.width / W, mx = W * 0.62, my = H * 0.24, hor = H * 0.5, rows = lite ? 14 : 34, i;
      var base = baseCanvas(S, function (c) {
        var g = c.createLinearGradient(0, 0, 0, hor);
        g.addColorStop(0, '#03060f');
        g.addColorStop(1, '#16263c');
        c.fillStyle = g;
        c.fillRect(0, 0, W, hor);
        stars(c, lite ? 100 : 260, hor * 0.9);
        var hg = c.createRadialGradient(mx, my, 0, mx, my, 220);
        hg.addColorStop(0, 'rgba(210, 225, 255, 0.35)');
        hg.addColorStop(0.3, 'rgba(150, 180, 240, 0.12)');
        hg.addColorStop(1, 'rgba(100, 140, 220, 0)');
        c.fillStyle = hg;
        c.fillRect(0, 0, W, hor + 40);
        c.fillStyle = '#EDF2FF';
        c.beginPath();
        c.arc(mx, my, 22, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(160, 175, 210, 0.35)';
        c.beginPath();
        c.arc(mx - 6, my - 4, 5, 0, TAU);
        c.arc(mx + 8, my + 6, 3.5, 0, TAU);
        c.fill();
        var sea = c.createLinearGradient(0, hor, 0, H);
        sea.addColorStop(0, '#0e1c30');
        sea.addColorStop(1, '#02050a');
        c.fillStyle = sea;
        c.fillRect(0, hor, W, H - hor);
      });
      var glints = [];
      for (i = 0; i < (lite ? 30 : 110); i++) glints.push({x: mx + rnd(-1, 1) * rnd(10, 90), y: rnd(hor + 2, H), ph: rnd(0, TAU), sp: rnd(0.05, 0.15)});
      return function (c, tick) {
        c.globalCompositeOperation = 'source-over';
        c.drawImage(base, 0, 0, W, H);
        var r, x;
        for (r = 0; r < rows; r++) {
          var t = r / rows, y0 = hor + 4 + t * t * (H - hor), amp = 1 + t * 5;
          c.strokeStyle = 'rgba(' + (120 + Math.round(60 * (1 - t))) + ', ' + (150 + Math.round(50 * (1 - t))) + ', 220, ' + (0.05 + 0.07 * (1 - t)) + ')';
          c.lineWidth = 0.6 + t * 1.8;
          c.beginPath();
          for (x = 0; x <= W; x += lite ? 24 : 12) {
            var y = y0 + Math.sin(x * (0.02 - t * 0.012) + tick * 0.03 * (1 + t) + r) * amp + Math.sin(x * 0.007 - tick * 0.02 + r * 2) * amp * 0.6;
            if (x) c.lineTo(x, y); else c.moveTo(x, y);
          }
          c.stroke();
        }
        c.globalCompositeOperation = 'lighter';
        for (i = 0; i < glints.length; i++) {
          var gl = glints[i], tw = Math.max(0, Math.sin(tick * gl.sp + gl.ph));
          var spread = 1 + (gl.y - hor) / (H - hor) * 2;
          c.fillStyle = 'rgba(225, 235, 255, ' + (0.65 * tw * tw) + ')';
          c.fillRect(mx + (gl.x - mx) * spread, gl.y, 3 + (gl.y - hor) * 0.04, 1.1);
        }
        c.globalCompositeOperation = 'source-over';
        vignette(c);
      };
    });
  }

  /**
   * A transparent layer over the home screen's Space background: 'rain', 'snow' or 'xmas' (snow, and a string of lights along
   * the top). Costs little: flakes and streaks only, and never past 2x.
   */
  function fx(canvas, mode) {
    return run(canvas, {maxScale: 2, noAuto: true}, function (ctx, lite) {
      var items = [], n = lite ? 40 : mode === 'rain' ? 130 : 110, i, bulbs = [];
      for (i = 0; i < n; i++) {
        items.push(mode === 'rain'
          ? {x: Math.random() * W, y: Math.random() * H, l: rnd(8, 20), v: rnd(11, 19), al: rnd(0.06, 0.2)}
          : {x: Math.random() * W, y: Math.random() * H, r: rnd(0.8, 2.6), v: rnd(0.5, 1.5), ph: rnd(0, TAU), sw: rnd(0.3, 1.1)});
      }
      if (mode === 'xmas') {
        var cols = ['255, 90, 80', '255, 200, 90', '110, 230, 140', '120, 170, 255'];
        for (i = 0; i < 26; i++) bulbs.push({x: (i + 0.5) / 26 * W, c: cols[i % 4], ph: rnd(0, TAU)});
      }
      return function (c, tick) {
        c.clearRect(0, 0, W, H);
        var k;
        if (mode === 'rain') {
          c.lineWidth = 1;
          for (k = 0; k < items.length; k++) {
            var d = items[k];
            d.y += d.v;
            d.x -= d.v * 0.1;
            if (d.y > H) { d.y = -d.l; d.x = Math.random() * W + 40; }
            c.strokeStyle = 'rgba(190, 210, 255, ' + d.al + ')';
            c.beginPath();
            c.moveTo(d.x, d.y);
            c.lineTo(d.x + d.l * 0.1, d.y - d.l);
            c.stroke();
          }
          return;
        }
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (k = 0; k < items.length; k++) {
          var f = items[k];
          f.y += f.v;
          f.x += Math.sin(tick * 0.03 + f.ph) * f.sw;
          if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
          c.globalAlpha = 0.35 + f.r * 0.15;
          c.beginPath();
          c.arc(f.x, f.y, f.r, 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;
        if (mode === 'xmas') {
          // A swag of fairy lights along the top edge, twinkling.
          c.strokeStyle = 'rgba(40, 30, 30, 0.7)';
          c.lineWidth = 1;
          c.beginPath();
          for (k = 0; k < bulbs.length; k++) {
            var b = bulbs[k], by = 8 + Math.sin(b.x / W * TAU * 3) * 6 + 6;
            if (k) c.lineTo(b.x, by); else c.moveTo(b.x, by);
          }
          c.stroke();
          c.globalCompositeOperation = 'lighter';
          for (k = 0; k < bulbs.length; k++) {
            var bb = bulbs[k], yy = 8 + Math.sin(bb.x / W * TAU * 3) * 6 + 6, tw = 0.55 + 0.45 * Math.sin(tick * 0.06 + bb.ph);
            var g = c.createRadialGradient(bb.x, yy + 4, 0, bb.x, yy + 4, 16);
            g.addColorStop(0, 'rgba(' + bb.c + ', ' + (0.7 * tw) + ')');
            g.addColorStop(1, 'rgba(' + bb.c + ', 0)');
            c.fillStyle = g;
            c.fillRect(bb.x - 16, yy - 12, 32, 32);
          }
          c.globalCompositeOperation = 'source-over';
        }
      };
    });
  }

  return {aurora: aurora, rain: rain, ocean: ocean, fx: fx, names: ['aurora', 'rain', 'ocean']};
})();
