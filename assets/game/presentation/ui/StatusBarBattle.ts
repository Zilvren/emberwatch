import { Color, Graphics, Label, Node, Sprite, SpriteAtlas, UITransform } from 'cc';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonPresentation } from './ButtonPresentation';
import type { battleStatusLayout } from './StatusBarLayout';

const ivory = new Color(244, 235, 217);
const brass = new Color(218, 187, 143);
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
        for (const section of [hud.sections[0], hud.sections[2]]) {
            hide(section.getChildByName('StatusGlyph'));
            hide(section.getChildByName('GlyphShadow'));
        }
        for (const label of [hud.day, hud.supplies, hud.round]) {
            if (!label) continue;
            const family = label.fontFamily,
                outline = label.enableOutline,
                color = label.color.clone();
            this.restore.push(() => {
                label.fontFamily = family;
                label.enableOutline = outline;
                label.color = color;
            });
            applySerifFont(label);
            label.enableOutline = false;
            label.color = ivory;
        }
        const glyphs = ['cards', 'bag', 'map', 'settings'];
        [hud.bag, ...hud.utilities].forEach((control, i) => {
            const button = control?.getComponent(ButtonPresentation);
            const sprite = button?.paintedIcon;
            const frame = hud.icons?.getSpriteFrame('ic-' + glyphs[i]);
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
                        ? new Color(134, 126, 119)
                        : lit
                          ? new Color(255, 221, 156)
                          : state === 'pressed'
                            ? brass
                            : ivory;
                sprite.color = color;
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
        const { width, height, sections, round } = grid;
        const hud = this.hud;
        const touch = round.height > 62;
        const iconScale = touch ? 1.13 : .79;
        for (const control of [hud.bag, ...hud.utilities]) {
            const button = control?.getComponent(ButtonPresentation);
            button?.paintedIcon?.node.setScale(iconScale, iconScale, 1);
        }
        if (hud.day) hud.day.fontSize = touch ? 27 : 23;
        if (hud.supplies) hud.supplies.fontSize = touch ? 27 : 23;
        const icon = hud.sections[0].getChildByName('SaveGlyph');
        if (icon) {
            icon.setPosition(0, 0);
            icon.getComponent(UITransform)!.setContentSize(24, 24);
        }
        if (hud.supplies) {
            hud.supplies.node.setPosition(-sections[2].width / 2, 0);
            hud.supplies.getComponent(UITransform)!.setContentSize(sections[2].width, 34);
        }
        if (hud.round) {
            hud.round.fontSize = touch ? 28 : 24;
            for (const rule of hud.round.node.children) rule.active = false;
        }
        const g = this.surface;
        g.clear();
        const top = height / 2,
            bottom = grid.mode === 'narrow' ? -height / 2 : top - (touch ? 78 : 62);
        const left = -width / 2;
        g.node.getComponent(UITransform)!.setContentSize(width, height);
        const band = (y: number, h: number, color: Color) => {
            g.fillColor = color;
            g.rect(left, y, width, h);
            g.fill();
        };
        band(bottom - 4, 5, new Color(5, 6, 10, 76));
        band(bottom, top - bottom, new Color(23, 23, 29, 237));
        band(top - 1.5, 1.5, new Color(150, 121, 89, 137));
        band(bottom + 1, 1, new Color(179, 141, 95, 208));
        band(bottom + 4, 1, new Color(132, 104, 81, 84));
        // Fine inlaid seams divide only the independent actions.
        g.lineWidth = 1;
        g.strokeColor = new Color(178, 145, 101, 146);
        for (const [a, b] of [
            [sections[1], sections[2]],
            [sections[4], grid.utilities[0]],
        ]) {
            const x = (a.x + a.width / 2 + b.x - b.width / 2) / 2;
            g.moveTo(x, a.y - 13);
            g.lineTo(x, a.y + 13);
            g.stroke();
        }
        if (grid.mode === 'narrow') return;
        // A pair of tapered copper rules points at the current round.
        for (const side of [-1, 1]) {
            const end = grid.mode === 'wide' ? 157 : 105;
            const y = round.y;
            g.fillColor = new Color(179, 143, 100);
            g.moveTo(side * 75, y);
            g.lineTo(side * 82, y + 1.5);
            g.lineTo(side * end, y);
            g.lineTo(side * 82, y - 1.5);
            g.close();
            g.fill();
        }
    }

    dispose(): void {
        this.surface.node.active = false;
        this.surface.node.destroy();
        for (const reset of this.restore) reset();
    }
}
