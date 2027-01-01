import { atGateCamp, campRelic, CAMP_SKILLS, RELIC_SLOT_COSTS, relicPurchaseBlocked, rollShop, trainingBlocked } from '../content/GateCamp';
import { CardSet } from '../content/ContentRegistry';
import { isSuitScenario } from '../content/SuitExpedition';
import { currentNodeId, hasId, playerMaxHealth } from '../content/GameScenario';
import { ActionResult, MAX_SUPPLY_POINTS, OwnedCard } from '../RulesTypes';
import type { Feedback, ShelterState } from './RuleContext';
import { phrases } from '../content/GameText';
const say = phrases('ShelterRules');
export class ShelterRules {
    constructor(
        private readonly state: ShelterState,
        private readonly feedback: Feedback,
        private readonly content: Pick<CardSet, 'cards'>
    ) {}
    learnCampSkill(id: string): ActionResult {
        if (!atGateCamp(this.state)) return this.feedback.result(false, say('skillLocation'));
        const skill = CAMP_SKILLS.find(candidate => candidate.id === id);
        if (!skill) return this.feedback.result(false, say('missingSkill'));
        const learned = this.state.campSkills ?? [];
        const blocked = trainingBlocked(skill, learned, this.state.supplies);
        if (blocked) return this.feedback.result(false, blocked);
        this.state.supplies -= skill.cost;
        this.state.campSkills = [...learned, skill.id];
        return this.feedback.result(true, say('learned', skill.name));
    }
    buyCampRelic(id: string): ActionResult {
        if (!atGateCamp(this.state)) return this.feedback.result(false, say('location'));
        const relic = campRelic(id);
        if (!relic) return this.feedback.result(false, say('missingRelic'));
        const shop = this.state.relicShop;
        const remaining = shop.items.indexOf(relic.id) >= 0 && shop.sold.indexOf(relic.id) < 0 ? 1 : 0;
        const blocked = relicPurchaseBlocked(relic, remaining, this.state.storedRelics, this.state.supplies);
        if (blocked) return this.feedback.result(false, blocked);
        this.state.supplies -= relic.price;
        shop.sold.push(relic.id);
        const stock = this.state.storedRelics ?? (this.state.storedRelics = {});
        stock[relic.id] = (stock[relic.id] ?? 0) + 1;
        return this.feedback.result(true, say('bought', relic.name, stock[relic.id]));
    }
    setShopLock(locked: boolean): ActionResult {
        if (!atGateCamp(this.state) || typeof locked !== 'boolean' || this.state.relicShop.locked === locked)
            return this.feedback.result(false, say('location'));
        this.state.relicShop.locked = locked;
        return this.feedback.result(true, locked ? say('locked') : say('unlocked'));
    }
    unlockRelicSlot(slot: number): ActionResult {
        const price = RELIC_SLOT_COSTS[slot - 1];
        if (!atGateCamp(this.state) || slot !== this.state.relicSlots + 1 || price === undefined)
            return this.feedback.result(false, say('invalidSlot'));
        if (price > this.state.supplies) return this.feedback.result(false, say('shortSlot', price - this.state.supplies));
        this.state.supplies -= price;
        this.state.relicSlots = slot;
        return this.feedback.result(true, say('openedSlot', slot));
    }
    returnToShelter(): void {
        const extractionClear =
            this.state.phase === 'map' &&
            !!this.state.extractionMap &&
            this.state.extractionMap.bossDefeated &&
            this.state.extractionMap.currentNodeId === this.state.extractionMap.map.bossNodeId;
        if (
            !extractionClear &&
            (this.state.phase !== 'map' ||
                currentNodeId(this.state, this.state.scenario) !== 'return')
        )
            return;
        this.finishReturn('clear');
    }
    extractAtRift(): ActionResult {
        const extraction = this.state.extractionMap;
        const current = extraction?.map.nodes.find((n) => n.id === extraction.currentNodeId);
        if (this.state.phase !== 'map' || current?.role !== 'rift')
            return this.feedback.result(false, say('needRift'));
        return this.finishReturn('extract');
    }
    storeSupplyCards(cards: readonly OwnedCard[]): number {
        let count = 0;
        for (const { kind, foil } of cards) {
            if (this.content.cards[kind].role !== 'supply') continue;
            const stored = this.state.storedSupplies ?? (this.state.storedSupplies = {});
            stored[kind] = (stored[kind] ?? 0) + 1;
            if (foil) {
                const foils = this.state.storedFoils ?? (this.state.storedFoils = {});
                foils[kind] = (foils[kind] ?? 0) + 1;
            }
            count++;
        }
        return count;
    }
    settleRelics(): void {
        const stock = this.state.storedRelics;
        if (stock) for (const id of this.state.carriedRelics) {
            if (!campRelic(id)?.active) continue;
            const count = stock[id] ?? 0;
            if (count <= 1) delete stock[id];
            else stock[id] = count - 1;
        }
        this.state.carriedRelics = [];
        this.state.weaponHealth = 0;
        this.state.health = Math.min(this.state.health, playerMaxHealth(this.state.scenario));
        const shop = this.state.relicShop;
        if (!shop.locked) this.state.relicShop = rollShop(this.state.seed, this.state.day + 1, shop.items);
    }
    private finishReturn(reason: 'clear' | 'extract'): ActionResult {
        const extracting = reason === 'extract';
        const discoveries = this.state.cards.filter((card) => card.found && this.content.cards[card.kind].role !== 'supply').length;
        const returnedCards = this.storeSupplyCards(this.state.cards);
        this.state.battle = null;
        this.state.fistUnlocks = undefined;
        this.state.settlement = {
            returnedSupplies: this.state.supplies,
            returnedCards,
            discoveredCards: discoveries,
            lostOverflow: [],
            treatmentCost: 0,
            treated: false,
            treatmentSpent: 0,
        };
        this.state.cards = [];
        this.state.edgeBonus = undefined;
        this.state.synthesisRewardBoosts = {};
        this.state.synthesisBoostedRecipes = [];
        this.state.synthesisMaterialBoostedRecipes = [];
        this.settleRelics();
        this.state.phase = 'shelter';
        this.state.day++;
        if (extracting) {
            this.state.expeditionMap = null;
            this.state.extractionMap = null;
            this.state.visited = [];
            this.state.route = null;
            this.state.fixedDone = false;
            this.state.pathIndex = 0;
            this.state.entryTier = null;
            this.state.discoveryPool = undefined;
        } else {
            if (this.state.extractionMap) {
                this.state.extractionMap = null;
                this.state.visited = [];
            }
            if (isSuitScenario(this.state.scenario)) this.state.discoveryPool = undefined;
            const id = this.state.scenario.id;
            this.state.mapClears[id] = (hasId(this.state.mapClears, id) ? this.state.mapClears[id] : 0) + 1;
        }
        return this.feedback.result(true, extracting
            ? say('extracted', returnedCards) : say('home'));
    }
    redeemSupplies(kind?: string, foil = false): ActionResult {
        if (this.state.phase !== 'shelter')
            return this.feedback.result(false, say('sellHere'));
        const stored = this.state.storedSupplies ?? {};
        const foils = this.state.storedFoils ?? {};
        if (kind !== undefined) {
            const available = foil ? foils[kind] : (stored[kind] ?? 0) - (foils[kind] ?? 0);
            if (!(available > 0)) return this.feedback.result(false, say('empty'));
        }
        let cards = 0;
        let value = 0;
        const kinds = kind === undefined ? Object.keys(stored) : [kind];
        for (const id of kinds) {
            const definition = this.content.cards[id];
            if (!definition || definition.role !== 'supply' || !(stored[id] > 0)) continue;
            const count = kind === undefined ? stored[id] : 1;
            cards += count;
            value += count * (definition.supplyValue ?? 1);
        }
        if (!cards) return this.feedback.result(false, say('empty'));
        if (value > MAX_SUPPLY_POINTS - this.state.supplies)
            return this.feedback.result(false, say('walletFull'));
        this.state.supplies += value;
        if (kind === undefined) {
            this.state.storedSupplies = {};
            for (const id of Object.keys(foils)) foils[id] = 0;
        } else {
            if (foil) foils[kind]--;
            if (--stored[kind] === 0) delete stored[kind];
        }
        const item = kind === undefined ? say('count', cards) : this.content.cards[kind].name;
        const message = kind !== undefined
            ? say('sold', item, value)
            : say('redeemed', item, value);
        return this.feedback.result(true, message);
    }
}
