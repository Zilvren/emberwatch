import { clamp, ease, surface } from './stage.js';
export function shade(stage, world, bag, sheet, pose) {
  const [x, y, w, h] = pose.body;
  const shadow = surface(w + 220, h + 220, ctx => {
    ctx.save();
    ctx.shadowColor = '#06162be8';
    ctx.shadowBlur = 47;
    ctx.shadowOffsetX = 2010;
    ctx.shadowOffsetY = 29;
    ctx.drawImage(sheet, x, y, w, h, 110 - 2000, 110, w, h);
    ctx.shadowColor = '#05172bc4';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(sheet, x, y, w, h, 110 - 2000, 110, w, h);
    ctx.restore();
  });
  const layer = stage.sprite(world, 'GroundShadow', shadow);
  layer.node.setPosition(bag.x + (x + w / 2 - pose.origin[0]) * bag.scale,
    -bag.y - (y + h / 2 - pose.origin[1]) * bag.scale);
  layer.node.setScale(bag.scale, bag.scale, 1);
}

export function foreground(stage, world, plate) {
  // In front of the straps the nearest flowers share the meadow texture.
  // Only this bank of grass belongs to the meadow, not to the bag.
  const edge = [[916, 724], [954, 721], [966, 733], [996, 728], [1027, 735],
    [1065, 747], [1107, 750], [1144, 755], [1189, 750], [1223, 736],
    [1251, 748], [1277, 741], [1318, 727], [1344, 715], [1371, 716], [1396, 734]];
  // The contour is authored in scene units. Sample the new plate at its native density.
  const sx = plate.width / 1672, sy = plate.height / 941;
  const patch = surface(Math.round(480 * sx), Math.round(134 * sy), (ctx, w, h) => {
    ctx.drawImage(plate, 916 * sx, 672 * sy, 480 * sx, 134 * sy, 0, 0, w, h);
    const sample = ctx.getImageData(0, 0, w, h);
    for (let x = 0, n = 0; x < w; x++) {
      const u = (x + .5) * 480 / w, px = u + 916;
      while (px > edge[n + 1][0]) n++;
      const [x0, y0] = edge[n], [x1, y1] = edge[n + 1];
      const ground = y0 + (y1 - y0) * (px - x0) / (x1 - x0);
      for (let y = 0; y < h; y++) {
        const v = (y + .5) * 134 / h, p = 4 * (y * w + x);
        const light = ease(120, 190, sample.data[p + 1]);
        const tip = Math.sin(.16 * u + .075 * v) + Math.sin(.31 * u + .18 * v);
        const mask = ease(-8, 7, v + 669 - ground + tip * 3 + 15 * light);
        sample.data[p + 3] = 255 * mask * ease(0, 38, u) * ease(480, 442, u) * ease(134, 105, v);
      }
    }
    ctx.putImageData(sample, 0, 0);
  });
  const rim = stage.sprite(world, 'ForegroundBlooms', patch);
  rim.node.setPosition(1156, -739);
}

export function petals(stage, world) {
  const texture = surface(40, 24, ctx => {
    const tint = ctx.createLinearGradient(11, 2, 20, 24);
    tint.addColorStop(0, '#fffff3');
    tint.addColorStop(1, '#abc5e6');
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(1, 18);
    ctx.bezierCurveTo(11, 15, 13, 1, 30, 3);
    ctx.bezierCurveTo(47, 9, 27, 27, 1, 18);
    ctx.fill();
  });
  const pieces = Array.from({ length: 21 }, (_, i) => {
    const petal = stage.sprite(world, 'WildflowerPetal', texture);
    const depth = ((i * 19 + 3) % 23) / 23;
    const origin = 320 + depth * 560 + 50 * Math.sin(3.9 * i);
    const speed = 43 + depth * depth * 91;
    return seconds => {
      const phase = seconds * (1.3 + depth) + i * 17;
      const x = ((i * 461 + seconds * speed) % 1842) - 75 + Math.sin(phase) * 8;
      const y = origin + (8 + depth * 20) * Math.cos(phase * .61) - Math.sin(.019 * x) * 8;
      const size = .068 + .22 * depth * depth;
      const alpha = (.35 + depth * .49) * (.67 + .33 * Math.sin(.74 * phase));
      petal.node.setPosition(x, -y);
      petal.node.setScale(size, size * (.17 + .83 * Math.abs(Math.cos(phase))), 1);
      petal.node.angle = 39 * Math.sin(phase * 1.1) + phase * 24;
      petal.tint(238, i % 5 ? 250 : 192, 255, clamp(alpha));
    };
  });
  return seconds => pieces.forEach(update => update(seconds));
}
