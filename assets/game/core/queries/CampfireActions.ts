import type { OwnedCard } from '../RulesTypes';
import { suitCard, upgradedKind } from '../content/SuitCards';

export type CampfireAction = 'upgrade' | 'remove';

/** A permanent combat card can be changed once per fire. Supply cards stay in the bag. */
export function campfireBlocked(
    cards: readonly Readonly<OwnedCard>[],
    action: CampfireAction,
    id: string,
    stamina: number
): string {
    const current = cards.find((card) => card.id === id);
    if (!current || !suitCard(current.kind)) return '请选择这趟探索中的战斗牌。';
    if (action === 'upgrade') return upgradedKind(current.kind) ? '' : '这张牌已经升级。';
    if (action !== 'remove') return '未知的营火操作。';
    const hasAttack = cards.some((card) => {
        const spec = suitCard(card.kind);
        return (
            card.id !== id &&
            spec?.type === 'attack' &&
            spec.damage > 0 &&
            spec.cost <= stamina &&
            !spec.exhaust
        );
    });
    return hasAttack ? '' : '需要留下一张能稳定打出的攻击牌。';
}
