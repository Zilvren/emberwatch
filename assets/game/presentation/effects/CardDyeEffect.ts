import { Color, Graphics, Material, Node, Sprite, SpriteFrame, Texture2D, UITransform, Vec4 } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import { drawDye, dyeFrame, dyePalette, type DyeEvent, type InkBrush } from './CardDyeMotion';
import { dyePaper, paperHeight, paperWidth } from './DyePaper';

export function createDyePaper() {
    const texture = new Texture2D();
    texture.reset({width: paperWidth, height: paperHeight, format: Texture2D.PixelFormat.RGBA8888});
    texture.uploadData(dyePaper());
    return texture;
}

export interface DyeCue {
    event: DyeEvent;
    paper: Texture2D;
    dealing: boolean;
}

const tones = ['dyeShadow', 'dyeDeep', 'dyeInk', 'dyeWash', 'dyeEdge', 'dyeGlint'];
const dry = new Vec4();

function brush(parent: Node, name: string, y: number, colors: Color[]): InkBrush & { graphics: Graphics } {
    const n = new Node(name);
    n.layer = parent.layer;
    n.parent = parent;
    n.setPosition(0, y, 0);
    n.addComponent(UITransform);
    const g = n.addComponent(Graphics);
    return {
        graphics: g,
        begin(shade, opacity) {
            const c = colors[shade];
            c.a = Math.round(255 * opacity);
            g.fillColor = c;
        },
        moveTo: (x,y) => g.moveTo(x,y),
        lineTo: (x,y) => g.lineTo(x,y),
        ellipse: (x,y,rx,ry) => g.ellipse(x,y,rx,ry),
        fill() { g.close(); g.fill(); },
    };
}

/** The printed face already has its resolved values. Only defer the visible die until the drop lands. */
export class CardDyeEffect {
    private readonly pen: ReturnType<typeof brush>;
    private readonly front: ReturnType<typeof brush>;
    private readonly origin;
    private readonly scale;
    private readonly flow = new Vec4();
    private finalDivider: SpriteFrame | null = null;
    private finalDie: SpriteFrame | null = null;
    private stamped = false;
    private elapsed = 0;
    waiting: boolean;

    constructor(
        readonly cue: DyeCue,
        root: Node,
        art: Sprite,
        private readonly material: Material,
        private readonly divider: Sprite,
        private readonly die: Sprite,
        private readonly oldDivider: SpriteFrame | null,
        private readonly oldDie: SpriteFrame | null
    ) {
        this.waiting = cue.dealing;
        this.origin = die.node.position.clone();
        this.scale = die.node.scale.clone();
        const y = divider.node.parent!.position.y + this.origin.y;
        const colors = dyePalette(pigment.CardDye, cue.event.suit).map(inkColor);
        const size = art.node.getComponent(UITransform)!;
        const w = size.width / paperWidth, h = size.height / paperHeight;
        const left = .5 - w / 2 + art.node.position.x / paperWidth;
        const bottom = art.node.position.y - size.height / 2 - y;
        material.setProperty('dyePaper', cue.paper);
        material.setProperty('dyeRect', new Vec4(w, -h, left, 1 - (bottom + 8) / paperHeight));
        colors.forEach(({r,g,b}, i) => material.setProperty(tones[i], new Vec4(r / 255, g / 255, b / 255, 1)));
        this.pen = brush(root, 'InkStroke', y, colors);
        const trim = root.getChildByName('CardTrimSurface');
        if (trim) this.pen.graphics.node.setSiblingIndex(trim.getSiblingIndex());
        this.front = brush(root, 'ReturningDrop', y, colors);
        this.refreshStamp();
    }

    /** A second selection, aim or stamina update may repaint the same card mid-stroke. */
    refreshStamp() {
        this.finalDivider = this.divider.spriteFrame;
        this.finalDie = this.die.spriteFrame;
        this.stamp(this.stamped);
    }

    private stamp(done: boolean) {
        this.divider.spriteFrame = done ? this.finalDivider : this.oldDivider;
        this.die.spriteFrame = done ? this.finalDie : this.oldDie;
        this.die.node.active = !!this.die.spriteFrame;
        this.stamped = done;
    }

    tick(dt: number): boolean {
        if (this.waiting) return false;
        const cfg = motion.dye;
        this.elapsed += Math.max(0, dt);
        if (this.elapsed >= cfg.duration) return true;
        const f = dyeFrame(this.elapsed / cfg.duration, cfg);
        this.flow.set(f.reach, f.wet, cfg.pigment, cfg.rim);
        this.material.setProperty('dyeFlow', this.flow);
        this.pen.graphics.clear();
        this.front.graphics.clear();
        drawDye(f, cfg, this.pen, this.front);
        if (this.stamped !== f.stamped) this.stamp(f.stamped);
        this.die.node.setScale(this.scale.x * f.scaleX, this.scale.y * f.scaleY, this.scale.z);
        this.die.node.setPosition(this.origin.x, this.origin.y + f.shiftY, this.origin.z);
        return false;
    }

    finish() {
        if (this.material.isValid) this.material.setProperty('dyeFlow', dry);
        if (this.die.node?.isValid && this.divider.node?.isValid) {
            this.stamp(true);
            this.die.node.setPosition(this.origin);
            this.die.node.setScale(this.scale);
        }
        for (const {graphics} of [this.pen, this.front]) {
            if (!graphics.node?.isValid) continue;
            graphics.node.active = false;
            graphics.node.destroy();
        }
    }

    inspect() {
        return {waiting: this.waiting, progress: this.elapsed / motion.dye.duration, stamped: this.stamped};
    }
}
