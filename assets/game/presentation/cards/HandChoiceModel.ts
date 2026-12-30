import type { ReadonlyValue } from '../../core/state/GameState';
import type { SuitBattleState } from '../../core/state/SuitState';

/** A rule prompt names individual cards, even when their art, cost or names are identical. */
export function handChoiceModel(state?: ReadonlyValue<SuitBattleState>) {
    if (!state?.choice) return;
    const task = state.stack[state.stack.length - 1];
    if (task?.step !== 'retain' && !(task?.step === 'dye' && task.color)) return;
    const choices = state.choice.options;
    if (!choices.length || !choices.every((c) => c.kind)) return;
    const allowed = new Set(choices.map((c) => c.id));
    return {
        mode: task.step,
        suit: task.step === 'dye' ? task.color : undefined,
        remaining: task.step === 'dye' ? task.count : 1,
        allowed: (id: string) => allowed.has(id),
    };
}
export type HandChoiceModel = NonNullable<ReturnType<typeof handChoiceModel>>;
