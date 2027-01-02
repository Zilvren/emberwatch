import { inkColor, pigment } from '../Palette';
import { Button, Graphics, Label, Node, UITransform } from 'cc';
import mapStyle from '../../../config/presentation/terrace.json';
import { createStoneRail } from './StoneRail';
import { hex, makeNode } from '../map/MapGraphics';
import type { GameReadModel } from '../../core/GameReadModel';
import { compactTerrace, placeGlyph, type Glyph } from '../map/TerraceArt';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

const ink = inkColor(pigment.ExpeditionBar.ink);
const brass = inkColor(pigment.ExpeditionBar.brass);

/** The map shows health, supplies and deck size. Open the pack for its capacity. */
export class ExpeditionBar {
    private readonly bar: Node;
    private readonly hp: Label;
    private readonly stock: Label;
    private readonly deck: Label;
    private readonly bag: Node;
    private readonly settings: Node;
    private readonly stone: Node | null;
    private readonly fallback?: Graphics;

    constructor(parent: Node) {
        this.bar = makeNode(parent, 'ExpeditionStatus', 1440, 50);
        this.stone = createStoneRail(this.bar, 'TerraceStoneRail', mapStyle.interface.transparency);
        if (!this.stone) this.fallback = this.bar.addComponent(Graphics);
        const bind = (control: Node, icon: Node, action: string, counter?: Label) => {
            control.addComponent(Button).transition = Button.Transition.NONE;
            const command = control.addComponent(ButtonAction);
            command.actionId = action;
            control.addComponent(ButtonPresentation);
            control.on(Button.EventType.CLICK, () => command.activate());
            control.on(Node.EventType.MOUSE_ENTER, () => {
                if (counter) counter.color = brass;
                icon.setScale(1.1, 1.1, 1);
            });
            control.on(Node.EventType.MOUSE_LEAVE, () => {
                if (counter) counter.color = ink;
                icon.setScale(1, 1, 1);
            });
        };
        const iconButton = (name: string, glyph: Glyph, action: string) => {
            const control = makeNode(this.bar, name, 58, 50);
            bind(control, placeGlyph(control, glyph, 0, 0, 39, name + 'Glyph'), action);
            return control;
        };
        const label = (name: string, glyph: Glyph, w: number, side: number, valueWidth: number, action?: string) => {
            const control = makeNode(this.bar, name, w, 50);
            const icon = placeGlyph(control, glyph, -w / 2 + 18, 0, side, name + 'Glyph');
            const digits = makeNode(control, name + 'Value', valueWidth * 3, 126);
            digits.setPosition(19, 0);
            digits.setScale(1 / 3, 1 / 3, 1);
            const text = digits.addComponent(Label);
            applySerifFont(text);
            text.fontSize = 21 * 3;
            text.lineHeight = Math.ceil(text.fontSize * 1.2);
            text.enableOutline = true;
            text.outlineColor = hex('#0c101b', 228);
            text.outlineWidth = 3.1;
            text.color = ink;
            text.overflow = Label.Overflow.SHRINK;
            text.enableWrapText = false;
            if (action) bind(control, icon, action, text);
            return text;
        };
        this.hp = label('Health', 'hp', 122, 33, 84);
        this.stock = label('Supplies', 'supplies', 88, 35, 45);
        this.deck = label('Deck', 'deck', 82, 39, 41, 'bag');
        this.bag = iconButton('Pack', 'bag', 'supply-bag');
        this.settings = iconButton('Settings', 'settings', 'settings');
        this.fit(1440, 900);
    }

    fit(width: number, height: number): void {
        const scale = Math.min(width / 680, height / 735 * (compactTerrace() ? 1.27 : .93));
        const edge = width / (2 * scale);
        this.bar.setScale(scale, scale, 1);
        this.bar.setPosition(0, height / 2 - 25 * scale);
        this.bar.getComponent(UITransform)!.setContentSize(2 * edge, 50);
        this.hp.node.parent!.setPosition(-edge + 80, 0);
        this.stock.node.parent!.setPosition(-edge + 193, 0);
        this.deck.node.parent!.setPosition(edge - 171, 0);
        this.bag.setPosition(edge - 96, 0);
        this.settings.setPosition(edge - 37, 0);
        if (this.stone) {
            this.stone.getComponent(UITransform)!.setContentSize(2 * edge + 4, 66);
            this.stone.setPosition(0,-8);
        } else if (this.fallback) {
            const g = this.fallback;
            g.clear();
            g.fillColor = inkColor(pigment.ExpeditionBar.backing);
            g.rect(-edge, -25, 2 * edge, 50);
            g.fill();
        }
    }
    render(game: GameReadModel, blocked: boolean): void {
        this.bar.active = !!game.extractionMap && game.phase === 'map' && !blocked;
        if (!this.bar.active) return;
        this.hp.string = game.health + ' / ' + game.maxHealth;
        this.hp.color = game.health * 3 <= game.maxHealth ? inkColor(pigment.ExpeditionBar.healthWarning) : ink;
        this.stock.string = String(game.supplies);
        this.deck.string = String(game.usableCards.length);
    }
}
