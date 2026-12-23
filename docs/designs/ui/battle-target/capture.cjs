if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// From repository root after build:web. Only an isolated review session is affected.
const {chromium}=require('playwright');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const {once}=require('node:events');
const fs=require('node:fs'), path=require('node:path');
const assert=require('node:assert/strict');
const nine=['B1','B3','01','59','03','04','05','19','B2'];
const full=['B1','B3','01','03','04','05','19','59','16','35'];
const out=path.join(__dirname,'view');
async function setup(files){
  cc.game.pause();
  const d=cc.director.getScene().getComponentInChildren('GameDirector');
  const screen=d.scene.screens.battle,world=screen.getChildByName('World');
  const overlay=new cc.Node('PaintStudy');
  overlay.layer=screen.layer;overlay.parent=screen;
  overlay.setSiblingIndex(world.getSiblingIndex()+1);
  const ui=overlay.addComponent('cc.UITransform');
  const sprite=overlay.addComponent('cc.Sprite');sprite.sizeMode=0;
  const rail=d.scene.hud.getChildByName('BattleRail');
  const {width,height}=rail.getComponent('cc.UITransform').contentSize;
  const custom=new cc.Node('ReviewRail');
  custom.layer=rail.layer;custom.parent=rail.parent;custom.setSiblingIndex(rail.getSiblingIndex()+1);
  custom.addComponent('cc.UITransform').setContentSize(width,height);
  const g=custom.addComponent('cc.Graphics');
  const frames={};
  for(const f of files){
    const image=await new Promise((resolve,reject)=>cc.assetManager.loadRemote(
        location.origin+'/paint/'+f+'.png',(err,p)=>err?reject(err):resolve(p)));
    const t=new cc.Texture2D();t.setMipFilter(cc.Texture2D.Filter.LINEAR);t.image=image;
    const frame=new cc.SpriteFrame();frame.texture=t;frame.packable=false;
    frames[f]=frame;
  }
  window.review={d,world,overlay,sprite,ui,rail,custom,g,width,height,frames,state:JSON.stringify(__survivalGame.exportState())};
  return {width,height,canvas:[GameCanvas.width,GameCanvas.height],
    frames:Object.values(frames).map(f=>[f.width,f.height])};
}
function frame({key,bar,cards,focus,mobile}){
  const {d,world,overlay,sprite,ui,rail,custom,g,width,height,frames,state}=review;
  d.hand.updatePointerHover(null);
  const hand=cards ? cards.map((c,i)=>({id:'sample-'+i,kind:'suit_'+c.toLowerCase()})) : d.game.battle.hand;
  // The opening hand retains the actual deal and availability. Fixture IDs are
  // not in the live battle, so compare their faces in a pinned playable state.
  if(cards){
    const view=Object.create(d.game,{
      battle:{value:{...d.game.battle,hand}},
      cardBlocked:{value:()=>''}
    });
    d.hand.refresh(view,'',false,true,true);
  }
  const entries=hand.map(e=>d.hand.getCard(e.id));
  if(cards&&entries.some(c=>c.blocked))throw Error('Unexpected dimmed card');
  if(focus){
    const point=entries[5].titleLabel.node.worldPosition;
    d.hand.updatePointerHover(new cc.Vec2(point.x,point.y));
    if(d.hand.hoveredId!==hand[5].id)throw Error('Missing raised card');
  }
  const plain=key==='00';
  world.active=plain;overlay.active=!plain;
  if(!plain){
    sprite.spriteFrame=frames[key];
    const stageHeight=width*GameCanvas.height/GameCanvas.width;
    if(Math.abs(stageHeight-900)>1)throw Error('Unexpected viewport scale');
    ui.setContentSize(width,stageHeight);
  }
  // Preserve A independently of the live rail, which now uses B.
  rail.active=false;custom.active=true;
  g.clear();
  const left=-width/2, top=height/2,h=mobile?78:62;
  if(bar==='bar'){
    const bottom=top-h;
    const band=(y,size,...rgba)=>{
      g.fillColor=new cc.Color(...rgba);g.rect(left,y,width,size);g.fill();
    };
    band(bottom-4,5,5,6,10,76);
    band(bottom,h,23,23,29,237);
    band(top-1.5,1.5,150,121,89,137);
    band(bottom+1,1,179,141,95,208);
    band(bottom+4,1,132,104,81,84);
  }
  if(bar==='fade'){
    const steps=72;
    for(let i=0;i<steps;i++){
      const t=i/steps;
      g.fillColor=new cc.Color(8,12,23,Math.round(208*(1-t)**1.4));
      g.rect(left,top-(i+1)*h*1.6/steps,width,h*1.6/steps+.12);g.fill();
    }
  }
  if(bar==='split'){
    const w=mobile?398:338;
    g.fillColor=new cc.Color(14,17,29,203);
    g.roundRect(width/2-w,top-h+4,w+12,h+8,10);g.fill();
    g.strokeColor=new cc.Color(198,171,128,150);g.lineWidth=1;
    g.moveTo(width/2-w+11,top-h+4);g.lineTo(width/2,top-h+4);g.stroke();
  }
  cc.director.tick(0);cc.director.tick(0);
  if(state!==JSON.stringify(__survivalGame.exportState()))throw Error('Game state changed');
  const data=GameCanvas.toDataURL('image/jpeg',0.98).split(',')[1];
  return {data,labels:entries.map(c=>[c.titleLabel.string,c.typeLabel.string,c.effectLabel.string,c.descriptionLabel.string])};
}
async function run(){
  const server=servePreview({directory:'build/web-desktop',port:0,label:'Battle target'});
  let browser;
  try{
    await once(server,'listening');
    browser=await chromium.launch({channel:'chrome'});
    fs.mkdirSync(out,{recursive:true});
    for(const mobile of [false,true]){
      const prefix=mobile?'mobile-':'';
      const files=mobile?['04','aim']:['01','02','03','04'];
      const viewport=mobile?{width:844,height:390}:{width:1440,height:900};
      const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
      for(const key of files)await page.route('**/paint/'+key+'.png',r=>r.fulfill({
        path:path.join(__dirname,'art',prefix+key+'.png'),contentType:'image/png'}));
      await page.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
      await page.waitForFunction(()=>{const s=window.__emberUI?.snapshot();return s?.ready&&s.phase==='battle'&&!s.busy&&!s.handMotion?.dealing});
      console.log(await page.evaluate(setup,files));
      const refs={};
      for(const pose of ['deal','rest','full','focus']){
        for(const key of ['00',...files]){
          for(const bar of ['bar','fade','split']){
            const cards=pose==='deal'?null:pose==='rest'?nine:full;
            const {data,labels}=await page.evaluate(frame,{key,bar,mobile,cards,focus:pose==='focus'});
            if(!refs[pose])refs[pose]=labels;
            assert.deepEqual(labels,refs[pose]);
            fs.writeFileSync(path.join(out,prefix+[key,bar,pose].join('-')+'.jpg'),Buffer.from(data,'base64'));
          }
        }
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser?.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
