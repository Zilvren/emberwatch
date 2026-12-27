import { Graphics, Node, UITransform } from 'cc';
import config from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import { shieldShards, vitalFrame, type VitalHit } from './VitalTimeline';

const timing = config.vitals;
const theme = pigment.BattleControls;

function graphics(root: Node, name: string, anchor: Node): Graphics {
    let node = root.getChildByName(name);
    if (!node) {
        node = new Node(name);
        node.layer = root.layer;
        root.addChild(node);
        node.addComponent(UITransform).setContentSize(1, 1);
    }
    node.setPosition(anchor.position);
    const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    graphics.clear();
    return graphics;
}

export class VitalImpact {
    private readonly line: Graphics;
    private readonly fragments: Graphics;
    private readonly width: number;
    private readonly warm = inkColor(theme.vitalTrail);
    private readonly bright = inkColor(theme.vitalFlash);
    private readonly color = inkColor(theme.vitalTrail);
    private start = 0;
    private end = 0;
    private edge = 0;
    private last = false;
    private age = Infinity;
    private broken = Infinity;
    private dx = 0;
    private dy = 0;

    constructor(private readonly root: Node) {
        const bar = root.getChildByName('BattleArt-blood')!;
        this.width = bar.getComponent(UITransform)!.width;
        this.line = graphics(root, 'LostHealth', bar);
        this.line.node.setSiblingIndex(bar.getSiblingIndex() + 1);
        this.fragments = graphics(root, 'ShieldBreak', root.getChildByName('ArmorShield')!);
    }

    hit(before: number, max: number, hit: VitalHit): void {
        const scale = this.width / max;
        if (before > hit.hp) {
            this.start = Math.max(before * scale, this.edge);
            this.end = hit.hp * scale;
            this.last = hit.count > 1 && hit.index === hit.count - 1;
            this.age = 0;
        }
        if (hit.guard === 0 && hit.absorbed > 0) this.broken = 0;
        this.update(0);
    }

    update(dt: number): void {
        if (this.age !== Infinity) {
            this.age += dt;
            const { edge, flash, recoil, complete } = vitalFrame(
                this.start,
                this.end,
                this.age,
                this.last,
                timing
            );
            this.edge = edge;
            const g = this.line;
            g.clear();
            if (edge - this.end > 0.12) {
                this.color.set(this.warm).lerp(this.bright, flash);
                this.color.a = Math.round(255 * (0.86 + 0.14 * flash));
                g.fillColor = this.color;
                g.rect(this.end - this.width / 2, -2.7, edge - this.end, 5.4);
                g.fill();
            }
            this.offset(recoil * 0.64, -recoil);
            if (complete) {
                this.age = Infinity;
                this.edge = 0;
            }
        }
        if (this.broken !== Infinity) {
            this.broken += dt;
            this.fragments.clear();
            if (this.broken >= timing.shatterTime) this.broken = Infinity;
            else this.scatter(this.broken);
        }
    }
    /** Preserve the native actor anchor through a window resize. */
    resetOffset(): void {
        this.offset(0, 0);
    }
    clear(): void {
        this.age = this.broken = Infinity;
        this.edge = 0;
        this.resetOffset();
        this.line.clear();
        this.fragments.clear();
    }
    private offset(x: number, y: number): void {
        if (this.dx === x && this.dy === y) return;
        const p = this.root.position;
        this.root.setPosition(p.x + x - this.dx, p.y + y - this.dy, p.z);
        this.dx = x;
        this.dy = y;
    }
    private scatter(age: number): void {
        const g = this.fragments;
        for (const part of shieldShards(age, timing)) {
            const ink = inkColor(part.tint);
            ink.a = part.alpha;
            g.fillColor = ink;
            part.points.forEach(([x, y], i) => {
                if (i) g.lineTo(x, y);
                else g.moveTo(x, y);
            });
            g.close();
            g.fill();
        }
    }
}
