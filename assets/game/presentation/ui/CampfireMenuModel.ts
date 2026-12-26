import type { GameReadModel } from '../../core/GameReadModel';
import { nodeDefinition } from '../../core/content/GameScenario';
import { expeditionStamina, isSuitScenario } from '../../core/content/SuitExpedition';
import { suitCard, upgradedKind, type SuitCard } from '../../core/content/SuitCards';
import { campfireBlocked, type CampfireAction } from '../../core/queries/CampfireActions';
import { isBattleCard } from '../../core/content/CardCatalog';

export type CampfirePage = 'deck' | 'heal' | CampfireAction;

export function campfireCardName(card: Pick<SuitCard, 'name' | 'suit'>): string {
    return card.suit === null ? card.name : card.suit + '  ' + card.name;
}

const outcomes = { heal: '已恢复血量', upgrade: '已升级一张牌', remove: '已移除一张牌' };

/** V1 has a repeatable rest and the recipe book. Only a live V2 fire owns a single choice. */
export function campfireOptions(g: GameReadModel) {
    const map = g.extractionMap;
    if (g.phase !== 'rest' || !isSuitScenario(g.scenario) || !map?.activeNode) return;
    const room = nodeDefinition(g.scenario, g.currentNode, null, map);
    if (room?.type !== 'rest') return;
    const used = map.restAction;
    const heal = Math.max(0, Math.min(room.restoreHealth, g.maxHealth - g.health));
    const deck = g.cards.filter(
        (c) => g.content.cards[c.kind] && isBattleCard(g.content.cards[c.kind])
    );
    return {
        deck,
        heal,
        used,
        status: '第 ' + g.day + ' 天 · ' + (used ? outcomes[used] : '恢复、升级、移除三选一'),
        canHeal: !used && heal > 0,
        canEdit: !used && deck.length > 0,
    };
}

export type CampfireOptions = NonNullable<ReturnType<typeof campfireOptions>>;

/** Keep duplicate cards separate, including duplicate names printed in different suits. */
export function campfireSelection(g: GameReadModel, id: string) {
    const card = g.cards.find((c) => c.id === id);
    const definition = card && g.content.cards[card.kind];
    const before =
        card &&
        (suitCard(card.kind) ??
            (definition && isBattleCard(definition)
                ? {
                      id: card.kind,
                      name: definition.name,
                      cost: definition.cost,
                      text: definition.text,
                      suit: null,
                  }
                : undefined));
    if (!before) return;
    const upgrade = upgradedKind(before.id);
    const stamina = expeditionStamina(g.entryTier, true);
    const reason = (action: CampfireAction) =>
        g.extractionMap?.restAction
            ? '这处营火已经使用。'
            : campfireBlocked(g.cards, action, id, stamina, g.content.cards);
    return {
        before,
        after: upgrade ? suitCard(upgrade) : undefined,
        upgradeBlocked: reason('upgrade'),
        removeBlocked: reason('remove'),
        copies: g.cards.filter((c) => c.kind === before.id).length,
    };
}

/** In the same local units as RestControls. Leave the top HUD and lower exit bar clear. */
export function campfireLayout(width: number, height: number, cardCount: number, page: number) {
    const w = Math.min(1340, width - 48);
    const h = Math.min(760, height - 110);
    const columns = Math.max(2, Math.min(5, Math.floor((w - 36) / 203)));
    const pages = Math.max(1, Math.ceil(cardCount / columns));
    const current = Math.min(pages - 1, Math.max(0, page));
    const offset = current * columns;
    const visible = Math.max(0, Math.min(columns, cardCount - offset));
    const pitch = (w - 56) / columns;
    const cardScale = Math.min(1.04, (pitch - 16) / 236, (h - 248) / 345);
    const textHeight = Math.min(124, Math.max(86, h * 0.16));
    const detailScale = Math.min(1.04, (w * 0.44 - 20) / 236, (h - 278 - textHeight) / 345);
    const footerY = -h / 2 + 49;
    const left = Math.min(w * 0.242, 294);
    return {
        w,
        h,
        columns,
        pages,
        current,
        offset,
        visible,
        cardScale,
        detailScale,
        textHeight,
        footerY,
        cardX: (index: number) => (index - (visible - 1) / 2) * pitch,
        cardY: 12,
        columnX: left,
        detailY: footerY + 56 + textHeight + 12 + (detailScale * 345) / 2,
        bodyY: footerY + 56 + textHeight / 2,
        columnWidth: Math.min(w * 0.44, 548),
    };
}
