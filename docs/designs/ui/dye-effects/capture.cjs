// Capture native draw passes with a deterministic effect clock. Never interpolate screenshots.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'../../../..');
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const ink=process.argv.includes('--ink');
const file=n=>path.join(__dirname,ink?'ink':'',n),cfg=require(file('study.json'));
const url=fs.readFileSync(file('origin.txt'),'utf8')+'/dye.html?qa=1&save=on&v=A';
const fps=30, report={fps,errors:[],frames:{}};
async function draw(page,variant){
    const folder=file('frames/'+variant);
    fs.mkdirSync(folder,{recursive:true});
    const duration=cfg.styles[variant].duration;
    const total=Math.ceil(duration*fps);
    await page.evaluate(v=>dyeReview.seek(v,0),variant);
    await page.waitForTimeout(290);
    const from=await page.evaluate(()=>dyeReview.snapshot());
    assert.equal(from.from,'♠');assert.equal(from.to,'♥');
    const prefix=i=>String(i).padStart(3,'0');
    for(let index=0;index<=total;index++){
        const result=await page.evaluate(async ({variant,u})=>{
            window.dyeReview.seek(variant,u);
            const screen=cc.game.canvas;
            const cv=document.createElement('canvas');
            cv.width=516;cv.height=656;
            const ctx=cv.getContext('2d',{alpha:false});
            const capture=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
                ctx.drawImage(screen,591*screen.width/1440,558*screen.height/900,
                    258*screen.width/1440,328*screen.height/900,0,0,516,656);
                const a=ctx.getImageData(0,0,cv.width,cv.height).data;
                let energy=0;for(let j=0;j<a.length;j+=3072)energy+=a[j]+a[j+1]+a[j+2];
                resolve({pixels:cv.toDataURL('image/png').split(',')[1],energy});
            }));
            await new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_UPDATE,resolve));
            return capture();
        },{variant,u:index/total});
        assert(result.energy>3000,'empty canvas: '+result.energy);
        fs.writeFileSync(path.join(folder,prefix(index)+'.png'),Buffer.from(result.pixels,'base64'));
        if(index===Math.round(total*(ink?{O:.41,A:.35,B:.37,C:.60}:{A:.41,B:.52,C:.49})[variant])){
            await page.screenshot({path:file(variant+'-native.png')});
        }
        assert.deepEqual(report.errors,[]);
    }
    const after=await page.evaluate(()=>{dyeReview.finish();return dyeReview.snapshot()});
    assert.equal(after.saved,from.saved);
    await page.waitForTimeout(220);
    const unchanged=await page.evaluate(()=>[dyeReview.sample.card.dieSprite.spriteFrame.name,
        cc.director.getScene().getComponentInChildren('GameDirector').hand.locked,
        cc.director.getScene().getChildByName('ReviewInputGuard')?.activeInHierarchy||false]);
    assert.deepEqual(unchanged,['four_suit_die_♥',false,false]);
    report.frames[variant]={count:total+1,id:from.id,from:from.from,to:from.to,native:unchanged};
    console.log(variant,total+1,unchanged);
}
(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const p=await browser.newPage({viewport:{width:1440,height:900}});
        p.on('pageerror',e=>{console.error(e.stack?.slice(0,430));report.errors.push(e.message)});
        p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))});
        await p.goto(url);
        await p.waitForFunction(()=>window.dyeReview?.ready,null,{timeout:45000});
        await p.mouse.move(720,767);await p.waitForTimeout(310);
        await p.screenshot({path:file('before.png')});
        await p.mouse.click(720,767);await p.mouse.move(24,91);
        await p.waitForFunction(()=>dyeReview.sample&&!dyeReview.playing,null,{timeout:6500});
        await p.waitForTimeout(320);
        for(const v of Object.keys(cfg.styles)) if(cfg.styles[v].duration>0)await draw(p,v);
        await p.screenshot({path:file('after.png')});
        assert.deepEqual(report.errors,[]);report.ok=true;
    }finally{
        fs.writeFileSync(file('capture.json'),JSON.stringify(report,null,2));await browser.close();
    }
})().catch(e=>{console.error(e);process.exitCode=1});
