import { ScrollArea } from './ScrollArea';
import { _decorator, Component, instantiate, Node, ScrollView, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { recipeRelations, type RecipeDefinition } from '../../core/content/RecipeCatalog';
import { ButtonAction } from './ButtonAction';
import { fitCampRoom, place } from './CampRoomLayout';
import { RecipeCardView, type RecipeTile } from './RecipeCardView';
import { recipeBrowse, type RecipeBrowseState } from './RecipePanelModel';
import { phrases } from '../InterfaceText';
const say = phrases('RecipePanel');
const { ccclass, property } = _decorator;

interface CardStrip {
    cards: RecipeCardView[];
    signs: Node[];
    count: number;
    layout: string;
}
function strip(): CardStrip {
    return { cards: [], signs: [], count: 0, layout: '' };
}

@ccclass('RecipePanel')
export class RecipePanel extends Component {
    @property(Node) content: Node = null!;
    @property(Node) painting: Node = null!;
    @property(Node) rack: Node = null!;
    @property(Node) desk: Node = null!;
    @property(Node) tileTemplate: Node = null!;
    @property(Node) plusTemplate: Node = null!;
    @property(ScrollView) upper: ScrollView = null!;
    @property(ScrollView) lower: ScrollView = null!;
    @property(ButtonAction) craft: ButtonAction = null!;
    @property(ButtonAction) undo: ButtonAction = null!;
    @property(ButtonAction) back: ButtonAction = null!;
    @property(ButtonAction) prev: ButtonAction = null!;
    @property(ButtonAction) next: ButtonAction = null!;
    @property(ButtonAction) category: ButtonAction = null!;
    @property(ButtonAction) sort: ButtonAction = null!;
    @property({ type: [ButtonAction] }) filters: ButtonAction[] = [];
    private rackScroll?: ScrollArea;
    private filterKey = '';
    private readonly shelf = strip();
    private readonly inputs = strip();
    private readonly outputs = strip();
    private focusCard: RecipeCardView | null = null;
    private selected = '';
    private examining = '';
    private recentProduct = '';

    onEnable(): void {
        this.recentProduct = '';
    }

    showCrafted(recipeId: string): void {
        this.recentProduct = recipeId;
    }

    refresh(game: GameReadModel, browse: Readonly<RecipeBrowseState>, blocked: string, canUndo: boolean): void {
        const model = recipeBrowse(game, browse);
        const { selected, card } = model;
        const defs = game.content.cards;
        this.selected = selected?.recipe.id ?? '';
        this.examining = card;
        if (this.recentProduct !== this.selected || !canUndo) this.recentProduct = '';
        this.rackScroll??=new ScrollArea(this.rack,'RecipeScroll');
        this.filterKey=[browse.category,browse.filter,browse.byName].join(':');
        this.showTiles(this.rackScroll.content, this.shelf, model.allRows.map(entry => ({
            card: defs[entry.recipe.products[0].card], action: 'recipe-pick',
            payload: entry.recipe.id, description: entry.title, selected: entry === selected,
            mark: entry.status === 'missing' ? undefined : entry.status,
        })));
        this.rack.getChildByName('Empty')!.active = !model.rows.length;
        for (const filter of this.filters)
            this.markTool(filter, filter.payload === browse.filter);
        this.markTool(this.sort, browse.byName);
        this.markTool(this.category, !!browse.category);
        this.category.setText(browse.category || say('all'));
        this.category.setEnabled(model.categories.length > 0);
        this.prev.node.active = this.next.node.active = false;
        const canCraft = !blocked && selected?.status === 'ready';
        this.craft.node.active = !card;
        this.craft.setEnabled(!!canCraft);
        this.craft.node.getChildByName('Ready')!.active = !!canCraft;
        this.craft.node.getChildByName('Locked')!.active = !!blocked;
        this.undo.node.active = !card && !blocked;
        this.undo.setEnabled(canUndo);
        this.back.node.active = !!card;

        let upper: RecipeTile[] = [], lower: RecipeTile[] = [];
        if (card) {
            const { sources, derivatives } = recipeRelations(game.content.catalog.recipes, card);
            const link = (recipe: RecipeDefinition, product: string): RecipeTile => ({
                card: defs[product], action: 'recipe-link', payload: recipe.id,
                description: recipe.products.map(p => defs[p.card].name).join(' + '),
            });
            upper = sources.map(recipe => link(recipe, recipe.materials[0].card));
            lower = derivatives.map(recipe => link(recipe, recipe.products[0].card));
            this.focusCard ??= this.makeCard(this.desk.getChildByName('ExaminedCard')!);
            this.focusCard.show({ card: defs[card], action: 'recipe-card', payload: card,
                description: defs[card].name, selected: true });
        } else if (selected) {
            upper = selected.materials.map(need => ({
                card: defs[need.card], action: 'recipe-card', payload: need.card,
                description: say('owned', defs[need.card].name, need.count, need.owned, need.missing ? say('shortage') + need.missing : ''),
                quantity: `${need.owned}/${need.count}`, mark: need.missing ? 'missing' : 'ready',
            }));
            lower = selected.recipe.products.map(product => ({
                card: defs[product.card], action: 'recipe-card', payload: product.card,
                description: `${defs[product.card].name} ×${product.count}`,
                quantity: product.count > 1 ? String(product.count) : undefined,
                mark: this.recentProduct ? 'crafted' : undefined,
            }));
        }
        this.showTiles(this.upper.content!, this.inputs, upper);
        this.showTiles(this.lower.content!, this.outputs, lower);
        this.desk.getChildByName('ExaminedCard')!.active = !!card;
        this.desk.getChildByName('Flow')!.active = upper.length > 0 && (!!card || lower.length > 0);
        this.desk.getChildByName('LowerFlow')!.active = !!card && lower.length > 0;
        this.layout();
    }

    fitWindow(width: number, height: number): void {
        const cover = Math.max(width / 1440, height / 900);
        this.painting.setScale(cover, cover, 1);
        this.painting.setPosition(width < height ? (1440 * cover - width) / 2 : 0, 0);
        fitCampRoom(this.content, width, height);
        this.layout();
    }

    private markTool(action: ButtonAction, selected: boolean): void {
        action.node.getChildByName('Selected')!.active = selected;
    }

    private makeCard(parent: Node): RecipeCardView {
        const node = instantiate(this.tileTemplate);
        node.parent = parent;
        node.active = true;
        return node.getComponent(RecipeCardView)!;
    }

    private showTiles(parent: Node, pool: CardStrip, values: RecipeTile[]): void {
        values.forEach((value, i) => {
            const card = pool.cards[i] ?? (pool.cards[i] = this.makeCard(parent));
            card.node.active = true;
            card.show(value);
        });
        for (let i = values.length; i < pool.count; i++) pool.cards[i].node.active = false;
        pool.count = values.length;
    }

    private layout(): void {
        const bounds = this.content.getComponent(UITransform)!;
        const wide = bounds.width >= 1040;
        const w = Math.min(bounds.width - (wide ? 112 : 40), 1320);
        const h = Math.min(bounds.height - (wide ? 76 : 46), wide ? 816 : 1280);
        const rackW = wide ? w * .355 : w;
        const rackH = wide ? Math.min(h - 90, 540) : 234;
        const deskW = wide ? w - rackW - 46 : w;
        const deskH = wide ? h : h - rackH - 18;
        place(this.rack, wide ? (rackW - w) / 2 : 0, wide ? -8 : (h - rackH) / 2);
        place(this.desk, wide ? (w - deskW) / 2 : 0, wide ? 0 : (deskH - h) / 2);
        const close = this.content.getChildByName('modal-close')!;
        close.setScale(wide ? 1 : 1.17, wide ? 1 : 1.17, 1);
        place(close, w / 2 - (wide ? 25 : 34), h / 2 - (wide ? 24 : 32));
        this.layoutRack(rackW, rackH, wide);
        const band = Math.min(deskH, wide ? 720 : 838);
        const room = deskW - (wide ? 52 : 14);
        const examining = !!this.examining;
        const upperY = band * (examining ? .305 : .274);
        const lowerY = band * (examining ? -.19 : -.097);
        const inputW = Math.min(examining ? 98 : 142, band * (examining ? .128 : .179));
        const outputW = Math.min(examining ? 98 : 190, band * (examining ? .128 : .242));
        this.layoutStrip(this.upper, this.inputs, upperY, room, inputW, !examining);
        this.layoutStrip(this.lower, this.outputs, lowerY, room, outputW, !examining);
        const middle = band * .058;
        place(this.desk.getChildByName('ExaminedCard')!, 0, middle);
        this.focusCard?.place(0, 0, Math.min(127, band * .145));
        place(this.desk.getChildByName('Flow')!, 0, examining ? band * .186 : band * .106);
        place(this.desk.getChildByName('LowerFlow')!, 0, band * -.066);
        const footY = -band * .388;
        place(this.craft.node, 0, footY);
        place(this.undo.node, 126, footY);
        place(this.back.node, 0, footY);
    }

    private layoutRack(width: number, height: number, wide: boolean): void {
        const half = height / 2;
        place(this.rack.getChildByName('Tray')!, 0, 0, width, height);
        const columns = wide ? 3 : 6;
        const pitch = Math.min((width - 38) / columns, wide ? 125 : 104);
        const cardW = Math.min(pitch - (wide ? 16 : 7), wide ? 107 : 83);
        const rows = Math.ceil(this.shelf.count / columns);
        const cell=cardW*1.53+12;
        const windowH=height-(wide?103:86);
        const actual=Math.max(windowH,rows*cell+6);
        this.rackScroll?.fit(this.filterKey,width-24,windowH,actual,0,wide?-33:-30);
        for(let i=0;i<this.shelf.count;i++)
            this.shelf.cards[i].place((i%columns-(columns-1)/2)*pitch,-(actual-rows*cell)/2-(Math.floor(i/columns)+.5)*cell,cardW);
        const top = half - (wide ? 46 : 36);
        const bookX = -width / 2 + (wide ? 49 : 41);
        place(this.rack.getChildByName('Book')!, bookX, top, wide ? 66 : 51, wide ? 56 : 44);
        const controls = [...this.filters, this.category, this.sort];
        const spacing = Math.min(wide ? 51 : 72, (width - 128) / 5);
        controls.forEach((tool, i) => {
            tool.node.setScale(wide ? 1 : 1.4, wide ? 1 : 1.4, 1);
            place(tool.node, (i - 2) * spacing + (wide ? 31 : 7), top);
        });
        place(this.rack.getChildByName('Rule')!, 0, top - 30, width - 47, 1);
        place(this.prev.node, -50, -half + 25);
        place(this.next.node, 50, -half + 25);
    }

    private layoutStrip(scroll: ScrollView, pool: CardStrip, y: number, width: number,
        preferred: number, join: boolean): void {
        const gap = join ? 32 : 19;
        const columns = Math.max(1, Math.min(pool.count, Math.floor((width + gap - 12) / (82 + gap))));
        const cell = Math.min(preferred, (width - (columns - 1) * gap - 16) / columns);
        const height = cell * 1.44 + 14;
        place(scroll.node, 0, y, width, height);
        const rows = Math.max(1, Math.ceil(pool.count / columns));
        const content = scroll.content!;
        content.getComponent(UITransform)!.setContentSize(width, rows * height);
        scroll.vertical = rows > 1;
        for (let i = 0; i < pool.count; i++) {
            const row = Math.floor(i / columns);
            const n = Math.min(columns, pool.count - row * columns);
            const x = (i % columns - (n - 1) / 2) * (cell + gap);
            const cy = -(row + .5) * height;
            pool.cards[i].place(x, cy, cell);
            if (join && i % columns > 0) {
                const sign = pool.signs[i] ?? (pool.signs[i] = instantiate(this.plusTemplate));
                sign.parent = content;
                sign.active = true;
                place(sign, x - (cell + gap) / 2, cy);
            } else if (pool.signs[i]) pool.signs[i].active = false;
        }
        for (let i = pool.count; i < pool.signs.length; i++) if (pool.signs[i]) pool.signs[i].active = false;
        const layout = [this.selected, this.examining, width, height, rows].join('/');
        if (layout !== pool.layout) {
            scroll.stopAutoScroll();
            content.setPosition(0, height / 2);
            pool.layout = layout;
        }
    }
}
