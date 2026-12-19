import { Node, Rect, Size, Sprite, SpriteFrame, UITransform, Vec2 } from 'cc';
import type { PortraitMapLayout } from './PortraitMapLayout';

/** Crop the original 1440×900 atlas in memory. Keep the painted corners and stretch only the plain centre. */
function slice(
    source: SpriteFrame,
    x: number,
    y: number,
    w: number,
    h: number,
    side: number,
    cap: number
): SpriteFrame {
    const frame = new SpriteFrame();
    frame.reset({
        texture: source.texture,
        rect: new Rect(x, y, w, h),
        originalSize: new Size(w, h),
        offset: new Vec2(),
        isRotate: false,
    });
    frame.packable = false;
    frame.insetLeft = frame.insetRight = side;
    frame.insetTop = frame.insetBottom = cap;
    return frame;
}

function painted(parent: Node, name: string, frame: SpriteFrame): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.addComponent(UITransform);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.type = Sprite.Type.SLICED;
    sprite.trim = false;
    sprite.spriteFrame = frame;
    return node;
}

/** The desktop legend is baked into the right roller. Mirror the unobstructed left one on phones. */
export class PortraitParchment {
    readonly root = new Node('PortraitScroll');
    private readonly paper: Node;
    private readonly rollers: Node[];
    private readonly paperFrame: SpriteFrame;
    private readonly rollerFrame: SpriteFrame;
    readonly legendFrame: SpriteFrame;

    constructor(background: Node, source: SpriteFrame) {
        this.root.layer = background.layer;
        this.root.parent = background.parent;
        this.root.setSiblingIndex(background.getSiblingIndex() + 1);
        this.paperFrame = slice(source, 245, 48, 902, 808, 210, 280);
        this.rollerFrame = slice(source, 131, 48, 114, 808, 0, 280);
        this.legendFrame = slice(source, 1154, 224, 235, 510, 26, 28);
        this.paper = painted(this.root, 'ScrollPaper', this.paperFrame);
        this.rollers = ['LeftRoller', 'RightRoller'].map((name) =>
            painted(this.root, name, this.rollerFrame)
        );
    }

    fit(layout: PortraitMapLayout): void {
        const scale = 0.45;
        const height = layout.paperHeight / scale;
        this.root.active = true;
        this.root.setPosition(0, layout.paperY);
        this.paper.setScale(scale, scale, 1);
        this.paper
            .getComponent(UITransform)!
            .setContentSize((layout.designWidth - 54) / scale, height);
        this.rollers.forEach((roller, index) => {
            const direction = index ? 1 : -1;
            roller.setScale((-direction * 28) / 114, scale, 1);
            roller.setPosition(direction * (layout.designWidth / 2 - 14), 0);
            roller.getComponent(UITransform)!.setContentSize(114, height);
        });
    }

    destroy(): void {
        this.paperFrame.destroy();
        this.rollerFrame.destroy();
        this.legendFrame.destroy();
    }
}
