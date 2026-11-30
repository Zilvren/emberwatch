import { Color, Graphics } from 'cc';
import type { RouteChoice, RoutePointModel } from './RouteMapModel';

function ink(hex: string, alpha = 255): Color {
    const color = new Color().fromHEX(hex);
    color.a = alpha;
    return color;
}

function polygon(g: Graphics, vertices: number[], fill: string): void {
    g.fillColor = ink(fill);
    g.moveTo(vertices[0], vertices[1]);
    for (let i = 2; i < vertices.length; i += 2) g.lineTo(vertices[i], vertices[i + 1]);
    g.close();
    g.fill();
}

/** Short, broken bands leave the surrounding masonry visible between the marks. */
function band(g: Graphics, radius: number, width: number, color: Color, gap: number): void {
    g.lineWidth = width;
    g.strokeColor = color;
    for (let quadrant = 0; quadrant < 4; quadrant++) {
        const start = quadrant * Math.PI / 2;
        g.arc(0, 0, radius, start + gap, start + Math.PI / 2 - gap, false);
        g.stroke();
    }
}

function shadow(g: Graphics, radius: number, alpha: number): void {
    g.fillColor = ink('#201b29', alpha);
    for (let i = 0; i < 7; i++) {
        g.ellipse(2, -4, radius - i * 2.3, (radius - i * 2.3) * .91);
        g.fill();
    }
}

export function drawChoiceSocket(g: Graphics): void {
    g.clear();
    shadow(g, 81, 31);
    band(g, 63, 2.5, ink('#332530', 205), .1);
    band(g, 62, 1.5, ink('#d2b17a', 205), .16);
    band(g, 67, 1, ink('#d2b17a', 122), .44);
    for (const side of [-1, 1]) {
        const y = side * 65;
        polygon(g, [0, y + 5, 3, y, 0, y - 5, -3, y], '#cfac77');
    }
}

export function drawChoiceFocus(g: Graphics): void {
    g.clear();
    band(g, 70, 4, ink('#37252c'), .22);
    band(g, 70, 2, ink('#fff3b5'), .22);
}

export function drawMapSocket(g: Graphics, point: RoutePointModel): void {
    g.clear();
    const current = point.state === 'current' || point.state === 'available';
    const landmark = point.icon === 'rest' || point.icon === 'elite';
    const radius = current ? 33 : landmark ? 30 : 23;
    shadow(g, radius + 7, current || landmark ? 30 : 21);
    if (current) {
        band(g, radius, 2, ink('#f9dca0'), .18);
        if (point.state === 'current')
            polygon(g, [-6, radius + 12, 6, radius + 12, 0, radius + 4], '#f7d496');
    } else if (landmark) {
        band(g, radius, 1, ink('#cbad8f', 165), .32);
    }
}

/** A small impression in the same seal distinguishes rooms sharing a main icon. */
export function drawChoiceImprint(g: Graphics, choice: RouteChoice): void {
    g.clear();
    const glass = choice.icon === 'scavenge' || choice.icon === 'supply';
    const centerX = glass ? -14 : 0, centerY = glass ? 15 : -2;
    g.node.setPosition(centerX, centerY);
    if (choice.emblem) {
        const dark = glass ? '#9fe4c7' : '#302930', light = glass ? '#183f3b' : '#ffdfa2';
        if (!glass) {
            g.fillColor = ink(dark);
            g.circle(0, 0, 16);
            g.fill();
            g.strokeColor = ink('#c7a46d');
            g.lineWidth = 2;
            g.circle(0, 0, 16);
            g.stroke();
        }
        switch (choice.emblem) {
            case 'moth':
                polygon(g, [-1, 3, -11, 9, -8, 0, -3, -2, -6, -7, -1, -4, 0, -7,
                    2, -4, 6, -7, 4, -2, 9, 0, 11, 9, 1, 3, 0, 7], light);
                break;
            case 'claw':
                polygon(g, [-8, 9, -10, 3, -9, -3, -4, -5, -1, -10, 5, -7, 4, -4,
                    9, -1, 11, 5, 8, 10, 6, 3, 2, 1, 0, 7, -3, 1, -6, 2], light);
                break;
            case 'cards':
                polygon(g, [-10, 5, 1, 9, 4, 7, -5, 5, -4, -6, -7, -7], light);
                polygon(g, [-4, 6, 7, 7, 8, -7, -3, -8], light);
                polygon(g, [0, 0, 3, 4, 5, 0, 2, -4], dark);
                break;
            case 'pack':
                polygon(g, [-10, 5, -4, 6, -3, 10, 4, 10, 5, 6, 10, 5, 11, -6, 8, -9, -8, -9, -11, -6], light);
                polygon(g, [-2, 6, 2, 6, 1, 8, -1, 8], dark);
                polygon(g, [-8, 2, 0, -2, 8, 2, 8, 0, 1, -4, -1, -4, -8, 0], dark);
                break;
            case 'supplies':
                for (const x of [-5, 4]) {
                    g.fillColor = ink(light);
                    g.ellipse(x, x < 0 ? 2 : -3, 5, 7);
                    g.fill();
                }
                break;
        }
    }
    if (choice.supplyRange) {
        const [minimum, maximum] = choice.supplyRange;
        // A hollow engraving even at zero distinguishes an empty find from an unsurveyed one.
        const count = Math.max(1, maximum);
        for (let i = 0; i < count; i++) {
            const x = -centerX + (i - (count - 1) / 2) * 11, y = -centerY - 54;
            g.fillColor = ink(i < minimum ? '#ffdfa2' : '#382e36');
            g.strokeColor = ink(maximum === 0 ? '#988775' : '#edc88c');
            g.lineWidth = 1.4;
            g.circle(x, y, 3.5);
            g.fill();
            g.stroke();
            if (maximum === 0) {
                g.moveTo(x - 4, y - 4);
                g.lineTo(x + 4, y + 4);
                g.stroke();
            }
        }
    }
}

/** Alternate left/right boot impressions along the actual selected connection. */
export function drawFootsteps(g: Graphics, a: RoutePointModel, b: RoutePointModel): void {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    const count = Math.max(2, Math.round((length - 54) / 14));
    const bow = Math.sin((a.layer + 1) * 1.8 + a.x * .02) * 9;
    for (let i = 0; i < count; i++) {
        const t = (30 + (length - 60) * (i + .5) / count) / length;
        const tangent = dx + Math.cos(Math.PI * t) * Math.PI * bow;
        const norm = Math.hypot(tangent, dy), tx = tangent / norm, ty = dy / norm;
        const side = i % 2 === 0 ? -3.5 : 3.5;
        const x = a.x + dx * t + Math.sin(Math.PI * t) * bow + side * ty;
        const y = a.y + dy * t - side * tx;
        g.strokeColor = ink('#352b31', 220);
        g.lineWidth = 5.5;
        g.moveTo(x - 1, y - 1);
        g.lineTo(x + tx * 4.5 - 1, y + ty * 4.5 - 1);
        g.stroke();
        g.strokeColor = ink('#eac492');
        g.lineWidth = 3.3;
        g.moveTo(x, y);
        g.lineTo(x + tx * 4.5, y + ty * 4.5);
        g.stroke();
    }
}
