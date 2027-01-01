import { suitCard, type Suit } from '../../content/SuitCards';
import {
    MANUAL_WAGER, type SuitBattleState, type SuitWagerTask,
    type WagerEffects, type WagerTicket, type WagerResult,
} from '../../state/SuitState';
import { winningWagerReturn, wagerColorChoice, wagerQuote } from '../../queries/SuitQueries';
import type { SuitRuntime } from './SuitRuntime';

/** A card can prepare the next payout before or after the player places a bet. */
export function nextWagerEffects(s: SuitBattleState): WagerEffects {
    return s.ticket ?? (s.preparedWager ??= { riders: [], rescues: 0 });
}

/** Only the chip control spends chips. Opening or cancelling a picker spends nothing. */
export function resolveWagerChoice(r: SuitRuntime, task: SuitWagerTask, answer?: string): void {
    const s = r.s;
    if (!s.pot || answer === 'cancel') return;
    if (!s.ticket) {
        const { choices, title, options } = wagerColorChoice(s);
        const selected = choices.find(colors => answer === 'colors:' + colors.join(''));
        if (!selected) return r.ask(task, title, options);
        s.ticket = {
            ...nextWagerEffects(s),
            id: ++s.wagerSerial,
            colors: selected,
            entries: [],
        };
        delete s.preparedWager;
    }
    s.ticket.entries.push({ kind: MANUAL_WAGER, amount: s.pot });
    s.pot = 0;
}

/** The extra throws use their own random stream and animate without advancing the wheel. */
function outcomeOf(r: SuitRuntime, ticket: WagerTicket, face: Suit): WagerResult['outcome'] {
    if (ticket.colors.indexOf(face) >= 0) return 'win';
    for (let i = 0; i < ticket.rescues; i++) {
        if (ticket.colors.indexOf(r.rescueRoll()) >= 0) return 'refund';
    }
    return 'loss';
}

/** Only new losses advance insurance. Each policy keeps its own remainder from deployment. */
function recordLoss(r: SuitRuntime, amount: number): void {
    const s = r.s;
    s.turn.loss += amount;
    s.pendingLoss += amount;
    let index = 0;
    for (const kind of s.powers) {
        const d = suitCard(kind)!;
        if (d.code !== '27') continue;
        const progress = s.insuranceProgress ??= [];
        const total = (progress[index] ?? 0) + amount;
        progress[index++] = total % d.lossStep;
        r.block(Math.floor(total / d.lossStep) * d.block, kind);
    }
}

export function rollAndSettle(r: SuitRuntime, natural: boolean): void {
    const face = r.formalRoll(natural);
    const s = r.s, ticket = s.ticket;
    if (!face || !ticket || !r.active) return;
    const outcome = outcomeOf(r, ticket, face);
    const q = wagerQuote(ticket);
    delete s.ticket;
    // A rescue refund is not a hit. Only the attack promised on the next win carries over.
    if (outcome !== 'win' && ticket.riders.length)
        s.preparedWager = { riders: ticket.riders, rescues: 0 };
    const returned =
        outcome === 'win'
            ? winningWagerReturn(s, q)
            : outcome === 'refund'
              ? q.principal
              : 0;
    r.deposit(returned);
    // Only this ticket's final profit counts, never chips from a wheel or the existing balance.
    const net = returned - q.principal;
    s.lastWager = {
        id: ticket.id,
        face,
        outcome,
        principal: q.principal,
        returned,
        net,
    };
    if (outcome === 'win') {
        // Track the turn's first win even if the power is played only after that win.
        if (!s.turn.wonWager) {
            s.turn.wonWager = true;
            for (const kind of s.powers) {
                const d = suitCard(kind)!;
                if (d.code === '74')
                    r.energy(ticket.colors.length === 1 ? d.singleWinEnergy : d.dualWinEnergy);
            }
        }
        for (const rider of ticket.riders)
            for (const slot of r.living) r.damage(slot, rider.damage, rider.kind, 'power');
        if (net > 0 && ticket.profitHits) {
            for (const kind of ticket.profitHits)
                for (const slot of r.living) r.damage(slot, net, kind, 'power');
        }
        if (q.profit > 0)
            for (const kind of s.powers) {
                const d = suitCard(kind)!;
                if (d.code === '14') r.chase(d.damage, kind);
            }
    } else if (outcome === 'loss') {
        recordLoss(r, q.principal);
    }
}
