import { ease, mix, surface } from './stage.js';

const bell = x => Math.exp(-x * x);

function frostCorner(p, edge, t, lower) {
  const time = t - (lower ? .43 : 0);
  const open = .5 - .5 * Math.cos((time + .24) * Math.PI * 2 / 3);
  const swell = open * (.94 + .06 * Math.sin(Math.PI * t / 3) * (lower ? -1 : 1));
  const across = mix(15, lower ? 83 : 73, swell);
  const down = mix(20, lower ? 93 : 117, swell);
  for (const { i, s, d, mask, silver, blue } of edge) {
    // A half turn puts the same rounded bevel at the opposite corner.
    const k = lower ? p.length - 4 - i : i;
    const q = Math.abs(s) / (s > 0 ? across : down);
    const taper = ease(1, .06, q);
    const crown = bell(s / 13);
    const depth = (2.1 + 5.8 * swell) * Math.max(0, 1 - q);
    const bevel = bell((d - depth * .87) / 1.1);
    const facet = bell((d - depth * .42) / (1.5 + .21 * depth));
    const ice = (.78 * silver + .52 * bevel + .18 * facet + .39 * crown * blue) * taper;
    const haze = Math.sqrt(blue) * bell(q / .89);
    p[k] = 32 + 52 * blue + 166 * ice;
    p[k + 1] = 137 + 66 * blue + 82 * ice;
    p[k + 2] = 255;
    p[k + 3] = 255 * mask * (.48 + .52 * swell) * Math.min(1, ice + .77 * haze);
  }
}

export function moonlight(stage, root, lightMap, mode = 'blue-dual') {
  const frost = mode === 'blue-frost';
  const dual = mode === 'blue-dual';
  const tide = dual || frost || mode === 'blue-tide';
  const width = 288, height = 404;
  const edge = [];
  const wash = lightMap(width, height, (p, i, x, y, d) => {
    const shoulder = bell((y - 155) / 56) * (.43 + .57 * bell((Math.abs(x) - 84) / 45));
    const side = x < 0 ? bell((y - 44) / 87) : bell((y + 53) / 91);
    const foot = bell((y + 170) / 34) * bell((x + 29) / 96);
    const light = .49 + .45 * shoulder + .32 * side + .28 * foot;
    const rim = Math.exp(-d / (tide ? 4.2 : 2.8));
    const veil = Math.exp(-d / (tide ? 14 : 10.8)) * ease(31, 17, d);
    p[i] = 35 + (tide ? 128 : 102) * rim + 28 * veil;
    p[i + 1] = (tide ? 130 : 111) + 73 * rim + 39 * veil;
    p[i + 2] = 255;
    p[i + 3] = 255 * light * (.68 * rim + (tide ? .84 : .56) * veil);

    // Distance along one side of the frame, following its rounded shoulder onto the top.
    if (d > 30 || (frost ? x < 0 || y < 0 : x < 62 || y < -160)) return;
    const s = y <= 160 ? y : x >= 102 ? 160 + 10 * Math.atan2(y - 160, x - 102)
      : 160 + 5 * Math.PI + 102 - x;
    const bevel = Math.hypot(Math.max(0, x - 102), Math.max(0, y - 160)) - 10;
    const ends = frost ? ease(0, 22, x) * ease(0, 40, y) : ease(62, 88, x) * ease(-160, -134, y);
    edge.push({ i, s: frost ? s - (160 + 2.5 * Math.PI) : s, d,
      silver: Math.exp(-d / 2.65), blue: Math.exp(-d / 8.2),
      mask: ease(-2, -.3, bevel) * ends * ease(30, 20, d) });
  });
  const glow = stage.sprite(root, 'MoonlitEdge', wash);
  const sheet = surface(width, height, () => {});
  const ctx = sheet.getContext('2d');
  const image = ctx.createImageData(width, height);
  // The moving reflection sits on the bevel, above the card's own drop shadow.
  const glint = stage.sprite(root.parent, 'SilverReflection', sheet);
  // Share the same texture and turn it halfway around the card for the descending sweep.
  const descending = dual ? stage.sprite(root.parent, 'DescendingReflection', sheet).node : null;
  if (descending) descending.setScale(-root.scale.x, -root.scale.y, 1);
  const p = image.data;
  function sweep(t) {
    const phase = t % 6;
    const left = !dual && phase >= 3;
    const duration = tide ? (left ? 2.72 : 2.81) : (left ? 1.87 : 2.08);
    const u = (phase % 3) / duration;
    glint.node.active = u < 1;
    if (descending) descending.active = glint.node.active;
    if (!glint.node.active) return;
    glint.node.setScale((left ? -1 : 1) * root.scale.x, root.scale.y, 1);
    const pos = mix(left ? -79 : -123, 194, mix(u, ease(0, 1, u), .52));
    const strength = ease(0, tide ? .14 : .24, u) * ease(1, tide ? .87 : .81, u) * (left ? .91 : 1);
    for (const { i, s, d, silver, blue, mask } of edge) {
      const z = s - pos;
      if (tide) {
        // The bright ridge bows out from the metal and narrows back into the rim.
        const crest = bell(z / 43);
        const ridge = bell((d - 4.4 * crest) / (1.55 + 1.6 * crest)) * crest;
        const ice = silver * bell(z / 25) + .77 * ridge;
        const water = Math.sqrt(blue) * bell((z + 9) / 63);
        p[i] = 36 + 50 * blue + 148 * ice;
        p[i + 1] = 152 + 62 * blue + 71 * ice;
        p[i + 2] = 255;
        p[i + 3] = 255 * mask * strength * Math.min(1, .88 * ice + .96 * water);
        continue;
      }
      const gleam = bell(z / 16) + .36 * bell((z + 31) / 7);
      const spill = bell((z + 6) / 36);
      const white = silver * gleam;
      p[i] = 41 + 97 * blue + 191 * white;
      p[i + 1] = 142 + 70 * blue + 87 * white;
      p[i + 2] = 255;
      p[i + 3] = 255 * mask * strength * (1.15 * white + .82 * blue * spill);
    }
  }
  glint.node.setScale(root.scale);
  return t => {
    const wave = Math.cos((t - 1.17) * Math.PI * 2 / 3);
    glow.tint(255, 255, 255, tide ? .86 + .14 * wave : .76 + .21 * wave);
    if (frost) {
      frostCorner(p, edge, t, false);
      frostCorner(p, edge, t, true);
    } else {
      sweep(t);
      if (!glint.node.active) return;
    }
    ctx.putImageData(image, 0, 0);
    glint.view.spriteFrame.texture.uploadData(sheet);
  };
}
