import { SUITS, suitCard, type Suit } from '../../content/SuitCards';
import { effectiveSuit } from '../../queries/SuitQueries';
import type { CombatCard } from '../../RulesTypes';
import type { SuitOption, SuitTask } from '../../state/SuitState';
import type { SuitRuntime } from './SuitRuntime';
import { resolveWagerChoice, settleWager } from './SuitWagers';
import { spendWeak } from './SuitEffects';

type Selection = Extract<
    SuitTask,
    { step: 'extra' | 'move' | 'dye' | 'retain' | 'spend-weak' | 'wager' | 'settle-wager' }
>;
const names: Record<Suit, string> = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
function colorOptions(colors: readonly Suit[]): SuitOption[] {
    return colors.map((color) => ({ id: color, label: color + ' ' + names[color] }));
}
function cardOptions(r: SuitRuntime, cards: CombatCard[]): SuitOption[] {
    return cards.map((card) => {
        const d = suitCard(card.kind) ?? {suit:null, name:card.kind, text:'', ...r.ports.cardInfo?.(card.kind)},
            color = effectiveSuit(r.s, card,r.ports);
        const mark = color === d.suit ? color : (d.suit ?? '无色') + '→' + color;
        return {
            id: card.id,
            label: mark ? mark + ' ' + d.name : d.name,
            kind: card.kind,
            detail: '第' + (r.b.hand.indexOf(card) + 1) + '张 · ' + d.text,
        };
    });
}

/** A suspended choice always resumes using its saved task, not a callback. */
export function selectEffect(r: SuitRuntime, task: Selection, answer?: string): void {
    const { b, s } = r;
    switch (task.step) {
        case 'extra': {
            if (s.gamble) return;
            const colors = SUITS.filter((c) => c !== s.face && s.turn.extra.indexOf(c) < 0);
            if (task.count <= 0 || !colors.length) return;
            if (task.count >= colors.length) {
                s.turn.extra.push(...colors);
                return;
            }
            const color = colors.find((c) => c === answer);
            if (!color) return r.ask(task, '封盘 · 选择本回合额外当令的花色', colorOptions(colors));
            s.turn.extra.push(color);
            if (task.count > 1) s.stack.push({ ...task, count: task.count - 1 });
            return;
        }
        case 'move': {
            const back = task.direction === 'back';
            const colors = back ? r.backChoices() : r.forwardChoices();
            const options = colorOptions(colors);
            if (back && colors.length) options.push({ id: 'skip', label: '不回拨' });
            if (options.length > 1 && !answer)
                return r.ask(task, back ? '回拨至已亮花色' : '选择前进的花色', options);
            const color = colors.find((c) => c === (answer ?? colors[0]));
            if (color) {
                if (back) r.back(color);
                else r.advance(color);
            }
            return;
        }
        case 'dye': {
            const cards = s.gamble ? [] : b.hand.filter((c) => task.ids.indexOf(c.id) >= 0);
            if (!cards.length || !task.count) {
                r.draw(task.draw);
                return;
            }
            if (!task.color) {
                const color = SUITS.find((c) => c === answer);
                if (!color) return r.ask(task, '变色戏法 · 选择染成的花色', colorOptions(SUITS));
                s.stack.push({ ...task, color });
                return;
            }
            if (cards.length <= task.count) {
                for (const card of cards) r.dye(card, task.color);
                r.draw(task.draw);
                return;
            }
            const card = cards.find((c) => c.id === answer);
            if (!card)
                return r.ask(
                    task,
                    '选择染成' + task.color + '的手牌 · 还需' + task.count + '张',
                    cardOptions(r, cards)
                );
            r.dye(card, task.color);
            if (task.count > 1)
                s.stack.push({
                    ...task,
                    ids: task.ids.filter((id) => id !== card.id),
                    count: task.count - 1,
                });
            else r.draw(task.draw);
            return;
        }
        case 'retain': {
            const card =
                b.hand.find((c) => c.id === answer) ??
                (b.hand.length === 1 ? b.hand[0] : undefined);
            if (!card && b.hand.length)
                return r.ask(task, '袖中底牌 · 选择保留的手牌', cardOptions(r, b.hand));
            if (card && s.turn.retained.indexOf(card.id) < 0) s.turn.retained.push(card.id);
            return;
        }
        case 'spend-weak': {
            const target = r.enemies[task.target];
            if (!target?.hp || !target.weak) {
                r.record(task.owner, { spendWeak: false });
                return;
            }
            if (!answer)
                return r.ask(task, '乘虚追击 · 是否消耗目标 ' + target.weak + ' 层虚弱', [
                    { id: 'yes', label: '追击 ' + target.weak + ' 次', detail: '消耗当前全部虚弱' },
                    { id: 'no', label: '保留虚弱' },
                ]);
            r.record(task.owner, { spendWeak: answer === 'yes' });
            if (answer === 'yes') spendWeak(r, task.target, task.kind, task.mode);
            return;
        }
        case 'wager':
            resolveWagerChoice(r, task, answer);
            return;
        case 'settle-wager':
            settleWager(r, task, answer);
            return;
    }
}
