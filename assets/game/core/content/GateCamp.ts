import { skillValues, relicActive, relicDescription } from './WorldText';
import extraction from '../../../config/gameplay/extraction.json';
import { Random } from '../Random';
import { renderText } from './RuleText';
import type { Phase } from '../state/GamePhase';
import camp from '../../../config/gameplay/camp.json';
import { freezeData } from './ImmutableData';
import { phrases } from './GameText';
const say = phrases('GateCamp');

export function atGateCamp(game: { readonly phase: Phase }): boolean {
    return game.phase === 'shelter';
}

export interface CampSkill {
    id: string;
    name: string;
    cost: number;
    requires?: string;
    effect: string;
    openingBlock?: number;
    openingDraw?: number;
}

export const CAMP_SKILLS: readonly CampSkill[] = freezeData(camp.skills.map(skill=>({
    ...skill, effect:renderText(skill.effect,skillValues(skill,camp.skills))
})));

export function trainingBlocked(
    skill: CampSkill,
    learned: readonly string[],
    supplies: number
): string {
    if (learned.indexOf(skill.id) >= 0) return say('learned');
    if (skill.requires && learned.indexOf(skill.requires) < 0)
        return say('needs', CAMP_SKILLS.find((node) => node.id === skill.requires)!.name);
    return supplies < skill.cost ? say('missing', skill.cost - supplies) : '';
}

export const RELIC_SLOT_COSTS = Object.freeze([0, camp.departure.secondSlotCost, camp.departure.thirdSlotCost]);
export const RELIC_SLOT_COUNT = RELIC_SLOT_COSTS.length;
const chest = extraction.relicChest;
const definitions = { ...camp.relics, ...chest.items };
export type CampRelicId = keyof typeof definitions;
export const SALVAGE_BONUS = camp.relics.salvage_magnet.bonusSupplies;
export const OPENING_FREE_SKILL = camp.relics.keeper_watch.freeSkill;
export const SURVEY_SUPPLIES = camp.relics.survey_map.revealSupplies;
export type CampRelic = Readonly<{
    id: CampRelicId;
    name: string;
    price: number;
    effect: string;
}>;
export const CAMP_RELICS: readonly CampRelic[] = freezeData(
    (Object.keys(definitions) as CampRelicId[]).map((id) => {
        const item = definitions[id];
        const effect = 'amount' in item ? renderText(item.effect, { amount: item.amount }) : relicDescription(item);
        return { id, ...item, effect };
    })
);
export type CampRelicStock = Partial<Record<CampRelicId, number>>;

export function campRelic(id: unknown): CampRelic | undefined {
    return CAMP_RELICS.find((relic) => relic.id === id);
}

export function stockedCampRelics(stock: Readonly<CampRelicStock> | undefined): CampRelic[] {
    return CAMP_RELICS.filter((relic) => (stock?.[relic.id] ?? 0) > 0);
}

export const RELIC_POOL = Object.freeze(chest.pool.filter((id): id is CampRelicId => {
    const item = campRelic(id);
    return !!item && relicActive(item);
}));
export const SHOP_SIZE = 3;
export interface RelicShop {
    items: CampRelicId[];
    sold: CampRelicId[];
    locked: boolean;
}

/** Keep sold ids until rotation so even an empty shelf gets different goods. */
export function rollShop(seed: number, day: number, previous: readonly CampRelicId[] = []): RelicShop {
    const pool = new Random(seed ^ Math.imul(day, 0x9e3779b9) ^ 0x73686f70).shuffle(RELIC_POOL);
    const fresh = pool.filter(id => previous.indexOf(id) < 0);
    const items = fresh.concat(pool.filter(id => previous.indexOf(id) >= 0)).slice(0, SHOP_SIZE);
    return { items, sold: [], locked: false };
}

export function relicPurchaseBlocked(
    relic: CampRelic,
    remaining: number,
    warehouse: Readonly<CampRelicStock> | undefined,
    points: number
): string {
    if (remaining === 0) return say('soldOut');
    if (warehouse?.[relic.id] === Number.MAX_SAFE_INTEGER) return say('full');
    return points < relic.price ? say('insufficient', relic.price - points) : '';
}
