import table from '../../../config/gameplay/four-suit-cards.json';
import { CARD_RULE_SIZES, SUITS, type Suit, type CardSuit, type CardDefinition, type BattleCardRarity } from './CardTypes';
import { freezeData } from './ImmutableData';
import { renderText } from './RuleText';
import { cardProfession, isCardOwner, canChooseCardSuit, type CardOwner } from './Professions';

export { SUITS };
export type { Suit, CardSuit };
export type SuitPlayType = 'attack' | 'skill' | 'power';
export type SuitCardType = SuitPlayType | 'joker';

export const SUIT_STATS = [
    'cost',
    'damage',
    'hits',
    'onSuitPlaysPerHit',
    'matchThreshold',
    'matchDiscount',
    'block',
    'draw',
    'boost',
    'bonus',
    'next',
    'weak',
    'vulnerable',
    'dye',
    'energy',
    'chips',
    'cashLimit',
    'chipsPerDraw',
    'lostChipsPerDamage',
    'lossStep',
    'lossLimit',
    'singleWinEnergy',
    'dualWinEnergy',
    'returnBonusPercent',
    'reduction',
    'debt',
] as const;
type Stat = (typeof SUIT_STATS)[number];
type Values = Record<Stat, number>;
type Entry = Partial<Record<Stat, number | number[]>> & {
    code: string;
    profession?: CardOwner;
    name: string;
    type: SuitCardType;
    rarity: BattleCardRarity | 'basic';
    text: string;
    upText?: string;
    ruleFontSize?: number;
    upRuleFontSize?: number;
    suit?: CardSuit;
    starter?: number | number[];
    all?: boolean;
    target?: boolean;
    exhaust?: boolean;
    rank?: string;
};

/** The code is the shared name key. A kind additionally fixes print suit and upgrade. */
export interface SuitCard extends Readonly<Values> {
    readonly id: string;
    readonly profession: CardOwner;
    readonly code: string;
    readonly name: string;
    readonly suit: CardSuit;
    readonly type: SuitCardType;
    readonly rarity: Entry['rarity'];
    readonly rank?: string;
    readonly upgraded: boolean;
    readonly all: boolean;
    readonly target: boolean;
    readonly exhaust: boolean;
    readonly text: string;
    readonly ruleFontSize?: number;
}

const labels = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const index: Record<string, SuitCard> = Object.create(null);
// Keep print templates out of the save identity. Each workshop draft owns its own bindings.
const templates = new WeakMap<SuitCard, { template: string; values: Values }>();
const start: Record<string, number> = {};
const pool: string[] = [];
const definitions: CardDefinition[] = [];

function value(entry: Entry, stat: Stat, upgraded: boolean): number {
    const raw = entry[stat];
    if (raw === undefined) return stat === 'hits' ? 1 : 0;
    const n = Array.isArray(raw) ? raw[upgraded ? 1 : 0] : raw;
    if (!Number.isSafeInteger(n) || n < 0)
        throw new Error('四面骰牌面数值无效 ' + entry.code + ' ' + stat);
    return n;
}

function definition(card: SuitCard): CardDefinition {
    const { id, name, cost, suit, type, damage, block, hits, text, rarity } = card;
    const effect: CardDefinition['effect'] =
        type === 'attack'
            ? {
                  type: 'damage',
                  amount: damage,
                  ...(hits > 1 ? { hits } : {}),
                  ...(block ? { block } : {}),
              }
            : type === 'power'
              ? { type: 'power', amount: 0 }
              : type === 'skill' && block
                ? { type: 'block', amount: block }
                : { type: 'skill', amount: 0 };
    return {
        id,
        profession: card.profession,
        name,
        cost,
        text,
        summary: text,
        ...(card.ruleFontSize !== undefined ? { ruleFontSize: card.ruleFontSize } : {}),
        effect,
        weight: 0,
        role: 'normal',
        tag: (suit === null ? '无花色' : suit + (card.rank ?? '')) + ' ' + labels[type],
        chapter: 'ashen-labyrinth',
        initialCount: 0,
        reward: false,
        ...(rarity !== 'basic' ? { rarity } : {}),
        ...(card.exhaust ? { oncePerBattle: true } : {}),
    };
}

/** Shared by the game and the workshop. A draft must never mutate the installed index. */
export function printedSuit(entry: Entry): CardSuit {
    if (typeof entry.starter === 'number') return null;
    if (entry.starter !== undefined) {
        const positive = entry.starter.findIndex(n => n > 0);
        if (positive < 0 || entry.starter.filter(n => n > 0).length !== 1)
            throw new Error('起始牌需要唯一花色 ' + entry.code);
        return SUITS[positive];
    }
    if (entry.suit !== undefined) return entry.suit;
    const suit = SUITS[Math.floor((Number(entry.code) - 1) / 18)];
    if (suit === undefined) throw new Error('无效的四面骰牌号 ' + entry.code);
    return suit;
}

export function printSuitCard(entry: Entry, upgraded: boolean): SuitCard {
    if (entry.profession !== undefined && !isCardOwner(entry.profession))
        throw new Error('卡牌所属职业无效 ' + entry.code);
    const suit = printedSuit(entry);
    const { code, type, rarity, rank, name } = entry;
    const id = 'suit_' + code.toLowerCase() + (upgraded ? '_plus' : '');
    const values = {} as Values;
    for (const key of SUIT_STATS) values[key] = value(entry, key, upgraded);
    if ((code === '03' || code === '23' || code === '73') && values.cashLimit < 1)
        throw new Error(code + ' · 兑现上限至少为 1 枚');
    if (code === '11' && values.lostChipsPerDamage < 1)
        throw new Error(code + ' · 每点增伤所需的亏损至少为 1 枚筹码');
    if (code === '16' && values.onSuitPlaysPerHit < 1)
        throw new Error(code + ' · 每次额外攻击所需的主动当令牌至少为 1 张');
    if (code === '45' && (values.matchThreshold < 1 || values.matchDiscount < 1))
        throw new Error(code + ' · 同色手牌门槛和减费值都须至少为 1');
    if ((code === '20' || code === '27') && values.lossStep < 1)
        throw new Error(code + ' · 每组亏损筹码至少为 1 枚');
    if (code === '20' && (values.lossLimit < values.lossStep || values.lossLimit % values.lossStep !== 0))
        throw new Error(code + ' · 亏损筹码上限应为每组消耗量的正整数倍');
    if (code === '73' && (values.chipsPerDraw < 1 || values.chipsPerDraw > values.cashLimit))
        throw new Error(code + ' · 每张额外抽牌所需筹码应在 1 和兑现上限之间');
    // Old drafts placed the keyword at the start or inside a sentence. The actual flag
    // controls the final line, including after an author toggles it in the workshop.
    const source = upgraded && entry.upText ? entry.upText : entry.text;
    const ruleFontSize = upgraded && entry.upRuleFontSize !== undefined ? entry.upRuleFontSize : entry.ruleFontSize;
    if (ruleFontSize !== undefined && CARD_RULE_SIZES.indexOf(ruleFontSize) < 0)
        throw new Error(code + ' · 描述字号需为 8～15.5 号，按半号调整。');
    const body = source.replace(/(^|[。\n])消耗(?:。|$)/g, '$1').trim();
    const template = entry.exhaust ? body + '\n消耗' : body;
    const text = renderText(template, values);
    if (/[{}]/.test(text)) throw new Error('无法解析的四面骰牌面 ' + code);
    const card = freezeData({
        ...values,
        id,
        code,
        profession: cardProfession(entry),
        type,
        rarity,
        rank,
        upgraded,
        suit,
        name: name + (upgraded ? '+' : ''),
        text,
        ...(ruleFontSize !== undefined ? { ruleFontSize } : {}),
        exhaust: !!entry.exhaust,
        all: !!entry.all,
        target: !!entry.target || (type === 'attack' && !entry.all),
    });
    templates.set(card, { template, values });
    return card;
}

/** Live numbers use exactly the same wording and line breaks as the printed card. */
export function suitRuleText(card: SuitCard, overrides: Partial<Values>): string {
    const source = templates.get(card);
    return source ? renderText(source.template, { ...source.values, ...overrides }) : card.text;
}

function register(entry: Entry, upgraded: boolean, starterCount?: number): void {
    const card = printSuitCard(entry, upgraded);
    const { id } = card;
    if (index[id]) throw new Error('重复的四面骰卡牌 ' + id);
    index[id] = card;
    definitions.push(definition(card));
    if (upgraded) return;
    if (starterCount !== undefined) start[id] = starterCount;
    else pool.push(id);
}

// Reward codes default to their original suit range. An explicit null is suitless.
// 01–18 spades, 19–36 diamonds, 37–54 clubs, 55–72 hearts.
// A numeric starter count denotes cards without a printed suit.
// The four counts on a suited starter follow the same order as SUITS.
for (const entry of table as Entry[]) {
    const count = Array.isArray(entry.starter) ? entry.starter.find(n => n > 0) : entry.starter;
    register(entry, false, count);
    register(entry, true);
}

export const SUIT_CARDS: readonly CardDefinition[] = freezeData(definitions);
export const SUIT_STARTER: Readonly<Record<string, number>> = freezeData(start);
export const SUIT_POOL: readonly string[] = freezeData(pool);

export function suitCard(kind: string): SuitCard | undefined {
    return index[kind];
}

/** Custom cards keep their normal effect definitions. Only their suit and play type enter
 * the same payment, color tracking and replay rules as the numbered cards. */
export function customSuitPrint(card?: CardDefinition) {
    if (!card || index[card.id] || !canChooseCardSuit(card)) return undefined;
    const effect=card.effect;
    const type: SuitPlayType = effect.type === 'damage' ? 'attack'
        : effect.type === 'power' || effect.type === 'equip' ? 'power' : 'skill';
    return {code:'',type,suit:card.suit ?? null,cost:card.cost,name:card.name,text:card.text,
        equip:effect.type==='equip',target:type==='attack',
        exhaust: !!card.oncePerBattle || effect.labyrinth?.rule==='gain-stamina'};
}

/** Pure strike/guard use the ordinary damage pipeline without a die. Other neutral prints
 * can carry a pending choice, delayed block or another scripted effect. */
export function usesNeutralScript(kind: string): boolean {
    const card = index[kind];
    return !!card && card.suit === null && card.code !== 'B1' && card.code !== 'B2';
}

export function upgradedKind(kind: string): string | undefined {
    return index[kind + '_plus']?.id;
}
