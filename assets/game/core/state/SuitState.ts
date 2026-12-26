import type { CardDefinition } from '../content/CardTypes';
import { SUITS, suitCard, customSuitPrint, type CardSuit, type Suit, type SuitPlayType } from '../content/SuitCards';
import type { Random } from '../Random';
import { SUIT_VERSION } from '../content/SuitExpedition';

export type { Suit, SuitPlayType } from '../content/SuitCards';

export interface SuitPreview {
    suit: CardSuit;
    original: CardSuit;
    dyed: boolean;
    onSuit: boolean;
    /** Whether this card's own on-suit branch is active; absent on cards without one. */
    onSuitEffect?: boolean;
    cost: number;
    /** Each hit before armor. Total excludes copies and independent powers. */
    damage: number;
    nextDamage: number;
    totalDamage: number;
    hits: number;
    block: number;
    draw: number;
    all: boolean;
    target: boolean;
    text: string;
    nextBlock: number;
    copies: number;
    chipCost?: number;
    counterDamage?: number;
    weakDamage?: number;
}

export interface SuitOption {
    id: string;
    label: string;
    kind?: string;
    detail?: string;
}

export interface SuitAmountChoice {
    min: number;
    max: number;
    initial: number;
}

export interface SuitChoice {
    title: string;
    options: SuitOption[];
    amount?: SuitAmountChoice;
}

// Structural to avoid a dependency on RulesTypes.
export interface SuitEntity {
    id: string;
    kind: string;
    origin?: string;
    temporary: boolean;
}

export interface WagerDecision {
    amount: number;
    colors: Suit[];
}

export interface WagerEntry {
    kind: string;
    amount: number;
}

export interface WagerTicket {
    id: number;
    colors: Suit[];
    entries: WagerEntry[];
    riders: { kind: string; damage: number }[];
    rescues: number;
}

export interface WagerResult {
    id: number;
    face: Suit;
    outcome: 'win' | 'refund' | 'loss';
    principal: number;
    returned: number;
    net: number;
}

export interface SuitRandomState {
    roll: number;
    rescue: number;
    forward: number;
    cards: number;
}

/** Immutable counts before payment. The chosen resource transactions are recorded once per real play. */
export interface SuitSnapshot {
    kind: string;
    type: SuitPlayType;
    suit: CardSuit;
    onSuit: boolean;
    dyed: boolean;
    lastAttack: boolean;
    hand: number;
    matches: number;
    colors: number;
    different: boolean;
    played: number;
    paid: number;
    dyedTurn: number;
    dyedBattle: number;
    rounds: number;
    turnRounds: number;
    cashAmount?: number;
    cashAll?: boolean;
    spendWeak?: boolean;
    wager?: WagerDecision;
}

export type EffectMode = 'active' | 'auto' | 'copy' | 'history';

export type SuitPlay = {
    step: 'play';
    card: SuitEntity;
    auto: boolean;
    target?: number;
    branch?: 'attack' | 'skill';
    entered?: boolean;
    cashAmount?: number;
    cashAll?: boolean;
    wagerAmount?: number;
    wager?: WagerDecision;
};

export type SuitEffect = {
    step: 'effect';
    shot: SuitSnapshot;
    mode: EffectMode;
    target: number;
    remaining: number;
    /** Real entity's finish task owns choices, including after a save/reload. */
    owner?: string;
};

export type SuitFinish = {
    step: 'finish';
    card: SuitEntity;
    shot: SuitSnapshot;
    auto: boolean;
    powers: number;
    wheels: string[];
    previousColor?: Suit;
};

export type SuitWagerTask = {
    step: 'wager';
    owner: string;
    kind: string;
    wagerAmount?: number;
};

export type SuitSettlementTask = {
    step: 'settle-wager';
    ticketId: number;
    face: Suit;
    extraDraw: number;
    rescueFace?: Suit;
};

/** The top is the last item. Suspended interactions contain all their durable data. */
export type SuitTask =
    | SuitPlay
    | SuitEffect
    | SuitFinish
    | SuitWagerTask
    | SuitSettlementTask
    | { step: 'dawn'; openingDraw: number }
    | { step: 'replay'; index: number; focus: number }
    | { step: 'move'; direction: 'back' | 'forward' }
    | { step: 'dye'; ids: string[]; count: number; color?: Suit; draw: number }
    | { step: 'retain' }
    | { step: 'spend-weak'; owner: string; kind: string; target: number; mode: EffectMode }
    | { step: 'extra'; count: number };

export interface SuitTurn {
    played: number;
    paid: number;
    dyed: number;
    rounds: number;
    activeRound: boolean;
    locked: boolean;
    freeSkill: boolean;
    colors: Suit[];
    lastColor?: Suit;
    extra: Suit[];
    dye: Record<string, Suit>;
    discounts: Record<string, number>;
    credit: number;
    wheels: string[];
    attackCopies: number;
    usedMirror: number;
    usedGambit: number;
    retained: string[];
    reduction: number;
    guardIncome: number;
    enemyAttacked: boolean;
    enemyLoss: number;
    loss: number;
}

export interface SuitBattleState {
    version: number;
    face: Suit;
    lit: Suit[];
    rounds: number;
    dyed: number;
    gamble: boolean;
    pot: number;
    ticket?: WagerTicket;
    wagerSerial: number;
    lastWager?: WagerResult;
    rng: SuitRandomState;
    powers: string[];
    history: SuitSnapshot[];
    nextBlock: number;
    nextExtra: number;
    encoreEnergy: number;
    encoreDraw: number;
    debt: number;
    preventHits: number;
    playerWeak: number;
    playerVulnerable: number;
    turn: SuitTurn;
    stack: SuitTask[];
    choice?: SuitChoice;
}

export function newSuitTurn(): SuitTurn {
    return {
        played: 0,
        paid: 0,
        dyed: 0,
        rounds: 0,
        activeRound: false,
        locked: false,
        freeSkill: false,
        colors: [],
        extra: [],
        dye: {},
        discounts: {},
        credit: 0,
        wheels: [],
        attackCopies: 0,
        usedMirror: 0,
        usedGambit: 0,
        retained: [],
        reduction: 0,
        guardIncome: 0,
        enemyAttacked: false,
        enemyLoss: 0,
        loss: 0,
    };
}

export function activeEffects<T>(battle?: { readonly suit?: T; readonly cardEffects?: T } | null): T | undefined {
    return battle?.suit ?? battle?.cardEffects;
}

export function newSuitBattleState(random?: Random): SuitBattleState {
    const seed = (fallback: number) =>
        random ? Math.floor(random.next() * 4294967296) || fallback : fallback;
    return {
        version: SUIT_VERSION,
        face: '♠',
        lit: [],
        rounds: 0,
        dyed: 0,
        gamble: false,
        pot: 0,
        wagerSerial: 0,
        rng: {
            roll: seed(129721),
            rescue: seed(261271),
            forward: seed(410279),
            cards: seed(714137),
        },
        powers: [],
        history: [],
        nextBlock: 0,
        nextExtra: 0,
        encoreEnergy: 0,
        encoreDraw: 0,
        debt: 0,
        preventHits: 0,
        playerWeak: 0,
        playerVulnerable: 0,
        turn: newSuitTurn(),
        stack: [],
    };
}

const object = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): v is number =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const signed = (v: unknown): boolean => Number.isSafeInteger(v);
const flag = (v: unknown): v is boolean => typeof v === 'boolean';
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const suit = (v: unknown): v is Suit => typeof v === 'string' && SUITS.some((s) => s === v);
const unique = (list: unknown, check: (v: unknown) => boolean): boolean =>
    Array.isArray(list) && list.every(check) && new Set(list).size === list.length;
const dictionary = (v: unknown, check: (v: unknown) => boolean) =>
    object(v) &&
    Object.keys(v).every((key) => text(key) && !(key in Object.prototype) && check(v[key]));
const optionalCount = (v: unknown) => v === undefined || count(v);
const optionalFlag = (v: unknown) => v === undefined || flag(v);
const wagerCodes = ['01', '59', '60', '53'];
const validWager = (v: WagerDecision | undefined): boolean =>
    v === undefined ||
    (!!v &&
        count(v.amount) &&
        unique(v.colors, suit) &&
        (v.amount === 0 ? !v.colors.length : v.colors.length === 1 || v.colors.length === 2));
const validRng = (n: unknown) => count(n) && n > 0 && n <= 0xffffffff;

type SuitLookup = (kind:string)=>ReturnType<typeof suitCard> | ReturnType<typeof customSuitPrint>;
function validCard(card: SuitEntity, lookup:SuitLookup): boolean {
    return (
        !!card &&
        text(card.kind) &&
        !!lookup(card.kind) &&
        flag(card.temporary) &&
        text(card.id) &&
        (card.origin === undefined || text(card.origin))
    );
}

function validSnapshot(v: SuitSnapshot,lookup:SuitLookup): boolean {
    if (!v || !text(v.kind) || (v.suit !== null && !suit(v.suit))) return false;
    const card = lookup(v.kind);
    if (
        !card ||
        (card.type !== v.type &&
            !(card.type === 'joker' && (v.type === 'attack' || v.type === 'skill')))
    )
        return false;
    return (
        [v.onSuit, v.dyed, v.lastAttack, v.different].every(flag) &&
        (v.suit !== null || (card.suit === null && !v.onSuit && !v.different)) &&
        v.dyed === (card.suit !== v.suit) &&
        [
            v.hand,
            v.matches,
            v.colors,
            v.played,
            v.paid,
            v.dyedTurn,
            v.dyedBattle,
            v.rounds,
            v.turnRounds,
        ].every(count) &&
        v.matches <= v.hand &&
        v.colors <= SUITS.length &&
        optionalCount(v.cashAmount) &&
        optionalFlag(v.cashAll) &&
        optionalFlag(v.spendWeak) &&
        validWager(v.wager) &&
        (v.cashAmount === undefined || ['03', '23'].indexOf(card.code) >= 0) &&
        (v.cashAll === undefined || card.code === '11') &&
        (v.spendWeak === undefined || card.code === '61') &&
        (v.wager === undefined || wagerCodes.indexOf(card.code) >= 0)
    );
}

function ownsEffect(state: SuitBattleState, owner: string): boolean {
    return state.stack.some((task) => task.step === 'finish' && task.card.id === owner);
}

function validTask(task: SuitTask, state: SuitBattleState,lookup:SuitLookup): boolean {
    switch (task?.step) {
        case 'play':
            return (
                validCard(task.card,lookup) &&
                flag(task.auto) &&
                optionalCount(task.target) &&
                optionalFlag(task.entered) &&
                optionalCount(task.cashAmount) &&
                optionalFlag(task.cashAll) &&
                optionalCount(task.wagerAmount) &&
                validWager(task.wager) &&
                (task.branch === undefined ||
                    (['attack', 'skill'].indexOf(task.branch) >= 0 &&
                        suitCard(task.card.kind)?.type === 'joker'))
            );
        case 'effect':
            return (
                validSnapshot(task.shot,lookup) &&
                count(task.remaining) &&
                count(task.target) &&
                ['active', 'auto', 'copy', 'history'].indexOf(task.mode) >= 0 &&
                (task.mode === 'history'
                    ? task.owner === undefined
                    : text(task.owner) && ownsEffect(state, task.owner))
            );
        case 'finish':
            return (
                validCard(task.card,lookup) &&
                validSnapshot(task.shot,lookup) &&
                task.card.kind === task.shot.kind &&
                flag(task.auto) &&
                count(task.powers) &&
                task.powers <= state.powers.length &&
                Array.isArray(task.wheels) &&
                task.wheels.every((kind) => suitCard(kind)?.code === '54') &&
                (task.previousColor === undefined || suit(task.previousColor))
            );
        case 'wager':
            return (
                text(task.owner) &&
                ownsEffect(state, task.owner) &&
                ['01', '59', '60'].indexOf(suitCard(task.kind)?.code ?? '') >= 0 &&
                optionalCount(task.wagerAmount)
            );
        case 'settle-wager':
            return (
                count(task.ticketId) &&
                task.ticketId === state.ticket?.id &&
                suit(task.face) && task.face===state.face &&
                count(task.extraDraw) &&
                (task.rescueFace === undefined || suit(task.rescueFace))
            );
        case 'replay':
            return count(task.index) && task.index <= state.history.length && count(task.focus);
        case 'move':
            return task.direction === 'back' || task.direction === 'forward';
        case 'dye':
            return (
                unique(task.ids, text) &&
                count(task.count) &&
                count(task.draw) &&
                (task.color === undefined || suit(task.color))
            );
        case 'retain':
            return true;
        case 'spend-weak':
            return (
                text(task.owner) &&
                ownsEffect(state, task.owner) &&
                suitCard(task.kind)?.code === '61' &&
                count(task.target) &&
                ['active', 'auto'].indexOf(task.mode) >= 0
            );
        case 'extra':
            return count(task.count);
        case 'dawn':
            return count(task.openingDraw);
        default:
            return false;
    }
}

function validTicket(state: SuitBattleState): boolean {
    const t = state.ticket;
    if (!t) return t === undefined;
    if (
        !count(t.id) ||
        t.id === 0 ||
        t.id !== state.wagerSerial ||
        !unique(t.colors, suit) ||
        [1, 2].indexOf(t.colors.length) < 0 ||
        !Array.isArray(t.entries) ||
        !t.entries.length ||
        !Array.isArray(t.riders) ||
        !count(t.rescues)
    )
        return false;
    for (const entry of t.entries) {
        const card = entry && suitCard(entry.kind);
        if (
            !card ||
            wagerCodes.indexOf(card.code) < 0 ||
            !count(entry.amount) ||
            !entry.amount ||
            (t.colors.length === 2 && card.code !== '59')
        )
            return false;
        if (['01', '60'].indexOf(card.code) >= 0 && entry.amount !== card.stake) return false;
    }
    return (
        t.riders.every(
            (rider) => !!rider && suitCard(rider.kind)?.code === '10' && count(rider.damage)
        ) &&
        (!state.lastWager || state.lastWager.id < t.id)
    );
}

function validChoice(state: SuitBattleState, hand: readonly {id:string;kind:string}[]): boolean {
    const { choice, stack } = state;
    if (!choice) return choice === undefined && stack.length === 0;
    const pending = stack[stack.length - 1];
    if (!pending || ['finish', 'replay', 'effect', 'dawn'].indexOf(pending.step) >= 0) return false;
    if (!text(choice.title) || !Array.isArray(choice.options) || !choice.options.length)
        return false;
    if (choice.amount !== undefined) {
        const a = choice.amount;
        if (
            !a ||
            ![a.min, a.max, a.initial].every(count) ||
            a.min > a.max ||
            a.initial < a.min ||
            a.initial > a.max ||
            ['play', 'wager'].indexOf(pending.step) < 0 ||
            a.max !== state.pot
        )
            return false;
    }
    const ids = new Set<string>();
    for (const option of choice.options) {
        if (
            !option ||
            !text(option.id) ||
            !text(option.label) ||
            ids.has(option.id) ||
            (option.kind !== undefined && (!text(option.kind) || (!suitCard(option.kind) &&
                !hand.some(c => c.id === option.id && c.kind === option.kind)))) ||
            (option.detail !== undefined && typeof option.detail !== 'string')
        )
            return false;
        ids.add(option.id);
    }
    return true;
}

/** The enclosing save validator owns the card piles, origins and enemy slots. */
export function validateSuitState(value: unknown, hand: readonly {id:string;kind:string}[] = [], die = true,
    definitions?:Readonly<Record<string,CardDefinition>>): value is SuitBattleState {
    const lookup:SuitLookup = kind=>suitCard(kind) ?? (die ? customSuitPrint(definitions?.[kind]) : undefined);
    if (!object(value)) return false;
    const state = value as unknown as SuitBattleState;
    const t = state.turn;
    if (
        state.version !== SUIT_VERSION ||
        !t ||
        !flag(state.gamble) ||
        !suit(state.face) ||
        !unique(state.lit, suit) ||
        (!die || state.gamble ? !!state.lit.length : state.lit.indexOf(state.face) < 0)
    )
        return false;
    if (
        !state.rng ||
        ![state.rng.roll, state.rng.rescue, state.rng.forward, state.rng.cards].every(validRng)
    )
        return false;
    if (
        !unique(t.colors, suit) ||
        !unique(t.extra, suit) ||
        !dictionary(t.dye, suit) ||
        !dictionary(t.discounts, count) ||
        !unique(t.retained, text)
    )
        return false;
    if (t.lastColor === undefined ? !!t.colors.length : t.colors.indexOf(t.lastColor) < 0)
        return false;
    if (![t.activeRound, t.locked, t.freeSkill, t.enemyAttacked].every(flag)) return false;
    if (
        ![
            state.rounds,
            state.dyed,
            state.pot,
            state.wagerSerial,
            state.nextBlock,
            state.nextExtra,
            state.encoreEnergy,
            state.encoreDraw,
            state.debt,
            state.preventHits,
            state.playerWeak,
            state.playerVulnerable,
            t.played,
            t.paid,
            t.dyed,
            t.rounds,
            t.credit,
            t.attackCopies,
            t.usedMirror,
            t.usedGambit,
            t.reduction,
            t.guardIncome,
            t.enemyLoss,
            t.loss,
        ].every(count)
    )
        return false;
    if (!Array.isArray(t.wheels) || !t.wheels.every((kind) => suitCard(kind)?.code === '54'))
        return false;
    if (state.gamble && (t.credit || t.colors.length || t.extra.length || t.wheels.length))
        return false;
    if (!validTicket(state)) return false;
    const last = state.lastWager;
    if (
        last !== undefined &&
        (!last ||
            !count(last.id) ||
            last.id === 0 ||
            last.id > state.wagerSerial ||
            !suit(last.face) ||
            ['win', 'refund', 'loss'].indexOf(last.outcome) < 0 ||
            !count(last.principal) ||
            !count(last.returned) ||
            !signed(last.net) || last.net!==last.returned-last.principal || !last.principal ||
            (last.outcome==='refund'&&last.returned!==last.principal) ||
            (last.outcome==='loss'&&last.returned!==0))
    )
        return false;
    if (
        !Array.isArray(state.powers) ||
        !state.powers.every((k) => text(k) && suitCard(k)?.type === 'power')
    )
        return false;
    if (
        !Array.isArray(state.history) ||
        !state.history.every((h) => validSnapshot(h,lookup) && h.type === 'attack' && h.onSuit)
    )
        return false;
    return (
        t.rounds <= state.rounds &&
        t.dyed <= state.dyed &&
        Array.isArray(state.stack) &&
        state.stack.every((task) => validTask(task,state,lookup)) &&
        validChoice(state, hand)
    );
}
