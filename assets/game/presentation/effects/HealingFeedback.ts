import { Graphics, Label, Node, Sprite, UITransform, Vec3 } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import { HealingTrack } from './HealingMotion';

/** Attached to the player's existing blood fill and numerator. No actor overlay or extra hit target. */
export class HealingFeedback {
    private readonly track = new HealingTrack(motion.healing);
    private readonly amount: Node;
    private readonly labelOrigin = new Vec3();
    private readonly labelScale: Vec3;
    private readonly fillScale: Vec3;
    private readonly extent: UITransform;
    private readonly labelEdge: number;
    private brush?: Graphics;
    private readonly colors = {
        healCoral: inkColor(pigment.BattleControls.healCoral),
        healWarm: inkColor(pigment.BattleControls.healWarm),
        healSheen: inkColor(pigment.BattleControls.healSheen),
        healShade: inkColor(pigment.BattleControls.healShade),
        healEdge: inkColor(pigment.BattleControls.healEdge),
    };
    constructor(
        private readonly fill: Sprite,
        current: Label
    ) {
        this.amount = current.node;
        this.labelScale = this.amount.scale.clone();
        this.fillScale = fill.node.scale.clone();
        this.extent = fill.node.getComponent(UITransform)!;
        this.labelEdge = this.amount.getComponent(UITransform)!.width / 2;
    }

    // Called after normal layout, including reflows that don't change HP.
    render(hp: number, max: number, instant: boolean) {
        this.labelOrigin.set(this.amount.position);
        this.track.update(hp, max, instant);
        if (this.track.active) this.tick(0);
        else this.restore();
    }
    tick(dt: number) {
        if (!this.track.active) return;
        const f = this.track.step(dt, this.extent.width);
        if (!f) {
            this.restore();
            return;
        }
        const g = (this.brush ??= this.createBrush());
        g.node.active = true;
        g.clear();
        this.fill.fillRange = f.range;
        this.fill.node.setScale(this.fillScale.x, this.fillScale.y * f.height, 1);
        g.node.setScale(1, f.height, 1);
        // Scale towards the right edge to keep the slash and maximum value stationary.
        this.amount.setPosition(
            this.labelOrigin.x + this.labelEdge * (1 - f.digit),
            this.labelOrigin.y + f.lift,
            this.labelOrigin.z
        );
        this.amount.setScale(
            this.labelScale.x * f.digit,
            this.labelScale.y * f.digit,
            this.labelScale.z
        );
        for (const layer of f.layers) {
            const color = this.colors[layer.tone];
            color.a = Math.round(255 * layer.alpha);
            g.fillColor = color;
            const points = layer.points;
            g.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
            g.close();
            g.fill();
        }
    }
    reset() {
        this.restore();
        this.track.reset();
    }
    private createBrush() {
        const bar = this.fill.node;
        const node = new Node('HealingEdge');
        node.layer = bar.layer;
        node.addComponent(UITransform).setContentSize(this.extent.width, this.extent.height);
        bar.parent!.addChild(node);
        node.setSiblingIndex(bar.getSiblingIndex() + 1);
        node.setPosition(bar.position);
        return node.addComponent(Graphics);
    }
    private restore() {
        if (!this.brush?.node.active) return;
        this.brush.clear();
        this.brush.node.active = false;
        this.fill.fillRange = this.track.target;
        this.fill.node.setScale(this.fillScale);
        this.amount.setScale(this.labelScale);
        this.amount.setPosition(this.labelOrigin);
    }
}
