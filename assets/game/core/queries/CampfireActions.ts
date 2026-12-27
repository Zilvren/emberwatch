import type { OwnedCard } from '../RulesTypes';
import { upgradedKind } from '../content/SuitCards';

/** Both professions use the actual upgrade catalog, including shared basic cards. */
export function campfireActions(cards: readonly Readonly<OwnedCard>[], healing: number) {
    const deck = cards.filter((card) => upgradedKind(card.kind) !== undefined);
    // A full-health, fully upgraded deck still has to spend the fire explicitly.
    return { deck, restOnly: healing === 0 && deck.length === 0 };
}
