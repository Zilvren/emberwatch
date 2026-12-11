import { CardSet } from '../content/ContentRegistry';
import { GameScenario, currentNodeId, hasId, playerMaxHealth } from '../content/GameScenario';
import { ActionResult, MAX_SUPPLY_POINTS, OwnedCard } from '../RulesTypes';
import { RuleFeedback, ShelterState } from './RuleContext';
export class ShelterRules {
    constructor(
        private readonly state: ShelterState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly scenario: GameScenario,
        private readonly restoreStarter: () => void
    ) {}
    returnToShelter(): void {
        if (
            this.state.phase !== 'map' ||
            currentNodeId(this.state, this.scenario) !== 'return'
        )
            return;
        this.finishReturn('clear');
    }
    extractAtRest(): ActionResult {
        if (this.state.phase !== 'rest') return this.feedback.result(false, '请在休息点撤离。');
        return this.finishReturn('extract');
    }
    storeSupplyCards(cards: readonly OwnedCard[]): number {
        let count = 0;
        for (const { kind } of cards) {
            if (this.content.cards[kind].role !== 'supply') continue;
            const stored = this.state.storedSupplies ?? (this.state.storedSupplies = {});
            stored[kind] = (stored[kind] ?? 0) + 1;
            count++;
        }
        return count;
    }
    consumeCarriedRelic(): void {
        const id = this.state.carriedRelic;
        const stock = this.state.storedRelics;
        if (id === undefined || stock === undefined) return;
        const count = stock[id] ?? 0;
        if (count <= 1) delete stock[id];
        else stock[id] = count - 1;
        this.state.carriedRelic = undefined;
    }
    private finishReturn(reason: 'clear' | 'extract'): ActionResult {
        const extracting = reason === 'extract';
        const discoveries = this.state.cards.filter((card) => card.found && this.content.cards[card.kind].role !== 'supply').length;
        let returnedCards = this.state.cards.length;
        if (extracting || this.scenario.runDeck || this.scenario.labyrinth)
            returnedCards = this.storeSupplyCards(this.state.cards);
        if (this.scenario.fieldDeck && !this.scenario.labyrinth && !extracting) {
            this.restoreStarter();
            returnedCards = this.state.cards.length;
        }
        this.state.battle = null;
        this.state.fistUnlocks = undefined;
        this.state.settlement = {
            returnedSupplies: this.state.supplies,
            returnedCards,
            ...(this.scenario.fieldDeck ? { discoveredCards: discoveries } : {}),
            lostOverflow: [],
            treatmentCost: this.scenario.runDeck || this.scenario.labyrinth || this.state.health >= playerMaxHealth(this.scenario) ? 0 : 1,
            treated: false,
            treatmentSpent: 0,
        };
        if (this.scenario.runDeck || this.scenario.labyrinth) this.state.cards = [];
        else if (extracting) this.restoreStarter();
        this.state.synthesisRewardBoosts = {};
        this.state.synthesisBoostedRecipes = [];
        this.state.synthesisMaterialBoostedRecipes = [];
        this.consumeCarriedRelic();
        this.state.phase = 'shelter';
        this.state.day++;
        if (extracting) {
            this.state.expeditionMap = null;
            this.state.visited = [];
            this.state.route = null;
            this.state.fixedDone = false;
            this.state.pathIndex = 0;
            this.state.entryTier = null;
            this.state.discoveryPool = undefined;
        } else {
            const id = this.scenario.id;
            this.state.mapClears[id] = (hasId(this.state.mapClears, id) ? this.state.mapClears[id] : 0) + 1;
        }
        return this.feedback.result(true, extracting
            ? `已撤离，${returnedCards} 张物资卡已带回营地。` : '已返回营地。');
    }
    healAtShelter(): ActionResult {
        const s = this.state.settlement;
        if (this.state.phase !== 'shelter') return this.feedback.result(false, '当前不在避难所。');
        if (this.scenario.runDeck || this.scenario.labyrinth)
            return this.feedback.result(false, '下一局出发时会恢复初始血量。');
        const healthLimit = playerMaxHealth(this.scenario);
        if (this.state.health >= healthLimit)
            return this.feedback.result(false, '血量已满，无需支付治疗费用。');
        const cost = s?.treatmentCost ?? 1;
        if (this.state.supplies < cost)
            return this.feedback.result(false, '物资不足以支付治疗费用。');
        this.state.supplies -= cost;
        if (s) {
            s.treatmentSpent = cost;
            s.treated = true;
        }
        this.state.health = healthLimit;
        return this.feedback.result(true, `血量已恢复至 ${healthLimit}。`);
    }
    redeemSupplies(kind?: string): ActionResult {
        if (!(this.scenario.runDeck || this.scenario.labyrinth) ||
            this.state.phase !== 'shelter')
            return this.feedback.result(false, '请回避难所兑换物资卡。');
        const stored = this.state.storedSupplies ?? {};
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
        if (!cards) return this.feedback.result(false, '仓库里没有可兑换的物资卡。');
        if (value > MAX_SUPPLY_POINTS - this.state.supplies)
            return this.feedback.result(false, '物资点储备空间不足，请先使用物资点。');
        this.state.supplies += value;
        if (kind === undefined) this.state.storedSupplies = {};
        else if (--stored[kind] === 0) delete stored[kind];
        const item = kind === undefined ? `${cards} 张物资卡` : this.content.cards[kind].name;
        const message = this.scenario.labyrinth && kind !== undefined
            ? `已售出「${item}」，获得 ${value} 物资点。`
            : `已兑换${item}，获得 ${value} 点物资。`;
        return this.feedback.result(true, message);
    }
}
