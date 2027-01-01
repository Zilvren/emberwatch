import {
    _decorator, Color, Component, Graphics, Node, Sprite, SpriteFrame, Tween, tween, UIOpacity,
    UITransform, Vec3,
} from 'cc';
import type { SculptPose } from './ShoulderComposition';
import type { ShoulderLighting } from './ShoulderLighting';
const { ccclass } = _decorator;

function child(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.addComponent(UITransform);
    return node;
}

/** A painted sprite or clay figure. Only the visual moves, never the target,
 * health bar, impact anchor or the resting transform used for hit testing. */
@ccclass('WhiteboxActor')
export class WhiteboxActor extends Component {
    private art!: Sprite;
    private shadow: Graphics | null = null;
    private opacity!: UIOpacity;
    private player = false;
    private readonly home = new Vec3();
    private readonly impactOffset = new Vec3();
    private moving = false;
    private readonly neutral = new Color(0, 0, 0, 0);

    bind(frame: SpriteFrame, player: boolean): void {
        this.player = player;
        this.opacity = this.node.addComponent(UIOpacity);
        if (!player) this.shadow = child(this.node, 'ContactShadow').addComponent(Graphics);
        this.art = child(this.node, 'Clay').addComponent(Sprite);
        this.art.sizeMode = Sprite.SizeMode.CUSTOM;
        this.art.spriteFrame = frame;
        this.art.grayscale = true;
    }

    onEnable(): void {
        if (this.opacity) this.opacity.opacity = 255;
    }

    setPlayerFrame(frame: SpriteFrame, mirror: boolean): void {
        if (!this.player) return;
        this.art.spriteFrame = frame;
        this.art.node.setScale(mirror ? -1 : 1, 1, 1);
    }

    place(pose: SculptPose, light?: ShoulderLighting, room?: string): void {
        const { x, ground, width, height, clearance } = pose;
        this.node.setPosition(x, ground);
        this.node.getComponent(UITransform)!.setContentSize(width, height);
        this.art.getComponent(UITransform)!.setContentSize(width, height);
        if (light && pose.painted) light.applyPortrait(this.art, room);
        else if (light) light.apply(this.art, this.player ? 'hero' : 'opponent');
        else {
            this.art.customMaterial = null;
            this.art.grayscale = !pose.painted;
        }
        this.home.set(0, clearance + height / 2, 0);
        if (!this.moving) this.art.node.setPosition(this.home);
        this.impactOffset.set(this.player ? width * .117 : -width * .07,
            clearance + height * (this.player ? .62 : .48), 0);
        this.node.getChildByName('ImpactAnchor')!.setPosition(this.impactOffset);
        this.node.getChildByName('IntentAnchor')!.setPosition(0, pose.intentY - ground);
        this.node.getChildByName('VitalsAnchor')!.setPosition(pose.vitalsX - x, pose.vitalsY - ground);
        const target = this.node.getChildByName('TargetBounds')!;
        target.setPosition(0, (height + clearance) / 2);
        target.getComponent(UITransform)!.setContentSize(pose.targetWidth, pose.targetHeight);
        this.groundShadow(width, clearance, light);
    }

    private groundShadow(width: number, clearance: number, light?: ShoulderLighting): void {
        const shadow = this.shadow;
        if (!shadow) return;
        shadow.clear();
        if (light && !clearance) {
            light.groundShadow(shadow, width);
            return;
        }
        const radius = width * (clearance ? .35 : .5);
        // Soft outer penumbra and a tighter contact directly under grounded feet.
        for (let i = 0; i < 12; i++) {
            const t = 1 - i / 15;
            this.neutral.a = (clearance ? 6 : 10) + i;
            shadow.fillColor = this.neutral;
            shadow.ellipse(0, 2, radius * t, (3 + radius * .12) * t);
            shadow.fill();
        }
    }

    cancel(): void {
        if (!this.art) return;
        Tween.stopAllByTarget(this.art.node);
        Tween.stopAllByTarget(this.opacity);
        this.art.node.setPosition(this.home);
        this.moving = false;
    }

    play(
        kind: 'attack' | 'hurt' | 'prepare' | 'death',
        reduced: boolean,
        impact: () => void,
        complete: () => void,
        release?: () => void
    ): void {
        this.cancel();
        this.opacity.opacity = 255;
        if (reduced || !this.node.activeInHierarchy) {
            if (kind === 'death') this.opacity.opacity = 0;
            release?.();
            impact();
            complete();
            return;
        }
        if (kind === 'death') {
            impact();
            tween(this.opacity).to(.19, { opacity: 0 }, { easing: 'quadIn' }).call(complete).start();
            return;
        }

        this.moving = true;
        const direction = this.player ? 1 : -1;
        const offset = (x: number, y: number) => new Vec3(direction * x, this.home.y + y, 0);
        const action = tween(this.art.node);
        if (kind === 'attack') {
            action.to(.055, { position: offset(-4, 2) }, { easing: 'sineOut' })
                .call(() => release?.())
                .to(.075, { position: offset(this.player ? 7 : 24, this.player ? 0 : -4) },
                    { easing: 'quadIn' });
        } else if (kind === 'hurt') {
            action.to(.055, { position: offset(-9, 3) }, { easing: 'quadOut' });
        } else {
            action.to(.08, { position: offset(0, 5) }, { easing: 'sineOut' });
        }
        action.call(impact)
            .to(.125, { position: this.home.clone() }, { easing: 'sineOut' })
            .call(() => {
                this.moving = false;
                this.art.node.setPosition(this.home);
                complete();
            })
            .start();
    }
}
