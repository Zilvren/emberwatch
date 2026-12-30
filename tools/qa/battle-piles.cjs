// Exercise the shipped prefab and workshop images without a skin override or player save.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium, devices } = require('playwright');
const { createEditorServer } = require('../card-editor-server.cjs');
const { servePreview } = require('../serve-preview.cjs');
const { useHandCard } = require('./hand-gesture.cjs');
const root = path.resolve(__dirname, '../..');
const dir = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR || 'output/designs/ui/pile-coverage/live'
);
const art = path.join(root, 'assets/ashen-labyrinth/interface');
const pileArt = { drawPile: 'draw-sword.png', discardPile: 'discard-broken-sword.png' };
const frameId = (file) =>
    JSON.parse(fs.readFileSync(path.join(art, file + '.meta'), 'utf8')).subMetas.f9941.uuid;
const origin = (s) => 'http://127.0.0.1:' + s.address().port;
async function workshop() {
    const editor = createEditorServer();
    editor.listen(0, '127.0.0.1');
    await once(editor, 'listening');
    try {
        for (const file of [
            'card-back.png',
            'pile-bluestone.png',
            'stamina-seal.png',
            ...Object.values(pileArt),
        ]) {
            const response = await fetch(origin(editor) + '/art/' + file);
            assert.equal(response.status, 200, file);
            assert.ok(
                Buffer.from(await response.arrayBuffer()).equals(
                    fs.readFileSync(path.join(art, file))
                ),
                file
            );
        }
    } finally {
        editor.close();
    }
}
async function inspect(browser, base, mobile) {
    const p = await browser.newPage({
        viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: mobile ? 2 : 1,
        userAgent: mobile ? devices['Pixel 5'].userAgent : undefined,
    });
    p.setDefaultTimeout(45000);
    const errors = [],
        shots = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    const idle = async () => {
        await p.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
        });
        await p.waitForTimeout(280);
    };
    async function click(id) {
        const h = await p.evaluate(
            (id) => __emberUI.snapshot().hits.find((hit) => hit.id === id && hit.enabled),
            id
        );
        assert.ok(h, 'Missing ' + id);
        const r = await p.locator('#GameCanvas').boundingBox();
        const k = Math.min(r.width / 1440, r.height / 900);
        const point = [
            r.x + r.width / 2 + (h.x + h.width / 2 - 720) * k,
            r.y + r.height / 2 + (h.y + h.height / 2 - 450) * k,
        ];
        if (mobile) await p.touchscreen.tap(...point);
        else await p.mouse.click(...point);
        await idle();
    }
    async function shot(label) {
        if (!mobile) await p.mouse.move(3, 5);
        await p.waitForTimeout(260);
        const report = await p.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const ctrl = director.scene.screens.battle.getComponent('BattleControls');
            const battle = __survivalGame.exportState().battle;
            const stamina = {
                remaining: battle.stamina,
                maximum: battle.maxStamina,
                text: ctrl.stamina.string,
                fill: ctrl.staminaFill.fillRange,
                frame: ctrl.staminaFill.spriteFrame.uuid,
                visibleCosts: director.hand
                    .entries()
                    .filter((c) => c.costBadge?.activeInHierarchy)
                    .map((c) => c.costSealSprite?.spriteFrame?.uuid),
            };
            const list = ctrl.piles;
            const data = list.map((pile) => {
                const top = pile.illustration,
                    group = pile.node.parent;
                const tex = top.spriteFrame.texture,
                    full = pile.cardBackFrame.texture;
                const text = group.getChildByName(group.name + '-text0').getComponent('cc.Label');
                const tile = top.node.getComponent('cc.UITransform');
                const cover = pile.painted.node;
                const face = cover.getComponent('cc.UITransform');
                const divider = cover.getChildByName('CountRule').position.y;
                const bounds = tile.getBoundingBoxToWorld();
                return {
                    name: group.name,
                    art: top.node.name,
                    frame: top.spriteFrame.uuid,
                    paper: pile.painted.spriteFrame.uuid,
                    paperTint: pile.painted.color.toHEX(),
                    insideArtwork:
                        top.node.position.y - tile.height / 2 >= divider &&
                        top.node.position.y + tile.height / 2 <= face.height / 2 &&
                        Math.abs(top.node.position.x) + tile.width / 2 <= face.width / 2,
                    fullFrame: pile.cardBackFrame.uuid,
                    color: top.color.toHEX(),
                    square: tile.width === tile.height,
                    slot: [tex.width, tex.height],
                    back: [full.width, full.height],
                    sameBack:
                        pile.middleLeaf.getComponent('cc.Sprite').spriteFrame.texture === full,
                    count: Number(text.string),
                    drawn: pile.count,
                    mid: pile.middleLeaf.active,
                    rear: pile.rearLeaf.active,
                    x: Math.round(bounds.center.x),
                    y: Math.round(bounds.center.y),
                };
            });
            return {
                data,
                overlay: __emberUI.snapshot().overlay,
                turn: battle.turn,
                stamina,
                preview: !!window.backStudy || !!window.energyStudy,
            };
        });
        assert(!report.preview);
        const meter = report.stamina;
        assert.equal(meter.text, String(meter.remaining));
        assert.ok(Math.abs(meter.fill - Math.min(1, meter.remaining / meter.maximum)) < 1e-5);
        assert.equal(meter.frame, frameId('stamina-seal.png'));
        assert.ok(
            meter.visibleCosts.length && meter.visibleCosts.every((id) => id === meter.frame)
        );
        assert.deepEqual(
            report.data.map((s) => s.name),
            Object.keys(pileArt)
        );
        for (const s of report.data) {
            assert.deepEqual(s.slot, [256, 256]);
            assert.deepEqual(s.back, [912, 1376]);
            assert.equal(s.art, 'PileIcon');
            assert.equal(s.frame, frameId(pileArt[s.name]));
            assert.equal(s.paper, frameId('pile-bluestone.png'));
            assert.equal(s.paperTint.toLowerCase() === 'ffffff', s.count > 0);
            assert.ok(s.insideArtwork);
            assert.equal(s.fullFrame, frameId('card-back.png'));
            assert.equal(s.color.toLowerCase() === 'ffffff', s.count > 0);
            assert.ok(s.square);
            assert.ok(s.sameBack);
            assert.equal(s.count, s.drawn);
            assert.equal(s.mid, s.count >= 2);
            assert.equal(s.rear, s.count >= 3);
        }
        const key = (mobile ? 'phone-' : '') + label;
        console.log(
            key,
            report.data.map((d) => d.count)
        );
        await p.screenshot({ path: path.join(dir, key + '.png'), scale: 'css' });
        shots.push({ label, ...report });
    }
    try {
        await p.goto(base + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
        await idle();
        await p.waitForFunction(
            () => !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot?.active
        );
        await shot('start');
        if (!mobile) {
            const point = () =>
                p.evaluate(() => {
                    const d = cc.director.getScene().getComponentInChildren('GameDirector');
                    const b = __survivalGame.exportState().battle;
                    const item = b.hand.find((c) => c.kind === 'suit_b1') || b.hand[0];
                    const pt = d.hand.getCard(item.id).titleLabel.node.worldPosition;
                    return [pt.x, 900 - pt.y, item.id];
                });
            for (let n = 1; n <= 3; n++) {
                const [startX, startY] = await point();
                await p.mouse.move(startX, startY);
                await p.waitForTimeout(450);
                const [x, y, id] = await point();
                await useHandCard(p, id, x, y - 18);
                await idle();
                if (await p.evaluate(() => !!__emberUI.snapshot().selectedCard))
                    await click('enemy-target');
                await idle();
                await shot('spent-' + n);
                assert.equal(shots.at(-1).data[1].count, n);
            }
        }
        for (const id of ['draw-pile', 'discard-pile']) {
            await click(id);
            assert.equal(await p.evaluate(() => __emberUI.snapshot().overlay), id);
            await click('modal-close');
            assert.equal(await p.evaluate(() => __emberUI.snapshot().overlay), null);
        }
        await click('end-turn');
        await p.waitForFunction(() => __survivalGame.exportState().battle?.turn === 2);
        await idle();
        await shot('next');
        assert.deepEqual(errors, []);
        return { mobile, shots, checkedPileViews: true, errors };
    } catch (e) {
        console.error(errors.slice(0, 3));
        await p.screenshot({ path: path.join(dir, 'error.png') });
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    fs.mkdirSync(dir, { recursive: true });
    await workshop();
    const server = servePreview({
        directory: path.join(root, 'build/web-desktop'),
        port: 0,
        label: '牌堆核对',
    });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const desktop = await inspect(browser, origin(server), false);
        const mobile = await inspect(browser, origin(server), true);
        fs.writeFileSync(
            path.join(dir, 'checks.json'),
            JSON.stringify({ workshopMatches: true, desktop, mobile }, null, 2)
        );
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
