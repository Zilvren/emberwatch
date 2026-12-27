import type { EnemyAction } from '../content/LabyrinthEnemies';
import type { BattleEnemy, EnemyView, SequenceView } from '../state/EnemyState';
import limits from '../../../config/gameplay/limits.json';

type EnemyLine = EnemyView & { readonly companions?: readonly EnemyView[] };

/** The lead occupies slot zero in both historical and group saves. Slots survive individual defeats. */
export function battleEnemies(battle: BattleEnemy & { companions?: BattleEnemy[] }): BattleEnemy[];
export function battleEnemies(battle: EnemyLine): EnemyView[];
export function battleEnemies(battle: EnemyLine): EnemyView[] {
    return [battle, ...(battle.companions ?? [])];
}

export function hasLivingEnemy(battle: EnemyLine): boolean {
    return battle.hp > 0 || !!battle.companions?.some((enemy) => enemy.hp > 0);
}

export function stepIntent(action: EnemyAction): Pick<BattleEnemy, 'intent' | 'boosted'> {
    return { intent: action === 'prepare' ? 'prepare' : 'attack', boosted: action === 'heavy' };
}

export function intentPerHitDamage(enemy: EnemyView): number {
    return enemy.hp <= 0 || enemy.intent === 'prepare'
        ? 0
        : enemy.boosted
          ? enemy.strongAttack
          : enemy.attack;
}

export function intentDamage(enemy: EnemyView): number {
    return intentPerHitDamage(enemy) * Math.max(1, enemy.hits ?? 1);
}

export function nextEnemyStep(sequence: SequenceView): number {
    return sequence.index + 1 < sequence.actions.length ? sequence.index + 1 : sequence.loopStart;
}

export function nextEnemyAction(battle: {
    readonly intent: 'attack' | 'prepare';
    readonly enemySequence?: SequenceView;
}): EnemyAction {
    const sequence = battle.enemySequence;
    if (sequence) return sequence.actions[nextEnemyStep(sequence)];
    return battle.intent === 'prepare' ? 'heavy' : 'prepare';
}

export function bloodErosionDamage(
    target: Pick<BattleEnemy, 'hp' | 'bloodErosionTurns'>,
    hp = target.hp
): number {
    return target.bloodErosionTurns && hp > 0
        ? Math.min(limits.combat.bloodErosionCap, Math.ceil((hp * limits.combat.bloodErosionPercent) / 100))
        : 0;
}
