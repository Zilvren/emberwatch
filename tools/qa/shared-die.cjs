// Exercise the native renderer with isolated saves, without altering the user's deck.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events');
const { chromium } = require('playwright');
const { clickDie } = require('./battle-die-region.cjs');
const { servePreview } = require('../serve-preview.cjs');
const load = require('../load-ts.cjs').createGameLoader();
const game = (n) => load(path.resolve(__dirname, '../../assets/game', n + '.ts'));
const { GameSession } = game('application/GameSession');
const { FourSuitSaves } = game('infrastructure/FourSuitSaves');
const { SUITS } = game('core/content/SuitCards');
const { tiles, openFaceOffset } = game('presentation/ui/MagicianReadoutModel');
const output = path.resolve(__dirname, '../../output/verification/die-approved-mid');
fs.mkdirSync(output, { recursive: true });
const hand = ['b3', 'b4', '21', '56', 'b1', 'b2'].map((code) => 'suit_' + code);
function fixture(suit) {
    const g = new GameSession(17).game;
    assert(g.start('standard', undefined, 'magician').ok);
    hand.forEach((kind, i) => (g.cards[i].kind = kind));
    assert(g.startPreviewEncounter('s04', 's05').ok);
    const b = g.battle,
        pile = [...b.hand, ...b.draw];
    b.hand = hand.map((kind) => pile.find((card) => card.kind === kind));
    b.draw = pile.filter((card) => !b.hand.includes(card));
    b.suit.face = suit;
    b.suit.lit = [suit];
    const db = new Map();
    const store = new FourSuitSaves({
        getItem: (k) => db.get(k) ?? null,
        setItem: (k, v) => db.set(k, v),
    });
    store.save(g.exportState());
    assert.equal(store.warning, '');
    assert(store.load().state);
    return [...db];
}
async function verify(p) {
    return p.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const layout = d.renderer.battleLayout;
        const relic = layout.relicBar.container.children[0]
            .getChildByName('Icon')
            .getComponent('cc.Sprite').spriteFrame;
        const die = layout.magician;
        const visible = die.faces.filter((f) => f.base.node.activeInHierarchy);
        const index = (s) => Number(s.spriteFrame.name.split('-').pop());
        const marks = d.game.battle.hand.map((c) => {
            const card = d.hand.getCard(c.id),
                body = card.dieSprite;
            return {
                kind: c.kind,
                printed: card.suitMark?.current,
                shared: body?.spriteFrame === relic,
                name: body?.spriteFrame?.name,
                shown: !!body?.node.activeInHierarchy,
                ready: card.conditionState,
            };
        });
        return {
            face: d.game.battle.suit.face,
            marks,
            icon: relic.name,
            frames: visible.map((f) => [index(f.base), index(f.current), index(f.light)]),
        };
    });
}
async function main() {
    const server = servePreview({
        directory: 'build/web-desktop',
        port: 0,
        label: 'Shared die QA',
    });
    await once(server, 'listening');
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        await p.addInitScript((all) => {
            const i = Number(new URL(location.href).searchParams.get('fixture'));
            for (const [k, v] of all[i]) localStorage.setItem(k, v);
        }, SUITS.map(fixture));
        const snap = (name) => p.screenshot({ path: path.join(output, name + '.png') });
        for (const [i, s] of SUITS.entries()) {
            await p.goto(
                'http://127.0.0.1:' + server.address().port + '/?qa=1&save=on&fixture=' + i
            );
            await p.waitForFunction(
                () =>
                    window.__emberUI?.snapshot()?.phase === 'battle' &&
                    !__emberUI.snapshot().busy &&
                    !__emberUI.snapshot().handMotion.dealing,
                null,
                { timeout: 45000 }
            );
            await p.waitForTimeout(360);
            const current = await verify(p);
            console.log(
                s,
                current.icon,
                current.marks.map((m) => [m.kind, m.printed, m.shared, m.ready])
            );
            assert.equal(current.face, s);
            assert.equal(current.icon, 'four_suit_die_' + s);
            assert.equal(current.marks.filter((m) => m.shared).length, 1);
            for (const m of current.marks) {
                assert.equal(m.shown, !!m.printed);
                assert.equal(m.shared, m.printed === s);
                if (m.printed) assert.equal(m.name, 'four_suit_die_' + m.printed);
            }
            assert.equal(current.frames[0][0], tiles.closed + i);
            const before = await p.evaluate(() => __survivalGame.exportState());
            await clickDie(p);
            await p.waitForTimeout(1080);
            const opened = await verify(p);
            assert.equal(opened.frames.length, 4);
            for (const [k, [base, front, light]] of opened.frames.entries()) {
                const shift = openFaceOffset(1);
                assert.equal(base, shift + (i === k ? tiles.lit : tiles.off) + k);
                assert.equal(light, shift + tiles.glow + k);
                assert.equal(front, light);
            }
            assert.deepEqual(await p.evaluate(() => __survivalGame.exportState()), before);
            if (s === '♦' || s === '♥') await snap(s === '♦' ? 'diamond' : 'heart');
            await clickDie(p);
            await p.waitForTimeout(800);
            assert.deepEqual((await verify(p)).frames, current.frames);
            if (s === '♥') {
                assert.equal(current.marks.find((m) => m.kind === 'suit_56').ready, 'ready');
                await p.evaluate(() => {
                    const d = cc.director.getScene().getComponentInChildren('GameDirector');
                    d.playCard(d.game.battle.hand.find((c) => c.kind === 'suit_56').id, 0);
                });
                await p.waitForFunction(
                    () =>
                        !__emberUI.snapshot().busy &&
                        !__survivalGame.battle.hand.some((c) => c.kind === 'suit_56'),
                    null,
                    { timeout: 8000 }
                );
                await p.waitForTimeout(700);
                const after = await verify(p);
                assert(after.marks.every((m) => m.shown && m.shared && m.printed === '♥'));
                await snap('dyed');
            }
        }
        assert.deepEqual(errors, []);
        console.log(
            'All four suits, question marks, ready mark and dyed cards share the expected frames.'
        );
    } finally {
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
