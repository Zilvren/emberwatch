// Isolated visual review, executed only from output/. No edits to scenes or save data.
const { runReview } = require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const { chromium } = require('playwright');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const file = n => path.join(__dirname, n);
const viewport = { width:1440, height:900 };

async function shots(browser) {
    const { pool } = require('../../../../assets/config/gameplay/extraction.json').relicChest;
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Energy study'});
    try {
        await once(server,'listening');
        const p=await browser.newPage({viewport,deviceScaleFactor:2});
        p.on('pageerror', e=>console.error(e.message));
        await p.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
        await p.waitForFunction(()=>{
            const s=window.__emberUI?.snapshot();
            return s?.phase==='battle' && !s.busy && !s.handMotion?.dealing;
        },null,{timeout:50000});
        await p.waitForTimeout(850);
        const before=await p.evaluate(()=>JSON.stringify(__survivalGame.exportState()));
        for (const count of [5,10]) {
            const meta=await p.evaluate(({count,pool})=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const g=d.game, b=g.battle, cards=[...b.hand,...b.draw,...b.discard];
                const foundRelics=Object.fromEntries(pool.map(id=>[id,1]));
                const display=Object.create(g,{
                    extractionMap:{value:{...g.extractionMap,foundRelics}},
                    battle:{value:{...b,hand:cards.slice(0,count),draw:cards.slice(count)}}
                });
                d.renderer.battleLayout.relicBar.render(display,true);
                const meter=d.renderer.combatMeter(-1);
                meter.render({...meter.state,defense:{icon:'guard',amount:5},
                    effects:['reduction','prevent','weak','vulnerable'].map((icon,i)=>({icon,amount:1+i%2}))
                },undefined,true);
                d.hand.refresh(display,'',false,true,true);
                const root=d.scene.screens.battle;
                const pile=root.getChildByName('drawPile');
                d.renderer.text(root,{'drawPile/text0':cards.length-count});
                pile.getComponentInChildren('DeckStackGraphic')?.setCount(cards.length-count);
                const bar=root.getChildByName('BattleRelicBar');
                const gauge=root.getChildByName('StaminaGauge').position;
                return {face:b.suit.face,relics:bar.children.filter(n=>n.activeInHierarchy).length,
                    effects:meter.statuses.tracks.length,anchor:[720+gauge.x,450-gauge.y],count};
            },{count,pool});
            await p.waitForTimeout(520);
            const status=await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const bar=d.scene.screens.battle.getChildByName('BattleRelicBar');
                return [bar.children.filter(n=>n.activeInHierarchy).length,d.renderer.combatMeter(-1).statuses.tracks.length,d.hand.entries().length];
            });
            console.log(meta,status);
            await p.screenshot({path:file('energy-base-'+count+'.png')});
            assert.deepEqual(status,[pool.length+1,4,count]);
            assert.deepEqual(meta.anchor,[78,678]);
            if (count===10) {
                const aim=await p.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const c=d.hand.entries()[0], t=c.titleLabel.node.worldPosition;
                    const w=c.node.getComponent('cc.UITransform').width*c.visualRoot.worldScale.x;
                    return [t.x-w/4,900-t.y];
                });
                await p.mouse.move(...aim);
                await p.waitForTimeout(380);
                const hover=await p.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const c=d.hand.entries()[0];
                    return [d.hand.entries().length,c.inspect().hovered];
                });
                console.log('Hover',aim,hover);
                if (hover[0]===10 && hover[1]) await p.screenshot({path:file('energy-base-hover.png')});
            }
        }
        assert.equal(await p.evaluate(()=>JSON.stringify(__survivalGame.exportState())),before);
        await p.close();
        console.log('Battle data unchanged');
    } finally { server.close(); }
}

async function run() {
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try {
        if (!process.argv.includes('--reuse')) await shots(browser);
        if (fs.existsSync(file('energy-template.html'))) await render(browser);
    } finally { await browser.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
async function render(browser) {
    const reference=fs.readFileSync(file('layout.html'),'utf8');
    const paths=reference.match(/const shapes = (\{[\s\S]*?\n\});/);
    assert(paths,'Missing original suit paths');
    const html=fs.readFileSync(file('energy-template.html'),'utf8')
        .replace('{{PATHS}}',paths[1])
        .replace('{{FIVE}}',fs.readFileSync(file('energy-base-5.png')).toString('base64'))
        .replace('{{TEN}}',fs.readFileSync(file('energy-base-10.png')).toString('base64'));
    fs.writeFileSync(file('energy.html'),html);
    const p=await browser.newPage({viewport});
    await p.goto(pathToFileURL(file('energy.html')).href);
    const snap=async (id,name)=>{
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await p.locator(id).screenshot({path:file('energy-'+name+'.png')});
    };
    for (const n of [10,5]) {
        await p.keyboard.press(n===5?'5':'t');
        await snap('#grid','board-'+n);
        for (const m of ['C','A','B','0']) {
            await p.keyboard.press(m);
            await snap('#full',m+'-'+n);
        }
        await p.keyboard.press('Escape');
    }
    if (fs.existsSync(file('energy-base-hover.png'))) {
        const shot=fs.readFileSync(file('energy-base-hover.png')).toString('base64');
        await p.evaluate(str=>{bases[10]='data:image/png;base64,'+str},shot);
        await p.keyboard.press('t');
        await snap('#grid','board-hover');
        await p.keyboard.press('5');
    }
    await p.locator('#grid button').nth(2).click();
    await p.keyboard.press('4');
    assert.equal(await p.evaluate(()=>mode+hand+lamps),'C54');
    await p.click('#full');
    assert(await p.isVisible('#grid'));
    console.log('Ready',file('energy.html'));
}
