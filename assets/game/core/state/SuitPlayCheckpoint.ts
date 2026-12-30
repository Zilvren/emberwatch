import type { Battle } from '../RulesTypes';

/** Only a manual card still awaiting its forward or dye choice can be withdrawn.
 * Natural rolls, auto plays, wagers and optional back steps have their own semantics. */
export function pendingSuitDecision(battle: Battle | null, cardId: string): boolean {
    const s = battle?.suit;
    if (!s?.choice || battle?.pendingEnemy !== undefined || battle?.cardChoice) return false;
    const task = s.stack[s.stack.length - 1];
    if (task?.step !== 'dye' && !(task?.step === 'move' && task.direction === 'forward')) return false;
    return s.stack.some(step => step.step === 'finish' && !step.auto && step.card.id === cardId);
}
