// Real mouse-over and click checks. No sprite replacement or access to a user's save.
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const here = path.join(__dirname, 'native');
const origin = fs.readFileSync(path.join(here, 'origin.txt'), 'utf8').trim();
const evidence = { errors: [], actions: [] };
const bar = () => {
    const d = cc.director.getScene().getComponentInChildren('GameDirector');
    const hud = d.node
        .getComponentsInChildren('StatusBar')
        .find((h) => h.battleRail && h.node.activeInHierarchy);
    return [hud.bag, ...hud.utilities].map((node) => {
        const button = node.getComponent('ButtonPresentation');
        const frame = button.paintedIcon.spriteFrame;
        const pt = button.paintedIcon.node.worldPosition;
        const rect = cc.game.canvas.getBoundingClientRect();
        const quantity = button.surface.getChildByName('ControlQuantity');
        const label = quantity?.activeInHierarchy ? quantity.getComponent('cc.Label') : null;
        return {
            frame: frame.name,
            id: node.getComponent('ButtonAction').actionId,
            slot: [frame.rect.x, frame.rect.y, frame.rect.width, frame.rect.height],
            position: [
                rect.left +
                    rect.width *
                        (0.5 + (pt.x - d.node.worldPosition.x) / d.cardTooltip.windowWidth),
                rect.top +
                    rect.height *
                        (0.5 - (pt.y - d.node.worldPosition.y) / d.cardTooltip.windowHeight),
            ],
            number: label?.string ?? null,
            type: label ? [label.fontFamily, label.fontSize, label.enableOutline] : null,
        };
    });
};
(async () => {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    try {
        const p = await b.newPage({
            viewport: { width: 1902, height: 1080 },
            reducedMotion: 'reduce',
        });
        p.on('pageerror', (e) => evidence.errors.push(e.message));
        p.on('response', (r) => {
            if (r.status() >= 400) evidence.errors.push([r.status(), r.url()]);
        });
        const open = async (section) => {
            await p.mouse.move(240, 216);
            await p.goto(origin + '/' + section + '.html?save=on');
            await p.waitForFunction(
                (section) => {
                    const d = window.cc?.director
                        ?.getScene?.()
                        ?.getComponentInChildren('GameDirector');
                    if (d?.game?.phase !== section || d.ui.busy || !d.cardTooltip) return false;
                    if (section === 'battle')
                        return (
                            d.hand?.entries()?.length &&
                            d.node
                                .getComponentsInChildren('StatusBar')
                                .some((h) => h.battleRail && h.node.activeInHierarchy)
                        );
                    return d.scene?.screens[section]?.activeInHierarchy;
                },
                section,
                { timeout: 30000 }
            );
            await p.waitForTimeout(680);
            assert.equal(await p.evaluate(() => !!window.iconReview || !!window.topIcons), false);
        };
        const picture = async (f, clip) =>
            p.screenshot({ path: path.join(here, f + '.png'), clip });
        const clip = { x: 1450, y: 0, width: 452, height: 86 };
        for (const [index, action] of ['bag', 'supply-bag', 'map', 'settings'].entries()) {
            await open('battle');
            const buttons = await p.evaluate(bar);
            const item = buttons[index];
            assert.equal(item.id, action);
            if (!index) {
                evidence.bar = buttons;
                assert.deepEqual(
                    buttons.map((t) => t.frame),
                    ['battle-cards', 'battle-bag', 'battle-map', 'battle-settings']
                );
                assert.equal(buttons[0].number, '12');
                await picture('rail-initial', clip);
                await p.mouse.move(...item.position);
                await p.waitForTimeout(160);
                await p.mouse.move(452, 196);
                await p.waitForTimeout(280);
                evidence.restingAgain = (await p.evaluate(bar))[0];
                assert.deepEqual(evidence.restingAgain, item);
                assert.equal(item.type[2], false);
                await picture('battle');
                await picture('rail', clip);
            }
            await p.mouse.move(...item.position, { steps: 6 });
            await p.waitForFunction(
                () =>
                    cc.director.getScene().getComponentInChildren('GameDirector').controls?.tip
                        ?.active,
                null,
                { timeout: 3500 }
            );
            const label = await p.evaluate(
                () =>
                    cc.director.getScene().getComponentInChildren('GameDirector').controls.tipText
                        .string
            );
            await p.mouse.click(...item.position);
            await p.waitForFunction(
                (s) =>
                    cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay === s,
                action,
                { timeout: 4000 }
            );
            evidence.actions.push({ action, label, opened: true });
            console.log(action, label, 'opened');
        }
        for (const screen of ['map', 'rewards']) {
            await open(screen);
            await picture(screen);
            await picture(screen + '-rail', { x: 1312, y: 0, width: 590, height: 118 });
            const icons = await p.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.node
                    .getComponentsInChildren('cc.Sprite')
                    .filter(
                        (s) =>
                            s.enabledInHierarchy &&
                            s.node.worldPosition.y > d.node.worldPosition.y + 320 &&
                            s.node.worldPosition.x > d.node.worldPosition.x + 280
                    )
                    .map((s) => [
                        s.node.name,
                        s.spriteFrame?.name,
                        s.spriteFrame?.rect?.x,
                        s.spriteFrame?.rect?.y,
                    ]);
            });
            console.log(screen, JSON.stringify(icons.slice(0, 12)));
            evidence[screen] = icons;
        }
        assert.deepEqual(evidence.errors, []);
        evidence.ok = true;
    } finally {
        fs.writeFileSync(path.join(here, 'live.json'), JSON.stringify(evidence, null, 2));
        await b.close();
    }
})().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
});
