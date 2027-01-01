import { clamp, ease, surface } from './stage.js';

const tau = 2 * Math.PI;
const wrap = t => t - Math.floor(t);
const bell = x => Math.exp(-x * x);
const sides = [-1, 1];

function sequence(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

function redRim(lightMap, surge) {
  return lightMap(408, 456, (p, i, x, y, d) => {
    const shoulder = bell((Math.abs(x) - 95) / 49) * bell((y - 154) / 60);
    const flank = bell((y + 54 + Math.sign(x) * 21) / 86) * bell((Math.abs(x) - 109) / 62);
    const base = bell((y + 170) / 29) * (.42 + .58 * bell((x + 16) / 50));
    const heat = .46 + (surge ? .56 : .59) * shoulder + .36 * flank + .47 * base;
    const hot = Math.exp(-d / 3.9);
    const red = Math.exp(-d / (12 + 9 * heat));
    p[i] = 248 + 7 * hot;
    p[i + 1] = 7 + 29 * red + 146 * hot * heat;
    p[i + 2] = 46 + 23 * red + 43 * hot;
    p[i + 3] = 255 * clamp(heat * (red + .61 * hot)) * ease(55, 29, d);
  });
}

function brush(stops) {
  return surface(96, 96, ctx => {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [u, color] of stops) g.addColorStop(u, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });
}

function highlights(ctx) {
  const ruby = brush([[0, '#ff5540f0'], [.19, '#ff252787'], [.46, '#fc002931'], [1, '#f2002700']]);
  const gold = brush([[0, '#ffffed'], [.11, '#fff5be'], [.2, '#ffab65b0'],
    [.39, '#ff54284f'], [.68, '#ff222317'], [1, '#f91d1e00']]);
  const star = new Path2D('M0 1 C.042 .1 .055 .035 .76 0 C.055 -.035 .042 -.1 0 -1 C-.042 -.1 -.055 -.035 -.76 0 C-.055 .035 -.042 .1 0 1');
  function stamp(image, x, y, w, h, alpha) {
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(image, x - w, y - h, 2 * w, 2 * h);
  }
  function spark(x, y, r, alpha, glint = 0) {
    const a = alpha * ease(201, 182, Math.abs(x)) * ease(226, 209, Math.abs(y));
    if (a < .015) return;
    stamp(gold, x, y, r, r, a);
    if (glint < .06) return;
    ctx.save();
    ctx.globalAlpha = clamp(a * glint);
    ctx.translate(x, y);
    ctx.rotate(-.18);
    const reach = Math.min(16, r * (.68 + glint));
    ctx.scale(reach, reach);
    ctx.fillStyle = '#fff9d8';
    ctx.fill(star);
    ctx.restore();
  }
  return { spark, bloom: (x, y, w, h, a) => stamp(ruby, x, y, w, h, a) };
}

function stardust({ spark }) {
  const random = sequence(418);
  const grains = Array.from({ length: 238 }, (_, i) => {
    const side = i % 2 ? -1 : 1;
    const vertical = i >= 86;
    return {
      x: vertical ? side * (114 + 56 * random()) : 230 * random() - 115,
      y: vertical ? -198 + 335 * random() : (i < 44 ? 155 : -218) + random() * 24,
      dx: side * (3 + 15 * random()), dy: vertical ? 46 + 61 * random() : 29 + 21 * random(),
      r: 1.9 + 5.5 * random() ** 3, start: random(), speed: 2 + i % 3,
    };
  });
  return phase => {
    for (const g of grains) {
      const v = wrap(phase * g.speed + g.start);
      const a = Math.sin(Math.PI * v) * (.7 + .28 * Math.cos(tau * (v * 1.7 + g.start)));
      const x = g.x + g.dx * v + 4 * Math.sin(tau * (g.start + v * .75));
      spark(x, g.y + v * g.dy, g.r, a, g.r > 6.8 ? .72 * a : 0);
    }
    for (const side of sides) {
      const v = tau * (phase + side * .16);
      const x = 87 * Math.sin(v);
      const y = side * 172;
      const shine = .5 + .5 * Math.sin(3 * v);
      spark(x, y, 10, .5 + .48 * shine, shine);
      for (let i = 1; i <= 13; i++) {
        spark(87 * Math.sin(v - .024 * i), y, 5 - i / 5, .65 - i * .046);
      }
    }
  };
}

// Each row of the veil carries a soft fold, a fine caustic and a translucent lip.
function silk() {
  const strip = surface(1024, 1, ctx => {
    const g = ctx.createLinearGradient(0, 0, 1024, 0);
    for (const [u, color] of [
      [0, '#94002f00'], [.21, '#e800382b'], [.39, '#ff003f6e'], [.47, '#ff3e4398'],
      [.49, '#ff9a6d85'], [.51, '#ff1d3273'], [.58, '#f5003246'], [.68, '#ff12348f'],
      [.725, '#ff6848bb'], [.742, '#ffbd79e8'], [.76, '#ff664e9f'], [.79, '#ff14383c'],
      [.856, '#ff204137'], [.865, '#ff8e7246'], [.88, '#ff123435'], [1, '#cd003700'],
    ]) g.addColorStop(u, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1);
  });
  return strip.getContext('2d').getImageData(0, 0, 1024, 1).data;
}

function veil(ctx, { spark, bloom }, surge) {
  const ribbon = silk();
  const cloth = ctx.createImageData(ctx.canvas.width, ctx.canvas.height);
  const pixels = cloth.data;
  const random = sequence(537);
  const bottom = surge ? -206 : -165;
  function fold(y, angle, layer) {
    const h = (y + 165) / 382;
    // In A2 the same wave starts behind the bottom corners, without retiming the crest.
    const root = surge ? ease(-.11, .145, h) : ease(0, .26, h);
    const low = surge ? ease(.4, .08, h) : 0;
    const high = surge ? ease(.53, .94, h) : 0;
    const lift = .5 + .5 * Math.cos(angle - 4.4 * (h - .69));
    const curve = Math.sin(10.6 * h - angle + .5);
    const curl = Math.sin(16 * h - angle + 2.2 * layer);
    const width = (37 + 23 * lift + 16 * curve + 8 * curl) * (.68 + .32 * root + .06 * low);
    const tip = 20 * ease(.83, 1, h) - 5 * high;
    const x = 97 + root * (30 + 21 * lift + 12 * curve + 5 * curl - layer * 9 + 6 * low) + tip;
    const rise = surge ? ease(-.09, .087, h) : ease(.02, .27, h);
    const fade = rise * ease(1, .75 + .11 * lift, h) * (1 + .035 * low - .07 * high);
    return { x, width, alpha: fade * (.32 + .6 * lift) * (layer ? .74 : 1) };
  }
  // Sample the continuous fold at pixel centres. Scaling a separate sprite per row
  // rounds each row differently and produces fine horizontal lines as the silk moves.
  function weave(side, angle, layer) {
    for (let row = 22; row < (228 - bottom) * 2; row++) {
      const { x, width, alpha } = fold(228 - (row + .5) / 2, angle, layer);
      if (alpha < .01) continue;
      const left = (x - width * .742) * 2;
      const end = Math.min(cloth.width / 2, left + width * 2);
      for (let col = Math.ceil(left - .5); col + .5 < end; col++) {
        const i = 4 * (row * cloth.width + cloth.width / 2 + (side > 0 ? col : -col - 1));
        const j = 4 * Math.floor((col + .5 - left) * 512 / width);
        const a = ribbon[j + 3] * alpha;
        if (a < .5) continue;
        const prev = pixels[i + 3], sum = Math.min(255, prev + a);
        for (let k = 0; k < 3; k++) pixels[i + k] = (pixels[i + k] * prev + ribbon[j + k] * a) / sum;
        pixels[i + 3] = sum;
      }
    }
  }
  // Emit from the moving fold at the instant it opens, then let each spark coast free.
  const spray = Array.from({ length: 76 }, (_, i) => {
    const u = (i + random()) / 76;
    const y = surge ? -179 + 336 * u : -116 + 289 * u;
    const launch = 4.4 * ((y + 165) / 382 - .69) + (random() - .5) * 1.12;
    const { x } = fold(y, launch, 0);
    return {
      x: x + random() * 8 - 4, y, launch, dx: 5 + 31 * random(), dy: 13 + 46 * random(),
      life: .77 + .94 * random(), r: i % 12 === 3 ? 8 : 2.6 + 5 * random() ** 2, star: i % 12 === 3,
    };
  });
  const opening = (phase, side) => tau * 2 * phase + (side === 1 ? .14 : .78);
  return phase => {
    pixels.fill(0);
    for (const side of sides) {
      const theta = opening(phase, side);
      weave(side, theta - 2.72, 1);
      weave(side, theta, 0);
    }
    ctx.putImageData(cloth, 0, 0);
    for (const side of sides) {
      const theta = opening(phase, side);
      ctx.save();
      ctx.scale(side, 1);
      bloom(112, 135, 64, 91, (surge ? .4 : .45) + .23 * Math.cos(theta));
      if (surge) {
        const charge = .5 + .5 * Math.cos(theta + 3);
        bloom(111, -136, 67, 93, .35 + .32 * charge);
        bloom(91, -170, 64, 41, .28 + .29 * charge);
      } else {
        bloom(112, -100, 55, 105, .44 - .25 * Math.cos(theta));
      }
      for (const g of spray) {
        const v = wrap((theta - g.launch) / tau) * 3 / g.life;
        if (v >= 1) continue;
        const travel = 1 - (1 - v) ** 3;
        const a = ease(0, .12, v) * ease(1, .34, v);
        spark(g.x + g.dx * travel, g.y + g.dy * (.6 * travel + .4 * v),
          g.r * (1 - .38 * v), a, g.star ? bell((v - .28) / .2) : 0);
      }
      ctx.restore();
    }
  };
}

// Project the moving ridge of a flat cut stone. Each facet catches the light separately.
function jewel(ctx, size, turn, split, gleam, fade) {
  const h = size;
  const w = h * (.46 + .165 * Math.cos(turn));
  const a = [-.19 * w, h], b = [.78 * w, .56 * h], c = [w, -.16 * h];
  const d = [.12 * w, -h], e = [-.86 * w, -.46 * h], f = [-w, .22 * h];
  const tilt = .45 * Math.sin(turn);
  const p = [(tilt - .12) * w, h * .5], q = [(tilt + .19) * w, -h * .4];
  const l = [(.64 * tilt - .51) * w, h * .09], r = [(.64 * tilt + .5) * w, h * .04];
  function facet(points, top, foot, shine, dx, dy) {
    ctx.save();
    ctx.translate(dx * split * w, dy * split * h);
    const g = ctx.createLinearGradient(-w, h * .65, w, -.67 * h);
    g.addColorStop(0, top);
    g.addColorStop(1, foot);
    const path = new Path2D();
    for (const [x, y] of points) path.lineTo(x, y);
    path.closePath();
    ctx.globalAlpha = fade * .88;
    ctx.fillStyle = g;
    ctx.fill(path);
    ctx.fillStyle = '#fff1c5';
    ctx.globalAlpha = fade * clamp(shine);
    ctx.fill(path);
    ctx.strokeStyle = '#ffc3a4';
    ctx.lineWidth = .36;
    ctx.globalAlpha = fade * (.27 + .52 * gleam);
    ctx.stroke(path);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  facet([a, p, f], '#ffd890', '#ff1433', gleam, -.4, .6);
  facet([a, b, p], '#ff7881', '#830027', gleam * .36, .47, .51);
  facet([p, b, r], '#730020', '#ff183e', .53 * bell((tilt - .3) / .11), .45, .35);
  facet([r, b, c], '#ed0036', '#ffced7', gleam, 1, .12);
  facet([r, c, q], '#ff6432', '#740126', .14, .5, -.4);
  facet([l, f, p], '#ffc899', '#b80032', .5 * gleam, -.6, .37);
  facet([l, e, f], '#5b0021', '#ff0524', .2 * gleam, -.95, -.15);
  facet([l, q, e], '#f6082c', '#ffdc81', .48 * bell((tilt + .34) / .16), -.59, -.23);
  facet([c, d, q], '#ff162f', '#ffbe67', gleam * .76, .42, -.56);
  facet([q, d, e], '#650024', '#fb2555', .16 * gleam, -.24, -.8);
  facet([l, p, r, q], '#37001c', '#ff0a28', .52 * bell(tilt / .14), -.05, .05);
  ctx.restore();
}

function crystals(ctx, { spark, bloom }) {
  // x, y, half length, resting tilt and the time of the glint, in seconds.
  const stones = [
    [-146, 61, 20, -.48, .04], [-166, 101, 6, .29, .35], [-132, 155, 9, .68, .72],
    [-72, 194, 5, -.57, 1.09], [66, 189, 8, .98, 1.6], [141, 132, 17, -.38, 1.99],
    [158, 91, 5, .45, 2.44], [133, 2, 8, -.64, 2.92], [150, -58, 20, .51, 3.18],
    [133, -147, 6, -.16, 3.63], [54, -191, 4, .4, 4.09], [-64, -193, 9, -1.13, 4.55],
    [-137, -119, 15, .38, 4.97], [-163, -47, 5, -.56, 5.35], [-135, -12, 4, .28, 5.68],
  ];
  const random = sequence(124);
  const fragments = stones.map(([, , size]) =>
    Array.from({ length: 12 + size }, () => {
      const angle = tau * random(), r = size * (.65 + 1.6 * random());
      return { x: r * Math.cos(angle), y: r * Math.sin(angle), r: 2 + 4 * random(), delay: random() };
    }));
  return phase => {
    stones.forEach(([cx, cy, size, tilt, time], i) => {
      const age = wrap(phase - time / 6 + .1) * 6 - .6;
      const turn = tau * (phase * (1 + i % 2) + .37 * i);
      const x = cx + 4.8 * Math.sin(turn);
      const y = cy + 7.2 * Math.cos(turn + .35 * i);
      const gleam = bell(age / .205);
      const split = ease(.18, .86, age) * ease(1.71, .97, age);
      const fade = 1 - ease(.06, .9, split);
      bloom(x, y, size * 2.8, size * 3.5, .73 + .24 * gleam - .36 * split);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt + .31 * Math.sin(turn + 1.2));
      if (fade > .01) jewel(ctx, size, turn, split, gleam, fade);
      for (const f of fragments[i]) {
        const k = ease(.1, .92, age - .23 * f.delay) * ease(1.81, .86, age + .18 * f.delay);
        if (k <= 0) continue;
        spark(f.x * (.23 + .77 * k), f.y * (.36 + .64 * k), f.r, Math.sqrt(k), 0);
      }
      spark(-.23 * size, .84 * size, size * (.36 + .34 * gleam),
        fade * (.35 + .65 * gleam), gleam);
      spark(.29 * size, -.52 * size, .44 * size, fade * (.5 + .46 * Math.sin(turn)), .38);
      ctx.restore();
    });
  };
}

export function scarlet(stage, root, lightMap, mode = 'red-surge') {
  const surge = mode === 'red-surge';
  const rim = stage.sprite(root, 'ScarletRim', redRim(lightMap, surge));
  const sheet = surface(816, 912, c => c.setTransform(2, 0, 0, -2, 408, 456));
  const layer = stage.sprite(root, 'ScarletLight', sheet);
  layer.node.setScale(.5, .5, 1);
  const ctx = sheet.getContext('2d');
  ctx.globalCompositeOperation = 'lighter';
  const light = highlights(ctx);
  const dust = stardust(light);
  const effect = mode === 'red-gem' ? crystals(ctx, light) : veil(ctx, light, surge);
  return t => {
    const phase = wrap(t / 6);
    rim.tint(255, 255, 255, .87 + .13 * Math.cos(phase * tau * 2));
    ctx.clearRect(-204, -228, 408, 456);
    effect(phase);
    dust(phase);
    layer.view.spriteFrame.texture.uploadData(sheet);
  };
}
