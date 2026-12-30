import { Color, Graphics, Node, UITransform, Vec3 } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import { drawBlade, type Blade, type DoubleCut } from './BreakthroughMotion';
import { seriesPart, seriesBlade, seriesPath, type StrikeSeries } from './StrikeSeries';
import { StrikeSequence, strikeSize, type StrikePigment, type DrawFacet } from './StrikeMotion';

const settings = motion.strike;

interface Sweep {
    node: Node;
    brush: Graphics;
    draw: DrawFacet;
    size: number;
    age: number;
    slot: number;
    origin: Vec3;
    groupedSource?: StrikeSeries;
    blade: Blade;
    followAt: number;
}

interface PendingSeries {
    parent: Node;
    actor: Node;
    at: Vec3;
    size: number;
    slot: number;
    series: StrikeSeries;
    elapsed: number;
    next: number;
}

/** Render a confirmed contact, or the individual strokes of an aggregate attack. */
export class StrikeFlash {
    private readonly sequence = new StrikeSequence();
    private readonly live: Sweep[] = [];
    private readonly pending: PendingSeries[] = [];
    private readonly colors: Record<StrikePigment, Color> = {
        strikeRim: inkColor(pigment.BattleControls.strikeRim),
        strikeEdge: inkColor(pigment.BattleControls.strikeEdge),
        strikeIvory: inkColor(pigment.BattleControls.strikeIvory),
        strikeCore: inkColor(pigment.BattleControls.strikeCore),
    };

    hit(
        parent: Node,
        anchor: Vec3,
        body: UITransform,
        slot: number,
        part?: DoubleCut,
        series?: StrikeSeries
    ): void {
        const at = parent.getComponent(UITransform)!.convertToNodeSpaceAR(anchor);
        const size = strikeSize(body.width, body.height, settings);
        // Only attacks settled as a single total need an independent visual clock.
        if (series?.grouped) {
            this.pending.push({
                parent,
                actor: body.node,
                at,
                size,
                slot,
                series,
                elapsed: 0,
                next: 1,
            });
        }
        this.emit(parent, at, size, slot, part, series, series?.grouped ? series : undefined);
    }

    private emit(
        parent: Node,
        contact: Vec3,
        size: number,
        slot: number,
        part?: DoubleCut,
        series?: StrikeSeries,
        groupedSource?: StrikeSeries
    ): void {
        if (series) part = seriesPart(series.index, series.count);
        if (series && series.count > 2 && part !== 'heavy') {
            // If a new card flushes the timeline, don't leave the skipped beats stacked on one frame.
            for (let i = this.live.length - 1; i >= 0; --i)
                if (this.live[i].slot === slot && this.live[i].blade.part === 'light')
                    this.remove(i);
        }
        const first =
            part === 'heavy'
                ? this.live.find(
                      (s) =>
                          s.slot === slot &&
                          s.groupedSource === groupedSource &&
                          s.blade.part === 'opening' &&
                          s.followAt === Infinity
                  )
                : undefined;
        if (first) first.followAt = first.age;
        const at = first?.origin ?? contact;
        const cut = this.sequence.next(
            slot,
            settings,
            part ? (path) => seriesPath(path, part, series) : undefined
        );
        const blade = seriesBlade(settings, motion.breakthrough, part, series);
        const node = new Node('StrikeFlash');
        node.layer = parent.layer;
        node.addComponent(UITransform);
        node.setPosition(at.x + cut.x * size, at.y + cut.y * size, 0);
        node.angle = cut.angle;
        const brush = node.addComponent(Graphics);
        parent.addChild(node);
        if (series && series.count >= 3) node.setSiblingIndex(0);
        const draw: DrawFacet = (pigment, opacity, front, rear, radius) => {
            const color = this.colors[pigment];
            color.a = Math.round(255 * opacity);
            brush.fillColor = color;
            const mid = (front + rear) * 0.5;
            brush.moveTo(rear, 0);
            brush.lineTo(mid, radius);
            brush.lineTo(front, 0);
            brush.lineTo(mid, -radius);
            brush.close();
            brush.fill();
        };
        this.live.push({
            node,
            brush,
            draw,
            size,
            age: 0,
            slot,
            origin: at,
            groupedSource,
            blade,
            followAt: Infinity,
        });
        drawBlade(0, size, blade, draw);
    }

    tick(dt: number): void {
        if (!Number.isFinite(dt)) {
            this.clear();
            return;
        }
        for (let i = this.live.length - 1; i >= 0; --i) {
            const s = this.live[i];
            s.age += dt;
            if (!s.node.isValid) {
                this.remove(i);
                continue;
            }
            s.brush.clear();
            if (!drawBlade(s.age, s.size, s.blade, s.draw, s.followAt)) this.remove(i);
        }
        for (let i = this.pending.length - 1; i >= 0; --i) {
            const p = this.pending[i];
            p.elapsed += dt;
            if (
                !p.parent.isValid ||
                !p.parent.activeInHierarchy ||
                !p.actor.isValid ||
                !p.actor.activeInHierarchy
            ) {
                this.pending.splice(i, 1);
                continue;
            }
            while (p.next < p.series.count && p.elapsed + 1e-6 >= p.next * p.series.gap) {
                this.emit(
                    p.parent,
                    p.at,
                    p.size,
                    p.slot,
                    undefined,
                    {
                        ...p.series,
                        index: p.next++,
                    },
                    p.series
                );
            }
            if (p.next === p.series.count) this.pending.splice(i, 1);
        }
    }

    clear(): void {
        this.pending.length = 0;
        while (this.live.length) this.remove(this.live.length - 1);
        this.sequence.leaveBattle();
    }

    private remove(index: number) {
        const [s] = this.live.splice(index, 1);
        if (s.node.isValid) {
            s.node.active = false;
            s.node.destroy();
        }
    }
}
