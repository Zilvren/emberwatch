import { SUITS, suitCard, type Suit } from '../../content/SuitCards';
import { effectiveSuit } from '../../queries/SuitQueries';
import type { CombatCard } from '../../RulesTypes';
import type { SuitOption, SuitTask } from '../../state/SuitState';
import type { SuitRuntime } from './SuitRuntime';

type Selection = Extract<SuitTask, { step: 'extra' | 'move' | 'show' | 'copy' | 'dye' }>;

const colorNames = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
function colorOptions(colors: readonly Suit[]): SuitOption[] {
    return colors.map((color) => ({ id: color, label: color + ' ' + colorNames[color] }));
}

function cardOptions(r: SuitRuntime, cards: CombatCard[]): SuitOption[] {
    return cards.map((card) => {
        const d = suitCard(card.kind)!;
        const color = effectiveSuit(r.s, card);
        const mark = color === d.suit ? color : d.suit + '→' + color;
        const position = r.b.hand.indexOf(card) + 1;
        const detail =
            '第' + position + '张' + (card.temporary ? ' · 临时副本' : '') + ' · ' + d.text;
        return { id: card.id, label: mark + ' ' + d.name, kind: card.kind, detail };
    });
}

/** There is no callback in a pending choice. Reloading the save executes the same branch with its answer. */
export function selectEffect(r: SuitRuntime, task: Selection, answer?: string): void {
    const { b, s } = r;
    switch (task.step) {
        case 'extra': {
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
            const colors = s.turn.locked
                ? []
                : back
                  ? s.lit.filter((c) => c !== s.face)
                  : r.forwardChoices();
            const options = colorOptions(colors);
            if (back && colors.length) options.push({ id: 'skip', label: '不回拨' });
            if (options.length > 1 && !answer)
                return r.ask(task, back ? '回拨至已亮花色' : '选择前进的花色', options);
            const color = colors.find((c) => c === (answer ?? colors[0]));
            let moved = false;
            if (color && back) {
                s.face = color;
                s.turn.turned = true;
                moved = true;
            } else if (color) moved = r.advance(color);
            if (moved || !task.requireMove) {
                r.draw(task.draw);
                r.energy(task.energy);
            }
            return;
        }
        case 'show': {
            const target =
                b.hand.find((c) => c.id === answer) ??
                (b.hand.length === 1 ? b.hand[0] : undefined);
            if (!target && b.hand.length)
                return r.ask(task, '对上暗号 · 亮出一张手牌', cardOptions(r, b.hand));
            const name = target && suitCard(target.kind)!.code;
            const drawn = r.draw(task.draw);
            if (name)
                for (const card of drawn)
                    if (suitCard(card.kind)!.code === name) r.energy(task.energy);
            return;
        }
        case 'copy': {
            const cards = b.hand.filter((c) => {
                const d = suitCard(c.kind)!;
                if (task.filter === 'basic') return d.rarity === 'basic';
                if (task.filter === 'attack') return d.type === 'attack';
                return d.type === 'attack' || d.type === 'skill';
            });
            if (!answer && cards.length > 1)
                return r.ask(task, '选择要复制的手牌', cardOptions(r, cards));
            const card = answer ? cards.find((c) => c.id === answer) : cards[0];
            if (card) r.temporary(card.kind);
            r.draw(task.draw);
            return;
        }
        case 'dye': {
            const cards = b.hand.filter((c) => task.ids.indexOf(c.id) >= 0);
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
        }
    }
}
