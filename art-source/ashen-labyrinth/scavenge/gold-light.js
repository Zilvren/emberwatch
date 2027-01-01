import { clamp, ease, surface } from './stage.js';
// The native frame is 224 x 340 before the card's own scaling and hover.
export function lightMap(width, height, paint) {
  return surface(width, height, ctx => {
    const image = ctx.createImageData(width, height);
    const pixels = image.data;
    for (let row = 0; row < height; row++) {
      const y = height / 2 - row - .5;
      for (let col = 0; col < width; col++) {
        const x = col - width / 2 + .5;
        const dx = Math.abs(x) - 102, dy = Math.abs(y) - 160;
        const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 10;
        if (d < -2) continue;
        const i = (row * width + col) * 4;
        paint(pixels, i, x, y, Math.max(0, d));
        // Keep the face clear even when the other two choices dim this card.
        pixels[i + 3] *= ease(-2, 0, d);
      }
    }
    ctx.putImageData(image, 0, 0);
  });
}

const bell = x => Math.exp(-x * x);
export function halo() {
  return lightMap(336, 464, (p, i, x, y, d) => {
    // Broken light along the metal, strongest at the two upper folds.
    const crown = bell((y - 171) / 39) * (.52 + .45 * bell((x + 68) / 30) + .55 * bell((x - 81) / 44));
    const side = x < 0 ? .82 * bell((y - 80) / 84) + .55 * bell((y + 105) / 56)
      : .68 * bell((y - 120) / 74) + .72 * bell((y + 49) / 73);
    const foot = bell((y + 170) / 28) * (.3 + .49 * bell((x + 32) / 58));
    const heat = .12 + crown + side * ease(8, 100, Math.abs(x)) + foot;
    const core = Math.exp(-d / 4.2);
    const haze = Math.exp(-d / (13 + 5 * heat)) * ease(54, 28, d);
    p[i] = 255;
    p[i + 1] = 150 + 48 * haze + 39 * core;
    p[i + 2] = 26 + 49 * haze + 113 * core;
    p[i + 3] = 255 * clamp(heat * (.63 * haze + .58 * core));
  });
}
export function breath(time) {
  const phase = (time + 2.4) % 2.4;
  return phase < 1.28 ? ease(1.28, .08, phase) : ease(1.4, 2.32, phase);
}
