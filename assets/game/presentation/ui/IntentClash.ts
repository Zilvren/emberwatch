import { Color, Graphics, Node, Sprite, UIOpacity, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { intentGlints, intentPose, intentReturn } from '../effects/IntentMotion';
import { applyBattleFrame } from './BattleHudArt';

const settings = motion.intent;

// The partner can be cloned after a solo encounter. Reuse any already-authored children.
function part(parent: Node, name: string): Node {
    const existing = parent.getChildByName(name);
    if (existing) return existing;
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform);
    return node;
}

function blade(root: Node, name: string): Node {
    const node = part(root, name);
    applyBattleFrame(node.getComponent(Sprite) ?? node.addComponent(Sprite), 'sword');
    return node;
}

/** Only the glyph moves. Keep the amount and inspection bounds in their native layout. */
export class IntentClash {
    private readonly opacity: UIOpacity;
    private readonly original: Sprite;
    private readonly root: Node;
    private readonly left: Node;
    private readonly right: Node;
    private readonly flash: Graphics;
    private readonly ivory = new Color(255, 243, 204);
    private phase: 'idle' | 'windup' | 'contact' | 'spent' | 'return' = 'idle';
    private age = 0;
    private turn = 0;

    constructor(
        node: Node,
        private readonly glyph: Node
    ) {
        this.opacity = node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
        this.original = glyph.getComponent(Sprite)!;
        this.root = part(glyph, 'IntentClash');
        this.root.active = false;
        this.right = blade(this.root, 'RightHilt');
        this.left = blade(this.root, 'LeftHilt');
        const light = part(this.root, 'SteelContact');
        this.flash = light.getComponent(Graphics) ?? light.addComponent(Graphics);
        this.reset();
    }

    private close(phase: 'idle' | 'spent' | 'return'): void {
        this.phase = phase;
        this.age = 0;
        this.root.active = false;
        this.original.enabled = true;
        this.opacity.opacity = phase === 'idle' ? 255 : 0;
    }

    reset(): void {
        this.turn = 0;
        this.close('idle');
    }

    sync(turn: number, acted: boolean, instant: boolean): void {
        // An earlier slot in a resumed turn has already acted, even without a local animation.
        if (acted) this.close('spent');
        else if (instant) this.close('idle');
        else if (this.turn !== turn && this.phase !== 'idle') this.close('return');
        this.turn = turn;
    }

    begin(): void {
        if (!this.glyph.activeInHierarchy) return;
        const box = this.glyph.getComponent(UITransform)!;
        const bounds = this.right.getComponent(UITransform)!;
        this.root.setScale(box.width / bounds.width, box.height / bounds.height, 1);
        this.phase = 'windup';
        this.age = 0;
        this.original.enabled = false;
        this.root.active = true;
        this.draw();
    }

    contact(): void {
        if (this.phase !== 'windup') return;
        this.phase = 'contact';
        this.age = 0;
        this.draw();
    }

    tick(dt: number): void {
        if (this.phase === 'idle' || this.phase === 'spent') return;
        if (!Number.isFinite(dt)) return this.close('idle');
        this.age += dt;
        if (this.phase === 'return') {
            if (this.age >= settings.returnTime) this.close('idle');
            else this.opacity.opacity = Math.round(255 * intentReturn(this.age, settings));
        } else if (this.phase === 'contact' && this.age >= settings.exit) {
            this.close('spent');
        } else this.draw();
    }

    private draw(): void {
        const hit = this.phase === 'contact';
        const pose = intentPose(hit ? settings.opening : this.age, hit ? this.age : null, settings);
        this.right.angle = pose.angle;
        this.left.angle = -pose.angle;
        this.right.setPosition(pose.x, pose.y);
        this.left.setPosition(-pose.x, pose.y);
        this.opacity.opacity = Math.round(255 * pose.opacity);
        const g = this.flash;
        g.clear();
        if (!pose.light) return;
        this.ivory.a = Math.round(255 * pose.light);
        g.fillColor = this.ivory;
        for (const points of intentGlints(pose)) {
            g.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
            g.close();
            g.fill();
        }
    }
}
