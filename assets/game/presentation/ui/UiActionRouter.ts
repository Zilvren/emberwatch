import { pageSizes } from './PageSettings';
import type { GameCommand, GameSession } from '../../application/GameSession';
import type { CardKind } from '../../core/RulesTypes';
import { SAFE_BOX_ZONE } from '../../core/RulesTypes';
import type { ButtonActionEvent } from './UIEvents';
import type { UiState } from './UiState';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { DEFAULT_PROFESSION, isProfession } from '../../core/content/Professions';
import { initialRecipeBrowse, recipeBrowse } from './RecipePanelModel';
import { atGateCamp, campShelfPage, isCampPage, nextKeeperTopic, stockEntry, warehousePage } from './CampViewModel';
import { CAMP_SKILLS, RELIC_SLOT_COSTS, campRelic } from '../../core/content/GateCamp';
import { phrases } from '../InterfaceText';
import { combatPileCards, isCardPile } from '../cards/BattlePileModel';
import { isResolution, type ResolutionId } from '../platform/DisplayResolution';
import { cardReward, isScavenge, isVictory, victoryOffers } from '../cards/VictoryModel';
const say = phrases('EntrySelection');
export type UiSound = 'tap' | 'loot' | 'heal';
export interface UiActions {
    act(command: GameCommand, sound?: UiSound): void;
    refresh(): void;
    playCard(id: string, target?: number): void;
    enemyTurn(): void;
    message(text: string, routine?: boolean): void;
    sound(name: UiSound): void;
    toggleAudio(): void;
    setResolution(id: ResolutionId): void;
}
/** Routes UI intent to application commands and presentation callbacks. No engine dependency. */
export class UiActionRouter {
    constructor(
        private readonly session: Pick<GameSession, 'view' | 'execute'>,
        private readonly ui: UiState,
        private readonly actions: UiActions
    ) {}
    handle(event: ButtonActionEvent): void {
        if (this.ui.busy || !this.session.view) return;
        const id = event.id,
            g = this.session.view;
        const field = isScavenge(g);
        const victory = field || isVictory(g);
        const reward = cardReward(g);
        if (field && !this.ui.overlay && (!reward?.packOpened || this.ui.rewardOpening)) {
            if (id === 'victory-pack' && !reward?.packOpened) this.actions.act({ type: 'open-scavenge-pack' }, 'tap');
            return;
        }
        if (id.startsWith('victory-')) {
            if (!reward || this.ui.overlay) return;
            if (id === 'victory-hide' || id === 'victory-resume') {
                this.ui.rewardCollapsed = id === 'victory-hide';
            } else if (!victory || this.ui.rewardCollapsed) return;
            else if (id === 'victory-back') {
                this.ui.rewardPicker = false;
            } else if (this.ui.rewardPicker) return;
            else if (id === 'victory-continue') {
                this.ui.rewardSelection = -1;
                this.actions.act({ type: 'finish-rewards' });
                return;
            } else {
                const row = victoryOffers(g).find(item => id === 'victory-' + item.kind);
                if (!row) return;
                this.ui.rewardPicker = true;
                if (!row.current) {
                    this.ui.rewardSelection = -1;
                    this.actions.act({ type: 'switch-room-reward' });
                    return;
                }
            }
            this.actions.refresh();
            return;
        }
        if (victory && id === 'claim-supplies') return;
        const offer = g.extractionMap?.relicOffer;
        if (offer) {
            if (id === 'relic-select' && offer.some(key => key === event.payload)) {
                this.ui.selectedChestRelic = event.payload;
                this.actions.sound('tap');
                this.actions.refresh();
            } else if (id === 'relic-claim' && offer.some(key => key === this.ui.selectedChestRelic)) {
                const selected = this.ui.selectedChestRelic;
                this.ui.selectedChestRelic = '';
                this.actions.act({type:'choose-relic',id:selected},'loot');
            }
            return;
        }
        if (id.startsWith('rest-') && (g.phase !== 'rest' || this.ui.overlay)) return;
        if (this.ui.campPage === 'camp-class') {
            if (!this.ui.overlay) {
                this.classAction(id);
                return;
            }
            if (!id.startsWith('entry-') && id !== 'modal-close' && id !== 'modal-cancel') return;
        } else if (this.ui.campPage) {
            if (this.ui.campPage === 'camp-keeper' && id !== 'camp-back') this.keeperAction(id, event.payload);
            else if (id.startsWith('camp-')) this.campPageAction(id, event.payload);
            return;
        }
        if (id === 'secure-supply' || id === 'unsecure-supply') {
            if (this.ui.overlay !== 'supply-bag' && !(this.ui.overlay === 'bag' && this.ui.bagReader)) return;
            const selected = g.cards.find(c => c.id === this.ui.inspectedCard && c.id === event.payload);
            const to = id === 'secure-supply' ? SAFE_BOX_ZONE : 'base';
            if (!selected || g.supplyMoveBlocked(selected, to)) return;
            this.ui.bagReader = false;
            this.actions.act({ type: 'move-supply', id: selected.id, to });
            return;
        }
        if (id === 'supply-bag' || this.ui.overlay === 'supply-bag') {
            this.supplyBagAction(event);
            return;
        }
        if (isCardPile(this.ui.overlay) || isCardPile(id)) {
            this.pileAction(id);
            return;
        }
        if (id === 'settings' && !this.ui.overlay) {
            this.ui.settingsReturn = false;
            this.ui.overlay = 'settings';
            this.actions.refresh();
            return;
        }
        if (this.ui.overlay === 'settings') {
            if (id === 'audio') this.actions.toggleAudio();
            else if (id === 'resolution' && isResolution(event.payload)) {
                this.actions.setResolution(event.payload);
                return;
            } else if (id === 'help' || id === 'restart') {
                this.ui.settingsReturn = true;
                this.ui.overlay = id;
            } else if (id === 'modal-close' || id === 'modal-cancel') this.ui.overlay = null;
            else return;
            this.actions.refresh();
            return;
        }
        if (this.ui.settingsReturn && (id === 'modal-close' || id === 'modal-cancel')) {
            this.ui.settingsReturn = false;
            this.ui.overlay = 'settings';
            this.actions.refresh();
            return;
        }
        if (id.startsWith('camp-')) {
            this.campAction(id);
            return;
        }
        const choice = g.battle?.cardChoice;
        if (this.ui.overlay === 'recipes' || id === 'recipe-open' || id === 'rest-synthesis') {
            if (!choice) this.recipeAction(event);
            return;
        }
        if (choice && !this.ui.overlay && (id === 'resolve-choice-confirm' || id === 'rewards-done')) {
            const selected = choice.ids[this.ui.rewardSelection];
            if (id === 'resolve-choice-confirm' && !selected) return;
            this.actions.act({ type: 'resolve-combat-choice', id: id === 'rewards-done' ? null : selected });
            return;
        }
        if (id === 'card-select' || id === 'card-confirm') {
            if (!this.ui.overlay) this.selectCard(event.payload ?? '', id === 'card-confirm');
            return;
        }
        if (id === 'card-cancel') {
            if (!this.ui.overlay && this.ui.selectedCard) {
                this.ui.selectedCard = '';
                this.actions.refresh();
            }
            return;
        }
        if (id === 'bag' || id === 'rest-bag' || id === 'reward-bag') {
            if (atGateCamp(g)) return;
            if (id === 'rest-bag' || (id === 'reward-bag' && g.rewards?.discovery)) {
                this.supplyBagAction({ id: 'supply-bag', payload: '' });
                return;
            }
            this.ui.overlay = 'bag';
            this.ui.bagFilter = 'all';
            this.ui.deckEdit = false;
            if (this.ui.bagSort === 'weight') this.ui.bagSort = 'original';
            this.ui.bagReader = false;
            this.ui.bagDetails = false;
            this.ui.cardReaderOpen = false;
            this.ui.cardReaderDetails = false;
        } else if (id === 'map') {
            if (this.ui.overlay === 'map') this.ui.overlay = null;
            else if (!this.ui.overlay) this.ui.overlay = 'map';
            else return;
        } else if (id.startsWith('bag-filter-') && this.ui.overlay === 'bag') {
            const filter = id.slice(11);
            if (
                filter === 'all' ||
                filter === 'deck' ||
                filter === 'overflow' ||
                filter === 'found' ||
                filter === 'supplies'
            )
                this.ui.bagFilter = filter;
        } else if (id === 'bag-sort' && this.ui.overlay === 'bag') {
            const packing = g.phase === 'rest' && this.ui.bagFilter === 'supplies';
            const sorts: UiState['bagSort'][] = ['original', 'name', packing ? 'weight' : 'cost'];
            this.ui.bagSort = sorts[(sorts.indexOf(this.ui.bagSort) + 1) % sorts.length];
        } else if (id === 'bag-details' && this.ui.overlay === 'bag')
            this.ui.bagDetails = !this.ui.bagDetails;
        else if (id === 'bag-reader-close' && this.ui.overlay === 'bag') {
            this.ui.bagReader = false;
            this.ui.cardReaderOpen = false;
        }
        else if (id.startsWith('inspect-') && this.ui.overlay === 'bag') {
            const card = g.cards.find((card) => card.id === id.slice(8));
            if (!card) return;
            this.ui.inspectedCard = card.id;
            this.ui.bagDetails = false;
            this.ui.bagReader = true;
            this.ui.cardReaderOpen = true;
            this.ui.cardReaderDetails = false;
        } else if (!this.ui.overlay && choice && id.startsWith('reward-select-')) {
            const position = Number(id.slice('reward-select-'.length));
            if (!choice.ids[position] || id !== 'reward-select-' + position) return;
            this.ui.rewardSelection = position;
        } else if (reward && !this.ui.overlay && (id.startsWith('reward-select-') || id === 'rewards-done')) {
            // A second tap must not claim the next offer behind the list.
            if (reward.cardTaken || this.ui.rewardCollapsed || (victory && !this.ui.rewardPicker)) return;
            if (id === 'rewards-done') {
                this.ui.rewardPicker = false;
                if (victory) this.actions.refresh();
                else this.actions.act({ type: 'discover', kind: null }, 'loot');
                return;
            }
            const position = Number(id.slice('reward-select-'.length));
            const kind = reward.cards[position];
            if (!kind || id !== 'reward-select-' + position || g.rewardCardBlocked(kind)) return;
            this.ui.rewardPicker = false;
            this.actions.act({ type: 'discover', kind, position }, 'loot');
            return;
        } else if (!this.ui.overlay && id === 'claim-supplies' && g.rewards?.nextCards?.length) {
            this.ui.rewardSelection = -1;
            this.actions.act({ type: 'switch-room-reward' });
            return;
        } else if (id === 'entry-unlock' && this.ui.overlay === 'entry' && atGateCamp(g)) {
            const slot = Number(event.payload);
            if (slot !== g.relicSlots + 1 || !(RELIC_SLOT_COSTS[slot - 1] <= g.supplies)) return;
            if (this.ui.confirmSlot === slot) {
                this.ui.confirmSlot = undefined;
                this.actions.act({ type: 'unlock-relic-slot', slot }, 'loot');
                return;
            }
            this.ui.confirmSlot = slot;
        } else if (id === 'entry-relic' && this.ui.overlay === 'entry' && atGateCamp(g)) {
            this.ui.confirmSlot = undefined;
            const relic = campRelic(event.payload);
            if (!relic?.active || !g.storedRelics?.[relic.id]) return;
            const selected = this.ui.entryRelics;
            const index = selected.indexOf(relic.id);
            if (index >= 0) selected.splice(index, 1);
            else if (selected.length < g.relicSlots) selected.push(relic.id);
            else this.actions.message(say('full'));
        } else if (id === 'entry-confirm' && this.ui.overlay === 'entry') {
            const result = this.session.execute({ type: 'start', relics: this.ui.entryRelics,
                ...(isSuitScenario(g.scenario) ? {profession:this.ui.selectedProfession} : {}) });
            if (result.ok) {
                this.ui.overlay = null;
                this.ui.entryRelics = [];
                this.ui.campPage = null;
            }
            this.actions.message(result.message, result.ok);
            this.actions.refresh();
            return;
        } else if (id === 'rules-help') this.ui.overlay = 'help';
        else if (id === 'help' || id === 'restart') this.ui.overlay = id;
        else if (id === 'audio') this.actions.toggleAudio();
        else if (
            (id === 'modal-close' || id === 'modal-cancel') &&
            this.ui.overlay === 'bag' &&
            this.ui.bagReader
        ) {
            this.ui.bagReader = false;
            this.ui.cardReaderOpen = false;
        }
        else if (id === 'modal-close' || id === 'modal-cancel')
            this.ui.overlay =
                this.ui.overlay === 'discard' ? this.ui.discardReturn : null;
        else if (id === 'modal-confirm') {
            this.confirm();
            return;
        } else if (id.startsWith('discard-') && id !== 'discard-supply') {
            this.ui.discardId = id.slice(8);
            this.ui.discardReturn = this.ui.overlay === 'bag' ? 'bag' : null;
            this.ui.overlay = 'discard';
        } else if (this.ui.overlay) return;
        else if (choice || g.rewards?.discovery) return;
        else if (id.startsWith('route-')) {
            const route = id.slice(6);
            if (!Object.prototype.hasOwnProperty.call(g.scenario.routes, route)) return;
            this.actions.act({ type: 'choose-route', route });
            return;
        } else if (id.startsWith('gate-preview-') && g.phase === 'map' && g.extractionMap) {
            const edgeId = id.slice('gate-preview-'.length);
            this.ui.selectedGateEdgeId = this.ui.selectedGateEdgeId === edgeId ? '' : edgeId;
        } else if (id === 'gate-cancel') {
            this.ui.selectedGateEdgeId = '';
        } else if (id.startsWith('gate-breach-') && g.phase === 'map' && g.extractionMap) {
            const edgeId = id.slice('gate-breach-'.length);
            this.ui.selectedGateEdgeId = '';
            this.actions.act({ type: 'breach-gate', edgeId });
            return;
        } else if (id === 'map-challenge-boss' && g.phase === 'map' && g.extractionMap) {
            this.ui.selectedGateEdgeId = '';
            this.actions.act({ type: 'challenge-boss' });
            return;
        } else if (id === 'map-extract-camp' && g.phase === 'map') {
            this.ui.selectedGateEdgeId = '';
            this.actions.act({ type: 'choose-map-exit', destination: 'camp' });
            return;
        } else if (id === 'map-descend' && g.phase === 'map') {
            this.ui.selectedGateEdgeId = '';
            this.actions.act({ type: 'choose-map-exit', destination: 'continue' });
            return;
        } else if (id.startsWith('enter-') || id === 'map-enter') {
            this.ui.selectedGateEdgeId = '';
            this.actions.act((g.expeditionMap || g.extractionMap) && id.startsWith('enter-')
                ? { type: 'enter-node', id: id.slice(6) }
                : { type: 'enter-node' });
            return;
        } else if (id === 'wager') {
            if (g.phase === 'battle' && !this.ui.overlay && !this.ui.selectedCard &&
                g.profession === 'magician' && g.battle?.suit?.pot)
                this.actions.act({ type: 'wager' });
            return;
        } else if (id === 'end-turn') {
            this.actions.enemyTurn();
            return;
        } else if (id === 'enemy-target' || id === 'enemy-target-1') {
            if (this.ui.selectedCard) this.actions.playCard(this.ui.selectedCard, id === 'enemy-target' ? 0 : 1);
            return;
        } else if (id === 'rewards-done' && g.phase === 'rewards') {
            this.actions.act({ type: 'finish-rewards' });
            return;
        } else if (id === 'rest-heal') {
            this.actions.act({ type: 'rest' }, 'heal');
            return;
        } else if (id === 'rest-cash') {
            this.ui.discardId = g.cards.find((c) => c.kind === 'cash')?.id ?? '';
            this.ui.discardReturn = null;
            this.ui.overlay = 'discard';
        } else if (id === 'rest-done') {
            this.actions.act({ type: 'finish-rest' });
            return;
        } else if (id === 'shelter-repair') {
            this.actions.act({ type: 'redeem-supplies' }, 'loot');
            return;
        } else if (id === 'shelter-done') {
            this.campAction('camp-gate');
            return;
        }
        this.actions.sound('tap');
        this.actions.refresh();
    }
    private supplyBagAction({ id, payload, drop }: ButtonActionEvent): void {
        const g = this.session.view;
        if (id === 'supply-bag' && (!this.ui.overlay || this.ui.overlay==='bag')) {
            this.ui.overlay = 'supply-bag';
            this.ui.inspectedCard = '';
            this.ui.bagSort = 'original';
        } else if (this.ui.overlay !== 'supply-bag') return;
        else if (id === 'modal-close' || id === 'modal-cancel') this.ui.overlay = null;
        else if (id === 'bag-sort' && g.phase === 'rest') {
            const order = this.ui.bagSort === 'original' ? 'name' : this.ui.bagSort === 'name' ? 'weight' : 'original';
            this.ui.bagSort = order;
            this.actions.act({ type: 'sort-supplies', order });
            return;
        } else {
            const card = g.cards.find(c => c.id === payload && g.content.cards[c.kind].role === 'supply');
            if (!card) return;
            if (id === 'supply-inspect') this.ui.inspectedCard = card.id;
            else if (id === 'supply-drop' && drop && g.phase === 'rest') {
                this.ui.inspectedCard = card.id;
                this.actions.act({ type: 'place-supply', id: card.id, to: drop.zone, slot: drop.slot });
                return;
            } else if (id === 'supply-discard' && card.id === this.ui.inspectedCard &&
                (g.phase === 'rest' || g.phase === 'rewards')) {
                this.ui.discardId = card.id;
                this.ui.discardReturn = 'supply-bag';
                this.ui.overlay = 'discard';
            } else return;
        }
        this.actions.sound('tap');
        this.actions.refresh();
    }
    private pileAction(id: string): void {
        const g = this.session.view, active = this.ui.overlay;
        if (isCardPile(id)) {
            if (active) return;
            if (!g.battle || g.phase !== 'battle' || g.battle.cardChoice) return;
            this.ui.overlay = id;
            this.ui.pileSelection = -1;
        } else if (isCardPile(active)) {
            if (id === 'modal-close' || id === 'modal-cancel') {
                if(this.ui.pileSelection>=0)this.ui.pileSelection=-1;
                else this.ui.overlay=null;
            } else if(id.startsWith('pile-inspect-')) {
                const index=Number(id.slice('pile-inspect-'.length));
                if(!Number.isInteger(index)||!combatPileCards(g,active)[index])return;
                this.ui.pileSelection=this.ui.pileSelection===index?-1:index;
            } else return;
        } else return;
        this.actions.sound('tap');
        this.actions.refresh();
    }
    private campAction(id: string): void {
        if (!atGateCamp(this.session.view) || this.ui.overlay) return;
        if (id === 'camp-gate') {
            if (!isSuitScenario(this.session.view.scenario)) return this.openEntry();
            this.ui.selectedProfession = this.session.view.profession ?? DEFAULT_PROFESSION;
            this.ui.classRelicOpen = false;
            this.ui.campPage = 'camp-class';
            this.actions.refresh();
            return;
        }
        if (!isCampPage(id) || id === 'camp-class') return;
        this.ui.campPage = id;
        this.ui.campSkill = null;
        const shop = this.session.view.relicShop;
        this.ui.shopRelic = shop.items.find(key => shop.sold.indexOf(key) < 0) ?? shop.items[0];
        this.ui.stockPage = 0;
        this.ui.warehouseTab = 'supplies';
        this.ui.warehouseKind = '';
        this.actions.refresh();
    }
    private classAction(id: string): void {
        if (!atGateCamp(this.session.view) || !isSuitScenario(this.session.view.scenario)) return;
        if (this.ui.classRelicOpen) {
            if (id !== 'camp-back' && id !== 'camp-class-dismiss') return;
            this.ui.classRelicOpen = false;
        } else if (id === 'camp-back') this.ui.campPage = null;
        else if (id === 'camp-class-relic') this.ui.classRelicOpen = true;
        else if (id === 'camp-class-confirm') return this.openEntry();
        else {
            const choice = id.slice('camp-class-'.length);
            if (!id.startsWith('camp-class-') || !isProfession(choice)) return;
            this.ui.selectedProfession = choice;
        }
        this.actions.refresh();
    }

    private keeperAction(id: string, kind: string): void {
        const g = this.session.view, active = this.ui.overlay;
        if (!atGateCamp(g)) return;
        const shop = g.relicShop;
        if (!active && id === 'camp-lock-shop') {
            this.actions.act({ type: 'lock-relic-shop', locked: !shop.locked }, 'tap');
            return;
        } else if (!active && id === 'camp-relic-' + kind) {
            const relic = campRelic(kind);
            if (!relic || shop.items.indexOf(relic.id) < 0 || shop.sold.indexOf(relic.id) >= 0) return;
            this.ui.shopRelic = relic.id;
        } else if (!active && (id === 'camp-relic-prev' || id === 'camp-relic-next')) {
            const index = shop.items.indexOf(this.ui.shopRelic);
            const page = Math.floor(index / pageSizes.shop);
            const next = campShelfPage(shop.items, page + (id === 'camp-relic-next' ? 1 : -1), pageSizes.shop);
            if (page === next.current) return;
            this.ui.shopRelic = next.items[0];
        } else if (!active && id === 'camp-buy-relic' && kind === this.ui.shopRelic) {
            this.actions.act({ type: 'buy-camp-relic', id: kind }, 'loot');
            return;
        } else if (!active && id === 'camp-talk') {
            this.ui.overlay = 'camp-talk';
            this.ui.campTopic = 0;
        } else if (active === 'camp-talk' && (id === 'modal-close' || id === 'modal-cancel')) {
            this.ui.overlay = null;
        } else if (active === 'camp-talk' && id === 'camp-talk-next') {
            this.ui.campTopic = nextKeeperTopic(this.ui.campTopic);
        } else return;
        this.actions.sound('tap');
        this.actions.refresh();
    }
    private campPageAction(id: string, kind: string): void {
        const g = this.session.view, page = this.ui.campPage;
        if (!atGateCamp(g) || this.ui.overlay) return;
        if (page === 'camp-warehouse' && this.ui.warehouseTab === 'supplies' && (id === 'camp-stock-close' || (id === 'camp-back' && this.ui.warehouseKind))) this.ui.warehouseKind='';
        else if (id === 'camp-back') this.ui.campPage = null;
        else if (page === 'camp-skills' && id === 'camp-select-' + kind && CAMP_SKILLS.some(skill => skill.id === kind))
            this.ui.campSkill = this.ui.campSkill === kind ? null : kind;
        else if (page === 'camp-skills' && id === 'camp-learn' && kind === this.ui.campSkill) {
            this.actions.act({ type: 'learn-camp-skill', id: kind });
            return;
        } else if (page === 'camp-journal' && id === 'camp-audio') this.actions.toggleAudio();
        else if (page === 'camp-warehouse') {
            const stock = warehousePage(g, this.ui.stockPage, this.ui.warehouseTab);
            if (id === 'camp-stock-supplies' || id === 'camp-stock-relics') {
                const tab = id === 'camp-stock-relics' ? 'relics' : 'supplies';
                if (tab === this.ui.warehouseTab) return;
                this.ui.warehouseTab = tab;
                this.ui.stockPage = 0;
                this.ui.warehouseKind = '';
            } else if (id === 'camp-stock-prev' || id === 'camp-stock-next') {
                this.ui.stockPage = Math.max(0, Math.min(stock.pages - 1, stock.current + (id === 'camp-stock-next' ? 1 : -1)));
                this.ui.warehouseKind = '';
            } else if (stock.items.indexOf(kind) < 0) return;
            else if (id === 'camp-stock-inspect')
                this.ui.warehouseKind = kind;
            else if (id === 'camp-stock-sell' && this.ui.warehouseTab === 'supplies' && kind === this.ui.warehouseKind) {
                this.actions.act({ type: 'redeem-supply', ...stockEntry(kind) }, 'loot');
                return;
            } else return;
        } else return;
        this.actions.refresh();
    }

    private recipeAction(event: ButtonActionEvent): void {
        const { id, payload = '' } = event;
        if (this.ui.overlay !== 'recipes') {
            if (this.ui.overlay || !this.session.execute({ type: 'open-recipes' }).ok) return;
            this.ui.recipes = initialRecipeBrowse();
            this.ui.overlay = 'recipes';
            this.actions.message('');
            this.actions.refresh();
            return;
        }
        const browse = this.ui.recipes;
        const model = recipeBrowse(this.session.view, browse);
        const resetSelection = () => {
            browse.recipeId = '';
            browse.card = '';
            browse.page = 0;
        };
        if (id === 'modal-close' || id === 'modal-cancel') {
            this.session.execute({ type: 'close-recipes' });
            this.ui.overlay = null;
        } else if (id === 'recipe-filter') {
            if (payload !== 'all' && payload !== 'ready' && payload !== 'partial') return;
            browse.filter = payload;
            resetSelection();
        } else if (id === 'recipe-category') {
            const categories = ['', ...model.categories];
            browse.category =
                categories[(categories.indexOf(browse.category) + 1) % categories.length];
            resetSelection();
        } else if (id === 'recipe-sort') {
            browse.byName = !browse.byName;
            resetSelection();
        } else if (id === 'recipe-prev' || id === 'recipe-next') {
            resetSelection();
            browse.page = Math.max(
                0,
                Math.min(model.totalPages - 1, model.page + (id === 'recipe-prev' ? -1 : 1))
            );
        } else if (id === 'recipe-pick' || id === 'recipe-link') {
            if (id === 'recipe-link') {
                browse.filter = 'all';
                browse.category = '';
            }
            browse.recipeId = payload;
            browse.card = '';
        } else if (id === 'recipe-card') browse.card = payload;
        else if (id === 'recipe-detail') browse.card = '';
        else if (id === 'recipe-craft' && model.selected) {
            browse.recipeId = model.selected.recipe.id;
            this.actions.act({ type: 'synthesize', recipeId: model.selected.recipe.id }, 'loot');
            return;
        } else if (id === 'recipe-undo') {
            this.actions.act({ type: 'undo-synthesis' });
            return;
        } else return;
        this.actions.refresh();
    }
    private confirm(): void {
        if (this.ui.overlay === 'restart') {
            this.session.execute({ type: 'new-game' });
            this.ui.overlay = null;
            this.ui.settingsReturn = false;
            this.ui.selectedCard = '';
            this.actions.refresh();
        } else if (this.ui.overlay === 'discard') {
            this.ui.overlay = this.ui.discardReturn;
            this.ui.bagReader = false;
            this.ui.cardReaderOpen = false;
            this.actions.act({ type: 'discard-card', id: this.ui.discardId });
        }
    }
    private openEntry(): void {
        this.ui.entryRelics = [];
        this.ui.confirmSlot = undefined;
        this.ui.overlay = 'entry';
        this.actions.refresh();
    }
    private selectCard(id: string, confirm: boolean): void {
        const card = this.session.view.battle?.hand.find((c) => c.id === id);
        if (!card) return;
        const reason = this.session.view.cardBlocked(card);
        if (reason) {
            this.actions.message(reason);
            return;
        }
        if (this.session.view.suitPreview?.(card)?.target ?? this.attackKind(card.kind)) {
            this.ui.selectedCard = this.ui.selectedCard === id ? '' : id;
            this.actions.refresh();
        } else if (confirm) {
            this.actions.playCard(id);
        } else if (this.ui.selectedCard) {
            this.ui.selectedCard = '';
            this.actions.refresh();
        }
    }
    private attackKind(kind: CardKind): boolean {
        return this.session.view.content.cards[kind].effect.type === 'damage';
    }
}
