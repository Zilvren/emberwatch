import { SUITS, suitCard, type Suit, type SuitCard } from '../../content/SuitCards';
import { powerCount, wagerQuote, wagerOdds } from '../../queries/SuitQueries';
import type {
    SuitOption,
    SuitPlay,
    SuitWagerTask,
    SuitSettlementTask,
    WagerDecision,
    EffectMode,
    WagerTicket,
} from '../../state/SuitState';
import type { SuitRuntime } from './SuitRuntime';

const names: Record<Suit, string> = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
const skip = (): WagerDecision => ({ amount: 0, colors: [] });
type WagerHolder = SuitPlay | SuitWagerTask;

export function amountAnswer(answer: string | undefined, max: number): number | undefined {
    if (!answer || !/^amount:[0-9]+$/.test(answer)) return;
    const amount = Number(answer.slice(7));
    if (Number.isSafeInteger(amount) && amount >= 0 && amount <= max) return amount;
}

export function amountOptions(max: number, detail: (amount: number) => string): SuitOption[] {
    return [...new Set([0, Math.min(1, max), Math.ceil(max / 2), max])].map((amount) => ({
        id: 'amount:' + amount,
        label: amount === 0 ? '保留全部' : amount === max ? '全部 ' + amount : amount + ' 枚',
        detail: detail(amount),
    }));
}

function allowedColors(ticket: WagerTicket | undefined, d: SuitCard): Suit[][] {
    if (ticket) {
        if (d.code === '59' || ticket.colors.length === 1) return [ticket.colors.slice()];
        return ticket.colors.map((face) => [face]);
    }
    const colors: Suit[][] = SUITS.map((face) => [face]);
    if (d.code === '59')
        for (let i = 0; i < SUITS.length; i++)
            for (let j = i + 1; j < SUITS.length; j++) colors.push([SUITS[i], SUITS[j]]);
    return colors;
}

function projected(r: SuitRuntime, d: SuitCard, amount: number, colors: Suit[]): string {
    const entries = [...(r.s.ticket?.entries ?? []), { kind: d.id, amount }];
    const q = wagerQuote({ colors, entries });
    const bonus = Math.max(0,q.profit) * powerCount(r.s, '69');
    return (
        '整单 ' +
        q.principal +
        ' 枚 · 本笔 ' +
        wagerOdds(d.id, colors) +
        ' 倍 · 命中返 ' +
        (q.gross + bonus) +
        ' · 落空亏 ' +
        q.principal
    );
}

/** 01 and 59 have already granted their income. 53 uses the same chooser before paying. */
export function chooseWager(
    r: SuitRuntime,
    holder: WagerHolder,
    d: SuitCard,
    answer?: string
): WagerDecision | undefined {
    const s = r.s;
    if (answer === 'skip' || answer === 'cancel') return skip();
    if (holder.wagerAmount === undefined) {
        const max = d.code === '01' ? Math.min(d.stake, s.pot) : s.pot;
        if (d.code === '01' || d.code === '59') {
            if (!max || (d.code === '01' && max < d.stake)) return skip();
            const amount = amountAnswer(answer, max);
            if (amount === undefined) {
                const options =
                    d.code === '01'
                        ? [
                              { id: 'amount:0', label: '保留本金' },
                              { id: 'amount:' + d.stake, label: '押 ' + d.stake + ' 枚' },
                          ]
                        : amountOptions(max, (n) => '下注后保留 ' + (s.pot - n) + ' 枚');
                r.ask(
                    holder,
                    d.name + ' · 可用底池 ' + s.pot + ' 枚，选择下注金额',
                    options,
                    d.code === '59' ? { min: 0, max, initial: Math.min(1, max) } : undefined
                );
                return;
            }
            holder.wagerAmount = amount;
            answer = undefined;
            if (!amount) return skip();
        } else {
            holder.wagerAmount = d.code === '53' ? s.pot : d.stake;
            if (!holder.wagerAmount || holder.wagerAmount > s.pot) return skip();
        }
    }
    const amount = holder.wagerAmount;
    if (amount === 0) return skip();
    const choices = allowedColors(s.ticket, d);
    const needsConfirmation = d.code === '53' || choices.length > 1 || !s.ticket;
    if (!needsConfirmation) return { amount, colors: choices[0] };
    const selected = choices.find((colors) => answer === 'colors:' + colors.join(''));
    if (selected) return { amount, colors: selected };
    const narrowing = !!s.ticket && s.ticket.colors.length === 2 && d.code !== '59';
    const options: SuitOption[] = choices.map((colors) => ({
        id: 'colors:' + colors.join(''),
        label: colors.map((face) => face + ' ' + names[face]).join(' / '),
        detail: projected(r, d, amount, colors),
    }));
    if (d.code === '53' || d.code === '01' || d.code === '59' || narrowing)
        options.push({
            id: d.code === '53' ? 'cancel' : 'skip',
            label: d.code === '53' ? '取消出牌' : '保留本金',
        });
    r.ask(
        holder,
        narrowing ? '整张赌单收窄为单色，确认新的赔率' : d.name + ' · 选择押注花色',
        options
    );
    return undefined;
}

/** Each contribution is paid in full or not placed. All contributions share the formal result. */
export function executeWager(
    r: SuitRuntime,
    d: SuitCard,
    decision: WagerDecision | undefined,
    mode: EffectMode
): void {
    if (!decision?.amount) return;
    const s = r.s,
        current = s.ticket;
    const amount =
        d.code === '53' ? s.pot : d.code === '59' ? Math.min(s.pot, decision.amount) : d.stake;
    if (!amount || amount > s.pot) return;
    let colors = decision.colors;
    if (current) {
        if (d.code === '59' || current.colors.length === 1) colors = current.colors.slice();
        else {
            if (mode === 'history' || colors.length !== 1 || current.colors.indexOf(colors[0]) < 0)
                return;
        }
    }
    if (!colors.length || (d.code !== '59' && colors.length !== 1)) return;
    if (!current) {
        s.ticket = {
            id: ++s.wagerSerial,
            colors: colors.slice(),
            entries: [],
            riders: [],
            rescues: 0,
        };
    } else current.colors = colors.slice();
    s.ticket!.entries.push({ kind: d.id, amount });
    s.pot -= amount;
}

export function resolveWagerChoice(r: SuitRuntime, task: SuitWagerTask, answer?: string): void {
    const d = suitCard(task.kind)!;
    const decision = chooseWager(r, task, d, answer);
    if (decision === undefined) return;
    r.record(task.owner, { wager: decision });
    executeWager(r, d, decision, 'active');
}

export function rollAndSettle(r: SuitRuntime, natural: boolean, extraDraw = 0): void {
    const face = r.formalRoll(natural),
        ticket = r.s.ticket;
    if (face && ticket && r.active) {
        r.s.stack.push({ step: 'settle-wager', ticketId: ticket.id, face, extraDraw });
    }
}

function close(r: SuitRuntime, task: SuitSettlementTask, outcome: 'win' | 'refund' | 'loss'): void {
    const s = r.s,
        ticket = s.ticket;
    if (!ticket || ticket.id !== task.ticketId) return;
    const q = wagerQuote(ticket);
    delete s.ticket;
    const returned =
        outcome === 'win'
            ? q.gross + Math.max(0,q.profit) * powerCount(s, '69')
            : outcome === 'refund'
              ? q.principal
              : 0;
    r.deposit(returned);
    s.lastWager = {
        id: ticket.id,
        face: task.face,
        outcome,
        principal: q.principal,
        returned,
        net: returned - q.principal,
    };
    if (outcome === 'win') {
        for (const entry of ticket.entries) {
            const d = suitCard(entry.kind)!;
            if (d.code === '01') r.draw(d.draw);
        }
        for (const rider of ticket.riders)
            for (const slot of r.living) r.damage(slot, rider.damage, rider.kind, 'power');
        if (q.profit > 0)
            for (const kind of s.powers) {
                const d = suitCard(kind)!;
                if (d.code === '14') r.chase(d.damage, kind);
            }
    } else if (outcome === 'loss') {
        s.turn.loss += q.principal;
        for (const kind of s.powers) {
            const d = suitCard(kind)!;
            if (d.code === '27') r.block(q.principal * d.block, kind);
        }
    }
    if (r.active) r.draw(task.extraDraw);
}

/** The revealed formal die and every remaining rescue survive between commands. */
export function settleWager(r: SuitRuntime, task: SuitSettlementTask, answer?: string): void {
    const ticket = r.s.ticket;
    if (!ticket || ticket.id !== task.ticketId) return;
    if (ticket.colors.indexOf(task.face) >= 0) {
        close(r, task, 'win');
        return;
    }
    if (answer === 'lose') {
        close(r, task, 'loss');
        return;
    }
    if (answer === 'rescue' && ticket.rescues > 0) {
        ticket.rescues--;
        task.rescueFace = r.rescueRoll();
        if (ticket.colors.indexOf(task.rescueFace) >= 0) {
            close(r, task, 'refund');
            return;
        }
    }
    if (!ticket.rescues) {
        close(r, task, 'loss');
        return;
    }
    const shown = task.rescueFace ?? task.face;
    const q = wagerQuote(ticket);
    r.ask(task, '掷出 ' + shown + ' · 落空，剩余 ' + ticket.rescues + ' 次改运', [
        { id: 'rescue', label: '补掷', detail: '补中取回 ' + q.principal + ' 枚本金' },
        { id: 'lose', label: '认亏', detail: '实际损失 ' + q.principal + ' 枚筹码' },
    ]);
}
