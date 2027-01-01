import { suitCard, suitRuleText, type CardSuit, type SuitCard } from '../../core/content/SuitCards';
import { phrases } from '../../core/content/GameText';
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
    retained?: boolean;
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

/** Bottom aligned R3 master, in the same 212 x 48 wire space used by the baker. */
export function dividerDieBox(width: number, height: number) {
    const w = width * 44.5 / 212;
    const h = height * 44.5 / 48;
    return { x: (width - w) / 2, y: height - h, width: w, height: h };
}
const suitText = (suit: CardSuit) => suit === null ? '无花色' : suit + suitNames[suit];
const types = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const grade = { basic: '基础', common: '普通', rare: '稀有', scarce: '罕见' };

type RuleStyle = { padding: number; descriptionSize: number; suitHandSize: number; suitHandStep: number };

function ruleWidth(row: string): number {
    let units = 0;
    for (const c of row) units += c === ' ' ? 0.3 : /[0-9a-zA-Z+]/.test(c) ? 0.59 : 1;
    return units;
}

/** Center the complete paragraph in the area below the type label. Exhaust is
 * its last line, with the same font and baseline spacing as the rule. */
export function suitRuleLayout(
    effect: string, description: string, width: number, height: number, style: RuleStyle,
    hand = width === 174 && height === 258, requested?: number
) {
    const rows = description ? description.split('\n') : [];
    const exhaust = rows[rows.length - 1] === '消耗';
    if (exhaust) rows.pop();
    const scale = height / 258;
    // The fan and hover transforms apply after the hand's own typography.
    // Edited prints use hand units in both views. Unedited readers keep their original type.
    const handStyle = hand || requested !== undefined;
    const room = handStyle ? width - style.padding * width / 174 : width * (1 - 2 * style.padding / 224);
    const standard = handStyle ? (requested ?? style.suitHandSize) * scale
        : style.descriptionSize * Math.min(width / 224, height / 340);
    const inkWidth = room - (handStyle ? 4 * scale : 1);
    // A live total can acquire extra digits. Use a spare line at a clause break
    // before resorting to smaller type. Reserve the last row for exhaust.
    if (handStyle && rows.length + Number(exhaust) < 3) {
        const i = rows.findIndex(row => ruleWidth(row) * standard > inkWidth && /[，。]./.test(row));
        if (i >= 0) {
            const row = rows[i];
            const at = Math.max(row.lastIndexOf('，', row.length - 2), row.lastIndexOf('。', row.length - 2)) + 1;
            rows.splice(i, 1, row.slice(0, at), row.slice(at));
        }
    }
    const count = 1 + rows.length + Number(exhaust);
    const widest = Math.max(1, ruleWidth(effect), ...rows.map(ruleWidth));
    // Hand text grows by one step per spare row. The widest line limits all
    // labels together, including the gold exhaust line. Keep reader sizing fixed.
    const spare = Math.max(0, 4 - count);
    const ceiling = hand && requested === undefined
        ? Math.min(15.5, style.suitHandSize + spare * style.suitHandStep) * scale : standard;
    // Allow the original ink measure at the base size. Keep one more pixel
    // for the serif outline when growing a line so the engine needn't shrink it alone.
    const widthLimit = handStyle && standard * widest <= inkWidth
        ? Math.max(standard, (inkWidth - scale) / widest)
        : inkWidth / widest;
    const lineBudget = (handStyle ? 52 / count : Math.min(14, 48 / count)) * scale;
    const font = Math.max(1, Math.floor(2 * Math.min(ceiling, lineBudget - scale, widthLimit)) / 2);
    const line = handStyle ? Math.floor(2 * Math.min(lineBudget, font + 2.5 * scale)) / 2 : lineBudget;
    const first = 224.5 * scale - (count - 1) * line / 2;
    const box = (center: number, n: number, text: string) =>
        ({ center, height: Math.max(1, n) * line + 1.5 * scale, font, line, text });
    return {
        // Cocos counts the outline in SHRINK. Give it transparent padding without
        // widening the ink measure or shrinking an individual line by half a point.
        width: requested === undefined ? room : Math.min(width, room + 2 * scale),
        effect: box(first, 1, effect),
        detail: box(first + line * (1 + rows.length) / 2, rows.length, rows.join('\n')),
        exhaust: exhaust ? box(first + (count - 1) * line, 1, '消耗') : undefined,
    };
}

/** Prefer the author's own line breaks in the hand, reader and workshop. */
export function suitRuleLines(text: string): string[] {
    const lines: string[] = [];
    for (let line of text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
        // Hand-authored breaks take precedence. Still handle pasted, unwrapped paragraphs.
        while (line.length > 18 || (!text.includes('\n') && line.length > 16)) {
            const prefix = line.slice(0, 15);
            let end = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('，')) + 1;
            if (end < 7) end = 14;
            while (end > 1 && /\d/.test(line[end - 1]) && /\d/.test(line[end])) end--;
            if (/[。，、]/.test(line[end])) end++;
            lines.push(line.slice(0, end).trim());
            line = line.slice(end).trim();
        }
        if (line) lines.push(line);
    }
    return lines;
}

function splitRule(text: string): [string, string] {
    const lines = suitRuleLines(text);
    return [(lines[0] ?? '').replace(/。$/, ''), lines.slice(1).join('\n')];
}

type Term = { kind: 'keyword'; title: string; body: string; status?: string };
const say = phrases('SuitCombat');

/** The choice dialog and the keyword popup explain the same die movement. */
export function dieAdvanceHelp(allLit = false): string {
    return allLit
        ? say('advanceRound') + '\n' + say('advanceFirst')
        : say('advance') + '\n' + say('advanceRound');
}

/** Dwell shows only explanations of mechanics used by this card. */
export function suitTerms(
    text: string, mark: SuitMark, power: boolean, exhaust: boolean, copies = 0, card?: SuitCard
): Term[] {
    const terms: Term[] = [];
    const add = (title: string, body: string, status?: string) =>
        terms.push({ kind: 'keyword', title, body, ...(status ? { status } : {}) });
    if (/染/.test(text)) add('染色', say('dye'));
    if (/同色|同花色/.test(text)) add('同色', say('sameSuit'));
    if (/当令/.test(text) || mark.onSuit) add('当令', say('onSuit'));
    if (copies || /再生效|额外生效|重放/.test(text))
        add('重复生效', say('repeat'), copies ? '本次额外生效' + copies + '次' : '');
    if (/易伤/.test(text)) add('易伤', say('vulnerable'));
    if (/虚弱/.test(text)) add('虚弱', say('weak'));
    if (/满轮/.test(text)) add('满轮', say('round'));
    if (/前进/.test(text)) add('骰子前进', dieAdvanceHelp());
    if (/回拨/.test(text)) add('回拨', say('back'));
    if (/锁定骰面/.test(text)) add('锁定骰面', say('locked'));
    if (/兑现/.test(text)) add('兑现', say('cash'));
    if (/押|下注|赌单|开奖/.test(text)) add('开奖', say('ticket'));
    if (card?.code === '53') add('净赚', say('netProfit'));
    if (card?.returnBonusPercent) add('返还加成', say('returnBonus'));
    if (/补掷/.test(text)) add('补掷', say('rescue'));
    if (card?.code === '11' || /亏损筹码/.test(text)) add('亏损筹码', say('lostChips'));
    else if (/筹码/.test(text) && !/兑现|押注/.test(text) && !card?.returnBonusPercent)
        add('筹码', say('chips'));
    if (/格挡/.test(text)) add('格挡', say('block'));
    if (mark.temporary) add('临时牌', say('temporary'));
    if (mark.retained || /留到下回合/.test(text)) add('保留', say('retain'));
    if (exhaust) add('消耗', say('exhaust'));
    if (power) add('能力', say('power'));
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
    // The die, cost and readiness can change. The magician always reads the printed rule.
    const rule = !die && ctx.damage !== undefined && d.type === 'attack'
        ? suitRuleText(d, { damage: ctx.damage }) : d.text;
    const [effect, description] = splitRule(rule);
    const status = [
        mark.original !== mark.current
            ? (mark.original ?? '无色') + ' → ' + mark.current
            : '',
        p && mark.current !== null && (p.onSuit ? '当令' : '未当令'),
        mark.temporary && '临时',
        ctx.retained && '下回合保留',
    ]
        .filter(Boolean)
        .join(' · ');
    const terms = die ? suitTerms(d.text, mark, d.type === 'power', d.exhaust, p?.copies, d) : [];
    const tip = {
        kind: 'detail' as const,
        title: d.name,
        meta: (die ? (d.suit === null ? '无花色' : d.suit + (d.rank ?? '')) + ' ' : '') + cost + ' 体力 · ' + types[d.type],
        ...(status
            ? { status, statusTone: p?.onSuit ? ('ready' as const) : ('unmet' as const) }
            : {}),
        body: d.text,
    };
    const fullDescription = [
        [die && suitText(d.suit), types[d.type], status].filter(Boolean).join(' · '),
        ...(mark.hint ? [mark.hint] : []),
        d.text,
        ...terms.map((term) => term.title + ' · ' + term.body),
    ].join('\n');
    return {
        mark,
        effect,
        description,
        ruleFontSize: d.ruleFontSize,
        fullDescription,
        cost,
        title: d.name,
        plaqueLabel: types[d.type],
        keywords: terms.map((term) => term.title),
        tooltips: die ? terms : [tip],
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
    const { mark, cost } = suitFace(d, ctx, profession);
    const color = cardTemplate(d, profession) !== 'die' ? '' :
        mark.current === d.suit ? suitText(d.suit) : suitText(d.suit) + ' → ' + mark.current;
    const heading = [location, color, grade[d.rarity] + types[d.type], cost + ' 体力'].filter(
        Boolean
    );
    return heading.join(' · ') + '\n\n' + d.text;
}
