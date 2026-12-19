import { activeEnemyPlan, type EnemyCatalog } from '../content/EnemyCatalog';
import type { EffectType } from '../content/CardTypes';
import type { GameScenario } from '../content/GameScenario';
import {
    ENCOUNTER_OPENING,
    enemyEchoConfig,
    isLabyrinthEnemy,
    resolveEnemySpec,
} from '../content/LabyrinthEnemies';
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
        const definition = resolveEnemySpec(scenario.enemies, enemy);
        const row = isLabyrinthEnemy(enemy) ? catalog.plans[enemy] : undefined;
        const plan = row && activeEnemyPlan(row);
        const hp = groupHealth?.[slot] ?? definition.hp ?? row?.hp;
        const attack = plan?.attack ?? definition.attack;
        const strongAttack = plan?.strongAttack ?? definition.strongAttack;
        if (hp === undefined || attack === undefined || strongAttack === undefined)
            throw new Error('缺少敌人数值 ' + enemy);
        const echoCfg = enemyEchoConfig(enemy);
        if (echoCfg) {
            return {
                enemy,
                hp,
                maxHp: hp,
                attack,
                strongAttack,
                armor: 0,
                hits: echoCfg.defaultHits,
                intent: 'attack',
                boosted: false,
                intentArmor: 0,
                intentGrowth: 0,
                echo: echoCfg.rule,
            };
        }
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

export function resetEnemyEchoIntent(member: BattleEnemy): void {
    const cfg = enemyEchoConfig(member.enemy);
    if (!cfg) return;
    member.intent = 'attack';
    member.boosted = false;
    member.hits = cfg.defaultHits;
    member.intentArmor = 0;
    member.intentGrowth = 0;
}

/** Same-Turn Live Echo: playing damage sets multi-hit attack; non-damage flips THIS turn to Armor + Growth. */
export function applyEnemySameTurnEcho(member: BattleEnemy, cardEffectType: EffectType): boolean {
    if (member.hp <= 0 || !member.echo) return false;
    const cfg = enemyEchoConfig(member.enemy);
    if (!cfg) return false;
    if (member.echo === 'finale-guard') {
        const nextIntent: 'attack' | 'prepare' = cardEffectType === 'damage' ? 'attack' : 'prepare';
        const nextHits = nextIntent === 'attack' ? cfg.defaultHits : 1;
        const nextArmor = nextIntent === 'prepare' ? cfg.armorGain : 0;
        const nextGrowth = nextIntent === 'prepare' ? cfg.growthGain : 0;
        const changed =
            member.intent !== nextIntent ||
            (member.hits ?? 1) !== nextHits ||
            (member.intentArmor ?? 0) !== nextArmor ||
            (member.intentGrowth ?? 0) !== nextGrowth;
        member.intent = nextIntent;
        member.boosted = false;
        member.hits = nextHits;
        member.intentArmor = nextArmor;
        member.intentGrowth = nextGrowth;
        return changed;
    }
    return false;
}

export function advanceEnemyIntent(member: BattleEnemy): void {
    if (member.echo) {
        resetEnemyEchoIntent(member);
        return;
    }
    const step = nextEnemyAction(member);
    if (member.enemySequence) member.enemySequence.index = nextEnemyStep(member.enemySequence);
    Object.assign(member, stepIntent(step));
}
