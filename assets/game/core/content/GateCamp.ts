import { skillValues,relicDescription } from './WorldText';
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

// The saved loadout holds one optional relic, independent of warehouse capacity.
export const RELIC_SLOT_COUNT = 1;
export type CampRelicId = keyof typeof camp.relics;
export const SALVAGE_BONUS = camp.relics.salvage_magnet.bonusSupplies;
export const OPENING_FREE_SKILL = camp.relics.keeper_watch.freeSkill;
export const SURVEY_SUPPLIES = camp.relics.survey_map.revealSupplies;
export type CampRelic = Readonly<{
    id: CampRelicId;
    name: string;
    price: number;
    initialStock: number;
    effect: string;
}>;
export const CAMP_RELICS: readonly CampRelic[] = freezeData(
    (Object.keys(camp.relics) as CampRelicId[]).map((id) => ({ id, ...camp.relics[id],effect:relicDescription(camp.relics[id]) }))
);
export type CampRelicStock = Partial<Record<CampRelicId, number>>;

export function campRelic(id: unknown): CampRelic | undefined {
    return CAMP_RELICS.find((relic) => relic.id === id);
}

export function stockedCampRelics(stock: Readonly<CampRelicStock> | undefined): CampRelic[] {
    return CAMP_RELICS.filter((relic) => (stock?.[relic.id] ?? 0) > 0);
}

export function relicShopRemaining(
    relic: CampRelic,
    sales: Readonly<CampRelicStock> | undefined
): number {
    return Math.max(0, relic.initialStock - (sales?.[relic.id] ?? 0));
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
