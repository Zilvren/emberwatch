import limits from '../../config/gameplay/limits.json';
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
import { upgradedKind } from './content/SuitCards';
import { isSuitScenario } from './content/SuitExpedition';
import { GameContent, createGameContent, professionContent, savedRunContent } from './content/ContentRegistry';
import { DEFAULT_PROFESSION, isProfession, type Profession } from './content/Professions';
import {
    GameScenario,
    nodeDefinition,
    FOUR_SUIT_SCENARIO,
    getScenario,
    scenarioSnapshot,
    playerMaxHealth,
} from './content/GameScenario';
import { GAME_STATE_VERSION, type DefeatLoot, type GameState, type PendingSuitPlay } from './state/GameState';
import { pendingSuitDecision } from './state/SuitPlayCheckpoint';
import { validateGameState } from './state/SaveValidation';
import type { ExpeditionMap } from './content/ExpeditionMap';
import type { ExtractionMapProgress } from './state/GameState';
import { ENTER_LABYRINTH, type TaskRewards } from './content/CampTasks';
import { entryTier, type EntryTierId } from './content/EntryTiers';
import type { PlayableEnemyId } from './content/LabyrinthEnemies';
import { rollShop, type RelicShop, type CampRelicId, type CampRelicStock } from './content/GateCamp';
import { startingRelicsForScenario, type StartingRelic } from './content/StartingRelics';
import { CombatRules } from './systems/CombatRules';
import type { CombatEvent } from './state/CombatEvents';
import { ExplorationRules } from './systems/ExplorationRules';
import { InventoryRules } from './systems/InventoryRules';
import type { SupplySort } from './queries/SupplySlots';
import { RewardRules } from './systems/RewardRules';
import { RuleFeedback } from './systems/RuleContext';
import { ShelterRules } from './systems/ShelterRules';
import { completeTask } from './systems/TaskRules';
import { SynthesisRules } from './systems/SynthesisRules';
import { phrases } from './content/GameText';
const say = phrases('SurvivalGame');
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
    day!: number;
    mapClears: Record<string, number> = {};
    taskRewards: TaskRewards = {};
    supplies!: number;
    campSkills?: string[];
    relicShop!: RelicShop;
    relicSlots = 1;
    storedRelics?: CampRelicStock;
    carriedRelics: CampRelicId[] = [];
    weaponHealth = 0;
    entryTier: EntryTierId | null = null;
    health!: number; // Initialized by reset() when selecting the chapter.
    get maxHealth(): number { return playerMaxHealth(this.scenario) + this.weaponHealth; }
    get lowHealth(): boolean { return this.health <= limits.warnings.health; }
    cards: OwnedCard[] = [];
    edgeBonus?: number;
    storedSupplies?: Record<CardKind, number>;
    storedFoils?: Record<CardKind, number>;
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
    defeatLoot?: DefeatLoot;
    revision = 0;
    run = 0;
    returnElapsed = 0;
    private nextId = 0;
    private pendingSuitPlay?: PendingSuitPlay;
    readonly random: Random;
    readonly content: GameContent;
    private chapter: GameScenario;
    get scenario(): GameScenario { return this.chapter; }
    profession: Profession = DEFAULT_PROFESSION;
    get startingRelics(): readonly StartingRelic[] { return startingRelicsForScenario(this.scenario, this.profession); }
    constructor(
        public readonly seed: number,
        scenario: GameScenario = FOUR_SUIT_SCENARIO,
        content: GameContent = createGameContent()
    ) {
        this.chapter = scenarioSnapshot(scenario);
        if (isSuitScenario(scenario)) content = professionContent(content, () => this.profession);
        this.content = content;
        this.random = new Random(seed);
        this.feedback = new RuleFeedback(this);
        const newId = (prefix: string) => prefix + '-' + ++this.nextId;
        this.inventoryRules = new InventoryRules(this, this.feedback, content, newId);
        this.shelterRules = new ShelterRules(this, this.feedback, content);
        this.rewardRules = new RewardRules(this, this.feedback, content, this.random, {
            listType: source => {
                const map = this.extractionMap;
                if (!map || map.activeNode !== source || !isSuitScenario(this.scenario)) return;
                const type = nodeDefinition(this.scenario, source, null, map)?.type;
                return type === 'battle' || type === 'scavenge' ? type : undefined;
            },
            usesSuits: () => this.startingRelics.some(relic => relic.id === 'four_suit_die'),
            depth: source => this.explorationRules.rewardDepth(source),
            supplyRegion: source => this.extractionMap?.map.nodes.find(node => node.id === source)?.danger ?? 'low',
            bossRoom: source => source === this.extractionMap?.map.bossNodeId,
            take: (kind, foil) => this.inventoryRules.acceptReward(kind, foil),
            park: rewards => this.explorationRules.parkRewards(rewards),
            finish: source => this.explorationRules.finishNode(source),
        });
        this.combatRules = new CombatRules(this, this.feedback, content, this.random, {
            deck: () => this.inventoryRules.usableCards,
            usesSuits: () => this.startingRelics.some(relic => relic.id === 'four_suit_die'),
            nextId: newId,
            lose: reason => this.fail(reason),
            win: (supplies, choices, unlocks) =>
                this.rewardRules.collectBattleRewards(this.currentNode, supplies, choices, unlocks),
        });
        this.explorationRules = new ExplorationRules(this, this.feedback, content, this.random, {
            fight: (enemy, companions) => this.combatRules.startBattle(enemy, companions),
            clear: () => this.shelterRules.returnToShelter(),
            extract: () => this.shelterRules.extractAtRift(),
            hasDamageSource: () => this.inventoryRules.hasDamageSource(),
            collect: (source) => this.rewardRules.collectFieldSupplies(source),
        });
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
                ...(isSuitScenario(this.scenario) ? { profession: this.profession } : {}),
                seed: this.seed,
                randomState: this.random.state,
                nextId: this.nextId,
                phase: this.phase,
                day: this.day,
                mapClears: this.mapClears,
                taskRewards: this.taskRewards,
                supplies: this.supplies,
                campSkills: this.campSkills,
                relicShop: this.relicShop,
                relicSlots: this.relicSlots,
                storedRelics: this.storedRelics,
                carriedRelics: this.carriedRelics,
                weaponHealth: this.weaponHealth,
                entryTier: this.entryTier,
                health: this.health,
                cards: this.cards,
                ...(this.edgeBonus ? { edgeBonus: this.edgeBonus } : {}),
                storedSupplies: this.storedSupplies,
                storedFoils: this.storedFoils,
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
                ...(this.canCancelSuitPlay ? { pendingSuitPlay: this.pendingSuitPlay } : {}),
                rewards: this.rewards,
                settlement: this.settlement,
                failureReason: this.failureReason,
                ...(this.defeatLoot ? { defeatLoot: this.defeatLoot } : {}),
                revision: this.revision,
                run: this.run,
                returnElapsed: this.returnElapsed,
            })
        );
    }
    static fromState(raw: unknown, content: GameContent = createGameContent()): SurvivalGame {
        content = savedRunContent(content, raw);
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
        if (scenario) this.chapter = scenarioSnapshot(scenario);
        this.profession = DEFAULT_PROFESSION;
        this.phase = 'shelter';
        this.day = this.scenario.initialDay;
        this.mapClears = {};
        this.taskRewards = {};
        this.supplies = this.scenario.initialSupplies;
        this.campSkills = undefined;
        this.relicShop = rollShop(this.seed, this.day);
        this.relicSlots = 1;
        this.storedRelics = undefined;
        this.carriedRelics = [];
        this.weaponHealth = 0;
        this.storedSupplies = undefined;
        this.storedFoils = undefined;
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
        this.edgeBonus = undefined;
        this.synthesisRewardBoosts = {};
        this.synthesisBoostedRecipes = [];
        this.synthesisMaterialBoostedRecipes = [];
        this.battle = null;
        this.pendingSuitPlay = undefined;
        this.combatRules.clearCombatEvents();
        this.rewards = null;
        this.settlement = null;
        this.failureReason = '';
        this.defeatLoot = undefined;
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
    start(tier?: EntryTierId, relic?: CampRelicId | readonly CampRelicId[], profession: Profession = this.profession): ActionResult {
        // Legacy callers may still send a tier; it cannot affect cost or stamina.
        if (tier !== undefined && !entryTier(tier)) return this.feedback.result(false, '无效的出发参数。');
        const relics = relic === undefined ? [] : typeof relic === 'string' ? [relic] : relic;
        if (!isProfession(profession) || (profession !== DEFAULT_PROFESSION && !isSuitScenario(this.scenario)))
            return this.feedback.result(false, '请选择有效的职业。');
        if (this.phase !== 'shelter') return this.explorationRules.start(relics);
        const previous = this.profession;
        this.profession = profession;
        const completedRun = this.settlement !== null;
        const result = this.explorationRules.start(relics);
        if (!result.ok) this.profession = previous;
        if (result.ok) {
            this.inventoryRules.restoreStarter();
            this.health = this.scenario.initialHealth;
            if (completedRun) this.run++;
            const paid = completeTask(this, ENTER_LABYRINTH);
            if (paid !== undefined)
                result.message = say('taskDone', ENTER_LABYRINTH.title, paid ? say('earn', paid) : say('walletFull'));
        }
        return result;
    }
    retry(): ActionResult {
        if (this.phase !== 'failure') return this.feedback.result(false, say('missingFailure'));
        if (this.health === 0) this.health = this.scenario.initialHealth;
        this.defeatLoot = undefined;
        this.phase = 'shelter';
        return this.feedback.result(true, say('returned'));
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
    startPreviewEncounter(enemy: PlayableEnemyId, partner?: string): ActionResult {
        return this.explorationRules.startPreviewEncounter(enemy, partner);
    }
    breachGate(edgeId: string): ActionResult {
        return this.explorationRules.breachGate(edgeId);
    }
    chooseRelic(id: string): ActionResult {
        return this.explorationRules.chooseRelic(id);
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
    openScavengePack(): ActionResult {
        return this.rewardRules.openPack();
    }
    discover(kind: CardKind | null, position?: number): ActionResult {
        return this.rewardRules.discover(kind, position);
    }
    switchRoomReward(): ActionResult {
        return this.rewardRules.switchRoomReward();
    }
    wager(): ActionResult {
        return this.combatRules.wager();
    }
    resolveCombatChoice(id: string | null): ActionResult {
        const result = this.combatRules.resolveChoice(id);
        if (result.ok && !this.canCancelSuitPlay) this.pendingSuitPlay = undefined;
        return result;
    }
    get canCancelSuitPlay(): boolean {
        return this.phase === 'battle' && !!this.pendingSuitPlay &&
            pendingSuitDecision(this.battle, this.pendingSuitPlay.cardId);
    }
    cancelSuitPlay(): ActionResult {
        const before = this.pendingSuitPlay;
        if (!before || !this.canCancelSuitPlay) return this.feedback.result(false, '');
        this.pendingSuitPlay = undefined;
        this.battle = before.battle;
        this.health = before.health;
        this.random.state = before.randomState;
        this.nextId = before.nextId;
        this.combatRules.clearCombatEvents();
        // Publish the restored state as a new revision so rendering and autosave both observe it.
        return this.feedback.result(true, '');
    }
    suitPreview(card: Readonly<CombatCard>, target?: number | null) {
        return this.combatRules.suitPreview(card, target);
    }
    warriorPreview(card: Readonly<CombatCard>, slot?: number) {
        return this.combatRules.warriorPreview(card, slot);
    }
    cardCost(kind: CardKind, id?: string): number {
        return this.combatRules.cardCost(kind, id);
    }
    attackDamage(kind: CardKind, target?: number | null, id?: string): number {
        if (target === undefined) return this.combatRules.attackDamage(kind,true,undefined,id);
        const member = target === null ? undefined : target === 0 ? this.battle : this.battle?.companions?.[target - 1];
        return this.combatRules.attackDamage(kind, true, member?.hp ? member : null,id);
    }
    get strength(): number {
        return this.combatRules.strength;
    }
    get lastCombatEvents(): readonly CombatEvent[] {
        return this.combatRules.lastCombatEvents;
    }
    play(id: string, target?: number): ActionResult {
        const battle = this.battle;
        // A choice can follow payment, a hit, a reshuffle or a copied effect. Keep the original
        // combat state until the last answer; never reconstruct it by reversing individual effects.
        const before = this.phase === 'battle' && battle?.suit && !battle.suit.choice &&
            !battle.cardChoice && battle.pendingEnemy === undefined
            ? { cardId: id, battle: JSON.parse(JSON.stringify(battle)) as Battle,
                health: this.health, randomState: this.random.state, nextId: this.nextId }
            : undefined;
        const result = this.combatRules.play(id, target);
        if (result.ok) this.pendingSuitPlay = before && pendingSuitDecision(this.battle, id) ? before : undefined;
        return result;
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
    useCampfire(action: 'upgrade', id: string): ActionResult {
        const map = this.extractionMap;
        if (!isSuitScenario(this.scenario) || this.phase !== 'rest' || !map?.activeNode)
            return this.feedback.result(false, say('fireOnly'));
        if (map.restAction) return this.feedback.result(false, say('fireSpent'));
        const card = this.cards.find(item => item.id === id);
        const next = card && upgradedKind(card.kind);
        if (action !== 'upgrade' || !card || !next)
            return this.feedback.result(false, say('invalidUpgrade'));
        const name = this.content.cards[card.kind].name;
        card.kind = next;
        map.restAction = 'upgrade';
        return this.feedback.result(true, say('upgraded', name));
    }
    finishRest(): ActionResult {
        return this.explorationRules.finishRest();
    }
    rest(): ActionResult {
        return this.explorationRules.rest();
    }
    advanceTime(seconds: number): void {
        return this.explorationRules.advanceTime(seconds);
    }
    learnCampSkill(id: string): ActionResult {
        return this.shelterRules.learnCampSkill(id);
    }
    buyCampRelic(id: string): ActionResult {
        return this.shelterRules.buyCampRelic(id);
    }
    setShopLock(locked: boolean): ActionResult {
        return this.shelterRules.setShopLock(locked);
    }
    unlockRelicSlot(slot: number): ActionResult {
        return this.shelterRules.unlockRelicSlot(slot);
    }
    redeemAllSupplies(): ActionResult {
        return this.shelterRules.redeemSupplies();
    }
    redeemSupply(kind: CardKind, foil = false): ActionResult {
        if (!kind) return this.feedback.result(false, say('chooseSale'));
        return this.shelterRules.redeemSupplies(kind, foil);
    }
    private defeatReceipt(): DefeatLoot {
        const slots = this.supplySlots;
        const entries = (zone: OwnedCard['zone']) => slots[zone]
            .filter((c): c is OwnedCard => !!c)
            .map(({ kind, packedWeight, foil }) => ({ kind, packedWeight, ...(foil ? { foil } : {}) }));
        const map = this.extractionMap;
        const at = map?.map.nodes.find((n) => n.id === map.currentNodeId);
        return {
            kept: entries(SAFE_BOX_ZONE),
            lost: entries('base'),
            ...(map && at ? { location: { stage: map.stage, x: at.x, y: at.y } } : {}),
        };
    }
    private fail(reason: string): void {
        const defeated = this.health === 0;
        const receipt = defeated && isSuitScenario(this.scenario) ? this.defeatReceipt() : undefined;
        const secured = this.cards.filter(card =>
            card.zone === SAFE_BOX_ZONE && this.content.cards[card.kind].role === 'supply');
        this.shelterRules.storeSupplyCards(secured);
        this.shelterRules.settleRelics();
        const day = this.day,
            profession = this.profession,
            mapClears = this.mapClears,
            taskRewards = this.taskRewards,
            storedSupplies = this.storedSupplies,
            storedFoils = this.storedFoils,
            campSkills = this.campSkills,
            relicShop = this.relicShop,
            relicSlots = this.relicSlots,
            storedRelics = this.storedRelics;
        this.reset();
        this.profession = profession;
        this.day = day + 1;
        this.mapClears = mapClears;
        this.taskRewards = taskRewards;
        this.storedSupplies = storedSupplies;
        this.storedFoils = storedFoils;
        this.campSkills = campSkills;
        this.relicShop = relicShop;
        this.relicSlots = relicSlots;
        this.storedRelics = storedRelics;
        this.phase = 'failure';
        this.defeatLoot = receipt;
        if (defeated) this.health = 0;
        this.failureReason = secured.length
            ? reason + say('protected', secured.length) : reason;
        this.cards = [];
    }
}
