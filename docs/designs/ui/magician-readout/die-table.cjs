const {pathToFileURL}=require('node:url');
const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {chromium}=require('playwright');
const {once}=require('node:events'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const {dir:out,captures,samples,initial,metal,matched,alloys}=require('./die-study.cjs');
for(const dir of [out,captures])fs.mkdirSync(dir,{recursive:true});
const file=f=>path.join(out,f);
const capture=f=>path.join(captures,f);
const viewport={width:1440,height:900};
const background=(id,i)=>capture((matched?'sample-'+id+'/':'')+'battle-'+i+'.jpg');
async function base(browser,id){
    const files=matched?require('./die-atlas.cjs').routes(id):undefined;
    const server=servePreview({port:0,directory:'build/web-desktop',label:'D4 study',files});
    await once(server,'listening');
    try{
        const p=await browser.newPage({viewport,deviceScaleFactor:2});
        await p.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
        await p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:50000});
        await p.waitForTimeout(730);
        const original=await p.evaluate(()=>__survivalGame.exportState());
        const metadata=[];
        for (let i=0;i<4;i++){
            const info=await p.evaluate(({i,metal,matched})=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const g=d.game, b=g.battle, layout=d.renderer.battleLayout;
                const face=['♠','♦','♣','♥'][i];
                const hand=['b3','b4','21','56','05','38'].map((s,i)=>({id:'study-'+i,kind:'suit_'+s}));
                const suit={...b.suit,face,lit:[face],pot:8,wagerSerial:1,ticket:{id:1,colors:['♠','♥'],entries:[{kind:'suit_59_plus',amount:5}],riders:[],rescues:0}};
                const view=Object.create(g,{battle:{value:{...b,hand,suit}}});
                // The native condition query reads the active battle. Expose the example
                // to it for this one synchronous paint, then restore the isolated fixture.
                const prev={suit:b.suit,hand:b.hand};
                try{
                    if(matched)Object.assign(b,{suit,hand});
                    d.hand.refresh(view,'',false,true,true);
                    layout.renderCombatants(view,false,true);
                    if(metal)layout.renderRelics(view,true);
                }finally{
                    if(matched)Object.assign(b,prev);
                }
                const slot=layout.relicBar.container.children[0];
                layout.magician.root.active=false;
                if(metal){
                    if(!slot.activeInHierarchy)throw Error('原遗物不可见');
                    const button=d.scene.screens.battle.getChildByName('end-turn').worldPosition;
                    return {face,button:{x:button.x,y:900-button.y}};
                }
                const relic={x:slot.worldPosition.x,y:900-slot.worldPosition.y};
                slot.active=false;
                return {face,relic};
            },{i,metal,matched});
            metadata.push(info);
            await p.waitForTimeout(380);
            await p.screenshot({path:background(id,i),quality:97,scale:'css'});
        }
        assert.deepEqual(original,await p.evaluate(()=>__survivalGame.exportState()));
        fs.writeFileSync(capture('sample.json'),JSON.stringify(metadata));
        console.log(metadata);
        await p.close();
    }finally{server.close();}
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
    try{
        if(matched&&!process.argv.includes('--reuse'))await require('./die-atlas.cjs').bake(browser);
        if(process.argv.includes('--tiles-only'))return;
        if(!process.argv.includes('--reuse') || process.argv.includes('--recapture')){
            if(matched){for(const [id] of samples)await base(browser,id)}
            else await base(browser);
        }
        if(fs.existsSync(path.join(__dirname,'die-table.html')))await render(browser);
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
async function render(b){
    const h=path.join(__dirname,'../hand-hd/d4/solid');
    const read=f=>fs.readFileSync(f,'utf8');
    const uri=f=>'data:image/'+(f.endsWith('jpg')?'jpeg':'png')+';base64,'+fs.readFileSync(f,'base64');
    const script=[path.join(__dirname,'../hand-suit/suit-divider.js'),path.join(h,'mesh.js'),path.join(h,'studio.js'),
        ...(metal?['die-alloy.js','die-field.js'].map(f=>path.join(__dirname,f)):[]),
        path.join(__dirname,'die-motion.js'),path.join(__dirname,'die-live.js')].map(read).join('\n');
    const buttons=samples.map(([key,label])=>'<button data-skin="'+key+'">'+label+'</button>').join('');
    const frames=id=>[0,1,2,3].map(n=>uri(background(id,n)));
    const images=matched?Object.fromEntries(samples.map(([id])=>[id,frames(id)])):frames();
    const {breathSeconds,risePercent,glowOpacity}=require('../../../../assets/config/presentation/battle-hud.json').magician;
    const html=read(path.join(__dirname,'die-table.html')).replace('{{LAYOUT}}',read(capture('sample.json')))
        .replace('{{MATERIALS}}',buttons).replace('{{INITIAL}}',String(initial))
        .replace('{{BATTLE}}',JSON.stringify(images))
        .replace('{{BREATH}}',JSON.stringify({breathSeconds,risePercent,glowOpacity,matched}))
        .replace('{{SCRIPTS}}',()=>script);
    fs.writeFileSync(file('index.html'),html);
    if(alloys){
        for(const [id] of samples){
            const live=html.replace('data-initial="'+initial+'"','data-initial="'+id+'"')
                .replace(/const battleFrames=.*?;\r?\n/,'const battleFrames={};\n');
            fs.writeFileSync(file('live-'+id+'.html'),live);
        }
    }
    if(process.argv.includes('--page-only'))return;
    const url=pathToFileURL(file('index.html')).href;
    const p=await b.newPage({viewport});
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
    await p.goto(url+'#record');
    await p.waitForFunction(()=>window.readyDie,null,{timeout:14000});
    async function snap(name){
        await p.waitForTimeout(100);
        await p.screenshot({path:file(name+'.png')});
    }
    for(const [i] of samples){
        await p.evaluate(({i,face})=>{recordDie.skin(i);recordDie.inspect(face)}, {i,face:matched?3:1});await snap('material-'+i);
        await p.evaluate(face=>recordDie.angle(face),matched?3:1);await snap('angle-'+i);
        await p.evaluate(()=>recordDie.hud());await snap('dock-'+i);
        await p.evaluate(()=>recordDie.unfold(1));await snap('open-'+i);
        if(alloys){
            await p.evaluate(t=>recordDie.charged(true,t),breathSeconds*1000*risePercent/100);
            await snap('lit-'+i);
            await p.evaluate(()=>recordDie.charged(false));
        }
    }
    await p.evaluate(i=>recordDie.skin(i),initial);
    if(matched){
        const peakTime=breathSeconds*1000*risePercent/100;
        await p.evaluate(t=>{recordDie.unfold(1);recordDie.charged(true,t)},peakTime);
        await snap('full-peak');
        await p.evaluate(()=>recordDie.charged(true,0));await snap('full-dim');
        await p.evaluate(()=>recordDie.charged(false));
    }
    for(const i of [1,0,2,3]){
        const id=await p.evaluate(i=>{recordDie.inspect(i);return recordDie.face()},i);
        assert.equal(i,id);await snap('side-'+i);
    }
    for (const v of [.68,1]){
        await p.evaluate(v=>recordDie.unfold(v),v);
        await snap(v===1?'net':'hinge');
    }
    await p.evaluate(()=>recordDie.hud());await snap('hud');
    await p.evaluate(()=>recordDie.roll(628,1));await snap('air');
    await p.evaluate(()=>recordDie.roll(2110,1));await snap('rest');
    await p.goto(url);await p.reload();
    await p.waitForFunction(()=>window.readyDie,null,{timeout:15000});
    await snap('studio');
    const die=p.locator(metal?'#gesture':'#die');
    const toggle=()=>metal?die.click({delay:35}):die.dblclick({delay:35});
    await toggle();
    await p.waitForTimeout(810);
    assert.equal(await p.getAttribute('#stage','data-mode'),'net');
    await toggle();
    await p.waitForTimeout(520);
    assert.equal(await p.getAttribute('#stage','data-mode'),'look');
    assert.deepEqual(errors,[]);
    console.log('All faces and fold gesture checked',url);
}
