import { Color, instantiate, Node, Sprite, UIOpacity } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { applyWagerBadge } from '../ui/MagicianArt';
import { tiles } from '../ui/MagicianReadoutModel';
import hud from '../../../config/presentation/battle-hud.json';
import { tornTicketFrames, wagerTearPose } from './StatusMotion';

type Pose = ReturnType<typeof wagerTearPose>['digit'];

function piece(parent: Node, source: Node, tile?: number) {
    const node = instantiate(source);
    node.parent = parent;
    const alpha = node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
    const sprite = node.getComponent(Sprite);
    if (sprite && tile !== undefined) applyWagerBadge(sprite, tile);
    const tint = new Color();
    const { x, y } = source.position;
    return (pose?: Pose) => {
        node.active = !!pose && pose.alpha > 0;
        if (!pose || !node.active) return;
        node.setPosition(x + pose.x, y + pose.y);
        node.setScale(pose.scale, pose.scale, 1);
        node.angle = pose.angle;
        alpha.opacity = Math.round(255 * pose.alpha);
        if (sprite) {
            sprite.grayscale = pose.shade > .54;
            tint.set(255 - 98 * pose.shade, 255 - 82 * pose.shade, 255 - 54 * pose.shade, 255);
            sprite.color = tint;
        }
    };
}

/** A short-lived copy of the outgoing ticket. No input handlers or gameplay state. */
export class WagerTear {
    private readonly root = new Node('WagerTear');
    private readonly whole: ReturnType<typeof piece>;
    private readonly top: ReturnType<typeof piece>;
    private readonly bottom: ReturnType<typeof piece>;
    private readonly amount: ReturnType<typeof piece>;

    constructor(parent: Node, icon: Node, amount: Node, tile: number) {
        this.root.layer = parent.layer;
        this.root.parent = parent;
        this.root.setPosition(icon.parent!.position);
        const [upper, lower] = tornTicketFrames(tile - tiles.badges, hud.magician.badges);
        this.whole = piece(this.root, icon, tile);
        this.top = piece(this.root, icon, upper);
        this.bottom = piece(this.root, icon, lower);
        this.amount = piece(this.root, amount);
    }

    draw(age: number): void {
        const pose = wagerTearPose(age, motion.status);
        this.whole(pose.whole);
        this.top(pose.top);
        this.bottom(pose.bottom);
        this.amount(pose.digit);
    }

    dispose(): void {
        this.root.active = false;
        this.root.destroy();
    }
}
