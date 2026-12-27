import { activeEffects } from '../../core/state/SuitState';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatCard } from '../../core/RulesTypes';
import { battleEnemies, bloodErosionDamage } from '../../core/queries/BattleQueries';
import type { CardViewOptions } from './CardViewModel';
import { encounterCardHint } from '../../core/queries/EncounterQueries';
import type { SuitFaceContext } from './SuitFace';

/** Pile cards are not being played. Display only changes owned by the instance. */
export function suitPileContext(
    game: GameReadModel,
    entry?: Readonly<CombatCard>
): SuitFaceContext | undefined {
    const turn = activeEffects(game.battle)?.turn;
    if (!turn || !entry) return undefined;
    return {
        current: turn.dye[entry.id],
        discount: turn.discounts[entry.id],
        temporary: entry.temporary,
        retained: turn.retained.indexOf(entry.id) >= 0,
    };
}

export function suitHandContext(
    game: GameReadModel,
    entry: Readonly<CombatCard>,
    slot?: number
): SuitFaceContext | undefined {
    const b = game.battle;
    const effects = activeEffects(b);
    if (!b || !effects) return undefined;
    const preview = game.suitPreview(entry, slot ?? null);
    if (!preview) return undefined;
    return {
        preview,
        temporary: entry.temporary,
        hint: encounterCardHint(b, entry),
        locked: effects.turn.locked,
        gamble: effects.gamble,
        retained: effects.turn.retained.indexOf(entry.id) >= 0,
        colors: effects.turn.colors.length,
        history: effects.history.length,
    };
}

/** Both the initial face and pointer transitions use this path. Never infer an aim from formation order. */
export function handFaceOptions(
    game: GameReadModel, entry: Readonly<CombatCard>, slot?: number
): CardViewOptions {
    const battle = game.battle;
    const victim = battle && slot !== undefined ? battleEnemies(battle)[slot] : undefined;
    const aimed = victim?.hp ? slot : undefined;
    const suit = suitHandContext(game, entry, aimed);
    const def = game.content.cards[entry.kind];
    const warrior = battle?.warrior && game.warriorPreview(entry, aimed);
    const charged = battle?.rage !== undefined && def.effect.rage && battle.rage >= def.effect.rage.threshold;
    return {
        field: true,
        labyrinth: true,
        suit,
        labyrinthCatalog: game.content.catalog.labyrinth,
        profession: game.profession,
        temporary: entry.temporary,
        boundMove: entry.boundMove,
        block: warrior?.block,
        bloodErosionDamage: warrior?.bloodErosionDamage ?? (victim?.hp ? bloodErosionDamage(victim) : 0),
        damage: warrior?.damage ?? (!suit && def.effect.type === 'damage' && (!charged || aimed !== undefined)
            ? game.attackDamage(entry.kind, aimed ?? null, entry.id) : undefined),
        cost: suit?.preview?.cost ?? game.cardCost(entry.kind, entry.id),
        conditionState: suit && def.suit === undefined ? undefined : game.cardConditionState(entry),
    };
}
