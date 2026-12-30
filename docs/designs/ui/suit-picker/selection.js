// Stateless game rules and the pending choice own all legal targets. No speculative commands.
(() => {
    function selectModel(game, modules) {
        const state = game.battle?.suit,
            choice = state?.choice;
        if (!choice || game.profession !== 'magician') return;
        const task = state.stack.at(-1);
        const advance = task?.step === 'move' && task.direction === 'forward';
        const wager = choice.options.some((o) => o.id.startsWith('colors:'));
        if (!advance && !wager) return;
        const { SUITS, suitCard, MANUAL_WAGER, wagerQuote, powerCount, wagerOdds } = modules;
        const cancel = choice.options.find((o) => o.id === 'cancel');
        const targets = choice.options
            .filter((o) => o !== cancel)
            .map((o) => {
                const symbols = Array.from(advance ? o.id : o.id.slice(7));
                return { symbols, option: o };
            });
        if (
            !targets.length ||
            targets.some((t) => !t.symbols.length || t.symbols.some((s) => !SUITS.includes(s)))
        )
            return;
        const suits = SUITS.filter((s) => targets.some((t) => t.symbols.includes(s)));
        const full = advance && state.lit.length === SUITS.length;
        const kind =
            task.step === 'play'
                ? task.card.kind
                : task.step === 'wager'
                  ? task.kind
                  : MANUAL_WAGER;
        const card = kind !== MANUAL_WAGER ? suitCard(kind) : null;
        const narrow = wager && state.ticket?.colors.length === 2 && !!card;
        const modes = [...new Set(targets.map((t) => t.symbols.length))];
        const pending = new Set();
        function match(colors) {
            return targets.find(
                (t) => t.symbols.length === colors.size && t.symbols.every((s) => colors.has(s))
            );
        }
        function quote(target) {
            const colors = target.symbols;
            const entries = [...(state.ticket?.entries || []), { kind, amount: state.pot }];
            const result = wagerQuote({ colors, entries });
            const gross = result.gross + Math.max(0, result.profit) * powerCount(state, '69');
            return {
                amount: state.pot,
                principal: result.principal,
                gross,
                odds: wagerOdds(kind, colors),
                count: colors.length,
            };
        }
        function preview() {
            if (advance) return [];
            const selected = match(pending);
            return selected
                ? [quote(selected)]
                : modes.map((size) => quote(targets.find((t) => t.symbols.length === size)));
        }
        function canPick(suit) {
            if (!suits.includes(suit)) return false;
            if (advance || pending.has(suit) || !pending.size || Math.max(...modes) === 1)
                return true;
            return !!match(new Set([...pending, suit]));
        }
        function pick(suit) {
            if (!canPick(suit)) return;
            if (advance) return match(new Set([suit]))?.option;
            if (pending.has(suit)) pending.delete(suit);
            else {
                if (Math.max(...modes) === 1) pending.clear();
                pending.add(suit);
            }
        }
        return {
            advance,
            full,
            narrow,
            cancel,
            choice,
            card,
            suits,
            mode: advance ? 'advance' : 'wager',
            pending,
            pick,
            canPick,
            preview,
            selected: () => match(pending)?.option,
            subtitle: choice.title,
        };
    }
    if (typeof window === 'undefined') module.exports = selectModel;
    else window.suitStudy.selectModel = selectModel;
})();
