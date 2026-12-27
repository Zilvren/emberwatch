import type { CardDefinition, RageEffect } from '../content/CardCatalog';
import limits from '../../../config/gameplay/limits.json';
import type { BattleEnemy } from '../state/EnemyState';
import type { Battle } from '../RulesTypes';
import { bloodErosionDamage } from '../queries/BattleQueries';
import { labyrinthDamage } from './LabyrinthCombat';

export interface DamageCalculationInput {
    readonly card: CardDefinition;
    readonly battle: Battle | null;
    readonly strength: number;
    readonly playedCard: boolean;
    readonly target?: BattleEnemy | null;
    readonly rage?: RageEffect;
}

export interface DamageBreakdown {
    readonly base: number;
    readonly conditionalBonus: number;
    readonly additive: number;
    readonly hits: number;
    readonly afterHits: number;
    readonly afterLabyrinth: number;
    readonly percentMaxHp: number;
    readonly bloodErosion: number;
    readonly total: number;
}

/**
 * Strict Slay-the-Spire style staged damage pipeline shared 1:1 between UI preview and queued combat execution:
 * 1. Base + conditional card bonus (or charged rage override)
 * 2. Additive modifiers (strength + fist damageBonus)
 * 3. Multi-hit scaling
 * 4. Labyrinth / Calm calibration modifiers
 * 5. Post-hit extras (rage %maxHp + enemy blood erosion)
 */
export function calculateAttackDamage(input: DamageCalculationInput): DamageBreakdown {
    const { card, battle, strength, playedCard, target, rage } = input;
    const effect = card.effect;
    if (effect.type !== 'damage') {
        return {
            base: 0,
            conditionalBonus: 0,
            additive: 0,
            hits: 0,
            afterHits: 0,
            afterLabyrinth: 0,
            percentMaxHp: 0,
            bloodErosion: 0,
            total: 0,
        };
    }

    // Stage 1: Base & card-local condition bonus
    const triggered =
        effect.bonusWhen === 'after-attack'
            ? !!battle?.attackedThisTurn
            : effect.bonusWhen === 'behind-cover' && (battle?.block ?? 0) >= limits.combat.coverBlock;
    const conditionalBonus = !rage?.damage && triggered ? (effect.bonus ?? 0) : 0;
    const base = rage?.damage ?? effect.amount + conditionalBonus;

    // Stage 2: Additive modifiers (strength + faction bonus)
    const factionBonus = card.fist ? (battle?.fist?.damageBonus ?? 0) : 0;
    const additive = strength + factionBonus;

    // Stage 3: Multi-hit scaling
    const hits = effect.hits ?? 1;
    const afterHits = (base + additive) * hits;

    if (!battle) {
        return {
            base,
            conditionalBonus,
            additive,
            hits,
            afterHits,
            afterLabyrinth: afterHits,
            percentMaxHp: 0,
            bloodErosion: 0,
            total: afterHits,
        };
    }

    // Stage 4: Labyrinth / Calm multipliers & deferred bonus
    const enemy = target === undefined ? battle : target;
    const afterLabyrinth = labyrinthDamage(battle, card, afterHits);

    // Stage 5: Post-calculation extras (%maxHp + blood erosion)
    const percentMaxHp = enemy && rage?.damagePercentMaxHp
        ? Math.ceil(enemy.maxHp * rage.damagePercentMaxHp)
        : 0;
    const bloodErosion = playedCard && enemy ? bloodErosionDamage(enemy) : 0;
    const total = afterLabyrinth + percentMaxHp + bloodErosion;

    return {
        base,
        conditionalBonus,
        additive,
        hits,
        afterHits,
        afterLabyrinth,
        percentMaxHp,
        bloodErosion,
        total,
    };
}
