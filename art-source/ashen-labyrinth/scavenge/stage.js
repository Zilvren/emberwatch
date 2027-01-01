export const clamp = t => Math.max(0, Math.min(t, 1));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(a, b, t) {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}

export async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function surface(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  return canvas;
}
