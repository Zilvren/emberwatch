import { pageSizes } from '../ui/PageSettings';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatCard } from '../../core/RulesTypes';
import { suitPileContext } from './SuitCardContext';
import type { SuitFaceContext } from './SuitFace';
import { phrases } from '../InterfaceText';
const say = phrases('BattlePileModel');

export type BattlePile = 'draw-pile' | 'discard-pile';
export type CombatPile = BattlePile;
export const PILE_TITLES: Record<BattlePile, string> = {
    'draw-pile': say('draw'),
    'discard-pile': say('discard'),
};
export function isCardPile(value: string | null): value is BattlePile {
    return value === 'draw-pile' || value === 'discard-pile';
}
export function isCombatPile(value: string | null): value is CombatPile {
    return isCardPile(value);
}
export interface PileEntry {
    kind: string;
    count: number;
    temporary: boolean;
    suit?: SuitFaceContext;
    boundMove?: string;
    damage?: number;
    cost?: number;
}
export interface SupplyStack { kind: string; count: number; packedWeight: number }
export const PILE_COLUMNS = pageSizes.pile;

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
export function pileCardInstance(game: GameReadModel, card: Readonly<CombatCard>) {
    const effect = game.content.cards[card.kind].effect;
    return {
        temporary: card.temporary,
        ...(card.boundMove ? { boundMove: card.boundMove } : {}),
        ...(card.free ? { cost: 0 } : {}),
        ...(card.damageBonus ? { damage: (effect.amount + card.damageBonus) * (effect.hits ?? 1) } : {}),
    };
}
export function battlePileEntries(game: GameReadModel, pile: BattlePile): PileEntry[] {
    const battle = game.battle;
    function entry(card: Readonly<CombatCard>): PileEntry {
        const suit = suitPileContext(game, card);
        return {
            kind: card.kind, count: 1,
            ...pileCardInstance(game, card),
            ...(suit ? { suit } : {}),
        };
    }
    if (pile === 'discard-pile') return (battle?.discard ?? []).slice().reverse().map(entry);
    const groups = new Map<string, PileEntry>();
    for (const card of battle?.draw ?? []) {
        const item = entry(card);
        const key = [card.kind, card.temporary, card.boundMove, card.damageBonus, card.free, item.suit?.current, item.suit?.discount].join('/');
        const existing = groups.get(key);
        if (existing) existing.count++;
        else groups.set(key, item);
    }
    return Array.from(groups.values()).sort((a, b) =>
        game.content.cards[a.kind].name.localeCompare(game.content.cards[b.kind].name, 'zh-CN') ||
        a.kind.localeCompare(b.kind) || Number(a.temporary) - Number(b.temporary) ||
        (a.suit?.current ?? '').localeCompare(b.suit?.current ?? '') ||
        (a.suit?.discount ?? 0) - (b.suit?.discount ?? 0));
}
