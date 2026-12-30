import artwork from '../../../config/presentation/artwork.json';
import { pigment } from '../Palette';
import { _decorator, Color, Component, instantiate, Label, Node, Prefab, Sprite, SpriteAtlas, SpriteFrame, UITransform } from 'cc';
import { campRelic } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { MAX_SUPPLY_POINTS } from '../../core/RulesTypes';
import { SelectableCard } from '../cards/SelectableCard';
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
    private readonly cards: SelectableCard[] = [];
    private readonly relics: ButtonAction[] = [];

    render(game: GameReadModel, page: ReturnType<typeof warehousePage>, selected: string, tab: WarehouseTab, reduced = false): void {
        const stock = page.counts;
        const { current, pages, items: visible } = page;
        const showingRelics = tab === 'relics';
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
            const counter = -.19 * Math.max(size.width / 1440, size.height / 900) * 900;
            const scale = Math.min(1, frame.body.width / (frame.side ? 730 : 550), frame.body.height / 300);
            const labelX = frame.side ? 65 : 0, labelY = frame.side ? 57 : -40;
            const lower = frame.body.y - frame.body.height / 2;
            place(this.empty, 0, Math.max(counter, lower + (frame.side ? 10 : 125) * scale));
            this.empty.setScale(scale, scale, 1);
            const prop = this.empty.getChildByName('Satchel')!;
            prop.getComponent(Sprite)!.spriteFrame = showingRelics
                ? this.relicArtwork.getSpriteFrame(artwork.relicFrames.emptyShelf) ?? this.supplyArtwork
                : this.supplyArtwork;
            place(prop, frame.side ? -170 : 0, 58, showingRelics ? 122 : 142, 122);
            place(this.empty.getChildByName('InventoryTag')!, labelX, labelY);
            const title = this.empty.getChildByName('EmptyTitle')!;
            place(title, labelX, labelY);
            title.getComponent(Label)!.string = showingRelics ? say('noRelics') : say('noCards');
            return;
        }
        if (showingRelics) {
            this.renderRelics(game, page, selected, frame, ledges, desk);
            return;
        }
        if (selected) {
            const { kind, foil } = stockEntry(selected);
            const definition = game.content.cards[kind];
            const price = definition.supplyValue ?? 1;
            const canSell = price <= MAX_SUPPLY_POINTS - game.supplies;
            this.nameLabel.string = foil ? say('foil', definition.name) : definition.name;
            this.description.string = definition.text;
            this.value.string = say('cards', stock[selected]);
            this.sell.setText(canSell ? say('price', price) : say('full'));
            this.sell.setEnabled(canSell);
            placeDetail(desk, frame.detail, frame.side);
        }
        const area = selected ? frame.shelf : frame.body;
        const grid = shelfSlots(area, page.slots);
        const scale = Math.min(.82, (grid.width - 16) / 262, (grid.height - 60) / 425);
        placeLedges(ledges, area, grid, visible.length, 182 * scale);
        while (this.cards.length < visible.length) {
            const node = instantiate(this.cardPrefab);
            this.shelf.addChild(node);
            const card = node.getComponent(SelectableCard)!;
            const plate = instantiate(this.ticketTemplate);
            card.badge!.node.parent!.addChild(plate);
            plate.setSiblingIndex(card.badge!.node.getSiblingIndex());
            plate.active = true;
            this.cards.push(card);
        }
        this.cards.forEach((card, slot) => {
            const entry = visible[slot];
            card.node.active = !!entry;
            if (!entry) return;
            place(card.node, grid.x(slot), grid.y(slot));
            const { kind, foil } = stockEntry(entry);
            const name = game.content.cards[kind].name;
            card.show(kind, game, 'camp-stock-inspect', entry === selected,
                (foil ? say('foil', name) : name) + '　×' + stock[entry], true, '', false, undefined, undefined, { foil, reduced });
            const artwork = card.card?.artwork?.spriteFrame;
            if (entry === selected && artwork) {
                const emblem = desk.getChildByName('Emblem')!;
                const bounds = emblem.getComponent(UITransform)!;
                const fit = Math.min(bounds.width / artwork.rect.width, bounds.height / artwork.rect.height);
                emblem.getComponent(Sprite)!.spriteFrame = artwork;
                bounds.setContentSize(artwork.rect.width * fit, artwork.rect.height * fit);
            }
            card.action!.payload = entry;
            card.node.setScale(scale, scale, 1);
            const ticket = card.badge!;
            const ticketWidth = Math.min(grid.width - 16, 218) / scale;
            const ticketY = -203 - 15 / scale;
            place(ticket.node, 0, ticketY, ticketWidth - 12 / scale, 31 / scale);
            place(ticket.node.parent!.getChildByName('ShelfTag')!, 0, ticketY, ticketWidth, 31 / scale);
            ticket.fontFamily = 'KaiTi, "Kaiti SC", STKaiti, serif';
            ticket.fontSize = 21 / scale;
            ticket.lineHeight = 27 / scale;
            ticket.isBold = false;
            ticket.color = new Color().fromHEX(entry === selected ? pigment.CampWarehouse.renderTicketColor : pigment.CampWarehouse.renderTicketColor2);
            ticket.enableOutline = false;
            card.node.getComponent(UITransform)!.setContentSize(Math.max(236, ticketWidth), 406 + 60 / scale);
        });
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
            const art = this.relicArtwork.getSpriteFrame(artwork.relicFrames[relic.id]) ?? this.supplyArtwork;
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
