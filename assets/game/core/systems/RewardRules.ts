import { CardSet } from '../content/ContentRegistry';
import { LABYRINTH_SPARE_PARTS, type CardRarity } from '../content/CardCatalog';
import { ASHEN_MAP_LAST_LAYER } from '../content/ExpeditionMap';
import { fistFinisherTier } from '../content/FistCards';
import { ActionResult, CardKind, Rewards } from '../RulesTypes';
import { InventoryRules } from './InventoryRules';
import { RuleFeedback, RewardState, completeExplorationNode } from './RuleContext';
import { ASHEN_LABYRINTH_SCENARIO, GameScenario, nodeDefinition } from '../content/GameScenario';
import { Random } from '../Random';

const STANDARD_GRADES = ['common', 'rare'] as const;
const LABYRINTH_REWARDS = {
    battle: { scarce: [0.014, 0.053], common: [74, 56], rare: [26, 44] },
    supply: { scarce: [0.016, 0.070], common: [71, 60], rare: [29, 40] },
} as const;

export class RewardRules {
    constructor(
        private readonly state: RewardState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly inventory: InventoryRules,
        private readonly scenario: GameScenario = ASHEN_LABYRINTH_SCENARIO,
        private readonly random?: Random
    ) {}
    collectFieldSupplies(source: string, amount: number, discoveries = 0): void {
        this.state.supplies += amount;
        const node = nodeDefinition(this.scenario, source, this.state.expeditionMap, this.state.extractionMap);
        const supplyCards = this.drawStock(source, true);
        const battleCards = node?.type === 'scavenge' && node.discover && discoveries
            ? this.fieldDiscoveries(source, discoveries)
            : [];
        this.offerFieldCards(source, amount, {
            cards: supplyCards,
            ...(battleCards.length ? { nextCards: battleCards } : {}),
        });
    }
    collectBattleRewards(source: string, amount: number, count: number, unlockedHere: readonly CardKind[]): void {
        const pool = this.state.discoveryPool ?? [];
        const offer = this.battleOffer(source, pool, Math.max(1, count), unlockedHere);
        this.state.supplies += amount;
        const supplyCards = this.drawStock(source, true);
        this.offerFieldCards(source, amount, {
            ...offer,
            nextCards: supplyCards,
        });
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
        const cards = this.labyrinthOffer(source, available, slots, 'battle', guaranteedFinisher);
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
        const extractionNode = this.state.extractionMap?.map.nodes.find((node) => node.id === source);
        const depth = extractionNode
            ? extractionNode.danger === 'core'
                ? 1
                : extractionNode.danger === 'high'
                  ? 0.85
                  : 0.22
            : Math.min(
                  1,
                  (this.state.expeditionMap?.points.find(point => point.id === source)?.layer ??
                      this.state.pathIndex) / ASHEN_MAP_LAST_LAYER
              );
        const table = LABYRINTH_REWARDS[type];
        const weight = (grade: CardRarity) => {
            const [early, late] = table[grade];
            return early + (late - early) * depth;
        };
        const bands: Record<CardRarity, CardKind[]> = { common: [], rare: [], scarce: [] };
        for (const kind of pool) bands[this.content.cards[kind].rarity ?? 'common'].push(kind);
        const boosts = this.state.synthesisRewardBoosts ?? {};
        const cardWeight = (kind: CardKind) => (this.content.rewardWeights[kind] ?? 1) * (boosts[kind] ?? 1);
        // Decide once whether this offer contains scarce (top tier), then draw within the available grades.
        const onlyScarce = !guaranteed && STANDARD_GRADES.every(grade => !bands[grade].length);
        const scarce = bands.scarce.length && (!guaranteed || this.content.cards[guaranteed].rarity !== 'scarce') &&
            (random.next() < weight('scarce') || onlyScarce)
            ? random.weightedSample(bands.scarce, cardWeight, 1)[0] : undefined;
        const cards: CardKind[] = [];
        while (cards.length < count - Number(!!scarce)) {
            const [grade] = random.weightedSample(STANDARD_GRADES, grade => bands[grade].length ? weight(grade) : 0, 1);
            if (!grade) break;
            const band = bands[grade];
            const [kind] = random.weightedSample(band, cardWeight, 1);
            band.splice(band.indexOf(kind), 1);
            cards.push(kind);
        }
        if (scarce) cards.splice(random.int(0, cards.length), 0, scarce);
        return cards;
    }
    private offerFieldCards(
        source: string, amount: number, offer: Pick<Rewards, 'cards' | 'guaranteedFinisher' | 'nextCards'>
    ): void {
        const cards = offer.cards.length ? offer.cards : offer.nextCards ?? [];
        const nextCards = offer.cards.length && offer.nextCards?.length ? offer.nextCards : undefined;
        if (cards.length) {
            this.state.rewards = {
                source, supplies: amount, cards,
                ...(offer.guaranteedFinisher ? { guaranteedFinisher: offer.guaranteedFinisher } : {}),
                ...(nextCards ? { nextCards } : {}),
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
    finishRewards(): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r)
            return this.feedback.result(false, '当前没有待处理奖励。');
        return this.discover(null);
    }
}
