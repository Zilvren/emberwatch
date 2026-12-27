import { activeEnemyPlan, type EnemyCatalog } from '../content/EnemyCatalog';
import type { GameScenario } from '../content/GameScenario';
import { ENCOUNTER_OPENING, isLabyrinthEnemy, resolveEnemySpec } from '../content/LabyrinthEnemies';
import { nextEnemyAction, nextEnemyStep, stepIntent } from '../queries/BattleQueries';
import type { BattleEnemy } from '../state/EnemyState';
import { isSuitEnemy, validEncounter, pairBudget, spawnHealth } from '../content/SuitEnemies';

/** Copy the live plan only at battle entry. A saved fight owns its current step and sequence. */
export function spawnFormation(
    scenario: Pick<GameScenario, 'enemies'>,
    catalog: EnemyCatalog,
    leader: string,
    companions?: readonly string[],
    stage = 1
): BattleEnemy & { companions?: BattleEnemy[] } {
    if (
        companions?.length &&
        (isSuitEnemy(leader) || companions.some(isSuitEnemy)) &&
        !validEncounter([leader, ...companions], false, false)
    )
        throw new Error('无效的双怪编组 ' + [leader, ...companions].join('+'));
    const groupKey = companions?.length ? [leader, ...companions].join('+') : '';
    const formation = pairBudget(groupKey);
    const groupHealth = formation?.hp ?? catalog.formationHealth[groupKey];
    const spawn = (enemy: string, slot: number): BattleEnemy => {
        const definition = resolveEnemySpec(scenario.enemies, enemy);
        const row = isLabyrinthEnemy(enemy) ? catalog.plans[enemy] : undefined;
        const plan = row && activeEnemyPlan(row);
        const hp = groupHealth?.[slot] ?? definition.hp ?? row?.hp;
        const attack = plan?.attack ?? definition.attack;
        const strongAttack = plan?.strongAttack ?? definition.strongAttack;
        if (hp === undefined || attack === undefined || strongAttack === undefined)
            throw new Error('缺少敌人数值 ' + enemy);
        const health = isSuitEnemy(enemy) ? spawnHealth(enemy, hp, stage) : hp;
        const firstStep = slot === 0 ? ENCOUNTER_OPENING.front : ENCOUNTER_OPENING.rear;
        const index = plan ? (firstStep - 1) % plan.actions.length : 0;
        return {
            enemy,
            hp: health,
            maxHp: health,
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
