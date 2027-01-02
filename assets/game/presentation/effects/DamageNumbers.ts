import { instantiate, Label, Node, Prefab, UIOpacity, UITransform, Vec3 } from 'cc';
import config from '../../../config/presentation/motion.json';
import { pigment, inkColor } from '../Palette';
import { EffectPresentation } from './EffectPresentation';
import { damageFont, numberFrame, numberPose, type NumberPose } from './DamageNumberMotion';
import type { VitalHit } from './VitalTimeline';

const settings = config.numbers;
const precision = 2;
interface Readout {
    root: Node;
    alpha: UIOpacity;
    anchor: Vec3;
    bounds: UITransform;
    slot: number;
    pose: NumberPose;
    age: number;
}

/** Hit numbers share the native text prefab but have independent timing per recipient. */
export class DamageNumbers {
    private readonly active: Readout[] = [];
    private readonly pool: Node[] = [];

    warm(template: Prefab, count = 4): void {
        while (this.pool.length < count) {
            const node = instantiate(template);
            node.getComponent(EffectPresentation)!.clip = null;
            node.active = false;
            this.pool.push(node);
        }
    }

    acquire(template: Prefab): Node {
        while (this.pool.length) {
            const node = this.pool.pop()!;
            if (node.isValid) {
                node.active = true;
                return node;
            }
        }
        const node = instantiate(template);
        node.getComponent(EffectPresentation)!.clip = null;
        return node;
    }

    show(
        root: Node,
        label: Label,
        hit: VitalHit,
        anchor: Vec3,
        bounds: UITransform,
        reduced: boolean
    ): void {
        const live = this.active.filter((a) => a.slot === hit.slot && a.alpha.opacity > 12);
        const pose = numberPose(
            hit,
            live.map((a) => a.pose.lane),
            settings
        );
        // A fourth simultaneous strike recycles only the oldest line of its own target.
        const previous = live.find((a) => a.pose.lane === pose.lane);
        if (previous) this.remove(this.active.indexOf(previous));

        // FloatUp remains the default for healing, drawing and other non-damage captions.
        root.getComponent(EffectPresentation)!.clip = null;
        label.useSystemFont = true;
        label.fontFamily = damageFont;
        label.isBold = true;
        label.fontSize = pose.size * precision;
        label.lineHeight = (pose.size + 5) * precision;
        label.enableWrapText = false;
        label.enableOutline = true;
        label.outlineWidth = settings.ink * precision;
        label.outlineColor = inkColor(pigment.BattleControls.vitalHitInk);
        label.color = inkColor(pigment.BattleControls[pose.color]);
        label.node.setScale(1 / precision, 1 / precision, 1);
        const alpha = label.node.getComponent(UIOpacity)!;
        const item = { root, alpha, anchor, bounds, slot: hit.slot, pose, age: 0 };
        this.active.push(item);
        this.paint(item, reduced);
    }

    update(dt: number, reduced: boolean): void {
        for (let i = this.active.length - 1; i >= 0; --i) {
            const item = this.active[i];
            item.age += dt;
            if (!item.root.isValid || item.age >= settings.life) this.remove(i);
            else this.paint(item, reduced);
        }
    }

    clear(): void {
        while (this.active.length) this.remove(this.active.length - 1);
    }

    dispose(): void {
        this.clear();
        while (this.pool.length) {
            const node = this.pool.pop()!;
            if (node.isValid) node.destroy();
        }
    }

    private remove(index: number): void {
        const [item] = this.active.splice(index, 1);
        if (!item.root.isValid) return;
        item.root.active = false;
        item.root.removeFromParent();
        if (this.pool.length < 8) this.pool.push(item.root);
        else item.root.destroy();
    }

    private paint(item: Readout, reduced: boolean): void {
        const { root, anchor, pose, alpha, bounds } = item;
        const frame = numberFrame(pose, item.age, settings, reduced);
        const limit = Math.max(0, bounds.width / 2 - settings.margin);
        const x = Math.max(-limit, Math.min(limit, anchor.x + frame.x));
        root.setPosition(x, anchor.y + frame.y, anchor.z);
        root.setScale(frame.scale, frame.scale, 1);
        alpha.opacity = frame.opacity;
    }
}
