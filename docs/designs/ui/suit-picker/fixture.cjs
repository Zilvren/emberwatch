// Generate legal serialized combat states, then let the running game open its own decisions.
const path = require('node:path');
const assert = require('node:assert/strict');
const base = path.resolve(__dirname, '../../../..');
const load = require(path.join(base, 'tools/load-ts.cjs')).createGameLoader();
const from = (p) => load(path.join(base, 'assets/game', p + '.ts'));
const { GameSession } = from('application/GameSession');
const { FourSuitSaves } = from('infrastructure/FourSuitSaves');
const { SUITS } = from('core/content/CardTypes');
const { MANUAL_WAGER } = from('core/state/SuitState');
const actions = {
    wager: 'manual',
    advance: 'suit_b4',
    pair: 'suit_b4',
    round: 'suit_b4',
    last: 'suit_b4',
    card: 'suit_53',
    narrow: 'suit_60',
    high: 'suit_60',
    whole: 'manual',
    open: null,
    four: null,
    full: 'manual',
    empty: 'manual',
    follow: 'manual',
};
function setup(mode, pending = false) {
    const game = new GameSession(17).game;
    assert(game.start('standard', undefined, 'magician').ok);
    const hand = ['suit_b4', 'suit_53', 'suit_b1', 'suit_b2', 'suit_60', 'suit_59'];
    const deck = game.cards;
    const rest = deck.slice();
    for (const kind of hand) {
        let index = rest.findIndex((c) => c.kind === kind);
        if (index < 0) index = rest.findIndex((c) => c.kind === 'suit_b1');
        assert(index >= 0);
        rest.splice(index, 1)[0].kind = kind;
    }
    assert(game.startPreviewEncounter('e01').ok);
    const b = game.battle,
        s = b.suit,
        pool = [...b.hand, ...b.draw];
    b.hand = hand.map((kind) => {
        const index = pool.findIndex((c) => c.kind === kind);
        assert(index >= 0);
        return pool.splice(index, 1)[0];
    });
    b.draw = pool;
    if (mode === 'four' || mode === 'advance') b.draw.push(...b.hand.splice(4));
    if (mode === 'pair') b.draw.push(...b.hand.splice(3));
    if (mode === 'full') b.hand.push(...b.draw.splice(0,4));
    if (mode === 'empty') b.draw.push(...b.hand.splice(0));
    s.face = SUITS[0];
    s.lit = SUITS.slice(0, mode === 'round' ? 4 : mode === 'last' ? 3 : mode === 'pair' ? 2 : 1);
    s.pot = 6;
    if (mode === 'whole') {
        s.gamble = true;
        s.powers = ['suit_69'];
    }
    if (['narrow', 'advance', 'round', 'pair', 'last', 'follow'].includes(mode)) {
        s.wagerSerial = 1;
        s.ticket = {
            id: 1,
            colors: [SUITS[0], SUITS[3]],
            entries: [{ kind: MANUAL_WAGER, amount: 3 }],
            riders: [],
            rescues: 0,
        };
    }
    if (pending && actions[mode]) {
        const action = actions[mode];
        const result = action === 'manual'
            ? game.wager()
            : game.play(b.hand.find(c => c.kind === action).id, 0);
        assert(result.ok,result.message);
    }
    const entries = new Map();
    const repo = new FourSuitSaves({
        getItem: (k) => entries.get(k) ?? null,
        setItem: (k, v) => entries.set(k, v),
    });
    repo.save(game.exportState());
    assert(repo.load().state, repo.warning);
    return { entries: [...entries], action: actions[mode] };
}
module.exports = { base, actions, setup };
