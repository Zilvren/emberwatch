import type { GameReadModel } from '../../core/GameReadModel';
import { phrases } from '../../core/content/GameText';
const say = phrases('ShelterSummaryModel');

/** Display projections for the persistent shelter, return loot and warehouse exchange. */
export function shelterSummary(game: GameReadModel) {
    const settlement = game.settlement;
    const lost = settlement?.lostOverflow ?? [];
    const clears = game.mapClears[game.scenario.id] ?? 0;
    const progress = `${game.scenario.title} · ${clears ? say('cleared', clears) : say('none')}`;
    const stored = game.storedSupplies ?? {};
    let storedCards = 0;
    let exchangeValue = 0;
    for (const kind of Object.keys(stored)) {
        const definition = game.content.cards[kind];
        if (definition?.role !== 'supply') continue;
        storedCards += stored[kind];
        exchangeValue += stored[kind] * (definition.supplyValue ?? 1);
    }
    return {
        values: {
            'banner/text2': say('stored'),
            'shelter/loot-title': settlement ? say('returned') : say('reserves'),
            'shelter/returned': settlement
                ? say('count', settlement.returnedCards)
                : say('total', storedCards),
            'shelter/losses': lost.length
                ? say('remaining', lost.length, lost.slice(0, 3).join('、'), lost.length > 3 ? say('more') : '')
                : say('protected'),
            'shelter/health': say('supplies', game.supplies),
            'shelter/repair-title': say('redeem'),
            'shelter/repair-hint': storedCards
                ? say('stock', storedCards, exchangeValue)
                : say('empty'),
            'shelter/progress-title': say('progress'),
            'shelter/progress-summary': progress,
            'shelter/progress-hint': say('newStarter'),
        },
        exchangeValue,
        repairVisible: storedCards > 0,
        repairEnabled: storedCards > 0,
        repairCaption: say('sellAll', exchangeValue),
        doneCaption: say('start'),
    };
}
