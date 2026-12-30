import { CardPageLayer } from '../cards/CardBrowserPage';
import artwork from '../../../config/presentation/artwork.json';
import {
    _decorator,
    Component,
    instantiate,
    Label,
    Node,
    Prefab,
    Sprite,
    SpriteAtlas,
    SpriteFrame,
    UITransform,
} from 'cc';
import { campRelic } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { MAX_SUPPLY_POINTS } from '../../core/RulesTypes';
import { ButtonAction } from './ButtonAction';
import { stockEntry, type warehousePage, type WarehouseTab } from './CampViewModel';
import { place, placeDetail, placeLedges, placePager, roomLayout, shelfSlots } from './CampRoomLayout';
import { phrases } from '../InterfaceText';
const say = phrases('CampWarehouse');
const { ccclass, property } = _decorator;

@ccclass('CampWarehouse')
export class CampWarehouse extends Component {
    @property(Prefab) cardPrefab: Prefab = null!;
    @property(Node) shelf: Node = null!;
    @property(ButtonAction) relicExhibit: ButtonAction = null!;
    @property(SpriteAtlas) relicArtwork: SpriteAtlas = null!;
    @property(ButtonAction) suppliesTab: ButtonAction = null!;
    @property(ButtonAction) relicsTab: ButtonAction = null!;
    @property(Node) ticketTemplate: Node = null!;
    @property(Node) empty: Node = null!;
    @property(SpriteFrame) supplyArtwork: SpriteFrame = null!;
    @property(ButtonAction) sell: ButtonAction = null!;
    @property(Label) nameLabel: Label = null!;
    @property(Label) description: Label = null!;
    @property(Label) value: Label = null!;
    @property(Label) folio: Label = null!;
    @property(ButtonAction) previous: ButtonAction = null!;
    @property(ButtonAction) next: ButtonAction = null!;
    private stockCards?: CardPageLayer;
    onDisable() {
        this.stockCards?.dispose();
        this.stockCards = undefined;
    }
    private readonly relics: ButtonAction[] = [];

    render(game: GameReadModel, page: ReturnType<typeof warehousePage>, selected: string, tab: WarehouseTab, reduced = false): void {
        const stock = page.counts;
        const { current, pages, items: visible } = page;
        const showingRelics = tab === 'relics';
        if (!showingRelics) {
            const room = this.node.parent
                ?.getChildByName('Room')
                ?.getChildByName('Setting')
                ?.getComponent(Sprite)?.spriteFrame;
            const layer = (this.stockCards ??= new CardPageLayer(
                this.node,
                game,
                this.cardPrefab,
                room
            ));
            const total = visible.reduce((sum, k) => sum + stock[k], 0);
            const entries = visible.map((key) => {
                const { kind, foil } = stockEntry(key);
                const amount = say('owned', stock[key]);
                return {
                    kind,
                    action: 'camp-stock-inspect',
                    payload: key,
                    status: foil ? say('foil', amount) : amount,
                    instance: { foil, reduced },
                };
            });
            layer.show({
                key: JSON.stringify(entries),
                title: say('storage'),
                backAction: 'camp-back',
                readerBack: 'camp-stock-close',
                inspectAction: 'reader-card',
                empty: say('noCards'),
                tools: [{ id: 'camp-stock-relics', label: say('relics') }],
                count: total,
                items: entries,
            });
            if (!selected) layer.browser.back();
            else {
                const price = game.content.cards[stockEntry(selected).kind].supplyValue ?? 1;
                const canSell = price <= MAX_SUPPLY_POINTS - game.supplies;
                layer.browser.inspect(
                    visible.indexOf(selected),
                    [
                        {
                            id: 'camp-stock-sell',
                            payload: selected,
                            label: canSell ? say('price', price) : say('full'),
                            disabled: !canSell,
                        },
                    ],
                    say('cards', stock[selected])
                );
            }
            return;
        }
        this.stockCards?.dispose();
        this.stockCards = undefined;
        const tabHeight = 58;
        const frame = roomLayout(this.node, showingRelics ? 200 : 235, pages > 1, tabHeight);
        const tabs = this.suppliesTab.node.parent!;
        place(tabs, -frame.inner / 2 + 151, frame.body.y + frame.body.height / 2 + tabHeight / 2);
        this.suppliesTab.setVariant(showingRelics ? 'secondary' : 'primary');
        this.relicsTab.setVariant(showingRelics ? 'primary' : 'secondary');
        const footer = this.folio.node.parent!;
        const desk = this.nameLabel.node.parent!;
        placePager(footer, frame.inner);
        this.empty.active = !visible.length;
        desk.active = !!selected;
        this.shelf.active = !showingRelics && !!visible.length;
        this.relicExhibit.node.parent!.active = showingRelics && !!visible.length;
        this.sell.node.active = !showingRelics;
        const ledges = this.node.getChildByName('Ledges')!;
        ledges.active = !!visible.length;
        this.sell.payload = selected;
        this.folio.string = pages > 1 ? `${current + 1} / ${pages}` : '';
        this.previous.node.active = this.next.node.active = pages > 1;
        this.previous.setEnabled(current > 0);
        this.next.setEnabled(current + 1 < pages);
        if (!visible.length) {
            const size = this.node.getComponent(UITransform)!;
            // The top of the painted counter is 69% down the original storehouse image.
            const counter = -0.19 * Math.max(size.width / 1440, size.height / 900) * 900;
            const scale = Math.min(
                1,
                frame.body.width / (frame.side ? 730 : 550),
                frame.body.height / 300
            );
            const labelX = frame.side ? 65 : 0,
                labelY = frame.side ? 57 : -40;
            const lower = frame.body.y - frame.body.height / 2;
            place(this.empty, 0, Math.max(counter, lower + (frame.side ? 10 : 125) * scale));
            this.empty.setScale(scale, scale, 1);
            const prop = this.empty.getChildByName('Satchel')!;
            prop.getComponent(Sprite)!.spriteFrame = showingRelics
                ? (this.relicArtwork.getSpriteFrame(artwork.relicFrames.emptyShelf) ??
                  this.supplyArtwork)
                : this.supplyArtwork;
            place(prop, frame.side ? -170 : 0, 58, showingRelics ? 122 : 142, 122);
            place(this.empty.getChildByName('InventoryTag')!, labelX, labelY);
            const title = this.empty.getChildByName('EmptyTitle')!;
            place(title, labelX, labelY);
            title.getComponent(Label)!.string = showingRelics ? say('noRelics') : say('noCards');
            return;
        }
        this.renderRelics(game, page, selected, frame, ledges, desk);
    }

    private renderRelics(
        game: GameReadModel,
        { items, slots }: ReturnType<typeof warehousePage>,
        selected: string,
        frame: ReturnType<typeof roomLayout>,
        ledges: Node,
        desk: Node
    ): void {
        const area = selected ? frame.shelf : frame.body;
        const grid = shelfSlots(area, slots);
        const scale = Math.min(1, (grid.width - 8) / 194, (grid.height - 8) / 184);
        placeLedges(ledges, area, grid, items.length, 34 * scale);
        if (!this.relics.length) this.relics.push(this.relicExhibit);
        while (this.relics.length < items.length) {
            const node = instantiate(this.relicExhibit.node);
            this.relicExhibit.node.parent!.addChild(node);
            this.relics.push(node.getComponent(ButtonAction)!);
        }
        this.relics.forEach((button, index) => {
            const relic = campRelic(items[index]);
            button.node.active = !!relic;
            if (!relic) return;
            button.payload = relic.id;
            button.setText(relic.name);
            const count = game.storedRelics?.[relic.id] ?? 0;
            const surface = button.node.getChildByName('ButtonSurface')!;
            const art =
                this.relicArtwork.getSpriteFrame(artwork.relicFrames[relic.id]) ??
                this.supplyArtwork;
            surface.getChildByName('Object')!.getComponent(Sprite)!.spriteFrame = art;
            surface.getChildByName('Price')!.getComponent(Label)!.string = say('owned', count);
            surface.getChildByName('SelectionMark')!.active = selected === relic.id;
            place(button.node, grid.x(index), grid.y(index));
            button.node.setScale(scale, scale, 1);
            if (selected === relic.id) {
                this.nameLabel.string = relic.name;
                this.description.string = relic.effect;
                this.value.string = say('count', count);
                placeDetail(desk, frame.detail, frame.side);
                desk.getChildByName('Emblem')!.getComponent(Sprite)!.spriteFrame = art;
            }
        });
    }
}
