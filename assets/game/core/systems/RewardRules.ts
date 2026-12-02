import { CardSet } from '../content/ContentRegistry';
import { LABYRINTH_SPARE_PARTS, type CardRarity } from '../content/CardCatalog';
import { ASHEN_MAP_LAST_LAYER } from '../content/ExpeditionMap';
import { fistFinisherTier } from '../content/FistCards';
import { ActionResult, CardKind, Rewards } from '../RulesTypes';
import { InventoryRules } from './InventoryRules';
import { RuleFeedback, RewardState, completeExplorationNode } from './RuleContext';
import { ASHEN_LABYRINTH_SCENARIO, GameScenario, nodeDefinition } from '../content/GameScenario';
import { Random } from '../Random';

const STANDARD_GRADES = ['common', 'rare', 'epic'] as const;
const LABYRINTH_REWARDS = {
    battle: { legendary: [0.014, 0.053], common: [74, 56], rare: [22, 29], epic: [4, 15] },
    supply: { legendary: [0.016, 0.070], common: [71, 60], rare: [23, 26], epic: [6, 14] },
} as const;

export const BONUS_ROOM_REWARD_CHANCE = 30;

export class RewardRules {
    constructor(
        private readonly state: RewardState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly inventory: InventoryRules,
        private readonly fail: (reason: string) => void,
        private readonly scenario: GameScenario = ASHEN_LABYRINTH_SCENARIO,
        private readonly random?: Random
    ) {}
    collectFieldSupplies(source: string, amount: number, discoveries = 0): void {
        this.state.supplies += amount;
        const pool = this.state.discoveryPool ?? [];
        const node = nodeDefinition(this.scenario, source, this.state.expeditionMap);
        if (this.scenario.labyrinth) {
            const supplyCards = this.drawStock(source, true);
            const battleCards = node?.type === 'scavenge' && node.discover && discoveries
                ? this.fieldDiscoveries(source, discoveries)
                : [];
            this.offerFieldCards(source, amount, {
                cards: supplyCards,
                ...(battleCards.length ? { nextCards: battleCards } : {}),
            });
            return;
        }
        if (this.state.expeditionMap?.version === 2) {
            if (this.state.expeditionMap.mode && node?.type === 'scavenge' && node.discover && !node.supplyCard) {
                const cards = this.fieldDiscoveries(source, 3);
                const nextCards = this.rollBonus() ? this.drawStock(source, true) : [];
                this.offerFieldCards(source, amount, { cards, nextCards });
                return;
            }
            const nextCards = this.rollBonus() ? this.fieldDiscoveries(source, 3) : [];
            this.offerFieldCards(source, amount, { cards: this.drawStock(source, true), nextCards });
            return;
        }
        this.offerFieldCards(source, amount, { cards: [] });
    }
    collectBattleRewards(source: string, amount: number, count: number, unlockedHere: readonly CardKind[]): void {
        if (this.scenario.fieldDeck && !this.scenario.labyrinth) {
            this.collectFieldSupplies(source, amount);
            return;
        }
        const pool = this.scenario.labyrinth ? this.state.discoveryPool ?? [] : this.content.rewardPool;
        const dualRewards = this.state.expeditionMap?.version === 2;
        const offer = this.battleOffer(source, pool, dualRewards ? Math.max(1, count) : count, unlockedHere);
        if (this.scenario.labyrinth) {
            this.state.supplies += amount;
            const supplyCards = this.drawStock(source, true);
            this.offerFieldCards(source, amount, {
                ...offer,
                nextCards: supplyCards,
            });
        } else {
            this.state.phase = 'rewards';
            this.state.rewards = { source, supplies: amount, supplyTaken: false, cardTaken: false, ...offer };
        }
    }
    private rollBonus(): boolean {
        return this.random!.int(1, 100) <= BONUS_ROOM_REWARD_CHANCE;
    }
    private drawStock(source: string, guaranteed: boolean): CardKind[] {
        const stock = this.labyrinthOffer(source, this.content.supplyPool, 1, 'supply');
        return stock.length || !guaranteed ? stock : [LABYRINTH_SPARE_PARTS];
    }
    private fieldDiscoveries(source: string, count: number): CardKind[] {
        const pool = (this.state.discoveryPool ?? []).filter((kind) => !this.content.cards[kind].fist);
        return this.labyrinthOffer(source, pool, count, 'battle');
    }
    private battleOffer(
        source: string,
        pool: readonly CardKind[],
        count: number,
        unlockedHere: readonly CardKind[]
    ): Pick<Rewards, 'cards' | 'guaranteedFinisher'> {
        const tier = (kind: CardKind) => fistFinisherTier(this.content.cards[kind]);
        const highest = Math.max(0, ...unlockedHere.map(tier));
        const tied = unlockedHere.filter((kind) => tier(kind) === highest);
        const guaranteedFinisher = tied.length === 1 ? tied[0]
            : tied.length ? tied[this.random!.int(0, tied.length - 1)] : undefined;
        const available = [...new Set([...pool, ...(this.state.fistUnlocks ?? [])])]
            .filter((kind) => unlockedHere.indexOf(kind) < 0);
        const slots = Math.max(0, count - Number(!!guaranteedFinisher));
        const boosts = this.state.synthesisRewardBoosts ?? {};
        const cards = this.scenario.labyrinth
            ? this.labyrinthOffer(source, available, slots, 'battle', guaranteedFinisher)
            : this.random!.weightedSample(available,
                (kind) => (this.content.rewardWeights[kind] ?? 1) * (boosts[kind] ?? 1), slots);
        if (guaranteedFinisher) cards.unshift(guaranteedFinisher);
        return { cards, ...(guaranteedFinisher ? { guaranteedFinisher } : {}) };
    }
    private labyrinthOffer(
        source: string,
        pool: readonly CardKind[],
        count: number,
        type: keyof typeof LABYRINTH_REWARDS,
        guaranteed?: CardKind
    ): CardKind[] {
        if (!count || !pool.length) return [];
        const random = this.random!;
        const layer = this.state.expeditionMap?.points.find(point => point.id === source)?.layer ?? this.state.pathIndex;
        const depth = Math.min(1, layer / ASHEN_MAP_LAST_LAYER);
        const table = LABYRINTH_REWARDS[type];
        const weight = (grade: CardRarity) => {
            const [early, late] = table[grade];
            return early + (late - early) * depth;
        };
        const bands: Record<CardRarity, CardKind[]> = { common: [], rare: [], epic: [], legendary: [] };
        for (const kind of pool) bands[this.content.cards[kind].rarity ?? 'common'].push(kind);
        const cardWeight = (kind: CardKind) => this.content.rewardWeights[kind] ?? 1;
        // Decide once whether this offer contains gold, then draw within the available grades.
        // A v2 room still has a main offer when the editor leaves only legendary cards in its pool.
        const onlyGold = this.state.expeditionMap?.version === 2 && !guaranteed &&
            STANDARD_GRADES.every(grade => !bands[grade].length);
        const gold = bands.legendary.length && (!guaranteed || this.content.cards[guaranteed].rarity !== 'legendary') &&
            (random.next() < weight('legendary') || onlyGold)
            ? random.weightedSample(bands.legendary, cardWeight, 1)[0] : undefined;
        const cards: CardKind[] = [];
        while (cards.length < count - Number(!!gold)) {
            const [grade] = random.weightedSample(STANDARD_GRADES, grade => bands[grade].length ? weight(grade) : 0, 1);
            if (!grade) break;
            const band = bands[grade];
            const [kind] = random.weightedSample(band, cardWeight, 1);
            band.splice(band.indexOf(kind), 1);
            cards.push(kind);
        }
        if (gold) cards.splice(random.int(0, cards.length), 0, gold);
        return cards;
    }
    private offerFieldCards(
        source: string, amount: number, offer: Pick<Rewards, 'cards' | 'guaranteedFinisher' | 'nextCards'>
    ): void {
        const cards = offer.cards.length ? offer.cards : offer.nextCards ?? [];
        if (cards.length) {
            this.state.rewards = {
                source, supplies: amount, cards,
                ...(offer.guaranteedFinisher ? { guaranteedFinisher: offer.guaranteedFinisher } : {}),
                ...(offer.nextCards?.length ? { nextCards: offer.nextCards } : {}),
                supplyTaken: true, cardTaken: false, discovery: true,
            };
            this.state.phase = 'rewards';
        } else completeExplorationNode(this.state, source, this.scenario.fixedNodeId);
    }
    discover(kind: string | null): ActionResult {
        const reward = this.state.rewards;
        if (this.state.phase !== 'rewards' || !reward?.discovery ||
            (kind !== null && reward.cards.indexOf(kind) < 0))
            return this.feedback.result(false, '这次发现已处理或不包含该牌。');
        const map = this.state.expeditionMap;
        const currentIsBattleReward = reward.cards.some((id) => this.content.cards[id].role !== 'supply');
        if (kind === null && reward.nextCards?.length && currentIsBattleReward) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            return this.feedback.result(true, '已放弃战斗卡奖励，继续处理物资卡。');
        }
        if (kind === null && map) {
            map.deferredRewards = reward;
            this.state.rewards = null;
            completeExplorationNode(this.state, reward.source, this.scenario.fixedNodeId);
            return this.feedback.result(true, '奖励暂留在此处。点击当前地点继续选择。');
        }
        let message = '已略过奖励。';
        if (kind !== null) {
            const card = this.content.cards[kind];
            const blocked = this.inventory.rewardCardBlocked(kind);
            if (blocked) return this.feedback.result(false, blocked);
            const zone = this.inventory.rewardZone(kind);
            this.inventory.addDiscovery(kind, zone);
            message = card.role !== 'supply' ? `已收下${card.name}，下场战斗可抽取。` :
                zone === 'base' ? `${card.name}已放入行囊，成功返营后入库。` :
                    `${card.name}已放入安全箱，探索失败也能带回。`;
        }
        if (reward.nextCards?.length) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            return this.feedback.result(true, message + '还有一份卡牌奖励。');
        }
        this.state.rewards = null;
        completeExplorationNode(this.state, reward.source, this.scenario.fixedNodeId);
        return this.feedback.result(true, message);
    }
    switchRoomReward(): ActionResult {
        const reward = this.state.rewards;
        if (this.state.phase !== 'rewards' || !reward?.nextCards?.length)
            return this.feedback.result(false, '当前只有一类卡牌奖励。');
        const current = reward.cards;
        reward.cards = reward.nextCards;
        reward.nextCards = current;
        return this.feedback.result(true, '');
    }
    claimSupplies(): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r || r.supplyTaken)
            return this.feedback.result(false, '没有可领取的物资。');
        const amount = r.supplies;
        this.state.supplies += amount;
        r.supplyTaken = true;
        return this.feedback.result(true, `领取 ${amount} 点物资。`);
    }
    claimCard(index: number): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r || r.discovery || r.cardTaken || !r.cards[index])
            return this.feedback.result(false, '卡牌奖励已处理。');
        const kind = r.cards[index];
        const blocked = this.inventory.rewardCardBlocked(kind);
        if (blocked) return this.feedback.result(false, blocked);
        const zone = this.inventory.rewardZone(kind);
        this.inventory.addDiscovery(kind, zone);
        r.cardTaken = true;
        const destination =
            zone === 'overflow'
                ? '安全箱'
                : this.content.cards[kind].role === 'supply'
                  ? '行囊'
                  : '本局卡组';
        return this.feedback.result(true, `卡牌已放入${destination}。`);
    }
    finishRewards(): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r)
            return this.feedback.result(false, '当前没有待处理奖励。');
        if (r.discovery) return this.discover(null);
        completeExplorationNode(this.state, r.source, this.scenario.fixedNodeId);
        this.state.rewards = null;
        const depleted = this.scenario.battleResource !== 'stamina' && this.state.supplies === 0;
        if (depleted) this.fail('节点奖励处理后，物资仍为 0。');
        return this.feedback.result(
            true,
            depleted ? '物资耗尽，教学探索重置。' : '节点完成，返回路线图。'
        );
    }
}
