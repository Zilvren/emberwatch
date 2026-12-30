import { SUITS, type Suit } from '../../core/content/SuitCards';
import { pendingWagerQuote } from '../../core/queries/SuitQueries';
import type { ReadonlyValue } from '../../core/state/GameState';
import type { SuitBattleState } from '../../core/state/SuitState';
import { phrases } from '../InterfaceText';

type View = ReadonlyValue<SuitBattleState>;
type Quote = ReturnType<typeof pendingWagerQuote>;
interface Target {
    id: string;
    suits: Suit[];
    quote?: Quote;
}

const say = phrases('SuitCombat');

/** A selection is transient. Only an id from the current rules prompt can be submitted. */
export function suitPickerModel(state: View) {
    const { choice, stack } = state;
    if (!choice) return;
    const task = stack[stack.length - 1];
    const mode =
        task?.step === 'move'
            ? task.direction
            : task?.step === 'manual-wager'
              ? 'wager'
              : task?.step === 'dye' && !task.color
                ? 'dye'
                : undefined;
    if (!mode) return;
    const wager = mode === 'wager';
    const cancel = choice.options.find((o) => o.id === (mode === 'back' ? 'skip' : 'cancel'));
    const name =
        mode === 'forward'
            ? say(state.lit.length === SUITS.length ? 'chooseNextRound' : 'chooseForward')
            : say(mode === 'back' ? 'chooseBack' : mode === 'dye' ? 'chooseDye' : 'chooseWager');

    const targets: Target[] = [];
    for (const option of choice.options) {
        if (option === cancel) continue;
        const code = wager ? option.id.slice('colors:'.length) : option.id;
        const suits = SUITS.filter((s) => code.includes(s));
        if (!suits.length || suits.length !== code.length) return;
        targets.push({
            id: option.id,
            suits,
            quote: wager ? pendingWagerQuote(state, suits) : undefined,
        });
    }
    if (!targets.length) return;
    const suits = SUITS.filter((s) => targets.some((t) => t.suits.indexOf(s) >= 0));
    const supportsPair = targets.some((t) => t.suits.length === 2);
    const chosen = new Set<Suit>();
    const matches = (set: Set<Suit>) =>
        targets.find((t) => t.suits.length === set.size && t.suits.every((s) => set.has(s)));
    const selected = () => matches(chosen);

    function enabled(suit: Suit): boolean {
        if (suits.indexOf(suit) < 0) return false;
        if (!supportsPair || chosen.has(suit) || !chosen.size) return true;
        return !!matches(new Set([...chosen, suit]));
    }

    function pick(suit: Suit): string | undefined {
        if (!enabled(suit)) return;
        if (!wager) return matches(new Set([suit]))?.id;
        if (chosen.has(suit)) chosen.delete(suit);
        else {
            if (!supportsPair) chosen.clear();
            chosen.add(suit);
        }
    }

    // Offer each multiplier once until a particular ticket is selected.
    const initial: Quote[] = [];
    for (const { quote } of targets)
        if (quote && !initial.some((q) => q.count === quote.count)) initial.push(quote);
    return {
        name,
        mode,
        cancel,
        suits,
        enabled,
        pick,
        // Set iteration follows selection order, while input always uses the original fan.
        drawOrder: () => [...suits.filter((suit) => !chosen.has(suit)), ...chosen],
        marked: (suit: Suit) => chosen.has(suit),
        submit: () => selected()?.id,
        quotes: () => {
            const chosenQuote = selected()?.quote;
            return chosenQuote ? [chosenQuote] : initial;
        },
    };
}

export type SuitPickerModel = NonNullable<ReturnType<typeof suitPickerModel>>;
