// Local paper coordinates in the standard hand face. The print ends eight units below the stamp.
export const paperWidth = 164;
export const paperHeight = 157;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const curve = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A fixed paper grain shared by every painting. R = flow distance, G = fibre, B = feather.
 * Does not read the screen, copy atlas pixels or consume randomness from the battle. */
export function dyePaper(): Uint8Array {
    const pixels = new Uint8Array(paperWidth * paperHeight * 4);
    let seed = 723;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const noise = Float32Array.from({length: 4096}, () => rand() - .5);
    const at = (x: number, y: number) => noise[(x & 63) + ((y & 63) << 6)];
    const sample = (x: number, y: number) => {
        const i = Math.floor(x), j = Math.floor(y), sx = curve(x - i), sy = curve(y - j);
        return lerp(lerp(at(i, j), at(i + 1, j), sx), lerp(at(i, j + 1), at(i + 1, j + 1), sx), sy);
    };
    let offset = 0;
    for (let j = 0; j < paperHeight; j++) {
        for (let i = 0; i < paperWidth; i++) {
            const x = i + .5 - paperWidth / 2, y = paperHeight - 8 - j - .5;
            const fibre = sample(x / 3, y / 1.8) * .67 + sample(x / 8, y / 6) * .27 + rand() * .06;
            const wind = sample(x / 24, y / 20);
            const bend = 10 * Math.sin((y + 9) * .063) + 8 * wind;
            const d = Math.sqrt((x * 1.14 + bend) ** 2 + y * y);
            const a = Math.atan2(y, x);
            const curl = 7 * Math.sin(a * 6 + d * .074 + wind * 3) + 3.4 * Math.sin(a * 15 - d * .13);
            const grain = 15 * wind + 9 * sample(x / 10, y / 7) + 5.8 * fibre;
            const soak = (d + curl + grain) * Math.min(1, d * .045);
            const along = y * 1.1 + x * .37 + 8.2 * Math.sin((x - y) * .033) - 13 * wind;
            const run = Math.max(.4 * d, along + grain * .42);
            const edge = Math.min(i, paperWidth - i - 1, j, paperHeight - j - 1);
            pixels[offset++] = Math.round(lerp(soak, run, .62));
            pixels[offset++] = Math.round(255 * clamp(.5 + fibre));
            pixels[offset++] = Math.round(255 * curve(clamp(edge / 6)));
            pixels[offset++] = 255;
        }
    }
    return pixels;
}
