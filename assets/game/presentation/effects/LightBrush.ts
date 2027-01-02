// Card-space drawing shared by Cocos (including non-DOM players) and the workshop.
// A single straight-alpha buffer can be passed to Texture2D and ImageData without copying.
export const bell = (x: number) => Math.exp(-x * x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(a: number, b: number, t: number) {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
}
export function sequence(seed: number) {
    return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

export function gradient(stops: [number, string][], radial = false) {
    const colors = stops.map(([u, hex]) => {
        const rgba = parseInt(hex.length === 6 ? hex + 'ff' : hex, 16);
        return { u, bytes: [rgba >>> 24, rgba >>> 16 & 255, rgba >>> 8 & 255, rgba & 255] };
    });
    const strip = new Uint8ClampedArray(1024 * 4);
    for (let i = 0, k = 1; i < 1024; i++) {
        const t = radial ? Math.sqrt(i / 1024) : (i + .5) / 1024;
        while (t > colors[k].u) k++;
        const a = colors[k - 1], b = colors[k];
        for (let j = 0; j < 4; j++)
            strip[4 * i + j] = mix(a.bytes[j], b.bytes[j], (t - a.u) / (b.u - a.u));
    }
    return strip;
}

export class LightBrush {
    readonly pixels: Uint8ClampedArray;
    constructor(readonly width: number, readonly height: number) {
        this.pixels = new Uint8ClampedArray(width * height * 4);
    }

    // The original brush uses additive blending, with saturation at opaque white.
    add(i: number, r: number, g: number, b: number, a: number) {
        if (a < .5) return;
        const p = this.pixels, prev = p[i + 3];
        if (!prev) {
            p[i] = r;
            p[i + 1] = g;
            p[i + 2] = b;
            p[i + 3] = a;
            return;
        }
        const sum = Math.min(255, prev + a), scale = 1 / sum;
        p[i] = (p[i] * prev + r * a) * scale;
        p[i + 1] = (p[i + 1] * prev + g * a) * scale;
        p[i + 2] = (p[i + 2] * prev + b * a) * scale;
        p[i + 3] = sum;
    }

    // Gold and scarlet are drawn at two pixels per point, positive Y up.
    stamp(ink: Uint8ClampedArray, x: number, y: number, w: number, h: number, alpha: number) {
        if (alpha < .002) return;
        const cx = this.width / 2 + 2 * x, cy = this.height / 2 - 2 * y;
        const left = Math.max(0, Math.floor(cx - 2 * w)), right = Math.min(this.width, Math.ceil(cx + 2 * w));
        const top = Math.max(0, Math.floor(cy - 2 * h)), bottom = Math.min(this.height, Math.ceil(cy + 2 * h));
        const sx = 256 / (w * w), sy = 256 / (h * h);
        for (let row = top; row < bottom; row++) {
            const dy = row + .5 - cy, offset = dy * dy * sy;
            // Large ruby washes pass behind the opaque centre of the card.
            const covered = w > 30 && Math.abs(row - this.height / 2) < 312;
            const from = covered && x > 0 ? Math.max(left, this.width / 2 + 204) : left;
            const to = covered && x < 0 ? Math.min(right, this.width / 2 - 204) : right;
            for (let col = from; col < to; col++) {
                const dx = col + .5 - cx;
                const j = Math.floor(dx * dx * sx + offset) * 4;
                if (j < ink.length)
                    this.add((row * this.width + col) * 4, ink[j], ink[j + 1], ink[j + 2], ink[j + 3] * alpha);
            }
        }
    }
}
