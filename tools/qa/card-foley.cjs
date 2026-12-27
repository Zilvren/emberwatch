const plateau = require('./plateau-opening.cjs');
const assert = require('node:assert/strict');

module.exports = async function checkAudio(page, url, controls) {
    const { state, ready: idle } = controls;
    const trace = [];
    const click = async (id) => {
        await controls.click(id);
        await idle();
        trace.push(id);
    };
    // Observe real Web Audio starts for the recorded page turns with full card motion on a fresh game page.
    // The discard sweep only animates without "reduce", so this scenario opts out of reduced motion itself.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
        const starts = [];
        const original = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            // LabyrinthAudio registers each voice with its gain node right before starting the source.
            const mix = globalThis.cc?.director?.getScene()?.getComponentInChildren('GameDirector')
                ?.audio?.labyrinth;
            const result = original.apply(this, args);
            starts.push({
                source: this,
                time: this.context.currentTime,
                gain: mix?.voices.get(this)?.gain.value,
            });
            return result;
        };
        globalThis.readCardFoley = async () => {
            const audio = globalThis.cc?.director
                .getScene()
                ?.getComponentInChildren('GameDirector')?.audio;
            if (!audio?.labyrinth) return null;
            const mix = audio.labyrinth,
                names = new Map();
            await Promise.all(
                [...mix.buffers].map(async ([id, pending]) => names.set(await pending, id))
            );
            return {
                events: starts.map(({ source, time, gain }) => ({
                    clip: names.get(source.buffer) || 'other',
                    time,
                    rate: source.playbackRate.value,
                    gain,
                })),
                context: audio.context?.state,
                muted: audio.muted,
            };
        };
    });
    const snapshot = () => page.evaluate(() => readCardFoley());
    const played = (s, clip) => s.events.filter((event) => event.clip === clip);
    const rates = (events) => events.map((event) => Math.round(event.rate * 1000) / 1000);
    // Card flights and the discard sweep are driven by the frame clock; let them finish before reading.
    const settle = async () => {
        await idle();
        await page.waitForTimeout(350);
    };
    await page.goto(url + '?seed=' + plateau.seed + '&save=off');
    await idle();
    await page.mouse.click(8, 8);
    await click('camp-gate');
    await click('camp-class-confirm');
    await click('entry-confirm');
    await click('enter-' + plateau.discovery);
    for(let i=0;i<2 && (await state()).rewards;i++) {
        await click('reward-select-0');
        await click('discover-confirm');
    }
    await click('enter-' + plateau.battle);
    await settle();
    const opened = await snapshot();
    const openingDraws = played(opened, 'draw');
    assert(opened?.context === 'running', 'Audio context was not running');
    assert.match((await state()).battle?.enemy ?? '',/^s[0-9]+$/,'Expected an opening encounter');
    assert(
        openingDraws.length === (await state()).battle.hand.length,
        'The opening deal did not play one page turn per card'
    );
    assert(
        openingDraws.every((event) => event.rate > 0.94 && event.rate < 1.07),
        'Draw page turns left their pitch range ' + rates(openingDraws)
    );
    assert(
        opened.events.filter((event) => event.clip === 'discard').length === 0,
        'A discard page turn played before any discard'
    );
    const openingTurn = (await state()).battle.turn;
    await click('end-turn');
    await settle();
    const next = await snapshot();
    const discards = played(next, 'discard');
    const nextDraws = played(next, 'draw').slice(openingDraws.length);
    assert((await state()).battle.turn > openingTurn, 'End turn did not advance the turn');
    assert(
        discards.length === openingDraws.length,
        'Sweeping the hand into the discard pile did not play the discard page turn'
    );
    assert(
        discards.every((event) => event.rate >= 0.86 && event.rate <= 1.01),
        'Discard page turns left their pitch range ' + rates(discards)
    );
    assert(
        nextDraws.length === (await state()).battle.hand.length,
        'The next turn did not draw with page turns'
    );
    // Later cards of a quick run are faded, so no card may be louder than the first one of its run.
    const loudest = (events) => Math.max(...events.map((event) => event.gain ?? 0));
    assert(
        loudest(openingDraws) <= 0.156 + 1e-6 && loudest(discards) <= 0.15 + 1e-6,
        'A card page turn exceeded its volume ' +
            JSON.stringify([loudest(openingDraws), loudest(discards)])
    );
    return {
        passed: true,
        scope: 'Fresh browser context, full card motion, real native controls and Web Audio starts',
        events: [...openingDraws, ...discards, ...nextDraws].map(({ clip, time, rate, gain }) => ({
            clip,
            time,
            rate,
            gain,
        })),
        openingDraws: openingDraws.length,
        openingRates: rates(openingDraws),
        openingGains: openingDraws.map((event) => event.gain),
        discards: discards.length,
        discardRates: rates(discards),
        nextTurnDraws: nextDraws.length,
        trace,
    };
};
