import bindings from '../../../config/presentation/artwork.json';
import { pageSizes } from './PageSettings';
import { _decorator, Component, instantiate, Label, Sprite, SpriteAtlas, SpriteFrame } from 'cc';
import { campRelic, relicPurchaseBlocked, type CampRelicId } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from './ButtonAction';
import { place, placeDetail, placeLedges, placePager, roomLayout, shelfSlots } from './CampRoomLayout';
import { campShelfPage } from './CampViewModel';
import { phrases } from '../InterfaceText';
const say = phrases('CampRelicShop');
const { ccclass, property } = _decorator;

@ccclass('CampRelicShop')
export class CampRelicShop extends Component {
    @property(ButtonAction) exhibit: ButtonAction = null!;
    @property(SpriteAtlas) artwork: SpriteAtlas = null!;
    @property(SpriteFrame) fallbackArt: SpriteFrame = null!;
    @property(Label) nameLabel: Label = null!;
    @property(Label) effect: Label = null!;
    @property(ButtonAction) exchange: ButtonAction = null!;
    @property(ButtonAction) previous: ButtonAction = null!;
    @property(ButtonAction) next: ButtonAction = null!;
    @property(Label) folio: Label = null!;
    private readonly slots: ButtonAction[] = [];
    private lock?: ButtonAction;

    render(game: GameReadModel, selected: CampRelicId): void {
        const { items, sold, locked } = game.relicShop;
        const index = Math.max(0, items.indexOf(selected));
        const relic = campRelic(items[index])!;
        const purchased = sold.indexOf(relic.id) >= 0;
        const page = campShelfPage(items, Math.floor(index / pageSizes.shop), pageSizes.shop);
        const frame = roomLayout(this.node, 218);
        const grid = shelfSlots(frame.shelf, Math.min(items.length, pageSizes.shop));
        const size = Math.min(1, (grid.width - 8) / 194, (grid.height - 8) / 184);
        this.node.getChildByName('DisplayTrays')!.children.forEach((tray, row) => {
            const first = row * grid.columns;
            tray.active = first < page.items.length;
            if (!tray.active) return;
            const width = frame.shelf.width - 8, height = Math.min(grid.height - 3, 197 * size);
            place(tray, frame.shelf.x, grid.y(first), width, height);
            place(tray.getChildByName('Velvet')!, 0, 0, width - 10, height - 10);
        });
        placeLedges(this.node.getChildByName('Ledges')!, frame.shelf, grid, page.items.length, 34 * size);
        if (!this.slots.length) this.slots.push(this.exhibit);
        while (this.slots.length < page.items.length) {
            const node = instantiate(this.exhibit.node);
            this.exhibit.node.parent!.addChild(node);
            this.slots.push(node.getComponent(ButtonAction)!);
        }
        this.slots.forEach((slot, i) => {
            const item = campRelic(page.items[i]);
            slot.node.active = !!item && sold.indexOf(item.id) < 0;
            if (!item || !slot.node.active) return;
            const surface = slot.node.getChildByName('ButtonSurface')!;
            slot.actionId = 'camp-relic-' + item.id;
            slot.payload = item.id;
            slot.setText(item.name);
            surface.getChildByName('Price')!.getComponent(Label)!.string = say('price', item.price);
            const icon = surface.getChildByName('Object')!.getComponent(Sprite)!;
            icon.spriteFrame = this.artwork.getSpriteFrame(bindings.relicFrames[item.id]) ?? this.fallbackArt;
            surface.getChildByName('SelectionMark')!.active = item.id === relic.id;
            place(slot.node, grid.x(i), grid.y(i));
            slot.node.setScale(size, size, 1);
        });
        const desk = this.nameLabel.node.parent!;
        placeDetail(desk, frame.detail, frame.side);
        desk.getChildByName('Emblem')!.getComponent(Sprite)!.spriteFrame = this.artwork.getSpriteFrame(bindings.relicFrames[relic.id]) ?? this.fallbackArt;
        desk.getChildByName('DetailMeta')!.getComponent(Label)!.string = say('stock', game.supplies, game.storedRelics?.[relic.id] ?? 0);
        this.nameLabel.string = relic.name;
        this.effect.string = purchased ? say('empty') : say('effect', relic.effect);
        const blocked = relicPurchaseBlocked(relic, purchased ? 0 : 1, game.storedRelics, game.supplies);
        this.exchange.payload = relic.id;
        this.exchange.setText(blocked || say('buy', relic.price));
        this.exchange.setEnabled(!blocked);
        const footer = this.folio.node.parent!;
        const talk = footer.getChildByName('camp-talk')!;
        place(talk, -frame.inner / 2 + 69, 0);
        if (!this.lock) {
            const node = instantiate(talk);
            node.name = 'camp-lock-shop';
            footer.addChild(node);
            this.lock = node.getComponent(ButtonAction)!;
            this.lock.actionId = 'camp-lock-shop';
        }
        this.lock.setText(locked ? say('unlock') : say('lock'));
        this.lock.setVariant(locked ? 'primary' : 'secondary');
        place(this.lock.node, -frame.inner / 2 + 228, 0);
        placePager(footer, frame.inner);
        this.folio.node.active = true;
        this.folio.string = page.pages > 1 ? `${page.current + 1} / ${page.pages}` : locked ? say('held') : say('rotate');
        if (page.pages === 1) place(this.folio.node, frame.inner / 2 - 138, 0, 270, 42);
        this.previous.node.active = this.next.node.active = page.pages > 1;
        this.previous.setEnabled(page.current > 0);
        this.next.setEnabled(page.current + 1 < page.pages);
    }
}
