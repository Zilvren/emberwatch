// Observe normal Web Desktop battle nodes, without the comparison page or its input hook.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { once } = require('node:events');
const { execFileSync } = require('node:child_process'),
    { createHash } = require('node:crypto'),
    { chromium } = require('playwright');
const { record } = require('../enemy-turn-intent/record.cjs'),
    study = require('./study.json');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const file = (n) => path.join(__dirname, 'live', n);
const hash = (obj) => createHash('sha256').update(JSON.stringify(obj)).digest('hex');
function observe(trigger) {
    const d = cc.director.getScene().getComponentInChildren('GameDirector'),
        g = __survivalGame;
    const actors = d.renderer.battleLayout.enemyControls,
        caption = d.turnBanner;
    const end = d.scene.screens.battle.getChildByName('end-turn').getComponent('ButtonAction');
    let frame = -1;
    window.turnBannerReview = {
        advance(i) {
            frame = i;
            if (i === trigger) end.activate();
        },
        sample() {
            const b = g.battle;
            return {
                frame,
                life: g.health,
                turn: b.turn,
                busy: d.ui.busy,
                button: end.node.getComponent('cc.Button').interactable,
                locked: d.hand.locked,
                discards: d.hand.discarding,
                draws: d.hand.dealingIds.size,
                actors: d.renderer.opponents.map((a) => {
                    const p = a.node.getChildByName('Clay').position;
                    return [p.x, p.y];
                }),
                badges: actors.map((c) => [
                    c.clash.phase,
                    c.clash.opacity.opacity,
                    c.clash.right.angle,
                    c.intent.amount.node.getComponent(cc.Label).string,
                ]),
                banner: [
                    caption.side ?? '',
                    caption.root.activeInHierarchy ? caption.opacity.opacity : 0,
                    caption.root.active,
                    caption.root.position.y,
                    caption.number.node.activeInHierarchy ? caption.number.string : '',
                ],
            };
        },
    };
}
async function main() {
    fs.mkdirSync(file(''), { recursive: true });
    const { snapshotWeb } = require('../../../../tools/qa/web-snapshot.cjs');
    const snapshot = snapshotWeb(path.resolve('build/web-desktop'));
    const srv = servePreview({
        port: 0,
        directory: snapshot.directory,
        label: '回合交替正式版',
    });
    await once(srv, 'listening');
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const p = await b.newPage({ viewport: { width: study.width, height: study.height } }),
        errors = [];
    p.on('pageerror', (e) => {
        console.error(e.message);
        errors.push(e.message);
    });
    try {
        const q = new URLSearchParams({
            seed: study.seed,
            save: 'off',
            preview: 'encounter',
            enemy: study.enemy,
            partner: study.partner,
        });
        await p.goto('http://127.0.0.1:' + srv.address().port + '/?' + q);
        await p.waitForFunction(
            () => {
                const s = window.__emberUI?.snapshot();
                return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion.dealing;
            },
            null,
            { timeout: 45000 }
        );
        await p.waitForTimeout(380);
        assert.equal(
            await p.evaluate(() => !!window.bannerStudy || !!window.turnBannerReview),
            false
        );
        await p.evaluate(observe, study.trigger);
        const { movie, start, end, marks, times } = await p.evaluate(record, study);
        assert.deepEqual(errors, []);
        assert.equal(times.length, study.frames);
        fs.writeFileSync(file('marks.json'), JSON.stringify(marks));
        const ff = (...args) =>
            execFileSync(
                process.env.FFMPEG_PATH || 'ffmpeg',
                ['-v', 'error', '-y', '-nostdin', ...args],
                {
                    cwd: file(''),
                    windowsHide: true,
                    input: args.includes('pipe:0') ? Buffer.from(movie, 'base64') : undefined,
                }
            );
        ff(
            '-r',
            String(study.fps),
            '-f',
            'h264',
            '-i',
            'pipe:0',
            '-an',
            '-c:v',
            'copy',
            '-movflags',
            '+faststart',
            'battle.mp4'
        );
        const result = {
            start: hash(start),
            end: hash(end),
            frames: marks.length,
            errors,
            phaseChanges: marks
                .filter((m, i) => !i || m.banner[0] !== marks[i - 1].banner[0])
                .map((m) => [m.frame, m.banner[0]]),
            unlocked: marks.find((m) => m.frame > study.trigger && !m.busy && m.button).frame,
        };
        console.log(result);
        assert.deepEqual(
            result.phaseChanges.map((x) => x[1]),
            ['', 'enemy', '', 'player', '']
        );
        const player = result.phaseChanges[3][0];
        assert.equal(result.unlocked, player);
        assert.equal(marks[player].banner[4], '第 2 回合');
        for (const [n, k] of [
            [result.phaseChanges[1][0] + 15, 'enemy'],
            [player + 16, 'player'],
        ])
            ff(
                '-i',
                'battle.mp4',
                '-vf',
                'select=eq(n\\,' + n + ')',
                '-frames:v',
                '1',
                '-q:v',
                '2',
                k + '.jpg'
            );
        ff(
            '-i',
            'battle.mp4',
            '-vf',
            'crop=' +
                [study.crop[2], study.crop[3], study.crop[0], study.crop[1]].join(':') +
                ',fps=24,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
            '-loop',
            '0',
            'banner.gif'
        );
        const ref = path.join(__dirname, 'B.json');
        if (fs.existsSync(ref)) {
            const reference = JSON.parse(fs.readFileSync(ref, 'utf8'));
            assert.equal(result.start, reference.start);
            assert.equal(result.end, reference.end);
            const compare = (rows) => rows.map(({ banner, ...m }) => m);
            assert.deepEqual(compare(marks), compare(reference.marks));
            const diff = marks.filter(({ banner: [side, alpha, on, y, text] }, i) => {
                const [s, a, , h, number] = reference.marks[i].banner;
                return (
                    s !== side ||
                    a !== alpha ||
                    !!side !== on ||
                    (side && Math.abs(h - y) > 0.01) ||
                    (side === 'player' && text !== number)
                );
            });
            console.log(
                'differing display frames',
                diff.length,
                diff.slice(0, 2).map((m) => [m.frame, m.banner])
            );
            result.differentFrames = diff.map((m) => m.frame);
            assert.equal(diff.length, 0);
        }
        fs.writeFileSync(file('capture.json'), JSON.stringify(result, null, 2));
    } finally {
        await b.close();
        srv.close();
        snapshot.dispose();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
