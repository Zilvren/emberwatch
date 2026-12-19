import { pigment, inkColor } from '../Palette';
import { _decorator, Color, Component, Graphics, JsonAsset, Node, Sprite, SpriteFrame, Tween, tween, UITransform, Vec3 } from 'cc';
const { ccclass, property, requireComponent, executeInEditMode } = _decorator;

/** The deck is a small stack of worn cards, using the same ink and canvas as the actors. */
@ccclass('DeckStackGraphic')
@executeInEditMode
@requireComponent(Graphics)
export class DeckStackGraphic extends Component {
    @property(JsonAsset) theme: JsonAsset | null = null;
    @property(Sprite) painted: Sprite | null = null;
    @property(Node) rearLeaf: Node | null = null;
    @property(Node) middleLeaf: Node | null = null;
    illustration: Sprite | null = null;
    private count = -1;
    private readonly baseScale = new Vec3(1, 1, 1);
    private baseScaleCaptured = false;

    get cardBackFrame(): SpriteFrame | null {
        return (
            this.rearLeaf?.getComponent(Sprite)?.spriteFrame ??
            this.middleLeaf?.getComponent(Sprite)?.spriteFrame ??
            this.painted?.spriteFrame ??
            null
        );
    }

    pulse(kind: 'draw' | 'discard', reduced = false): void {
        if (reduced || !this.node?.isValid) return;
        if (!this.baseScaleCaptured) {
            this.baseScale.set(this.node.scale);
            this.baseScaleCaptured = true;
        }
        Tween.stopAllByTarget(this.node);
        const sx = this.baseScale.x;
        const sy = this.baseScale.y;
        const sz = this.baseScale.z;
        this.node.setScale(sx, sy, sz);
        if (kind === 'draw') {
            tween(this.node)
                .to(0.045, { scale: new Vec3(sx * 0.94, sy * 0.94, sz) }, { easing: 'quadOut' })
                .to(0.075, { scale: new Vec3(sx * 1.07, sy * 1.07, sz) }, { easing: 'quadOut' })
                .to(0.09, { scale: new Vec3(sx, sy, sz) }, { easing: 'sineOut' })
                .start();
        } else {
            tween(this.node)
                .to(0.055, { scale: new Vec3(sx * 1.1, sy * 1.1, sz) }, { easing: 'quadOut' })
                .to(0.06, { scale: new Vec3(sx * 0.97, sy * 0.97, sz) }, { easing: 'sineInOut' })
                .to(0.08, { scale: new Vec3(sx, sy, sz) }, { easing: 'sineOut' })
                .start();
        }
    }

    setCount(count: number): void {
        if (this.count === count) return;
        this.count = count;
        if (this.rearLeaf) this.rearLeaf.active = count >= 3;
        if (this.middleLeaf) this.middleLeaf.active = count >= 2;
        if (this.painted) this.painted.color = count ? Color.WHITE : inkColor(pigment.DeckStackGraphic.setCountPaintedColor);
        if (this.illustration) this.illustration.color = count ? Color.WHITE : inkColor(pigment.BattleControls.emptyPile);
    }
    onEnable(): void {
        this.node.on(Node.EventType.SIZE_CHANGED, this.redraw, this);
        this.redraw();
    }
    onDisable(): void {
        Tween.stopAllByTarget(this.node);
        if (this.baseScaleCaptured) this.node.setScale(this.baseScale);
        this.node.off(Node.EventType.SIZE_CHANGED, this.redraw, this);
    }
    redraw(): void {
        const g = this.getComponent(Graphics),
            size = this.getComponent(UITransform)?.contentSize;
        if (!g || !size) return;
        g.clear();
        if (this.painted) return;
        const w = size.width / 2 - 5,
            h = size.height / 2 - 5,
            colors = this.theme?.json?.colors,
            paper = new Color().fromHEX(colors?.paper ?? '#e2dac7'),
            shade = new Color().fromHEX(colors?.paperShade ?? '#c7c1af'),
            ink = new Color().fromHEX(colors?.line ?? '#727263');
        for (let layer = 2; layer >= 0; layer--) {
            const x = layer * 2,
                y = layer * 2;
            g.fillColor = layer ? shade : paper;
            g.strokeColor = ink;
            g.lineWidth = 1;
            g.moveTo(-w + x + 3, -h + y);
            g.lineTo(w + x, -h + y + 0.4);
            g.lineTo(w + x, h + y - 3);
            g.lineTo(w + x - 3, h + y);
            g.lineTo(-w + x, h + y - 0.5);
            g.close();
            g.fill();
            g.stroke();
        }
        g.strokeColor = new Color().fromHEX(colors?.lineSoft ?? '#b3b09a');
        g.lineWidth = 0.8;
        g.rect(-w + 5, -h + 5, w * 2 - 10, h * 2 - 10);
        g.stroke();
        g.strokeColor = ink;
        g.lineWidth = 1.1;
        for (let card = 2; card >= 0; card--) {
            const x = card * 3 - 11,
                y = card * 2 + 3;
            g.moveTo(x, y);
            g.lineTo(x + 15, y + 2);
            g.lineTo(x + 13, y + 22);
            g.lineTo(x - 2, y + 20);
            g.close();
            g.stroke();
        }
        g.strokeColor = new Color().fromHEX(colors?.lineSoft ?? '#b3b09a');
        g.moveTo(-w + 7, -h + 10);
        g.lineTo(-w + 18, -h + 9);
        g.stroke();
    }
}
