import type { GameReadModel } from '../../core/GameReadModel';
import { nodeDefinition } from '../../core/content/GameScenario';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { suitCard, upgradedKind, type SuitCard } from '../../core/content/SuitCards';
import { campfireActions } from '../../core/queries/CampfireActions';
import { campfireHealing } from '../../core/queries/ExplorationQueries';
import { phrases } from '../InterfaceText';

const say = phrases('CampfireMenu');

export type CampfirePage = 'deck' | 'heal' | 'upgrade';

export function campfireCardName(card: Pick<SuitCard, 'name' | 'suit'>): string {
    return card.suit === null ? card.name : card.suit + '  ' + card.name;
}

export function campfireOptions(g: GameReadModel) {
    const map = g.extractionMap;
    if (g.phase !== 'rest' || !isSuitScenario(g.scenario) || !map?.activeNode) return;
    const room = nodeDefinition(g.scenario, g.currentNode, null, map);
    if (room?.type !== 'rest') return;
    const used = map.restAction;
    const heal = campfireHealing(g, room.restoreHealth, g.maxHealth);
    const { deck, restOnly } = campfireActions(g.cards, heal);
    const canHeal = !used && (heal > 0 || restOnly);
    const canEdit = !used && deck.length > 0;
    const status = () => {
        if (used === 'upgrade') return say('upgraded', g.day);
        if (used === 'heal' && !restOnly) return say('healed', g.day);
        if (used) return say('rested', g.day);
        if (restOnly) return say('restOnly', g.day);
        if (!canHeal) return say('upgradeOnly', g.day);
        if (!canEdit) return say('healOnly', g.day);
        return say('choice', g.day);
    };
    return {
        deck,
        heal,
        used,
        restOnly,
        canHeal,
        canEdit,
        canLeave: !!used,
        status: status(),
        spent: used ? say('spent') : '',
    };
}

export type CampfireOptions = NonNullable<ReturnType<typeof campfireOptions>>;

/** Duplicate names can refer to different copies and suits. Only the selected ID changes. */
export function campfireSelection(g: GameReadModel, id: string) {
    if (g.phase !== 'rest' || !g.extractionMap?.activeNode || g.extractionMap.restAction) return;
    const card = g.cards.find((c) => c.id === id);
    if (!card) return;
    const before = suitCard(card.kind);
    const upgrade = upgradedKind(card.kind);
    const after = upgrade && suitCard(upgrade);
    if (!before || !after) return;
    return { before, after };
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
