import { gameValues, renderText } from './RuleText';
import camp from '../../../config/gameplay/camp.json';
import { freezeData } from './ImmutableData';

type TaskId = keyof typeof camp.tasks;
export const CAMP_TASKS = freezeData(
    (Object.keys(camp.tasks) as TaskId[]).map((id) => {
        const task=camp.tasks[id];
        const fields={...gameValues,rewardSupplies:task.rewardSupplies};
        return {id,...task,instruction:renderText(task.instruction,fields)};
    })
);
export const ENTER_LABYRINTH = CAMP_TASKS.find((task) => task.id === 'enter-labyrinth')!;
export type CampTask = (typeof CAMP_TASKS)[number];
/** A receipt stores the actual points credited, including zero at the wallet limit. */
export type TaskRewards = Partial<Record<CampTask['id'], number>>;
