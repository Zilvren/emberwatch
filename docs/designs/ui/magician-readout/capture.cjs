const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { runReview } = require('../../../../tools/stage-art-review.cjs');
runReview(__filename);

const file = name => path.join(__dirname, name);
const viewport = { width: 1440, height: 900 };
async function capture(browser) {
    const server = servePreview({ port: 0, directory: 'build/web-desktop', label: 'Review' });
    try {
        await once(server, 'listening');
        const p = await browser.newPage({ viewport, deviceScaleFactor: 2 });
        const url = 'http://127.0.0.1:' + server.address().port;
        await p.goto(url + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
        await p.waitForFunction(() => {
            const ui = window.__emberUI?.snapshot();
            return ui?.phase === 'battle' && !ui.busy && !ui.handMotion?.dealing;
        }, null, {timeout: 55000});
        await p.waitForTimeout(1250);
        const state = await p.evaluate(() => {
            const root = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.battle;
            const relic = root.getChildByName('BattleRelicBar');
            const {face,lit,turn} = window.__survivalGame.battle.suit;
            return {
                face,lit,extra:turn.extra,
                oldTrial: !!root.getChildByName('MagicianHUD'),
                compass: !!root.getChildByName('SuitCompass')?.active,
                relic: !!relic?.activeInHierarchy,
                slots: relic?.children.filter(n => n.active).map(n => n.name),
            };
        });
        console.log(state);
        assert(!state.oldTrial && !state.compass && state.relic);
        assert.deepEqual(state.lit,[state.face]);
        assert.equal(state.extra.length,0);
        await p.screenshot({path:file('battle.png')});
        fs.writeFileSync(file('sample.json'),JSON.stringify(state));
        await p.close();
    } finally {
        server.close();
    }
}
async function main() {
    const browser = await chromium.launch({ channel:'chrome', args:['--mute-audio'] });
    try {
        if (!process.argv.includes('--reuse')) await capture(browser);
        if (fs.existsSync(file('layout.html'))) await render(browser);
    } finally {
        await browser.close();
    }
}
main().catch(e=>{ console.error(e); process.exitCode=1; });
async function render(browser) {
    const html = fs.readFileSync(file('layout.html'),'utf8')
        .replace('{{SCENE}}',fs.readFileSync(file('battle.png')).toString('base64'))
        .replace('{{OPENING}}', fs.readFileSync(file('sample.json'),'utf8'));
    fs.writeFileSync(file('index.html'),html);
    const page = await browser.newPage({viewport});
    await page.goto(pathToFileURL(file('index.html')).href);
    const snap = async (selector,name) => {
        await page.evaluate(() => new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await page.locator(selector).screenshot({path:file(name+'.png')});
    };
    await snap('#grid','comparison');
    for (const mode of ['0','A','B','C']) {
        await page.keyboard.press(mode);
        await snap('#frame',mode === '0'?'original':mode);
    }
    await page.keyboard.press('Escape');
    await page.locator('#grid button').nth(4).click();
    assert.equal(await page.evaluate(()=>selected+index),'B1');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(()=>selected+index),'B2');
    await page.click('#frame');
    assert(await page.isVisible('#grid'));
    console.log('Ready',file('index.html'));
}
