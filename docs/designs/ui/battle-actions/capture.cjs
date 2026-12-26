const {chromium, devices}=require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// After gameplay checks, enlarge the same four Cocos nodes for a neutral detail sheet.
async function specimens(page,keys) {
    await page.evaluate(()=>{
        cc.game.pause();
        const {controls,piles}=actionStudy, screen=controls.node;
        const plate=new cc.Node('StudyPaper');
        plate.layer=screen.layer;
        screen.addChild(plate);
        const g=plate.addComponent('cc.Graphics');
        g.fillColor=new cc.Color(21,27,39);
        g.rect(-740,-190,1480,380);
        g.fill();
        const nodes=[piles[0].stack.node.parent,piles[1].stack.node.parent,
            controls.flame.node.parent,controls.endTurn.node];
        // Match the original glyph density when showing the enlarged samples.
        window.specimenLabels=[...piles.flatMap(p=>[p.count,p.title]),
            controls.stamina,controls.maximum,controls.endTurn.caption].map(label=>{
            const box=label.node.getComponent('cc.UITransform');
            return {label,box};
        });
        nodes.forEach((n,i)=>{
            n.setSiblingIndex(screen.children.length-1);
            n.setPosition([-478,-175,127,470][i],0);
            n.setScale(1.8*n.scale.x,1.8*n.scale.y,1);
        });
    });
    for (const look of keys) {
        await page.evaluate(k=>{
            actionStudy.select(k);
            for (const s of window.specimenLabels) {
                const l=s.label;
                const saved=[l.fontSize,l.lineHeight,l.outlineWidth,l.shadowBlur,l.shadowOffset.clone(),s.box.width,s.box.height];
                s.saved=saved;
                s.box.setContentSize(saved[5]*2,saved[6]*2);
                l.node.setScale(.5,.5,1);
                l.fontSize*=2;
                l.lineHeight*=2;
                l.outlineWidth*=2;
                l.shadowBlur*=2;
                l.shadowOffset=saved[4].clone().multiplyScalar(2);
            }
            cc.director.tick(0);
            cc.director.tick(0);
        },look);
        await page.screenshot({path:path.join(__dirname,look+'-detail.png'),clip:{x:112,y:336,width:1270,height:228}});
        await page.evaluate(()=>{
            for(const {label:l,box,saved} of window.specimenLabels) {
                [l.fontSize,l.lineHeight,l.outlineWidth,l.shadowBlur,l.shadowOffset]=saved;
                box.setContentSize(saved[5],saved[6]);
                l.node.setScale(1,1,1);
            }
        });
    }
}

async function boards(browser,url) {
    const p=await browser.newPage({viewport:{width:1580,height:1200}});
    await p.goto(new URL('/compare',url).href);
    await p.addStyleTag({content:'header #sets,footer{display:none}'});
    await p.evaluate(async()=>{
        await Promise.all(Array.from(document.querySelectorAll('#sheet img'),img=>img.decode()));
        await document.fonts.ready;
    });
    for(const [i,name] of [[-1,'with-hand'],[-2,'comparison']]) {
        const height=await p.evaluate(index=>{
            choose(index);
            return Math.ceil(document.querySelector('#sheet').getBoundingClientRect().bottom+22);
        },i);
        await p.screenshot({path:path.join(__dirname,name+'.png'),clip:{x:0,y:0,width:1580,height}});
    }
    await p.close();
}

module.exports = async function capture(url) {
    const browser = await chromium.launch({channel:'chrome'});
    const checks=[], errors=[];
    try {
        for (const mobile of [false,true]) {
            const p=await browser.newPage(mobile ? {
                viewport:{width:844,height:390},isMobile:true,hasTouch:true,
                deviceScaleFactor:2,userAgent:devices['Pixel 5'].userAgent
            } : {viewport:{width:1440,height:900}});
            p.on('pageerror',e=>errors.push(e.message));
            p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
            p.setDefaultTimeout(35000);
            const idle=async()=>{
                await p.waitForFunction(()=>{
                    const s=globalThis.__emberUI?.snapshot();
                    return window.actionStudy && s?.ready && !s.busy && !s.handMotion?.dealing;
                });
                await p.waitForTimeout(300);
            };
            const ui=()=>p.evaluate(()=>__emberUI.snapshot());
            const state=()=>p.evaluate(()=>__survivalGame.exportState());
            const pos=async id=>{
                const hit=(await ui()).hits.find(v=>v.id===id&&v.enabled);
                assert.ok(hit,'Missing action '+id);
                const r=await p.locator('#GameCanvas').boundingBox(),k=Math.min(r.width/1440,r.height/900);
                return [r.x+r.width/2+(hit.x+hit.width/2-720)*k,r.y+r.height/2+(hit.y+hit.height/2-450)*k];
            };
            const click=async id=>{
                const xy=await pos(id);
                if (mobile)await p.touchscreen.tap(...xy);
                else await p.mouse.click(...xy);
                await idle();
            };
            const choose=async id=>{
                await p.evaluate(id=>actionStudy.select(id),id);
                await p.waitForTimeout(200);
            };
            const shoot=name=>p.screenshot({path:path.join(__dirname,name+'.png'),scale:'css'});
            await p.goto(url);
            await idle();
            const keys=await p.evaluate(()=>{actionStudy.nav.hidden=true;return actionStudy.keys});
            const compare=async mode=>{
                const baseline=await state();
                let anchors;
                for(const key of keys){
                    await choose(key);
                    const result=await p.evaluate(()=>{
                        const {controls,piles}=actionStudy;
                        const boxes=__emberUI.snapshot().hits.filter(h=>['draw-pile','discard-pile','end-turn'].includes(h.id));
                        const get=(n,name)=>n.getChildByName(name).getComponent('cc.Sprite');
                        const flame=get(controls.flame.node.parent,'StudyEnergy');
                        return {energy:controls.stamina.string,maximum:controls.maximum.string,
                            counts:piles.map(q=>q.count.string),boxes,turn:controls.endTurn.caption.string,
                            meter:flame.node.active?flame.spriteFrame.name:null,ash:flame.node.active&&flame.grayscale,
                            plaque:get(controls.endTurn.surface,'StudyTurn').node.active?
                                get(controls.endTurn.surface,'StudyTurn').spriteFrame.name:null,
                            leaves:piles.map(p=>p.stack.node.children.filter(n=>n.active&&n.name.startsWith('StudyStack'))
                                .map(n=>n.getComponent('cc.Sprite').spriteFrame.name))};
                    });
                    if(!anchors)anchors=result.boxes;
                    assert.deepEqual(result.boxes,anchors);
                    assert.equal(result.energy,String(baseline.battle.stamina));
                    assert.equal(result.maximum,'/'+baseline.battle.maxStamina);
                    assert.deepEqual(result.counts,[baseline.battle.draw.length,baseline.battle.discard.length].map(String));
                    const trial=key!=='original';
                    assert.equal(result.meter,trial?key+'-energy':null);
                    assert.equal(result.ash,trial&&baseline.battle.stamina===0);
                    assert.equal(result.plaque,trial?key+'-turn':null);
                    for(const [i,zone] of ['draw','discard'].entries()){
                        const height=trial?Math.min(3,Math.max(1,baseline.battle[zone].length)):0;
                        assert.deepEqual(result.leaves[i],Array(height).fill(key+'-'+zone));
                    }
                    assert.deepEqual(await state(),baseline);
                    checks.push({key,mode,...result});
                    await shoot(key+'-'+mode);
                }
                await choose('threshold');
                console.log(mode,baseline.battle.stamina,baseline.battle.draw.length,baseline.battle.discard.length);
            };
            await compare(mobile?'phone':'full');
            if (process.argv.includes('--detail')) {
                await specimens(p,keys);
                await p.close();
                return;
            }
            if (!mobile) {
                for(let i=0;i<3;i++){
                    const battle=(await state()).battle;
                    const card=battle.hand.find(c=>c.kind==='suit_b1')??battle.hand[0];
                    const where=()=>p.evaluate(id=>{
                        const d=cc.director.getScene().getComponentInChildren('GameDirector');
                        const t=d.hand.getCard(id).titleLabel.node.worldPosition;
                        return [t.x,900-t.y];
                    },card.id);
                    await p.mouse.move(...await where());
                    await p.waitForTimeout(460);
                    const [x,y]=await where();
                    await p.mouse.click(x,y-18);await idle();
                    if((await ui()).selectedCard)await click('enemy-target');
                    await p.mouse.move(7,12);await p.waitForTimeout(750);await idle();
                    assert.equal((await state()).battle.stamina,2-i);
                    if(i!==1)await compare(i===0?'spent':'empty');
                }
                await p.mouse.move(...await pos('end-turn'));
                await p.waitForTimeout(200);await shoot('threshold-hover');
                await p.mouse.down();await p.waitForTimeout(160);await shoot('threshold-pressed');
                await p.mouse.move(750,430);await p.mouse.up();await idle();
                assert.equal((await state()).battle.turn,1);
                await p.mouse.move(4,5);
            }
            for(const id of ['draw-pile','discard-pile']){
                await click(id);
                assert.equal((await ui()).overlay,id);
                await click('modal-close');
                assert.equal((await ui()).overlay,null);
            }
            await click('end-turn');
            await p.waitForTimeout(620);await idle();
            assert.equal((await state()).battle.turn,2);
            if(!mobile){
                await p.mouse.move(5,7);
                await compare('next');
                await p.reload();
                await idle();
                await p.evaluate(()=>actionStudy.nav.hidden=true);
                await specimens(p,keys);
            }
            await p.close();
        }
        await boards(browser,url);
        assert.deepEqual(errors,[]);
        fs.writeFileSync(path.join(__dirname,'checks.json'),JSON.stringify(checks,null,2)+'\n');
        console.log('Verified controls and anchors',checks.length);
    } catch (err) {
        console.error(errors,err);
        throw err;
    } finally {await browser.close()}
};
