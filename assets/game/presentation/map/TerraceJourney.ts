import { Node, Sprite, UIOpacity } from 'cc';
import { makeSprite } from './MapGraphics';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { terraceFrame } from './TerraceArt';
import { terracePaintSize } from './TerraceLayout';
import theme from '../../../config/presentation/terrace.json';

export type Journey = (dt: number, skip: boolean) => boolean;
const sat = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

function timed(seconds: number, paint: (t: number) => void): Journey {
    let elapsed = 0;
    return (dt, skip) => {
        elapsed += dt;
        const t = skip || seconds <= 0 ? 1 : sat(elapsed / seconds);
        paint(t);
        return t === 1;
    };
}

export function travelFlag(
    flag: Node,
    shade: Node,
    glow: Node,
    toX: number,
    toY: number,
    target: Node
) {
    const x = flag.position.x,
        y = flag.position.y;
    const dx = toX - x,
        dy = toY - y,
        d = Math.hypot(dx, dy);
    const sx = shade.position.x,
        sy = shade.position.y;
    const opacity = target.getComponent(UIOpacity) ?? target.addComponent(UIOpacity);
    const seconds = theme.interface.travelSeconds * Math.max(0.72, Math.min(1.24, d / 165));
    // The shadow follows the road. Only the raised pole changes elevation.
    return timed(seconds, (t) => {
        const u = sat(t / 0.82),
            slide = smooth(u);
        const rise = 10 * Math.sin(Math.PI * u);
        const settle = Math.sin(Math.PI * sat((t - 0.82) / 0.18));
        const px = dx * slide,
            py = dy * slide;
        flag.setPosition(x + px, y + py + rise - 2.5 * settle);
        flag.angle = (dx / Math.max(1, d)) * (10 * Math.sin(Math.PI * u) - 3 * settle);
        shade.setPosition(sx + px, sy + py);
        shade.setScale(1 - rise * 0.022 + settle * 0.08, 1, 1);
        glow.setPosition(x + px, y + py - 3);
        glow.setScale(1 + settle * 0.12, 1 + settle * 0.09, 1);
        opacity.opacity = Math.round(255 * (1 - 0.86 * smooth(sat((u - 0.45) / 0.55))));
    });
}

// The same lock face, shackle and two links as the map. Slice only for the
// release, so the idle lock and the first frame have identical proportions.
export function releaseLock(icon: Node, high: boolean, extent: number, shade: Node) {
    const frame = terraceFrame(high ? 'gateHigh' : 'gate');
    const side = terracePaintSize('gate', extent),
        scale = side / 192;
    const part = (name: string, x: number, y: number, w: number, h: number) => {
        const rect = frame.rect;
        const f = sliceAtlasFrame(
            frame,
            rect.x + (x * rect.width) / 192,
            rect.y + (y * rect.height) / 192,
            (w * rect.width) / 192,
            (h * rect.height) / 192
        );
        const child = makeSprite(icon, name, f, w * scale, h * scale).node;
        const originX = (x + w / 2 - 96) * scale,
            originY = (96 - y - h / 2) * scale;
        child.setPosition(originX, originY);
        child.once(Node.EventType.NODE_DESTROYED, () => f.destroy());
        return (px: number, py: number, angle: number) => {
            child.setPosition(originX + px, originY + py);
            child.angle = angle;
        };
    };
    icon.getComponent(Sprite)!.enabled = false;
    const split = high ? 71 : 79;
    const shackle = part('Shackle', 0, 0, 192, split);
    const left = part('LeftLink', 0, split, 58, 192 - split);
    const body = part('LockBody', 58, split, 76, 192 - split);
    const right = part('RightLink', 134, split, 58, 192 - split);
    const opacity = icon.getComponent(UIOpacity) ?? icon.addComponent(UIOpacity);
    return timed(theme.interface.unlockSeconds, (t) => {
        const lift = smooth(sat(t / 0.32)),
            drop = sat((t - 0.32) / 0.68);
        const out = 1 - (1 - drop) ** 2,
            fall = drop * drop;
        shackle(3 * lift, 10 * lift - 17 * fall, -29 * lift);
        body(0, -2 * lift - 16 * fall, -10 * fall);
        left(-17 * out, -27 * fall, 86 * out);
        right(18 * out, -31 * fall, -108 * out);
        opacity.opacity = Math.round(255 * (1 - smooth(sat((t - 0.51) / 0.49))));
        shade.setScale(1 - fall, 1 - fall, 1);
    });
}
