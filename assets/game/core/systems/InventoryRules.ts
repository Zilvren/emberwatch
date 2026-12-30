import { CardKind, carriedWeight, generatedCards, isBattleCard } from '../content/CardCatalog';
import rewards from '../../../config/gameplay/rewards.json';
import { CardSet } from '../content/ContentRegistry';
import { isSuitScenario } from '../content/SuitExpedition';
import { WEAPON_HEALTH } from '../content/StartingRelics';
import { ActionResult, BAG_CAPACITY, OwnedCard, SAFE_BOX_CAPACITY, SAFE_BOX_ZONE } from '../RulesTypes';
import type { Feedback, InventoryState } from './RuleContext';
import { BAG_ZONES, SLOT_COUNT, supplySlots, type BagZone, type SupplySort } from '../queries/SupplySlots';
import { phrases } from '../content/GameText';
const say = phrases('InventoryRules');
export class InventoryRules {
    constructor(
        private readonly state: InventoryState,
        private readonly feedback: Feedback,
        private readonly content: Pick<CardSet, 'cards' | 'catalog' | 'initialDeck'>,
        private readonly newId: (prefix: string) => string
    ) {}
    owned(kind: CardKind, found = false, zone: OwnedCard['zone'] = 'base'): OwnedCard {
        const definition = this.content.cards[kind];
        // Only permanent reward and synthesis instances enter here with found=true.
        if (found && this.state.profession === 'warrior' && definition.effect.type === 'equip' &&
            definition.role !== 'temporary') {
            this.state.weaponHealth += WEAPON_HEALTH;
            this.state.health += WEAPON_HEALTH;
        }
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
        return this.state.cards.filter((card) => this.content.cards[card.kind].role === 'supply');
    }
    restoreStarter(): void {
        const starter = this.content.catalog.labyrinth?.starter;
        if (starter) {
            this.state.cards = [];
            for (const kind of Object.keys(starter))
                for (let i = 0; i < starter[kind]; i++) this.state.cards.push(this.owned(kind));
        } else {
            this.state.cards = this.content.initialDeck
                .filter((kind) => isBattleCard(this.content.cards[kind]))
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
                boosts[material.card] = Math.max(rewards.synthesisBoost, boosts[material.card] ?? 1);
            boostedRecipes.push(recipe.id);
        }
    }
    addDiscovery(kind: CardKind, zone: OwnedCard['zone'] = 'base'): OwnedCard {
        delete this.state.synthesisRewardBoosts?.[kind];
        this.boostCompanionMaterial(kind);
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
            (card) => isBattleCard(this.content.cards[card.kind]) && card.zone === 'base' && card.selected
        );
    }
    hasDamageSource(): boolean {
        return this.usableCards.some(({ kind }) => {
            const effect = this.content.cards[kind].effect;
            return effect.type === 'damage' || (effect.type === 'equip' &&
                generatedCards(effect).some(id => this.content.cards[id].effect.type === 'damage'));
        });
    }
    acceptReward(kind: CardKind, foil = false): { ok: false; message: string } | { ok: true; zone: OwnedCard['zone'] } {
        const reason = this.rewardCardBlocked(kind);
        if (reason) return { ok: false, message: reason };
        const zone = this.rewardZone(kind);
        const card = this.addDiscovery(kind, zone);
        if (foil && this.content.cards[kind].role === 'supply') card.foil = true;
        return { ok: true, zone };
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
        return this.fits(SAFE_BOX_ZONE, carriedWeight(this.content.cards[kind])) ? '' : say('noSpace');
    }
    supplyMoveBlocked(card: Readonly<OwnedCard>, to: OwnedCard['zone']): string {
        if (this.state.phase === 'shelter' || this.state.phase === 'failure') return say('whenTraveling');
        if (this.content.cards[card.kind].role !== 'supply') return say('supplyOnly');
        if (to !== 'base' && to !== SAFE_BOX_ZONE) return say('noZone');
        if (card.zone === to) return say('sameZone');
        if (this.fits(to, carriedWeight(this.content.cards[card.kind], card.packedWeight))) return '';
        return to === SAFE_BOX_ZONE ? say('safeFull') : say('bagFull');
    }
    moveSupply(id: string, to: OwnedCard['zone']): ActionResult {
        const card = this.state.cards.find(item => item.id === id);
        if (!card) return this.feedback.result(false, say('missing'));
        const blocked = this.supplyMoveBlocked(card, to);
        if (blocked) return this.feedback.result(false, blocked);
        const slots = this.supplySlots;
        this.pinSlots(slots);
        card.bagSlot = slots[to].indexOf(undefined);
        card.zone = to;
        return this.feedback.result(true, to === SAFE_BOX_ZONE ? say('stored') : say('returned'));
    }
    supplyDropBlocked(id: string, to: BagZone, slot: number): string {
        if (this.state.phase !== 'rest') return say('restMove');
        if (BAG_ZONES.indexOf(to) < 0 || !Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT[to])
            return say('chooseSlot');
        const card = this.state.cards.find(item => item.id === id);
        if (!card || this.content.cards[card.kind].role !== 'supply') return say('selectItem');
        if (card.zone === to) return '';
        const other = this.supplySlots[to][slot];
        const delta = this.weight(card) - (other ? this.weight(other) : 0);
        if (!this.fits(to, delta)) return to === SAFE_BOX_ZONE ? say('safeOver') : say('bagOver');
        if (!this.fits(card.zone, -delta)) return card.zone === SAFE_BOX_ZONE ? say('safeOver') : say('bagOver');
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
        return this.feedback.result(true, other ? say('swapped') : say('moved'));
    }
    sortSupplies(order: SupplySort): ActionResult {
        if (this.state.phase !== 'rest' || ['original', 'name', 'weight'].indexOf(order) < 0)
            return this.feedback.result(false, say('restSort'));
        for (const zone of BAG_ZONES) {
            const items = this.state.cards.filter(c => c.zone === zone && this.content.cards[c.kind].role === 'supply');
            if (order === 'name') items.sort((a, b) => this.content.cards[a.kind].name.localeCompare(this.content.cards[b.kind].name, 'zh-CN'));
            if (order === 'weight') items.sort((a, b) => this.weight(b) - this.weight(a));
            items.forEach((item, index) => { item.bagSlot = index; });
        }
        return this.feedback.result(true, say('sorted'));
    }
    discardCard(id: string): ActionResult {
        const index = this.state.cards.findIndex((c) => c.id === id);
        if (index < 0) return this.feedback.result(false, say('noCard'));
        const card = this.state.cards[index];
        if (this.state.phase !== 'rewards' && this.state.phase !== 'rest')
            return this.feedback.result(false, say('whenOrganizing'));
        if (this.state.phase === 'rest' && isSuitScenario(this.state.scenario) &&
            isBattleCard(this.content.cards[card.kind]))
            return this.feedback.result(false, say('keepDeck'));
        if (this.content.cards[card.kind].role === 'basic' || this.content.cards[card.kind].role === 'cash')
            return this.feedback.result(false, say('immutable'));
        if (this.content.cards[card.kind].role === 'supply') this.pinSlots(this.supplySlots);
        this.state.cards.splice(index, 1);
        return this.feedback.result(true, say('discarded'));
    }
}
