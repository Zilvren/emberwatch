import chapter from '../../../config/gameplay/chapter.json';
import type { SaveIndicator } from '../../application/RunPersistence';
import limits from '../../../config/gameplay/limits.json';
import { phrases } from '../InterfaceText';
const say = phrases('StatusBarModel');
export type StatusTone = 'normal' | 'warning' | 'danger';
export interface StatusBarInput {
    day: number;
    supplies: number;
    health: number;
    healthMax: number;
    deckCount: number;
    saveStatus: string;
    saveIndicator?: SaveIndicator;
    muted: boolean;
    actionsEnabled: boolean;
    healthVisible?: boolean;
    round?: number;
    rulesNotice?: string;
    recipesVisible?: boolean;
    shoulderBattle?: boolean;
    stoneRail?: boolean;
}
export const defaultStatus: StatusBarInput = {
    day: chapter.initialDay, supplies: chapter.initialSupplies, health: chapter.initialHealth,
    healthMax: chapter.maxHealth, deckCount: 0,
    saveStatus: say('saved'), muted: false, actionsEnabled: true,
};
export function statusBarView(input: Readonly<StatusBarInput>) {
    const save = input.saveStatus;
    // Live play uses the storage signal. Standalone component previews still pass a caption only.
    const indicator = input.saveIndicator ?? (/失败|原存档/.test(save) ? 'danger'
        : /备份/.test(save) ? 'warning' : /不存档|不保存/.test(save) ? 'unsaved' : 'normal');
    const saveTone: StatusTone = indicator === 'unsaved' ? 'normal' : indicator;
    const healthTone: StatusTone = input.health <= limits.warnings.health ? 'danger' : 'normal';
    return {
        day: say('day', input.day), round: input.round ? say('turn', input.round) : '',
        supplies: String(input.supplies),
        suppliesTone: (input.supplies <= limits.warnings.supplies ? 'warning' : 'normal') as StatusTone,
        health: `${input.health} / ${input.healthMax}`, healthTone,
        healthRatio: input.healthMax ? Math.max(0, Math.min(1, input.health / input.healthMax)) : 0,
        bag: say('deck', input.deckCount), save, saveTone,
        saveSymbol: saveTone === 'danger' ? 'warning' : indicator === 'unsaved' ? 'unsaved' : 'saved',
        audio: input.muted ? say('muted') : say('sound'), actionsEnabled: input.actionsEnabled,
        rulesNotice: input.rulesNotice ?? '',
    };
}
