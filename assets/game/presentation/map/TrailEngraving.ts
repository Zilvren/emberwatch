import { pigment } from '../Palette';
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

function groundShadow(g: Graphics, glyphRadius: number): void {
    g.fillColor = ink(pigment.TrailEngraving.groundShadowGFillColor, 23);
    for (const spread of [1, .76, .48]) {
        g.ellipse(glyphRadius * .14, -glyphRadius * .88,
            glyphRadius * .72 * spread, glyphRadius * .14 * spread);
        g.fill();
    }
}

export function drawChoiceShadow(g: Graphics): void {
    g.clear();
    groundShadow(g, 47);
}

export function drawChoiceFocus(g: Graphics): void {
    g.clear();
    band(g, 70, 4, ink(pigment.TrailEngraving.drawChoiceFocusColor), .22);
    band(g, 70, 2, ink(pigment.TrailEngraving.drawChoiceFocusColor2), .22);
}

export function drawMapSocket(g: Graphics, point: RoutePointModel): void {
    g.clear();
    const current = point.state === 'current' || point.state === 'available';
    const landmark = point.icon === 'rest' || point.icon === 'elite';
    groundShadow(g, current || landmark ? 28 : 20);
    if (current) {
        const radius = 33;
        band(g, radius, 2, ink(pigment.TrailEngraving.drawMapSocketColor), .18);
        if (point.state === 'current')
            polygon(g, [-6, radius + 12, 6, radius + 12, 0, radius + 4], pigment.TrailEngraving.drawMapSocketColor);
    }
}

/** Choice icons display only the room category; survey relic dots appear underneath when owned. */
export function drawChoiceImprint(g: Graphics, choice: RouteChoice): void {
    g.clear();
    const glass = choice.icon === 'scavenge' || choice.icon === 'supply';
    const centerX = glass ? -10 : 0, centerY = glass ? 14 : -2;
    g.node.setPosition(centerX, centerY);
    if (choice.supplyRange) {
        const [minimum, maximum] = choice.supplyRange;
        // A hollow engraving even at zero distinguishes an empty find from an unsurveyed one.
        const count = Math.max(1, maximum);
        for (let i = 0; i < count; i++) {
            const x = -centerX + (i - (count - 1) / 2) * 11, y = -centerY - 54;
            g.fillColor = ink(i < minimum ? pigment.TrailEngraving.drawChoiceImprintGFillColor : pigment.TrailEngraving.drawChoiceImprintGFillColor2);
            g.strokeColor = ink(maximum === 0 ? pigment.TrailEngraving.drawChoiceImprintGStrokeColor : pigment.TrailEngraving.drawChoiceImprintGStrokeColor2);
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
        // A short heel and wider toe alternate along the local direction of travel.
        g.strokeColor = ink(pigment.TrailEngraving.drawFootstepsGStrokeColor, 218);
        g.lineWidth = 4.8;
        g.moveTo(x, y);
        g.lineTo(x + tx * 3.6, y + ty * 3.6);
        g.stroke();
        g.fillColor = g.strokeColor;
        g.circle(x - tx * 3.4, y - ty * 3.4, 1.55);
        g.fill();
        g.strokeColor = ink(pigment.TrailEngraving.drawFootstepsGStrokeColor2, 224);
        g.lineWidth = 2.2;
        g.moveTo(x - .7, y + .6);
        g.lineTo(x + tx * 3.3 - .7, y + ty * 3.3 + .6);
        g.stroke();
    }
}
