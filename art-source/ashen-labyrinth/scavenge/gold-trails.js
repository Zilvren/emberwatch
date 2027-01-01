import { ease, surface } from './stage.js';

const period = 4.8;
const cycle = t => (t % period + period) % period;

function brush(stops) {
  return surface(96, 96, ctx => {
    const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [r, color] of stops) gradient.addColorStop(r, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 96, 96);
  });
}

// Sample by distance so a pen glides through the curls at the same speed as the straights.
function stroke(d, start, duration, life, weight = 1, join = '') {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const length = path.getTotalLength();
  const steps = Math.ceil(length / .55);
  const points = Array.from({ length: steps + 1 }, (_, i) => path.getPointAtLength(length * i / steps));
  return { points, steps, start, duration, life, weight, from: join.includes('in'), to: join.includes('out') };
}

// Choose the dust once, so the same grains drift and glimmer instead of jumping every frame.
function scatter({ points, steps, weight }, index) {
  let seed = 671 + index * 251;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const dust = [];
  for (let i = 0; i < steps; i += 2.4 + random() * 5) {
    const p = points[Math.floor(i)];
    const count = random() < .48 ? 3 : 2;
    for (let n = 0; n < count; n++) {
      const spread = n ? 3 + random() * 6 : 1.15;
      dust.push({
        u: i / steps, x: p.x + spread * (random() * 2 - 1), y: p.y + spread * (random() * 2 - 1),
        r: (n ? 1.7 + random() * 2.25 : 2.9 + random() * 2.6) * Math.sqrt(weight),
        dx: (random() - .5) * (n ? 19 : 9), dy: (n ? 9 : 4) + random() * 10,
        wink: random() * 2 * Math.PI, span: .8 + random() * .45, strength: n ? .71 : 1,
      });
    }
  }
  return dust;
}

export function goldTrails(stage, root, fx, mode = 'dust') {
  const halo = stage.sprite(root, 'WarmSpill', fx.halo());
  const sheet = surface(816, 912, c => c.setTransform(2, 0, 0, -2, 408, 456));
  const layer = stage.sprite(root, 'FloatingGold', sheet);
  layer.node.setScale(.5, .5, 1);
  const ctx = sheet.getContext('2d');
  ctx.globalCompositeOperation = 'lighter';
  const bead = brush([[0, '#ffffff'], [.1, '#fffde4'], [.17, '#ffed87'],
    [.25, '#ffbf38a0'], [.52, '#ffaa2540'], [1, '#ff930000']]);
  const ink = brush([[0, '#fffec7cc'], [.088, '#ffe98d88'], [.17, '#ffba343c'],
    [.35, '#ffa5210f'], [.68, '#ff9e1404'], [1, '#ff9e1400']]);
  const strokes = [
    stroke('M-121 -161 C-144 -147 -157 -116 -137 -83 C-114 -46 -145 -21 -156 -38 C-169 -59 -137 -76 -129 -45 C-119 -7 -173 4 -153 47 C-144 67 -123 73 -125 100 C-127 127 -146 144 -136 174', -2.26, 3.92, 1.44),
    stroke('M-139 -87 C-158 -71 -177 -28 -151 -19 C-138 -14 -128 -25 -135 -32', -1.39, .89, 1.05, .63),
    // Two motes split at the stem, meet at the tip and leave together.
    stroke('M120 -157 C173 -100 107 -69 141 -12', -2.61, 1.59, 1.28, 1, 'out'),
    stroke('M141 -12 C164 22 174 30 140 78', -1.02, 1.09, 1.39, 1, 'in-out'),
    stroke('M141 -12 C159 24 110 27 140 78', -1.02, 1.09, 1.32, .85),
    stroke('M140 78 C157 114 115 131 133 166 C139 179 145 183 147 194', .07, 1.24, 1.19, 1, 'in'),
    stroke('M141 1 C153 17 135 29 143 48', -.85, .7, .91, .52),
    stroke('M-83 171 C-58 175 -65 205 -38 200 C-27 198 -34 184 -43 190 C-55 199 -28 213 7 216', 1.22, 1.65, .93, .77),
    stroke('M60 -218 C46 -205 56 -186 79 -185 C100 -184 114 -182 124 -158', 1.63, 1.18, .83, .72),
  ];
  function stamp(image, x, y, r, alpha) {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
  }
  if (mode === 'dust') strokes.forEach((s, i) => { s.dust = scatter(s, i); });
  function drawDust({ dust, duration, life, from }, phase, reveal) {
    for (const g of dust) {
      const age = cycle(phase - g.u * duration);
      const v = age / (life * g.span);
      if (v >= 1) continue;
      const drift = ease(.12, .9, v);
      const wink = .6 + .4 * Math.sin(g.wink + age * 8);
      const fade = ease(0, .07, age) * ease(1, .36, v) * (from ? 1 : ease(0, .09, g.u));
      const alpha = fade * g.strength * wink * (.18 + .82 * reveal);
      stamp(bead, g.x + drift * g.dx, g.y + drift * g.dy, g.r * (.85 + .24 * wink), alpha);
    }
  }
  function drawInk({ points, steps, duration, life, weight, from }, phase) {
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const age = cycle(phase - u * duration);
      if (age > life) continue;
      const p = points[i];
      const fade = ease(life, life * .27, age) * (from ? 1 : ease(0, .12, u));
      stamp(ink, p.x, p.y + age * age * 2.3, 5.4 * weight, fade * .58);
      if (i % 37 === 17) {
        const release = ease(.16, .78, age / life);
        stamp(bead, p.x + 5 * release * Math.sin(i), p.y + 13 * release,
          5.1 * weight, .84 * Math.sin(Math.PI * release));
      }
    }
  }
  function draw(s, t) {
    const { points, steps, start, duration, weight, from, to } = s;
    const phase = cycle(t - start);
    const light = Math.cos((t + (points[0].x < 0 ? .12 : -.25)) * 4 * Math.PI / period);
    const reveal = ease(-.91, .77, light);
    if (s.dust) drawDust(s, phase, reveal);
    else drawInk(s, phase);
    if (phase >= duration) return;
    const u = phase / duration;
    const p = points[Math.round(steps * u)];
    const glow = (from ? 1 : ease(0, .09, u)) * (to ? 1 : ease(1, .9, u));
    if (s.dust) {
      stamp(bead, p.x, p.y, 9 * weight, glow * (.46 + .54 * reveal));
      stamp(bead, p.x, p.y, 5 * weight, glow * .83);
    } else {
      stamp(bead, p.x, p.y, 14 * weight, glow);
      stamp(bead, p.x, p.y, 8 * weight, glow);
    }
  }
  return t => {
    halo.tint(255, 255, 255, .74 + .26 * fx.breath(t));
    ctx.clearRect(-204, -228, 408, 456);
    for (const stroke of strokes) draw(stroke, t);
    for (let i = 0; i < 34; i++) {
      const u = cycle(t * (i % 3 ? 2 : 1) + i * 1.83) / period;
      const drift = Math.sin(i * 21 + u * 4.4);
      const side = i >= 14;
      const x = (side ? (i % 2 ? 1 : -1) * (119 + i * 17 % 43) : i * 89 % 217 - 106) + drift * 6;
      const y = side ? -193 + (i * 43 % 299) + 99 * u : (i < 8 ? 165 : -222) + u * 55;
      stamp(bead, x, y, 3.7 + i * 29 % 5, Math.sin(Math.PI * u) * (.75 + .25 * drift));
    }
    layer.view.spriteFrame.texture.uploadData(sheet);
  };
}
