import { activeEffects, MANUAL_WAGER, wagerColors } from '../state/SuitState';
import { SUITS, suitCard, type CardSuit, type Suit, type SuitCard, type SuitPlayType } from '../content/SuitCards';
import { phrases } from '../content/GameText';
import type { Battle, CombatCard } from '../RulesTypes';
import type { BattleEnemy, EnemyView } from '../state/EnemyState';
import type { ReadonlyValue } from '../state/GameState';
import type {
    EffectMode,
    SuitBattleState,
    SuitOption,
    SuitEntity,
    SuitPreview,
    SuitSnapshot,
    WagerEntry,
} from '../state/SuitState';
import { battleEnemies, intentPerHitDamage } from './BattleQueries';
import { encounterStrikes } from './EncounterPlan';
import { SUIT_BALANCE } from '../content/SuitExpedition';

/** Preview calls these too. Implementations only read combat state. */
export interface SuitModifiers {
    cardInfo?(kind: string): {
        type: 'attack'|'skill'|'power'|'joker'; name:string; text:string; cost:number; block?:number;
        suit?: CardSuit; code?: string; exhaust?: boolean; equip?: boolean; target?: boolean;
    } | undefined;
    adjustCost?(amount: number, card: CombatCard): number;
    adjustDamage?(base: number, kind: string, target: BattleEnemy): number;
    adjustBlock?(base: number, kind: string, card?: Readonly<CombatCard>): number;
}

export function effectiveSuit(state: SuitBattleState, card: SuitEntity, modifiers?: SuitModifiers): CardSuit {
    return state.turn.dye[card.id] ?? (suitCard(card.kind) ?? modifiers?.cardInfo?.(card.kind))?.suit ?? null;
}

/** Compare the actual suit only. An effect can grant 当令 without changing the card. */
export function matchesDie(s: SuitBattleState, card: SuitEntity, modifiers?: SuitModifiers): boolean {
    return effectiveSuit(s, card, modifiers) === s.face;
}

/** Prefer any matching card. Fallbacks take the first real copy in the shuffled pile. */
export function openingCompassChoices<T extends SuitEntity>(
    s: SuitBattleState, pile: readonly T[], modifiers?: SuitModifiers
): T[] {
    const matches = pile.filter(card => matchesDie(s, card, modifiers));
    if (matches.length || !pile.length) return matches;
    return [pile.find(card => suitCard(card.kind)?.code === 'B4') ?? pile[0]];
}

export function powerCount(state: { readonly powers: readonly string[] }, code: string): number {
    return state.powers.filter((kind) => suitCard(kind)!.code === code).length;
}

function naturalMatch(s: SuitBattleState, color: CardSuit): boolean {
    return color !== null && (s.face === color || s.turn.extra.indexOf(color) >= 0);
}

export function usesGambit(s: SuitBattleState, color: CardSuit, type: SuitPlayType): boolean {
    return (
        color !== null &&
        type !== 'power' &&
        !naturalMatch(s, color) &&
        powerCount(s, '68') > s.turn.usedGambit
    );
}

export function snapshot(
    b: Battle,
    card: CombatCard,
    type: SuitPlayType,
    auto = false,
    modifiers: SuitModifiers = {}
): SuitSnapshot {
    const s = activeEffects(b)!,
        t = s.turn;
    const suit = effectiveSuit(s, card,modifiers);
    const rest = b.hand.filter((c) => c.id !== card.id);
    return {
        kind: card.kind,
        type,
        suit,
        onSuit: suit !== null && (auto || naturalMatch(s, suit) || usesGambit(s, suit, type)),
        lastAttack: !rest.some((c) => (suitCard(c.kind) ?? modifiers.cardInfo?.(c.kind))?.type === 'attack'),
        hand: rest.length,
        matches: rest.filter(c => matchesDie(s, c, modifiers)).length,
        different: suit !== null && t.colors.some((c) => c !== suit),
        colors: t.colors.length,
        played: t.played,
        paid: t.paid,
        turnOnSuitPlays: t.onSuitPlays,
        battleOnSuitPlays: s.onSuitPlays,
        rounds: s.rounds,
        turnRounds: t.rounds,
    };
}

export function copies(s: SuitBattleState, shot: SuitSnapshot): number {
    if (!shot.onSuit) return 0;
    return (
        Math.max(0, powerCount(s, '70') - s.turn.usedMirror) +
        (shot.type === 'attack' ? s.turn.attackCopies : 0)
    );
}

export function payment(b: Battle, card: CombatCard, shot: SuitSnapshot, modifiers: SuitModifiers) {
    const s = activeEffects(b)!,
        t = s.turn,
        print = suitCard(card.kind),
        def = print ?? modifiers.cardInfo?.(card.kind)!;
    let base = def.cost;
    if (def.code === '17') base -= t.rounds;
    if (print?.code === '45' && shot.matches >= print.matchThreshold) base -= print.matchDiscount;
    if (def.code === '72') base -= t.colors.length;
    base = Math.max(0, base - (t.discounts[card.id] ?? 0));
    base = Math.max(0, modifiers.adjustCost?.(base, card) ?? base);
    if (t.freeSkill && shot.type === 'skill') base = 0;
    const credit = shot.onSuit ? Math.min(t.credit, base) : 0;
    return { cost: base - credit, credit };
}

/** Direct power damage bypasses these attack multipliers, but still goes through enemy armor. */
export function attackValue(
    b: Battle,
    target: BattleEnemy | null,
    kind: string,
    base: number,
    modifiers?: SuitModifiers,
    appliesVulnerable = false
): number {
    if (!base) return 0;
    const raw = target ? modifiers?.adjustDamage?.(base, kind, target) ?? base : base;
    return Math.max(
        0,
        Math.floor(raw * (activeEffects(b)!.playerWeak ? 0.75 : 1) * (target?.vulnerable || appliesVulnerable ? 1.5 : 1))
    );
}

export function blockValue(
    base: number,
    kind: string,
    modifiers?: SuitModifiers,
    card?: CombatCard
): number {
    return base ? Math.max(0, modifiers?.adjustBlock?.(base, kind, card) ?? base) : 0;
}

export function allTargets(s: SuitBattleState, shot: SuitSnapshot): boolean {
    const d = suitCard(shot.kind)!;
    return (
        d.all ||
        (d.code === '08' && s.lit.length >= 3) ||
        (d.code === '62' && shot.colors >= 2)
    );
}

export function cashGuard(s: SuitBattleState, amount: number): number {
    return s.powers.reduce((sum, kind) => {
        const d = suitCard(kind)!;
        return sum + (d.code === '33' ? d.block * amount : 0);
    }, 0);
}

/** Combine all contributions first. A fractional chip is rounded down only once. */
export function wagerQuote(ticket: {
    colors: readonly Suit[];
    entries: readonly Readonly<WagerEntry>[];
    returnBonusPercent?: number;
}) {
    const principal = ticket.entries.reduce((sum, entry) => sum + entry.amount, 0);
    const base = ticket.colors.length === 2 ? SUIT_BALANCE.wagerDualOdds : SUIT_BALANCE.wagerSingleOdds;
    const rate = base * (100 + (ticket.returnBonusPercent ?? 0));
    const gross = Math.floor(principal * rate / 100);
    return { principal, gross, profit: gross - principal, odds: rate / 100 };
}

type WagerView = ReadonlyValue<Pick<SuitBattleState, 'pot' | 'ticket' | 'powers' | 'preparedWager'>>;

/** 鸿运连庄 adds a share of the enhanced profit, excluding the original principal. */
export function winningWagerReturn(state: Pick<WagerView, 'powers'>, quote: ReturnType<typeof wagerQuote>) {
    return quote.gross + Math.max(0, quote.profit) * powerCount(state, '69');
}

/** The option text and interactive preview share the exact settlement calculation. */
export function pendingWagerQuote(state: WagerView, colors: readonly Suit[]) {
    const entries = [...(state.ticket?.entries ?? []), { kind: MANUAL_WAGER, amount: state.pot } as const];
    const effects = state.ticket ?? state.preparedWager;
    const quote = wagerQuote({ colors, entries, returnBonusPercent: effects?.returnBonusPercent });
    return {
        principal: quote.principal,
        returned: winningWagerReturn(state, quote),
        odds: quote.odds,
        count: colors.length,
    };
}

const say = phrases('SuitCombat');
const faceNames: Record<Suit, string> = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };

/** Opening a new ticket always offers all four singles and the six unique pairs. */
export function wagerColorChoice(s: SuitBattleState) {
    const choices = wagerColors();
    const options: SuitOption[] = choices.map(colors => {
        const quote = pendingWagerQuote(s, colors);
        return {
            id: 'colors:' + colors.join(''),
            label: colors.map(color => color + ' ' + faceNames[color]).join(' / '),
            detail: say('betResult', quote.returned, quote.principal),
        };
    });
    options.push({ id: 'cancel', label: say('cancelWager') });
    return { choices, title: say('manualWager', s.pot), options };
}

type SuitDefense = {
    readonly playerVulnerable: number;
    readonly turn: { readonly reduction: number };
};
export function suitHitDamage(state: SuitDefense, amount: number): number {
    const amplified = state.playerVulnerable
        ? Math.floor((amount * SUIT_BALANCE.vulnerablePercent) / 100)
        : amount;
    return Math.max(0, amplified - state.turn.reduction);
}
export function suitIncomingStrikes(state: SuitDefense, enemy: EnemyView) {
    if (enemy.hp <= 0 || enemy.intent !== 'attack') return [];
    const strikes = enemy.encounter
        ? encounterStrikes(enemy)
        : [{ damage: intentPerHitDamage(enemy), hits: enemy.hits ?? 1 }];
    return strikes.map((hit) => ({ damage: suitHitDamage(state, hit.damage), hits: hit.hits }));
}
export function suitIncomingDamage(state: SuitDefense, enemy: EnemyView): number {
    return suitIncomingStrikes(state, enemy).reduce((sum, hit) => sum + hit.damage * hit.hits, 0);
}

/** Spend complete groups only. 11 also clears an odd remainder on play. */
export function lossBenefit(amount: number, card: SuitCard) {
    const step = card.code === '11' ? card.lostChipsPerDamage : card.lossStep;
    const available = card.code === '20' ? Math.min(amount, card.lossLimit) : amount;
    const bonus = Math.floor(available / step);
    return { bonus, spent: bonus * step };
}

/** Locked hand and history counts; chips and the actual lamps are read live for each resolution. */
export function amounts(b: Battle, shot: SuitSnapshot, mode: EffectMode = 'active') {
    const s = activeEffects(b)!,
        d = suitCard(shot.kind)!,
        on = shot.onSuit;
    let damage = shot.type === 'attack' ? d.damage : 0;
    let hits = d.hits,
        block = shot.type === 'power' ? 0 : d.block,
        draw = shot.type === 'power' ? 0 : d.draw;
    let nextBlock = 0,
        cash = 0,
        spentLoss = 0,
        follow = 0;
    switch (d.code) {
        case '03':
            cash = Math.min(s.pot, d.cashLimit);
            damage += cash * d.boost;
            break;
        case 'B3':
        case '37':
            if (on) damage = d.boost;
            break;
        case '04':
            damage += d.boost * shot.matches;
            break;
        case '05':
            if (shot.different) damage = d.boost;
            break;
        case '06':
            follow = d.boost;
            hits = 2;
            break;
        case '07':
            if (shot.lastAttack) {
                follow = d.boost;
                hits = 2;
            }
            break;
        case '08':
            if (s.lit.length >= 3) damage = d.boost;
            break;
        case '11':
        case '20':
            if (mode === 'active') {
                const { bonus, spent } = lossBenefit(s.pendingLoss, d);
                spentLoss = spent;
                if (d.code === '11') damage += bonus;
                else block += bonus;
            }
            break;
        case '12':
            damage += d.boost * shot.turnOnSuitPlays;
            break;
        case '15':
            cash = s.pot;
            damage += cash * d.boost;
            break;
        case '16':
            hits += Math.floor(shot.battleOnSuitPlays / d.onSuitPlaysPerHit);
            break;
        case '17':
            hits += shot.rounds;
            break;
        case '22':
            if (shot.different) block += d.boost;
            break;
        case '23':
            cash = Math.min(s.pot, d.cashLimit);
            block += cash * d.boost;
            break;
        case '24':
            nextBlock = d.next;
            break;
        case '25':
            block += d.boost * shot.turnRounds;
            break;
        case '26':
            nextBlock = d.next * shot.matches;
            break;
        case '21':
        case '28':
            if (on) block += d.boost;
            break;
        case '32':
            if (shot.paid >= 2) block += d.boost;
            break;
        case '34':
            draw = 0;
            break;
        case '35':
            if (shot.type === 'attack') {
                damage += d.boost * shot.played;
                block = 0;
            } else block += d.bonus * shot.hand;
            break;
        case '38':
            if (on) draw = d.upgraded ? d.bonus : d.draw + d.boost;
            break;
        case '43':
            if (!on) draw = 0;
            break;
        case '58':
            if (!d.upgraded && !on) draw = 0;
            break;
        case '51':
            draw = Math.max(0, s.lit.length - 1) * d.draw;
            break;
        case '73': {
            const extra = Math.floor(Math.min(s.pot, d.cashLimit) / d.chipsPerDraw);
            cash = extra * d.chipsPerDraw;
            draw += extra;
            break;
        }
    }
    if (!follow) follow = damage;
    return { damage, hits, block, draw, nextBlock, cash, follow, spentLoss };
}

export function actionType(d: Pick<SuitCard,'type'>): SuitPlayType {
    return d.type === 'joker' ? 'attack' : d.type;
}

/** The four distinct lit faces, independent of the current trump and this turn's plays. */
export function fourSuitsLit(s: Pick<SuitBattleState, 'lit'>): boolean {
    return SUITS.every(suit => s.lit.indexOf(suit) >= 0);
}

/** 09 needs a legal forward step as well as four lights, regardless of the current suit. */
export function canAdvanceToFullWheel(s: SuitBattleState): boolean {
    return !s.turn.locked && fourSuitsLit(s);
}

function onSuitEffect(s: SuitBattleState, d: SuitCard, shot: SuitSnapshot): boolean | undefined {
    switch (d.code) {
        case '05':
        case '22':
            return shot.different;
        case '09':
            return canAdvanceToFullWheel(s);
        case '36':
            return fourSuitsLit(s);
        case '42':
        case '43':
            return shot.onSuit && !s.turn.locked;
        case '58':
            return d.upgraded ? undefined : shot.onSuit;
        case 'B3':
        case '21':
        case '28':
        case '37':
        case '38':
        case '56':
        case '57':
        case '64':
            return shot.onSuit;
        default:
            return undefined;
    }
}

export function suitPreview(
    b: Battle,
    card: CombatCard,
    slot?: number | null,
    modifiers: SuitModifiers = {}
): SuitPreview {
    const s = activeEffects(b)!,
        def = suitCard(card.kind)!;
    const enemies = battleEnemies(b);
    // Card choices can use the rules' default target. An un-aimed hand passes null explicitly.
    const enemy = slot === null ? null : slot === undefined ? enemies.find((e) => e.hp) ?? b
        : enemies[slot]?.hp ? enemies[slot] : null;
    const shot = snapshot(b, card, actionType(def), false, modifiers);
    const values = amounts(b, shot);
    const damage = attackValue(b, enemy, card.kind, values.damage, modifiers);
    // A follow-up benefits from vulnerability the card itself applies even without an aimed victim.
    let nextDamage = attackValue(b, enemy, card.kind, values.follow, undefined, def.code === '06' && def.vulnerable > 0);
    const condition = onSuitEffect(s, def, shot);
    let { draw, hits } = values;
    if (def.code === '09' && condition) hits++;
    if (def.code === '61' && enemy?.weak) {
        hits += enemy.weak;
        nextDamage = attackValue(b, enemy, card.kind, def.boost);
    }
    const all = allTargets(s, shot);
    let { cost } = payment(b, card, shot, modifiers);
    let block = blockValue(values.block, card.kind, modifiers, card) + cashGuard(s, values.cash);
    let text = def.text;
    if (def.code === '35') {
        const guard = snapshot(b, card, 'skill', false, modifiers);
        const guardCost = payment(b, card, guard, modifiers).cost;
        block = blockValue(amounts(b, guard).block, card.kind, modifiers, card);
        text =
            '压轴（' +
            cost +
            '费）造成' +
            damage +
            '点伤害。护场（' +
            guardCost +
            '费）获得' +
            block +
            '点格挡。' + (def.exhaust ? '\n消耗' : '');
        cost = Math.min(cost, guardCost);
    }
    return {
        suit: shot.suit,
        original: def.suit,
        onSuit: shot.onSuit,
        onSuitEffect: condition,
        cost,
        damage,
        nextDamage,
        totalDamage: damage + nextDamage * (hits - 1),
        hits,
        block,
        draw,
        nextBlock: values.nextBlock,
        copies: copies(s, shot),
        all,
        target: def.target && !all,
        text,
        ...(values.cash ? { chipCost: values.cash } : {}),
        ...(values.spentLoss ? { lossCost: values.spentLoss } : {}),
        ...(def.code === '61' ? { weakDamage: nextDamage * Math.max(0, hits - 1) } : {}),
    };
}
