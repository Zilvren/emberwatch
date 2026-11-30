import type { CampTask, TaskRewards } from '../content/CampTasks';
import { MAX_SUPPLY_POINTS } from '../RulesTypes';

export function completeTask(
    state: { supplies: number; taskRewards: TaskRewards },
    task: CampTask
): number | undefined {
    if (state.taskRewards[task.id] !== undefined) return undefined;
    const paid = Math.min(task.rewardSupplies, MAX_SUPPLY_POINTS - state.supplies);
    state.supplies += paid;
    state.taskRewards[task.id] = paid;
    return paid;
}
