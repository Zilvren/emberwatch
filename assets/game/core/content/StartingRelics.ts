import definitions from '../../../config/gameplay/starting-relics.json';
import type { GameScenario } from './ScenarioTypes';
import { freezeData } from './ImmutableData';
import { isSuitScenario } from './SuitExpedition';
import { DEFAULT_PROFESSION, PROFESSIONS, type Profession } from './Professions';
import { renderText } from './RuleText';

export type StartingRelicId = keyof typeof definitions.fourSuit | keyof typeof definitions.warrior;
const heart = definitions.warrior.arsenal_heart;
export const WEAPON_HEALTH = heart.amount;

export interface StartingRelic {
    readonly id: StartingRelicId;
    readonly name: string;
    readonly effect: string;
}

const byId: Record<StartingRelicId, readonly StartingRelic[]> = freezeData({
    four_suit_die: [{ id: 'four_suit_die', ...definitions.fourSuit.four_suit_die }],
    arsenal_heart: [{ id: 'arsenal_heart', name: heart.name, effect: renderText(heart.effect, { amount: WEAPON_HEALTH }) }],
});
const empty: readonly StartingRelic[] = Object.freeze([]);

/** Intrinsic relics follow the profession for the character's entire lifetime. */
export function startingRelicsForScenario(scenario: Pick<GameScenario, 'id' | 'version'>, profession: Profession = DEFAULT_PROFESSION): readonly StartingRelic[] {
    return isSuitScenario(scenario) ? byId[PROFESSIONS[profession].relic] : empty;
}
