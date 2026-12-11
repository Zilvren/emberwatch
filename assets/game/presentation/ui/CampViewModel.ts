import type { GameReadModel } from '../../core/GameReadModel';
import { CAMP_TASKS } from '../../core/content/CampTasks';
import { stockedCampRelics } from '../../core/content/GateCamp';
export { atGateCamp } from '../../core/content/GateCamp';

export const CAMP_PAGES = ['camp-skills', 'camp-warehouse', 'camp-journal', 'camp-keeper'] as const;
export type CampPage = typeof CAMP_PAGES[number];

export function isCampPage(id: string): id is CampPage {
    return CAMP_PAGES.some(page => id === page);
}

export function campJournalPage(game: Pick<GameReadModel, 'day' | 'taskRewards'>) {
    const task = CAMP_TASKS.find(item => game.taskRewards[item.id] === undefined) ?? CAMP_TASKS[CAMP_TASKS.length - 1];
    const paid = game.taskRewards[task.id];
    return {
        'camp-journal/day': `第 ${game.day} 天`,
        'camp-journal/heading': paid === undefined ? '当前任务' : '已完成',
        'camp-journal/title': task.title,
        'camp-journal/instruction': paid === undefined ? task.instruction : '',
        'camp-journal/reward': paid === undefined ? `任务奖励　${task.rewardSupplies} 物资点` :
            paid === 0 ? '物资点已满' : `已获得　${paid} 物资点`,
    };
}

export const CAMP_SHELF_PAGE_SIZE = 6;

export function campShelfPage<T>(items: readonly T[], page: number) {
    const pages = Math.max(1, Math.ceil(items.length / CAMP_SHELF_PAGE_SIZE));
    const current = Math.max(0, Math.min(page, pages - 1));
    const first = current * CAMP_SHELF_PAGE_SIZE;
    return { current, pages, items: items.slice(first, first + CAMP_SHELF_PAGE_SIZE) };
}
export type WarehouseTab = 'supplies' | 'relics';

export function warehousePage(game: GameReadModel, page: number, tab: WarehouseTab = 'supplies') {
    const stored = game.storedSupplies ?? {};
    const kinds = tab === 'relics'
        ? stockedCampRelics(game.storedRelics).map(item => item.id)
        : Object.keys(stored).filter(kind => game.content.cards[kind]?.role === 'supply' && stored[kind] > 0);
    return { ...campShelfPage(kinds, page), slots: Math.min(kinds.length, CAMP_SHELF_PAGE_SIZE) };
}

const KEEPER_LINES = [
    { line: '“换来的遗物先存在仓库。每次进门带上一件，走完这一趟，它的用处也就尽了。”', next: '问问练功的事' },
    { line: '“左边那盏灯是给练功的人留的。牌能丢，自己学会的本事，门收不走。”', next: '问问仓库的事' },
    { line: '“右边的仓库分开放物资卡和遗物。缺物资点时，可以在那儿卖物资卡。”', next: '问问遗物的事' },
];

export function nextKeeperTopic(current: number): number {
    return (current + 1) % KEEPER_LINES.length;
}

export function keeperDialogue(topic: number) {
    return KEEPER_LINES[topic];
}
