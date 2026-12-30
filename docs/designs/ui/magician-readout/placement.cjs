const {runReview}=require('../../../../tools/stage-art-review.cjs');
if(require.main===module)runReview(__filename);
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const {fixture}=require('./hand-status.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=f=>path.join(__dirname,'placement',f);
const plates=['normal','ten','hover'];
const viewport={width:1440,height:900};
async function capture(b){
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Unmodified combat build'});
    await once(server,'listening');
    try{
        const p=await b.newPage({viewport,deviceScaleFactor:2});
        await p.addInitScript(entries=>entries.forEach(([k,v])=>localStorage.setItem(k,v)),fixture());
        await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&save=on');
        await p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:50000});
        await p.waitForTimeout(600);
        const save=()=>p.evaluate(()=>__survivalGame.exportState());
        const before=await save();
        console.log('Dice',before.battle.suit.face,before.battle.suit.lit);
        await p.screenshot({path:file('original.png'),scale:'css'});
        const meta=[];
        for(const plate of plates){
            if(plate==='ten')await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const g=d.game, b=g.battle, all=[...b.hand,...b.draw,...b.discard];
                d.hand.refresh(Object.create(g,{battle:{value:{...b,hand:all.slice(0,10),draw:all.slice(10)}}}),'',false,true,true);
                const root=d.scene.screens.battle;
                d.renderer.text(root,{'drawPile/text0':all.length-10});
                root.getChildByName('drawPile').getComponentInChildren('DeckStackGraphic')?.setCount(all.length-10);
            });
            if(plate==='hover')await p.mouse.move(674,783);
            await p.waitForTimeout(500);
            const data=await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const hud=d.renderer.battleLayout.magician.root, pos=hud.worldPosition.clone();
                hud.active=false;
                return { x:pos.x, y:900-pos.y, count:d.hand.entries().length,hover:d.hand.entries().some(c=>c.inspect().hovered)};
            });
            await p.waitForTimeout(90);
            await p.screenshot({path:file(plate+'.jpg'),quality:97,scale:'css'});
            await p.evaluate(()=>cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician.root.active=true);
            meta.push(data);
        }
        assert(meta[2].hover&&meta[2].count===10);
        assert.deepEqual(await save(),before);
        fs.writeFileSync(file('anchors.json'),JSON.stringify(meta));
        console.log(meta);
        await p.close();
    } finally { server.close(); }
}
async function main(){
    fs.mkdirSync(path.dirname(file('anchors.json')),{recursive:true});
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        if(!process.argv.includes('--reuse'))await capture(b);
        if(fs.existsSync(path.join(__dirname,'placement.html'))) await render(b);
    }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
async function render(b){
    const data=f=>'data:image/'+(f.endsWith('.jpg')?'jpeg':'png')+';base64,'+fs.readFileSync(f,'base64');
    const html=fs.readFileSync(path.join(__dirname,'placement.html'),'utf8')
        .replace('{{OLD}}',JSON.stringify(data(file('original.png'))))
        .replace('{{PLATES}}',JSON.stringify(plates.map(p=>data(file(p+'.jpg')))))
        .replace('{{ATLAS}}',data(path.resolve('assets/resources/art/magician-readout.png')))
        .replace('{{ANCHORS}}',fs.readFileSync(file('anchors.json'),'utf8'));
    fs.writeFileSync(file('index.html'),html);
    const page=await b.newPage({viewport});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    const url=pathToFileURL(file('index.html')).href;
    await page.goto(url+'#capture');
    await page.waitForFunction(()=>window.study,null,{timeout:3500});
    const wait=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const shots=['00','A','B','C','D'];
    for(let i=0;i<shots.length;i++){
        await page.evaluate(i=>{study.scene(0);study.count(3);study.preset(i)},i);
        await wait();await page.screenshot({path:file(shots[i]+'.png')});
        await page.evaluate(()=>study.count(4));
        await wait();await page.screenshot({path:file(shots[i]+'-all.png')});
        await page.evaluate(()=>{study.scene(2);study.count(3)});
        await wait();await page.screenshot({path:file(shots[i]+'-hover.png')});
    }
    await page.goto(url);await page.reload();
    await page.locator('#style button').nth(2).click();
    await page.locator('#place button').nth(2).click();
    await page.keyboard.press('4');
    const box=await page.locator('#stage').boundingBox();
    const x=box.x+box.width*.62,y=box.y+box.height*.51;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+19,y+22,{steps:6});await page.mouse.up();
    const result=await page.evaluate(()=>study.state);
    assert(result.style===2&&result.place===2&&result.count===4&&result.dragged&&result.x>884);
    console.log(result);
    await page.locator('#reset').click();
    await page.screenshot({path:file('controls.png')});
    assert.deepEqual(errors,[]);
    await page.close();
    await gather(b);
}
async function gather(b){
    const board=await b.newPage();
    const scale=await b.newPage({viewport,deviceScaleFactor:2});
    await scale.goto(pathToFileURL(file('index.html')).href+'#capture');
    const titles=['A　指尖牌扇','B　四瓣印','C　顶栏垂签','D　展开骰面'];
    const xyz=[[319,419],[218,112],[630,0],[218,112]];
    for(const [key,n] of titles.entries()){
        for(const count of [3,4]){
            await scale.evaluate(([i,k])=>{study.preset(i+1);study.count(k)},[key,count]);
            const [x,y]=xyz[key];
            await scale.screenshot({path:file('cut-'+key+'-'+count+'.png'),clip:{x,y,width:180,height:120}});
        }
    }
    for(const kind of ['close','charged','overview']){
        const overview=kind==='overview',size=overview?744:360,cols=overview?2:4,gap=10;
        const width=size*cols+gap*(cols+1),h=overview?465:240;
        await board.setViewportSize({width,height:(h+43+gap)*(4/cols)+gap});
        const panels=titles.map((name,i)=>{
            const filename=overview?name[0]+'.png':'cut-'+i+'-'+(kind==='close'?3:4)+'.png';
            const image=fs.readFileSync(file(filename)).toString('base64');
            return `<div>${name}<img alt="" src="data:image/png;base64,${image}"></div>`;
        }).join('');
        await board.setContent(`<!doctype html><meta charset="utf-8"><style>
            body{box-sizing:border-box;margin:0;padding:${gap}px;background:#0c1420;color:#f5dfb6;
            font:20px/43px Georgia,SimSun,serif;display:grid;grid-template-columns:repeat(${cols},1fr);
            gap:${gap}px;text-align:center}img{display:block;width:${size}px;height:${h}px}</style>${panels}`);
        await board.screenshot({path:file(kind+'.png')});
    }
    await scale.close();await board.close();
}
