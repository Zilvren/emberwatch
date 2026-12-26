const path=require('node:path');
const fs=require('node:fs');
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {record,finish}=require('../pine-wind/capture.cjs');
const settings=require('./landscapes.js');

async function checkAnchors(p,zone) {
    const stats=await p.evaluate(async zone=>{
        const g=pineStudy.stage,canvas=cc.game.canvas;
        g.layer.active=false;
        const preview=document.createElement('canvas');
        preview.width=canvas.width;preview.height=canvas.height;
        const ctx=preview.getContext('2d',{willReadFrequently:true});
        const shot=async sign=>{
            // Freeze light, mist and grass. Exercise only the isolated sprites.
            for(const part of g.canopy.parts)part.node.angle=sign*part.response*1.69-part.angle;
            await new Promise(resolve=>requestAnimationFrame(()=>cc.director.once('director_after_draw',()=>{
                ctx.drawImage(canvas,0,0);resolve();
            })));
            return ctx.getImageData(0,0,canvas.width,canvas.height).data;
        };
        const a=await shot(-1),b=await shot(1);
        const k=canvas.width/1440,scale=g.surface.width/1672;
        function changes(x,y,w,h){
            const x0=Math.round(k*(720+scale*(x-836))),y0=Math.round(k*(450+scale*(y-470.5)));
            let count=0;
            for(let i=y0;i<y0+h*k*scale;i++)for(let j=x0;j<x0+w*k*scale;j++){
                const idx=4*(i*canvas.width+j);
                if(a[idx]!==b[idx]||a[idx+1]!==b[idx+1]||a[idx+2]!==b[idx+2])count++;
            }
            return count;
        }
        return zone==='lake'?
            {shore:changes(428,446,188,70),cones:changes(1260,117,156,117),sky:changes(205,86,120,68),
             needles:changes(721,105,203,133),reeds:changes(108,475,141,173)}:
            {stone:changes(241,184,157,80),ridge:changes(939,231,358,109),sky:changes(1010,96,128,88),
             tuft:changes(466,373,234,116),vine:changes(659,110,162,161)};
    },zone);
    console.log(zone,stats);
    const values=Object.values(stats);
    assert.deepEqual(values.slice(0,3),[0,0,0]);
    assert.ok(values.slice(3).every(n=>n>400));
    return stats;
}

module.exports=async url=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11',
        '--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
    const report={fps:30,scenes:{},errors:[]};
    try{
        const ready=async p=>{
            p.on('pageerror',e=>report.errors.push(String(e)));
            p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,180))});
            await p.goto(url);
            await p.waitForFunction(()=>{
                const ui=window.__emberUI?.snapshot();
                return window.pineStudy?.stage&&ui?.ready&&!ui.busy&&!ui.handMotion?.dealing;
            },null,{timeout:35000});
        };
        const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
        await ready(p);
        await p.waitForTimeout(260);
        const state=()=>p.evaluate(()=>__survivalGame.exportState());
        const initial=await state();
        const shoot=async name=>{
            await p.waitForTimeout(170);
            await p.screenshot({path:path.join(__dirname,name+'.png')});
        };
        for(const [zone,config] of Object.entries(settings)){
            await p.evaluate(zone=>{
                const s=pineStudy;
                s.controls.hidden=true;s.select(zone);s.select('still');s.seek(0);
            },zone);
            await shoot(zone+'-original');
            await p.evaluate(()=>{pineStudy.select('breeze');pineStudy.seek(2.4)});
            await shoot(zone);
            assert.deepEqual(await state(),initial);
            assert.equal(await p.evaluate(()=>pineStudy.stage.frame.name),config.name);
            const take=report.scenes[zone]={};
            await p.evaluate(()=>pineStudy.scenic(true));
            await shoot(zone+'-landscape');
            take.anchors=await checkAnchors(p,zone);
            await p.evaluate(()=>pineStudy.seek(.7));
            if(!process.argv.includes('--shots')){
                await record(p,zone+'-landscape',360);
                take.landscape=await finish(p,zone+'-landscape',__dirname);
            }
            await p.evaluate(()=>pineStudy.scenic(false));
            if(!process.argv.includes('--shots')){
                await record(p,zone,720);
                take.battle=await finish(p,zone,__dirname);
                assert.equal(take.battle.passes.length,2);
            }
            assert.deepEqual(await state(),initial);
        }
        await p.emulateMedia({reducedMotion:'reduce'});
        await p.waitForFunction(()=>!pineStudy.stage.layer.active&&pineStudy.stage.room.enabled);
        report.reduced=true;
        await p.close();
        const phone=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,
            reducedMotion:'no-preference',userAgent:devices['Pixel 5'].userAgent});
        await ready(phone);
        for(const zone of ['lake','cliff']){
            await phone.locator('[data-zone="'+zone+'"]').tap();
            await phone.waitForFunction(key=>pineStudy.stage.frame.name===key,settings[zone].name);
            await phone.getByText('只看场景').tap();
            await phone.getByText('返回战斗').tap();
            await phone.getByText('收起 H').tap();
            await phone.waitForTimeout(175);
            await phone.screenshot({path:path.join(__dirname,zone+'-phone.png'),scale:'css'});
            await phone.touchscreen.tap(420,12);
        }
        report.touch=true;
        await phone.close();
        assert.deepEqual(report.errors,[]);
        if(!process.argv.includes('--shots'))fs.writeFileSync(path.join(__dirname,'checks.json'),JSON.stringify(report,null,2)+'\n');
        console.log('Verified both environments.');
    }finally{await browser.close()}
};
