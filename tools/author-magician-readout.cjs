// Run explicitly when the approved dice or badge masters change. Does not use screenshots or a live save.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { reviewHTML } = require('../docs/designs/ui/magician-readout/wagers.cjs');
const spec = require('../assets/config/presentation/battle-hud.json').magician;
const source = path.resolve(__dirname, '../docs/designs/ui/magician-readout');
const { bake: bakeMiniatures } = require('../docs/designs/ui/magician-readout/die-atlas.cjs');
const {tiles:layout} = require('./load-ts.cjs').createLoader()(
    path.resolve(__dirname,'../assets/game/presentation/ui/MagicianReadoutModel.ts'));
const finishes = require('../docs/designs/ui/magician-readout/material/finishes.json');
const material = finishes.indices[finishes.approved];
const master = path.join(source,'material/finish.js');
if(!Number.isInteger(material)) throw Error('Missing approved die material');
const output = (_, asset) => path.resolve(__dirname,'../assets/resources',asset.resource+'.png');
const out = output(null,spec);

function bakeSharedDie(browser,finish=material,destination=output,finishScript=master) {
    return bakeMiniatures(browser, [[finish]],destination,{separateDie:true,finishScript});
}

// Padded, separate sheet so the aura follows the folding faces without expanding hit boxes.
async function bakeFullSet(page,material,file) {
    const pixels = await page.evaluate(({cellSize,fullGlowCell,density,material})=>{
        const tile=fullGlowCell*density, m=dieMath;
        const model=document.createElement('canvas');
        model.width=model.height=tile*3;
        const studio=BronzeStudio.create(model,true,{...DieAlloy,shader:'#define FULL_SET\n'+DieAlloy.shader});
        const atlas=document.createElement('canvas'),stamp=document.createElement('canvas');
        atlas.width=atlas.height=4*tile;
        stamp.width=stamp.height=tile;
        const dst=atlas.getContext('2d'),ctx=stamp.getContext('2d');
        ctx.imageSmoothingQuality=dst.imageSmoothingQuality='high';
        for(let row=0;row<4;row++)for(let i=0;i<4;i++){
            const flat=row>0,matrix=flat?m.transpose(m.bases[i]):m.front(i);
            const parts=flat?m.symbols.map((_,j)=>({m:matrix,offset:[j===i?0:8,0,0]})):undefined;
            studio.draw(2,'♠',{matrix,parts,frame:[0,0,cellSize/fullGlowCell],material,
                inspect:true,lights:[1,1,1,1],emissions:[1,1,1,1],openFill:flat?.06*(row-1):0});
            ctx.clearRect(0,0,tile,tile);
            ctx.drawImage(model,0,0,tile,tile);
            dst.save();
            dst.translate(i*tile,row*tile);
            dst.beginPath();dst.rect(0,0,tile,tile);dst.clip();
            for(const [blur,power] of [[11,.54],[3,.63]]){
                dst.shadowBlur=blur;
                dst.shadowColor='rgba(255,187,60,'+power+')';
                dst.drawImage(stamp,0,0);
            }
            dst.restore();
        }
        return atlas.toDataURL().split(',')[1];
    },{...spec,material});
    fs.writeFileSync(file,Buffer.from(pixels,'base64'));
    console.log(file);
}

// Rebuild one vector master without re-rendering the rest of the sheet.
async function bakeChipOnly(browser, loss = false) {
    const { PNG } = require('playwright-core/lib/utilsBundle');
    const page = await browser.newPage();
    for (const file of ['../battle-vitals/settings.js','../battle-vitals/paint.js','status-badges.js'])
        await page.addScriptTag({path:path.join(source,file)});
    const encoded = await page.evaluate(({cellSize,density,loss}) => {
        const image = document.createElement('canvas');
        image.width = image.height = cellSize * density;
        const chip = loss ? lossBadgeArt() : statusBadgeArt(null, 1, -1, true);
        const pad = (image.width - chip.width) / 2;
        image.getContext('2d').drawImage(chip, pad, pad);
        return image.toDataURL().split(',')[1];
    },{...spec,loss});
    const current = PNG.sync.read(fs.readFileSync(out));
    const cell = PNG.sync.read(Buffer.from(encoded,'base64'));
    const index = loss ? layout.loss : layout.singleChip;
    const x = index % spec.columns * cell.width;
    const y = Math.floor(index / spec.columns) * cell.height;
    PNG.bitblt(cell, current, 0, 0, cell.width, cell.height, x, y);
    fs.writeFileSync(out, PNG.sync.write(current, {deflateLevel:9, deflateStrategy:0}));
    console.log(out, loss ? 'lost chips' : 'single chip', index);
}

// The chip and ticket cells share the sheet but have independent art approval.
function replaceDice(bytes) {
    const {PNG}=require('playwright-core/lib/utilsBundle');
    const source=PNG.sync.read(fs.readFileSync(out)), rendered=PNG.sync.read(bytes);
    if(rendered.width!==source.width||rendered.height!==source.height)throw Error('Unexpected HUD sheet size');
    const size=spec.cellSize*spec.density;
    for(let i=0;i<layout.singleChip;i++){
        if(i>=layout.badges&&i<layout.current)continue;
        const x=i%spec.columns*size,y=Math.floor(i/spec.columns)*size;
        PNG.bitblt(rendered,source,x,y,size,size,x,y);
    }
    return PNG.sync.write(source);
}

async function bake({material:finish=material, destination=output, finishScript=master, dieOnly=false}={}) {
    const b = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    try {
        if (require.main===module&&process.argv.includes('--chip-only')) return await bakeChipOnly(b);
        if (require.main===module&&process.argv.includes('--loss-only')) return await bakeChipOnly(b, true);
        const glowOnly=require.main===module&&process.argv.includes('--full-glow-only');
        if(!glowOnly)await bakeSharedDie(b,finish,destination,finishScript);
        const p = await b.newPage({
            viewport:{width:spec.columns*spec.cellSize,height:Math.ceil(layout.total/spec.columns)*spec.cellSize},
            deviceScaleFactor:spec.density,
        });
        await p.goto('about:blank#sample');
        await p.setContent(reviewHTML({above:true,inks:true,mix:true,artOnly:true}));
        for(const file of ['../battle-vitals/settings.js','../battle-vitals/paint.js','status-badges.js'])
            await p.addScriptTag({path:path.join(source,file)});
        for(const file of ['../hand-suit/suit-divider.js','../hand-hd/d4/solid/mesh.js',
            '../hand-hd/d4/solid/studio.js','die-motion.js','die-alloy.js'])
            await p.addScriptTag({path:path.join(source,file)});
        if(finishScript)await p.addScriptTag({path:finishScript});
        await bakeFullSet(p,finish,destination(finish,{resource:spec.fullGlowResource}));
        if(glowOnly)return;
        await p.evaluate(({columns,cellSize,badges,material,layout})=>{
            const model=document.createElement('canvas');
            model.width=model.height=576;
            const studio=BronzeStudio.create(model,true,DieAlloy);
            const M=dieMath,tiles=[];
            // Flat faces, then the two visible sides of each resting pose.
            // The first 24 cells keep the existing offset for all wager artwork.
            function renderFace(state,i,openFill=0){
                const flat=state<3, highlight=state===2||state===5;
                const lights=M.symbols.map((_,j)=>+(state!==0&&(state!==3||i===j)));
                const matrix=flat?M.transpose(M.bases[i]):M.front(i);
                const parts=flat?M.symbols.map((_,j)=>({m:matrix,offset:[j===i?0:8,0,0]})):undefined;
                studio.draw(2,'♠',{matrix,material,lights,inspect:true,parts,
                    frame:[0,0,1],openFill,emissions:Array(4).fill(+highlight)});
                tiles.push('<image href="'+model.toDataURL()+'" x="-24" y="-24" width="48" height="48"/>');
            }
            for(let state=0;state<6;state++)for(let i=0;i<4;i++)renderFace(state,i);
            const badgeTile=image=>tiles.push(`<image href="${image.toDataURL()}" x="-22" y="-22" width="44" height="44"/>`);
            for(const badge of badges)badgeTile(badge==='chips'?statusBadgeArt(null,1):statusBadgeArt([...badge],0));
            for(const badge of badges){
                if(badge==='chips')continue;
                badgeTile(tornStatusArt([...badge],true));
                badgeTile(tornStatusArt([...badge],false));
            }
            // Front only. Never light the neighbour during the current-suit breath.
            for(const hasSide of [false,true])for(let i=0;i<4;i++){
                const lights=M.symbols.map((_,j)=>+(hasSide||i===j));
                const emissions=M.symbols.map((_,j)=>+(i===j));
                studio.draw(2,'♠',{matrix:M.front(i),material,lights,emissions,inspect:true,frame:[0,0,1]});
                tiles.push('<image href="'+model.toDataURL()+'" x="-24" y="-24" width="48" height="48"/>');
            }
            if(tiles.length!==layout.expanded)throw Error('战斗骰展开帧起点不匹配');
            for(const strength of [.06,.12]){
                for(let state=0;state<3;state++)for(let i=0;i<4;i++)renderFace(state,i,strength);
            }
            if(tiles.length!==layout.singleChip)throw Error('筹码帧位置不匹配');
            badgeTile(statusBadgeArt(null,1,-1,true));
            badgeTile(lossBadgeArt());
            if(tiles.length!==layout.total)throw Error('战斗骰帧数不匹配');
            const sheet=tiles.map((inner,i)=>{
                const id='cell'+i+'-';
                const content=inner.replaceAll('id="','id="'+id).replaceAll('url(#','url(#'+id);
                const half=cellSize/2;
                return `<svg width="${cellSize}" height="${cellSize}" viewBox="${-half} ${-half} ${cellSize} ${cellSize}">${content}</svg>`;
            });
            document.head.querySelectorAll('style').forEach(el=>el.remove());
            document.body.style.cssText=`display:grid;grid-template-columns:repeat(${columns},${cellSize}px);margin:0`;
            document.body.innerHTML=sheet.join('');
        },{...spec,material:finish,layout});
        const target=destination(finish,spec);
        const pixels=await p.screenshot({omitBackground:true});
        fs.writeFileSync(target,dieOnly?replaceDice(pixels):pixels);
        console.log(target);
    } finally {await b.close();}
}
module.exports={bakeSharedDie,bake};
if(require.main===module)bake({dieOnly:process.argv.includes('--die-only')}).catch(e=>{console.error(e);process.exitCode=1});
