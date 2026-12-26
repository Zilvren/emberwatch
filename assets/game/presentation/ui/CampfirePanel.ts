import { inkColor, pigment } from '../Palette';
import {
    BlockInputEvents,
    Color,
    Graphics,
    instantiate,
    Label,
    Node,
    Prefab,
    UITransform,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { suitCard } from '../../core/content/SuitCards';
import { InventoryGrid } from '../cards/InventoryGrid';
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
const ink = '#f4ebd9',
    gold = '#d9ba82',
    muted = '#b5ada4',
    ember = '#d88a7c';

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
    private cardPrefab?: Prefab;
    private covered: Node[] = [];

    constructor(
        private readonly controls: Node,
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
        this.root.active = false;
        for (const node of this.covered) node.active = true;
        this.covered = [];
    }

    show(
        g: GameReadModel,
        options: CampfireOptions,
        mode: CampfirePage,
        selected: string,
        page: number
    ): number {
        const { width, height } = this.controls.getComponent(UITransform)!;
        const layout = campfireLayout(width, height, options.deck.length, page);
        if (!this.root.active) {
            this.covered = this.controls.children.filter(
                (node) => node !== this.root && node.active
            );
            for (const node of this.covered) node.active = false;
        }
        for (const node of this.sheet.children) node.active = false;
        const heal = mode === 'heal';
        const w = heal ? Math.min(600, layout.w) : layout.w;
        const h = heal ? 330 : layout.h;
        place(this.root, 0, 0, width, height);
        place(this.sheet, 0, -22, w, h);
        this.shade.clear();
        this.shade.fillColor = inkColor(pigment.CampfirePanel.veil);
        this.shade.rect(-width / 2, -height / 2, width, height);
        this.shade.fill();
        if (heal) {
            this.showHeal(g, options.heal);
        } else {
            this.button('cancel', '取消', w / 2 - 86, h / 2 - 45, 'quiet', 124);
            if (mode === 'deck') this.showDeck(g, options, layout);
            else this.showChange(g, options, selected, mode === 'remove', layout);
        }
        this.root.active = true;
        return layout.current;
    }

    private showHeal(g: GameReadModel, amount: number): void {
        this.label('Title', '恢复 ' + amount + ' 点血量', 0, 105, 516, 52, 35, gold);
        this.label(
            'Health',
            g.health + '  →  ' + (g.health + amount) + ' / ' + g.maxHealth,
            0,
            36,
            536,
            62,
            42
        );
        this.label('Policy', '恢复后，本处营火不能再升级或移除卡牌。', 0, -28, 526, 54, 21, muted);
        this.button('cancel', '取消', -115, -108);
        this.button('confirm', '确认恢复', 115, -108, 'primary');
    }

    private showDeck(g: GameReadModel, options: CampfireOptions, l: Layout): void {
        this.label('Title', '整理牌组', 0, l.h / 2 - 46, l.w - 320, 48, 33, gold);
        this.label(
            'Policy',
            '选择一张牌查看升级或移除效果。每处营火只能使用一次。',
            0,
            l.h / 2 - 93,
            l.w - 72,
            34,
            20,
            muted
        );
        options.deck.slice(l.offset, l.offset + l.columns).forEach((card, i) => {
            const x = l.cardX(i);
            this.face(i, g, card.kind, x, l.cardY, l.cardScale, card.id);
            const spec = suitCard(card.kind);
            this.label(
                'Badge' + i,
                spec ? campfireCardName(spec) : g.content.cards[card.kind].name,
                x,
                l.cardY - 173 * l.cardScale - 27,
                226 * l.cardScale,
                33,
                20,
                spec?.upgraded ? gold : ink
            );
        });
        const gap = Math.min(l.w / 3.2, 224);
        this.button('previous', '上一页', -gap, l.footerY, 'secondary', 146, l.current > 0);
        this.button('next', '下一页', gap, l.footerY, 'secondary', 146, l.current + 1 < l.pages);
        this.label(
            'Page',
            l.current + 1 + ' / ' + l.pages + '  ·  ' + options.deck.length + ' 张',
            0,
            l.footerY,
            gap * 2 - 160,
            45,
            21
        );
    }

    private showChange(
        g: GameReadModel,
        options: CampfireOptions,
        id: string,
        removing: boolean,
        l: Layout
    ): void {
        const chosen = campfireSelection(g, id);
        if (!chosen) return;
        const { before, after, removeBlocked, upgradeBlocked, copies } = chosen;
        const top = l.h / 2;
        const labelY = l.detailY + l.detailScale * 173 + 23;
        this.label(
            'Title',
            removing ? '移除这张牌？' : '升级对比',
            0,
            top - 43,
            l.w - 318,
            50,
            32,
            gold
        );
        const policy = removing
            ? '移除只影响本趟牌组，确认后不能撤销。'
            : removeBlocked || '升级或移除后，本处营火不能再恢复血量。';
        this.label(
            'Policy',
            policy,
            0,
            top - 86,
            l.w - 68,
            36,
            20,
            removing || removeBlocked ? ember : muted
        );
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
        if (removing) {
            this.label(
                'RemoveTitle',
                campfireCardName(before),
                l.columnX,
                l.detailY + 35,
                l.columnWidth,
                54,
                29,
                ember
            );
            this.label(
                'RemoveCount',
                '同款  ' +
                    copies +
                    ' → ' +
                    (copies - 1) +
                    ' 张\n牌组  ' +
                    options.deck.length +
                    ' → ' +
                    (options.deck.length - 1) +
                    ' 张',
                l.columnX,
                l.detailY - 44,
                l.columnWidth,
                83,
                24
            );
            this.label(
                'RemoveNote',
                removeBlocked || '其他卡牌保持不变。',
                l.columnX,
                l.bodyY,
                l.columnWidth,
                l.textHeight,
                20,
                muted
            );
        } else if (after) {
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
        } else {
            this.label(
                'MaxLevel',
                upgradeBlocked,
                l.columnX,
                l.detailY,
                l.columnWidth,
                80,
                23,
                muted
            );
        }
        const gap = Math.min(l.w / 3.2, 262);
        this.button('back', removing && (g.profession !== 'warrior' || after) ? '返回对比' : '重新选牌', -gap, l.footerY);
        if (removing) {
            this.button('confirm', '确认移除', 0, l.footerY, 'danger', 168, !removeBlocked);
        } else {
            this.button(
                'confirm',
                after ? '确认升级' : '已升级',
                0,
                l.footerY,
                'primary',
                168,
                !upgradeBlocked
            );
            this.button('remove', '移除…', gap, l.footerY, 'secondary', 154, !removeBlocked);
        }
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
            this.cardPrefab ??=
                this.controls.scene?.getComponentInChildren(InventoryGrid)?.cardPrefab ?? undefined;
            if (!this.cardPrefab) throw new Error('营火缺少背包卡牌模板');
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
