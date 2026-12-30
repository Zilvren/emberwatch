import { inkColor, pigment } from '../Palette';
import { Button, Graphics, Label, Node, sys, UITransform, view } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { placeGlyph, type Glyph } from '../map/TerraceArt';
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
    private readonly paper: Graphics;
    private readonly labels: { text: Label; width: number; fontSize: number }[] = [];
    private textDensity = 0;
    constructor(parent: Node) {
        const node = (parent: Node, name: string, width: number) => {
            const n = new Node(name);
            n.parent = parent;
            n.layer = parent.layer;
            n.addComponent(UITransform).setContentSize(width, 46);
            return n;
        };
        this.bar = node(parent, 'ExpeditionStatus', 1440);
        this.paper = this.bar.addComponent(Graphics);
        const label = (name: string, glyph: Glyph, w: number, action?: string, fontSize = 22) => {
            const control = node(this.bar, name, w);
            const icon = placeGlyph(
                control,
                glyph,
                glyph === 'settings' ? 0 : -w / 2 + 20,
                0,
                glyph === 'settings' ? 31 : 28,
                name + 'Glyph'
            );
            const digits = node(control, name + 'Value', w - 44);
            digits.setPosition(21, 0);
            const text = digits.addComponent(Label);
            applySerifFont(text);
            text.fontSize = fontSize;
            text.lineHeight = 28;
            text.color = ink;
            text.overflow = Label.Overflow.SHRINK;
            text.enableWrapText = false;
            this.labels.push({ text, width: w - 44, fontSize });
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
        this.hp = label('Health', 'hp', 135);
        this.stock = label('Supplies', 'supplies', 106);
        this.stage = label('Area', 'floor', 84, undefined, 26);
        this.stage.color = brass;
        this.deck = label('Deck', 'deck', 88, 'bag');
        this.bag = label('Pack', 'bag', 132, 'supply-bag');
        this.settings = label('Settings', 'settings', 62, 'settings');
        this.settings.string = '';
        this.fit(1440, 900);
    }
    fit(width: number, height: number): void {
        const scale = Math.min(width / 880, height / 735);
        // Rasterize native digits near their displayed pixel size on large windows.
        const density = sys.isNative ? Math.max(1, Math.ceil(scale * view.getScaleY())) : 1;
        if (density !== this.textDensity) {
            for (const { text, width, fontSize } of this.labels) {
                text.fontSize = fontSize * density;
                text.lineHeight = 28 * density;
                text.node.getComponent(UITransform)!.setContentSize(width * density, 46 * density);
                text.node.setScale(1 / density, 1 / density, 1);
            }
            this.textDensity = density;
        }
        const edge = width / (2 * scale);
        this.bar.setScale(scale, scale, 1);
        this.bar.setPosition(0, height / 2 - 26 * scale);
        this.bar.getComponent(UITransform)!.setContentSize(2 * edge, 52);
        this.hp.node.parent!.setPosition(-edge + 94, 0);
        this.stock.node.parent!.setPosition(-edge + 226, 0);
        this.stage.node.parent!.setPosition(0, 0);
        this.deck.node.parent!.setPosition(edge - 266, 0);
        this.bag.node.parent!.setPosition(edge - 143, 0);
        this.settings.node.parent!.setPosition(edge - 40, 0);
        const g = this.paper;
        g.clear();
        g.fillColor = inkColor(pigment.ExpeditionBar.backing);
        g.rect(-edge, -26, 2 * edge, 60);
        g.fill();
        g.fillColor = inkColor(pigment.ExpeditionBar.stroke);
        g.rect(-edge, -26, 2 * edge, 1.5);
        g.fill();
        for (const x of [edge - 71]) {
            g.rect(x, -10, 1.2, 20);
            g.fill();
        }
        if (edge > 430)
            for (const side of [-1, 1]) {
                const end = Math.min(135, edge - 329);
                g.moveTo(side * 54, 0);
                g.lineTo(side * 62, 3);
                g.lineTo(side * end, 0);
                g.lineTo(side * 62, -3);
                g.close();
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
