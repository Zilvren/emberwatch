const {runReview}=require('../../../../tools/stage-art-review.cjs');
if(require.main===module)runReview(__filename);
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events');
const {chromium}=require('playwright');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const load=require('../../../../tools/load-ts.cjs').createGameLoader();
const moduleAt=name=>load(path.resolve('assets/game/'+name+'.ts'));
const {GameSession}=moduleAt('application/GameSession');
const {FourSuitSaves}=moduleAt('infrastructure/FourSuitSaves');
const hud=require('../../../../assets/config/presentation/battle-hud.json');
const out=n=>path.join(__dirname,n);
function fixture(){
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,'magician').ok);
    assert(g.startPreviewEncounter('s04','s05').ok);
    const b=g.battle,s=b.suit;
    const j=b.draw.findIndex(c=>c.kind==='suit_b4');
    if(j>=0)[b.hand[0],b.draw[j]]=[b.draw[j],b.hand[0]];
    s.lit=['♠','♦','♥'];s.gamble=true;s.powers=['suit_67'];
    s.turn.reduction=1;s.preventHits=2;
    b.block=5;s.playerWeak=1;s.playerVulnerable=2;s.pot=8;
    s.wagerSerial=1;
    s.ticket={id:1,colors:['♠','♥'],entries:[{kind:'suit_59_plus',amount:5}],riders:[],rescues:0};
    const db=new Map();
    const saves=new FourSuitSaves({getItem:key=>db.get(key)??null,setItem:(k,v)=>db.set(k,v)});
    saves.save(g.exportState());
    assert(saves.load().state,saves.warning);
    return [...db];
}

function studyServer(port){
    const entry=out('study.html');
    const scene=fs.readFileSync(path.resolve('build/web-desktop/index.html'),'utf8');
    const settings=`<script>
    const params=new URLSearchParams(location.search);
    params.set('qa','1');
    params.set('save','on');
    history.replaceState(null,'',location.pathname+'?'+params);
    window.reviewHud=${JSON.stringify(hud)};
    for(const [k,v] of ${JSON.stringify(fixture())})localStorage.setItem(k,v);
    </script>`;
    const helpers=['../battle-vitals/settings.js','../battle-vitals/paint.js','sword-study.js'].map(f=>fs.readFileSync(out(f),'utf8')).join('\n');
    const art=fs.readFileSync(path.resolve('art-source/ashen-labyrinth/interface/pile-swords.svg'),'utf8');
    const init=`<script>${helpers}</script><script src="status-badges.js"></script><script src="status-study.js"></script><script>
    function waitForGame(){
        const state=window.__emberUI?.snapshot();
        if(state?.phase==='battle'&&!state.busy&&!state.handMotion?.dealing){
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            mountStatusStudy(d);
            mountSwordStudy(d,${JSON.stringify(art)}).then(()=>{
                swordStudy.set(Number(params.get('blade')||0));
            });
            const variant=params.get('layout');
            if(['A','B','C'].includes(variant))window.statusStudy.change('ABC'.indexOf(variant));
        }else requestAnimationFrame(waitForGame);
    }
    requestAnimationFrame(waitForGame);
    </script>`;
    fs.writeFileSync(entry,scene.replace('</head>',()=>settings+'</head>').replace('</body>',()=>init+'</body>'));
    const files=new Map([['/',entry],['/index.html',entry],['/status-badges.js',out('status-badges.js')],['/status-study.js',out('status-study.js')]]);
    return servePreview({files,port,directory:'build/web-desktop',label:'The end · Hand & status study'});
}

async function main(){
    const interactive=process.argv.includes('--serve');
    const server=studyServer(interactive?7518:0);
    await once(server,'listening');
    if(interactive)return;
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const record=process.argv.includes('--record');
        const viewport={width:1440,height:900};
        const p=await browser.newPage({viewport,...(record?{recordVideo:{dir:__dirname,size:viewport}}:{})});
        const errors=[];
        p.on('pageerror',e=>{if(errors.length<3)console.error(e.message);errors.push(e.message)});
        const shot=async n=>p.screenshot({path:out('rows-'+n+'.png')});
        await p.goto('http://127.0.0.1:'+server.address().port+'/?save=on&qa=1');
        await p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:45000});
        await p.waitForTimeout(600);
        const original=await p.evaluate(()=>__survivalGame.exportState());
        await p.waitForFunction(()=>!!window.statusStudy&&!!window.swordStudy,null,{timeout:10000});
        const report=()=>p.evaluate(()=>statusStudy.report());
        await p.waitForTimeout(350);
        await p.evaluate(()=>swordStudy.set(1));
        const base=await report();
        assert.deepEqual(base.statuses.map(s=>s[1]),[1,2,1,2,8,5]);
        assert.deepEqual(base.positions.map(p=>p.row),[0,0,0,0,1,1]);
        assert.equal(base.coords.x,720);
        assert(base.light.every(a=>a===0));
        if(record){
            await p.waitForTimeout(450);
            await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_b4').id,0);
            });
            await p.waitForFunction(()=>!__emberUI.snapshot().busy);
            await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const choice=d.game.battle.suit.choice;
                if(choice)d.resolveSuit(choice.options[0].id);
            });
            await p.waitForFunction(()=>__survivalGame.battle.suit.lit.length===4);
            await p.waitForFunction(()=>statusStudy.report().light.every(n=>n>230));
            await shot('lit');
            assert.deepEqual((await report()).statuses,base.statuses);
            await p.waitForTimeout(2100);
            await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const layout=d.renderer.battleLayout;
                window.clashed=new Set();
                const tick=layout.tickIntents.bind(layout);
                window.maxBadgeShift=0;
                layout.tickIntents=dt=>{
                    tick(dt);
                    for(const slot of d.renderer.combatMeter(-1).badges)
                        if(slot.root.activeInHierarchy)window.maxBadgeShift=Math.max(window.maxBadgeShift,Math.abs(slot.sprite.node.position.x+7));
                    layout.enemyControls.forEach(({clash},i)=>{
                        if(clash.root.activeInHierarchy)window.clashed.add(i);
                    });
                };
            });
            await p.mouse.click(1348,677);
            await p.mouse.move(4,5);
            await p.waitForFunction(()=>window.__survivalGame?.battle?.turn===2&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:18000});
            await p.waitForTimeout(1050);
            const settled=await report();
            await shot('settled');
            console.log('Card payout',settled.statuses,'slots',settled.positions.map(p=>p.row),'clash',await p.evaluate(()=>[...window.clashed]));
            assert(!settled.statuses.some(s=>s[0]==='committedChips'));
            assert(settled.positions.every(p=>p.row===0));
            assert.deepEqual(await p.evaluate(()=>[...window.clashed]),[0,1]);
            const maxShift=await p.evaluate(()=>window.maxBadgeShift);
            console.log('Largest live status movement',maxShift);
            assert(maxShift<hud.vitals.statusGap*3+1);
            const video=p.video();
            await p.close();
            await video.saveAs(out('rows-native.webm'));
            await video.delete();
            assert.deepEqual(errors,[]);
            return;
        }
        for(let i=0;i<3;i++){
            await p.evaluate(n=>statusStudy.change(n),i);
            await p.waitForTimeout(150);
            await shot('ABC'[i]);
        }
        await p.evaluate(()=>statusStudy.change(-1));
        for(const [i,mode] of ['old','crossed','single'].entries()){
            await p.evaluate(n=>swordStudy.set(n),i);
            await p.waitForTimeout(200);
            await shot('sword-'+mode);
        }
        await p.evaluate(()=>swordStudy.set(1));
        await p.evaluate(()=>statusStudy.preview(10,true));
        await p.waitForTimeout(600);
        const ten=await report();
        assert.equal(ten.number,10);
        assert.equal(ten.statuses.length,6);
        await shot('ten');
        await p.mouse.move(674,783);
        await p.waitForTimeout(460);
        const hover=await report();
        const focus=hover.rects.find(r=>r[3]);
        assert(focus && hover.coords.y>focus[2]+14);
        console.log('Hovered card clearance',hover.coords.y-focus[2]-13);
        await shot('hover');
        await p.mouse.move(710,48);
        await p.evaluate(()=>statusStudy.preview(5,false));
        await p.waitForTimeout(550);
        await shot('five');
        await p.evaluate(()=>statusStudy.resume());
        await p.setViewportSize({width:844,height:390});
        await p.waitForTimeout(600);
        await shot('landscape');
        assert.deepEqual(await p.evaluate(()=>__survivalGame.exportState()),original);
        assert.deepEqual(errors,[]);
        console.log('Native study verified.');
    }finally{await browser.close();server.close()}
}
module.exports={fixture};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
