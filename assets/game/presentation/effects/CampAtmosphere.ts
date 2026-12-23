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
    @property(SpriteFrame) day: SpriteFrame = null!;
    @property(SpriteFrame) square: SpriteFrame = null!;
    @property(SpriteFrame) tall: SpriteFrame = null!;
    @property(SpriteFrame) night: SpriteFrame = null!;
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
        if (this.media?.matches || !this.stars.length) return;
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
        const up = button === this.warehouse;
        const centered = up || button === this.gate;
        const x = centered ? 0 : size.width / 2 - 8;
        const y = (up ? 1 : -1) * (size.height / 2 - 3);
        const gold = lit ? new Color(255, 238, 189) : new Color(229, 192, 130);
        g.clear();
        // A tapered line points to the object. No opaque button plate over the scene.
        const half = size.width / 2 - 8;
        const steps = 16;
        for (let i = 0; i < steps; i++) {
            const t = (i + 0.5) / steps;
            const alpha = centered ? 1 - Math.abs(t * 2 - 1) : t;
            g.fillColor = new Color(gold.r, gold.g, gold.b, 245 * alpha);
            g.rect(-half + (i * 2 * half) / steps, y - 0.5, (2 * half) / steps + 0.1, lit ? 2 : 1);
            g.fill();
        }
        const diamond = (r: number) => {
            g.moveTo(x, y + r);
            g.lineTo(x + r * 0.75, y);
            g.lineTo(x, y - r);
            g.lineTo(x - r * 0.75, y);
            g.close();
        };
        g.fillColor = new Color(20, 22, 33);
        g.lineWidth = 1.1;
        g.strokeColor = gold;
        diamond(7);
        g.fill();
        diamond(7);
        g.stroke();
        diamond(lit ? 4.8 : 3.6);
        g.fillColor = gold;
        g.fill();
        caption.node.setPosition(0, down ? -1 : 0);
        caption.color = lit ? new Color(255, 248, 221) : new Color(248, 238, 219);
        caption.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
        caption.horizontalAlign = Label.HorizontalAlign.CENTER;
        caption.enableOutline = true;
        caption.outlineWidth = 1.1;
        caption.outlineColor = new Color(8, 14, 30, 188);
        caption.enableShadow = true;
        caption.shadowColor = new Color(6, 11, 24, 241);
        caption.shadowBlur = 4;
    }
}
