import { Button, Color, Graphics, Label, Node, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

const ink = new Color(238, 226, 204);
const brass = new Color(223, 190, 136);

/** Read the current risk and inventory without leaving the parchment or opening a fight. */
export class ExpeditionBar {
    private readonly bar: Node;
    private readonly hp: Label;
    private readonly stock: Label;
    private readonly stage: Label;
    private readonly deck: Label;
    private readonly bag: Label;
    private readonly settings: Label;
    private readonly paper: Graphics;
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
        const label = (name: string, w: number, action?: string) => {
            const control = node(this.bar, name, w);
            const text = control.addComponent(Label);
            applySerifFont(text);
            text.fontSize = 20;
            text.lineHeight = 28;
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
                });
                control.on(Node.EventType.MOUSE_LEAVE, () => {
                    text.color = ink;
                });
            }
            return text;
        };
        this.hp = label('Health', 164);
        this.stock = label('Supplies', 150);
        this.stage = label('Area', 230);
        this.stage.color = brass;
        this.deck = label('Deck', 117, 'bag');
        this.bag = label('Pack', 140, 'supply-bag');
        this.settings = label('Settings', 88, 'settings');
        this.settings.string = '设置';
        this.fit(1440, 900);
    }
    fit(width: number, height: number): void {
        const scale = Math.min(width / 960, height / 900);
        const edge = width / (2 * scale);
        this.bar.setScale(scale, scale, 1);
        this.bar.setPosition(0, height / 2 - 23 * scale);
        this.bar.getComponent(UITransform)!.setContentSize(2 * edge, 46);
        this.hp.node.setPosition(-edge + 92, 0);
        this.stock.node.setPosition(-edge + 243, 0);
        this.stage.node.setPosition(0, 0);
        this.deck.node.setPosition(edge - 288, 0);
        this.bag.node.setPosition(edge - 161, 0);
        this.settings.node.setPosition(edge - 51, 0);
        const g = this.paper;
        g.clear();
        g.fillColor = new Color(13, 17, 25, 228);
        g.rect(-edge, -23, 2 * edge, 46);
        g.fill();
        g.strokeColor = new Color(195, 163, 118, 155);
        g.lineWidth = 1;
        g.moveTo(-edge, -23);
        g.lineTo(edge, -23);
        for (const x of [-edge + 172, edge - 226, edge - 96]) {
            g.moveTo(x, -10);
            g.lineTo(x, 10);
        }
        g.stroke();
    }
    render(game: GameReadModel, blocked: boolean): void {
        const map = game.extractionMap;
        this.bar.active = !!map && game.phase === 'map' && !blocked;
        if (!this.bar.active || !map) return;
        this.stage.string =
            (map.stage === 1 ? '地表' : '地下') + '迷宫    ·    第 ' + map.stage + ' 层';
        this.hp.string = '生命  ' + game.health + ' / ' + game.maxHealth;
        this.hp.color = game.health * 3 <= game.maxHealth ? new Color(255, 158, 138) : ink;
        this.stock.string = '物资  ' + game.supplies;
        this.deck.string = '牌组  ' + game.usableCards.length;
        this.bag.string = '背包  ' + game.baseWeight + ' / ' + game.supplySlots.base.length;
    }
}
