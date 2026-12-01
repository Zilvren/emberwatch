export const ENTER_LABYRINTH = {
    id: 'enter-labyrinth',
    title: '进入迷宫',
    instruction: '点击营地的石门，确认出发。',
    rewardSupplies: 3,
} as const;

export const CAMP_TASKS = [ENTER_LABYRINTH] as const;
export type CampTask = (typeof CAMP_TASKS)[number];
/** A receipt stores the actual points credited, including zero at the wallet limit. */
export type TaskRewards = Partial<Record<CampTask['id'], number>>;
