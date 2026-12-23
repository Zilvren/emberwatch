import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatCard } from '../../core/RulesTypes';
import { battleEnemies } from '../../core/queries/BattleQueries';
import { encounterCardHint } from '../../core/queries/EncounterQueries';
import type { SuitFaceContext } from './SuitFace';

/** Pile cards are not being played. Display only changes owned by the instance. */
export function suitPileContext(
    game: GameReadModel,
    entry?: Readonly<CombatCard>
): SuitFaceContext | undefined {
    const turn = game.battle?.suit?.turn;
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
    if (!b?.suit) return undefined;
    const preview = game.suitPreview(entry, slot);
    if (!preview) return undefined;
    const ctx: SuitFaceContext = {
        preview,
        temporary: entry.temporary,
        hint: encounterCardHint(b, entry),
        locked: b.suit.turn.locked,
        gamble: b.suit.gamble,
        retained: b.suit.turn.retained.indexOf(entry.id) >= 0,
        colors: b.suit.turn.colors.length,
        history: b.suit.history.length,
    };
    if (b.companions?.length && (preview.totalDamage || preview.all || preview.target)) {
        const targets: string[] = [],
            damage: number[] = [];
        let differs = false;
        battleEnemies(b).forEach((enemy, index) => {
            if (!enemy.hp) return;
            const p = index === slot ? preview : game.suitPreview(entry, index);
            if (!p) return;
            if (p.totalDamage !== preview.totalDamage || p.block !== preview.block) differs = true;
            damage.push(p.totalDamage);
            targets.push(
                '敌人 ' +
                    (index + 1) +
                    ' · ' +
                    p.totalDamage +
                    ' 伤害' +
                    (p.block ? '，' + p.block + ' 格挡' : '')
            );
        });
        if (differs) {
            ctx.targets = targets.join('\n');
            if (preview.all) ctx.areaDamage = damage;
        }
    }
    return ctx;
}
