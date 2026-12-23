import { pigment, inkColor } from '../Palette';
import { _decorator, Color, Component, Node, Sprite, UITransform, Vec3 } from 'cc';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
const { ccclass, property } = _decorator;
@ccclass('UIProgress')
export class UIProgress extends Component {
    @property key = '';
    @property(UITransform) track: UITransform | null = null;
    @property(UITransform) fill: UITransform | null = null;
    @property({ type: [Node] }) ticks: Node[] = [];
    @property(Color) filledColor = inkColor(pigment.UIProgress.filledColor);
    @property(Color) emptyColor = inkColor(pigment.UIProgress.emptyColor);
    private paintedFill?: Sprite;
    private marker?: Node;

    usePaintedFill(sprite: Sprite, marker: Node): void {
        this.paintedFill = sprite;
        this.marker = marker;
        sprite.type = Sprite.Type.FILLED;
        sprite.fillType = Sprite.FillType.HORIZONTAL;
        sprite.fillStart = 0;
    }

    setRatio(value: number): void {
        this.ticks.forEach((node, i) => {
            const graphic = node.getComponent(ShapeGraphic);
            if (graphic) {
                graphic.fill = i < this.ticks.length * value ? this.filledColor : this.emptyColor;
                graphic.redraw();
            }
        });
        const ratio = Math.max(0, Math.min(1, value));
        if (this.paintedFill && this.marker) {
            this.paintedFill.fillRange = ratio;
            this.paintedFill.node.active = ratio > 0;
            this.marker.active = ratio > 0 && ratio < 1;
            const width = this.paintedFill.node.getComponent(UITransform)!.width;
            this.marker.setPosition(width * (ratio - .5) - .75, 0);
            return;
        }
        if (!this.track || !this.fill) return;
        const w = this.track.width * ratio;
        this.fill.node.active = ratio > 0;
        if (ratio <= 0) return;
        this.fill.setContentSize(w, this.fill.height);
        const p = this.track.node.position;
        this.fill.node.setPosition(new Vec3(p.x - this.track.width / 2 + w / 2, p.y, p.z));
        this.fill.getComponent(ShapeGraphic)?.redraw();
    }
}
