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
    // Observe real Web Audio starts on a fresh game page without replacing the audio output.
    await page.addInitScript(() => {
        const starts = [];
        let oscillatorStarts = 0;
        const original = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            const result = original.apply(this, args);
            starts.push({ source: this, time: this.context.currentTime, offset: args[1] || 0 });
            return result;
        };
        const tone = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
            oscillatorStarts++;
            return tone.apply(this, args);
        };
        globalThis.readLabyrinthAudio = async () => {
            const audio = globalThis.cc?.director
                .getScene()
                ?.getComponentInChildren('GameDirector')?.audio;
            if (!audio?.labyrinth) return null;
            const mix = audio.labyrinth,
                names = new Map();
            if (audio.fireBuffer) names.set(audio.fireBuffer, 'campfire');
            await Promise.all(
                [...mix.buffers].map(async ([id, pending]) => names.set(await pending, id))
            );
            const playing = [...mix.voices.keys()]
                .filter((source) => source.loop)
                .map((source) => names.get(source.buffer));
            const events = starts.map(({ source, time, offset }) => ({
                clip: names.get(source.buffer) || 'other',
                offset,
                time,
                duration: source.buffer?.duration,
            }));
            return {
                playing,
                events,
                oscillatorStarts,
                campfire: !!audio.fire,
                muted: audio.muted,
                loaded: [...names.values()],
                context: audio.context?.state,
            };
        };
    });
    const snapshotAudio = () => page.evaluate(() => readLabyrinthAudio());
    async function waitMusic(id) {
        const deadline = Date.now() + 16000;
        let actual;
        do {
            actual = await snapshotAudio();
            if (
                actual?.context === 'running' &&
                actual.playing.length === 1 &&
                actual.playing[0] === id
            )
                return;
            await page.waitForTimeout(75);
        } while (Date.now() < deadline);
        throw new Error('Expected ' + id + ' music, observed ' + JSON.stringify(actual));
    }
    const waitFire = () =>
        page.waitForFunction(() => {
            const audio = cc.director.getScene().getComponentInChildren('GameDirector').audio;
            return audio.context?.state === 'running' && !!audio.fire?.buffer;
        });
    const count = (s, id) => s.events.filter((event) => event.clip === id).length;
    async function measureMusic() {
        return page.evaluate(async () => {
            const audio = cc.director.getScene().getComponentInChildren('GameDirector').audio;
            const gain = audio.labyrinth.voices.get(audio.labyrinth.music);
            const meter = audio.context.createAnalyser();
            meter.fftSize = 2048;
            gain.connect(meter);
            const samples = new Float32Array(meter.fftSize);
            let energy = 0;
            for (let window = 0; window < 12; window++) {
                await new Promise((resolve) => setTimeout(resolve, 40));
                meter.getFloatTimeDomainData(samples);
                for (const sample of samples) energy += sample * sample;
            }
            gain.disconnect(meter);
            return Math.round(10 * Math.log10(energy / (samples.length * 12)) * 10) / 10;
        });
    }
    await page.goto(url + '?seed=' + plateau.seed + '&save=on');
    await idle();
    await page.mouse.click(8, 8);
    await waitFire();
    const camp = await snapshotAudio();
    assert(
        camp.playing.length === 0 && camp.loaded.length === 1 && camp.loaded[0] === 'campfire',
        'Unexpected camp playback ' + JSON.stringify(camp)
    );
    await click('camp-gate');
    assert(!(await snapshotAudio()).playing.length, 'Gate menu started music');
    await click('camp-class-confirm');
    await click('entry-confirm');
    await waitMusic('exploration');
    const exploration = await snapshotAudio();
    assert(!exploration.campfire, 'Fire continued outside camp');
    const explorationDb = await measureMusic();
    assert(explorationDb > -68, 'Exploration music output was silent');
    await click('enter-' + plateau.discovery);
    assert(count(await snapshotAudio(), 'exploration') === 1, 'Map refresh restarted the music');
    for(let i=0;i<2 && (await state()).rewards;i++) {
        await click('reward-select-0');
        await click('discover-confirm');
    }
    await click('enter-' + plateau.battle);
    await waitMusic('battle');
    assert.match((await state()).battle?.enemy ?? '',/^s[0-9]+$/,'Expected an opening encounter');
    const opened = await snapshotAudio();
    const openingDraws = count(opened, 'draw');
    assert(count(opened, 'moth') === 0 && openingDraws >= 1, 'Opening cues did not play');
    // The draw and discard foley are two cuts of a recorded book page turn; both must decode to 0.28 s clips.
    const cardClips = await page.evaluate(async () => {
        const mix = cc.director.getScene().getComponentInChildren('GameDirector').audio.labyrinth;
        const durations = {};
        await Promise.all(
            [...mix.buffers].map(async ([id, pending]) => {
                durations[id] = (await pending).duration;
            })
        );
        return durations;
    });
    assert(
        Math.abs(cardClips.draw - 0.28) < 0.01 && Math.abs(cardClips.discard - 0.28) < 0.01,
        'Card clips are not the recorded 0.28 s page turns ' + JSON.stringify(cardClips)
    );
    assert(
        opened.events.find((event) => event.clip === 'battle').offset > 0,
        'Battle discarded the exploration beat'
    );
    const battleDb = await measureMusic();
    assert(battleDb > -68, 'Battle music output was silent');
    await click('settings');
    await click('audio');
    const muted = await snapshotAudio();
    assert(muted.muted && !muted.playing.length, 'Mute left a loop playing');
    await click('audio');
    await waitMusic('battle');
    await click('modal-close');
    const unmuted = await snapshotAudio();
    assert(
        count(unmuted, 'moth') === 0 && count(unmuted, 'draw') === openingDraws,
        'A menu replayed arrival or draw'
    );
    await click('end-turn');
    const second = await snapshotAudio();
    assert(
        count(second, 'draw') > openingDraws && count(second, 'moth') === 0,
        'Turn draw did not play'
    );
    assert(
        second.oscillatorStarts > unmuted.oscillatorStarts,
        'The existing enemy cue did not play'
    );
    const savedTurn = (await state()).battle.turn;
    await page.reload();
    await idle();
    await page.mouse.click(8, 8);
    await waitMusic('battle');
    const restored = await snapshotAudio();
    assert(
        (await state()).battle.turn === savedTurn &&
            !count(restored, 'moth') &&
            !count(restored, 'draw'),
        'Reload replayed an event that was already saved'
    );
    const loopSeconds = restored.events.find((e) => e.clip === 'battle').duration;
    assert(Math.abs(loopSeconds - 38.4) < 0.04, 'Imported loop duration changed');
    await page.waitForFunction(
        () => {
            const audio = cc.director.getScene().getComponentInChildren('GameDirector').audio;
            return (
                audio.context.currentTime - audio.labyrinth.downbeat >
                audio.labyrinth.music.buffer.duration + 0.15
            );
        },
        null,
        { timeout: 47000 }
    );
    const repeated = await snapshotAudio();
    const afterLoopDb = await measureMusic();
    assert(
        count(repeated, 'battle') === 1 && afterLoopDb > -68,
        'Music stopped or restarted at the loop boundary'
    );
    for (let i = 0; i < 24 && (await state()).phase === 'battle'; i++) await click('end-turn');
    if((await state()).phase==='failure')await click('defeat-camp');
    assert(
        (await state()).phase === 'shelter' && !(await snapshotAudio()).playing.length,
        'Battle music leaked into the camp after defeat'
    );
    await waitFire();
    const returned = await snapshotAudio();
    assert(
        !returned.playing.length && returned.campfire,
        'Returned camp did not have just its own ambience'
    );

    // Hold the real music response while the player mutes. A late decode must stay silent.
    const battleUuid = await page.evaluate(
        () => cc.resources.getInfoWithPath('audio/labyrinth-battle').uuid
    );
    const battleUrl = '**/' + battleUuid + '.ogg';
    let releaseResponse;
    const held = new Promise((resolve) => {
        releaseResponse = resolve;
    });
    await page.route(
        battleUrl,
        async (route) => {
            await held;
            await route.continue();
        },
        { times: 1 }
    );
    const fetchStarted = page.waitForRequest(battleUrl);
    await page.goto(url + '?seed=17&save=off&preview=encounter&enemy=s01', { waitUntil: 'domcontentloaded' });
    await idle();
    await page.mouse.click(8, 8);
    await fetchStarted;
    await click('settings');
    await click('audio');
    releaseResponse();
    const late = await snapshotAudio();
    assert(
        late.muted && count(late, 'battle') === 0 && !late.playing.length,
        'A late music load escaped mute'
    );
    await click('audio');
    await waitMusic('battle');
    await click('modal-close');
    for (let action = 0; (await state()).phase === 'battle' && action < 35; action++) {
        const card = await page.evaluate(() => {
            const g = __survivalGame;
            return g.battle.hand
                .filter(
                    (c) => !g.cardBlocked(c) && g.content.cards[c.kind].effect.type === 'damage'
                )
                .sort((a, b) => g.attackDamage(b.kind) - g.attackDamage(a.kind))[0]?.id;
        });
        if (card) {
            await click('card-' + card);
            await click('enemy-target');
        } else await click('end-turn');
    }
    const victoryPhase = (await state()).phase;
    assert(['map', 'rewards'].includes(victoryPhase), 'Expected a victory, got ' + victoryPhase);
    await waitMusic('exploration');
    const victory = await snapshotAudio();
    assert(
        victory.events.find((e) => e.clip === 'exploration').offset > 0,
        'Victory discarded the combat beat'
    );
    return {
        passed: true,
        scope: 'Fresh browser context, real native controls and decoded Web Audio output',
        campClips: camp.loaded,
        mapMusicStarts: count(exploration, 'exploration'),
        openingDraws: count(opened, 'draw'),
        mothArrivals: count(opened, 'moth'),
        nextTurnDraws: count(second, 'draw') - count(unmuted, 'draw'),
        mutedLoops: muted.playing,
        replayedCuesOnRestore: count(restored, 'draw') + count(restored, 'moth'),
        loopSeconds,
        explorationDb,
        battleDb,
        afterLoopDb,
        returnedToFire: returned.campfire,
        cardClips,
        lateStartsWhileMuted: count(late, 'battle'),
        victoryPhase,
        victoryMusic: victory.playing,
        trace,
    };
};
