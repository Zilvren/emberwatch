import type { GameReadModel } from '../../core/GameReadModel';
import type { EnemyView } from '../../core/state/EnemyState';
import { activeEffects } from '../../core/state/SuitState';
import { SUIT_BALANCE } from '../../core/content/SuitExpedition';
import { lossBenefit, wagerQuote, winningWagerReturn } from '../../core/queries/SuitQueries';
import { suitCard } from '../../core/content/SuitCards';
import { phrases } from '../InterfaceText';
import hud from '../../../config/presentation/battle-hud.json';
import { tiles, wagerBadges, type WagerBadge } from './MagicianReadoutModel';

const say = phrases('BattleVitals');
export type VitalIcon =
    'guard' | 'armor' | 'reduction' | 'prevent' | 'strength' | 'counter' | 'weak' | 'vulnerable' | 'loss' | WagerBadge['icon'];
export interface VitalEffect {
    icon: VitalIcon;
    amount: number;
    tile?: number;
    wagerHint?: string;
}

export interface BattleVitalsView {
    hp: number;
    max: number;
    defense: VitalEffect;
    effects: VitalEffect[];
    ticketId?: number;
    lostTicketId?: number;
    settlement?: { id: number; returned: number };
}

/** Only fresh income lands on the stack. A win or refund can settle in the same tick
 * as passive income, so subtract just the ticket that was previously visible. */
export function earnedChips(before: BattleVitalsView | undefined, now: BattleVitalsView): number {
    if (!before) return 0;
    const amount = (view: BattleVitalsView) => view.effects.find(effect => effect.icon === 'chips')?.amount ?? 0;
    const payout = now.settlement && now.settlement.id === before.ticketId ? now.settlement.returned : 0;
    return Math.max(0, amount(now) - amount(before) - payout);
}

/** An empty slot alone is not a loss. Require the exact ticket seen on the previous paint. */
export function lostWagerTile(before: BattleVitalsView | undefined, now: BattleVitalsView) {
    if (now.ticketId !== undefined || before?.ticketId === undefined || before.ticketId !== now.lostTicketId)
        return undefined;
    return before.effects.find(effect => effect.icon === 'stake')?.tile;
}

/** Remains readable after an all-in loss even when the ordinary chip button disappears. */
function lossBadge(game: GameReadModel): VitalEffect | undefined {
    const s = game.battle?.suit;
    if (game.profession !== 'magician' || !s?.pendingLoss) return;
    const lines: string[] = [];
    for (const card of game.usableCards) {
        const d = suitCard(card.kind);
        if (!d || (d.code !== '11' && d.code !== '20')) continue;
        const { bonus, spent } = lossBenefit(s.pendingLoss, d);
        const line = d.code === '11' ? say('lossAttack', d.name, bonus) : say('lossGuard', d.name, bonus, spent);
        if (lines.indexOf(line) === -1) lines.push(line);
    }
    let policy = 0;
    for (const kind of s.powers) {
        const d = suitCard(kind);
        if (d?.code !== '27') continue;
        const line = say('lossPolicy', d.name, s.insuranceProgress?.[policy] ?? 0, d.lossStep);
        policy++;
        if (lines.indexOf(line) === -1) lines.push(line);
    }
    if (lines.length) return { icon: 'loss', amount: s.pendingLoss, tile: tiles.loss, wagerHint: lines.join('\n') };
}

/** Combatant effects and live wager amounts share one strip. Innate abilities stay on the actor. */
export function battleVitals(game: GameReadModel, enemy?: EnemyView): BattleVitalsView {
    const battle = game.battle!;
    const state = activeEffects(battle);
    const effects: VitalEffect[] = [];
    const add = (icon: VitalIcon, amount?: number) => {
        if (amount && amount > 0) effects.push({ icon, amount });
    };
    if (enemy) {
        add('weak', enemy.weak);
        add('vulnerable', enemy.vulnerable);
        return {
            hp: enemy.hp,
            max: enemy.maxHp,
            defense: { icon: 'armor', amount: enemy.armor ?? 0 },
            effects,
        };
    }
    add('reduction', state?.turn.reduction);
    add('prevent', state?.preventHits);
    add('strength', game.strength);
    add('counter', battle.fist?.counters.length);
    add('weak', state?.playerWeak);
    add('vulnerable', state?.playerVulnerable);
    effects.push(...wagerBadges(game));
    const loss = lossBadge(game);
    if (loss) effects.push(loss);
    const wager = battle.suit;
    const next = wager?.ticket ?? wager?.preparedWager;
    if (wager && next && (next.returnBonusPercent || next.rescues || next.riders?.length || next.profitHits?.length)) {
        const badge = effects.find(e => e.icon === (wager.ticket ? 'stake' : 'chips'));
        if (badge) {
            const lines = [];
            if (next.returnBonusPercent) lines.push(say('nextReturnBonus', next.returnBonusPercent));
            if (wager.ticket) lines.push(say('nextReturn', winningWagerReturn(wager, wagerQuote(wager.ticket))));
            if (next.rescues) lines.push(say('nextRescues', next.rescues));
            if (next.riders.length) lines.push(say('nextPursuit', next.riders.length));
            if (next.profitHits?.length) lines.push(say('nextProfitHits', next.profitHits.length));
            badge.wagerHint = lines.join('\n');
        }
    }
    return {
        hp: game.health,
        max: game.maxHealth,
        ticketId: wager?.ticket?.id,
        settlement: wager?.lastWager,
        lostTicketId: wager?.lastWager?.outcome === 'loss' ? wager.lastWager.id : undefined,
        defense: { icon: 'guard', amount: battle.block },
        effects,
    };
}

export function vitalExplanation(effect: VitalEffect, player: boolean) {
    const { icon, amount } = effect;
    const entry = (name: string, value: string, body: string) => ({
        title: name + '    ' + value,
        body,
    });
    switch (icon) {
        case 'chips':
            return entry(say('chips'), say('pieces', amount),
                [amount ? say('chipTip') : say('waitForChips'), effect.wagerHint].filter(Boolean).join('\n'));
        case 'stake':
            return entry(say('stake'), say('pieces', amount), effect.wagerHint ?? say('stakeTip'));
        case 'loss':
            return entry(say('loss'), say('pieces', amount), [say('lossTip'), effect.wagerHint].filter(Boolean).join('\n'));
        case 'guard':
            return entry(say('guard'), say('points', amount), say('guardTip'));
        case 'armor':
            return entry(say('armor'), say('points', amount), say('armorTip'));
        case 'weak':
            return entry(say('weak'), say('turns', amount), say('weakTip'));
        case 'vulnerable':
            return entry(
                say('vulnerable'),
                say('turns', amount),
                say('vulnerableTip', player ? SUIT_BALANCE.vulnerablePercent - 100 : 50)
            );
        case 'reduction':
            return entry(say('reduction'), say('points', amount), say('reductionTip', amount));
        case 'prevent':
            return entry(say('prevent'), say('times', amount), say('preventTip'));
        case 'strength':
            return entry(say('strength'), say('points', amount), say('strengthTip'));
        case 'counter':
            return entry(say('counter'), say('times', amount), say('counterTip'));
    }
}

export function vitalSlots(count: number) {
    const { barWidth, statusGap } = hud.vitals;
    const step = Math.min(statusGap, (barWidth - 42) / Math.max(1, count - 1));
    return { first: 21 - barWidth / 2, step, scale: Math.min(1, step / 40) };
}

/** Reserve space for large readings and keep a dual-suit stake next to its pot. */
export function statusPositions(effects: readonly VitalEffect[]) {
    const { statusGap, statusOffset, statusRowGap, barWidth } = hud.vitals;
    const span = (effect: VitalEffect) => effect.amount >= 100 ? 2 : 1;
    const columns = 4;
    let column = 0, row = 0;
    return effects.map((effect, index) => {
        const next = effects[index + 1];
        const width = span(effect);
        const group = width + (effect.icon === 'chips' && next?.icon === 'stake' ? span(next) : 0);
        if (column + group > columns) {
            row++;
            column = 0;
        }
        const x = 21 - barWidth / 2 + column * statusGap;
        const y = -statusOffset - row * statusRowGap;
        column += width;
        const digits = String(effect.amount).length;
        return { x, y, digitX: 11 + Math.min(5, digits - 1) * 4, width };
    });
}
