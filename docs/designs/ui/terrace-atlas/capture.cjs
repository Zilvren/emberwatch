// Static art proof inside the existing Pink/Cocos encounter preview. No game files are replaced.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium, devices } = require('playwright');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { scenes, originals } = require('./atlas.json');
const root = path.resolve(__dirname, '../../../..');
const files = new Map();
for (const [id, name] of Object.entries(scenes)) {
    const file = originals[id] ? path.join(root, 'assets/resources/art/shoulder', originals[id]+'.png')
        : path.join(__dirname, name+'.png');
    assert(fs.existsSync(file), file);
    files.set('/review/'+id+'.png', file);
}

async function sample(browser, url, mode, width, height) {
    const mobile = mode === 'phone';
    const page = await browser.newPage({
        viewport: {width, height}, deviceScaleFactor: mobile ? 2 : 1,
        isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
        userAgent: mobile ? devices['Pixel 5'].userAgent : undefined
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text().slice(0,200)); });
    try {
        const boss = mode === 'boss';
        await page.goto(url+'?seed=17&save=off&preview=encounter&enemy='+(boss?'b05':'s01&partner=s02'));
        await page.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
        }, null, {timeout:45000});
        await page.mouse.move(3,3);
        const start = await page.evaluate(async keys => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const actors = [d.renderer.shoulder.hero,...d.renderer.opponents];
            const frames = {};
            await Promise.all(keys.map(key => new Promise((resolve,reject) => {
                cc.assetManager.loadRemote(location.origin+'/review/'+key+'.png', (error, img) => {
                    if (error) return reject(error);
                    const tex = new cc.Texture2D();
                    tex.image = img;
                    const frame = new cc.SpriteFrame();
                    frame.texture = tex;
                    frames[key] = frame.addRef();
                    resolve();
                });
            })));
            const stage = d.renderer.shoulder;
            const sprite = stage.backdrop;
            const snapshot = () => JSON.stringify({
                state: __survivalGame.exportState(),
                actors: actors.map(a=>[a.node.worldPosition,...['VitalsAnchor','IntentAnchor','TargetBounds'].map(
                    k=>a.node.getChildByName(k).worldPosition)]),
                hand: d.hand.entries().map(c=>[c.cardId,c.node.worldPosition,c.node.angle])
            });
            cc.game.pause();
            d.renderer.breeze?.clear();
            window.previewPlate = key => {
                sprite.spriteFrame = frames[key];
                sprite.enabled = true;
                stage.fit(stage.currentWindow);
                cc.director.tick(0);
                cc.director.tick(0);
                if (sprite.spriteFrame !== frames[key] || !sprite.enabled) throw Error('Missing terrain '+key);
                return snapshot();
            };
            return {actors:actors.length, initial: snapshot()};
        }, Object.keys(scenes));
        assert.equal(start.actors,boss?2:3);
        for (const key of Object.keys(scenes)) {
            const after = await page.evaluate(k=>window.previewPlate(k),key);
            assert.equal(after,start.initial,mode+' '+key+' changed game state or layout');
            await page.screenshot({path:path.join(__dirname,key+'-'+mode+'.jpg'),quality:95,scale:'css'});
        }
        assert.deepEqual(errors,[]);
        console.log(mode,width,height, Object.keys(scenes).length,'stable');
        return {mode,width,height,actors:start.actors,scenes:Object.keys(scenes),anchorsAndStateUnchanged:true};
    } catch (err) {
        console.error(errors.slice(0,3));
        throw err;
    } finally { await page.close(); }
}

async function main(){
    const server = servePreview({directory:path.join(root,'build/web-desktop'),files,port:0,label:'高台取景'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome'});
    try {
        const results=[];
        for (const args of [['duo',1440,900],['boss',1440,900],['phone',844,390]])
            results.push(await sample(browser,'http://127.0.0.1:'+server.address().port+'/',...args));
        fs.writeFileSync(path.join(__dirname,'shots.json'),JSON.stringify(results,null,2));
    } finally { await browser.close(); server.close(); }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
