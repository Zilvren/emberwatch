import { inkColor, pigment } from '../Palette';
import { Button, Graphics, Label, Node, UITransform } from 'cc';
import mapStyle from '../../../config/presentation/terrace.json';
import { createStoneRail } from './StoneRail';
import { hex } from '../map/MapGraphics';
import type { GameReadModel } from '../../core/GameReadModel';
import { compactTerrace, placeGlyph, type Glyph } from '../map/TerraceArt';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

const ink = inkColor(pigment.ExpeditionBar.ink);
const brass = inkColor(pigment.ExpeditionBar.brass);

/** Read the current risk and inventory without leaving the map or opening a fight. */
export class ExpeditionBar {
    private readonly bar: Node;
    private readonly hp: Label;
    private readonly stock: Label;
    private readonly stage: Label;
    private readonly deck: Label;
    private readonly bag: Label;
    private readonly settings: Label;
    private readonly stone: Node | null;
    private readonly fallback?: Graphics;

    constructor(parent: Node) {
        const node = (parent: Node, name: string, width: number) => {
            const n = new Node(name);
            n.parent = parent;
            n.layer = parent.layer;
            n.addComponent(UITransform).setContentSize(width, 46);
            return n;
        };
        this.bar = node(parent, 'ExpeditionStatus', 1440);
        this.stone = createStoneRail(this.bar, 'TerraceStoneRail', mapStyle.interface.transparency);
        if (!this.stone) this.fallback = this.bar.addComponent(Graphics);
        const label = (name: string, glyph: Glyph, w: number, side: number, fontSize: number, valueWidth: number, action?: string) => {
            const control = node(this.bar, name, w);
            control.getComponent(UITransform)!.setContentSize(w, 50);
            const icon = placeGlyph(
                control,
                glyph,
                glyph === 'settings' ? 0 : -w / 2 + 18,
                0,
                side,
                name + 'Glyph'
            );
            const digits = node(control, name + 'Value', valueWidth * 3);
            digits.getComponent(UITransform)!.setContentSize(valueWidth * 3, 126);
            digits.setPosition(19, 0);
            digits.setScale(1 / 3, 1 / 3, 1);
            const text = digits.addComponent(Label);
            applySerifFont(text);
            text.fontSize = fontSize * 3;
            text.lineHeight = Math.ceil(fontSize * 3.6);
            text.enableOutline = true;
            text.outlineColor = hex('#0c101b', 228);
            text.outlineWidth = 3.1;
            text.color = ink;
            text.overflow = Label.Overflow.SHRINK;
            text.enableWrapText = false;
            if (action) {
                control.addComponent(Button).transition = Button.Transition.NONE;
                const command = control.addComponent(ButtonAction);
                command.actionId = action;
                control.addComponent(ButtonPresentation);
                control.on(Button.EventType.CLICK, () => command.activate());
                control.on(Node.EventType.MOUSE_ENTER, () => {
                    text.color = brass;
                    icon.setScale(1.1, 1.1, 1);
                });
                control.on(Node.EventType.MOUSE_LEAVE, () => {
                    text.color = ink;
                    icon.setScale(1, 1, 1);
                });
            }
            return text;
        };
        this.hp = label('Health', 'hp', 122, 33, 21, 84);
        this.stock = label('Supplies', 'supplies', 88, 35, 21, 45);
        this.stage = label('Area', 'floor', 72, 34, 23, 33);
        this.stage.color = brass;
        this.deck = label('Deck', 'deck', 82, 39, 21, 41, 'bag');
        this.bag = label('Pack', 'bag', 120, 39, 20, 78, 'supply-bag');
        this.settings = label('Settings', 'settings', 58, 39, 20, 1, 'settings');
        this.settings.string = '';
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
        this.stage.node.parent!.setPosition(0, 0);
        this.deck.node.parent!.setPosition(edge - 232, 0);
        this.bag.node.parent!.setPosition(edge - 128, 0);
        this.settings.node.parent!.setPosition(edge - 37, 0);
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
        const map = game.extractionMap;
        this.bar.active = !!map && game.phase === 'map' && !blocked;
        if (!this.bar.active || !map) return;
        this.stage.string = String(map.stage);
        this.hp.string = game.health + ' / ' + game.maxHealth;
        this.hp.color = game.health * 3 <= game.maxHealth ? inkColor(pigment.ExpeditionBar.healthWarning) : ink;
        this.stock.string = String(game.supplies);
        this.deck.string = String(game.usableCards.length);
        this.bag.string = game.baseWeight + ' / ' + game.supplySlots.base.length;
    }
}
