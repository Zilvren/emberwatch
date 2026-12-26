import limits from '../../../config/gameplay/limits.json';
import rewards from '../../../config/gameplay/rewards.json';
import chapter from '../../../config/gameplay/chapter.json';
import camp from '../../../config/gameplay/camp.json';
import extraction from '../../../config/gameplay/extraction.json';
import journey from '../../../config/gameplay/suit-expedition.json';
import roster from '../../../config/gameplay/suit-enemies.json';

/** Named substitutions are read only from this dictionary. Text is never evaluated. */
export type Values = Readonly<Record<string, number | string>>;
const sources = { limits, rewards, chapter, camp, extraction, 'suit-expedition': journey, 'suit-enemies': roster };
export type TextSources = typeof sources;

export function ruleValues(data: TextSources = sources): Values {
    const { limits, rewards, chapter, camp, extraction } = data;
    const balance = data['suit-expedition'] ?? journey;
    const enemies = data['suit-enemies'] ?? roster;
    const result: Record<string, string | number> = {
        ...limits.combat,
        ...limits.inventory,
        healthWarning: limits.warnings.health,
        supplyWarning: limits.warnings.supplies,
        returnSeconds: limits.returnSeconds,
        undergroundTitle: chapter.undergroundTitle,
        initialHealth: balance.startingHealth,
        maxHealth: balance.startingHealth,
        initialDay: chapter.initialDay,
        initialSupplies: balance.initialSupplies,
        recovery: balance.recovery,
        shelfSize: camp.shelfSize,
        entryReward: camp.tasks['enter-labyrinth'].rewardSupplies,
        salvageBonus: camp.relics.salvage_magnet.bonusSupplies,
        synthesisBoost: rewards.synthesisBoost,
        battleMinimum: rewards.battleMinimum,
        battleStock: rewards.supplyChoices.battle,
        fieldStock: rewards.supplyChoices.field,
        chestChoices: rewards.fieldChoices.chest,
        unknownChoices: rewards.fieldChoices.unknown,
        discoveryChoices: rewards.fieldChoices.discovery,
        spareValue: rewards.spareParts.supplyValue,
        earlyBattles: enemies.earlyBattles,
        earlyEliteBattles: enemies.earlyEliteBattles,
        ...extraction.config,
    };
    for (const id of Object.keys(camp.entryTiers) as (keyof typeof camp.entryTiers)[]) {
        result[id + 'Cost'] = camp.entryTiers[id].cost;
        result[id + 'Stamina'] = id === 'emergency' ? balance.emergencyStamina : camp.entryTiers[id].stamina;
    }
    return result;
}
export const gameValues = ruleValues();

const token = /\{([A-Za-z][A-Za-z0-9]*|\d+)\}/g;
export function textKeys(template: string): string[] {
    const keys: string[] = [];
    template.replace(token, (whole, key: string) => {
        if (!/^\d+$/.test(key) && keys.indexOf(key) < 0) keys.push(key);
        return whole;
    });
    return keys;
}

export function textIssues(template: string, fields: Values, positional = false): string[] {
    const issues: string[] = [];
    const remaining = template.replace(token, (_whole, key: string) => {
        if (/^\d+$/.test(key) ? !positional : !Object.prototype.hasOwnProperty.call(fields, key))
            issues.push('不可用的数值引用 {' + key + '}');
        return '';
    });
    if (/[{}]/.test(remaining)) issues.push('数值引用的花括号或名称不完整');
    return issues;
}

/** A replacement can itself contain '$', braces or a card name. Never interpolate it a second time. */
export function renderText(
    template: string,
    fields: Values = gameValues,
    positional: readonly unknown[] = []
): string {
    if (!template || template.indexOf('{') < 0) return template;
    return template.replace(token, (whole, key: string) => {
        if (/^\d+$/.test(key))
            return Number(key) < positional.length ? String(positional[Number(key)]) : whole;
        return Object.prototype.hasOwnProperty.call(fields, key)
            ? String(fields[key] ?? '—')
            : whole;
    });
}
