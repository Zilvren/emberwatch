if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// From the project root after build:web. Playwright's fresh contexts have no player save.
const {chromium}=require('playwright');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const {once}=require('node:events');
const fs=require('node:fs'), path=require('node:path');
const out=(file)=>path.join(__dirname,file);
async function scene(page){
    await page.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren(cc.Label).some(l=>l.string==='进入迷宫' && l.node.activeInHierarchy));
    await page.waitForTimeout(500);
    return page.evaluate(()=>{
        const byName=(n,name)=>n.name===name?n:n.children.map(c=>byName(c,name)).find(Boolean);
        const root=cc.director.getScene();
        const control=byName(root,'CampControls'), header=byName(root,'CampHeader');
        const frame=control.parent.getComponent('cc.UITransform');
        const rect=n=>{const t=n.getComponent('cc.UITransform'), p=frame.convertToNodeSpaceAR(n.worldPosition);
            return [p.x/frame.width+.5,.5-p.y/frame.height,t.width*n.scale.x/frame.width,t.height*n.scale.y/frame.height].map(n=>+n.toFixed(5))};
        if(!control.activeInHierarchy || !header.activeInHierarchy)throw Error('Expected gate camp');
        const stations=control.children.map(n=>{const label=n.components.find(c=>c.caption?.string)?.caption;return {id:n.name,label:label.string,hit:rect(n),badge:rect(label.node.parent)}});
        const stats=['Day','Supplies','Clears'].map(key=>header.getChildByName(key).getComponent('cc.Label').string);
        window.reviewCamp={control,header};
        cc.game.pause();
        return {stations,stats};
    })
}
async function capture(){
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Camp review'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const source={};
        for(const [name,width,height] of [['desk',1440,900],['phone',844,390]]){
            const page=await browser.newPage({viewport:{width,height},isMobile:name==='phone',hasTouch:name==='phone'});
            await page.goto('http://127.0.0.1:'+server.address().port+'/');
            const state=await scene(page);
            if(state.stations.length!==5)throw Error('Camp controls changed');
            source[name]={width,height,...state};
            await page.screenshot({path:out(name+'-00.jpg'),quality:96});
            await page.evaluate(()=>{
                for(const button of reviewCamp.control.children)
                    button.components.find(c=>c.caption?.string).caption.node.parent.active=false;
                reviewCamp.control.active=reviewCamp.header.active=false;
                cc.director.tick(0);cc.director.tick(0);
            });
            await page.screenshot({path:out(name+'-world.jpg'),quality:97});
            await page.close();
        }
        fs.writeFileSync(out('layout.js'),'const layouts = '+JSON.stringify(source,null,2)+';\n');
    }finally{await browser.close();server.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1});
