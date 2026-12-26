import { inkColor, pigment } from '../Palette';
import { Color, Graphics, Label, Node, Sprite, SpriteAtlas, UITransform } from 'cc';
import layout from '../../../config/presentation/battle-hud.json';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonPresentation } from './ButtonPresentation';
import { battleFrame } from './BattleHudArt';
import type { battleStatusLayout } from './StatusBarLayout';

const ivory = inkColor(pigment.StatusBarBattle.ivory);
const brass = inkColor(pigment.StatusBarBattle.brass);
type Layout = ReturnType<typeof battleStatusLayout>;

export interface BattleRailBindings {
    readonly node: Node;
    readonly icons: SpriteAtlas | null;
    readonly lintel: Sprite | null;
    readonly sections: readonly Node[];
    readonly utilities: readonly Node[];
    readonly day: Label | null;
    readonly supplies: Label | null;
    readonly round: Label | null;
    readonly bag: Node | null;
}

/** Reuse the HUD's native buttons, actions, tooltips, save signal and keyboard
 * focus. Only the decoration and the four glyph frames change for a v2 run. */
export class BattleRail {
    private readonly surface: Graphics;
    private readonly restore: (() => void)[] = [];

    constructor(private readonly hud: BattleRailBindings) {
        const node = new Node('BattleRail');
        node.layer = hud.node.layer;
        node.parent = hud.node;
        node.setSiblingIndex(0);
        node.addComponent(UITransform);
        this.surface = node.addComponent(Graphics);
        const hide = (target?: Node | null) => {
            if (!target?.active) return;
            target.active = false;
            this.restore.push(() => {
                target.active = true;
            });
        };
        hide(hud.lintel?.node);
        hide(hud.sections[0]);
        hide(hud.sections[1]);
        hide(hud.sections[2]);
        hide(hud.round?.node);
        const glyphs = ['cards', 'bag', 'map', 'settings'] as const;
        [hud.bag, ...hud.utilities].forEach((control, i) => {
            const button = control?.getComponent(ButtonPresentation);
            const sprite = button?.paintedIcon;
            const frame = battleFrame(glyphs[i]);
            if (!button || !sprite || !frame) return;
            hide(button.surface?.getChildByName('GlyphShadow'));
            const initial = sprite.spriteFrame,
                scale = sprite.node.scale.clone(),
                paint = button.paintDetail;
            this.restore.push(() => {
                sprite.spriteFrame = initial;
                sprite.node.setScale(scale);
                button.paintDetail = paint;
                button.refreshInteractable();
            });
            sprite.spriteFrame = frame;
            sprite.node.setScale(0.79, 0.79, 1);
            button.paintDetail = (state) => {
                const lit = state === 'hover' || state === 'focus';
                const color =
                    state === 'disabled'
                        ? inkColor(pigment.StatusBarBattle.muted)
                        : lit
                          ? inkColor(pigment.StatusBarBattle.active)
                          : state === 'pressed'
                            ? brass
                            : ivory;
                // The idle ivory is painted into the two-tone icon.
                sprite.color = color === ivory ? Color.WHITE : color;
                if (button.caption) button.caption.color = color;
                const counter = button.surface
                    ?.getChildByName('ControlQuantity')
                    ?.getComponent(Label);
                if (counter) {
                    counter.color = color;
                    counter.enableOutline = false;
                    applySerifFont(counter);
                }
            };
            button.refreshInteractable();
        });
    }

    fit(grid: Layout): void {
        const { width, height } = grid;
        const hud = this.hud;
        const touch = (grid.utilities[0]?.height ?? 46) > 62;
        const iconScale = touch ? 1.13 : .79;
        for (const control of [hud.bag, ...hud.utilities]) {
            const button = control?.getComponent(ButtonPresentation);
            button?.paintedIcon?.node.setScale(iconScale, iconScale, 1);
        }
        const g = this.surface;
        g.clear();
        g.node.getComponent(UITransform)!.setContentSize(width, height);
        // B fades past the icon row. Keep the HUD alignment box and hit areas unchanged.
        const { rgb, opacity, heightScale, falloff, steps } = layout.topFade;
        const rowHeight = grid.mode === 'narrow' ? height : touch ? 78 : 62;
        const step = rowHeight * heightScale / steps;
        for (let i = 0; i < steps; i++) {
            const alpha = Math.round(opacity * (1 - i / steps) ** falloff);
            g.fillColor = new Color(rgb[0], rgb[1], rgb[2], alpha);
            g.rect(-width / 2, height / 2 - (i + 1) * step, width, step + 0.12);
            g.fill();
        }
    }

    dispose(): void {
        this.surface.node.active = false;
        this.surface.node.destroy();
        for (const reset of this.restore) reset();
    }
}
