import {
    campfireHealing,
    canChallengeBossAtCurrentNode,
    canExtractAtCurrentNode,
    fieldPayout,
    isNodeCleared,
    isSectorRevealed,
} from '../queries/ExplorationQueries';
import { CardSet } from '../content/ContentRegistry';
import { campfireActions } from '../queries/CampfireActions';
import rewardTable from '../../../config/gameplay/rewards.json';
import limits from '../../../config/gameplay/limits.json';
import { FOUR_SUIT_SCENARIO, currentNodeId, hasId, nodeDefinition, nodeTitle, playerMaxHealth } from '../content/GameScenario';
import { ASHEN_MAP_LAST_LAYER, expeditionRoomId, generateAshenLabyrinthMap, nextMapNodes } from '../content/ExpeditionMap';
import {
    adjacentEdges,
    extractionRoomId,
    extractionStageSeed,
    generateExtractionMap,
    otherEndpoint,
} from '../content/ExtractionMap';
import {
    breachGate as applyGateBreach,
    createExtractionProgress,
    moveToNode,
    resolveCurrentNode,
} from './ExtractionMapState';
import {
    isLabyrinthEnemy,
    labyrinthProgressEncounters,
    labyrinthRoomEncounters,
    pickEncounter,
    resolveEnemySpec,
    type PlayableEnemyId,
} from '../content/LabyrinthEnemies';
import { isSuitScenario } from '../content/SuitExpedition';
import { isSuitEnemy, selectEncounter, SUIT_ENEMIES, validEncounter } from '../content/SuitEnemies';
import { Random } from '../Random';
import { ActionResult, NodeKind, Route, type Rewards } from '../RulesTypes';
import { campRelic, type CampRelicId } from '../content/GateCamp';
import { offerRelics, relicInfo, isRelicId } from '../content/ExpeditionRelics';
import type { Feedback, ExplorationState } from './RuleContext';
import { EntryTierId, entryTier, affordableEntryTier } from '../content/EntryTiers';
import { phrases } from '../content/GameText';
const say = phrases('ExplorationRules');

export interface ExplorationPorts {
    fight(enemy: string, companions?: readonly string[]): void;
    clear(): void;
    extract(): ActionResult;
    hasDamageSource(): boolean;
    collect(source: string, amount: number, discoveries: number): void;
}

export class ExplorationRules {
    constructor(
        private readonly state: ExplorationState,
        private readonly feedback: Feedback,
        private readonly content: Pick<CardSet, 'cards' | 'catalog' | 'rewardPool'>,
        private readonly random: Random,
        private readonly ports: ExplorationPorts
    ) {}
    get currentNode(): NodeKind | 'choice' | 'return' {
        return currentNodeId(this.state, this.state.scenario);
    }
    get canChooseMapExit(): boolean {
        const extraction = this.state.extractionMap;
        if (extraction) {
            return (
                this.state.phase === 'map' &&
                extraction.activeNode === null &&
                canExtractAtCurrentNode(extraction)
            );
        }
        const map = this.state.expeditionMap;
        return this.state.phase === 'map' && map?.version === 2 && map.activeNode === null &&
            this.state.visited[this.state.visited.length - 1] === 'lampCourt';
    }
    get canDescendDeeper(): boolean {
        const extraction = this.state.extractionMap;
        if (extraction) {
            return (
                this.state.phase === 'map' &&
                extraction.activeNode === null &&
                extraction.bossDefeated &&
                extraction.currentNodeId === extraction.map.bossNodeId
            );
        }
        return this.canChooseMapExit;
    }
    get canChallengeBoss(): boolean {
        const extraction = this.state.extractionMap;
        return (
            this.state.phase === 'map' &&
            !!extraction &&
            extraction.activeNode === null &&
            canChallengeBossAtCurrentNode(extraction)
        );
    }
    challengeBoss(): ActionResult {
        const extraction = this.state.extractionMap;
        if (!extraction || !this.canChallengeBoss) {
            return this.feedback.result(false, say('bossPosition'));
        }
        const bossId = extraction.map.bossNodeId;
        extraction.activeNode = bossId;
        const roomId = extractionRoomId(extraction.map, bossId);
        this.beginEncounter(extraction, roomId, false, true);
        return this.feedback.result(true, say('challenge'));
    }
    private beginEncounter(
        map: NonNullable<ExplorationState['extractionMap']>,
        room: string, elite: boolean, boss: boolean
    ): void {
        const formation = isSuitScenario(this.state.scenario)
            ? selectEncounter(this.random, map.stage, map.battlesCompleted, elite, boss)
            : pickEncounter(labyrinthProgressEncounters(room, elite, map.battlesCompleted, boss), this.random);
        this.ports.fight(formation[0], formation.slice(1));
    }
    startPreviewEncounter(enemyId: PlayableEnemyId, partner?: string): ActionResult {
        if (this.state.phase !== 'map' || this.state.extractionMap?.relicOffer)
            return this.feedback.result(false, say('eventPending'));
        if (isSuitScenario(this.state.scenario) ? !isSuitEnemy(enemyId) : !isLabyrinthEnemy(enemyId))
            return this.feedback.result(false, say('missingNode'));
        if (partner && !validEncounter([enemyId,partner],false,false))
            return this.feedback.result(false, say('missingNode'));
        const extraction = this.state.extractionMap;
        if (extraction) {
            const tier = isSuitEnemy(enemyId) ? SUIT_ENEMIES[enemyId].tier : 'normal';
            const role = tier === 'normal' ? 'monster' : tier;
            const target =
                extraction.map.nodes.find(
                    (n) => n.sectorId === extraction.map.startSectorId && n.role === role
                ) ?? extraction.map.nodes.find((n) => n.role === role);
            if (!target) return this.feedback.result(false, say('missingNode'));
            extraction.currentNodeId = target.id;
            extraction.activeNode = target.id;
            if (extraction.exploredNodeIds.indexOf(target.id) < 0)
                extraction.exploredNodeIds.push(target.id);
            if (extraction.revealedSectors.indexOf(target.sectorId) < 0)
                extraction.revealedSectors.push(target.sectorId);
        }
        this.ports.fight(enemyId, partner ? [partner] : undefined);
        return this.feedback.result(
            true,
            say('enter', resolveEnemySpec(this.state.scenario.enemies, enemyId).title)
        );
    }
    breachGate(edgeId: string): ActionResult {
        if (this.state.phase !== 'map' || !this.state.extractionMap) {
            return this.feedback.result(false, say('gateUnavailable'));
        }
        const result = applyGateBreach(this.state.extractionMap, edgeId);
        return this.feedback.result(result.ok, result.message);
    }
    chooseMapExit(destination: 'continue' | 'camp'): ActionResult {
        const extraction = this.state.extractionMap;
        if (extraction) {
            if (!this.canChooseMapExit) {
                return this.feedback.result(false, say('noExit'));
            }
            if (destination === 'camp') {
                if (extraction.bossDefeated && extraction.currentNodeId === extraction.map.bossNodeId) {
                    this.ports.clear();
                    return { ok: true, message: say('home') };
                }
                return this.ports.extract();
            }
            if (destination !== 'continue') return this.feedback.result(false, say('unknownExit'));
            if (!this.canDescendDeeper) {
                return this.feedback.result(false, say('bossFirst'));
            }
            const nextStage = extraction.stage + 1;
            if (!Number.isSafeInteger(nextStage)) {
                return this.feedback.result(false, say('depthLimit'));
            }
            const nextMap = generateExtractionMap(
                extractionStageSeed(this.state.seed, this.state.day, nextStage)
            );
            this.state.extractionMap = createExtractionProgress(nextMap, nextStage, extraction.foundRelics);
            this.state.visited = [];
            this.state.fixedDone = false;
            this.state.returnElapsed = 0;
            return this.feedback.result(true, say('descend'));
        }
        const map = this.state.expeditionMap;
        if (!map || !this.canChooseMapExit) return this.feedback.result(false, say('finishMap'));
        if (destination === 'camp') {
            delete map.deferredRewards;
            this.ports.clear();
            return { ok: true, message: say('home') };
        }
        if (destination !== 'continue') return this.feedback.result(false, say('unknownExit'));
        const stage = (map.stage ?? 1) + 1;
        if (!Number.isSafeInteger(stage)) return this.feedback.result(false, say('depthLimit'));
        this.state.expeditionMap = generateAshenLabyrinthMap(this.state.seed, this.state.day, this.state.scenario.nodes, stage);
        this.state.visited = [];
        this.state.fixedDone = false;
        this.state.returnElapsed = 0;
        return this.feedback.result(true, say('descend'));
    }
    start(tierId?: EntryTierId, relicId?: CampRelicId): ActionResult {
        if (this.state.phase !== 'shelter')
            return this.feedback.result(false, say('unavailable'));
        const tier = entryTier(tierId ?? affordableEntryTier(this.state.supplies));
        if (!tier) return this.feedback.result(false, say('wrongTier'));
        if (this.state.supplies < tier.cost)
            return this.feedback.result(false, say('shortEntry'));
        if (relicId !== undefined) {
            const relic = campRelic(relicId);
            if (!relic || !(this.state.storedRelics?.[relic.id] ?? 0))
                return this.feedback.result(false, say('missingRelic'));
        }
        const extraction =
            this.state.scenario.id === FOUR_SUIT_SCENARIO.id
                ? createExtractionProgress(
                      generateExtractionMap(extractionStageSeed(this.state.seed, this.state.day, 1)),
                      1
                  )
                : null;
        this.state.supplies -= tier.cost;
        this.state.entryTier = tier.id;
        // Reserve the copy for this expedition; settlement consumes it once.
        this.state.carriedRelic = relicId;
        this.state.route = null;
        this.state.expeditionMap = null;
        this.state.extractionMap = extraction;
        this.state.fixedDone = false;
        this.state.pathIndex = 0;
        this.state.visited = [];
        this.state.battle = null;
        this.state.rewards = null;
        this.state.fistUnlocks = undefined;
        const pool = (this.content.catalog.labyrinth?.discoveryPool ?? this.content.rewardPool).slice();
        if (!pool.some((kind) => !this.content.cards[kind].fist)) pool.push(this.content.catalog.fixedReward);
        this.state.discoveryPool = pool;
        this.state.settlement = null;
        this.state.failureReason = '';
        this.state.returnElapsed = 0;
        this.state.phase = 'map';
        return this.feedback.result(
            true,
            say('start')
        );
    }
    chooseRoute(route: Route): ActionResult {
        if (this.state.expeditionMap)
            return this.feedback.result(false, say('adjacent'));
        if (this.state.phase !== 'map' || this.currentNode !== 'choice')
            return this.feedback.result(false, say('fixedFirst'));
        if (!hasId(this.state.scenario.routes, route)) return this.feedback.result(false, say('missingRoute'));
        this.state.route = route;
        return this.feedback.result(true, say('routeChosen', route));
    }
    enterNode(target?: NodeKind): ActionResult {
        if (this.state.phase !== 'map') return this.feedback.result(false, say('eventPending'));
        const extraction = this.state.extractionMap;
        if (extraction) return this.enterExtractionNode(extraction, target);
        const map = this.state.expeditionMap;
        const node = target ?? this.currentNode;
        const last = this.state.visited[this.state.visited.length - 1];
        if (map?.deferredRewards && node === last && node === map.deferredRewards.source) {
            this.state.rewards = map.deferredRewards;
            delete map.deferredRewards;
            this.state.visited.pop();
            this.state.fixedDone = this.state.visited.length > 0;
            this.state.phase = 'rewards';
            map.activeNode = node;
            return this.feedback.result(true, say('resume'));
        }
        if (node === 'choice') return this.feedback.result(false, say('chooseRoute'));
        if (node === 'return') {
            if (this.canChooseMapExit) return this.chooseMapExit('camp');
            if (map?.deferredRewards && this.currentNode === 'return') {
                delete map.deferredRewards;
                return this.feedback.result(true, say('returning'));
            }
            return this.feedback.result(false, say('returning'));
        }
        const reachable = map
            ? nextMapNodes(map, last)
            : [this.currentNode];
        if (reachable.indexOf(node) < 0) return this.feedback.result(false, say('unreachable'));
        const room = expeditionRoomId(map, node);
        if (!room || !hasId(this.state.scenario.nodes, room))
            return this.feedback.result(false, say('missingNode'));
        const definition = this.state.scenario.nodes[room];
        const fee = definition.type === 'scavenge' ? definition.cost : 0;
        if (this.state.supplies < fee)
            return this.feedback.result(
                false,
                say('fee', fee, this.state.supplies) +
                    (map ? '' : say('restart'))
            );
        if (map) {
            const entered = { ...map, activeNode: node };
            delete entered.deferredRewards;
            this.state.expeditionMap = entered;
        }
        if (definition.type === 'scavenge') {
            this.state.supplies -= fee;
            const rolled =
                definition.supplies[0] === definition.supplies[1]
                    ? definition.supplies[0]
                    : this.random.int(definition.supplies[0], definition.supplies[1]);
            const supplies = fieldPayout(this.state, rolled);
            this.ports.collect(node, supplies, definition.discover ? rewardTable.fieldChoices.discovery : 0);
            return this.feedback.result(true, say('found', definition.title, supplies));
        } else if (definition.type === 'rest') {
            this.state.phase = 'rest';
        } else if (map) {
            const pool = labyrinthRoomEncounters(room, definition.icon === 'elite', node === 'lampCourt');
            const [enemy, ...companions] = pickEncounter(pool, this.random);
            this.ports.fight(enemy, companions);
        } else this.ports.fight(definition.enemyId, definition.companions);
        return this.feedback.result(true, say('enter', nodeTitle(this.state.scenario, node, map)));
    }
    private enterExtractionNode(
        extraction: NonNullable<ExplorationState['extractionMap']>,
        target?: NodeKind
    ): ActionResult {
        if (target === extraction.currentNodeId && extraction.deferredRewards) {
            this.state.rewards = extraction.deferredRewards;
            delete extraction.deferredRewards;
            extraction.activeNode = target;
            this.state.phase = 'rewards';
            return this.feedback.result(true, '');
        }
        let nodeId = target;
        if (!nodeId) {
            const revealedNeighbors = adjacentEdges(extraction.map, extraction.currentNodeId)
                .map((edge) => otherEndpoint(edge, extraction.currentNodeId))
                .filter((id) => {
                    const node = extraction.map.nodes.find((item) => item.id === id);
                    return !!node && isSectorRevealed(extraction, node.sectorId);
                });
            nodeId =
                revealedNeighbors.find((id) => !isNodeCleared(extraction, id)) ??
                revealedNeighbors[0];
        }
        if (!nodeId) return this.feedback.result(false, say('noPath'));
        const result = moveToNode(extraction, nodeId);
        if (!result.ok) return this.feedback.result(false, result.message);

        if (
            result.outcome === 'backtrack-safe' ||
            result.outcome === 'boss-hub' ||
            result.outcome === 'extraction-available'
        ) {
            extraction.activeNode = null;
            if (this.state.visited[this.state.visited.length - 1] !== nodeId) {
                this.state.visited.push(nodeId);
            }
            this.state.fixedDone = true;
            return this.feedback.result(true, result.message);
        }

        if (result.role === 'relicChest') {
            extraction.relicOffer = offerRelics(
                extraction.map.seed,
                this.state.carriedRelic,
                extraction.foundRelics,
                extraction.map.version >= 4 ? nodeId : undefined
            );
            return this.feedback.result(true, '');
        }
        extraction.activeNode = nodeId;
        const roomId = extractionRoomId(extraction.map, nodeId);
        if (result.combatRequired) {
            this.beginEncounter(extraction, roomId, result.role === 'elite', false);
            return this.feedback.result(true, result.message);
        }

        if (result.role === 'campfire') {
            this.state.phase = 'rest';
            return this.feedback.result(true, say('rest'));
        }

        const role = result.role === 'chest' ? 'chest' : 'unknown';
        const [low, high] = rewardTable.fieldSupplies[role];
        const rolled = this.random.int(low, high);
        const supplies = fieldPayout(this.state, rolled);
        this.ports.collect(nodeId, supplies, this.salvageBattleChoices(role));
        const label = role === 'chest' ? say('chest') : say('unknown');
        return this.feedback.result(true, say('found', label, supplies));
    }
    private salvageBattleChoices(role: 'chest' | 'unknown'): number {
        const count = rewardTable.fieldChoices[role];
        const chance = rewardTable.fieldBattlePercent;
        // Skip the roll for fixed outcomes so configuring 0 or 100 never advances the run's RNG.
        if (!count || !chance) return 0;
        return chance === 100 || this.random.int(1, 100) <= chance ? count : 0;
    }
    chooseRelic(id: string): ActionResult {
        const ext = this.state.extractionMap;
        const node = ext?.map.nodes.find(n=>n.id === ext.currentNodeId);
        if (this.state.phase !== 'map' || !ext?.relicOffer || !isRelicId(id) ||
            ext.relicOffer.indexOf(id) < 0 || node?.role !== 'relicChest' || isNodeCleared(ext,node.id))
            return this.feedback.result(false,say('badRelic'));
        const stock = ext.foundRelics ?? (ext.foundRelics = {});
        stock[id] = (stock[id] ?? 0) + 1;
        delete ext.relicOffer;
        this.finishNode(node.id);
        return this.feedback.result(true,say('pickedRelic',relicInfo(id).name));
    }
    rest(): ActionResult {
        const room = nodeDefinition(this.state.scenario, this.currentNode, this.state.expeditionMap, this.state.extractionMap);
        if (this.state.phase !== 'rest' || room?.type !== 'rest')
            return this.feedback.result(false, say('restOnly'));
        const stop = this.state.extractionMap;
        if (stop?.restAction) return this.feedback.result(false, say('fireSpent'));
        const limit = playerMaxHealth(this.state.scenario);
        const restored = campfireHealing(this.state, room.restoreHealth, limit);
        if (stop && isSuitScenario(this.state.scenario)) {
            if (!restored && !campfireActions(this.state.cards, restored).restOnly)
                return this.feedback.result(false, say('upgradeInstead'));
            stop.restAction = 'heal';
            if (!restored) return this.feedback.result(true, say('rested'));
        } else if (this.state.health === limit) return { ok: true, message: say('full') };
        this.state.health += restored;
        return this.feedback.result(true, say('healed', restored));
    }
    finishRest(): ActionResult {
        if (this.state.phase !== 'rest') return this.feedback.result(false, say('campOnly'));
        if (isSuitScenario(this.state.scenario) && !this.state.extractionMap?.restAction)
            return this.feedback.result(false, say('useFireFirst'));
        if (!this.ports.hasDamageSource())
            return this.feedback.result(false, say('requireAttack'));
        this.finishNode(this.currentNode);
        return this.feedback.result(true, say('rested'));
    }
    /** Only exploration knows how each map version tracks progress and previously deferred rewards. */
    rewardDepth(source: string): number {
        const node = this.state.extractionMap?.map.nodes.find(point => point.id === source);
        if (node) return rewardTable.depth[node.danger];
        const point = this.state.expeditionMap?.points.find(candidate => candidate.id === source);
        return Math.min(1, (point?.layer ?? this.state.pathIndex) / ASHEN_MAP_LAST_LAYER);
    }
    parkRewards(rewards: Rewards): boolean {
        const extraction = this.state.extractionMap;
        if (extraction) {
            if (!isSuitScenario(this.state.scenario) || extraction.currentNodeId !== rewards.source ||
                extraction.activeNode !== rewards.source)
                return false;
            const role = extraction.map.nodes.find((node) => node.id === rewards.source)?.role;
            if (role !== 'monster' && role !== 'elite' && role !== 'boss') return false;
            extraction.deferredRewards = rewards;
            return true;
        }
        const map = this.state.expeditionMap;
        if (!map) return false;
        // On older linear routes, skipping the battle offer still advances to supplies.
        if (rewards.nextCards?.length && this.content.cards[rewards.cards[0]].role !== 'supply')
            return false;
        map.deferredRewards = rewards;
        return true;
    }
    finishNode(id: NodeKind): void {
        const state = this.state;
        if (state.extractionMap) {
            delete state.extractionMap.restAction;
            resolveCurrentNode(state.extractionMap, id);
            state.extractionMap.activeNode = null;
            if (state.visited[state.visited.length - 1] !== id) state.visited.push(id);
            state.fixedDone = true;
        } else {
            state.visited.push(id);
            if (state.expeditionMap) state.expeditionMap.activeNode = null;
            else if (id !== this.state.scenario.fixedNodeId) state.pathIndex++;
            if (id === this.state.scenario.fixedNodeId) state.fixedDone = true;
        }
        state.phase = 'map';
    }
    advanceTime(seconds: number): void {
        // The current map only leaves through an explicit choice. The timer belongs to older routes.
        if (this.state.extractionMap || this.state.phase !== 'map' || this.canChooseMapExit || this.currentNode !== 'return' ||
            this.state.expeditionMap?.deferredRewards) return;
        this.state.returnElapsed += seconds;
        if (this.state.returnElapsed >= limits.returnSeconds) this.ports.clear();
    }
}
