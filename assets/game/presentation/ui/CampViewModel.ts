import { renderText } from '../../core/content/RuleText';
import { pageOf } from './PageSettings';
import camp from '../../../config/gameplay/camp.json';
import type { GameReadModel } from '../../core/GameReadModel';
import { CAMP_TASKS } from '../../core/content/CampTasks';
import { stockedCampRelics } from '../../core/content/GateCamp';
import { phrases } from '../InterfaceText';
const say = phrases('CampViewModel');
export { atGateCamp } from '../../core/content/GateCamp';

export const CAMP_PAGES = ['camp-skills', 'camp-warehouse', 'camp-journal', 'camp-keeper', 'camp-class'] as const;
export type CampPage = typeof CAMP_PAGES[number];

export function isCampPage(id: string): id is CampPage {
    return CAMP_PAGES.some(page => id === page);
}

export function campJournalPage(game: Pick<GameReadModel, 'day' | 'taskRewards'>) {
    const task = CAMP_TASKS.find(item => game.taskRewards[item.id] === undefined) ?? CAMP_TASKS[CAMP_TASKS.length - 1];
    const paid = game.taskRewards[task.id];
    return {
        'camp-journal/day': say('day', game.day),
        'camp-journal/heading': paid === undefined ? say('active') : say('completed'),
        'camp-journal/title': task.title,
        'camp-journal/instruction': paid === undefined ? task.instruction : '',
        'camp-journal/reward': paid === undefined ? say('reward', task.rewardSupplies) :
            paid === 0 ? say('full') : say('paid', paid),
    };
}

export const CAMP_SHELF_PAGE_SIZE = camp.shelfSize;

export function campShelfPage<T>(items: readonly T[], page: number, size = CAMP_SHELF_PAGE_SIZE) {
    return pageOf(items, page, size);
}
export type WarehouseTab = 'supplies' | 'relics';

export function warehousePage(game: GameReadModel, page: number, tab: WarehouseTab = 'supplies') {
    const stored = game.storedSupplies ?? {};
    const kinds = tab === 'relics'
        ? stockedCampRelics(game.storedRelics).map(item => item.id)
        : Object.keys(stored).filter(kind => game.content.cards[kind]?.role === 'supply' && stored[kind] > 0);
    if(tab==='supplies') return {current:0,pages:1,items:kinds,slots:kinds.length};
    return { ...campShelfPage(kinds, page), slots: Math.min(kinds.length, CAMP_SHELF_PAGE_SIZE) };
}

const KEEPER_LINES = camp.dialogue.map(row=>({line:renderText(row.line),next:renderText(row.next)}));

export function nextKeeperTopic(current: number): number {
    return (current + 1) % KEEPER_LINES.length;
}

export function keeperDialogue(topic: number) {
    return KEEPER_LINES[topic] ?? KEEPER_LINES[0];
}
