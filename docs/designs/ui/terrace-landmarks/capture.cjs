// Independent Web Desktop review. Load a fixture into a new profile, swap only the landmark layers.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {chromium, devices} = require('playwright');
const {servePreview} = require('../../../../tools/serve-preview.cjs');
const load = require('../../../../tools/load-ts.cjs').createGameLoader();
const root = path.resolve(__dirname,'../../../..');
const game = key => load(path.join(root,'assets/game',key+'.ts'));
const {GameSession} = game('application/GameSession');
const {FOUR_SUIT_SCENARIO} = game('core/content/GameScenario');
const {FourSuitSaves} = game('infrastructure/FourSuitSaves');
const settings = require('./styles.json');
function fixture(revealed) {
    const session = new GameSession(17,undefined,FOUR_SUIT_SCENARIO);
    assert.ok(session.execute({type:'start',tier:'standard'}).ok);
    const data = session.game.exportState(), ext = data.extractionMap;
    if (revealed) ext.revealedSectors = ext.map.sectors.map(s=>s.id);
    const store = new Map();
    const saves = new FourSuitSaves({getItem:key=>store.get(key)??null,setItem:(k,v)=>store.set(k,v)});
    saves.save(data);
    assert.ok(saves.load().state);
    return {key:saves.key,text:store.get(saves.key)};
}
async function run(browser,url,views){
    const mobile=views.includes('phone');
    const page=await browser.newPage({
        viewport:mobile?{width:844,height:390}:{width:1440,height:900},
        isMobile: mobile, hasTouch:mobile, deviceScaleFactor:mobile?2:1,
        userAgent:mobile?devices['Pixel 5'].userAgent:undefined,
        reducedMotion:'reduce'
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,160));});
    try {
        await page.addInitScript(({key,text})=>localStorage.setItem(key,text),fixture(views.includes('clear')));
        await page.goto(url+'?qa=1');
        await page.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='map'&&
            window.cc?.director.getScene().getComponentsInChildren('ParchmentOnionMap').some(p=>
                p.node.activeInHierarchy && p.terrain?.getChildByName('Landmarks')?.children.length>0),null,{timeout:26000});
        await page.mouse.move(5,5);
        await page.waitForFunction(()=>!cc.director.getScene().getComponentInChildren('GameDirector').toastRoot?.active);
        for(const script of ['silver.js','preview.js']) await page.addScriptTag({path:path.join(__dirname,script)});
        const report=await page.evaluate(s=>installReview(s), settings);
        for(const view of views) {
            let before;
            for(const key of [...Object.keys(settings.styles),'fine']) {
                const after=await page.evaluate(({key,view})=>selectReview(key,view),{key,view});
                if(!before) before=after;
                else assert.deepEqual(after,before,view+' '+key+' scene changed');
                await page.screenshot({path:path.join(__dirname,key+'-'+view+'.png'),scale:'css'});
            }
            console.log(view,report.nodes,report.visible,'ok');
        }
        assert.deepEqual(errors,[]);
        return {views,...report,errors};
    } catch(error) {
        console.error(errors.slice(0,2));
        console.log(await page.evaluate(()=>[window.__emberUI?.snapshot()?.phase,window.cc?.director.getScene()?.getComponentsInChildren('ParchmentOnionMap').length]));
        throw error;
    } finally { await page.close(); }
}
async function main(){
    const files=new Map();
    for(const item of Object.values(settings.styles)) if (item.atlas) {
        const pathName=path.join(__dirname,item.atlas);
        assert.ok(fs.existsSync(pathName),pathName);
        files.set('/review/'+item.atlas,pathName);
    }
    const server=servePreview({directory:path.join(root,'build/web-desktop'),files,port:0,label:'星辉高台节点'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome'});
    try {
        const records=[];
        for(const group of [['near','field','wide'],['clear','summit'],['phone']]){
            records.push(await run(browser,'http://127.0.0.1:'+server.address().port+'/',group));
        }
        fs.writeFileSync(path.join(__dirname,'checks.json'),JSON.stringify(records,null,2));
    } finally {await browser.close(); server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
