import history from '../../../config/gameplay/previous-encounters.json';
import { freezeData } from './ImmutableData';
import { renderText } from './RuleText';
import { cycleAttack } from './EncounterPatterns';

/** Read-only, for unfinished v1 battles and the two shipped save identities only. */
export const PREVIOUS_TRAITS = freezeData(history.traits);
export const PREVIOUS_SQUARES: readonly (readonly number[])[] = freezeData(history.sealedSquares);

type OldId = keyof typeof history.enemies;
function restore(id: OldId, published: boolean) {
    const original = history.enemies[id];
    const { ability, rule, ...numbers } = history.traits[id];
    const tier = id[0] === 's' ? 'normal' : id[0] === 'e' ? 'elite' : 'boss';
    const cycle = original.cycle.map(cycleAttack);
    const line = published ? history.publishedRules[id] : rule;
    return {
        tier,
        title: original.title,
        ...(published ? {} : { ability }),
        rule: renderText(line, numbers),
        cycle,
        actorId: 'clay-' + tier,
        hp: original.hp,
        attack: cycle[0].damage,
        strongAttack: Math.max(...cycle.map((s) => s.damage)),
        rewardSupplies: original.supplies,
        rewardChoices: original.rewardChoices,
    };
}
export function priorCatalog(published: boolean) {
    const enemies: Record<string, ReturnType<typeof restore>> = {};
    const traits: Record<string, Record<string, number | string>> = {};
    for (const id of Object.keys(history.enemies) as OldId[]) {
        enemies[id] = restore(id, published);
        const { ability, rule, ...numbers } = history.traits[id];
        traits[id] = published
            ? { ...numbers, rule: history.publishedRules[id] }
            : { ...numbers, ability, rule };
    }
    return freezeData({ enemies, traits, board: PREVIOUS_SQUARES });
}
export const PREVIOUS_CATALOG = priorCatalog(false);
export const PREVIOUS_ENEMIES = PREVIOUS_CATALOG.enemies;
