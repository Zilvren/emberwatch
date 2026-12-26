const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function contactSheets(browser, output) {
    const page = await browser.newPage({viewport: {width:1520,height:1180}});
    try {
        await page.goto(pathToFileURL(path.join(output, 'index.html')).href);
        await page.addStyleTag({content: 'nav,header .group,header .tabs,footer{display:none} header{padding-top:12px}'});
        const groups = output === __dirname ? ['lineup'] : ['view', 'style'];
        const modes = ['duo','boss','phone','art'];
        for (const [i, group] of groups.entries()) {
            for (const [j, mode] of modes.entries()) {
                await page.evaluate(([group, mode]) => {
                    const sets = document.querySelector('#scenes');
                    if (sets) sets.children[group].click();
                    const button = document.querySelector('#modes, #mode').children[mode];
                    button.click();
                    const section = sets ? sets.children[group].textContent + ' · ' : '';
                    document.querySelector('h1').lastChild.textContent = '星辉高台 · ' + section + button.textContent;
                    return Promise.all([...document.images].map(image => image.decode()));
                }, [i,j]);
                await page.evaluate(() => document.fonts.ready);
                await page.screenshot({
                    path: path.join(output, group + '-' + mode + '.jpg'), quality:97,
                    clip: {x:0, y:0, width:1520, height:await page.evaluate(() => document.querySelector('main').offsetHeight + 26)}
                });
            }
        }
    } finally { await page.close(); }
}

async function sample(browser, url, mode, width, height, output) {
    const phone = mode === 'phone';
    const boss = mode === 'boss';
    const page = await browser.newPage({
        viewport: {width, height}, deviceScaleFactor: phone ? 2 : 1,
        isMobile: phone, hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 200)); });
    try {
        await page.goto(url + (boss ? '?enemy=b05' : ''));
        await page.waitForFunction(() => {
            const state = window.__emberUI?.snapshot();
            return window.terraceReview?.ready() && state?.ready && state.phase === 'battle' &&
                !state.busy && !state.handMotion?.dealing;
        }, null, {timeout:45000});
        await page.mouse.move(3, 3);
        await page.waitForTimeout(550);
        const {keys, count, buffer} = await page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            window.terraceReview.nav.hidden = true;
            const room = director.renderer.shoulder;
            const actors = [room.hero, ...director.renderer.opponents];
            window.measureScene = () => JSON.stringify({
                game: __survivalGame.exportState(),
                anchors: actors.map(a => [
                    a.node.worldPosition, a.node.getChildByName('VitalsAnchor').worldPosition,
                    a.node.getChildByName('IntentAnchor').worldPosition,
                    a.node.getChildByName('TargetBounds').worldPosition
                ]),
                cards: director.hand.entries().map(c => [c.cardId, c.node.worldPosition, c.node.angle])
            });
            cc.game.pause();
            const c = cc.game.canvas;
            return {keys: window.terraceReview.keys, count: actors.length, buffer: [c.width, c.height]};
        });
        assert.equal(count, boss ? 2 : 3);
        const initial = await page.evaluate(() => window.measureScene());
        for (const key of keys) {
            const after = await page.evaluate(k => {
                window.terraceReview.select(k);
                cc.director.tick(0);
                cc.director.tick(0);
                if (!window.terraceReview.ready()) throw Error('Room failed to update');
                return window.measureScene();
            }, key);
            assert.equal(after, initial, 'Game state or anchor changed in ' + key);
            await page.screenshot({path: path.join(output, key + '-' + mode + '.png'), scale:'css'});
        }
        assert.deepEqual(errors, []);
        console.log(mode, width, height, 'GPU', buffer, 'variants', keys, 'positions stable');
    } catch (error) {
        console.error(errors.slice(0, 4));
        throw error;
    } finally { await page.close(); }
}
module.exports = async (url, output = __dirname) => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        const requested = process.argv.slice(2).filter(flag => !flag.startsWith('--'));
        if (requested.includes('sheets')) return await contactSheets(browser, output);
        for (const [kind,w,h] of [['duo',1440,900],['boss',1440,900],['phone',844,390]]) {
            if (!requested.length || requested.includes(kind)) await sample(browser,url,kind,w,h,output);
        }
        if (!requested.length) await contactSheets(browser, output);
    } finally { await browser.close(); }
};
