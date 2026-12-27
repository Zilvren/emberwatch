if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run after npm run build:web. Add --pair to --fusion to check the two-enemy composition.
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const fusion = process.argv.includes('--fusion');
const pair = fusion && process.argv.includes('--pair');
const slate = fusion || process.argv.includes('--slate');
const paint = slate || process.argv.includes('--paint');
const output = fusion ? path.resolve(__dirname, '../battle-slate-fusion')
    : !paint ? __dirname : path.resolve(__dirname, slate ? '../battle-slate' : '../battle-paint');
const plates = fusion
    ? ['02E','EF1','EF2','EF3','02F'].map(id => [id, id.startsWith('02') ? 'slate-' + id[2] : 'room-' + id])
    : [['01B', null], ['02D', 'slate-D'], ['02E', 'slate-E'], ['02F', 'slate-F']];
const grades = [
    ['01B', null],
    ['02A', [.76, 1.10, 1.12, 1.05]],
    ['02B', [1, 1, 1, 1]],
    ['02C', [1.18, 1.02, .86, .77]],
];

async function capture() {
    const server = servePreview({ directory: 'build/web-desktop', port: 0, label: 'Lighting' });
    let browser;
    try {
        await once(server, 'listening');
        browser = await chromium.launch({ channel: 'chrome' });
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        const errors = [];
        const rooms = slate ? plates.map(p => p[1]).filter(Boolean) : paint ? ['surface-paint'] : [];
        if (!fusion) rooms.push('surface');
        for (const room of rooms) {
            await page.route('**/' + room + '.png', route => route.fulfill({
                path: path.join(room.startsWith('slate-') || room === 'surface' ? path.resolve(__dirname, '../battle-slate') : output,
                    room + '.png'), contentType: 'image/png',
            }));
        }
        page.on('pageerror', err => errors.push(String(err)));
        page.on('console', msg => {
            if (msg.type() === 'error' || /shader.*failed/i.test(msg.text())) errors.push(msg.text().slice(0,400));
        });
        const idle = turn => page.waitForFunction(n => {
            const view = globalThis.__emberUI?.snapshot();
            return view?.ready && __survivalGame.battle?.turn === n && !view.busy && !view.handMotion?.dealing;
        }, turn);
        await page.goto('http://127.0.0.1:' + server.address().port + '/?seed=1&save=off&preview=encounter&enemy='
            + (pair ? 's04&partner=s05' : 's01'));
        await idle(1);
        const hit = await page.evaluate(() => __emberUI.snapshot().hits.find(h => h.id === 'end-turn' && h.enabled));
        await page.mouse.click(hit.x + hit.width / 2, hit.y + hit.height / 2);
        await page.mouse.move(710,600);
        await idle(2);
        if (pair && !await page.evaluate(() =>
            cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder.ids.length === 2
        )) throw Error('Missing rear enemy');
        await page.evaluate(async ({rooms,paint}) => {
            const battle = cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder;
            if (!battle.hero.sculpt.art.customMaterial)
                throw Error('Surface lighting did not load');
            if (rooms.length) {
                window.plates = {};
                for (const name of rooms) {
                    const art = await new Promise((resolve,reject) => {
                        cc.assetManager.loadRemote(location.origin+'/'+name+'.png', (e,f) => e ? reject(e) : resolve(f));
                    });
                    const texture = new cc.Texture2D();
                    texture.image = art;
                    const frame = new cc.SpriteFrame();
                    frame.texture = texture;
                    window.plates[name] = frame;
                }
            }
            if (rooms.includes('surface')) {
                battle.backdrop.spriteFrame = window.plates.surface;
                battle.light.apply(battle.backdrop, 'room');
                battle.backdrop.customMaterial.setProperty('wallDepth', new cc.Vec4(1,0,0,0));
            }
            if (!paint) {
                window.studyEffect = await new Promise((resolve,reject) => {
                    cc.resources.load('art/shoulder/surface-light', cc.EffectAsset, (e,f) => e ? reject(e) : resolve(f));
                });
                battle.light = undefined;
                battle.fit(battle.currentWindow);
                battle.backdrop.customMaterial = null;
            }
            cc.game.pause();
        }, {rooms,paint});
        const variants = slate ? plates : paint ? grades : [['00',0],['01A',.4],['01B',.73],['01C',1]];
        for (const [name, strength] of variants) {
            const image = await page.evaluate(power => {
                const battle = cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder;
                const stage = battle.stage;
                if (typeof power === 'string' || Array.isArray(power)) {
                    battle.backdrop.spriteFrame = window.plates[typeof power === 'string' ? power : 'surface-paint'];
                    battle.light.apply(battle.backdrop, 'room');
                    battle.backdrop.customMaterial.setProperty('wallDepth', new cc.Vec4(1,0,0,0));
                    if (Array.isArray(power)) battle.backdrop.customMaterial.setProperty('roomGrade', new cc.Vec4(...power));
                } else if (power) {
                    for (const node of stage.children.filter(n => n.activeInHierarchy)) {
                        const kind = node.name === 'Room' ? 0 : node.name === 'hero' ? 1 : 2;
                        const sprite = (kind ? node.getChildByName('Clay') : node).getComponent('cc.Sprite');
                        const { width, height } = sprite.node.getComponent('cc.UITransform');
                        const [x0, y1, x1, , , y0] = sprite.spriteFrame.uv;
                        const material = new cc.Material();
                        material.initialize({effectAsset: window.studyEffect});
                        material.setProperty('frameRect', new cc.Vec4(x0, y0, x1 - x0, y1 - y0));
                        material.setProperty('lighting', new cc.Vec4(power, kind, 1/width, 1/height));
                        sprite.grayscale = false;
                        sprite.customMaterial = material;
                        if (kind === 2) {
                            const shadow = node.getChildByName('ContactShadow').getComponent('cc.Graphics');
                            shadow.clear();
                            for (let i=1; i<=24; ++i) {
                                const r = i/24;
                                shadow.fillColor = new cc.Color(4, 7, 14, Math.round(6 + power * 4));
                                shadow.ellipse(width * .085 * r * power, 6 - 4*r, width * (.23 + .43*r), 2 + 14*r);
                                shadow.fill();
                                shadow.fillColor = new cc.Color(3, 6, 12, Math.round(12 + power * 7));
                                shadow.ellipse(0, 7, width * (.20 + .29*r), 1 + 6*r);
                                shadow.fill();
                            }
                        }
                    }
                }
                cc.director.tick(0);
                cc.director.tick(0);
                return document.getElementById('GameCanvas').toDataURL('image/png').split(',')[1];
            }, strength);
            fs.writeFileSync(path.join(output, name + (pair ? '-pair.png' : '.png')),Buffer.from(image,'base64'));
            console.log(name, image.length);
        }
        if (errors.length) throw Error(errors.slice(0,4).join('\n'));
    } finally {
        await browser?.close();
        server.close();
    }
}
capture().catch(e => { console.error(e); process.exitCode = 1; });
