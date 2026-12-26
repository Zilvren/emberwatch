if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the project root after npm run build:web, in an isolated session.
// Keep the real Cocos hand, HUD, casts, contact shadows and formation.
// The M3 plate has its own painted illumination; EF3's wall and torch shader stays off.
const {chromium} = require('playwright');
const {once} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const {servePreview} = require('../../../../tools/serve-preview.cjs');

const plates = ['M3A', 'M3B', 'M3C', 'M3D'];
async function setup(names) {
    const d = cc.director.getScene().getComponentInChildren('GameDirector');
    const battle = d.renderer.shoulder;
    const frames = {};
    for (const name of names) {
        const image = await new Promise((resolve,reject) => {
            cc.assetManager.loadRemote(location.origin+'/'+name+'.png',(err,data)=>err?reject(err):resolve(data));
        });
        const texture = new cc.Texture2D();
        texture.image = image;
        const frame = new cc.SpriteFrame();
        frame.texture = texture;
        frames[name] = frame;
    }
    cc.game.pause();
    const backdrop = battle.backdrop;
    battle.light.apply(backdrop, 'room');
    const original = backdrop.spriteFrame;
    const illumination = backdrop.customMaterial;
    const actors = [battle.hero, ...d.renderer.opponents];
    const anchors = () => JSON.stringify(actors.map(a => [
        a.node.worldPosition, a.node.getChildByName('Clay').getComponent('cc.Sprite').spriteFrame.name,
        a.node.getChildByName('VitalsAnchor').worldPosition
    ]));
    const start = anchors();
    window.capturePlate = name => {
        const view = frames[name] || original;
        backdrop.spriteFrame = view;
        backdrop.customMaterial = frames[name] ? null : illumination;
        const {width,height,portrait} = battle.currentWindow;
        const aspect = view.originalSize.width / view.originalSize.height;
        const rise = height * .12 * portrait;
        const h = Math.max(height + 12 + rise,(width + 16) / aspect);
        backdrop.node.getComponent('cc.UITransform').setContentSize(h*aspect,h);
        cc.director.tick(0);
        cc.director.tick(0);
        if (anchors() !== start || backdrop.spriteFrame !== view) throw Error('Unexpected formation or backdrop change');
        return document.getElementById('GameCanvas').toDataURL('image/png').split(',')[1];
    };
    return actors.length;
}
async function capture(browser,base,kind,width,height,enemy){
    const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:1});
    await require('../battle-slate-fusion/wall-reference.cjs')(page);
    const errors = [];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if (m.type()==='error')errors.push(m.text().slice(0,240))});
    for(const name of plates) {
        await page.route('**/'+name+'.png',r=>r.fulfill({path:path.join(__dirname,name+'.png'),contentType:'image/png'}));
    }
    try {
        await page.goto(base+'/?seed=17&save=off&preview=encounter&enemy='+enemy);
        await page.waitForFunction(()=>{
            const s=globalThis.__emberUI?.snapshot();
            return s?.ready && s.phase==='battle' && !s.busy && !s.handMotion?.dealing;
        });
        const count = await page.evaluate(setup,plates);
        if(count!==(kind==='boss'?2:3))throw Error('Unexpected actor count: '+count);
        for (const name of ['EF3',...plates]) {
            const shot = await page.evaluate(id=>window.capturePlate(id),name);
            fs.writeFileSync(path.join(__dirname,name+'-'+kind+'.png'),Buffer.from(shot,'base64'));
        }
        if(errors.length) throw Error(errors.slice(0,3).join('\n'));
        console.log(kind, width, height, count, 'actors OK');
    } finally {await page.close()}
}
async function main(){
    const server=servePreview({directory:'build/web-desktop', port:0, label:'M3'});
    let browser;
    try{
        await once(server,'listening');
        const url='http://127.0.0.1:'+server.address().port;
        browser=await chromium.launch({channel:'chrome'});
        const duo='s01&partner=s02';
        const cases=[['battle',1440,900,duo],['boss',1440,900,'b05'],['phone',390,844,duo]];
        const requested=process.argv.slice(2);
        await Promise.all(cases.filter(([kind])=>!requested.length||requested.includes(kind))
            .map(args=>capture(browser,url,...args)));
    }finally{await browser?.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
