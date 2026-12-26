import definitions from '../../../config/gameplay/starting-relics.json';
import type { GameScenario } from './ScenarioTypes';
import { freezeData } from './ImmutableData';
import { isSuitScenario } from './SuitExpedition';
import { DEFAULT_PROFESSION, usesDie, type Profession } from './Professions';

export type StartingRelicId = keyof typeof definitions.fourSuit;

export interface StartingRelic {
    readonly id: StartingRelicId;
    readonly name: string;
    readonly effect: string;
}

const fourSuitRelics: readonly StartingRelic[] = freezeData(
    (Object.keys(definitions.fourSuit) as StartingRelicId[]).map(id => ({
        id,
        ...definitions.fourSuit[id],
    }))
);
const empty: readonly StartingRelic[] = Object.freeze([]);

/** Intrinsic relics follow the profession for the character's entire lifetime. */
export function startingRelicsForScenario(scenario: Pick<GameScenario, 'id' | 'version'>, profession: Profession = DEFAULT_PROFESSION): readonly StartingRelic[] {
    return isSuitScenario(scenario) && usesDie(profession) ? fourSuitRelics : empty;
}
