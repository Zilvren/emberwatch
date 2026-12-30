import { weakenedDamage as bloodWeakness } from './WarriorQueries';
import { isSuitEnemy, MONSTER_BOOK, SUIT_ENEMIES, SUIT_TRAITS, type SuitAttack } from '../content/SuitEnemies';
import { monsterMoveName, monsterOrderNotes } from '../content/EncounterReadout';
import { PREVIOUS_ENEMIES, PREVIOUS_TRAITS as traits } from '../content/PreviousEncounters';
import type { EnemyView } from '../state/EnemyState';
import type { Battle, CombatCard } from '../RulesTypes';
import type { ReadonlyValue } from '../state/GameState';
import { activeEffects } from '../state/SuitState';
import { battleEnemies, intentPerHitDamage } from './BattleQueries';
import { suitIncomingStrikes } from './SuitQueries';
import { phrases } from '../content/GameText';
import {
    actionIndex,
    monsterTurn,
    monsterView,
    blockedSquares,
    encounterStrikes,
    guardLoss,
    nextArmor,
    unsafeEnd,
    weakenedDamage,
} from './EncounterPlan';

export { validateEncounter } from './EncounterValidation';
const say = phrases('EnemyIntent');

type HandView = EnemyView & {
    readonly hand: readonly Readonly<CombatCard>[];
    readonly companions?: readonly EnemyView[];
};

export function encounterDescription(enemy: EnemyView): string {
    if (!isSuitEnemy(enemy.enemy)) return '';
    if (enemy.encounter && enemy.encounter.version !== 2) return PREVIOUS_ENEMIES[enemy.enemy].rule;
    return SUIT_ENEMIES[enemy.enemy].rule;
}

export function encounterAbility(enemy: EnemyView): string {
    if (!isSuitEnemy(enemy.enemy)) return '';
    if (enemy.encounter && enemy.encounter.version !== 2)
        return PREVIOUS_ENEMIES[enemy.enemy].ability ?? '';
    return SUIT_ENEMIES[enemy.enemy].ability;
}

/** Only an actual repeated strike uses a multiplier. Additional effects belong in the ability text. */
export function attackReadout(strikes: readonly SuitAttack[]) {
    const total = strikes.reduce((sum, hit) => sum + hit.damage * hit.hits, 0);
    const count = strikes.reduce((sum, hit) => sum + hit.hits, 0);
    const repeated = strikes.length === 1 && count > 1;
    return {
        total,
        count,
        repeated,
        label: repeated ? strikes[0].damage + '×' + count : String(total),
    };
}

export type AttackForecast = ReturnType<typeof attackReadout> & {
    strikes: SuitAttack[];
    loss: number;
};

/** Read the current intent in action order. Block is shared, prevention only consumes a charge
 * when a hit would actually hurt. Never play a turn, draw a card or mutate the live battle. */
export function forecastAttacks(battle: ReadonlyValue<Battle>): AttackForecast[] {
    const effects = activeEffects(battle);
    let block = battle.block;
    let prevented = effects?.preventHits ?? 0;
    return battleEnemies(battle).map((enemy, slot) => {
        if (
            enemy.hp <= 0 ||
            enemy.intent !== 'attack' ||
            slot < (battle.pendingEnemy ?? 0) ||
            enemy.encounter?.acted ||
            battle.calm?.deferred === 'scheduled'
        ) {
            return { strikes: [], ...attackReadout([]), loss: 0 };
        }
        const base = effects
            ? suitIncomingStrikes(effects, enemy)
            : enemy.encounter
              ? encounterStrikes(enemy)
              : [{ damage: intentPerHitDamage(enemy), hits: enemy.hits ?? 1 }];
        const strikes = base.map(hit => ({...hit,damage:bloodWeakness(battle.warrior,enemy,hit.damage)}));
        if (enemy.encounter) block = Math.max(0, block - guardLoss(enemy.encounter));
        let loss = 0;
        for (const { damage, hits } of strikes) {
            for (let index = 0; index < hits; index++) {
                const absorbed = Math.min(block, damage);
                block -= absorbed;
                if (absorbed === damage) continue;
                if (prevented > 0) prevented--;
                else loss += damage - absorbed;
            }
        }
        return { strikes, ...attackReadout(strikes), loss };
    });
}

/** Only the three optional relief windows may briefly annotate the badge.
 * All damage is already in the strike list. The caption never charges the player. */
export function encounterOpportunity(enemy: EnemyView): string {
    const s = enemy.encounter;
    if (s?.version !== 2 || s.acted || enemy.hp <= 0) return '';
    const turn = monsterTurn(enemy, s);
    const n = turn.offered || turn.warning;
    if (!n) return '';
    if (turn.saved) return say('cueSaved', turn.saved);
    if (turn.offered && s.cue?.done) return '';
    const text =
        s.kind === 'e01'
            ? say('cueGuard', n)
            : s.kind === 'e04'
              ? say('cueEdge', n)
              : turn.offered && s.cue?.index === 1
                ? s.cue.firstAttack
                    ? say('cueOther', n)
                    : say('cueAttack', n)
                : say('cueWhite', n);
    return turn.warning ? say('cueNext', text) : text;
}

export function encounterActionNotes(enemy: EnemyView): string[] {
    const state = enemy.encounter;
    if (!state || enemy.hp <= 0) return [];
    const parts: string[] = [];
    if (state.version === 2) {
        const turn = monsterTurn(enemy, state),
            definition = SUIT_ENEMIES[state.kind];
        const move = monsterMoveName(state.kind, definition.moves, turn.action, turn.step, state.plan, say);
        parts.push(definition.tier === 'boss' ? say('bossMove', turn.phase, move) : move);
        if (turn.nextArmor) parts.push(say('chargeArmor', turn.nextArmor));
        else if (enemy.armor) parts.push(say('looseArmor'));
        if (turn.recoil) parts.push(say('selfWound', Math.min(turn.recoil, enemy.hp)));
        if (turn.exposed) parts.push(say('openNext'));
        if (state.plan) {
            if (turn.pawn && !turn.knockdown) parts.push(say(turn.relief ? 'whitePawn' : 'pawnIncoming'));
            parts.push(...monsterOrderNotes(monsterView(enemy, state), turn, definition.moves,
                MONSTER_BOOK, say));
            const length = definition.moves.length;
            const next = monsterMoveName(state.kind, definition.moves, turn.nextAction,
                (turn.step + 1) % length, turn.nextPlan, say);
            parts.push(say('nextMove', next));
        }
        return parts;
    }
    const shave = guardLoss(state),
        armor = nextArmor(state);
    if (shave) parts.push('先削 ' + shave + ' 格挡');
    if (armor) parts.push('随后得 ' + armor + ' 甲');
    if (state.kind === 'e01' && !state.interrupted)
        parts.push('首牌后先打 ' + weakenedDamage(traits.e01.earlyHit, enemy.weak));
    return parts;
}

export function encounterIntent(enemy: EnemyView): string {
    if (!enemy.encounter || enemy.hp <= 0) return '';
    return [
        '攻击 ' + attackReadout(encounterStrikes(enemy)).label,
        ...encounterActionNotes(enemy),
    ].join(' · ');
}

function bellNames(keys: string): string {
    return (
        keys
            .split('')
            .map((key) => (key === 'D' ? '抽牌' : key === 'E' ? '体力' : '重击'))
            .join('、') || '无'
    );
}

function pairNames(keys: string): string {
    return keys
        .split('')
        .map((key) => (key === 'a' ? '攻' : key === 's' ? '技' : '能'))
        .join('');
}

/** Persistent growth and the next condition are kept separate from current damage. */
export function encounterProgress(enemy: EnemyView): string {
    const s = enemy.encounter;
    if (!s || enemy.hp <= 0) return '';
    if (s.version === 2) {
        const turn = monsterTurn(enemy, s),
            moves = SUIT_ENEMIES[s.kind].moves;
        const opportunity = encounterOpportunity(enemy);
        if (opportunity) return opportunity;
        if (s.group && !s.companionAlive) return say('allyFallen');
        switch (s.kind) {
            case 'e03':
                if (turn.action === 1 && enemy.armor) return say('chainReady', enemy.armor);
                break;
            case 'e07':
                return say('heatLevel', turn.counter);
            case 'e11':
                return say('boneLeft', turn.counter);
            case 'e14':
                if (!s.plan) return say('nextMove', moves[turn.nextAction]);
                break;
            case 'b01':
                if (turn.gate) {
                    if (!enemy.armor) return say('gateOpen');
                    const left = say('gateLeft', enemy.armor + '/' + turn.gate.capacity);
                    return left + ' · ' + say('gateRock', turn.gate.damage);
                }
                break;
            case 'b12':
                if (turn.knockdown) return say('pawnCleared');
                if (turn.counter > 0) return say('pawnReady', turn.counter);
                return say(
                    'pawnCharge',
                    SUIT_TRAITS.b12.step - ((enemy.maxHp - enemy.hp) % SUIT_TRAITS.b12.step)
                );
        }
        if (s.plan) return '';
        return say('nextMove', moves[turn.nextAction]);
    }
    const step = actionIndex(s);
    switch (s.kind) {
        case 's01':
            return s.shell ? '薄壳 · 首击减 ' + traits.s01.reduction : '薄壳已破';
        case 's02':
            if (s.round !== 1) return say('expired');
            return s.unguarded && weakenedDamage(traits.s02.bite, enemy.weak) > 0
                ? say('willTrigger')
                : say('stopped');
        case 's03':
            return s.bitten ? '避开左端起手' : s.stumbled ? '首击加 ' + traits.s03.bonus : '';
        case 's04':
            return s.round === 2 ? '拾灰 ' + s.ash + '/' + traits.s04.armorCap : '';
        case 's05':
            return !s.sand ? '' : s.round === 1 ? '用防御盖住砂眼' : '砂眼将爆炸';
        case 's06':
            return s.sharpened ? '磨牙 · 本轮加 ' + traits.s06.bonus : '恰好全挡会磨牙';
        case 's07':
            return s.reduced
                ? '本轮已缩颈'
                : s.previousAttack
                  ? '再打「' + s.previousAttack + '」减 ' + traits.s07.reduction
                  : '';
        case 's08':
            return step === 1
                ? '盾刮 · 获得格挡 ' + s.guards + '/' + traits.s08.guards + ' 次'
                : '';
        case 's09':
            return s.heard ? '听到洗牌声' : '';
        case 's10':
            return step === 0 ? '裂缝剩 ' + s.gaps + ' 道' : '';
        case 's11':
            return '衔钉 ' + s.nails + '/' + traits.s11.nails;
        case 's12':
            return step === 1 ? '下一手缠住最右牌' : s.wrapped ? '缠尾 · 先打标记牌' : '';
        case 's13':
            return '回收至多 ' + traits.s13.armorCap + ' 点剩余格挡';
        case 's14':
            return (
                '助跑 ' +
                (s.struck && s.running < traits.s14.turns ? 0 : s.running) +
                '/' +
                traits.s14.turns
            );
        case 's15':
            return step === 1 ? '下一手遮灯' : s.shadow.length ? '打出任一阴影牌' : '';
        case 'e01':
            return s.interrupted ? '插拳已结算' : '首牌结算后插拳';
        case 'e02':
            return [
                s.stamp && '「' + s.stamp + '」加费 ' + traits.e02.fee,
                s.nextStamp && '下轮「' + s.nextStamp + '」',
            ]
                .filter(Boolean)
                .join(' · ');
        case 'e03':
            return '锁环 ' + s.locks + '/' + traits.e03.locks + (step === 1 ? ' · 出手补满' : '');
        case 'e04':
            return s.lastPair.length === traits.e04.length
                ? '避免重复 ' + pairNames(s.lastPair)
                : '记住前 ' + traits.e04.length + ' 张牌型';
        case 'e06':
            return s.crossed
                ? '已跨侧'
                : s.side
                  ? '已出' + (s.side === 'L' ? '左' : '右') + '列'
                  : '跨侧得 ' + traits.e06.armor + ' 甲';
        case 'e07':
            return step === 0 ? '锻造 · 下轮 ' + s.forged + ' 甲' : '';
        case 'e08':
            return step === 1
                ? '下轮点名最高费'
                : s.named
                  ? '收声 · 加伤 ' + s.noise + '/' + traits.e08.bonusCap
                  : '';
        case 'e11':
            return step === 0
                ? '下轮第 ' + traits.e11.leftSlot + '、' + traits.e11.rightSlot + ' 位埋刺'
                : '地刺 ' + (Number(!!s.leftSpike) + Number(!!s.rightSpike)) + ' 枚';
        case 'e14':
            return (
                '剩 ' +
                s.seals.length +
                ' 张恶签' +
                (s.surcharge && s.seals.length ? ' · 加费 ' + traits.e14.fee : '')
            );
        case 'e15':
            return step === 0
                ? '下轮需 ' + traits.e15.damageGoal + ' 伤与 ' + traits.e15.blockGoal + ' 格挡'
                : step === 1
                  ? '伤害 ' +
                    s.dealt +
                    '/' +
                    traits.e15.damageGoal +
                    ' · ' +
                    (s.defended ? '已挡右钺' : '需 ' + traits.e15.blockGoal + ' 格挡')
                  : '';
        case 'b01':
            return (
                ['两端安全 · 关门后封左', '首张避左 · 关门后封右', '首张避左、次张避右'][s.doors] +
                ' · 撞闩 ' +
                s.bars +
                '/' +
                traits.b01.barCap
            );
        case 'b05':
            return (
                '力量 ' +
                s.strength +
                '/' +
                traits.b05.strengthCap +
                ' · 熔炉 ' +
                s.furnace +
                '/' +
                traits.b05.smelt +
                ' · 砝码 ' +
                Math.floor(s.spent / traits.b05.cost) +
                '/' +
                traits.b05.weightCap
            );
        case 'b07':
            return '已熔 ' + bellNames(s.learned) + ' · 响钟 ' + bellNames(s.ringing);
        case 'b10':
            return (
                '左 ' +
                s.leftEcho +
                ' 右 ' +
                s.rightEcho +
                ' · 已调准' +
                (s.tunedLeft && s.tunedRight
                    ? '双侧'
                    : s.tunedLeft
                      ? '左侧'
                      : s.tunedRight
                        ? '右侧'
                        : ' 0 侧')
            );
        case 'b12':
            return (
                '站位 ' +
                s.position +
                ' · 封格 ' +
                blockedSquares(s).join('、') +
                ' · 占地 ' +
                s.occupied.length +
                '/' +
                traits.b12.occupiedCap
            );
    }
}

export function encounterCardHint(b: HandView, card: Readonly<CombatCard>): string {
    const index = b.hand.findIndex((c) => c.id === card.id);
    if (index < 0) return '';
    const hints: string[] = [];
    for (const enemy of [b, ...(b.companions ?? [])]) {
        const s = enemy.encounter;
        if (!s || enemy.hp <= 0) continue;
        if (s.version === 2) {
            if (s.kind === 'e04' && s.cue && !s.cue.done && s.cue.edge === card.id)
                hints.push(say('cueMarked'));
            continue;
        }
        switch (s.kind) {
            case 's03':
                if (s.bitten === card.id) hints.push('绊手');
                break;
            case 's12':
                if (s.wrapped === card.id) hints.push('缠尾');
                break;
            case 's15':
                if (s.shadow.indexOf(card.id) >= 0) hints.push('阴影');
                break;
            case 'e06':
                if (!s.crossed) hints.push(s.left.indexOf(card.id) >= 0 ? '左列' : '右列');
                break;
            case 'e08':
                if (s.named === card.id) hints.push('点名');
                break;
            case 'e11':
                if (s.leftSpike === card.id || s.rightSpike === card.id)
                    hints.push('地刺 ' + weakenedDamage(traits.e11.spike, enemy.weak));
                break;
            case 'e14':
                if (s.seals.indexOf(card.id) >= 0)
                    hints.push(s.surcharge ? '恶签 +' + traits.e14.fee + '费' : '恶签');
                break;
            case 'b01':
                if (s.bars < traits.b01.barCap && unsafeEnd(s, index, b.hand.length))
                    hints.push('敌攻 +' + weakenedDamage(traits.b01.barDamage, enemy.weak));
                break;
        }
    }
    return hints.join(' · ');
}
