import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatCard } from '../../core/SurvivalGame';

export type CombatPile = 'draw-pile' | 'discard-pile';
export type BattlePile = CombatPile | 'supply-bag';
export const PILE_TITLES: Record<BattlePile, string> = {
    'draw-pile': '抽牌堆', 'discard-pile': '弃牌堆', 'supply-bag': '物资背包',
};
export function isCombatPile(value: string | null): value is CombatPile {
    return value === 'draw-pile' || value === 'discard-pile';
}
export function isCardPile(value: string | null): value is BattlePile {
    return isCombatPile(value) || value === 'supply-bag';
}
export interface SupplyStack { kind: string; count: number; packedWeight: number }
export const PILE_PAGE_SIZE = 3;

export function combatPileCards(game: GameReadModel, pile: CombatPile): Readonly<CombatCard>[] {
    const battle = game.battle;
    if (!battle) return [];
    if (pile === 'discard-pile') return battle.discard.slice().reverse();
    return battle.draw.slice().sort((a, b) =>
        game.content.cards[a.kind].name.localeCompare(game.content.cards[b.kind].name, 'zh-CN') ||
        a.kind.localeCompare(b.kind) || Number(a.temporary) - Number(b.temporary));
}

export function supplyBagEntries(game: GameReadModel): SupplyStack[] {
    const groups = new Map<string, SupplyStack>();
    for (const card of game.cards) {
        const definition = game.content.cards[card.kind];
        if (definition.role !== 'supply') continue;
        const packedWeight = card.packedWeight ?? definition.weight;
        const key = card.kind + '/' + packedWeight;
        const existing = groups.get(key);
        if (existing) existing.count++;
        else groups.set(key, { kind: card.kind, count: 1, packedWeight });
    }
    return Array.from(groups.values()).sort((a, b) =>
        game.content.cards[a.kind].name.localeCompare(game.content.cards[b.kind].name, 'zh-CN') ||
        a.kind.localeCompare(b.kind) || a.packedWeight - b.packedWeight);
}
