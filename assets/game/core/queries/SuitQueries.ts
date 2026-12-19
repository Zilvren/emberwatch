import { suitCard, type Suit, type SuitCard, type SuitPlayType } from '../content/SuitCards';
import type { Battle, CombatCard } from '../RulesTypes';
import type { BattleEnemy } from '../state/EnemyState';
import type { SuitBattleState, SuitEntity, SuitPreview, SuitSnapshot } from '../state/SuitState';
import { battleEnemies } from './BattleQueries';
import { encounterHitCount } from './EncounterPlan';

/** Preview calls these too. Implementations only read combat state. */
export interface SuitModifiers {
    adjustCost?(amount: number, card: CombatCard): number;
    adjustDamage?(base: number, kind: string, target: BattleEnemy): number;
    adjustBlock?(base: number, kind: string, card?: Readonly<CombatCard>): number;
}

export function effectiveSuit(state: SuitBattleState, card: SuitEntity): Suit {
    return state.turn.dye[card.id] ?? suitCard(card.kind)!.suit;
}

export function powerCount(state: SuitBattleState, code: string): number {
    let count = 0;
    for (const kind of state.powers) if (suitCard(kind)!.code === code) count++;
    return count;
}

export function cardPairs(hand: readonly SuitEntity[]): { pairs: number; singles: SuitEntity[] } {
    const singles = new Map<string, SuitEntity>();
    let pairs = 0;
    for (const card of hand) {
        const code = suitCard(card.kind)!.code;
        if (singles.delete(code)) pairs++;
        else singles.set(code, card);
    }
    return { pairs, singles: Array.from(singles.values()) };
}

function naturalMatch(s: SuitBattleState, color: Suit): boolean {
    return s.face === color || s.turn.extra.indexOf(color) >= 0;
}

export function usesGambit(s: SuitBattleState, color: Suit, type: SuitPlayType): boolean {
    return type !== 'power' && !naturalMatch(s, color) && powerCount(s, '68') > s.turn.usedGambit;
}

export function snapshot(
    b: Battle,
    card: CombatCard,
    type: SuitPlayType,
    auto = false
): SuitSnapshot {
    const s = b.suit!,
        t = s.turn,
        def = suitCard(card.kind)!;
    const suit = effectiveSuit(s, card);
    const rest = b.hand.filter((c) => c.id !== card.id);
    return {
        kind: card.kind,
        type,
        suit,
        dyed: suit !== def.suit,
        onSuit: auto || naturalMatch(s, suit) || usesGambit(s, suit, type),
        partner: rest.some((c) => suitCard(c.kind)!.code === def.code),
        pairs: cardPairs(rest).pairs,
        hand: rest.length,
        matches: rest.filter((c) => effectiveSuit(s, c) === s.face).length,
        different: t.colors.some((c) => c !== suit),
        colors: t.colors.length,
        played: t.played,
        dyedTurn: t.dyed,
        dyedBattle: s.dyed,
        paired: s.paired,
        lit: s.lit.length,
        rounds: s.rounds,
        turnRounds: t.rounds,
        turned: t.turned,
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
    const t = b.suit!.turn,
        def = suitCard(card.kind)!;
    let base = def.cost;
    if (def.code === '17') base -= t.rounds;
    if (def.code === '72') base -= t.colors.length;
    base = Math.max(0, base - (t.discounts[card.id] ?? 0));
    base = Math.max(0, modifiers.adjustCost?.(base, card) ?? base);
    if (t.freeSkill && shot.type === 'skill') base = 0;
    const credit = shot.onSuit ? Math.min(t.credit, base) : 0;
    return { cost: base - credit, credit };
}

/** Only attacks receive these multipliers. A power deals its printed amount through armor. */
export function attackValue(
    b: Battle,
    target: BattleEnemy,
    kind: string,
    base: number,
    modifiers?: SuitModifiers
): number {
    if (!base) return 0;
    const raw = modifiers?.adjustDamage?.(base, kind, target) ?? base;
    const weak = b.suit!.playerWeak ? 0.75 : 1;
    const vulnerable = target.vulnerable ? 1.5 : 1;
    return Math.max(0, Math.floor(raw * weak * vulnerable));
}

export function blockValue(
    base: number,
    kind: string,
    modifiers?: SuitModifiers,
    card?: CombatCard
): number {
    return base ? Math.max(0, modifiers?.adjustBlock?.(base, kind, card) ?? base) : 0;
}

/** Both the actual effect and preview use the locked hand / history counts. */
export function amounts(b: Battle, shot: SuitSnapshot, target: BattleEnemy) {
    const d = suitCard(shot.kind)!;
    const on = shot.onSuit;
    let damage = shot.type === 'attack' ? d.damage : 0;
    let hits = d.hits,
        block = shot.type === 'power' ? 0 : d.block;
    let draw = shot.type === 'power' ? 0 : d.draw;
    let nextBlock = 0;
    switch (d.code) {
        case '01':
            if (!shot.pairs) draw = 0;
            break;
        case '02':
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
        case '07':
            if (target.hp + (target.armor ?? 0) > damage) draw = 0;
            break;
        case '08':
            if (shot.lit >= 3) damage = d.boost;
            break;
        case '10':
            hits += shot.pairs;
            break;
        case '12':
            damage += d.boost * shot.dyedTurn;
            break;
        case '15':
            damage += d.boost * shot.pairs;
            break;
        case '16':
            hits += shot.dyedBattle;
            break;
        case '17':
            hits += shot.rounds;
            break;
        case '19':
            if (on) block = d.boost;
            break;
        case '21':
            if (shot.dyed) block += d.boost;
            break;
        case '22':
            if (on && shot.different) block += d.boost;
            break;
        case '23':
            block += d.boost * shot.pairs;
            break;
        case '24':
            nextBlock = on ? d.boost : d.next;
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
        case '29':
            if (battleEnemies(b).some((e) => encounterHitCount(e) === 1))
                block += on ? d.bonus : d.boost;
            break;
        case '32':
            if (!battleEnemies(b).some((e) => encounterHitCount(e) > 1)) draw = 0;
            break;
        case '33':
            nextBlock = d.boost * shot.pairs;
            block += nextBlock;
            break;
        case '35':
            if (shot.type === 'attack') {
                damage += d.boost * shot.played;
                block = 0;
            } else block += d.bonus * shot.hand;
            break;
        case '38':
            if (on) draw += d.boost;
            break;
        case '43':
        case '58':
            if (!on) draw = 0;
            break;
        case '44':
            if (!(on || d.upgraded)) draw = 0;
            break;
        case '51':
            draw = Math.max(0, b.suit!.lit.length - 1) * d.draw;
            break;
        case '54':
            draw = 0;
            break;
        case '59':
            if (shot.pairs) draw += d.boost;
            break;
        case '61':
            damage += d.boost * (Number(!!target.weak) + Number(!!target.vulnerable));
            break;
        case '63':
            if (encounterHitCount(target) > 1) {
                damage += d.boost;
                block = 0;
            }
            break;
        case '69':
            damage += d.boost * shot.paired;
            break;
    }
    return { damage, hits, block, draw, nextBlock };
}

export function actionType(d: SuitCard): SuitPlayType {
    return d.type === 'joker' ? 'attack' : d.type;
}

export function suitPreview(
    b: Battle,
    card: CombatCard,
    slot?: number,
    modifiers: SuitModifiers = {}
): SuitPreview {
    const s = b.suit!,
        def = suitCard(card.kind)!;
    const enemies = battleEnemies(b);
    const enemy =
        (slot === undefined ? undefined : enemies[slot]) ?? enemies.find((e) => e.hp) ?? b;
    const shot = snapshot(b, card, actionType(def));
    const values = amounts(b, shot, enemy);
    const damage = attackValue(b, enemy, card.kind, values.damage, modifiers);
    const nextDamage = attackValue(b, enemy, card.kind, values.damage);
    let { draw, hits } = values;
    if (def.code === '09' && s.lit.length === 4 && !s.turn.locked) hits++;
    if (def.code === '07') draw = damage >= enemy.hp + (enemy.armor ?? 0) ? def.draw : 0;
    const all = def.all || (def.code === '62' && shot.colors >= 2);
    let { cost } = payment(b, card, shot, modifiers);
    let block = blockValue(values.block, card.kind, modifiers, card);
    let text = def.text;
    if (def.type === 'joker') {
        const guard = snapshot(b, card, 'skill');
        const guardCost = payment(b, card, guard, modifiers).cost;
        block = blockValue(amounts(b, guard, enemy).block, card.kind, modifiers, card);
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
        dyed: shot.dyed,
        pairs: shot.pairs,
        cost,
        damage,
        hits,
        nextDamage,
        totalDamage: damage + nextDamage * (hits - 1),
        block,
        draw,
        nextBlock: values.nextBlock,
        copies: copies(s, shot),
        all,
        target: def.target && !all,
        text,
    };
}
