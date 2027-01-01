import { Color, Graphics, Label, Node, Sprite, UIOpacity, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { lootFocus, lootLayout, lootRow, skipButton } from '../effects/VictoryMotion';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from '../ui/UiState';
import { button, part, lettering } from './RewardElements';
import { victoryOffers } from './VictoryModel';
import { phrases } from '../InterfaceText';
import { inkColor, pigment } from '../Palette';
import { applyBattleFrame } from '../ui/BattleHudArt';
import { ButtonAction } from '../ui/ButtonAction';
import { ButtonPresentation } from '../ui/ButtonPresentation';
import { SLOT_COUNT } from '../../core/queries/SupplySlots';

const say = phrases('Victory'),
    colors = pigment.Victory;
function icon(parent: Node, kind: 'cards' | 'bag', x: number, size: number) {
    const n = part(parent, 'Glyph', size, size);
    applyBattleFrame(n.addComponent(Sprite), kind);
    n.getComponent(UITransform)!.setContentSize(size, size);
    n.setPosition(x, 0);
    return n;
}

// Paint the tapered strips once. Hover only changes opacity, never the hit rectangle.
function strip(g: Graphics, ink: Color, width: number, y: number, height: number) {
    const count = 42,
        step = width / count,
        peak = ink.a;
    for (let i = 0; i < count; i++) {
        ink.a = Math.round(peak * Math.sin((Math.PI * (i + 0.5)) / count) ** 0.82);
        g.fillColor = ink;
        g.rect(i * step - width / 2, y, step + 0.15, height);
        g.fill();
    }
}

function row(parent: Node, id: string, kind: 'cards' | 'bag') {
    let focused = false,
        amount = 0;
    const node = button(parent, id, lootRow.width, lootRow.height, (on) => {
        focused = on;
    });
    const tint = part(node, 'Tint', lootRow.width, 50);
    strip(tint.addComponent(Graphics), inkColor(colors.rowTint), lootRow.width, -25, 50);
    const opacity = tint.addComponent(UIOpacity);
    opacity.opacity = 0;
    const glyph = icon(node, kind, lootRow.iconX, lootRow.icon);
    const name = lettering(node, 'Name', say(kind === 'cards' ? 'cards' : 'supplies'), 22, 132);
    name.horizontalAlign = Label.HorizontalAlign.LEFT;
    name.node.setPosition(lootRow.nameX + 66, 0);
    const detail = lettering(node, 'Detail', '', 18, 144, colors.detail);
    detail.horizontalAlign = Label.HorizontalAlign.RIGHT;
    detail.node.setPosition(lootRow.detailX - 72, 0);
    const arrow = lettering(node, 'Arrow', '›', 23, 28, colors.line).node;
    arrow.setPosition(lootRow.arrowX, 0);
    const idle = inkColor(colors.detail),
        hot = inkColor(colors.detailFocus),
        ink = new Color();
    function tick(dt: number) {
        if (amount === Number(focused)) return;
        const pose = lootFocus(amount, focused, dt, motion.victory);
        amount = pose.mix;
        opacity.opacity = Math.round(255 * amount);
        detail.color = Color.lerp(ink, idle, hot, amount);
        arrow.setPosition(pose.arrowX, 0);
        glyph.setScale(pose.iconScale, pose.iconScale, 1);
    }
    return { node, detail, tick };
}

export class VictoryControls {
    readonly root: Node;
    readonly list: Node;
    private readonly separators: Graphics;
    private rowCount = 0;
    private readonly combat;
    private readonly supply;
    private readonly recipes;
    private readonly deck;
    private readonly bag;
    private readonly close;
    private readonly back;
    private readonly resume;
    private readonly proceed;
    private readonly skip: ButtonAction;
    constructor(screen: Node) {
        const root = (this.root = part(screen, 'VictoryNavigation', 1, 1));
        this.list = part(root, 'RewardList', lootRow.lineWidth, 310);
        this.separators = part(this.list, 'Separator', lootRow.lineWidth, 156).addComponent(
            Graphics
        );
        this.combat = row(this.list, 'victory-battle', 'cards');
        this.supply = row(this.list, 'victory-supply', 'bag');
        this.proceed = button(this.list, 'victory-continue', 132, 56);
        lettering(this.proceed, 'Continue', say('continue') + '  ›', 20, 116, colors.line);
        this.recipes = screen.getChildByName('recipe-open');
        this.deck = button(root, 'bag', 100, 60);
        icon(this.deck, 'cards', -23, 33);
        lettering(this.deck, 'Quantity', '', 21, 52).node.setPosition(14, 0);
        this.bag = button(root, 'supply-bag', 114, 60);
        icon(this.bag, 'bag', -32, 33);
        lettering(this.bag, 'Quantity', '', 20, 60).node.setPosition(15, 0);
        this.close = button(root, 'victory-hide', 62, 62);
        const cross = this.close.addComponent(Graphics);
        cross.strokeColor = inkColor(colors.title);
        cross.lineWidth = 2.2;
        for (const i of [-1, 1]) {
            cross.moveTo(-9, 9 * i);
            cross.lineTo(9, -9 * i);
            cross.stroke();
        }
        this.back = button(root, 'victory-back', 132, 60);
        lettering(this.back, 'Back', '‹  ' + say('back'), 20, 110);
        this.resume = button(root, 'victory-resume', 172, 60);
        const panel = this.resume.addComponent(Graphics);
        panel.fillColor = inkColor(colors.disabled);
        panel.strokeColor = inkColor(colors.rim);
        panel.roundRect(-76, -21, 152, 42, 5);
        panel.fill();
        panel.roundRect(-76, -21, 152, 42, 5);
        panel.stroke();
        lettering(this.resume, 'Return', say('resume'), 20, 146);
        this.skip = screen.getChildByName('rewards-done')!.getComponent(ButtonAction)!;
        this.skip.setVariant('secondary');
        this.skip.setText(say('skip'));
        this.skip.setEnabled(true);
    }
    render(game: GameReadModel, ui: UiState, picker: boolean) {
        this.root.active = !ui.overlay;
        this.list.active = !picker && !ui.rewardCollapsed;
        this.close.active = !ui.rewardCollapsed;
        this.back.active = ui.rewardPicker && !ui.rewardCollapsed;
        this.resume.active = ui.rewardCollapsed;
        this.skip.node.active = picker && !ui.rewardCollapsed && !ui.overlay;
        this.deck.getChildByName('Quantity')!.getComponent(Label)!.string = String(
            game.usableCards.length
        );
        this.bag.getChildByName('Quantity')!.getComponent(Label)!.string =
            game.baseWeight + '/' + SLOT_COUNT.base;
        const offers = victoryOffers(game);
        this.combat.node.active = offers.some((o) => o.kind === 'battle');
        this.supply.node.active = offers.some((o) => o.kind === 'supply');
        for (const offer of offers) {
            const item = offer.kind === 'supply' ? this.supply : this.combat;
            item.detail.string =
                offer.cards.length === 1 ? offer.name : say('choose', offer.cards.length);
        }
        if (this.rowCount !== offers.length) {
            this.rowCount = offers.length;
            const layout = lootLayout(offers.length, motion.victory);
            this.combat.node.setPosition(0, layout.rows[0]);
            this.supply.node.setPosition(0, layout.rows[offers.length - 1]);
            this.proceed.setPosition(0, layout.proceedY);
            this.separators.clear();
            for (const rule of layout.rules) {
                const ink = inkColor(colors.divider);
                ink.a = Math.round((ink.a * rule.alpha) / 255);
                strip(this.separators, ink, lootRow.lineWidth, rule.y, 1);
            }
        }
        if (!this.list.activeInHierarchy) this.tickList(Infinity);
    }
    fit(edge: number, top: number, foot: number) {
        this.recipes?.setPosition(edge - 385, top);
        this.deck.setPosition(edge - 277, top);
        this.bag.setPosition(edge - 161, top);
        this.close.setPosition(edge - 52, top);
        this.back.setPosition(-edge + 88, top);
        this.resume.setPosition(0, foot);
        this.skip.getComponent(ButtonPresentation)!.resize(skipButton.width, skipButton.height);
        this.skip.node.setPosition(0, foot);
    }
    tickList(dt: number) {
        this.combat.tick(dt);
        this.supply.tick(dt);
    }
    dispose() {
        this.skip.node.active = true;
        this.root.active = false;
        this.root.destroy();
    }
}
