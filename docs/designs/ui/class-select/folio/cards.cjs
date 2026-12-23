if (require.main === module) require("../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the project root with build/web-desktop available.
// Collect the four starter faces from Cocos in an isolated, save-disabled session.
const {chromium}=require('playwright');
const {servePreview}=require('../../../../../tools/serve-preview.cjs');
const {once}=require('node:events');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Starter cards'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1440,height:900}});
        await page.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
        await page.waitForFunction(()=>{
            const s=window.__emberUI?.snapshot();
            return s?.ready&&s.phase==='battle'&&!s.busy&&!s.handMotion?.dealing;
        });
        const cards=await page.evaluate(()=>{
            cc.game.pause();
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            const before=JSON.stringify(__survivalGame.exportState());
            const hand=['B1','B2','B3','B4'].map(code=>({id:code,kind:'suit_'+code.toLowerCase()}));
            const view=Object.create(d.game,{
                battle:{value:{...d.game.battle,hand}},cardBlocked:{value:()=>''}
            });
            d.hand.refresh(view,'',false,true,true);
            d.scene.hud.active=false;
            const screen=d.scene.screens.battle;
            const mount=new cc.Node('StarterPreview');
            mount.layer=screen.layer;mount.parent=screen;
            mount.addComponent('cc.UITransform').setContentSize(1440,900);
            const g=mount.addComponent('cc.Graphics');
            g.fillColor=new cc.Color(14,17,24);g.rect(-720,-450,1440,900);g.fill();
            const faces=hand.map(({id},i)=>{
                const card=d.hand.getCard(id),node=card.node;
                const {width,height}=node.getComponent('cc.UITransform').contentSize;
                const x=(i-1.5)*352;
                node.parent=mount;node.setScale(2,2,1);node.angle=0;node.setPosition(x,0);
                if(!card.hasDieDivider||!card.typeLabel.string||!card.effectLabel.string||card.blocked)
                    throw Error('Incomplete card '+id);
                return {id,clip:{x:720+x-width,y:450-height,width:2*width,height:2*height}};
            });
            cc.director.tick(0);cc.director.tick(0);
            if(before!==JSON.stringify(__survivalGame.exportState()))throw Error('Changed combat state');
            return faces;
        });
        assert.equal(cards.length,4);
        for(const {id,clip} of cards)
            await page.screenshot({path:path.join(__dirname,id+'.png'),clip});
    }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
