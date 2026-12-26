if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Independent art-direction study. Only the isolated page swaps a still for the world.
// Run after build:web with --source to get a clean EF3 frame, then without flags after painting.
const path=require('node:path'), fs=require('node:fs'), {chromium}=require('playwright'), {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const output=__dirname;
const sourceOnly=process.argv.includes('--source');
const frames=['H1','H2','H3'];
async function capture() {
    const server=servePreview({port:0,directory:path.resolve('build/web-desktop'),label:'Ink study'});
    await once(server,'listening');
    let browser;
    try {
        browser=await chromium.launch({channel:'chrome'});
        const page=await browser.newPage({viewport:{width:1440,height:900}});
        await require('../battle-slate-fusion/wall-reference.cjs')(page);
        const errors=[];
        page.on('pageerror',e=>errors.push(String(e)));
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
        for(const id of frames) await page.route('**/ink-'+id+'.png',route=>route.fulfill({
            path:path.join(output,'ink-'+id+'.png'),contentType:'image/png',
        }));
        await page.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
        await page.waitForFunction(()=>{const s=globalThis.__emberUI?.snapshot();return s?.ready&&s.phase==='battle'&&!s.busy&&!s.handMotion?.dealing;});
        await page.evaluate(async ids=>{
            window.paintings={};
            for(const id of ids){
                const art=await new Promise((resolve,reject)=>cc.assetManager.loadRemote(location.origin+'/ink-'+id+'.png',(e,f)=>e?reject(e):resolve(f)));
                const t=new cc.Texture2D();t.image=art;
                const frame=new cc.SpriteFrame();frame.texture=t;
                window.paintings[id]=frame;
            }
            cc.game.pause();
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            d.renderer.shoulder.light.apply(d.renderer.shoulder.backdrop, 'room');
            window.battle=d.scene.screens.battle;
            window.stageNode=d.renderer.shoulder.stage;
            window.drawStill=()=>{cc.director.tick(0);cc.director.tick(0);return document.getElementById('GameCanvas').toDataURL('image/png').split(',')[1]};
        },sourceOnly?[]:frames);
        const save=(key,bytes)=>fs.writeFileSync(path.join(output,key+'.png'),Buffer.from(bytes,'base64'));
        save('00',await page.evaluate(()=>drawStill()));
        if(sourceOnly){
            save('ink-00',await page.evaluate(()=>{
                for(let root=stageNode;root.parent;root=root.parent){
                    for(const n of root.parent.children)if(n!==root&&!n.getComponent('cc.Camera'))n.active=false;
                }
                return drawStill();
            }));
        } else {
            await page.evaluate(()=>{
                const n=new cc.Node('ReviewStage');
                n.layer=battle.layer;n.parent=battle;
                const world=battle.getChildByName('World');
                n.setSiblingIndex(world.getSiblingIndex());
                world.active=false;
                n.addComponent('cc.UITransform').setContentSize(1440,900);
                window.plate=n.addComponent('cc.Sprite');
                plate.sizeMode=0;
            });
            for(const id of frames)save(id,await page.evaluate(id=>{
                plate.spriteFrame=paintings[id];
                plate.node.getComponent('cc.UITransform').setContentSize(1440,900);
                return drawStill();
            },id));
        }
        if(errors.length)throw Error(errors.slice(0,3).join(' '));
    } finally {await browser?.close();server.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1});
