import { Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { board, boardLayout, lootFocus, lootLayout, lootRow, skipButton } from '../effects/VictoryMotion';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from '../ui/UiState';
import { button, part, lettering } from './RewardElements';
import { image } from './RewardSprites';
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

function row(parent: Node, id: string, kind: 'cards' | 'bag') {
    let focused = false,
        amount = 0;
    const node = button(parent, id, lootRow.width, lootRow.height, (on) => {
        focused = on;
    });
    const bar = image(node, 'row', lootRow.width + board.pad * 2, lootRow.height + board.pad * 2);
    const name = lettering(node, 'Name', kind === 'cards' ? say('cards') : say('supplies'), 33, 286, colors.ink);
    name.horizontalAlign = Label.HorizontalAlign.LEFT;
    name.node.setPosition(lootRow.nameX + 143, 0);
    const tint = bar.getComponent(Sprite)!;
    const ink = new Color();
    function tick(dt: number) {
        if (amount === Number(focused)) return;
        const pose = lootFocus(amount, focused, dt, motion.victory);
        amount = pose.mix;
        ink.set(255, 255, 255 - Math.round(33 * amount), 255);
        tint.color = ink;
        const k = 1 + (pose.iconScale - 1) * .25;
        bar.setScale(k, k, 1);
    }
    return { node, tick };
}

export class VictoryControls {
    readonly root: Node;
    readonly list: Node;
    private readonly panel: Node;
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
    constructor(screen: Node, private readonly field: boolean) {
        const root = (this.root = part(screen, 'VictoryNavigation', 1, 1));
        this.list = part(root, 'RewardList', 1, 1);
        this.panel = part(this.list, 'Board', board.width, board.height);
        image(this.panel, 'panel', board.width + board.pad * 2, board.height + board.pad * 2);
        lettering(this.panel, 'Heading', field ? say('scavenge') : say('loot'), 47, 246, colors.line).node.setPosition(0, 300);
        this.combat = row(this.panel, 'victory-battle', 'cards');
        this.supply = row(this.panel, 'victory-supply', 'bag');
        this.proceed = button(this.list, 'victory-continue', board.nextWidth, board.nextHeight, on => {
            this.proceed.getChildByName('proceed')!.getComponent(Sprite)!.color =
                new Color(255, 255, on ? 217 : 255);
        });
        image(this.proceed, 'proceed', board.nextWidth + board.pad * 2, board.nextHeight + board.pad * 2);
        lettering(this.proceed, 'Continue', say('continue'), 35, 132, colors.ink).node.setPosition(-4, 0);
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
        const nav = !this.field || picker || ui.rewardCollapsed;
        this.deck.active = this.bag.active = nav;
        this.close.active = nav && !ui.rewardCollapsed;
        if (this.field && this.recipes) this.recipes.active = nav && !ui.overlay && !!game.content.catalog.recipes.length;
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
        const layout = lootLayout(offers.length, motion.victory);
        if (this.combat.node.active) this.combat.node.setPosition(0, layout.rows[0]);
        if (this.supply.node.active) this.supply.node.setPosition(0, layout.rows[offers.length - 1]);
        if (!this.list.activeInHierarchy) this.tickList(Infinity);
    }
    fit(edge: number, top: number, foot: number) {
        const { scale, next, x, y } = boardLayout(edge * 2, (top + 37) * 2);
        this.panel.setScale(scale, scale, 1);
        this.proceed.setScale(next, next, 1);
        this.proceed.setPosition(x, y);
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
