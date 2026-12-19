import { isSuitEnemy, SUIT_ENEMIES, SUIT_TRAITS as traits } from '../content/SuitEnemies';
import type { EnemyView } from '../state/EnemyState';
import type { CombatCard } from '../RulesTypes';
import {
    actionIndex,
    blockedSquares,
    encounterStrikes,
    guardLoss,
    nextArmor,
    unsafeEnd,
    weakenedDamage,
} from './EncounterPlan';

export { validateEncounter } from './EncounterValidation';

type HandView = EnemyView & {
    readonly hand: readonly Readonly<CombatCard>[];
    readonly companions?: readonly EnemyView[];
};

export function encounterDescription(enemy: EnemyView): string {
    return isSuitEnemy(enemy.enemy) ? SUIT_ENEMIES[enemy.enemy].rule : '';
}

export function encounterIntent(enemy: EnemyView): string {
    const state = enemy.encounter;
    if (!state || enemy.hp <= 0) return '';
    const strikes = encounterStrikes(enemy).map(({ damage, hits }) =>
        hits > 1 ? damage + '×' + hits : String(damage)
    );
    const parts = ['攻击 ' + (strikes.join('＋') || '0')];
    const shave = guardLoss(state),
        armor = nextArmor(state);
    if (shave) parts.push('先削 ' + shave + ' 格挡');
    if (armor) parts.push('随后得 ' + armor + ' 甲');
    if (state.kind === 'e01' && !state.interrupted)
        parts.push('首牌后先打 ' + weakenedDamage(traits.e01.earlyHit, enemy.weak));
    return parts.join(' · ');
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
    const step = actionIndex(s);
    switch (s.kind) {
        case 's01':
            return s.shell ? '薄壳 · 首击减 ' + traits.s01.reduction : '薄壳已破';
        case 's02':
            return s.round === 1 && s.unguarded && weakenedDamage(traits.s02.bite, enemy.weak) > 0
                ? '无格挡时补咬'
                : '';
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
