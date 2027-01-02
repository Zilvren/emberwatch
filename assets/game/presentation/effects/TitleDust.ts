import samples from '../../../config/catalogs/title-dust.json';

export const dustMarks = samples.motes;
export const dustSide = samples.radius * 2 + 1;
export const plateWidth = samples.width;
export const plateHeight = samples.height;

function bytes(hex: string) {
    const data = new Uint8Array(hex.length / 2);
    for (let i = 0; i < data.length; i++) data[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return data;
}

/** A single tiny atlas for the entire shot. Each recorded highlight owns two tiles:
 * its underlying surface reconstructed from adjacent scanlines, and the moving light.
 * The untouched painting remains the static and reduced-motion fallback. */
export function titleDustAtlas() {
    const size = dustSide + 3,
        columns = 8,
        width = columns * size;
    const rows = Math.ceil(dustMarks.length / columns);
    const height = rows * size * 2;
    const data = new Uint8Array(width * height * 4);
    const frames = dustMarks.map(({ edges, alpha, ink }, index) => {
        const border = bytes(edges),
            shape = bytes(alpha),
            color = bytes(ink);
        const x = (index % columns) * size + 1,
            y = Math.floor(index / columns) * size + 1;
        const movingY = y + rows * size;
        for (let j = 0; j < dustSide; j++) {
            for (let i = 0; i < dustSide; i++) {
                const under = ((y + j) * width + x + i) * 4,
                    moving = ((movingY + j) * width + x + i) * 4;
                for (let k = 0; k < 3; k++) {
                    const a = border[j * 6 + k],
                        b = border[j * 6 + 3 + k];
                    data[under + k] = Math.round(a + ((b - a) * i) / (dustSide - 1));
                    data[moving + k] = color[k];
                }
                const d = Math.hypot(i - samples.radius, j - samples.radius);
                data[under + 3] = Math.round(
                    255 * Math.min(1, Math.max(0, (samples.radius + 0.5 - d) / 2))
                );
                data[moving + 3] = shape[j * dustSide + i];
            }
        }
        return { x, y, movingY };
    });
    return { width, height, data, frames };
}
