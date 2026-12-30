// Use the actual option ids and settle through the game API for every ordering.
const path = require('node:path'),
    assert = require('node:assert/strict'),
    fs = require('node:fs');
const { base } = require('./fixture.cjs');
require(path.join(base, 'tools/stage-art-review.cjs')).runReview(__filename);
const load = require(path.join(base, 'tools/load-ts.cjs')).createGameLoader();
const from = (name) => load(path.join(base, 'assets/game', name + '.ts'));
const { GameSession } = from('application/GameSession');
const modules = Object.assign(
    {},
    from('core/content/SuitCards'),
    from('core/queries/SuitQueries'),
    from('core/state/SuitState')
);
const { SUITS } = modules;
const selectModel = require('./selection.js');
const orders = [];
const distinct = new Set();
for (const first of SUITS)
    for (const second of [null, ...SUITS.filter((s) => s !== first)]) {
        const g = new GameSession(17).game;
        assert(g.start('standard', undefined, 'magician').ok);
        assert(g.startPreviewEncounter('e01').ok);
        const s = g.battle.suit;
        s.pot = 6;
        assert(g.wager().ok);
        const m = selectModel(g, modules);
        const before = JSON.stringify(g.exportState());
        assert(!m.selected());
        m.pick(first);
        if (second) m.pick(second);
        const colors = SUITS.filter((x) => x === first || x === second);
        const id = 'colors:' + colors.join('');
        assert.equal(m.selected().id, id);
        if (second) {
            for (const other of SUITS.filter((s) => !colors.includes(s))) m.pick(other);
            assert.equal(m.selected().id, id);
        }
        const q = m.preview()[0];
        assert.equal(q.gross, q.principal * q.odds);
        assert.equal(JSON.stringify(g.exportState()), before);
        assert(g.resolveCombatChoice(id).ok);
        assert.equal(s.pot, 0);
        assert.deepEqual(s.ticket.colors, colors);
        assert.equal(s.ticket.entries.length, 1);
        assert.equal(modules.wagerQuote(s.ticket).gross, q.gross);
        orders.push({ first, second, id });
        distinct.add(id);
    }
assert.equal(distinct.size, modules.wagerColors().length);
fs.writeFileSync(path.join(__dirname, 'orders.json'), JSON.stringify(orders, null, 2));
console.log(orders.length, 'orders /', distinct.size, 'unique tickets');
