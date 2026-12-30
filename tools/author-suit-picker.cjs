// Authoring only. No DOM, procedural drawing or alternate review poses ship with the game.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const {
    magician: { picker },
} = require('../assets/config/presentation/battle-hud.json');
const source = path.join(__dirname, '../docs/designs/ui/suit-picker');
const dest = path.join(__dirname, '../assets/resources', picker.resource + '.png');
async function bake() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        await page.evaluate(cfg=>{window.handStudy={cfg}},require(path.join(source,'hand-study.json')));
        for(const name of ['ink.js','hand-ink.js','print-sprite.js'])await page.addScriptTag({path:path.join(source,name)});
        const paper = path.join(__dirname,'../art-source/ashen-labyrinth/interface/suit-choice-paper.png');
        await page.evaluate(url=>window.handStudy.loadSheet('B',url),'data:image/png;base64,'+fs.readFileSync(paper,'base64'));
        const data = await page.evaluate(({frames})=>{
            const {art,paintIllustration}=window.handStudy;
            const result=document.createElement('canvas');
            const boxes=Object.values(frames);
            result.width=Math.max(...boxes.map(([x,,w])=>x+w))+4;
            result.height=Math.max(...boxes.map(([,y,,h])=>y+h))+4;
            const ctx=result.getContext('2d');
            ctx.imageSmoothingQuality='high';
            const buttons={ready:'ready',hot:'hover',muted:'muted'};
            for(const [key,[x,y,w,h]] of Object.entries(frames)){
                const tile=key==='shade' ? art.shade(null) : buttons[key]
                    ? art.action(null,buttons[key])
                    : paintIllustration(null,key,'B','idle');
                ctx.drawImage(tile,x,y,w,h);
            }
            return result.toDataURL().split(',')[1];
        },picker);
        fs.writeFileSync(dest, Buffer.from(data, 'base64'));
        console.log(dest);
    } finally {
        await browser.close();
    }
}
bake().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
