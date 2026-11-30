import { CardKind, carriedWeight, isBattleCard } from '../content/CardCatalog';
import { CardSet } from '../content/ContentRegistry';
import { ActionResult, BAG_CAPACITY, OwnedCard, SAFE_BOX_CAPACITY, SAFE_BOX_ZONE } from '../RulesTypes';
import { RuleFeedback, InventoryState } from './RuleContext';
import { GameScenario, TUTORIAL_SCENARIO } from '../content/GameScenario';
import { BAG_ZONES, SLOT_COUNT, supplySlots, type BagZone, type SupplySort } from './SupplySlots';
export class InventoryRules {
    constructor(
        private readonly state: InventoryState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly newId: (prefix: string) => string,
        private readonly scenario: GameScenario = TUTORIAL_SCENARIO
    ) {}
    owned(kind: CardKind, found = false, zone: OwnedCard['zone'] = 'base'): OwnedCard {
        const definition = this.content.cards[kind];
        return {
            id: this.newId('card'),
            kind,
            found,
            zone,
            selected: isBattleCard(definition),
            ...(definition.role === 'supply' ? { packedWeight: definition.weight } : {}),
        };
    }
    get carriedCards(): OwnedCard[] {
        return this.scenario.runDeck || this.scenario.labyrinth
            ? this.state.cards.filter((card) => this.content.cards[card.kind].role === 'supply')
            : this.state.cards;
    }
    restoreStarter(): void {
        const starter = this.scenario.labyrinth
            ? this.content.catalog.labyrinth?.starter
            : this.content.catalog.expedition?.starter;
        if (this.scenario.fieldDeck && starter) {
            this.state.cards = [];
            for (const kind of Object.keys(starter))
                for (let i = 0; i < starter[kind]; i++) this.state.cards.push(this.owned(kind));
        } else {
            this.state.cards = this.content.initialDeck
                .filter((kind) => !this.scenario.runDeck || isBattleCard(this.content.cards[kind]))
                .map((kind) => this.owned(kind));
        }
    }
    private boostCompanionMaterial(kind: CardKind): void {
        const boostedRecipes = this.state.synthesisMaterialBoostedRecipes ??
            (this.state.synthesisMaterialBoostedRecipes = []);
        const boosts = this.state.synthesisRewardBoosts ??
            (this.state.synthesisRewardBoosts = {});
        for (const recipe of this.content.catalog.recipes) {
            if (boostedRecipes.indexOf(recipe.id) >= 0 ||
                !recipe.materials.some((material) => material.card === kind)) continue;
            const companions = recipe.materials.filter(
                (material) => material.card !== kind && this.content.cards[material.card]?.reward
            );
            if (!companions.length) continue;
            for (const material of companions)
                boosts[material.card] = Math.max(2, boosts[material.card] ?? 1);
            boostedRecipes.push(recipe.id);
        }
    }
    addDiscovery(kind: CardKind, zone: OwnedCard['zone'] = 'base'): OwnedCard {
        if (!this.scenario.labyrinth) {
            delete this.state.synthesisRewardBoosts?.[kind];
            this.boostCompanionMaterial(kind);
        }
        const card = this.owned(kind, true, zone);
        this.state.cards.push(card);
        return card;
    }

    get baseWeight(): number {
        return this.state.cards.filter(c => c.zone === 'base')
            .reduce((sum, c) => sum + carriedWeight(this.content.cards[c.kind], c.packedWeight), 0);
    }
    get safeBoxWeight(): number {
        return this.state.cards.filter(c => c.zone === SAFE_BOX_ZONE)
            .reduce((sum, c) => sum + carriedWeight(this.content.cards[c.kind], c.packedWeight), 0);
    }
    get usableCards(): OwnedCard[] {
        return this.state.cards.filter(
            (card) =>
                isBattleCard(this.content.cards[card.kind]) &&
                (this.scenario.runDeck || (card.zone === 'base' && card.selected))
        );
    }
    spend(amount: number): void {
        this.state.supplies -= amount;
    }
    private fits(zone: OwnedCard['zone'], weight: number): boolean {
        return zone === 'base' ? this.baseWeight + weight <= BAG_CAPACITY
            : this.safeBoxWeight + weight <= SAFE_BOX_CAPACITY;
    }
    get supplySlots() { return supplySlots(this.state.cards, this.content.cards); }
    private pinSlots(slots: ReturnType<typeof supplySlots<OwnedCard>>): void {
        for (const zone of BAG_ZONES) slots[zone].forEach((card, index) => {
            if (card) card.bagSlot = index;
        });
    }
    private weight(card: Readonly<OwnedCard>): number {
        return carriedWeight(this.content.cards[card.kind], card.packedWeight);
    }
    rewardZone(kind: CardKind): OwnedCard['zone'] {
        return this.fits('base', carriedWeight(this.content.cards[kind])) ? 'base' : SAFE_BOX_ZONE;
    }
    rewardCardBlocked(kind: CardKind): string {
        if (this.rewardZone(kind) === 'base') return '';
        return this.fits(SAFE_BOX_ZONE, carriedWeight(this.content.cards[kind])) ? '' : '背包和安全箱空间不足';
    }
    supplyMoveBlocked(card: Readonly<OwnedCard>, to: OwnedCard['zone']): string {
        if (this.state.phase === 'shelter' || this.state.phase === 'failure') return '探索途中可以整理安全箱';
        if (this.content.cards[card.kind].role !== 'supply') return '只有物资卡可以放入安全箱';
        if (to !== 'base' && to !== SAFE_BOX_ZONE) return '没有这个存放位置';
        if (card.zone === to) return '物资卡已在这里';
        if (this.fits(to, carriedWeight(this.content.cards[card.kind], card.packedWeight))) return '';
        return to === SAFE_BOX_ZONE ? '安全箱剩余负重不足' : '常规背包剩余负重不足';
    }
    moveSupply(id: string, to: OwnedCard['zone']): ActionResult {
        const card = this.state.cards.find(item => item.id === id);
        if (!card) return this.feedback.result(false, '物资卡不存在。');
        const blocked = this.supplyMoveBlocked(card, to);
        if (blocked) return this.feedback.result(false, blocked);
        const slots = this.supplySlots;
        this.pinSlots(slots);
        card.bagSlot = slots[to].indexOf(undefined);
        card.zone = to;
        return this.feedback.result(true, to === SAFE_BOX_ZONE ? '已放入安全箱，失败也能带回。' : '已移回背包。');
    }
    supplyDropBlocked(id: string, to: BagZone, slot: number): string {
        if (this.state.phase !== 'rest') return '在休息节点可以拖动整理物资。';
        if (BAG_ZONES.indexOf(to) < 0 || !Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT[to])
            return '请选择收纳区内的格子。';
        const card = this.state.cards.find(item => item.id === id);
        if (!card || this.content.cards[card.kind].role !== 'supply') return '请选择行囊中的物资卡。';
        if (card.zone === to) return '';
        const other = this.supplySlots[to][slot];
        const delta = this.weight(card) - (other ? this.weight(other) : 0);
        if (!this.fits(to, delta)) return to === SAFE_BOX_ZONE ? '安全箱负重不足' : '常规背包负重不足';
        if (!this.fits(card.zone, -delta)) return card.zone === SAFE_BOX_ZONE ? '安全箱负重不足' : '常规背包负重不足';
        return '';
    }
    placeSupply(id: string, to: BagZone, slot: number): ActionResult {
        const blocked = this.supplyDropBlocked(id, to, slot);
        if (blocked) return this.feedback.result(false, blocked);
        const slots = this.supplySlots;
        const card = this.state.cards.find(item => item.id === id)!;
        const other = slots[to][slot];
        if (other === card) return this.feedback.result(false, '');
        this.pinSlots(slots);
        if (other) {
            other.bagSlot = card.bagSlot;
            other.zone = card.zone;
        }
        card.bagSlot = slot;
        card.zone = to;
        return this.feedback.result(true, other ? '已交换位置。' : '已移动物资。');
    }
    sortSupplies(order: SupplySort): ActionResult {
        if (this.state.phase !== 'rest' || ['original', 'name', 'weight'].indexOf(order) < 0)
            return this.feedback.result(false, '在休息节点可以整理物资。');
        for (const zone of BAG_ZONES) {
            const items = this.state.cards.filter(c => c.zone === zone && this.content.cards[c.kind].role === 'supply');
            if (order === 'name') items.sort((a, b) => this.content.cards[a.kind].name.localeCompare(this.content.cards[b.kind].name, 'zh-CN'));
            if (order === 'weight') items.sort((a, b) => this.weight(b) - this.weight(a));
            items.forEach((item, index) => { item.bagSlot = index; });
        }
        return this.feedback.result(true, '已整理两处物资。');
    }
    discardCard(id: string): ActionResult {
        const index = this.state.cards.findIndex((c) => c.id === id);
        if (index < 0) return this.feedback.result(false, '卡牌不存在。');
        const card = this.state.cards[index];
        if (this.scenario.fieldDeck && !(this.scenario.labyrinth && this.content.cards[card.kind].role === 'supply'))
            return this.feedback.result(false, '探索中已持有的牌会随牌组一起使用。');
        if (this.state.phase !== 'rewards' && this.state.phase !== 'rest')
            return this.feedback.result(false, '只能在奖励或休整时整理背包。');
        if (this.scenario.runDeck && this.content.cards[card.kind].role !== 'supply')
            return this.feedback.result(false, '行囊只整理物资卡。');
        if (card.kind === 'attack' || card.kind === 'dodge')
            return this.feedback.result(false, '本次教学可在休整时调整基础牌的出场状态。');
        if (card.kind === 'cash' && this.state.phase !== 'rest')
            return this.feedback.result(false, '现金只能在休整节点删除。');
        if (this.content.cards[card.kind].role === 'supply') this.pinSlots(this.supplySlots);
        this.state.cards.splice(index, 1);
        return this.feedback.result(true, '卡牌已从本次探索中永久移除。');
    }
    discardSupplies(_amount: number): ActionResult {
        return this.feedback.result(false, '物资点直接计入营地储备。');
    }
    toggleCard(id: string): ActionResult {
        if (this.scenario.runDeck || this.scenario.fieldDeck)
            return this.feedback.result(false, '探索牌组中的每张牌都会参与抽取。');
        if (this.state.phase !== 'rest')
            return this.feedback.result(false, '只有休整节点可调整出手卡组。');
        const card = this.state.cards.find((c) => c.id === id);
        if (!card || !isBattleCard(this.content.cards[card.kind]))
            return this.feedback.result(false, '这张卡无法编入战斗牌组。');
        card.selected = !card.selected;
        return this.feedback.result(
            true,
            card.selected ? '已加入出手卡组。' : '本次不抽取此牌，可以带回营地。'
        );
    }
}
