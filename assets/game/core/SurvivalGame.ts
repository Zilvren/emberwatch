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
import { CardSet, createCardSet, scenarioCardSet } from './content/ContentRegistry';
import {
    GameScenario,
    ASHEN_LABYRINTH_SCENARIO,
    getScenario,
    playerMaxHealth,
} from './content/GameScenario';
import { GAME_STATE_VERSION, GameState, validateGameState } from './state/GameState';
import type { ExpeditionMap } from './content/ExpeditionMap';
import { ENTER_LABYRINTH, type TaskRewards } from './content/CampTasks';
import { EntryTierId } from './content/EntryTiers';
import { atGateCamp, campRelic, CAMP_SKILLS, relicPurchaseBlocked, relicShopRemaining, trainingBlocked, type CampRelicId, type CampRelicStock } from './content/GateCamp';
import { CombatRules } from './systems/CombatRules';
import { ExplorationRules } from './systems/ExplorationRules';
import { InventoryRules } from './systems/InventoryRules';
import type { SupplySort } from './systems/SupplySlots';
import { RewardRules } from './systems/RewardRules';
import { RuleFeedback } from './systems/RuleContext';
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
        this.content = scenarioCardSet(content, this.scenario);
        this.random = new Random(seed);
        this.feedback = new RuleFeedback(this);
        const newId = (prefix: string) => prefix + '-' + ++this.nextId,
            fail = (reason: string) => this.fail(reason);
        this.inventoryRules = new InventoryRules(
            this,
            this.feedback,
            this.content,
            newId,
            this.scenario
        );
        this.rewardRules = new RewardRules(
            this,
            this.feedback,
            this.content,
            this.inventoryRules,
            fail,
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
            (source, amount, count, unlocked) => this.rewardRules.collectBattleRewards(source, amount, count, unlocked)
        );
        this.shelterRules = new ShelterRules(
            this,
            this.feedback,
            this.content,
            this.scenario,
            () => this.inventoryRules.restoreStarter()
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
            fail,
            collectSupplies
        );
        this.synthesis = new SynthesisRules(
            this,
            this.feedback,
            this.content,
            this.scenario,
            (kind) => this.inventoryRules.owned(kind, !!this.scenario.fieldDeck)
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
        if (game.health === 0 && game.phase !== 'failure') {
            if (game.phase === 'shelter') {
                // A completed legacy return already advanced the day.
                game.health = 1;
                game.revision++;
            } else game.fail('血量耗尽，本次探索失败。');
        }
        return game;
    }
    reset(scenario?: GameScenario): void {
        if (scenario) {
            delete this.scenario.maxHealth;
            delete this.scenario.runDeck;
            delete this.scenario.fieldDeck;
            delete this.scenario.labyrinth;
            delete this.scenario.scavengeFees;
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
        this.fixedDone = false;
        this.pathIndex = 0;
        this.visited = [];
        this.discoveryPool = undefined;
        this.fistUnlocks = undefined;
        this.synthesisRewardBoosts = {};
        this.synthesisBoostedRecipes = [];
        this.synthesisMaterialBoostedRecipes = [];
        this.battle = null;
        this.rewards = null;
        this.settlement = null;
        this.failureReason = '';
        this.returnElapsed = 0;
        this.run++;
        this.synthesis.close();
        if (this.scenario.labyrinth) this.cards = [];
        else this.inventoryRules.restoreStarter();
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
        const prepareFreshRun = this.scenario.runDeck && this.phase === 'shelter' && this.cards.length === 0;
        const completedRun = this.settlement !== null;
        const result = this.explorationRules.start(tier, relic);
        if (result.ok) {
            if (this.scenario.labyrinth || prepareFreshRun) {
                // Honour the two one-trip cards already paid for in saves from before the relic shop.
                const provisions = this.scenario.labyrinth ? this.cards.filter(card =>
                    card.found && (card.kind === 'lab_damper' || card.kind === 'fist_left_hook')) : [];
                this.inventoryRules.restoreStarter();
                this.cards.push(...provisions);
                this.health = this.scenario.initialHealth;
                if (completedRun) this.run++;
            }
            if (this.scenario.labyrinth) {
                const paid = completeTask(this, ENTER_LABYRINTH);
                if (paid !== undefined)
                    result.message = `已完成「${ENTER_LABYRINTH.title}」 · ${paid ? `获得 ${paid} 物资点` : '物资点已满'}`;
            }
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
    chooseMapExit(destination: 'continue' | 'camp'): ActionResult {
        return this.explorationRules.chooseMapExit(destination);
    }
    enterNode(target?: NodeKind): ActionResult {
        return this.explorationRules.enterNode(target);
    }
    cardBlocked(card: CombatCard): string {
        return this.combatRules.cardBlocked(card);
    }
    discover(kind: CardKind | null): ActionResult {
        return this.rewards?.discovery ? this.rewardRules.discover(kind) : this.combatRules.discover(kind);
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
    play(id: string, target?: number): ActionResult {
        return this.combatRules.play(id, target);
    }
    endTurn(slot?: number, turn?: number): ActionResult {
        return this.combatRules.endTurn(slot, turn);
    }
    claimSupplies(): ActionResult {
        return this.rewardRules.claimSupplies();
    }
    rewardCardBlocked(kind: CardKind): string {
        return this.inventoryRules.rewardCardBlocked(kind);
    }
    rewardZone(kind: CardKind): OwnedCard['zone'] {
        return this.inventoryRules.rewardZone(kind);
    }
    claimCard(index: number): ActionResult {
        return this.rewardRules.claimCard(index);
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
    discardSupplies(amount: number): ActionResult {
        return this.inventoryRules.discardSupplies(amount);
    }
    toggleCard(id: string): ActionResult {
        return this.inventoryRules.toggleCard(id);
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
    healAtShelter(): ActionResult {
        return this.shelterRules.healAtShelter();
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
        const hasWarehouse = this.scenario.runDeck || this.scenario.labyrinth;
        if (hasWarehouse) this.shelterRules.storeSupplyCards(secured);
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
            ? reason + `\n安全箱带回 ${secured.length} 张物资卡${hasWarehouse ? '，已入库' : ''}。` : reason;
        if (hasWarehouse) this.cards = [];
        else this.cards.push(...secured);
    }
}
