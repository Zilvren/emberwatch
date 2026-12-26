if(require.main===module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
// Cross-batch silhouette review. These are hand fixtures, not playable deck or save changes.
const {capture}=require('../card-pilot/capture.cjs');
const path=require('node:path');
const proposed=require('./suggestions.js');
const {cards}=require('./paintings.json');
const release=process.argv.includes('--release');
const directory=release?path.resolve(__dirname,'../suit-release'):__dirname;
const atlas=require('../../../../assets/config/catalogs/card-atlases.json').paintings;
const table=require('../../../../assets/config/gameplay/four-suit-cards.json');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

const rows=[
    ['格挡','B2 19 20 21 22 23 25 26 31 32'],
    ['刃口','B1 06 07 08 10 11 24 55 61 63'],
    ['轮转','B4 09 13 17 28 30 38 42 43 54'],
    ['筹码','01 03 14 15 27 33 39 53 59 60'],
    ['攻势','B3 02 04 05 12 16 18 37 50 57'],
    ['纸牌','40 41 44 45 48 56 58 66 71 72'],
    ['时机','29 34 35 36 46 47 49 51 52 64'],
    ['戏法','62 65 67 68 69 70 13 27 34 04']
];
const ids = rows.map(([,ids])=>ids.split(' '));
const key=code=>release||!cards[code] ? null : code+'-'+proposed[code];
assert.deepEqual([...new Set(ids.flat())].sort(),table.map(c=>c.code).sort());
assert.deepEqual(Object.keys(proposed).sort(),Object.keys(cards).sort());

async function run(){
    for(let i=0;i<ids.length;i+=2) {
        const hands={['row'+i]:ids[i],['row'+(i+1)]:ids[i+1]};
        await capture(directory,['mix'],key,{folder:'families',mobile:true,viewport:{width:844,height:390},atlas:release?atlas:null,
            hands,desk:[],mipmaps:true});
    }
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1360,height:700}});
        const url=pathToFileURL(path.join(__dirname,'index.html')).href;
        await page.goto(url);
        const base=pathToFileURL(directory+path.sep).href;
        const head='<meta charset="utf-8"><base href="'+url+'"><style>body{margin:26px;background:#12151e;color:#efe0c3;font:16px/1.5 Microsoft YaHei}header{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:10px}strong{font:700 28px SimSun}section{display:grid;grid-template-columns:100px 1fr;align-items:center;padding:5px 0;border-top:1px solid #363b49}b{font:700 20px SimSun}small{color:#b1bbc8}a{position:relative;display:block;overflow:hidden;aspect-ratio:1160/191}img{position:absolute;width:145.51724%;left:-22.75862%;bottom:0} .gray img{filter:grayscale(1)}</style>';
        const body='<header><strong>四面骰　·　同类卡面</strong><small>76 张　/　建议搭配　/　844 × 390 横屏手牌局部</small></header>'+
          rows.map(([title],i)=>'<section><b>'+title+'</b><a><img src="families/mix-row'+i+'.jpg"></a></section>').join('');
        await page.setContent(head.replace(url,base)+(release?body.replace('建议搭配','正式图集'):body));
        await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
        for (const gray of [false,true]){
            await page.evaluate(g=>document.body.classList.toggle('gray',g),gray);
            await page.screenshot({path:path.join(directory,gray?'families-gray.jpg':'families.jpg'),quality:96,fullPage:true});
        }
    }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
