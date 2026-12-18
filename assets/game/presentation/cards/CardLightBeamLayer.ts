import { rgba, pigment } from '../Palette';
import { Color, Graphics, Node, UITransform } from 'cc';
import {
    beamWindow,
    easeFlightProgress,
    quadraticBezierPoint,
    quadraticBezierTangent,
    type Point2D,
} from './CardMotionCurves';

export type LightBeamTone = 'draw' | 'discard' | 'reshuffle';

interface BeamPalette {
    readonly halo: readonly [number, number, number, number];
    readonly mid: readonly [number, number, number, number];
    readonly core: readonly [number, number, number, number];
    readonly head: readonly [number, number, number, number];
    readonly mote: readonly [number, number, number, number];
    readonly ripple: readonly [number, number, number, number];
}

// Low-key dark-fantasy palettes (zero white blowout):
// - draw: subdued pale ash-white mist beam
// - discard / reshuffle: weathered dark charcoal-slate gray beam
const PALETTES: Record<LightBeamTone, BeamPalette> = {
    draw: {
        halo: rgba(pigment.drawBeam.halo),
        mid: rgba(pigment.drawBeam.mid),
        core: rgba(pigment.drawBeam.core),
        head: rgba(pigment.drawBeam.head),
        mote: rgba(pigment.drawBeam.mote),
        ripple: rgba(pigment.drawBeam.ripple),
    },
    discard: {
        halo: rgba(pigment.discardBeam.halo),
        mid: rgba(pigment.discardBeam.mid),
        core: rgba(pigment.discardBeam.core),
        head: rgba(pigment.discardBeam.head),
        mote: rgba(pigment.discardBeam.mote),
        ripple: rgba(pigment.discardBeam.ripple),
    },
    reshuffle: {
        halo: rgba(pigment.reshuffleBeam.halo),
        mid: rgba(pigment.reshuffleBeam.mid),
        core: rgba(pigment.reshuffleBeam.core),
        head: rgba(pigment.reshuffleBeam.head),
        mote: rgba(pigment.reshuffleBeam.mote),
        ripple: rgba(pigment.reshuffleBeam.ripple),
    },
};

interface ActiveBeam {
    readonly start: Point2D;
    readonly control: Point2D;
    readonly end: Point2D;
    readonly tone: LightBeamTone;
    readonly delay: number;
    readonly duration: number;
    readonly tailLength: number;
    readonly retractSpan: number;
    readonly widthScale: number;
    readonly seed: number;
    readonly rippleOnStart: boolean;
    readonly rippleOnArrive: boolean;
    elapsed: number;
    started: boolean;
    arrived: boolean;
}

interface ActiveRipple {
    readonly x: number;
    readonly y: number;
    readonly tone: LightBeamTone;
    readonly duration: number;
    readonly maxRadius: number;
    elapsed: number;
}

const SAMPLE_COUNT = 10;

/**
 * High-FPS single-draw-call flowing light-beam & pile-ripple renderer inside Hand space.
 * Avoids expensive per-frame concave earcut triangulation and 32-segment circle tessellation:
 * uses progressive tapered stroke passes + lightweight 4-vertex diamond motes + reused Color scratch.
 */
export class CardLightBeamLayer {
    readonly node: Node;
    private readonly graphics: Graphics;
    private readonly beams: ActiveBeam[] = [];
    private readonly ripples: ActiveRipple[] = [];
    private readonly scratchColor = new Color(255, 255, 255, 255);
    private readonly ptsX = new Float32Array(SAMPLE_COUNT + 1);
    private readonly ptsY = new Float32Array(SAMPLE_COUNT + 1);
    private readonly normX = new Float32Array(SAMPLE_COUNT + 1);
    private readonly normY = new Float32Array(SAMPLE_COUNT + 1);
    private seedCounter = 1;

    constructor(parent: Node) {
        this.node = new Node('CardLightBeamLayer');
        this.node.layer = parent.layer;
        parent.addChild(this.node);
        this.node.setSiblingIndex(0);
        this.node.addComponent(UITransform);
        this.graphics = this.node.addComponent(Graphics);
        this.graphics.lineCap = Graphics.LineCap.ROUND;
        this.graphics.lineJoin = Graphics.LineJoin.ROUND;
    }

    get activeCount(): number {
        return this.beams.length + this.ripples.length;
    }

    spawnBeam(options: {
        start: Point2D;
        control: Point2D;
        end: Point2D;
        tone: LightBeamTone;
        delay?: number;
        duration: number;
        tailLength?: number;
        widthScale?: number;
        rippleOnStart?: boolean;
        rippleOnArrive?: boolean;
    }): void {
        this.beams.push({
            start: options.start,
            control: options.control,
            end: options.end,
            tone: options.tone,
            delay: options.delay ?? 0,
            duration: Math.max(0.08, options.duration),
            tailLength: options.tailLength ?? 0.46,
            retractSpan: 0.42,
            widthScale: options.widthScale ?? 1,
            seed: this.seedCounter++,
            rippleOnStart: !!options.rippleOnStart,
            rippleOnArrive: !!options.rippleOnArrive,
            elapsed: 0,
            started: false,
            arrived: false,
        });
    }

    spawnRipple(point: Point2D, tone: LightBeamTone, maxRadius = 32): void {
        this.ripples.push({
            x: point.x,
            y: point.y,
            tone,
            duration: 0.24,
            maxRadius,
            elapsed: 0,
        });
    }

    clear(): void {
        this.beams.length = 0;
        this.ripples.length = 0;
        if (this.graphics?.isValid) this.graphics.clear();
    }

    dispose(): void {
        this.clear();
        if (this.node?.isValid) this.node.destroy();
    }

    tick(dt: number): void {
        if (!this.graphics?.isValid) return;
        if (!this.beams.length && !this.ripples.length) return;
        const step = Math.max(0, Math.min(0.05, dt));

        if (this.node.getSiblingIndex() !== 0) {
            this.node.setSiblingIndex(0);
        }

        const g = this.graphics;
        g.clear();

        for (let i = this.beams.length - 1; i >= 0; i--) {
            const beam = this.beams[i];
            beam.elapsed += step;
            const activeTime = beam.elapsed - beam.delay;
            if (activeTime <= 0) continue;

            if (!beam.started) {
                beam.started = true;
                if (beam.rippleOnStart) this.spawnRipple(beam.start, beam.tone, 28);
            }

            const normT = activeTime / beam.duration;
            if (!beam.arrived && normT >= 1) {
                beam.arrived = true;
                if (beam.rippleOnArrive) this.spawnRipple(beam.end, beam.tone, 32);
            }

            const easedT = normT <= 1 ? easeFlightProgress(beam.tone, normT) : normT;
            const win = beamWindow(easedT, beam.tailLength, beam.retractSpan);
            if (win.alpha <= 0.01 && normT >= 1) {
                this.beams.splice(i, 1);
                continue;
            }
            if (win.alpha > 0.01) {
                this.drawBeam(g, beam, win.tail, win.head, win.alpha);
            }
        }

        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const ripple = this.ripples[i];
            ripple.elapsed += step;
            const u = ripple.elapsed / ripple.duration;
            if (u >= 1) {
                this.ripples.splice(i, 1);
                continue;
            }
            this.drawRipple(g, ripple, u);
        }
    }

    private setStroke(g: Graphics, rgba: readonly [number, number, number, number], alphaMul: number, width: number): void {
        const a = Math.round(rgba[3] * alphaMul);
        if (a <= 1) return;
        this.scratchColor.set(rgba[0], rgba[1], rgba[2], a);
        g.strokeColor = this.scratchColor;
        g.lineWidth = width;
    }

    private setFill(g: Graphics, rgba: readonly [number, number, number, number], alphaMul: number): boolean {
        const a = Math.round(rgba[3] * alphaMul);
        if (a <= 1) return false;
        this.scratchColor.set(rgba[0], rgba[1], rgba[2], a);
        g.fillColor = this.scratchColor;
        return true;
    }

    /** Zero-earcut progressive tapered stroke passes (outer veil + silk body + bright core + 4-vert diamond motes). */
    private drawBeam(g: Graphics, beam: ActiveBeam, t0: number, t1: number, alphaScale: number): void {
        const pal = PALETTES[beam.tone];
        const px = this.ptsX;
        const py = this.ptsY;
        const nx = this.normX;
        const ny = this.normY;

        for (let i = 0; i <= SAMPLE_COUNT; i++) {
            const t = t0 + ((t1 - t0) * i) / SAMPLE_COUNT;
            const pt = quadraticBezierPoint(beam.start, beam.control, beam.end, t);
            const tan = quadraticBezierTangent(beam.start, beam.control, beam.end, t);
            px[i] = pt.x;
            py[i] = pt.y;
            nx[i] = -tan.y;
            ny[i] = tan.x;
        }

        const ws = beam.widthScale;
        const strokeSlice = (
            startIdx: number,
            endIdx: number,
            rgba: readonly [number, number, number, number],
            alphaMul: number,
            width: number
        ) => {
            if (endIdx <= startIdx) return;
            const a = Math.round(rgba[3] * alphaMul);
            if (a <= 1) return;
            this.setStroke(g, rgba, alphaMul, width);
            g.moveTo(px[startIdx], py[startIdx]);
            for (let i = startIdx + 1; i <= endIdx; i++) g.lineTo(px[i], py[i]);
            g.stroke();
        };

        // 1. Soft atmospheric outer halo (front 70% tapered via 2 smooth overlapping strokes)
        strokeSlice(2, SAMPLE_COUNT, pal.halo, alphaScale * 0.72, 13 * ws);
        strokeSlice(5, SAMPLE_COUNT, pal.halo, alphaScale * 0.9, 19 * ws);

        // 2. Main silk stream body (needle-thin tail -> full body toward leading tip)
        strokeSlice(0, 4, pal.mid, alphaScale * 0.48, 2.2 * ws);
        strokeSlice(3, 7, pal.mid, alphaScale * 0.78, 5.2 * ws);
        strokeSlice(6, SAMPLE_COUNT, pal.mid, alphaScale, 8.2 * ws);

        // 3. Crisp luminous core filament
        strokeSlice(3, 7, pal.core, alphaScale * 0.65, 1.8 * ws);
        strokeSlice(6, SAMPLE_COUNT, pal.core, alphaScale, 3.0 * ws);

        // 4. Low-key leading head diamond-soft glint (8 vertices total vs 64-vertex circles)
        const hx = px[SAMPLE_COUNT];
        const hy = py[SAMPLE_COUNT];
        this.drawDiamond(g, hx, hy, 7.2 * ws, pal.head, alphaScale * 0.42);
        this.drawDiamond(g, hx, hy, 3.4 * ws, pal.head, alphaScale * 0.92);

        // 5. Three deterministic 4-vertex dust motes along wake
        for (let m = 0; m < 3; m++) {
            const idx = 3 + m * 3;
            const dir = (m + beam.seed) % 2 === 0 ? 1 : -1;
            const offset = dir * (5 + ((beam.seed * 7 + m * 5) % 8));
            const mx = px[idx] + nx[idx] * offset;
            const my = py[idx] + ny[idx] * offset + ((beam.seed + m) % 3) * 1.6;
            this.drawDiamond(g, mx, my, 1.9 + (m % 2) * 0.6, pal.mote, alphaScale * (0.55 + m * 0.15));
        }
    }

    private drawDiamond(
        g: Graphics,
        x: number,
        y: number,
        r: number,
        rgba: readonly [number, number, number, number],
        alphaMul: number
    ): void {
        if (!this.setFill(g, rgba, alphaMul)) return;
        g.moveTo(x, y + r);
        g.lineTo(x + r, y);
        g.lineTo(x, y - r);
        g.lineTo(x - r, y);
        g.close();
        g.fill();
    }

    private drawRipple(g: Graphics, ripple: ActiveRipple, progress: number): void {
        const pal = PALETTES[ripple.tone];
        const ease = 1 - (1 - progress) * (1 - progress);
        const fade = 1 - progress;
        const radius = 10 + (ripple.maxRadius - 10) * ease;

        // Lightweight 12-gon ring instead of heavy 32-seg circle + fill
        const sides = 12;
        this.setStroke(g, pal.ripple, fade, 1.35);
        for (let i = 0; i <= sides; i++) {
            const ang = (i / sides) * Math.PI * 2;
            const rx = ripple.x + Math.cos(ang) * radius;
            const ry = ripple.y + Math.sin(ang) * radius;
            if (i === 0) g.moveTo(rx, ry);
            else g.lineTo(rx, ry);
        }
        g.stroke();
    }
}
