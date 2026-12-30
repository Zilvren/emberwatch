import { inkColor, pigment } from '../Palette';
import { phrases } from '../InterfaceText';
import {
    BlockInputEvents,
    Color,
    Graphics,
    instantiate,
    Label,
    Node,
    Prefab,
    Sprite,
    UITransform,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { CardPageLayer } from '../cards/CardBrowserPage';
import { SelectableCard } from '../cards/SelectableCard';
import { applySerifFont } from '../cards/CardFaceAssets';
import { PaperPanel } from '../primitives/PaperPanel';
import { ButtonAction } from './ButtonAction';
import { ButtonFocusGroup } from './ButtonFocusGroup';
import { ButtonPresentation } from './ButtonPresentation';
import type { ButtonVariant } from './ButtonStyle';
import { place } from './CampRoomLayout';
import { ACTION_EVENT, type ActionInputEvent } from './UIEvents';
import {
    campfireCardName,
    campfireLayout,
    campfireSelection,
    type CampfireOptions,
    type CampfirePage,
} from './CampfireMenuModel';

type Layout = ReturnType<typeof campfireLayout>;
const say = phrases('CampfireMenu');
const ink = '#f4ebd9',
    gold = '#d9ba82',
    muted = '#b5ada4';

function child(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.addComponent(UITransform);
    parent.addChild(node);
    return node;
}

/** Native book overlay. Cards and action buttons are instances of the same views as the bag and rest site. */
export class CampfirePanel {
    private readonly root: Node;
    private readonly sheet: Node;
    private readonly shade: Graphics;
    private readonly buttons = new Map<string, ButtonAction>();
    private readonly labels = new Map<string, Label>();
    private readonly cards: SelectableCard[] = [];
    private readonly template: Node;
    private scrollDeck?: CardPageLayer;
    private covered: Node[] = [];

    constructor(
        private readonly controls: Node,
        private readonly cardPrefab: Prefab,
        act: (id: string, payload: string) => void
    ) {
        this.template = controls.getChildByName('rest-done')!;
        this.root = child(controls, 'CampfireMenu');
        this.root.active = false;
        this.root.addComponent(BlockInputEvents);
        this.shade = this.root.addComponent(Graphics);
        const focus = this.root.addComponent(ButtonFocusGroup);
        focus.modal = true;
        focus.backAction = 'campfire-cancel';
        this.root.on(ACTION_EVENT, (event: ActionInputEvent) => {
            event.propagationStopped = true;
            const { id, payload } = event.detail;
            if (id.startsWith('campfire-')) act(id.slice('campfire-'.length), payload);
        });
        this.sheet = child(this.root, 'CampfireSheet');
        const desk = this.sheet.addComponent(PaperPanel);
        desk.fill = inkColor(pigment.CampfirePanel.deskFill);
        desk.line = inkColor(pigment.CampfirePanel.deskLine);
        desk.innerLine = inkColor(pigment.CampfirePanel.deskInner);
        desk.corner = 8;
        desk.metalTrim = true;
    }

    hide(): void {
        this.scrollDeck?.dispose();
        this.scrollDeck = undefined;
        this.root.active = false;
        for (const node of this.covered) node.active = true;
        this.covered = [];
    }

    show(g: GameReadModel, options: CampfireOptions, mode: CampfirePage, selected: string): void {
        const { width, height } = this.controls.getComponent(UITransform)!;
        const layout = campfireLayout(width, height, options.deck.length, 0);
        if (!this.root.active) {
            this.covered = this.controls.children.filter(
                (node) => node !== this.root && node.active
            );
            for (const node of this.covered) node.active = false;
        }
        this.root.active = true;
        place(this.root, 0, 0, width, height);
        if (mode === 'deck') {
            this.shade.clear();
            this.scrollDeck ??= new CardPageLayer(
                this.root,
                g,
                this.cardPrefab,
                this.controls.parent?.getChildByName('Painting')?.getComponent(Sprite)?.spriteFrame
            );
            this.scrollDeck.show({
                key: 'campfire',
                title: say('deckTitle'),
                backAction: 'campfire-cancel',
                items: options.deck.map((card) => ({
                    kind: card.kind,
                    action: 'campfire-card',
                    payload: card.id,
                })),
            });
            return;
        }
        this.scrollDeck?.hide();
        for (const node of this.sheet.children) node.active = false;
        const heal = mode === 'heal';
        const w = heal ? Math.min(600, layout.w) : layout.w;
        const h = heal ? 330 : layout.h;
        place(this.sheet, 0, -22, w, h);
        this.shade.clear();
        this.shade.fillColor = inkColor(pigment.CampfirePanel.veil);
        this.shade.rect(-width / 2, -height / 2, width, height);
        this.shade.fill();
        if (heal) {
            this.showHeal(g, options.heal);
        } else {
            this.button('cancel', '取消', w / 2 - 86, h / 2 - 45, 'quiet', 124);
            this.showUpgrade(g, selected, layout);
        }
        this.root.active = true;
    }

    private showHeal(g: GameReadModel, amount: number): void {
        this.label(
            'Title',
            amount ? say('healTitle', amount) : say('restTitle'),
            0,
            105,
            516,
            52,
            35,
            gold
        );
        this.label(
            'Health',
            amount
                ? g.health + '  →  ' + (g.health + amount) + ' / ' + g.maxHealth
                : say('restDetail'),
            0,
            36,
            536,
            62,
            amount ? 42 : 23
        );
        this.label(
            'Policy',
            amount ? say('healPolicy') : say('restPolicy'),
            0,
            -28,
            526,
            54,
            21,
            muted
        );
        this.button('cancel', '取消', -115, -108);
        this.button(
            'confirm',
            amount ? say('healConfirm') : say('restConfirm'),
            115,
            -108,
            'primary'
        );
    }

    private showUpgrade(g: GameReadModel, id: string, l: Layout): void {
        const chosen = campfireSelection(g, id);
        if (!chosen) return;
        const { before, after } = chosen;
        const top = l.h / 2;
        const labelY = l.detailY + l.detailScale * 173 + 23;
        this.label('Title', say('compare'), 0, top - 43, l.w - 318, 50, 32, gold);
        this.label('Policy', say('upgradePolicy'), 0, top - 86, l.w - 68, 36, 20, muted);
        this.face(0, g, before.id, -l.columnX, l.detailY, l.detailScale);
        this.label(
            'Before',
            '当前  ·  ' + campfireCardName(before) + '  ·  ' + before.cost + ' 费',
            -l.columnX,
            labelY,
            l.columnWidth,
            32,
            20
        );
        this.label(
            'BeforeEffect',
            before.text,
            -l.columnX,
            l.bodyY,
            l.columnWidth,
            l.textHeight,
            20
        );
        this.face(1, g, after.id, l.columnX, l.detailY, l.detailScale);
        this.label(
            'After',
            '升级后  ·  ' + campfireCardName(after) + '  ·  ' + after.cost + ' 费',
            l.columnX,
            labelY,
            l.columnWidth,
            32,
            20,
            gold
        );
        this.label(
            'AfterEffect',
            after.text,
            l.columnX,
            l.bodyY,
            l.columnWidth,
            l.textHeight,
            20,
            gold
        );
        this.label('Arrow', '→', 0, l.detailY, 68, 56, 40, gold);
        const gap = Math.min(l.w / 4, 170);
        this.button('back', say('repick'), -gap, l.footerY);
        this.button('confirm', say('upgradeConfirm'), gap, l.footerY, 'primary', 168);
    }

    private face(
        index: number,
        g: GameReadModel,
        kind: string,
        x: number,
        y: number,
        scale: number,
        id = ''
    ): void {
        let card = this.cards[index];
        if (!card) {
            const node = instantiate(this.cardPrefab);
            node.name = 'CampfireCard' + index;
            node.parent = this.sheet;
            card = node.getComponent(SelectableCard)!;
            card.hoverTooltipEnabled = false;
            // A modal focus group visits native ButtonPresentation nodes, including these bag cards.
            if (!node.getComponent(ButtonPresentation)) node.addComponent(ButtonPresentation);
            node.on('control-key-focus', (focused: boolean) => card.card?.setSelected(focused));
            this.cards.push(card);
        }
        card.node.active = true;
        card.node.setScale(scale, scale, 1);
        card.node.setPosition(x, y);
        card.show(kind, g, id ? 'campfire-card' : 'campfire-preview', false, '', !!id);
        if (card.action) card.action.payload = id;
    }

    private button(
        id: string,
        text: string,
        x: number,
        y: number,
        variant: ButtonVariant = 'secondary',
        width = 166,
        enabled = true
    ): void {
        let action = this.buttons.get(id);
        if (!action) {
            const node = instantiate(this.template);
            node.name = 'campfire-' + id;
            node.parent = this.sheet;
            action = node.getComponent(ButtonAction)!;
            action.actionId = node.name;
            this.buttons.set(id, action);
        }
        action.node.active = true;
        action.node.setPosition(x, y);
        action.node.getComponent(ButtonPresentation)!.resize(width, 52);
        action.setText(text);
        action.setVariant(variant);
        action.setEnabled(enabled);
    }

    private label(
        name: string,
        text: string,
        x: number,
        y: number,
        w: number,
        h: number,
        size: number,
        tone = ink
    ): void {
        let label = this.labels.get(name);
        if (!label) {
            label = child(this.sheet, name).addComponent(Label);
            this.labels.set(name, label);
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
            label.overflow = Label.Overflow.SHRINK;
            applySerifFont(label);
        }
        label.node.active = true;
        place(label.node, x, y, w, h);
        label.enableWrapText = h > 65;
        label.fontSize = size;
        label.lineHeight = size + 7;
        label.string = text;
        label.color = new Color().fromHEX(tone);
    }
}
