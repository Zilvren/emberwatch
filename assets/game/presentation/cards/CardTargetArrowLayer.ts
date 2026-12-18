import { rgba, pigment } from '../Palette';
import { Color, Graphics, Node, Rect, UITransform, Vec2, Vec3 } from 'cc';
import { quadraticBezierPoint, type Point2D } from './CardMotionCurves';
import { clampReticleSize, sampleTargetArrow } from './CardTargetArrowMath';

interface ArrowPalette {
    readonly shadow: readonly [number, number, number, number];
    readonly spine: readonly [number, number, number, number];
    readonly body: readonly [number, number, number, number];
    readonly core: readonly [number, number, number, number];
    readonly reticle: readonly [number, number, number, number];
}

// Restrained dark-fantasy palettes matching Ashen Labyrinth antique-bronze & sunken-ember visuals:
// - aiming: weathered parchment-bronze
// - locked: sunken-lantern ember crimson with warm gold core
const AIMING_PALETTE: ArrowPalette = {
        shadow: rgba(pigment.arrow.shadow),
        spine: rgba(pigment.arrow.spine),
        body: rgba(pigment.arrow.body),
        core: rgba(pigment.arrow.core),
        reticle: rgba(pigment.arrow.reticle),
    };

const LOCKED_PALETTE: ArrowPalette = {
        shadow: rgba(pigment.lock.shadow),
        spine: rgba(pigment.lock.spine),
        body: rgba(pigment.lock.body),
        core: rgba(pigment.lock.core),
        reticle: rgba(pigment.lock.reticle),
    };

const SPINE_STEPS = 14;

/**
 * Single-draw-call dark-fantasy curved targeting arrow + enemy lock reticle.
 * Renders pure convex 3/4-vertex primitives & strokes with reused Color scratch (zero GC, 120fps).
 */
export class CardTargetArrowLayer {
    readonly node: Node;
    private readonly graphics: Graphics;
    private readonly parentTransform: UITransform;
    private readonly scratchColor = new Color(255, 255, 255, 255);
    private readonly scratchVec = new Vec3();
    private active = false;
    private cardId = '';
    private originLocal: Point2D = { x: 0, y: 0 };
    private tipLocal: Point2D = { x: 0, y: 0 };
    private lockedSlot = -1;
    private lockedBoxLocal: { cx: number; cy: number; width: number; height: number } | null = null;
    private reduced = false;
    private elapsed = 0;
    private flowPhase = 0;

    constructor(parent: Node) {
        this.parentTransform = parent.getComponent(UITransform) ?? parent.addComponent(UITransform);
        this.node = new Node('CardTargetArrowLayer');
        this.node.layer = parent.layer;
        parent.addChild(this.node);
        this.node.addComponent(UITransform);
        this.graphics = this.node.addComponent(Graphics);
        this.graphics.lineCap = Graphics.LineCap.ROUND;
        this.graphics.lineJoin = Graphics.LineJoin.ROUND;
        this.node.active = false;
    }

    get isActive(): boolean {
        return this.active;
    }

    show(
        cardId: string,
        originWorld: Vec2,
        tipWorld: Vec2,
        lockedSlot: number,
        lockedWorldBox: Rect | null,
        reduced: boolean,
        keepBehindDraggedCard = true,
        redrawNow = true
    ): void {
        this.cardId = cardId;
        this.reduced = reduced;
        this.originLocal = this.worldToLocal(originWorld.x, originWorld.y);
        this.tipLocal = this.worldToLocal(tipWorld.x, tipWorld.y);
        this.lockedSlot = lockedSlot;

        if (lockedSlot >= 0 && lockedWorldBox) {
            const minPt = this.worldToLocal(lockedWorldBox.xMin, lockedWorldBox.yMin);
            const maxPt = this.worldToLocal(lockedWorldBox.xMax, lockedWorldBox.yMax);
            const rawW = Math.abs(maxPt.x - minPt.x);
            const rawH = Math.abs(maxPt.y - minPt.y);
            const clamped = clampReticleSize(rawW, rawH);
            this.lockedBoxLocal = {
                cx: (minPt.x + maxPt.x) * 0.5,
                cy: (minPt.y + maxPt.y) * 0.5,
                width: clamped.width,
                height: clamped.height,
            };
        } else {
            this.lockedBoxLocal = null;
        }

        if (!this.active) {
            this.active = true;
            this.node.active = true;
            this.elapsed = 0;
            this.flowPhase = 0;
        }
        // Keep arrow cleanly behind an actively dragged card inside dragLayer, or on top otherwise.
        if (this.node.parent) {
            this.node.setSiblingIndex(keepBehindDraggedCard ? 0 : this.node.parent.children.length - 1);
        }
        if (redrawNow || this.reduced) this.redraw();
    }

    hide(): void {
        if (!this.active) return;
        this.active = false;
        this.cardId = '';
        this.lockedSlot = -1;
        this.lockedBoxLocal = null;
        if (this.graphics?.isValid) this.graphics.clear();
        if (this.node?.isValid) this.node.active = false;
    }

    tick(dt: number): void {
        if (!this.active || !this.graphics?.isValid) return;
        if (this.reduced) return;
        const step = Math.max(0, Math.min(0.05, dt));
        this.elapsed += step;
        const flowSpeed = this.lockedSlot >= 0 ? 1.85 : 1.25;
        this.flowPhase = (this.flowPhase + step * flowSpeed) % 1;
        this.redraw();
    }

    dispose(): void {
        this.hide();
        if (this.node?.isValid) this.node.destroy();
    }

    inspect(): {
        active: boolean;
        cardId: string;
        lockedSlot: number;
        origin: Point2D;
        tip: Point2D;
    } {
        return {
            active: this.active,
            cardId: this.cardId,
            lockedSlot: this.lockedSlot,
            origin: { x: Math.round(this.originLocal.x), y: Math.round(this.originLocal.y) },
            tip: { x: Math.round(this.tipLocal.x), y: Math.round(this.tipLocal.y) },
        };
    }

    private worldToLocal(wx: number, wy: number): Point2D {
        this.scratchVec.set(wx, wy, 0);
        const local = this.parentTransform.convertToNodeSpaceAR(this.scratchVec);
        return { x: local.x, y: local.y };
    }

    private setFill(rgba: readonly [number, number, number, number], alphaMul = 1): boolean {
        const a = Math.round(rgba[3] * alphaMul);
        if (a <= 1) return false;
        this.scratchColor.set(rgba[0], rgba[1], rgba[2], a);
        this.graphics.fillColor = this.scratchColor;
        return true;
    }

    private setStroke(rgba: readonly [number, number, number, number], width: number, alphaMul = 1): boolean {
        const a = Math.round(rgba[3] * alphaMul);
        if (a <= 1) return false;
        this.scratchColor.set(rgba[0], rgba[1], rgba[2], a);
        this.graphics.strokeColor = this.scratchColor;
        this.graphics.lineWidth = width;
        return true;
    }

    private redraw(): void {
        const g = this.graphics;
        g.clear();
        const locked = this.lockedSlot >= 0;
        const pal = locked ? LOCKED_PALETTE : AIMING_PALETTE;
        const pulse = this.reduced ? 0 : 0.5 + 0.5 * Math.sin(this.elapsed * 6.0);

        // 1. Forged corner-bracket lock reticle framing the hovered enemy
        if (locked && this.lockedBoxLocal) {
            this.drawReticle(g, this.lockedBoxLocal, pal, pulse);
        }

        // 2. Compute smooth Bezier arc + forward-marching chevron segments + tip spearhead
        const geom = sampleTargetArrow(this.originLocal, this.tipLocal, this.reduced ? 0.35 : this.flowPhase);
        if (geom.distance < 8) return;

        // 3. Subtle continuous spine thread beneath segments for unmistakable arc continuity
        this.drawSpine(g, geom.origin, geom.control, geom.tip, pal, locked);

        // 4. Forged segmented chevron kites marching from card rim toward target
        for (let i = 0; i < geom.nodes.length; i++) {
            const node = geom.nodes[i];
            if (node.alpha <= 0.02) continue;
            const s = node.scale * (locked ? 1.06 : 1.0);
            this.drawKiteSegment(g, node.x, node.y, node.tx, node.ty, s, node.alpha, pal);
        }

        // 5. Sharp forged barbed spearhead aligned with arrival tangent (2 convex blades, zero earcut)
        const headScale = locked ? 1.12 + pulse * 0.08 : 1.0;
        this.drawSpearhead(g, geom.head.x, geom.head.y, geom.head.tx, geom.head.ty, headScale, pal);
    }

    private drawSpine(
        g: Graphics,
        p0: Point2D,
        p1: Point2D,
        p2: Point2D,
        pal: ArrowPalette,
        locked: boolean
    ): void {
        const traceCurve = () => {
            for (let i = 0; i <= SPINE_STEPS; i++) {
                const t = (i / SPINE_STEPS) * 0.94;
                const pt = quadraticBezierPoint(p0, p1, p2, t);
                if (i === 0) g.moveTo(pt.x, pt.y);
                else g.lineTo(pt.x, pt.y);
            }
            g.stroke();
        };
        if (this.setStroke(pal.shadow, locked ? 6.4 : 5.2, 0.36)) traceCurve();
        if (this.setStroke(pal.spine, locked ? 2.8 : 2.1, 1)) traceCurve();
    }

    private drawKiteSegment(
        g: Graphics,
        x: number,
        y: number,
        tx: number,
        ty: number,
        scale: number,
        alpha: number,
        pal: ArrowPalette
    ): void {
        const nx = -ty;
        const ny = tx;

        const drawQuad = (fwd: number, back: number, halfW: number, sideBack: number) => {
            g.moveTo(x + tx * fwd, y + ty * fwd);
            g.lineTo(x - tx * sideBack + nx * halfW, y - ty * sideBack + ny * halfW);
            g.lineTo(x - tx * back, y - ty * back);
            g.lineTo(x - tx * sideBack - nx * halfW, y - ty * sideBack - ny * halfW);
            g.close();
            g.fill();
        };

        // Dark obsidian outline backing so chevrons stay crisp over both dark stone & bright lantern backdrops
        if (this.setFill(pal.shadow, alpha * 0.92)) {
            drawQuad(13.2 * scale, 10.0 * scale, 8.6 * scale, 4.2 * scale);
        }
        // Main forged antique-bronze / sunken-ember chevron kite
        if (this.setFill(pal.body, alpha)) {
            drawQuad(10.8 * scale, 7.6 * scale, 6.4 * scale, 3.2 * scale);
        }
        // Subtle luminous inner ridge near leading edge
        if (this.setFill(pal.core, alpha * 0.82)) {
            drawQuad(8.4 * scale, 2.2 * scale, 2.8 * scale, 1.4 * scale);
        }
    }

    private drawSpearhead(
        g: Graphics,
        x: number,
        y: number,
        tx: number,
        ty: number,
        scale: number,
        pal: ArrowPalette
    ): void {
        const nx = -ty;
        const ny = tx;
        // Anchor the needle tip right at the cursor (+4px forward for natural visual landing)
        const tipX = x + tx * 4 * scale;
        const tipY = y + ty * 4 * scale;

        const drawBarbedBlades = (len: number, wingBack: number, wingHalf: number, notchBack: number) => {
            const lx = tipX - tx * wingBack + nx * wingHalf;
            const ly = tipY - ty * wingBack + ny * wingHalf;
            const rx = tipX - tx * wingBack - nx * wingHalf;
            const ry = tipY - ty * wingBack - ny * wingHalf;
            const notchX = tipX - tx * notchBack;
            const notchY = tipY - ty * notchBack;
            const frontX = tipX + tx * (len - 28 * scale);
            const frontY = tipY + ty * (len - 28 * scale);

            // Two pure convex triangles -> zero concave triangulation
            g.moveTo(frontX, frontY);
            g.lineTo(lx, ly);
            g.lineTo(notchX, notchY);
            g.close();
            g.fill();

            g.moveTo(frontX, frontY);
            g.lineTo(notchX, notchY);
            g.lineTo(rx, ry);
            g.close();
            g.fill();
        };

        if (this.setFill(pal.shadow, 0.95)) {
            drawBarbedBlades(32 * scale, 31.5 * scale, 16.5 * scale, 21.5 * scale);
        }
        if (this.setFill(pal.body, 1)) {
            drawBarbedBlades(28 * scale, 28 * scale, 13.5 * scale, 18.5 * scale);
        }
        if (this.setFill(pal.core, 0.92)) {
            drawBarbedBlades(26 * scale, 21 * scale, 6.2 * scale, 14.5 * scale);
        }
    }

    private drawReticle(
        g: Graphics,
        box: { cx: number; cy: number; width: number; height: number },
        pal: ArrowPalette,
        pulse: number
    ): void {
        const breathe = (pulse - 0.5) * 7;
        const halfW = box.width * 0.5 + breathe;
        const halfH = box.height * 0.5 + breathe;
        const arm = Math.min(28, Math.max(18, Math.min(halfW, halfH) * 0.28));

        const strokeCorners = () => {
            const signs: readonly [number, number][] = [
                [-1, 1],
                [1, 1],
                [1, -1],
                [-1, -1],
            ];
            for (const [sx, sy] of signs) {
                const cx = box.cx + sx * halfW;
                const cy = box.cy + sy * halfH;
                g.moveTo(cx - sx * arm, cy);
                g.lineTo(cx, cy);
                g.lineTo(cx, cy - sy * arm);
            }
            g.stroke();
        };

        // Dark backing + glowing ember corner brackets
        if (this.setStroke(pal.shadow, 6.4, 0.78)) strokeCorners();
        if (this.setStroke(pal.reticle, 2.8, 0.92 + pulse * 0.08)) strokeCorners();
        if (this.setStroke(pal.core, 1.15, 0.7)) strokeCorners();
    }
}
