import table from './four-suit-cards.json';
import type { CardDefinition, CardRarity } from './CardTypes';
import { freezeData } from './ImmutableData';
import { renderText } from './RuleText';

export const SUITS = Object.freeze(['♠', '♦', '♣', '♥'] as const);
export type Suit = (typeof SUITS)[number];
export type SuitPlayType = 'attack' | 'skill' | 'power';
export type SuitCardType = SuitPlayType | 'joker';

const stats = [
    'cost',
    'damage',
    'hits',
    'block',
    'draw',
    'boost',
    'bonus',
    'next',
    'weak',
    'vulnerable',
    'dye',
    'energy',
] as const;
type Stat = (typeof stats)[number];
type Values = Record<Stat, number>;
type Entry = Partial<Record<Stat, number | number[]>> & {
    code: string;
    name: string;
    type: SuitCardType;
    rarity: CardRarity | 'basic';
    text: string;
    upText?: string;
    starter?: number[];
    all?: boolean;
    target?: boolean;
    exhaust?: boolean;
    rank?: string;
};

/** The code is the shared name key. A kind additionally fixes print suit and upgrade. */
export interface SuitCard extends Readonly<Values> {
    readonly id: string;
    readonly code: string;
    readonly name: string;
    readonly suit: Suit;
    readonly type: SuitCardType;
    readonly rarity: Entry['rarity'];
    readonly rank?: string;
    readonly upgraded: boolean;
    readonly all: boolean;
    readonly target: boolean;
    readonly exhaust: boolean;
    readonly text: string;
}

const symbols = ['s', 'd', 'c', 'h'];
const labels = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const accents = { '♠': '#91A7BE', '♦': '#D59455', '♣': '#80A697', '♥': '#CD7978' };
const index: Record<string, SuitCard> = Object.create(null);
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
        name,
        cost,
        text,
        summary: text,
        effect,
        weight: 0,
        role: 'normal',
        tag: suit + (card.rank ?? '') + ' ' + labels[type],
        color: accents[suit],
        art: type === 'attack' ? 'attack' : block ? 'dodge' : 'battery',
        chapter: 'ashen-labyrinth',
        initialCount: 0,
        reward: false,
        ...(rarity !== 'basic' ? { rarity } : {}),
        ...(card.exhaust ? { oncePerBattle: true } : {}),
    };
}

function register(entry: Entry, suitIndex: number, upgraded: boolean): void {
    const { code, type, rarity, rank, name, starter } = entry;
    const suffix = code === 'B1' || code === 'B2' ? '_' + symbols[suitIndex] : '';
    const id = 'suit_' + code.toLowerCase() + suffix + (upgraded ? '_plus' : '');
    if (index[id]) throw new Error('重复的四面骰卡牌 ' + id);
    const values = {} as Values;
    for (const key of stats) values[key] = value(entry, key, upgraded);
    const text = renderText(upgraded && entry.upText ? entry.upText : entry.text, values);
    if (/[{}]/.test(text)) throw new Error('无法解析的四面骰牌面 ' + code);
    const card: SuitCard = freezeData({
        ...values,
        id,
        code,
        type,
        rarity,
        rank,
        upgraded,
        suit: SUITS[suitIndex],
        name: name + (upgraded ? '+' : ''),
        text,
        exhaust: !!entry.exhaust,
        all: !!entry.all,
        target: !!entry.target || (type === 'attack' && !entry.all),
    });
    index[id] = card;
    definitions.push(definition(card));
    if (upgraded) return;
    if (starter) start[id] = starter[suitIndex];
    else pool.push(id);
}

// 01–18 spades, 19–36 diamonds, 37–54 clubs, 55–72 hearts.
// For starters the four counts follow the same order.
for (const entry of table as Entry[]) {
    for (let i = 0; i < SUITS.length; i++) {
        if (entry.starter ? !entry.starter[i] : Math.floor((Number(entry.code) - 1) / 18) !== i)
            continue;
        register(entry, i, false);
        register(entry, i, true);
    }
}

export const SUIT_CARDS: readonly CardDefinition[] = freezeData(definitions);
export const SUIT_STARTER: Readonly<Record<string, number>> = freezeData(start);
export const SUIT_POOL: readonly string[] = freezeData(pool);

export function suitCard(kind: string): SuitCard | undefined {
    return index[kind];
}

export function upgradedKind(kind: string): string | undefined {
    return index[kind + '_plus']?.id;
}
