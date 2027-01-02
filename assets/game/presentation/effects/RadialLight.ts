import { SpriteFrame, Texture2D } from 'cc';

// The same small radial texture serves as ambient occlusion and reflected light.
export function createRadialLight() {
    const side = 128;
    const pixels = new Uint8Array(side * side * 4).fill(255);
    for (let y = 0; y < side; y++)
        for (let x = 0; x < side; x++) {
            const dx = (2 * x + 1) / side - 1,
                dy = (2 * y + 1) / side - 1;
            pixels[4 * (y * side + x) + 3] = Math.round(
                255 * Math.max(0, 1 - dx * dx - dy * dy) ** 3
            );
        }
    const texture = new Texture2D();
    texture.reset({ width: side, height: side, format: Texture2D.PixelFormat.RGBA8888 });
    texture.uploadData(pixels);
    const frame = new SpriteFrame();
    frame.texture = texture;
    frame.packable = false;
    return { texture, frame };
}
