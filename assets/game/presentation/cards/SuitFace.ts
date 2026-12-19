import { suitCard, type Suit, type SuitCard } from '../../core/content/SuitCards';
import type { SuitPreview } from '../../core/state/SuitState';

/** Cards outside combat keep their printed effects. Piles retain instance changes without spending shared credit. */
export interface SuitFaceContext {
    preview?: SuitPreview;
    current?: Suit;
    discount?: number;
    temporary?: boolean;
    hint?: string;
    locked?: boolean;
    history?: number;
    colors?: number;
    targets?: string;
    areaDamage?: number[];
}

export interface SuitMark {
    original: Suit;
    current: Suit;
    onSuit?: boolean;
    hint: string;
    temporary: boolean;
}

/** Canonical coordinates on the 224 × 340 face. Keep the cost flame and the title clear. */
export function suitMarkLayout(mark: SuitMark, room = 224) {
    const changed = mark.current !== mark.original;
    const symbol = changed ? mark.original + '→' + mark.current : mark.current;
    const width = changed ? 68 : 40;
    const status = [mark.onSuit && '当令', mark.temporary && '临时'].filter(Boolean).join(' · ');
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

const suitNames = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
const types = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const grade = { basic: '基础', common: '普通', rare: '稀有', scarce: '罕见' };

function shortEffect(d: SuitCard, ctx: SuitFaceContext): [string, string] {
    const p = ctx.preview;
    const damage = p?.damage ?? d.damage;
    const hits = p?.hits ?? d.hits;
    const block = p?.block ?? d.block;
    const attack =
        hits === 1
            ? '造成 ' + damage + ' 点伤害'
            : p && damage !== p.nextDamage
              ? p.totalDamage + ' 伤害 · ' + hits + ' 段'
              : damage + ' × ' + hits + ' 伤害';
    const area = ctx.areaDamage ? '群伤 ' + ctx.areaDamage.join(' / ') : '全体 ' + damage + ' 伤害';
    const guard = '获得 ' + block + ' 格挡';
    const draw = '抽 ' + (p?.draw ?? d.draw) + ' 张牌';
    const forward = ctx.locked ? '骰面已固定' : '指定前进一次';
    const perPair = p ? '手中 ' + p.pairs + ' 对' : '手牌每有一对';
    const weak = d.weak + ' 层虚弱';
    const booster = '当令时改为 ' + d.boost + ' 点';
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
            return [attack, p?.draw ? draw : '有对子时抽 ' + d.draw + ' 张'];
        case '02':
            return [area, booster];
        case '03':
            return [attack, '获得临时的 ♠ 打击'];
        case '04':
            return [attack, '每张同骰面手牌 +' + d.boost];
        case '05':
            return [attack, '异色当令连打变 ' + d.boost];
        case '06':
            return [
                attack,
                p
                    ? '施加 ' + (p.onSuit ? d.boost : d.vulnerable) + ' 层易伤'
                    : '易伤 ' + d.vulnerable + ' · 当令 ' + d.boost + ' 层',
            ];
        case '07':
            return [attack, '击倒后抽 ' + d.draw + ' 张'];
        case '08':
            return [attack, '至少三灯改为 ' + d.boost + ' 点'];
        case '09':
            return [attack, ctx.locked ? '骰面已固定' : '四灯时前进并再攻'];
        case '10':
            return [attack, perPair + (p ? '' : '多打一次')];
        case '11':
            return [attack, '复制手中一张攻击'];
        case '12':
            return [area, '本回合每张当令染牌 +' + d.boost];
        case '13':
            return ['当令换色追击 ' + d.damage, '每次满轮群伤 ' + d.boost];
        case '14':
            return ['同名追击 ' + d.damage, '出牌后手中仍有同名牌'];
        case '15':
            return [area, (p ? perPair : '每对 +' + d.boost + ' 群伤') + ' · 消耗'];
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
            return [guard, booster];
        case '20':
            return [guard, '复制一张基础牌'];
        case '21':
            return [guard, '本牌染色时 +' + d.boost + ' 格挡'];
        case '22':
            return [guard, '异色当令连打 +' + d.boost];
        case '23':
            return [guard, p ? perPair : '每对 +' + d.boost + ' 格挡'];
        case '24':
            return [
                guard,
                p ? '下回合再挡 ' + p.nextBlock : '下回合 +' + d.next + '，当令 +' + d.boost,
            ];
        case '25':
            return [guard, '本回合每次满轮 +' + d.boost];
        case '26':
            return [guard, p ? '下回合再挡 ' + p.nextBlock : '同骰面每张下回合 +' + d.next];
        case '27':
            return ['同名格挡 +' + d.block, '出牌后手中仍有同名牌'];
        case '28':
            return [guard, ctx.locked ? '骰面已固定' : '可回拨至另一亮灯'];
        case '29':
            return [guard, '有单段攻击时额外格挡'];
        case '30':
            return ['每次前进得 ' + d.block + ' 格挡', '仅限牌效转骰'];
        case '31':
            return ['当令染牌得 ' + d.block + ' 格挡', '每主动打出一张触发'];
        case '32':
            return [guard, p?.draw ? draw : '多段来袭时抽 ' + d.draw + ' 张'];
        case '33':
            return [
                guard,
                p ? '下回合再挡 ' + p.nextBlock + ' · 消耗' : '每对两回合 +' + d.boost + ' · 消耗',
            ];
        case '34':
            return [guard, draw + ' · 消耗'];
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
                ctx.locked ? '骰面已固定' : p ? '随机前进一次' : '随机前进，当令多抽 ' + d.boost,
            ];
        case '39':
            return [draw, '复制最先抽到的牌'];
        case '40':
            return [
                draw + ' 并染色',
                p?.onSuit ? '再染原手牌 ' + d.dye + ' 张' : '当令多染 ' + d.dye + ' 张',
            ];
        case '41':
            return [draw, '当令时下回合多抽 ' + d.next];
        case '42':
            return [
                attack,
                ctx.locked ? '骰面已固定' : d.upgraded ? '当令时指定前进' : '当令时随机前进',
            ];
        case '43':
            return [
                ctx.locked ? '骰面已固定' : '随机前进两次',
                p?.draw ? draw : '当令时抽 ' + d.draw + ' 张',
            ];
        case '44':
            return [forward, (d.upgraded ? '成功' : '当令') + '抽 ' + d.draw + ' 张 · 消耗'];
        case '45':
            return [draw, '三张同骰面回复 ' + d.energy + ' 体力'];
        case '46':
            return ['亮一张，抽 ' + d.draw + ' 张', '每抽到同名牌回复 ' + d.energy + ' 体力'];
        case '47':
            return [
                ctx.locked ? draw : '前进并抽 ' + d.draw + ' 张',
                '此前转过骰回 ' + d.energy + ' 体力',
            ];
        case '48':
            return ['满轮多抽 ' + d.draw + ' 张', '每次满轮触发'];
        case '49':
            return ['前进积累 ' + d.boost + ' 减费', '本回合当令牌抵扣'];
        case '50':
            return ['当令染牌追击 ' + d.damage, '技能再抽 ' + d.draw + ' 张'];
        case '51':
            return [
                p ? '回 ' + p.draw + ' 体力，抽 ' + p.draw + ' 张' : '熄灯回体力并抽牌',
                '仅留当前灯 · 消耗',
            ];
        case '52':
            return ['满轮回复 ' + d.energy + ' 体力', '每次满轮触发'];
        case '53':
            return [draw, '复制落单手牌 · 消耗'];
        case '54':
            return ['满轮后当令再前进', '成功抽 ' + d.draw + ' 张 · 消耗'];
        case '55':
            return [
                attack,
                p?.onSuit ? '全体 ' + d.boost + ' 层虚弱' : weak + (p ? '' : ' · 当令群体'),
            ];
        case '56':
            return [
                '施加 ' + weak,
                p?.onSuit ? '整手染为骰面花色' : '染 ' + d.dye + ' 张，当令染整手',
            ];
        case '57':
            return [attack, (ctx.locked ? '锁骰' : '前进') + '，当令全体虚弱 ' + d.weak];
        case '58':
            return ['指定花色染 ' + d.dye + ' 张', '当令抽 ' + d.draw + ' 张 · 消耗'];
        case '59':
            return [draw, p ? perPair + ' · 消耗' : '有对多抽 ' + d.boost + ' 张 · 消耗'];
        case '60':
            return ['复制攻击或技能', '再抽 ' + d.draw + ' 张'];
        case '61':
            return [attack, '虚弱、易伤各 +' + d.boost + ' 伤害'];
        case '62':
            return [
                (p?.all ? '全体 ' : '施加 ') + d.vulnerable + ' 层易伤',
                '打出两种当令花色变全体',
            ];
        case '63':
            return [attack, p ? (block ? guard : '目标将发动多段攻击') : '多段加伤，否则格挡'];
        case '64':
            return ['抽 ' + d.draw + '，当令回 ' + d.energy + ' 费', '下一张当令攻击再结算'];
        case '65':
            return [
                weak + (p?.onSuit ? '、易伤 ' + d.vulnerable : ''),
                (ctx.locked ? '骰面已固定' : '可回拨') + ' · 消耗',
            ];
        case '66':
            return ['每回合染 ' + d.dye + ' 张', '下回合起随机染异色牌'];
        case '67':
            return ['同名时抽 ' + d.draw + ' 张', '每回合首次触发'];
        case '68':
            return ['额外当令一次', '首张非当令攻击或技能'];
        case '69':
            return [attack, '本场每次拆对 +' + d.boost];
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
    if (/一对|同名|落单/.test(d.text))
        add('对子', '按牌名配对，花色和升级不影响。三张算一对，四张算两对。');
    if (/染/.test(d.text) || mark.current !== mark.original)
        add('染色', '当前花色与原花色不同时算已染色。染回原色或回合结束时恢复。');
    if (/向前|前进/.test(d.text))
        add('前进', '从未亮的花色中选下一面。四灯齐亮后再前进，结算满轮。');
    if (/满轮/.test(d.text))
        add('满轮', '四灯齐亮后再前进，回复 1 点体力并抽 1 张。新骰面点亮下一轮第一盏灯。');
    if (/回拨/.test(d.text)) add('回拨', '切换到另一盏亮灯。保留当前进度，不触发前进或满轮。');
    if (/虚弱/.test(d.text)) add('虚弱', '攻击伤害降低 25%，每回合结束减少一层。');
    if (/易伤/.test(d.text)) add('易伤', '受到的攻击伤害提高 50%。能力直接造成的伤害不增加。');
    if (/额外结算|重放/.test(d.text))
        add('额外结算', '只重复牌效，不再支付体力，也不增加出牌次数。');
    if (mark.temporary || /临时/.test(d.text))
        add('临时牌', '保留原牌名和升级，按正常费用打出。本回合结束时消失。');
    if (/当令/.test(d.text) || mark.onSuit)
        add('当令', '当前花色与骰面相同时当令。牌效也能授予额外当令资格。');
    if (d.exhaust) add('消耗', '打出后移出本场战斗，下场战斗恢复。');
    if (d.type === 'power') add('能力', '打出后持续到本场战斗结束，不进入弃牌堆。');
    return terms;
}

export function suitFace(d: SuitCard, ctx: SuitFaceContext = {}) {
    const p = ctx.preview;
    const mark: SuitMark = {
        current: p?.suit ?? ctx.current ?? d.suit,
        original: d.suit,
        onSuit: p?.onSuit,
        hint: ctx.hint ?? '',
        temporary: !!ctx.temporary,
    };
    const cost = p?.cost ?? Math.max(0, d.cost - (ctx.discount ?? 0));
    const [effect, description] = shortEffect(d, ctx);
    const status = [
        mark.original !== mark.current ? mark.original + ' → ' + mark.current + ' 已染色' : '',
        p && (p.onSuit ? '当令' : '未当令'),
        mark.temporary && '临时',
    ]
        .filter(Boolean)
        .join(' · ');
    const live: string[] = [];
    if (mark.hint) live.push('敌方标记 · ' + mark.hint);
    if (p && d.type === 'joker') {
        live.push(p.text);
        if (ctx.targets) live.push(ctx.targets);
    } else if (p && d.type !== 'power') {
        if (ctx.targets) live.push(ctx.targets);
        else if (p.totalDamage || p.block || p.draw || d.code === '18')
            live.push('当前 · ' + effect);
        if (p.nextBlock) live.push('下回合开始获得 ' + p.nextBlock + ' 格挡。');
        if (p.copies) live.push('本次额外结算 ' + p.copies + ' 次。');
    }
    if (ctx.locked && /向前|前进|回拨/.test(d.text)) live.push('骰面已固定，不能前进或回拨。');
    if (cost !== d.cost) live.push('原费用 ' + d.cost + '，当前 ' + cost + '。');
    const body = [...live, d.text].join('\n');
    const terms = termsFor(d, mark);
    const tip = {
        kind: 'detail' as const,
        title: d.name,
        meta: d.suit + (d.rank ?? '') + ' ' + cost + ' 体力 · ' + types[d.type],
        ...(status
            ? { status, statusTone: p?.onSuit ? ('ready' as const) : ('unmet' as const) }
            : {}),
        body,
    };
    const fullDescription = [
        [d.suit + suitNames[d.suit], types[d.type], status].filter(Boolean).join(' · '),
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
    ctx: SuitFaceContext = {}
): string | undefined {
    const d = suitCard(kind);
    if (!d) return undefined;
    const { mark, cost, tooltips } = suitFace(d, ctx);
    const color =
        mark.current === d.suit ? d.suit + suitNames[d.suit] : d.suit + ' → ' + mark.current;
    const heading = [location, color, grade[d.rarity] + types[d.type], cost + ' 体力'].filter(
        Boolean
    );
    return heading.join(' · ') + '\n\n' + tooltips[0].body;
}
