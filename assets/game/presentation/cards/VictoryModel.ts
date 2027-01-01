import type { GameReadModel } from '../../core/GameReadModel';
import { nodeDefinition } from '../../core/content/GameScenario';
import { isSuitScenario } from '../../core/content/SuitExpedition';

/** Field and battle rewards share a picker. A choice made during a fight is not a reward. */
export function cardReward(g: GameReadModel) {
    return g.phase === 'rewards' && g.rewards?.discovery ? g.rewards : null;
}

export function isVictory(g: GameReadModel): boolean {
    const reward = cardReward(g);
    if (!reward || !g.extractionMap) return false;
    const source = reward.source;
    const role = g.extractionMap.map.nodes.find((n) => n.id === source)?.role;
    return role === 'monster' || role === 'elite' || role === 'boss';
}

export function isScavenge(g: GameReadModel): boolean {
    const reward = cardReward(g);
    return !!reward && !!g.extractionMap && isSuitScenario(g.scenario) &&
        nodeDefinition(g.scenario, reward.source, null, g.extractionMap)?.type === 'scavenge';
}

export type OfferKind = 'battle' | 'supply';

export function victoryOffers(g: GameReadModel) {
    const r = g.rewards!;
    const offers: { kind: OfferKind; cards: readonly string[]; current: boolean; name: string }[] =
        [];
    [r.cards, r.nextCards].forEach((cards, index) => {
        if (!cards?.length) return;
        const first = g.content.cards[cards[0]];
        const kind: OfferKind = first.role === 'supply' ? 'supply' : 'battle';
        offers.push({ kind, cards, current: index === 0, name: first.name });
    });
    return offers;
}
