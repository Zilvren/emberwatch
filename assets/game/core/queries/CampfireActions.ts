import type { OwnedCard } from '../RulesTypes';
import { suitCard, upgradedKind } from '../content/SuitCards';
import { isBattleCard, type CardDefinition } from '../content/CardCatalog';

export type CampfireAction = 'upgrade' | 'remove';

/** A permanent combat card can be changed once per fire. Supply cards stay in the bag. */
export function campfireBlocked(
    cards: readonly Readonly<OwnedCard>[],
    action: CampfireAction,
    id: string,
    stamina: number,
    definitions?: Readonly<
        Record<
            string,
            Pick<CardDefinition, 'role' | 'cost' | 'oncePerBattle'> & {
                readonly effect: { readonly type: string; readonly amount: number };
            }
        >
    >
): string {
    const current = cards.find((card) => card.id === id);
    if (!current) return '请选择这趟探索中的战斗牌。';
    const definition = definitions?.[current.kind];
    if (!suitCard(current.kind)) {
        if (!definition || !isBattleCard(definition)) return '请选择这趟探索中的战斗牌。';
        if (action === 'upgrade') return '此牌没有升级版。';
    }
    if (action === 'upgrade') return upgradedKind(current.kind) ? '' : '这张牌已经升级。';
    if (action !== 'remove') return '未知的营火操作。';
    const hasAttack = cards.some((card) => {
        const spec = suitCard(card.kind);
        const plain = definitions?.[card.kind];
        if (!spec && plain)
            return (
                card.id !== id &&
                plain.effect.type === 'damage' &&
                plain.effect.amount > 0 &&
                plain.cost <= stamina &&
                !plain.oncePerBattle
            );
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
