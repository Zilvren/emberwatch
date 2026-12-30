import { suitCard, type CardSuit, type SuitCard } from '../../core/content/SuitCards';
import { cardTemplate, type Profession } from '../../core/content/Professions';
import type { SuitPreview } from '../../core/state/SuitState';

/** Cards outside combat keep their printed effects. Piles retain instance changes without spending shared credit. */
export interface SuitFaceContext {
    damage?: number;
    preview?: SuitPreview;
    current?: CardSuit;
    discount?: number;
    temporary?: boolean;
    hint?: string;
    locked?: boolean;
    gamble?: boolean;
    retained?: boolean;
    history?: number;
    colors?: number;
}

export interface SuitMark {
    original: CardSuit;
    current: CardSuit;
    onSuit?: boolean;
    hint: string;
    temporary: boolean;
    retained?: boolean;
}

/** Canonical coordinates on the 224 × 340 face. Keep the cost flame and the title clear. */
export function suitMarkLayout(mark: SuitMark, room = 224) {
    const changed = mark.current !== mark.original;
    const symbol = changed ? (mark.original ?? '') + '→' + mark.current : mark.current ?? '';
    const width = changed ? 68 : 40;
    const status = [mark.onSuit && '当令', mark.temporary && '临时', mark.retained && '保留']
        .filter(Boolean)
        .join(' · ');
    const full = [
        { text: symbol, left: 70, top: 14, width, height: 36, font: changed ? 24 : 30 },
        {
            text: status,
            left: 74 + width,
            top: 17,
            width: status.length > 2 ? 136 - width : 52,
            height: 30,
            font: 18,
        },
        {
            text: mark.hint,
            left: 70,
            top: 54,
            width: Math.min(140, 17 * mark.hint.length + 17),
            height: 30,
            font: 17,
        },
    ];
    if (full.every((item) => !item.text || item.left + item.width <= room)) return full;
    // In a dense fan the next card masks the right side. Stack the same marks in the visible
    // strip, below the flame only when they no longer fit beside it. Lifting restores full width.
    const below = room < (changed ? 136 : 117);
    const left = below ? 10 : 70;
    const space = Math.max(32, room - left - 2);
    return full.map((item, index) => ({
        ...item,
        left,
        top: (below ? 81 : 14) + [0, 40, 74][index],
        width: Math.min(item.width, space),
    }));
}

export const suitNames = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
/** One atlas order for native hands and the workshop. Null is the engraved question mark. */
export function suitDividerIndex(
    current: CardSuit | undefined,
    ready: boolean,
    template?: ReturnType<typeof cardTemplate>
): number {
    if (template === 'standard') return 11;
    if (template === 'supply' || current === undefined) return 10;
    const face = current === null ? 0 : '♠♦♣♥'.indexOf(current) + 1;
    return face + (ready ? 5 : 0);
}

export function dividerFrame(spec: {
    columns: number; inset: number; strideX: number; strideY: number; width: number; height: number;
}, index: number): [number, number, number, number] {
    return [spec.inset + (index % spec.columns) * spec.strideX,
        spec.inset + Math.floor(index / spec.columns) * spec.strideY, spec.width, spec.height];
}

export function dividerLayout(dividerY: number, gemSize = 44) {
    const centerY = dividerY - 71.5;
    // Keep the bronze point above the title when the workshop resizes the relic.
    return { centerY, height: 48, relicY: centerY + 20 - 0.45 * gemSize };
}
const suitText = (suit: CardSuit) => suit === null ? '无花色' : suit + suitNames[suit];
const types = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const grade = { basic: '基础', common: '普通', rare: '稀有', scarce: '罕见' };

function shortEffect(d: SuitCard, ctx: SuitFaceContext): [string, string] {
    const p = ctx.preview,
        damage = p?.damage ?? ctx.damage ?? d.damage,
        hits = p?.hits ?? d.hits,
        block = p?.block ?? d.block;
    const attack =
        hits === 1
            ? '造成 ' + damage + ' 点伤害'
            : p && damage !== p.nextDamage
              ? p.totalDamage + ' 伤害 · ' + hits + ' 段'
              : damage + ' × ' + hits + ' 伤害';
    const area = '全体 ' + damage + ' 伤害';
    const guard = '获得 ' + block + ' 格挡',
        draw = '抽 ' + (p?.draw ?? d.draw) + ' 张牌';
    const stopped = ctx.gamble ? '赌局中' : ctx.locked ? '骰面已固定' : '';
    const forward = stopped || '指定前进一次';
    const weak = d.weak + ' 层虚弱',
        booster = '当令时改为 ' + d.boost + ' 点';
    switch (d.code) {
        case 'B1':
            return [attack, ''];
        case 'B2':
            return [guard, ''];
        case 'B3':
            return [attack, booster];
        case 'B4':
            return [attack, forward];
        case '01':
            return [attack, '得 ' + d.chips + ' 枚，可押 ' + d.stake];
        case '02':
            return [area, ''];
        case '03':
            return [
                p?.chipCost ? '全兑 ' + damage + ' 伤害' : attack,
                '每兑一枚 +' + d.boost + ' 伤害',
            ];
        case '04':
            return [attack, '每张同骰面手牌 +' + d.boost];
        case '05':
            return [attack, '异色当令连打变 ' + d.boost];
        case '06':
            return [attack, '两击之间施加 ' + d.vulnerable + ' 易伤'];
        case '07':
            return [attack, '无其他攻击牌再打 ' + d.boost];
        case '08':
            return [p?.all ? area : attack, '三灯起群伤 ' + d.boost];
        case '09':
            return [attack, stopped || '四灯前进并再攻'];
        case '10':
            return [attack, '赌单押中群伤 ' + d.boost];
        case '11':
            return [
                p ? '反扑 ' + damage + ' 伤害' : attack,
                p?.counterDamage !== undefined
                    ? '清池 ' + p.counterDamage + ' 伤害'
                    : '亏损反击，清池每枚 +' + d.boost,
            ];
        case '12':
            return [area, '本回合每张当令染牌 +' + d.boost];
        case '13':
            return ['当令换色追击 ' + d.damage, '每次满轮群伤 ' + d.boost];
        case '14':
            return ['每次净赢追击 ' + d.damage, '对生命最低的敌人'];
        case '15':
            return [area, '全部兑现，每枚 +' + d.boost + ' 群伤'];
        case '16':
            return [attack, '本场每张当令染牌多一击'];
        case '17':
            return [attack, '满轮加段数，本回合减费'];
        case '18':
            return [
                p ? '重放 ' + (ctx.history ?? 0) + ' 张攻击' : '重放当令攻击',
                '本场主动出牌 · 消耗',
            ];
        case '19':
            return [guard, ''];
        case '20':
            return [guard, '完整挡伤得 ' + d.chips + ' 枚'];
        case '21':
            return [guard, '本牌染色时 +' + d.boost + ' 格挡'];
        case '22':
            return [guard, '异色当令连打 +' + d.boost];
        case '23':
            return [
                p?.chipCost ? '全兑 ' + block + ' 格挡' : guard,
                '每兑一枚 +' + d.boost + ' 格挡',
            ];
        case '24':
            return [attack, '下回合格挡 ' + d.next];
        case '25':
            return [guard, '本回合每次满轮 +' + d.boost];
        case '26':
            return [guard, p ? '下回合再挡 ' + p.nextBlock : '同骰面每张下回合 +' + d.next];
        case '27':
            return ['每净亏一枚挡 ' + d.block, '每次开奖结算'];
        case '28':
            return [guard, stopped || '可回拨至另一亮灯'];
        case '29':
            return [guard, '本回合每段攻击减 ' + d.reduction];
        case '30':
            return ['每次前进得 ' + d.block + ' 格挡', '牌效向前触发'];
        case '31':
            return ['当令染牌得 ' + d.block + ' 格挡', '每主动打出一张触发'];
        case '32':
            return [guard, '本回合实付2费后再挡 ' + d.boost];
        case '33':
            return ['每兑一枚挡 ' + d.block, '实际兑现时触发'];
        case '34':
            return [guard, '下回合每敌+' + d.energy + '费' + d.draw + '牌·消耗'];
        case '35':
            return ['压轴 ' + damage + ' 伤害', '或护场 ' + block + ' 格挡 · 消耗'];
        case '36': {
            const colors = ctx.colors ?? 0;
            const benefit =
                colors >= 3
                    ? '免伤并添色'
                    : colors === 2
                      ? '免下一次扣血'
                      : '差 ' + (2 - colors) + ' 色免伤';
            return [guard, (p ? benefit : '两色免伤三色添色') + ' · 消耗'];
        }
        case '37':
            return [attack, forward];
        case '38':
            return [
                draw,
                stopped ||
                    (d.upgraded
                        ? '当令抽' + d.bonus + '后指定前进'
                        : '随机前进，当令多抽 ' + d.boost),
            ];
        case '39':
            return [draw, '有赌单挡 ' + d.block + '、补掷保本'];
        case '40':
            return [
                draw + ' 并染色',
                p?.onSuit ? '再染原手牌 ' + d.dye + ' 张' : '当令多染 ' + d.dye + ' 张',
            ];
        case '41':
            return [draw, ''];
        case '42':
            return [attack, stopped || (d.upgraded ? '当令时指定前进' : '当令时随机前进')];
        case '43':
            return [stopped || '随机前进两次', p?.draw ? draw : '当令时抽 ' + d.draw + ' 张'];
        case '44':
            return [guard, '保留一张手牌到下回合'];
        case '45':
            return [draw, '三张同骰面回复 ' + d.energy + ' 体力'];
        case '46':
            return [
                draw + '，公平掷骰',
                d.upgraded ? '结清赌单额外抽 ' + d.boost + ' 张' : '掷骰时开奖',
            ];
        case '47':
            return ['获得 ' + d.energy + ' 体力', '下回合还 ' + d.debt + ' · 消耗'];
        case '48':
            return ['满轮多抽 ' + d.draw + ' 张', '每次满轮触发'];
        case '49':
            return ['前进积累 ' + d.boost + ' 减费', '本回合当令牌抵扣'];
        case '50':
            return ['当令染牌追击 ' + d.damage, '技能再抽 ' + d.draw + ' 张'];
        case '51':
            return [p ? '熄灯回费，抽 ' + p.draw + ' 张' : '熄灯回体力并抽牌', '仅留当前灯 · 消耗'];
        case '52':
            return ['满轮回复 ' + d.energy + ' 体力', '每次满轮触发'];
        case '53':
            return ['将底池全押一色', '押中返 ' + d.odds + ' 倍 · 消耗'];
        case '54':
            return ['满轮后当令再前进', '此次前进满轮抽 ' + d.draw + ' · 消耗'];
        case '55':
            return [attack, '给予 ' + weak];
        case '56':
            return [
                '施加 ' + weak,
                p?.onSuit ? '整手染为骰面花色' : '染 ' + d.dye + ' 张，当令染整手',
            ];
        case '57':
            return [attack, (stopped || '随机前进') + '，当令群体虚弱 ' + d.weak];
        case '58':
            return ['指定花色染 ' + d.dye + ' 张', '当令抽 ' + d.draw + ' 张 · 消耗'];
        case '59':
            return [
                guard + '、得 ' + d.chips + ' 枚',
                '单色 ' + d.odds + ' 倍 / 双色 ' + d.dualOdds + ' 倍',
            ];
        case '60':
            return [draw + '，单色押 ' + d.stake + ' 枚', '押中返 ' + d.odds + ' 倍'];
        case '61':
            return [attack, '可耗虚弱，每层再打 ' + d.boost];
        case '62':
            return [
                (p?.all ? '全体 ' : '施加 ') + d.vulnerable + ' 层易伤',
                '打过两种当令花色变全体',
            ];
        case '63':
            return [attack, guard];
        case '64':
            return ['抽 ' + d.draw + '，当令回 ' + d.energy + ' 费', '下一张当令攻击再结算'];
        case '65':
            return ['全体 ' + weak, '消耗'];
        case '66':
            return ['每回合染 ' + d.dye + ' 张', '下回合起随机染异色牌'];
        case '67':
            return ['进入赌局', '下回合起每回合 +' + d.chips + ' 枚'];
        case '68':
            return ['额外当令一次', '首张有色非当令攻/技'];
        case '69':
            return ['进入赌局', '净赢再得等额筹码'];
        case '70':
            return ['额外结算一次', '每回合首张主动当令牌'];
        case '71':
            return ['整手染色并减 ' + d.boost + ' 费', '固定骰面 · 消耗'];
        case '72':
            return ['免费打出四色各一张', '每种当令色减一费 · 消耗'];
        default:
            return [d.text, ''];
    }
}

type Term = { kind: 'keyword'; title: string; body: string };

function termsFor(d: SuitCard, mark: SuitMark): Term[] {
    const terms: Term[] = [];
    const add = (title: string, body: string) => terms.push({ kind: 'keyword', title, body });
    if (/筹码|底池|兑现/.test(d.text))
        add('底池', '未开奖本金留在共同赌单中，可用筹码跨回合保留，实际兑现时从底池支出。');
    if (/押|赌单|开奖/.test(d.text)) add('赌单', '同次正式掷骰共用一组花色。所有加注同赢同输。');
    if (/改运|补掷/.test(d.text)) add('改运', '当前赌单正式落空后可补掷，补中退回本金。');
    if (/进入赌局/.test(d.text))
        add('赌局', '本场停用当令、亮灯、满轮及主动转骰。正式掷骰仍可开奖。');
    if (/染/.test(d.text) || mark.current !== mark.original)
        add('染色', '当前花色与原花色不同时算已染色。染回原色或回合结束时恢复。');
    if (/向前|前进/.test(d.text))
        add('前进', '从未亮的花色中选下一面。四灯齐亮后再前进，结算满轮。');
    if (/满轮/.test(d.text))
        add(
            '满轮',
            '四灯齐亮后再正式掷骰或向前，回复 1 点体力并抽 1 张。新骰面点亮下一轮第一盏灯。'
        );
    if (/回拨/.test(d.text)) add('回拨', '切换到另一盏亮灯。保留当前进度，不触发前进或满轮。');
    if (/虚弱/.test(d.text)) add('虚弱', '攻击伤害降低 25%，每回合结束减少一层。');
    if (/易伤/.test(d.text)) add('易伤', '受到的攻击伤害提高 50%。能力直接造成的伤害不增加。');
    if (/额外结算|重放/.test(d.text))
        add('额外结算', '只重复牌效，不再支付体力，也不增加出牌次数。');
    if (mark.temporary || /临时/.test(d.text))
        add('临时牌', '保留原牌名和升级，按正常费用打出。本回合结束时消失。');
    if (/当令/.test(d.text) || mark.onSuit)
        add('当令', '有花色的牌在当前花色与骰面相同时当令。牌效也能授予额外当令资格。');
    if (d.exhaust) add('消耗', '打出后移出本场战斗，下场战斗恢复。');
    if (d.type === 'power') add('能力', '打出后持续到本场战斗结束，不进入弃牌堆。');
    return terms;
}

export function suitFace(d: SuitCard, ctx: SuitFaceContext = {}, profession?: Profession) {
    const die = cardTemplate(d, profession) === 'die';
    const p = ctx.preview;
    const current = p ? p.suit : ctx.current ?? d.suit;
    const mark: SuitMark = {
        current,
        original: d.suit,
        onSuit: current === null ? undefined : p?.onSuit,
        hint: ctx.hint ?? '',
        temporary: !!ctx.temporary,
        ...(ctx.retained ? { retained: true } : {}),
    };
    const cost = p?.cost ?? Math.max(0, d.cost - (ctx.discount ?? 0));
    const [effect, description] = shortEffect(d, ctx);
    const status = [
        mark.original !== mark.current
            ? (mark.original ?? '无色') + ' → ' + mark.current + ' 已染色'
            : '',
        p && mark.current !== null && (p.onSuit ? '当令' : '未当令'),
        mark.temporary && '临时',
        ctx.retained && '下回合保留',
    ]
        .filter(Boolean)
        .join(' · ');
    const live: string[] = [];
    if (mark.hint) live.push('敌方标记 · ' + mark.hint);
    if (p && (d.type === 'joker' || d.code === '11')) {
        live.push(p.text);
    } else if (p && d.type !== 'power') {
        if (p.totalDamage || p.block || p.draw || d.code === '18')
            live.push('当前 · ' + effect);
        if (p.nextBlock) live.push('下回合开始获得 ' + p.nextBlock + ' 格挡。');
        if (p.copies) live.push('本次额外结算 ' + p.copies + ' 次。');
    }
    if (ctx.locked && /向前|前进|回拨/.test(d.text)) live.push('骰面已固定，不能前进或回拨。');
    if (ctx.gamble && /向前|前进|回拨|当令|染/.test(d.text))
        live.push('赌局中，骰面构筑收益停用。');
    if (cost !== d.cost) live.push('原费用 ' + d.cost + '，当前 ' + cost + '。');
    const body = [...live, d.text].join('\n');
    const terms = die ? termsFor(d, mark) : [];
    const tip = {
        kind: 'detail' as const,
        title: d.name,
        meta: (die ? (d.suit === null ? '无花色' : d.suit + (d.rank ?? '')) + ' ' : '') + cost + ' 体力 · ' + types[d.type],
        ...(status
            ? { status, statusTone: p?.onSuit ? ('ready' as const) : ('unmet' as const) }
            : {}),
        body,
    };
    const fullDescription = [
        [die && suitText(d.suit), types[d.type], status].filter(Boolean).join(' · '),
        body,
        ...terms.map((term) => term.title + ' · ' + term.body),
    ].join('\n');
    return {
        mark,
        effect,
        description,
        fullDescription,
        cost,
        title: d.name,
        plaqueLabel: types[d.type],
        keywords: terms.map((term) => term.title),
        tooltips: [tip, ...terms],
    };
}

/** The bag reader has a fixed text area. Keep the complete rule there and the glossary on hover. */
export function suitReading(
    kind: string,
    location: string,
    ctx: SuitFaceContext = {},
    profession?: Profession
): string | undefined {
    const d = suitCard(kind);
    if (!d) return undefined;
    const { mark, cost, tooltips } = suitFace(d, ctx, profession);
    const color = cardTemplate(d, profession) !== 'die' ? '' :
        mark.current === d.suit ? suitText(d.suit) : suitText(d.suit) + ' → ' + mark.current;
    const heading = [location, color, grade[d.rarity] + types[d.type], cost + ' 体力'].filter(
        Boolean
    );
    return heading.join(' · ') + '\n\n' + tooltips[0].body;
}
