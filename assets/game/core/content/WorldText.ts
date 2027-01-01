import { gameValues, renderText, type Values } from './RuleText';
import { phrases } from './GameText';

const say = phrases('WorldText');
interface SkillText {
    id: string;
    name: string;
    requires?: string;
    cost: number;
    openingBlock?: number;
    openingDraw?: number;
}
export function skillValues(
    skill: SkillText,
    skills: readonly SkillText[],
    shared: Values = gameValues
): Values {
    const parent = skills.find((row) => row.id === skill.requires);
    return {
        cost: skill.cost,
        openingBlock: skill.openingBlock ?? 0,
        openingDraw: skill.openingDraw ?? 0,
        requires: parent?.name ?? '',
        prerequisite: parent ? say('requires', parent.name) : '',
        ...shared,
    };
}
interface RelicText {
    price: number;
    amount?: number;
    freeSkill?: boolean;
}
export function relicValues(relic: RelicText, shared: Values = gameValues): Values {
    return {
        price: relic.price,
        ...shared,
    };
}
export function relicActive(relic: RelicText): boolean {
    // A definition without a gameplay effect still owns its art and saved inventory ID.
    return relic.freeSkill === true || (relic.amount ?? 0) > 0;
}

export function routeValues(
    ids: readonly string[],
    nodes: Readonly<Record<string, { type: string }>>,
    shared: Values = gameValues
): Values {
    const steps = ids.map((id) => nodes[id]);
    const count = (type: string) => steps.filter((step) => step?.type === type).length;
    return {
        rooms: ids.length,
        battles: count('battle'),
        rests: count('rest'),
        scavenges: count('scavenge'),
        discoveries: Number(shared.fieldStock) > 0 ? count('scavenge') : 0,
        ...shared,
    };
}

export function relicDescription(
    relic: RelicText & { effect: string },
    shared: Values = gameValues
): string {
    return relicActive(relic)
        ? renderText(relic.effect, relicValues(relic, shared))
        : say('disabled');
}
