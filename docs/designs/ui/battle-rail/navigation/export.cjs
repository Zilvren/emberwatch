// Authoring-only export. E3 replaces just the first T2 cell.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const { chromium }=require('playwright');
const { PNG }=require('playwright-core/lib/utilsBundle');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const names=['sword-deck','traveler-pack','parchment-map','settings-gear'];
const origin=fs.readFileSync(path.join(__dirname,'origin.txt'),'utf8').trim();
const output=path.join(__dirname,'approved');
(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const page=await browser.newPage();
        await page.goto(origin+'/tall.html?view=detail');
        await page.waitForFunction(()=>window.mode==='detail');
        const sources=await page.locator('a.swatches[href$="icons=T2"] canvas').evaluateAll(
            nodes=>nodes.map(n=>n.toDataURL().split(',')[1])
        );
        assert.equal(sources.length,names.length);
        const deck = await page.evaluate(async () => {
            const {deckArt} = await import('/navigation/painted-deck.js');
            return (await deckArt())[3].toDataURL().split(',')[1];
        });
        sources[0] = deck;
        fs.mkdirSync(output,{recursive:true});
        // Centre on a common 210 square for the native battle and map atlases.
        // At 53.08 design units this preserves the 42.46-unit reference width.
        const side=210;
        for(const [i,src] of sources.entries()){
            const image=PNG.sync.read(Buffer.from(src,'base64')), result=new PNG({width:side,height:side});
            result.data.fill(0);
            const dx=(side-image.width)/2,dy=(side-image.height)/2;
            const y=Math.max(0,-dy),h=Math.min(image.height,side);
            for(let row=0;row<image.height;row++){
                if(row>=y && row<y+h) continue;
                for(let col=0;col<image.width;col++)
                    assert.equal(image.data[4*(row*image.width+col)+3],0,'Non-transparent pixel beyond the packing gutter');
            }
            PNG.bitblt(image,result,0,y,image.width,h,dx,Math.max(0,dy));
            fs.writeFileSync(path.join(output,names[i]+'.png'),PNG.sync.write(result));
        }
    }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
