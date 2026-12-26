import { inkColor, pigment } from '../Palette';
import {
    _decorator,
    Color,
    Component,
    game,
    Graphics,
    Label,
    Node,
    Sprite,
    SpriteFrame,
    UITransform,
} from 'cc';
import { CampInstruments } from './CampInstruments';
import { CampBreeze } from './CampBreeze';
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
    @property(SpriteFrame) gear: SpriteFrame = null!;
    @property(SpriteFrame) balance: SpriteFrame = null!;
    stars: { x: number; y: number }[] = [];
    @property(ButtonPresentation) gate: ButtonPresentation | null = null;
    @property(ButtonPresentation) keeper: ButtonPresentation | null = null;
    @property(ButtonPresentation) bench: ButtonPresentation | null = null;
    @property(ButtonPresentation) warehouse: ButtonPresentation | null = null;
    @property(ButtonPresentation) journal: ButtonPresentation | null = null;
    @property(Node) journalAnchor: Node | null = null;
    private breeze?: CampBreeze;
    private landscape = false;
    private instruments?: CampInstruments;
    private readonly interest = {
        gate: false,
        bench: false,
        journal: false,
        keeper: false,
        warehouse: false,
    };
    private elapsed = 0;
    private tick = 0;
    private readonly states = new Map<ButtonPresentation, string>();
    private media: MediaQueryList | null = null;
    private cursor: string | null = null;
    private readonly light = inkColor(pigment.CampAtmosphere.light);

    onLoad(): void {
        this.media =
            typeof matchMedia === 'undefined'
                ? null
                : matchMedia('(prefers-reduced-motion: reduce)');
    }
    setPainting(sprite: Sprite, landscape: boolean, night: boolean): void {
        if (this.landscape !== landscape) this.states.clear();
        this.landscape = landscape;
        if (landscape && !this.instruments) {
            this.instruments = new CampInstruments(
                sprite,
                this.gear,
                this.balance,
                this.day,
                this.night
            );
        }
        this.instruments?.fit(sprite.getComponent(UITransform)!, landscape, night);
        if (!landscape) {
            this.breeze?.stop();
            return;
        }
        this.breeze ??= new CampBreeze(sprite);
        this.breeze.fit(night);
    }
    onEnable(): void {
        this.states.clear();
        this.update(0.05);
    }
    onDisable(): void {
        this.breeze?.stop();
        this.instruments?.reset();
        this.point(false);
    }
    onDestroy(): void {
        this.instruments?.dispose();
        this.breeze?.dispose();
    }
    private lit(button: ButtonPresentation | null): boolean {
        const state = button?.state;
        return state === 'hover' || state === 'pressed' || state === 'focus';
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
        dt = Math.min(dt, 0.08);
        if (this.landscape && this.breeze) {
            const reduced = !!this.media?.matches;
            if (reduced) this.breeze.stop();
            if (this.gate?.node.activeInHierarchy) {
                const f = this.interest;
                f.gate = this.lit(this.gate);
                f.bench = this.lit(this.bench);
                f.journal = this.lit(this.journal);
                f.keeper = this.lit(this.keeper);
                f.warehouse = this.lit(this.warehouse);
                if (!reduced)
                    this.breeze.update(dt, f.gate, f.bench, f.journal, f.keeper, f.warehouse);
                this.instruments?.update(dt, reduced, f);
            }
        }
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
            this.sign(button, this.lit(button), state === 'pressed');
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
        const gold = lit ? inkColor(pigment.CampAtmosphere.glowActive) : inkColor(pigment.CampAtmosphere.glowRest);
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
        g.fillColor = inkColor(pigment.CampAtmosphere.background);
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
        caption.color = lit ? inkColor(pigment.CampAtmosphere.textActive) : inkColor(pigment.CampAtmosphere.textRest);
        caption.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
        caption.horizontalAlign = Label.HorizontalAlign.CENTER;
        caption.enableOutline = true;
        caption.outlineWidth = 1.1;
        caption.outlineColor = inkColor(pigment.CampAtmosphere.outline);
        caption.enableShadow = true;
        caption.shadowColor = inkColor(pigment.CampAtmosphere.shadow);
        caption.shadowBlur = 4;
    }
}
