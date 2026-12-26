import { suitCard } from '../../core/content/SuitCards';
import { createGameContent, fourSuitContent, type GameContent } from '../../core/content/ContentRegistry';

/** Isolated workshop opening: the chosen print plus five basic cards, without modifying any run. */
export function previewSuitCard(kind: string): GameContent {
    if (!suitCard(kind)) throw new Error('不能试用这张牌。');
    const hand: Record<string, number> = {};
    const kinds = [kind, 'suit_b1', 'suit_b1', 'suit_b2', 'suit_b2', 'suit_b4'];
    for (const k of kinds) hand[k] = (hand[k] ?? 0) + 1;
    return fourSuitContent(createGameContent(), hand);
}
