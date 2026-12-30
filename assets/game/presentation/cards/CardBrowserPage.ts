import { BlockInputEvents, Graphics, Node, Prefab, Sprite, SpriteFrame, UITransform } from 'cc';
import { ButtonAction } from '../ui/ButtonAction';
import motion from '../../../config/presentation/motion.json';
import type { GameReadModel } from '../../core/GameReadModel';
import type { SceneBindings } from '../ui/GameView';
import { inkColor, pigment } from '../Palette';
import { phrases } from '../InterfaceText';
import { expeditionBackdrop } from '../ExpeditionArt';
import { RewardFocus } from '../effects/RewardFocus';
import { fade } from '../effects/VictoryMotion';
import { alpha, button, heading, lettering, opacity, part } from './RewardElements';
import type { BrowseCard } from './CardPrint';
import { CardBrowser } from './CardBrowser';

// Full-screen card collections share the approved B background, title and navigation.
const s = motion.defeat,
    colors = pigment.Defeat,
    say = phrases('CardBrowserPage');
const box = (node: Node) => node.getComponent(UITransform)!;
export interface PageAction {
    id: string;
    label: string;
    payload?: string;
    selected?: boolean;
    disabled?: boolean;
    useIcon?: boolean;
}

export interface CollectionPage {
    key: string;
    title: string;
    items: readonly BrowseCard[];
    backAction: string;
    empty?: string;
    countColor?: string;
    columns?: number;
    inspectAction?: string;
    readerBack?: string;
    filters?: readonly PageAction[];
    tools?: readonly PageAction[];
    footer?: PageAction;
    backLabel?: string;
    count?: number;
}
export function pageScale(width: number, height: number) {
    return Math.min(width / 1280, height / 820, 1.08);
}

/** The owning screen supplies the data and routes actions. Only this class lays out a full page. */
export class CardBrowserPage {
    private readonly focus: RewardFocus;
    private readonly veil: Graphics;
    private readonly previous: { node: Node; opacity: number }[] = [];
    private background?: Sprite;
    private grid?: CardBrowser;
    private page?: Node;
    private reader?: Node;
    private footer?: ButtonAction;
    private list?: CollectionPage;
    private w = 0;
    private h = 0;
    constructor(
        private readonly host: Node,
        private readonly game: GameReadModel,
        scene: SceneBindings | undefined,
        private readonly source: Prefab,
        room?: Node,
        illustration?: SpriteFrame | null
    ) {
        if (scene && room?.activeInHierarchy && room.parent) {
            const battle = scene.screens.battle;
            const covered = [
                ...battle.children.filter((n) => n.name !== 'World' && n.name !== 'SceneEdgeShade'),
                scene.hud,
                ...room.parent.children.filter((n) => n !== room),
            ];
            for (const n of covered)
                if (n.activeInHierarchy)
                    this.previous.push({ node: n, opacity: opacity(n).opacity });
            this.focus = new RewardFocus(room.parent, room, s);
        } else {
            this.background = part(host, 'SavedLocation', 1, 1).addComponent(Sprite);
            this.background.sizeMode = Sprite.SizeMode.CUSTOM;
            this.background.spriteFrame = illustration ?? expeditionBackdrop(game);
            this.focus = new RewardFocus(host, this.background.node, s);
        }
        this.veil = part(host, 'Veil', 1, 1).addComponent(Graphics);
    }
    get open() {
        return !!this.page;
    }
    get reading() {
        return !!this.reader;
    }
    get readerRoot() {
        return this.reader;
    }
    get key() {
        return this.list?.key;
    }
    private command(parent: Node, action: PageAction, x: number, y: number, w: number, size = 20) {
        const b = button(parent, action.id, w, 58);
        b.setPosition(x, y);
        const handler = b.getComponent(ButtonAction)!;
        handler.payload = action.payload ?? '';
        handler.keepCaption = !action.useIcon;
        handler.caption = lettering(
            b,
            'Text',
            action.label,
            size,
            w - 8,
            action.selected === false ? pigment.Victory.muted : colors.kept
        );
        handler.setEnabled(!action.disabled);
        if (action.selected) {
            const line = b.addComponent(Graphics);
            line.fillColor = inkColor(colors.line);
            line.rect(-w * 0.3, -18, w * 0.6, 1);
            line.fill();
        }
        return handler;
    }
    private toolbar(parent: Node, actions: readonly PageAction[] | undefined, center: number) {
        if (!actions?.length) return;
        const step = 180 / actions.length;
        actions.forEach((a, i) =>
            this.command(
                parent,
                a,
                center + (i - (actions.length - 1) * 0.5) * step,
                355,
                step - 2,
                18
            )
        );
    }
    private fill(list: CollectionPage) {
        const withAction = !!list.footer;
        this.grid!.render(
            this.game,
            list.key,
            list.items,
            1144,
            withAction ? 585 : 655,
            withAction ? 7 : -28,
            list.columns
        );
    }
    updateSelection(items: readonly BrowseCard[], footer: PageAction) {
        if (!this.grid || !this.list || !this.footer) return;
        this.list.items = items;
        this.fill(this.list);
        this.footer.setText(footer.label);
        this.footer.setEnabled(!footer.disabled);
    }
    show(list: CollectionPage) {
        this.close();
        this.list = list;
        const page = (this.page = part(this.host, 'Detail', 1240, 810));
        const size =
            list.filters?.length || list.tools?.length
                ? Math.min(33, 345 / (list.title.length * 1.22 + 5.6))
                : 33;
        heading(page, list.title, size, colors).setPosition(0, 355);
        lettering(
            page,
            'Quantity',
            say('count', list.count ?? list.items.length),
            22,
            160,
            list.countColor ?? colors.kept
        ).node.setPosition(485, 355);
        this.command(
            page,
            { id: list.backAction, label: '‹　' + (list.backLabel ?? say('back')) },
            -485,
            355,
            184
        );
        this.toolbar(page, list.filters, -295);
        this.toolbar(page, list.tools, 295);
        if (list.footer) this.footer = this.command(page, list.footer, 0, -350, 340);
        if (list.items.length) {
            this.grid = new CardBrowser(page, this.source, 'CardScroll');
            this.fill(list);
        } else if (list.empty) {
            lettering(page, 'Empty', list.empty, 24, 520, colors.ink);
        }
        this.fit();
    }
    inspect(index: number, actions: readonly PageAction[] = [], note = '') {
        if (!this.page || !this.grid || !this.list?.items[index] || this.reader) return;
        const reader = (this.reader = part(this.host, 'Reader', 1250, 810));
        const action = this.list.inspectAction;
        this.page.active = false;
        this.grid.inspect(this.game, index, reader, {
            width: note ? 384 : 414,
            y: note ? 35 : 14,
            action,
            interactive: !action,
            tooltip: !action,
        });
        if (note) lettering(reader, 'Info', note, 19, 920, colors.ink).node.setPosition(0, -281);
        const buttons = [
            { id: this.list.readerBack ?? this.list.backAction, label: '‹　' + say('back') },
            ...actions,
        ];
        buttons.forEach((a, i) =>
            this.command(reader, a, (i - (buttons.length - 1) / 2) * 260, -350, i === 0 ? 184 : 246)
        );
        this.fit();
    }
    back() {
        if (!this.reader) return false;
        this.grid?.closeDetail();
        this.reader.active = false;
        this.reader.destroy();
        this.reader = undefined;
        this.page!.active = true;
        return true;
    }
    close() {
        this.back();
        if (!this.page) return;
        this.page.active = false;
        this.page.destroy();
        this.grid = undefined;
        this.footer = undefined;
        this.page = undefined;
        this.list = undefined;
    }
    fit() {
        const { width: w, height: h } = box(this.host);
        const k = pageScale(w, h);
        this.page?.setScale(k, k, 1);
        this.reader?.setScale(k, k, 1);
        if (this.w === w && this.h === h) return;
        this.w = w;
        this.h = h;
        if (this.background) {
            const size = this.background.spriteFrame!.originalSize;
            const factor = Math.max(w / size.width, h / size.height);
            box(this.background.node).setContentSize(size.width * factor, size.height * factor);
        }
        const c = this.veil;
        c.clear();
        const v = inkColor(colors.veil);
        v.a = Math.round(255 * s.veil);
        c.fillColor = v;
        c.rect(-w / 2, -h / 2, w, h);
        c.fill();
        for (const sign of [-1, 1])
            for (let i = 0; i < 40; i++) {
                const step = (h * 0.36) / 40;
                v.a = Math.round((sign < 0 ? 148 : 97) * (1 - i / 40) ** 2);
                c.fillColor = v;
                c.rect(-w / 2, sign * (h / 2 - (i + 0.5) * step) - step / 2, w, step + 0.1);
                c.fill();
            }
    }

    suspend() {
        this.focus.tick(0, true);
    }
    tick(t: number) {
        this.focus.tick(t, false);
        alpha(this.veil.node, fade(t / s.enter));
        const visible = 1 - fade(t / 0.32);
        for (const prev of this.previous)
            if (prev.node.isValid) alpha(prev.node, (visible * prev.opacity) / 255);
    }
    dispose() {
        this.close();
        this.focus.dispose();
        for (const prev of this.previous)
            if (prev.node.isValid) alpha(prev.node, prev.opacity / 255);
        for (const n of [this.veil.node, this.background?.node])
            if (n?.isValid) {
                n.active = false;
                n.destroy();
            }
    }
}

/** Hosts the same browser on top of a room. No scene owns its own header or grid. */
export class CardPageLayer {
    readonly browser: CardBrowserPage;
    private readonly host: Node;
    private readonly hidden: Node[] = [];
    constructor(
        private readonly parent: Node,
        game: GameReadModel,
        source: Prefab,
        frame?: SpriteFrame | null
    ) {
        this.host = part(parent, 'CardBrowserHost', 1, 1);
        this.host.addComponent(BlockInputEvents);
        this.browser = new CardBrowserPage(this.host, game, undefined, source, undefined, frame);
    }
    show(list: CollectionPage) {
        for (const node of this.parent.children) {
            if (node !== this.host && node.active) {
                if (this.hidden.indexOf(node) < 0) this.hidden.push(node);
                node.active = false;
            }
        }
        this.host.active = true;
        this.fit();
        if (this.browser.key !== list.key) this.browser.show(list);
        else if (list.footer) this.browser.updateSelection(list.items, list.footer);
        this.browser.tick(10);
    }
    fit() {
        const { width, height } = box(this.parent);
        box(this.host).setContentSize(width, height);
        this.browser.fit();
    }
    hide() {
        this.browser.suspend();
        this.host.active = false;
        for (const n of this.hidden) if (n.isValid) n.active = true;
        this.hidden.length = 0;
    }
    dispose() {
        this.hide();
        this.browser.dispose();
        this.host.destroy();
    }
}
