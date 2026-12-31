import { inkColor, pigment } from '../Palette';
import { Color, Graphics, Label, Node, Sprite, SpriteAtlas, UITransform } from 'cc';
import layout from '../../../config/presentation/battle-hud.json';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonPresentation, PAINTED_ICON_SIDE } from './ButtonPresentation';
import { battleFrame } from './BattleHudArt';
import { battleDeckReadout, type battleStatusLayout } from './StatusBarLayout';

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
                // Keep the original painted colours at rest.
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

    fit(grid: Layout, stoneRail = false): void {
        const { width, height } = grid;
        const hud = this.hud;
        const touch = (grid.utilities[0]?.height ?? 46) > 62;
        const navigation = layout.navigation;
        const side = touch ? navigation.touchIconSize : navigation.iconSize;
        const slot = grid.sections[4];
        const deck = battleDeckReadout(slot.width, Math.min(side, slot.height));
        const iconScale = deck.icon / PAINTED_ICON_SIDE;
        for (const control of [hud.bag, ...hud.utilities]) {
            const button = control?.getComponent(ButtonPresentation);
            button?.paintedIcon?.node.setScale(iconScale, iconScale, 1);
            if (control === hud.bag) {
                button?.paintedIcon?.node.setPosition(deck.iconX, 0);
                const count = button?.surface?.getChildByName('ControlQuantity');
                count?.setPosition(deck.countX, 0);
                count?.getComponent(UITransform)?.setContentSize(deck.countWidth, slot.height - 4);
            }
        }
        const g = this.surface;
        g.clear();
        g.node.getComponent(UITransform)!.setContentSize(width, height);
        if (stoneRail) {
            // The separator follows the gap between inventory and world controls.
            const [bag, map] = grid.utilities;
            if (bag && map) {
                const x = (bag.x + map.x) / 2;
                const strength = 1 - navigation.transparency / 100;
                for (let i = 0; i < 22; i++) {
                    const weight = Math.sin((i + 0.5) * Math.PI / 22);
                    g.fillColor = new Color(235, 213, 171, Math.round(142 * weight * strength));
                    g.rect(x - 0.5, bag.y - 22 + i * 2, 1, 2);
                    g.fill();
                }
            }
            return;
        }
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
