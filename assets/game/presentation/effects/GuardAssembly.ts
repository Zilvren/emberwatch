import { Color, director, Director, Graphics, Label, Mask, Node, Sprite, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import {
    guardCue,
    guardFrame,
    guardPlates,
    type GuardCue,
    type GuardShape,
    type GuardColor,
} from './GuardMotion';

const timing = motion.guard;

function layer(parent: Node, name: string, size: number) {
    const node = new Node(name);
    node.layer = parent.layer;
    node.addComponent(UITransform).setContentSize(size, size);
    parent.addChild(node);
    return node;
}

/** WebGL compiles the clear-stencil pass lazily on its first draw. Run it once
 * under the loading screen, without any colour output or gameplay callbacks. */
export function warmGuardStencil(parent: Node): void {
    const stencil = layer(parent, 'GuardStencilWarmup', 1);
    stencil.setPosition(-10000, -10000);
    stencil.addComponent(Mask);
    director.once(Director.EVENT_AFTER_DRAW, () => {
        if (stencil.isValid) stencil.destroy();
    });
}

function fill(g: Graphics, points: GuardShape, color: Color, alpha: number) {
    if (alpha < 0.003) return;
    g.fillColor = new Color(color.r, color.g, color.b, Math.round(color.a * alpha));
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    g.close();
    g.fill();
}

function assembly(sprite: Sprite) {
    const root = layer(sprite.node.parent!, 'GuardAssembly', 96);
    root.setSiblingIndex(sprite.node.getSiblingIndex() + 1);
    const pieces = guardPlates.map((part) => {
        const node = layer(root, part.name, 52);
        const mask = node.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_STENCIL;
        const clip = mask.subComp as Graphics;
        clip.clear();
        fill(clip, part.mask, Color.WHITE, 1);
        const copy = layer(node, 'GuardFace', 44).addComponent(Sprite);
        copy.sizeMode = Sprite.SizeMode.CUSTOM;
        copy.spriteFrame = sprite.spriteFrame;
        const edge = layer(node, 'Seam', 44).addComponent(Graphics);
        return { node, edge, seam: part.seam };
    });
    const light = layer(root, 'Light', 96).addComponent(Graphics);
    return { root, pieces, light };
}

/** One reusable assembly on the player meter. The input anchor and live number never move. */
export class GuardAssembly {
    private layers?: ReturnType<typeof assembly>;
    private cue?: GuardCue;
    private age = 0;
    private amount = 0;
    private readonly colors: Record<GuardColor, Color> = {
        guardCool: inkColor(pigment.BattleControls.guardCool),
        guardIvory: inkColor(pigment.BattleControls.guardIvory),
        guardLight: inkColor(pigment.BattleControls.guardLight),
        guardSilver: inkColor(pigment.BattleControls.guardSilver),
    };
    private readonly iconScale;
    private readonly digitScale;

    constructor(
        private readonly icon: Sprite,
        private readonly digit: Label
    ) {
        this.iconScale = icon.node.scale.clone();
        this.digitScale = digit.node.scale.clone();
    }

    prepare(): void {
        if (this.layers) return;
        this.layers = assembly(this.icon);
        this.layers.root.active = false;
    }

    change(before: number | undefined, amount: number, absorbed: number, instant: boolean): void {
        if (instant || !amount) {
            this.clear();
            return;
        }
        if (before === amount) return;
        const cue = guardCue(before, amount, absorbed);
        if (!cue) {
            this.clear();
            return;
        }
        this.cue = cue;
        this.age = 0;
        this.amount = amount;
        this.layers ??= assembly(this.icon);
        this.layers.root.active = true;
        this.tick(0);
    }

    tick(dt: number): void {
        if (!this.cue || !this.layers) return;
        this.age += dt;
        const pose = guardFrame(this.cue, this.age, this.amount, timing);
        if (!pose) {
            this.clear();
            return;
        }
        const { root, pieces, light } = this.layers;
        this.icon.enabled = !pose.pieces.length;
        this.icon.node.setScale(this.iconScale.x * pose.sx, this.iconScale.y * pose.sy, 1);
        root.setScale(pose.sx, pose.sy, 1);
        this.digit.node.setScale(this.digitScale.x * pose.digit, this.digitScale.y * pose.digit, 1);
        for (const [index, part] of pieces.entries()) {
            const at = pose.pieces[index];
            part.node.active = !!at;
            if (!at) continue;
            part.node.setPosition(at.x, at.y, 0);
            part.node.angle = at.angle;
            part.edge.clear();
            fill(part.edge, part.seam, this.colors[at.edge], 0.8);
        }
        light.clear();
        for (const f of pose.glints) fill(light, f.shape, this.colors[f.tone], f.alpha);
    }

    clear(): void {
        if (!this.cue || !this.layers) return;
        this.cue = undefined;
        this.layers.root.active = false;
        this.layers.light.clear();
        this.icon.enabled = true;
        this.icon.node.setScale(this.iconScale);
        this.digit.node.setScale(this.digitScale);
    }
}
