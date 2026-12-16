import { CardSet } from '../content/ContentRegistry';
import { generatedCards } from '../content/CardCatalog';
import { ASHEN_LABYRINTH_SCENARIO, GameScenario, currentNodeId, hasId, nodeDefinition, nodeTitle, playerMaxHealth } from '../content/GameScenario';
import { expeditionRoomId, generateAshenLabyrinthMap, nextMapNodes } from '../content/ExpeditionMap';
import {
    adjacentEdges,
    extractionRoomId,
    extractionStageSeed,
    generateExtractionMap,
    otherEndpoint,
} from '../content/ExtractionMap';
import {
    breachGate as applyGateBreach,
    canChallengeBossAtCurrentNode,
    canExtractAtCurrentNode,
    createExtractionProgress,
    isNodeCleared,
    isSectorRevealed,
    moveToNode,
} from './ExtractionMapState';
import { labyrinthProgressEncounters, labyrinthRoomEncounters } from '../content/LabyrinthEnemies';
import { Random } from '../Random';
import { ActionResult, MAX_SUPPLY_POINTS, NodeKind, Route } from '../RulesTypes';
import { campRelic, type CampRelicId } from '../content/GateCamp';
import { CombatRules } from './CombatRules';
import { InventoryRules } from './InventoryRules';
import { RuleFeedback, ExplorationState, completeExplorationNode } from './RuleContext';
import { ShelterRules } from './ShelterRules';
import { EntryTierId, entryTier, affordableEntryTier } from '../content/EntryTiers';
export class ExplorationRules {
    constructor(
        private readonly state: ExplorationState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly inventory: InventoryRules,
        private readonly combat: CombatRules,
        private readonly shelter: ShelterRules,
        private readonly random: Random,
        private readonly scenario: GameScenario,
        private readonly collectSupplies: (source: string, amount: number, discoveries?: number) => void
    ) {}
    get currentNode(): NodeKind | 'choice' | 'return' {
        return currentNodeId(this.state, this.scenario);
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
            return this.feedback.result(false, '请先抵达中心首领节点再发起挑战。');
        }
        const bossId = extraction.map.bossNodeId;
        extraction.activeNode = bossId;
        extraction.pendingErodedBattle = false;
        const roomId = extractionRoomId(extraction.map, bossId);
        const pool = labyrinthProgressEncounters(roomId, false, extraction.battlesCompleted);
        const [enemy, ...companions] = pool[this.random.int(0, pool.length - 1)];
        this.combat.startBattle(enemy, companions);
        return this.feedback.result(true, '向中心首领发起挑战！');
    }
    breachGate(edgeId: string): ActionResult {
        if (this.state.phase !== 'map' || !this.state.extractionMap) {
            return this.feedback.result(false, '当前无法开启关口。');
        }
        const result = applyGateBreach(this.state.extractionMap, edgeId);
        return this.feedback.result(result.ok, result.message);
    }
    chooseMapExit(destination: 'continue' | 'camp'): ActionResult {
        const extraction = this.state.extractionMap;
        if (extraction) {
            if (!this.canChooseMapExit) {
                return this.feedback.result(false, '请先抵达折光裂隙或击败中心首领。');
            }
            if (destination === 'camp') {
                if (extraction.bossDefeated && extraction.currentNodeId === extraction.map.bossNodeId) {
                    this.shelter.returnToShelter();
                    return { ok: true, message: '已返回营地。' };
                }
                return this.shelter.extractAtRift();
            }
            if (destination !== 'continue') return this.feedback.result(false, '未知的探索去向。');
            if (!this.canDescendDeeper) {
                return this.feedback.result(false, '需击败中心首领后方可深入下层迷宫。');
            }
            const nextStage = extraction.stage + 1;
            if (!Number.isSafeInteger(nextStage)) {
                return this.feedback.result(false, '已到达可保存的最大探索深度。');
            }
            const nextMap = generateExtractionMap(
                extractionStageSeed(this.state.seed, this.state.day, nextStage)
            );
            this.state.extractionMap = createExtractionProgress(nextMap, nextStage);
            this.state.visited = [];
            this.state.fixedDone = false;
            this.state.returnElapsed = 0;
            return this.feedback.result(true, '进入地下迷宫，继续本次探索。');
        }
        const map = this.state.expeditionMap;
        if (!map || !this.canChooseMapExit) return this.feedback.result(false, '先完成当前地图的终点战斗。');
        if (destination === 'camp') {
            delete map.deferredRewards;
            this.shelter.returnToShelter();
            return { ok: true, message: '已返回营地。' };
        }
        if (destination !== 'continue') return this.feedback.result(false, '未知的探索去向。');
        const stage = (map.stage ?? 1) + 1;
        if (!Number.isSafeInteger(stage)) return this.feedback.result(false, '已到达可保存的最大探索深度。');
        this.state.expeditionMap = generateAshenLabyrinthMap(this.state.seed, this.state.day, this.scenario.nodes, stage);
        this.state.visited = [];
        this.state.fixedDone = false;
        this.state.returnElapsed = 0;
        return this.feedback.result(true, '进入地下迷宫，继续本次探索。');
    }
    start(tierId?: EntryTierId, relicId?: CampRelicId): ActionResult {
        if (this.state.phase !== 'shelter')
            return this.feedback.result(false, '当前不能出发。');
        const tier = entryTier(tierId ?? affordableEntryTier(this.state.supplies));
        if (!tier) return this.feedback.result(false, '进入档位不存在。');
        if (this.state.supplies < tier.cost)
            return this.feedback.result(false, '物资不足以支付该档位入场费。');
        if (relicId !== undefined) {
            const relic = campRelic(relicId);
            if (!relic || !(this.state.storedRelics?.[relic.id] ?? 0))
                return this.feedback.result(false, '仓库里没有可带出的这件遗物。');
        }
        const extraction =
            this.scenario.id === ASHEN_LABYRINTH_SCENARIO.id
                ? createExtractionProgress(
                      generateExtractionMap(extractionStageSeed(this.state.seed, this.state.day, 1)),
                      1
                  )
                : null;
        this.inventory.spend(tier.cost);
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
            '探索开始。战斗费用消耗体力，物资留作营地储备。'
        );
    }
    chooseRoute(route: Route): ActionResult {
        if (this.state.expeditionMap)
            return this.feedback.result(false, '请选择地图上相连的下一个地点。');
        if (this.state.phase !== 'map' || this.currentNode !== 'choice')
            return this.feedback.result(false, '请先完成固定搜刮。');
        if (!hasId(this.scenario.routes, route)) return this.feedback.result(false, '路线不存在。');
        this.state.route = route;
        return this.feedback.result(true, `已选择路线 ${route}。`);
    }
    enterNode(target?: NodeKind): ActionResult {
        if (this.state.phase !== 'map') return this.feedback.result(false, '请先完成当前事件。');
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
            return this.feedback.result(true, '继续选择这间房的奖励。');
        }
        if (node === 'choice') return this.feedback.result(false, '选择一条路线。');
        if (node === 'return') {
            if (this.canChooseMapExit) return this.chooseMapExit('camp');
            if (map?.deferredRewards && this.currentNode === 'return') {
                delete map.deferredRewards;
                return this.feedback.result(true, '正在返回营地。');
            }
            return this.feedback.result(false, '正在返回营地。');
        }
        const reachable = map
            ? nextMapNodes(map, last)
            : [this.currentNode];
        if (reachable.indexOf(node) < 0) return this.feedback.result(false, '当前位置无法前往该地点。');
        const room = expeditionRoomId(map, node);
        if (!room || !hasId(this.scenario.nodes, room))
            return this.feedback.result(false, '地点配置不存在。');
        const definition = this.scenario.nodes[room];
        const fee = definition.type === 'scavenge' ? definition.cost : 0;
        if (this.state.supplies < fee)
            return this.feedback.result(
                false,
                `进入需要 ${fee} 点物资，目前只有 ${this.state.supplies} 点。` +
                    (map ? '' : '可以重新开始探索。')
            );
        if (map) {
            const entered = { ...map, activeNode: node };
            delete entered.deferredRewards;
            this.state.expeditionMap = entered;
        }
        if (definition.type === 'scavenge') {
            this.inventory.spend(fee);
            const rolled =
                definition.supplies[0] === definition.supplies[1]
                    ? definition.supplies[0]
                    : this.random.int(definition.supplies[0], definition.supplies[1]);
            const supplies = Math.min(rolled + Number(this.state.carriedRelic === 'salvage_magnet'),
                MAX_SUPPLY_POINTS - this.state.supplies);
            this.collectSupplies(node, supplies, definition.discover ? 3 : 0);
            return this.feedback.result(true, `${definition.title} · 找到 ${supplies} 物资`);
        } else if (definition.type === 'rest') {
            this.state.phase = 'rest';
        } else if (map) {
            const pool = labyrinthRoomEncounters(room, definition.icon === 'elite');
            const [enemy, ...companions] = pool[this.random.int(0, pool.length - 1)];
            this.combat.startBattle(enemy, companions);
        } else this.combat.startBattle(definition.enemyId, definition.companions);
        return this.feedback.result(true, `进入${nodeTitle(this.scenario, node, map)}。`);
    }
    private enterExtractionNode(
        extraction: NonNullable<ExplorationState['extractionMap']>,
        target?: NodeKind
    ): ActionResult {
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
        if (!nodeId) return this.feedback.result(false, '当前没有可直接前往的已开雾节点，请先开启关口。');
        const result = moveToNode(extraction, nodeId);
        if (!result.ok) return this.feedback.result(false, result.message);

        if (
            result.outcome === 'backtrack-safe' ||
            result.outcome === 'boss-hub' ||
            result.outcome === 'eroded-barren' ||
            result.outcome === 'extraction-available'
        ) {
            extraction.activeNode = null;
            extraction.pendingErodedBattle = false;
            if (this.state.visited[this.state.visited.length - 1] !== nodeId) {
                this.state.visited.push(nodeId);
            }
            this.state.fixedDone = true;
            return this.feedback.result(true, result.message);
        }

        extraction.activeNode = nodeId;
        extraction.pendingErodedBattle = result.outcome === 'eroded-blocker';
        const roomId = extractionRoomId(extraction.map, nodeId);
        if (result.outcome === 'eroded-blocker' || result.outcome === 'normal-encounter') {
            const pool = labyrinthProgressEncounters(
                roomId,
                result.role === 'elite',
                extraction.battlesCompleted
            );
            const [enemy, ...companions] = pool[this.random.int(0, pool.length - 1)];
            this.combat.startBattle(enemy, companions);
            return this.feedback.result(true, result.message);
        }

        if (result.role === 'campfire') {
            this.state.phase = 'rest';
            return this.feedback.result(true, '抵达营火休息点。');
        }

        const rolled =
            result.role === 'chest' ? this.random.int(2, 3) : this.random.int(1, 2);
        const supplies = Math.min(
            rolled + Number(this.state.carriedRelic === 'salvage_magnet'),
            MAX_SUPPLY_POINTS - this.state.supplies
        );
        this.collectSupplies(nodeId, supplies, result.role === 'unknown' ? 3 : 0);
        const label = result.role === 'chest' ? '古石匣' : '未知地点';
        return this.feedback.result(true, `${label} · 找到 ${supplies} 物资`);
    }
    rest(): ActionResult {
        const room = nodeDefinition(this.scenario, this.currentNode, this.state.expeditionMap, this.state.extractionMap);
        if (this.state.phase !== 'rest' || room?.type !== 'rest')
            return this.feedback.result(false, '请在休息点歇脚。');
        const limit = playerMaxHealth(this.scenario);
        if (this.state.health === limit) return { ok: true, message: '血量已满，可以继续整备。' };
        const restored = Math.min(room.restoreHealth, limit - this.state.health);
        this.state.health += restored;
        return this.feedback.result(true, `休息恢复了 ${restored} 点血量。`);
    }
    finishRest(): ActionResult {
        if (this.state.phase !== 'rest') return this.feedback.result(false, '当前不在营地。');
        if (
            !this.inventory.usableCards.some(
                (c) =>
                    this.content.cards[c.kind].effect.type === 'damage' ||
                    (this.content.cards[c.kind].effect.type === 'equip' &&
                        generatedCards(this.content.cards[c.kind].effect).some(
                            (kind) => this.content.cards[kind].effect.type === 'damage'
                        ))
            )
        )
            return this.feedback.result(false, '至少选择一张能够造成伤害的牌再出发。');
        completeExplorationNode(this.state, this.currentNode, this.scenario.fixedNodeId);
        return this.feedback.result(true, '休整结束。');
    }
    advanceTime(seconds: number): void {
        if (this.state.phase !== 'map' || this.canChooseMapExit || this.currentNode !== 'return' ||
            this.state.expeditionMap?.deferredRewards) return;
        this.state.returnElapsed += seconds;
        if (this.state.returnElapsed >= 0.8) this.shelter.returnToShelter();
    }
}
