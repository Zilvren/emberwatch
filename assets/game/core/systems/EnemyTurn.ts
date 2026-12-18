import { activeEnemyPlan, type EnemyCatalog } from '../content/EnemyCatalog';
import type { GameScenario } from '../content/GameScenario';
import { ENCOUNTER_OPENING, isLabyrinthEnemy } from '../content/LabyrinthEnemies';
import { nextEnemyAction, nextEnemyStep, stepIntent } from '../queries/BattleQueries';
import type { BattleEnemy } from '../state/EnemyState';

/** Copy the live plan only at battle entry. A saved fight owns its current step and sequence. */
export function spawnFormation(
    scenario: Pick<GameScenario, 'enemies'>,
    catalog: EnemyCatalog,
    leader: string,
    companions?: readonly string[]
): BattleEnemy & { companions?: BattleEnemy[] } {
    const groupHealth = companions?.length
        ? catalog.formationHealth[[leader, ...companions].join('+')]
        : undefined;
    const spawn = (enemy: string, slot: number): BattleEnemy => {
        const definition = scenario.enemies[enemy];
        if (!definition) throw new Error('缺少敌人定义 ' + enemy);
        const row = isLabyrinthEnemy(enemy) ? catalog.plans[enemy] : undefined;
        const plan = row && activeEnemyPlan(row);
        const hp = groupHealth?.[slot] ?? definition.hp ?? row?.hp;
        const attack = plan?.attack ?? definition.attack;
        const strongAttack = plan?.strongAttack ?? definition.strongAttack;
        if (hp === undefined || attack === undefined || strongAttack === undefined)
            throw new Error('缺少敌人数值 ' + enemy);
        const firstStep = slot === 0 ? ENCOUNTER_OPENING.front : ENCOUNTER_OPENING.rear;
        const index = plan ? (firstStep - 1) % plan.actions.length : 0;
        return {
            enemy,
            hp,
            maxHp: hp,
            attack,
            strongAttack,
            ...stepIntent(plan?.actions[index] ?? 'attack'),
            ...(plan
                ? {
                      enemySequence: {
                          actions: [...plan.actions],
                          index,
                          loopStart: plan.loopStart,
                      },
                  }
                : {}),
        };
    };
    const first = spawn(leader, 0);
    return companions?.length
        ? { ...first, companions: companions.map((enemy, i) => spawn(enemy, i + 1)) }
        : first;
}

export function advanceEnemyIntent(member: BattleEnemy): void {
    const step = nextEnemyAction(member);
    if (member.enemySequence) member.enemySequence.index = nextEnemyStep(member.enemySequence);
    Object.assign(member, stepIntent(step));
}
