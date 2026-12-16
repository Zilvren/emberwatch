import { Random } from './Random';
import {
    ActionResult,
    Battle,
    CombatCard,
    NodeKind,
    OwnedCard,
    Phase,
    Rewards,
    Route,
    Settlement,
    SAFE_BOX_ZONE,
} from './RulesTypes';
import { CardKind } from './content/CardCatalog';
import { CardSet, createCardSet } from './content/ContentRegistry';
import {
    GameScenario,
    ASHEN_LABYRINTH_SCENARIO,
    getScenario,
    playerMaxHealth,
} from './content/GameScenario';
import { GAME_STATE_VERSION, GameState, validateGameState } from './state/GameState';
import type { ExpeditionMap } from './content/ExpeditionMap';
import type { ExtractionMapProgress } from './systems/ExtractionMapState';
import { ENTER_LABYRINTH, type TaskRewards } from './content/CampTasks';
import { EntryTierId } from './content/EntryTiers';
import { atGateCamp, campRelic, CAMP_SKILLS, relicPurchaseBlocked, relicShopRemaining, trainingBlocked, type CampRelicId, type CampRelicStock } from './content/GateCamp';
import { CombatRules } from './systems/CombatRules';
import type { CombatEvent } from './systems/CombatActionQueue';
import { ExplorationRules } from './systems/ExplorationRules';
import { InventoryRules } from './systems/InventoryRules';
import type { SupplySort } from './systems/SupplySlots';
import { RewardRules } from './systems/RewardRules';
import { RuleFeedback, completeExplorationNode } from './systems/RuleContext';
import { ShelterRules } from './systems/ShelterRules';
import { completeTask } from './systems/TaskRules';
import { SynthesisRules } from './systems/SynthesisRules';
export { Random } from './Random';
export * from './RulesTypes';
export { CARD, REWARD_POOL } from './content/CardCatalog';
/** Pure state and explicit domain-system delegation. */
export class SurvivalGame {
    private readonly feedback: RuleFeedback;
    private readonly inventoryRules: InventoryRules;
    private readonly combatRules: CombatRules;
    private readonly rewardRules: RewardRules;
    private readonly explorationRules: ExplorationRules;
    private readonly shelterRules: ShelterRules;
    readonly synthesis: SynthesisRules;
    readonly schemaVersion = GAME_STATE_VERSION;
    phase: Phase = 'shelter';
    day = 1;
    mapClears: Record<string, number> = {};
    taskRewards: TaskRewards = {};
    supplies = 10;
    campSkills?: string[];
    relicShopSales?: CampRelicStock;
    storedRelics?: CampRelicStock;
    carriedRelic?: CampRelicId;
    entryTier: EntryTierId | null = null;
    health!: number; // Initialized by reset() when selecting the chapter.
    get maxHealth(): number { return playerMaxHealth(this.scenario); }
    get lowHealth(): boolean { return this.health <= 2; }
    cards: OwnedCard[] = [];
    storedSupplies?: Record<CardKind, number>;
    route: Route | null = null;
    expeditionMap: ExpeditionMap | null = null;
    extractionMap: ExtractionMapProgress | null = null;
    fixedDone = false;
    pathIndex = 0;
    visited: NodeKind[] = [];
    discoveryPool?: string[];
    fistUnlocks?: CardKind[];
    synthesisRewardBoosts: Record<string, number> = {};
    synthesisBoostedRecipes: string[] = [];
    synthesisMaterialBoostedRecipes: string[] = [];
    battle: Battle | null = null;
    rewards: Rewards | null = null;
    settlement: Settlement | null = null;
    failureReason = '';
    revision = 0;
    run = 0;
    returnElapsed = 0;
    private nextId = 0;
    readonly random: Random;
    readonly content: CardSet;
    constructor(
        public readonly seed = Math.floor(Math.random() * 0xffffffff),
        public readonly scenario: GameScenario = ASHEN_LABYRINTH_SCENARIO,
        content: CardSet = createCardSet()
    ) {
        this.scenario = JSON.parse(JSON.stringify(scenario));
        this.content = content;
        this.random = new Random(seed);
        this.feedback = new RuleFeedback(this);
        const newId = (prefix: string) => prefix + '-' + ++this.nextId,
            fail = (reason: string) => this.fail(reason);
        this.inventoryRules = new InventoryRules(
            this,
            this.feedback,
            this.content,
            newId
        );
        this.rewardRules = new RewardRules(
            this,
            this.feedback,
            this.content,
            this.inventoryRules,
            this.scenario,
            this.random
        );
        const collectSupplies = (source: string, amount: number, discoveries?: number) =>
            this.rewardRules.collectFieldSupplies(source, amount, discoveries);
        this.combatRules = new CombatRules(
            this,
            this.feedback,
            this.content,
            this.inventoryRules,
            this.random,
            newId,
            fail,
            this.scenario,
            () => this.currentNode,
            (source, amount, count, unlocked) => {
                if (this.extractionMap?.pendingErodedBattle) {
                    completeExplorationNode(this, source, this.scenario.fixedNodeId);
                    return;
                }
                this.rewardRules.collectBattleRewards(source, amount, count, unlocked);
            }
        );
        this.shelterRules = new ShelterRules(
            this,
            this.feedback,
            this.content,
            this.scenario
        );
        this.explorationRules = new ExplorationRules(
            this,
            this.feedback,
            this.content,
            this.inventoryRules,
            this.combatRules,
            this.shelterRules,
            this.random,
            this.scenario,
            collectSupplies
        );
        this.synthesis = new SynthesisRules(
            this,
            this.feedback,
            this.content,
            (kind) => this.inventoryRules.owned(kind, true)
        );
        this.reset();
    }
    exportState(): GameState {
        return JSON.parse(
            JSON.stringify({
                schemaVersion: this.schemaVersion,
                scenarioId: this.scenario.id,
                scenarioVersion: this.scenario.version,
                seed: this.seed,
                randomState: this.random.state,
                nextId: this.nextId,
                phase: this.phase,
                day: this.day,
                mapClears: this.mapClears,
                taskRewards: this.taskRewards,
                supplies: this.supplies,
                campSkills: this.campSkills,
                relicShopSales: this.relicShopSales,
                storedRelics: this.storedRelics,
                carriedRelic: this.carriedRelic,
                entryTier: this.entryTier,
                health: this.health,
                cards: this.cards,
                storedSupplies: this.storedSupplies,
                route: this.route,
                expeditionMap: this.expeditionMap,
                ...(this.extractionMap ? { extractionMap: this.extractionMap } : {}),
                fixedDone: this.fixedDone,
                pathIndex: this.pathIndex,
                visited: this.visited,
                discoveryPool: this.discoveryPool,
                fistUnlocks: this.fistUnlocks,
                synthesisRewardBoosts: this.synthesisRewardBoosts,
                synthesisBoostedRecipes: this.synthesisBoostedRecipes,
                synthesisMaterialBoostedRecipes: this.synthesisMaterialBoostedRecipes,
                battle: this.battle,
                rewards: this.rewards,
                settlement: this.settlement,
                failureReason: this.failureReason,
                revision: this.revision,
                run: this.run,
                returnElapsed: this.returnElapsed,
            })
        );
    }
    static fromState(raw: unknown, content: CardSet = createCardSet()): SurvivalGame {
        const state = validateGameState(raw, content.cards);
        const game = new SurvivalGame(
            state.seed,
            getScenario(state.scenarioId, state.scenarioVersion),
            content
        );
        const { scenarioId, scenarioVersion, seed, randomState, nextId, ...fields } = state;
        Object.assign(game, fields);
        game.nextId = nextId;
        game.random.state = randomState;
        return game;
    }
    reset(scenario?: GameScenario): void {
        if (scenario) {
            delete this.scenario.maxHealth;
            Object.assign(this.scenario, JSON.parse(JSON.stringify(scenario)));
        }
        this.phase = 'shelter';
        this.day = this.scenario.initialDay;
        this.mapClears = {};
        this.taskRewards = {};
        this.supplies = this.scenario.initialSupplies;
        this.campSkills = undefined;
        this.relicShopSales = undefined;
        this.storedRelics = undefined;
        this.carriedRelic = undefined;
        this.storedSupplies = undefined;
        this.entryTier = null;
        this.health = this.scenario.initialHealth;
        this.route = null;
        this.expeditionMap = null;
        this.extractionMap = null;
        this.fixedDone = false;
        this.pathIndex = 0;
        this.visited = [];
        this.discoveryPool = undefined;
        this.fistUnlocks = undefined;
        this.synthesisRewardBoosts = {};
        this.synthesisBoostedRecipes = [];
        this.synthesisMaterialBoostedRecipes = [];
        this.battle = null;
        this.combatRules.clearCombatEvents();
        this.rewards = null;
        this.settlement = null;
        this.failureReason = '';
        this.returnElapsed = 0;
        this.run++;
        this.synthesis.close();
        this.cards = [];
        this.revision++;
    }
    get baseWeight(): number {
        return this.inventoryRules.baseWeight;
    }
    get overflowWeight(): number {
        return this.inventoryRules.safeBoxWeight;
    }
    get usableCards(): OwnedCard[] {
        return this.inventoryRules.usableCards;
    }
    get carriedCards(): OwnedCard[] {
        return this.inventoryRules.carriedCards;
    }
    get currentNode(): NodeKind | 'choice' | 'return' {
        return this.explorationRules.currentNode;
    }
    get incomingDamage(): number {
        return this.combatRules.incomingDamage;
    }
    start(tier?: EntryTierId, relic?: CampRelicId): ActionResult {
        const completedRun = this.settlement !== null;
        const result = this.explorationRules.start(tier, relic);
        if (result.ok) {
            this.inventoryRules.restoreStarter();
            this.health = this.scenario.initialHealth;
            if (completedRun) this.run++;
            const paid = completeTask(this, ENTER_LABYRINTH);
            if (paid !== undefined)
                result.message = `已完成「${ENTER_LABYRINTH.title}」 · ${paid ? `获得 ${paid} 物资点` : '物资点已满'}`;
        }
        return result;
    }
    retry(): ActionResult {
        if (this.phase !== 'failure') return this.feedback.result(false, '当前没有失败的探索。');
        if (this.health === 0) this.health = this.scenario.initialHealth;
        this.phase = 'shelter';
        return this.feedback.result(true, '已恢复出发补给，可以再次出发。');
    }
    chooseRoute(route: Route): ActionResult {
        return this.explorationRules.chooseRoute(route);
    }
    get canChooseMapExit(): boolean {
        return this.explorationRules.canChooseMapExit;
    }
    get canDescendDeeper(): boolean {
        return this.explorationRules.canDescendDeeper;
    }
    get canChallengeBoss(): boolean {
        return this.explorationRules.canChallengeBoss;
    }
    challengeBoss(): ActionResult {
        return this.explorationRules.challengeBoss();
    }
    breachGate(edgeId: string): ActionResult {
        return this.explorationRules.breachGate(edgeId);
    }
    chooseMapExit(destination: 'continue' | 'camp'): ActionResult {
        return this.explorationRules.chooseMapExit(destination);
    }
    enterNode(target?: NodeKind): ActionResult {
        return this.explorationRules.enterNode(target);
    }
    cardBlocked(card: CombatCard): string {
        return this.combatRules.cardBlocked(card);
    }
    cardConditionState(card: CombatCard) {
        return this.combatRules.cardConditionState(card);
    }
    discover(kind: CardKind | null): ActionResult {
        return this.rewardRules.discover(kind);
    }
    switchRoomReward(): ActionResult {
        return this.rewardRules.switchRoomReward();
    }
    resolveCombatChoice(id: string | null): ActionResult {
        return this.combatRules.resolveChoice(id);
    }
    cardCost(kind: CardKind): number {
        return this.combatRules.cardCost(kind);
    }
    attackDamage(kind: CardKind): number {
        return this.combatRules.attackDamage(kind);
    }
    get strength(): number {
        return this.combatRules.strength;
    }
    get lastCombatEvents(): readonly CombatEvent[] {
        return this.combatRules.lastCombatEvents;
    }
    play(id: string, target?: number): ActionResult {
        return this.combatRules.play(id, target);
    }
    endTurn(slot?: number, turn?: number): ActionResult {
        return this.combatRules.endTurn(slot, turn);
    }
    rewardCardBlocked(kind: CardKind): string {
        return this.inventoryRules.rewardCardBlocked(kind);
    }
    rewardZone(kind: CardKind): OwnedCard['zone'] {
        return this.inventoryRules.rewardZone(kind);
    }
    finishRewards(): ActionResult {
        return this.rewardRules.finishRewards();
    }
    discardCard(id: string): ActionResult {
        return this.inventoryRules.discardCard(id);
    }
    supplyMoveBlocked(card: Readonly<OwnedCard>, to: OwnedCard['zone']): string {
        return this.inventoryRules.supplyMoveBlocked(card, to);
    }
    moveSupply(id: string, to: OwnedCard['zone']): ActionResult {
        return this.inventoryRules.moveSupply(id, to);
    }
    get supplySlots() { return this.inventoryRules.supplySlots; }
    supplyDropBlocked(id: string, to: OwnedCard['zone'], slot: number): string {
        return this.inventoryRules.supplyDropBlocked(id, to, slot);
    }
    placeSupply(id: string, to: OwnedCard['zone'], slot: number): ActionResult {
        return this.inventoryRules.placeSupply(id, to, slot);
    }
    sortSupplies(order: SupplySort): ActionResult {
        return this.inventoryRules.sortSupplies(order);
    }
    finishRest(): ActionResult {
        return this.explorationRules.finishRest();
    }
    rest(): ActionResult {
        return this.explorationRules.rest();
    }
    extractAtRest(): ActionResult {
        return this.shelterRules.extractAtRest();
    }
    advanceTime(seconds: number): void {
        return this.explorationRules.advanceTime(seconds);
    }
    learnCampSkill(id: string): ActionResult {
        if (!atGateCamp(this)) return this.feedback.result(false, '请在营地的技能树学习。');
        const skill = CAMP_SKILLS.find(candidate => candidate.id === id);
        if (!skill) return this.feedback.result(false, '没有这项技能。');
        const learned = this.campSkills ?? [];
        const blocked = trainingBlocked(skill, learned, this.supplies);
        if (blocked) return this.feedback.result(false, blocked);
        this.inventoryRules.spend(skill.cost);
        this.campSkills = [...learned, skill.id];
        return this.feedback.result(true, `已永久学会「${skill.name}」。`);
    }
    buyCampRelic(id: string): ActionResult {
        if (!atGateCamp(this)) return this.feedback.result(false, '请回营地找守门人兑换遗物。');
        const relic = campRelic(id);
        if (!relic) return this.feedback.result(false, '守门人没有这件遗物。');
        const remaining = relicShopRemaining(relic, this.relicShopSales);
        const blocked = relicPurchaseBlocked(relic, remaining, this.storedRelics, this.supplies);
        if (blocked) return this.feedback.result(false, blocked);
        this.inventoryRules.spend(relic.price);
        const sales = this.relicShopSales ?? (this.relicShopSales = {});
        sales[relic.id] = (sales[relic.id] ?? 0) + 1;
        const stock = this.storedRelics ?? (this.storedRelics = {});
        stock[relic.id] = (stock[relic.id] ?? 0) + 1;
        return this.feedback.result(true, `「${relic.name}」已入库，现有 ${stock[relic.id]} 件。`);
    }
    redeemAllSupplies(): ActionResult {
        return this.shelterRules.redeemSupplies();
    }
    redeemSupply(kind: CardKind): ActionResult {
        if (!kind) return this.feedback.result(false, '请选择要兑换的物资卡。');
        return this.shelterRules.redeemSupplies(kind);
    }
    private fail(reason: string): void {
        const defeated = this.health === 0;
        const secured = this.cards.filter(card =>
            card.zone === SAFE_BOX_ZONE && this.content.cards[card.kind].role === 'supply');
        this.shelterRules.storeSupplyCards(secured);
        this.shelterRules.consumeCarriedRelic();
        const day = this.day,
            mapClears = this.mapClears,
            taskRewards = this.taskRewards,
            storedSupplies = this.storedSupplies,
            campSkills = this.campSkills,
            relicShopSales = this.relicShopSales,
            storedRelics = this.storedRelics;
        this.reset();
        this.day = day + 1;
        this.mapClears = mapClears;
        this.taskRewards = taskRewards;
        this.storedSupplies = storedSupplies;
        this.campSkills = campSkills;
        this.relicShopSales = relicShopSales;
        this.storedRelics = storedRelics;
        this.phase = 'failure';
        if (defeated) this.health = 0;
        this.failureReason = secured.length
            ? reason + `\n安全箱带回 ${secured.length} 张物资卡，已入库。` : reason;
        this.cards = [];
    }
}
