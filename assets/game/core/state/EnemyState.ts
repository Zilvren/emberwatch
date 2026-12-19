import type { EnemyAction, EnemyEchoRule } from '../content/LabyrinthEnemies';

export interface EnemySequence {
    actions: EnemyAction[];
    index: number;
    loopStart: number;
}

export type SequenceView = Omit<Readonly<EnemySequence>, 'actions'> & {
    readonly actions: readonly EnemyAction[];
};

export interface BattleEnemy {
    enemy: string;
    hp: number;
    maxHp: number;
    attack: number;
    strongAttack: number;
    armor?: number;
    hits?: number;
    intentArmor?: number;
    intentGrowth?: number;
    echo?: EnemyEchoRule;
    bloodErosionTurns?: number;
    intent: 'attack' | 'prepare';
    boosted: boolean;
    enemySequence?: EnemySequence;
}
export type EnemyView = Omit<Readonly<BattleEnemy>, 'enemySequence'> & {
    readonly enemySequence?: SequenceView;
};
