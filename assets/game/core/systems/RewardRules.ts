import { SUIT_BALANCE } from '../content/SuitExpedition';
import { suitCard } from '../content/SuitCards';
import rewardTable from '../../../config/gameplay/rewards.json';
import { CardSet } from '../content/ContentRegistry';
import { LABYRINTH_SPARE_PARTS, type CardRarity } from '../content/CardCatalog';
import { fistFinisherTier } from '../content/FistCards';
import { ActionResult, CardKind, Rewards, type OwnedCard } from '../RulesTypes';
import type { Feedback, RewardState } from './RuleContext';
import { Random } from '../Random';
import { phrases } from '../content/GameText';
const say = phrases('RewardRules');

const STANDARD_GRADES = ['common', 'rare'] as const;
const LABYRINTH_REWARDS = rewardTable.grades;

export interface RewardPorts {
    usesSuits?(): boolean;
    depth(source: string): number;
    bossRoom?(source: string): boolean;
    take(kind: CardKind): { ok: false; message: string } | { ok: true; zone: OwnedCard['zone'] };
    park(rewards: Rewards): boolean;
    finish(source: string): void;
}

export class RewardRules {
    constructor(
        private readonly state: RewardState,
        private readonly feedback: Feedback,
        private readonly content: Pick<CardSet, 'cards' | 'rewardWeights' | 'supplyPool'>,
        private readonly random: Random,
        private readonly ports: RewardPorts
    ) {}
    collectFieldSupplies(source: string, amount: number, discoveries = 0): void {
        this.state.supplies += amount;
        const supplyCards = this.drawStock(source, rewardTable.supplyChoices.field);
        const battleCards = discoveries
            ? this.fieldDiscoveries(source, discoveries)
            : [];
        this.offerFieldCards(source, amount, {
            cards: supplyCards,
            ...(battleCards.length ? { nextCards: battleCards } : {}),
        });
    }
    collectBattleRewards(source: string, amount: number, count: number, unlockedHere: readonly CardKind[]): void {
        const pool = this.state.discoveryPool ?? [];
        const slots = Math.max(rewardTable.battleMinimum, count);
        const offer = slots ? this.battleOffer(source, pool, slots, unlockedHere) : { cards: [] };
        this.state.supplies += amount;
        const supplyCards = this.drawStock(source, rewardTable.supplyChoices.battle);
        this.offerFieldCards(source, amount, {
            ...offer,
            nextCards: supplyCards,
        });
    }
    private drawStock(source: string, choices: number): CardKind[] {
        if (!choices) return [];
        const stock = this.labyrinthOffer(source, this.content.supplyPool, choices, 'supply');
        return stock.length || !rewardTable.stockFallback ? stock : [LABYRINTH_SPARE_PARTS];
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
        const tied = rewardTable.guaranteeFinisher ? unlockedHere.filter((kind) => tier(kind) === highest) : [];
        const guaranteedFinisher = tied.length === 1 ? tied[0]
            : tied.length ? tied[this.random.int(0, tied.length - 1)] : undefined;
        const available = [...new Set([...pool, ...(this.state.fistUnlocks ?? [])])]
            .filter((kind) => !rewardTable.guaranteeFinisher || unlockedHere.indexOf(kind) < 0);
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
        const random = this.random;
        const depth = this.ports.depth(source);
        const table = LABYRINTH_REWARDS[type];
        const weight = (grade: CardRarity) => {
            const suited = grade === 'scarce' && type === 'battle' &&
                (this.ports.usesSuits?.() ?? !!suitCard(pool[0]));
            if (suited && this.ports.bossRoom?.(source)) return SUIT_BALANCE.bossRareChance;
            const [early, late] = suited ? SUIT_BALANCE.rareOffer : table[grade];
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
        source: string, amount: number, offer: Pick<Rewards, 'cards' | 'guaranteedFinisher' | 'nextCards' | 'priorOffers'>
    ): void {
        const cards = offer.cards.length ? offer.cards : offer.nextCards ?? [];
        const nextCards = offer.cards.length && offer.nextCards?.length ? offer.nextCards : undefined;
        if (cards.length) {
            this.state.rewards = {
                source, supplies: amount, cards,
                ...(offer.guaranteedFinisher ? { guaranteedFinisher: offer.guaranteedFinisher } : {}),
                ...(nextCards ? { nextCards } : {}),
                ...(offer.priorOffers?.length ? { priorOffers: offer.priorOffers } : {}),
                supplyTaken: true, cardTaken: false, discovery: true,
            };
            this.state.phase = 'rewards';
        } else this.ports.finish(source);
    }
    discover(kind: string | null): ActionResult {
        const reward = this.state.rewards;
        if (this.state.phase !== 'rewards' || !reward?.discovery ||
            (kind !== null && reward.cards.indexOf(kind) < 0))
            return this.feedback.result(false, say('expired'));
        if (kind === null && this.ports.park(reward)) {
            this.state.rewards = null;
            this.ports.finish(reward.source);
            return this.feedback.result(true, say('parked'));
        }
        const currentIsBattleReward = reward.cards.some((id) => this.content.cards[id].role !== 'supply');
        if (kind === null && reward.nextCards?.length && currentIsBattleReward) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            return this.feedback.result(true, say('skippedFight'));
        }
        let message = say('skipped');
        if (kind !== null) {
            const card = this.content.cards[kind];
            const taken = this.ports.take(kind);
            if (taken.ok === false) return this.feedback.result(false, taken.message);
            const { zone } = taken;
            message = card.role !== 'supply' ? say('learned', card.name) :
                zone === 'base' ? say('bag', card.name) :
                    say('safe', card.name);
        }
        if (reward.nextCards?.length) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                priorOffers: reward.priorOffers?.filter(id => reward.nextCards!.indexOf(id) >= 0),
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            return this.feedback.result(true, message + say('next'));
        }
        this.state.rewards = null;
        this.ports.finish(reward.source);
        return this.feedback.result(true, message);
    }
    switchRoomReward(): ActionResult {
        const reward = this.state.rewards;
        if (this.state.phase !== 'rewards' || !reward?.nextCards?.length)
            return this.feedback.result(false, say('unavailable'));
        const current = reward.cards;
        reward.cards = reward.nextCards;
        reward.nextCards = current;
        return this.feedback.result(true, '');
    }
    finishRewards(): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r)
            return this.feedback.result(false, say('missing'));
        return this.discover(null);
    }
}
