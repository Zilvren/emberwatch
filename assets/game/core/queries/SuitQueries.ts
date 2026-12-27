import { activeEffects } from '../state/SuitState';
import { suitCard, type CardSuit, type Suit, type SuitCard, type SuitPlayType } from '../content/SuitCards';
import type { Battle, CombatCard } from '../RulesTypes';
import type { BattleEnemy, EnemyView } from '../state/EnemyState';
import type {
    SuitBattleState,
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

export function powerCount(state: SuitBattleState, code: string): number {
    return state.powers.filter((kind) => suitCard(kind)!.code === code).length;
}

function naturalMatch(s: SuitBattleState, color: CardSuit): boolean {
    return color !== null && !s.gamble && (s.face === color || s.turn.extra.indexOf(color) >= 0);
}

export function usesGambit(s: SuitBattleState, color: CardSuit, type: SuitPlayType): boolean {
    return (
        color !== null &&
        !s.gamble &&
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
        t = s.turn,
        def = suitCard(card.kind) ?? modifiers.cardInfo?.(card.kind);
    const suit = effectiveSuit(s, card,modifiers);
    const rest = b.hand.filter((c) => c.id !== card.id);
    return {
        kind: card.kind,
        type,
        suit,
        dyed: suit !== (def?.suit ?? null),
        onSuit: suit !== null && !s.gamble && (auto || naturalMatch(s, suit) || usesGambit(s, suit, type)),
        lastAttack: !rest.some((c) => (suitCard(c.kind) ?? modifiers.cardInfo?.(c.kind))?.type === 'attack'),
        hand: rest.length,
        matches: s.gamble ? 0 : rest.filter((c) => effectiveSuit(s, c,modifiers) === s.face).length,
        different: suit !== null && t.colors.some((c) => c !== suit),
        colors: t.colors.length,
        played: t.played,
        paid: t.paid,
        dyedTurn: t.dyed,
        dyedBattle: s.dyed,
        rounds: s.rounds,
        turnRounds: t.rounds,
    };
}

export function copies(s: SuitBattleState, shot: SuitSnapshot): number {
    if (s.gamble || !shot.onSuit) return 0;
    return (
        Math.max(0, powerCount(s, '70') - s.turn.usedMirror) +
        (shot.type === 'attack' ? s.turn.attackCopies : 0)
    );
}

export function payment(b: Battle, card: CombatCard, shot: SuitSnapshot, modifiers: SuitModifiers) {
    const s = activeEffects(b)!,
        t = s.turn,
        def = suitCard(card.kind) ?? modifiers.cardInfo?.(card.kind)!;
    let base = def.cost;
    if (def.code === '17') base -= t.rounds;
    if (def.code === '72') base -= t.colors.length;
    base = Math.max(0, base - (t.discounts[card.id] ?? 0));
    base = Math.max(0, modifiers.adjustCost?.(base, card) ?? base);
    if (t.freeSkill && shot.type === 'skill') base = 0;
    const credit = !s.gamble && shot.onSuit ? Math.min(t.credit, base) : 0;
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
        (d.code === '08' && !s.gamble && s.lit.length >= 3) ||
        (d.code === '62' && shot.colors >= 2)
    );
}

export function cashGuard(s: SuitBattleState, amount: number): number {
    return s.powers.reduce((sum, kind) => {
        const d = suitCard(kind)!;
        return sum + (d.code === '33' ? d.block * amount : 0);
    }, 0);
}

export function wagerOdds(kind: string, colors: readonly Suit[]): number {
    const d = suitCard(kind)!;
    return d.code === '59' && colors.length === 2 ? d.dualOdds : d.odds;
}

export function wagerQuote(ticket: {
    colors: readonly Suit[];
    entries: readonly Readonly<WagerEntry>[];
}) {
    const principal = ticket.entries.reduce((sum, entry) => sum + entry.amount, 0);
    const gross = ticket.entries.reduce(
        (sum, entry) => sum + entry.amount * wagerOdds(entry.kind, ticket.colors),
        0
    );
    return { principal, gross, profit: gross - principal };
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

/** Locked hand and history counts; chips and the actual lamps are read live for each resolution. */
export function amounts(b: Battle, shot: SuitSnapshot) {
    const s = activeEffects(b)!,
        d = suitCard(shot.kind)!,
        on = shot.onSuit;
    let damage = shot.type === 'attack' ? d.damage : 0;
    let hits = d.hits,
        block = shot.type === 'power' ? 0 : d.block,
        draw = shot.type === 'power' ? 0 : d.draw;
    let nextBlock = 0,
        cash = 0,
        follow = 0;
    switch (d.code) {
        case '01':
            draw = 0;
            break;
        case '03':
            cash = Math.min(s.pot, shot.cashAmount ?? s.pot);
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
            if (on && shot.different) damage = d.boost;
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
            if (!s.gamble && s.lit.length >= 3) damage = d.boost;
            break;
        case '11':
            cash = shot.cashAll ? s.pot : 0;
            damage += s.turn.loss + cash * d.boost;
            break;
        case '12':
            damage += d.boost * shot.dyedTurn;
            break;
        case '15':
            cash = s.pot;
            damage += cash * d.boost;
            break;
        case '16':
            hits += shot.dyedBattle;
            break;
        case '17':
            hits += shot.rounds;
            break;
        case '21':
            if (shot.dyed) block += d.boost;
            break;
        case '22':
            if (on && shot.different) block += d.boost;
            break;
        case '23':
            cash = Math.min(s.pot, shot.cashAmount ?? s.pot);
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
        case '39':
            if (!s.ticket) block = 0;
            break;
        case '43':
        case '58':
            if (!on) draw = 0;
            break;
        case '46':
            if (!s.turn.locked && s.ticket) draw += d.boost;
            break;
        case '51':
            draw = s.gamble ? 0 : Math.max(0, s.lit.length - 1) * d.draw;
            break;
        case '54':
            draw = 0;
            break;
    }
    if (!follow) follow = damage;
    return { damage, hits, block, draw, nextBlock, cash, follow };
}

export function actionType(d: Pick<SuitCard,'type'>): SuitPlayType {
    return d.type === 'joker' ? 'attack' : d.type;
}

function onSuitEffect(s: SuitBattleState, d: SuitCard, shot: SuitSnapshot): boolean | undefined {
    switch (d.code) {
        case '05':
        case '22':
            return shot.onSuit && shot.different;
        case '40':
            return shot.onSuit && shot.hand > 0;
        case '42':
        case '43':
            return shot.onSuit && !s.turn.locked;
        case 'B3':
        case '28':
        case '37':
        case '38':
        case '56':
        case '57':
        case '58':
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
    let { draw, hits } = values;
    if (def.code === '09' && !s.gamble && s.lit.length === 4 && !s.turn.locked) hits++;
    if (def.code === '61' && enemy?.weak) {
        hits += enemy.weak;
        nextDamage = attackValue(b, enemy, card.kind, def.boost);
    }
    const all = allTargets(s, shot);
    let { cost } = payment(b, card, shot, modifiers);
    let block = blockValue(values.block, card.kind, modifiers, card) + cashGuard(s, values.cash);
    let text = def.text;
    let counterDamage: number | undefined;
    if (def.code === '11') {
        counterDamage = attackValue(
            b,
            enemy,
            card.kind,
            amounts(b, { ...shot, cashAll: true }).damage,
            modifiers
        );
        text =
            def.text +
            ' 只反扑 ' +
            damage +
            '；反扑并清池 ' +
            counterDamage +
            '（可用筹码 ' +
            s.pot +
            '）。';
    }
    if (def.code === '35') {
        const guard = snapshot(b, card, 'skill', false, modifiers);
        const guardCost = payment(b, card, guard, modifiers).cost;
        block = blockValue(amounts(b, guard).block, card.kind, modifiers, card);
        text =
            '消耗。压轴（' +
            cost +
            '费）造成' +
            damage +
            '点伤害。护场（' +
            guardCost +
            '费）获得' +
            block +
            '点格挡。';
        cost = Math.min(cost, guardCost);
    }
    return {
        suit: shot.suit,
        original: def.suit,
        onSuit: shot.onSuit,
        onSuitEffect: onSuitEffect(s, def, shot),
        dyed: shot.dyed,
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
        ...(counterDamage !== undefined ? { counterDamage } : {}),
        ...(def.code === '61' ? { weakDamage: nextDamage * Math.max(0, hits - 1) } : {}),
    };
}
