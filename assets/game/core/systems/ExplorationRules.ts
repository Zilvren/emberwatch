import { CardSet } from '../content/ContentRegistry';
import { generatedCards } from '../content/CardCatalog';
import { ASHEN_LABYRINTH_SCENARIO, GameScenario, currentNodeId, hasId, nodeDefinition, nodeTitle, playerMaxHealth } from '../content/GameScenario';
import { expeditionRoomId, generateAshenLabyrinthMap, nextMapNodes } from '../content/ExpeditionMap';
import { labyrinthRoomEncounters } from '../content/LabyrinthEnemies';
import { createExplorationTrail, enterMapRoom } from '../content/ExplorationTrail';
import { Random } from '../Random';
import { ActionResult, MAX_SUPPLY_POINTS, NodeKind, Route } from '../RulesTypes';
import { atGateCamp, campRelic, type CampRelicId } from '../content/GateCamp';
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
        private readonly fail: (reason: string) => void,
        private readonly collectSupplies: (source: string, amount: number, discoveries?: number) => void
    ) {}
    private randomReward(pool: readonly string[]): string {
        const boosts = this.state.synthesisRewardBoosts ?? {};
        return this.random.weightedSample(
            pool,
            (kind) => (this.content.rewardWeights[kind] ?? 1) * (boosts[kind] ?? 1),
            1
        )[0] ?? pool[0];
    }
    get currentNode(): NodeKind | 'choice' | 'return' {
        return currentNodeId(this.state, this.scenario);
    }
    get canChooseMapExit(): boolean {
        const map = this.state.expeditionMap;
        return this.state.phase === 'map' && map?.version === 2 && map.activeNode === null &&
            this.state.visited[this.state.visited.length - 1] === 'lampCourt';
    }
    chooseMapExit(destination: 'continue' | 'camp'): ActionResult {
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
        const usesStamina = this.scenario.battleResource === 'stamina';
        const tier = usesStamina ? entryTier(tierId ?? affordableEntryTier(this.state.supplies)) : null;
        if (usesStamina && !tier) return this.feedback.result(false, '进入档位不存在。');
        if (tier && this.state.supplies < tier.cost)
            return this.feedback.result(false, '物资不足以支付该档位入场费。');
        if (relicId !== undefined) {
            const relic = campRelic(relicId);
            if (!atGateCamp({ scenario: this.scenario, phase: this.state.phase }) ||
                !relic || !(this.state.storedRelics?.[relic.id] ?? 0))
                return this.feedback.result(false, '仓库里没有可带出的这件遗物。');
        }
        const map = this.scenario.id === ASHEN_LABYRINTH_SCENARIO.id
            ? createExplorationTrail(this.state.seed, this.state.day, this.scenario.nodes)
            : null;
        if (tier) {
            this.inventory.spend(tier.cost);
            this.state.entryTier = tier.id;
        }
        // Reserve the copy for this expedition; settlement consumes it once.
        this.state.carriedRelic = relicId;
        this.state.route = null;
        this.state.expeditionMap = map;
        this.state.fixedDone = false;
        this.state.pathIndex = 0;
        this.state.visited = [];
        this.state.battle = null;
        this.state.rewards = null;
        this.state.fistUnlocks = undefined;
        this.state.discoveryPool = undefined;
        if (this.scenario.labyrinth) {
            const pool = this.content.catalog.labyrinth!.discoveryPool.slice();
            if (!pool.some((kind) => !this.content.cards[kind].fist)) pool.push(this.content.catalog.fixedReward);
            this.state.discoveryPool = pool;
        }
        this.state.settlement = null;
        this.state.failureReason = '';
        this.state.returnElapsed = 0;
        this.state.phase = 'map';
        return this.feedback.result(
            true,
            this.scenario.battleResource === 'stamina'
                ? '探索开始。战斗费用消耗体力，物资留作避难所储备。'
                : '探索开始。完成补给站后选择路线。'
        );
    }
    chooseRoute(route: Route): ActionResult {
        if (this.state.expeditionMap)
            return this.feedback.result(false, this.state.expeditionMap.mode === 'trail-v1'
                ? '请从下一步的候选地点中选择。' : '请选择地图上相连的下一个地点。');
        if (this.state.phase !== 'map' || this.currentNode !== 'choice')
            return this.feedback.result(false, '请先完成固定搜刮。');
        if (!hasId(this.scenario.routes, route)) return this.feedback.result(false, '路线不存在。');
        this.state.route = route;
        return this.feedback.result(true, `已选择路线 ${route}。`);
    }
    enterNode(target?: NodeKind): ActionResult {
        if (this.state.phase !== 'map') return this.feedback.result(false, '请先完成当前事件。');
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
                return this.feedback.result(true, '正在返回避难所。');
            }
            return this.feedback.result(false, '正在返回避难所。');
        }
        const reachable = map
            ? nextMapNodes(map, last)
            : [this.currentNode];
        if (reachable.indexOf(node) < 0) return this.feedback.result(false, '当前位置无法前往该地点。');
        const room = expeditionRoomId(map, node);
        if (!room || !hasId(this.scenario.nodes, room))
            return this.feedback.result(false, '地点配置不存在。');
        const definition = this.scenario.nodes[room];
        const fee = definition.type === 'scavenge'
            ? this.scenario.scavengeFees?.[room] ?? definition.cost : 0;
        if (this.state.supplies < fee)
            return this.feedback.result(
                false,
                `进入需要 ${fee} 点物资，目前只有 ${this.state.supplies} 点。` +
                    (map ? '' : '可以重新开始探索。')
            );
        if (map) {
            const entered = enterMapRoom(map, node, this.scenario.nodes);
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
            if (this.scenario.fieldDeck) {
                this.collectSupplies(node, supplies, definition.discover ? 3 : 0);
                return this.feedback.result(true, `${definition.title} · 找到 ${supplies} 物资`);
            }
            this.state.phase = 'rewards';
            const pool = this.scenario.runDeck
                ? [...this.content.supplyPool, ...this.content.rewardPool.filter((kind) => !this.content.cards[kind].fist)]
                : this.content.rewardPool;
            this.state.rewards = {
                source: node,
                supplies,
                cards: [
                    definition.cardReward === 'fixed'
                        ? this.content.catalog.fixedReward
                        : this.randomReward(pool),
                ],
                supplyTaken: false,
                cardTaken: false,
            };
        } else if (definition.type === 'rest') {
            this.state.phase = 'rest';
        } else if (map && this.scenario.labyrinth) {
            const pool = labyrinthRoomEncounters(room, definition.icon === 'elite', map.version);
            const [enemy, ...companions] = pool[this.random.int(0, pool.length - 1)];
            this.combat.startBattle(enemy, companions);
        } else this.combat.startBattle(definition.enemyId, definition.companions);
        return this.feedback.result(true, `进入${nodeTitle(this.scenario, node, map)}。`);
    }
    rest(): ActionResult {
        const room = nodeDefinition(this.scenario, this.currentNode, this.state.expeditionMap);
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
            !this.scenario.runDeck &&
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
        if (this.scenario.battleResource !== 'stamina' && this.state.supplies === 0)
            this.fail('休整结束时物资为 0。');
        return this.feedback.result(true, '休整结束。');
    }
    advanceTime(seconds: number): void {
        if (this.state.phase !== 'map' || this.canChooseMapExit || this.currentNode !== 'return' ||
            this.state.expeditionMap?.deferredRewards) return;
        this.state.returnElapsed += seconds;
        if (this.state.returnElapsed >= 0.8) this.shelter.returnToShelter();
    }
}
