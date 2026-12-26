if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the root after build:web. Only the ephemeral page uses the review textures and hand fixtures.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {once} = require('node:events');
const assert = require('node:assert/strict');
const {servePreview} = require('../../../../tools/serve-preview.cjs');
const codes = ['B1','B2','56'];
const recipe = {B1:'B', B2:'C', '56':'B'};
const kinds = {
    sheet:codes, ready:codes, locked:codes,
    hand:['B2','B1','56','B1','B2','56'],
    repeat:['B2','B1','B1','B1','B1','56'],
    shields:['B1','B2','B2','B2','B2','56'],
    inks:['B1','56','56','56','56','B2'],
    full:['B1','B2','56','B1','B2','56','B2','B1','56','B1'],
};
kinds.focus=kinds.hand;
async function prepare({files,mipmaps}) {
    const d=cc.director.getScene().getComponentInChildren('GameDirector');
    window.deckReview={d,frames:{},original:JSON.stringify(__survivalGame.exportState())};
    for(const file of files){
        const image=await new Promise((resolve,reject)=>{
            cc.assetManager.loadRemote(location.origin+'/pilot/'+file+'.png',(err,p)=>err?reject(err):resolve(p));
        });
        const texture=new cc.Texture2D();
        if(mipmaps)texture.setMipFilter(cc.Texture2D.Filter.LINEAR);
        texture.image=image;
        if(mipmaps && texture.getGFXTexture().levelCount<2)throw Error('Missing mipmaps for '+file);
        const frame=new cc.SpriteFrame();
        frame.texture=texture;
        frame.packable=false;
        frame.name=file;
        deckReview.frames[file]=frame;
    }
    cc.game.pause();
}

// The game still composes every label, curtain, cost, die and border. Only the sample hand and
// availability/trigger flags are isolated fixtures. Nothing is added to the game deck or save.
function render({cards,artKeys,phase,mat,focus,printed,atlas}){
    const {d,frames}=deckReview;
    const hand=cards.map((code,i)=>({id:'pilot-'+i,kind:'suit_'+code.toLowerCase()}));
    const battle=d.game.battle;
    const blocked=phase==='locked', ready=phase==='ready';
    const view=Object.create(d.game,{
        battle:{value:{...battle,hand,stamina:blocked?0:battle.stamina}},
        cardBlocked:{value:()=>blocked?'体力不足':''},
        suitPreview:{value:(card,slot)=>{
            if (printed) return undefined;
            const p=d.game.suitPreview(card,slot);
            if(!p || card.kind!=='suit_56')return p;
            return {...p,onSuit:ready,onSuitEffect:ready};
        }}
    });
    d.hand.updatePointerHover(null);
    d.hand.refresh(view,'',false,true,true);
    const entries=hand.map(entry=>d.hand.getCard(entry.id));
    const details=[];
    for(const [i,c] of entries.entries()){
        const art=c.artwork;
        if(artKeys?.[cards[i]]){
            const frame=frames[artKeys[cards[i]]];
            if(!frame)throw Error('Missing '+artKeys[cards[i]]);
            art.spriteFrame=frame;
            c.finishIllustration(art,frame);
        }else if(Object.values(frames).includes(art.spriteFrame))throw Error('Original art not restored');
        if(atlas){
            const code=cards[i], sheet=atlas.sheets.find(s=>s.codes.includes(code));
            const source=cc.resources.get(atlas.directory+'/'+sheet.name+'/spriteFrame',cc.SpriteFrame);
            const cell=sheet.targetSize/sheet.grid, slot=sheet.codes.indexOf(code), g=atlas.gutter;
            const frame=art.spriteFrame, rect=frame?.rect;
            if(!source || frame?.texture!==source.texture || source.originalSize.width!==sheet.targetSize ||
               rect.x!==slot%sheet.grid*cell+g || rect.y!==Math.floor(slot/sheet.grid)*cell+g ||
               rect.width!==cell-2*g || rect.height!==cell-2*g || frame.texture.getGFXTexture().levelCount<2)
                throw Error('Incorrect native tile '+code+' on '+sheet.name);
        }
        if(!art.customMaterial || !c.titleLabel.string || !c.effectLabel.string || !c.typeLabel.string ||
           !c.hasDieDivider || !!c.blocked!==blocked)throw Error('Missing part on '+c.titleLabel.string);
        if(!printed && cards[i]==='56' && c.conditionState!==(ready?'ready':'unmet'))throw Error('Wrong ink state '+c.conditionState);
        details.push([c.titleLabel.string,c.typeLabel.string,c.effectLabel.string,c.descriptionLabel.string,c.conditionState]);
    }
    const undo=[];
    if(focus!==undefined){
        const p=entries[focus].titleLabel.node.worldPosition;
        d.hand.updatePointerHover(new cc.Vec2(p.x,p.y));
        if(d.hand.hoveredId!==hand[focus].id)throw Error('Hover missed');
    }
    if(mat){
        const screen=d.scene.screens.battle;
        const desk=new cc.Node('ReviewDesk');
        desk.layer=screen.layer;desk.parent=screen;
        desk.addComponent('cc.UITransform').setContentSize(1440,900);
        const bg=desk.addComponent('cc.Graphics');
        bg.fillColor=new cc.Color(18,21,30,255);
        bg.rect(-720,-450,1440,900);bg.fill();
        const hud=d.scene.hud,prev=hud.active;
        hud.active=false;
        for(const [i,c] of entries.entries()){
            const n=c.node, old=n.parent, scale=n.scale.clone(), pos=n.position.clone(), angle=n.angle;
            n.parent=desk;n.setScale(2.30,2.30,1);n.angle=0;
            n.setPosition((i-1)*456,0);
            undo.push(()=>{n.parent=old;n.angle=angle;n.setPosition(pos);n.setScale(scale)});
        }
        undo.push(()=>{hud.active=prev;desk.removeFromParent();desk.destroy()});
    }
    cc.director.tick(0);cc.director.tick(0);
    const canvas=document.getElementById('GameCanvas');
    const data=canvas.toDataURL(mat?'image/png':'image/jpeg',.966).split(',')[1];
    for(const fn of undo)fn();
    if(JSON.stringify(__survivalGame.exportState())!==deckReview.original)throw Error('Fixture leaked');
    return {data,details,ext:mat?'png':'jpg'};
}
async function capture(directory,variants,artKey,{
    mipmaps=false,folder='view',hands=kinds,desk=['sheet','ready','locked'],hover={focus:2},
    artDirectory=path.join(directory,'art'),printedDesk=false,atlas=null,
    viewport={width:1440,height:900},mobile=false
}={}){
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Illustration review'});
    let browser;
    try{
        await once(server,'listening');
        browser=await chromium.launch({channel:'chrome'});
        const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
        const errors=[];
        page.on('pageerror',e=>errors.push(String(e)));
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
        const artCodes=[...new Set(Object.values(hands).flat())];
        const sets=variants.map(version=>{
            const keys=artCodes.map(c=>[c,artKey(c,version)]).filter(([,key])=>key);
            return {version,artKeys:keys.every(([,key])=>!key)?null:Object.fromEntries(keys)};
        });
        const files=[...new Set(sets.flatMap(s=>Object.values(s.artKeys??{})))];
        for(const file of files)await page.route('**/pilot/'+file+'.png',r=>r.fulfill({
            path:path.join(artDirectory,file+'.png'),contentType:'image/png'
        }));
        await page.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
        await page.waitForFunction(()=>{
            const s=window.__emberUI?.snapshot();
            return s?.ready&&s.phase==='battle'&&!s.busy&&!s.handMotion?.dealing;
        });
        await page.evaluate(prepare,{files,mipmaps});
        const out=path.join(directory,folder);
        fs.mkdirSync(out,{recursive:true});
        for(const [phase,cards] of Object.entries(hands)){
            let ref;
            for(const {version,artKeys} of sets){
                const {data,details,ext}=await page.evaluate(render,{
                    cards,artKeys,phase,mat:desk.includes(phase),focus:hover[phase],printed:printedDesk && desk.includes(phase),atlas
                });
                if(!ref)ref=details;
                assert.deepEqual(details,ref);
                fs.writeFileSync(path.join(out,version+'-'+phase+'.'+ext),Buffer.from(data,'base64'));
            }
            console.log(phase,ref.length,ref.length===3?ref.map(a=>a.join(' / ')).join(' | '):'');
        }
        assert.deepEqual(errors,[]);
    } finally {
        await browser?.close();server.close();
    }
}
module.exports={capture};
if(require.main===module){
    const variants=process.argv.length>2?process.argv.slice(2):['00','A','B','C','mix'];
    capture(__dirname,variants,(card,v)=>v==='00'?null:card+'-'+(v==='mix'?recipe[card]:v))
        .catch(e=>{console.error(e);process.exitCode=1});
}
