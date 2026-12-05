import type { GameReadModel } from '../../core/GameReadModel';

/** Display projections for the persistent shelter, return loot and warehouse exchange. */
export function shelterSummary(game: GameReadModel) {
    const settlement = game.settlement;
    const lost = settlement?.lostOverflow ?? [];
    const clears = game.mapClears[game.scenario.id] ?? 0;
    const progress = `${game.scenario.title} · ${clears ? `已通关 ${clears} 次` : '尚未通关'}`;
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
            'banner/text2': '带回的物资卡已入库，可以兑换后再次出发。',
            'shelter/loot-title': settlement ? '本次带回' : '出发储备',
            'shelter/returned': settlement
                ? `${settlement.returnedCards} 张物资卡已入库`
                : `仓库 ${storedCards} 张物资卡`,
            'shelter/losses': lost.length
                ? `上次返营遗留 ${lost.length} 件（${lost.slice(0, 3).join('、')}${lost.length > 3 ? '等' : ''}）`
                : '安全箱物资失败也能带回',
            'shelter/health': `当前物资点 ${game.supplies}`,
            'shelter/repair-title': '物资卡兑换',
            'shelter/repair-hint': storedCards
                ? `仓库 ${storedCards} 张物资卡 · 可兑换 ${exchangeValue} 点物资`
                : '仓库暂无可兑换的物资卡。',
            'shelter/progress-title': '探索进度',
            'shelter/progress-summary': progress,
            'shelter/progress-hint': '下次出发使用固定初始卡组和初始血量。',
        },
        repairVisible: storedCards > 0,
        repairEnabled: storedCards > 0,
        repairCaption: `兑换全部物资卡 · +${exchangeValue} 物资`,
        doneCaption: '开始下一局',
    };
}
