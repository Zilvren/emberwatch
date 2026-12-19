import {
    _decorator,
    Color,
    Component,
    game,
    Graphics,
    Label,
    Node,
    SpriteFrame,
    UITransform,
} from 'cc';
import { ButtonAction } from '../ui/ButtonAction';
import { ButtonPresentation } from '../ui/ButtonPresentation';
const { ccclass, property, requireComponent } = _decorator;

@ccclass('CampAtmosphere')
@requireComponent(Graphics)
export class CampAtmosphere extends Component {
    @property(SpriteFrame) landscape: SpriteFrame = null!;
    @property(SpriteFrame) square: SpriteFrame = null!;
    @property(SpriteFrame) tall: SpriteFrame = null!;
    @property(SpriteFrame) wide: SpriteFrame = null!;
    stars: { x: number; y: number }[] = [];
    @property(ButtonPresentation) gate: ButtonPresentation | null = null;
    @property(ButtonPresentation) keeper: ButtonPresentation | null = null;
    @property(ButtonPresentation) bench: ButtonPresentation | null = null;
    @property(ButtonPresentation) warehouse: ButtonPresentation | null = null;
    @property(ButtonPresentation) journal: ButtonPresentation | null = null;
    @property(Node) journalAnchor: Node | null = null;
    private elapsed = 0;
    private tick = 0;
    private readonly states = new Map<ButtonPresentation, string>();
    private media: MediaQueryList | null = null;
    private cursor: string | null = null;
    private readonly light = new Color(225, 235, 255, 0);

    onLoad(): void {
        this.media =
            typeof matchMedia === 'undefined'
                ? null
                : matchMedia('(prefers-reduced-motion: reduce)');
    }
    onEnable(): void {
        this.states.clear();
        this.update(0.05);
    }
    onDisable(): void {
        this.point(false);
    }
    private point(over: boolean): void {
        const style = game.canvas?.style;
        if (!style) return;
        if (over && this.cursor === null) {
            this.cursor = style.cursor;
            style.cursor = 'pointer';
        } else if (!over && this.cursor !== null) {
            style.cursor = this.cursor;
            this.cursor = null;
        }
    }
    update(dt: number): void {
        this.elapsed += dt;
        this.tick += dt;
        if (this.tick < 1 / 24) return;
        this.tick = 0;
        let hovering = false;
        for (const button of [this.gate, this.keeper, this.bench, this.warehouse, this.journal]) {
            if (!button) continue;
            const state = button.state;
            hovering ||= state === 'hover';
            if (this.states.get(button) === state) continue;
            this.states.set(button, state);
            this.sign(
                button,
                state === 'pressed' || state === 'hover' || state === 'focus',
                state === 'pressed'
            );
        }
        this.point(hovering);
        const sky = this.getComponent(Graphics)!;
        sky.clear();
        if (this.media?.matches) return;
        this.stars.forEach(({ x, y }, i) => {
            const pulse = Math.max(0, Math.sin(this.elapsed * (1.12 + 0.07 * i) + i * 1.57));
            if (pulse < 0.2) return;
            this.light.a = Math.floor(156 * pulse * pulse);
            sky.fillColor = this.light;
            sky.circle(x, y, 0.9 + pulse * 0.85);
            sky.fill();
        });
    }
    private sign(button: ButtonPresentation, lit: boolean, down: boolean): void {
        const caption = button.getComponent(ButtonAction)?.caption;
        if (!caption) return;
        const surface = caption.node.parent!;
        const g = surface.getComponent(Graphics)!;
        const size = surface.getComponent(UITransform)!;
        const gate = button === this.gate;
        const w = size.width / 2,
            h = size.height / 2;
        const contour = (inset: number) => {
            const x = w - inset,
                y = h - inset;
            g.moveTo(-x, 0);
            g.lineTo(-x + 9, y);
            g.lineTo(x - 9, y);
            g.lineTo(x, 0);
            g.lineTo(x - 9, -y);
            g.lineTo(-x + 9, -y);
            g.close();
        };
        g.clear();
        g.fillColor = lit ? new Color(67, 49, 40, 238) : new Color(13, 16, 25, gate ? 141 : 184);
        contour(0);
        g.fill();
        g.lineWidth = gate ? 1.6 : 1;
        g.strokeColor = new Color(220, 183, 130, lit ? 252 : gate ? 176 : 124);
        contour(1);
        g.stroke();
        if (gate || lit) {
            g.strokeColor = new Color(230, 206, 163, lit ? 130 : 68);
            contour(4);
            g.stroke();
        }
        caption.node.setPosition(0, down ? -1 : 1);
        caption.color = lit ? new Color(255, 240, 203) : new Color(237, 223, 197);
        caption.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
        caption.horizontalAlign = Label.HorizontalAlign.CENTER;
    }
}
