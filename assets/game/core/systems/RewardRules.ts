import { SUIT_BALANCE } from '../content/SuitExpedition';
import { suitCard } from '../content/SuitCards';
import rewardTable from '../../../config/gameplay/rewards.json';
import { CardSet } from '../content/ContentRegistry';
import { LABYRINTH_SPARE_PARTS, SUPPLY_RARITIES, type CardRarity } from '../content/CardCatalog';
import type { SectorDanger } from '../content/ExtractionMap';
import { fistFinisherTier } from '../content/FistCards';
import { ActionResult, CardKind, Rewards, type OwnedCard } from '../RulesTypes';
import type { Feedback, RewardState } from './RuleContext';
import { Random } from '../Random';
import { phrases } from '../content/GameText';
const say = phrases('RewardRules');

const STANDARD_GRADES = ['common', 'rare'] as const;
const LABYRINTH_REWARDS = rewardTable.grades;

export interface RewardPorts {
    listType?(source: string): 'battle' | 'scavenge' | undefined;
    usesSuits?(): boolean;
    depth(source: string): number;
    supplyRegion?(source: string): SectorDanger;
    bossRoom?(source: string): boolean;
    take(kind: CardKind, foil: boolean): { ok: false; message: string } | { ok: true; zone: OwnedCard['zone'] };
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
    collectFieldSupplies(source: string): void {
        this.offerFieldCards(source, 0, this.drawStock(source, rewardTable.supplyChoices.field));
    }
    openPack(): ActionResult {
        const r = this.state.rewards;
        if (this.state.phase !== 'rewards' || !r?.discovery || r.packOpened || r.cardTaken ||
            this.ports.listType?.(r.source) !== 'scavenge')
            return this.feedback.result(false, say('expired'));
        r.packOpened = true;
        return this.feedback.result(true, '');
    }
    collectBattleRewards(source: string, amount: number, count: number, unlockedHere: readonly CardKind[]): void {
        const pool = this.state.discoveryPool ?? [];
        const slots = Math.max(rewardTable.battleMinimum, count);
        const offer = slots ? this.battleOffer(source, pool, slots, unlockedHere) : { cards: [] };
        this.state.supplies += amount;
        const stock = this.drawStock(source, rewardTable.supplyChoices.battle);
        this.offerFieldCards(source, amount, {
            ...offer,
            nextCards: stock.cards,
            supplyFoils: stock.supplyFoils,
        });
    }
    private drawStock(source: string, choices: number): Pick<Rewards, 'cards' | 'supplyFoils'> {
        const cards: CardKind[] = [], supplyFoils: boolean[] = [];
        if (!choices) return { cards };
        const region = this.ports.supplyRegion?.(source) ?? 'low';
        const rates = LABYRINTH_REWARDS.supply;
        const bands: Record<CardRarity, CardKind[]> = { common: [], rare: [], scarce: [], red: [] };
        for (const id of this.content.supplyPool) bands[this.content.cards[id].rarity ?? 'common'].push(id);
        const available = SUPPLY_RARITIES.filter(grade => bands[grade].length);
        // Sampling with replacement: no slot reserves or consumes another slot's rarity or finish.
        for (let i = 0; i < choices; i++) {
            const [grade] = this.random.weightedSample(available, g => rates[g][region], 1);
            if (!grade) break;
            const [kind] = this.random.weightedSample(bands[grade], id => this.content.rewardWeights[id] ?? 1, 1);
            if (!kind) break;
            cards.push(kind);
            supplyFoils.push(this.random.next() * 100 < rates[grade].foil);
        }
        if (!cards.length && rewardTable.stockFallback) cards.push(LABYRINTH_SPARE_PARTS);
        return supplyFoils.some(Boolean) ? { cards, supplyFoils } : { cards };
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
        const cards = this.labyrinthOffer(source, available, slots, guaranteedFinisher);
        if (guaranteedFinisher) cards.unshift(guaranteedFinisher);
        return { cards, ...(guaranteedFinisher ? { guaranteedFinisher } : {}) };
    }
    private labyrinthOffer(
        source: string,
        pool: readonly CardKind[],
        count: number,
        guaranteed?: CardKind
    ): CardKind[] {
        if (!count || !pool.length) return [];
        const random = this.random;
        const depth = this.ports.depth(source);
        const weight = (grade: keyof typeof LABYRINTH_REWARDS.battle) => {
            const suited = grade === 'scarce' &&
                (this.ports.usesSuits?.() ?? !!suitCard(pool[0]));
            if (suited && this.ports.bossRoom?.(source)) return SUIT_BALANCE.bossRareChance;
            const [early, late] = suited ? SUIT_BALANCE.rareOffer : LABYRINTH_REWARDS.battle[grade];
            return early + (late - early) * depth;
        };
        const bands: Record<CardRarity, CardKind[]> = { common: [], rare: [], scarce: [], red: [] };
        for (const kind of pool) bands[this.content.cards[kind].rarity ?? 'common'].push(kind);
        const boosts = this.state.synthesisRewardBoosts ?? {};
        const cardWeight = (kind: CardKind) => (this.content.rewardWeights[kind] ?? 1) * (boosts[kind] ?? 1);
        const canGold = bands.scarce.length && (!guaranteed || this.content.cards[guaranteed].rarity !== 'scarce');
        let special: CardKind | undefined;
        if (canGold) {
            const onlySpecial = !guaranteed && STANDARD_GRADES.every(grade => !bands[grade].length);
            if (random.next() < weight('scarce') || onlySpecial)
                special = random.weightedSample(bands.scarce, cardWeight, 1)[0];
        }
        const cards: CardKind[] = [];
        while (cards.length < count - Number(!!special)) {
            const [grade] = random.weightedSample(STANDARD_GRADES, grade => bands[grade].length ? weight(grade) : 0, 1);
            if (!grade) break;
            const band = bands[grade];
            const [kind] = random.weightedSample(band, cardWeight, 1);
            band.splice(band.indexOf(kind), 1);
            cards.push(kind);
        }
        if (special) cards.splice(random.int(0, cards.length), 0, special);
        return cards;
    }
    private offerFieldCards(
        source: string, amount: number, offer: Pick<Rewards, 'cards' | 'guaranteedFinisher' | 'nextCards' | 'priorOffers' | 'supplyFoils'>
    ): void {
        const cards = offer.cards.length ? offer.cards : offer.nextCards ?? [];
        const nextCards = offer.cards.length && offer.nextCards?.length ? offer.nextCards : undefined;
        if (cards.length) {
            this.state.rewards = {
                source, supplies: amount, cards,
                ...(offer.guaranteedFinisher ? { guaranteedFinisher: offer.guaranteedFinisher } : {}),
                ...(nextCards ? { nextCards } : {}),
                ...(offer.supplyFoils ? { supplyFoils: offer.supplyFoils } : {}),
                ...(offer.priorOffers?.length ? { priorOffers: offer.priorOffers } : {}),
                supplyTaken: true, cardTaken: false, discovery: true,
            };
            this.state.phase = 'rewards';
        } else this.ports.finish(source);
    }
    discover(kind: string | null, position?: number): ActionResult {
        const reward = this.state.rewards;
        const index = position ?? (reward && kind !== null ? reward.cards.indexOf(kind) : -1);
        if (this.state.phase !== 'rewards' || !reward?.discovery ||
            (kind !== null && (typeof kind !== 'string' || !Number.isInteger(index) || reward.cards[index] !== kind)))
            return this.feedback.result(false, say('expired'));
        if (kind === null && !reward.cardTaken && this.ports.park(reward)) {
            this.state.rewards = null;
            this.ports.finish(reward.source);
            return this.feedback.result(true, say('parked'));
        }
        const currentIsBattleReward = reward.cards.some((id) => this.content.cards[id].role !== 'supply');
        if (kind === null && reward.nextCards?.length && currentIsBattleReward) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                supplyFoils: reward.supplyFoils,
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            return this.feedback.result(true, say('skippedFight'));
        }
        let message = say('skipped');
        if (kind !== null) {
            const card = this.content.cards[kind];
            const foil = !currentIsBattleReward && !!reward.supplyFoils?.[index];
            const taken = this.ports.take(kind, foil);
            if (taken.ok === false) return this.feedback.result(false, taken.message);
            const { zone } = taken;
            const name = foil ? say('foil', card.name) : card.name;
            message = card.role !== 'supply' ? say('learned', name) :
                zone === 'base' ? say('bag', name) : say('safe', name);
        }
        if (reward.nextCards?.length) {
            this.offerFieldCards(reward.source, reward.supplies, {
                cards: reward.nextCards,
                supplyFoils: currentIsBattleReward ? reward.supplyFoils : undefined,
                priorOffers: reward.priorOffers?.filter(id => reward.nextCards!.indexOf(id) >= 0),
                guaranteedFinisher: reward.nextCards[0] === reward.guaranteedFinisher ? reward.guaranteedFinisher : undefined,
            });
            if (reward.packOpened && this.state.rewards) this.state.rewards.packOpened = true;
            return this.feedback.result(true, message + say('next'));
        }
        // Claiming the last row and leaving the node are separate persisted actions.
        const list = this.ports.listType?.(reward.source);
        if (kind !== null && list) {
            this.state.rewards = {
                source: reward.source, supplies: reward.supplies, cards: [],
                supplyTaken: true, cardTaken: true, discovery: true,
                ...(list === 'scavenge' ? { packOpened: true } : {}),
            };
            return this.feedback.result(true, message);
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
