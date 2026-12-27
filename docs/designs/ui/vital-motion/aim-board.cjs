// Crops from the mouse test. Values and arrows come directly from the exported game.
if(require.main===module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path=require('path'),fs=require('fs'),{chromium}=require('playwright');
const dir=path.resolve('output/playwright/vital-motion');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
    const p=await b.newPage({viewport:{width:1668,height:300},deviceScaleFactor:1});
    const samples=[['rest','未选目标'],['easy','指向偷灰鸦'],['plain','移到埋砂蜥'],['cancel','取消瞄准']];
    const cols=samples.map(([slug,title],i)=>{
       const src='data:image/png;base64,'+fs.readFileSync(path.join(dir,'aim-'+slug+'.png'),'base64');
       
       return '<section><h2><span>0'+(i+1)+'</span>'+title+'</h2><div class="actor"><img src="'+src+'"></div><div class="hand"><img style="top:-'+702+'px" src="'+src+'"></div></section>';
    }).join('');
    await p.setContent(`<meta charset="utf-8"><style>
      *{box-sizing:border-box}body{background:#101923;color:#f0e5d4;margin:0;padding:0 24px 22px;font:21px Georgia,SimSun,serif}
      header{height:74px;border-bottom:1px solid #6b5b44;display:flex;align-items:center;gap:32px}
      b,span{font-weight:400;color:#ebc895;letter-spacing:2px}
      header small{margin-left:auto;color:#b8c8d5}main{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}h2{margin:17px 0 12px;font-weight:normal;font-size:20px}
      h2 span{margin-right:18px}div{width:800px;overflow:hidden;position:relative;border-radius:4px}
      .actor{height:344px}.actor img{position:absolute;left:-590px;top:-282px}
      .hand{height:198px;margin-top:5px}.hand img{position:absolute;left:-390px}
    </style><header><b>THE END</b>《打击》伤害预览<small>左侧偷灰鸦有易伤　 /　 右侧埋砂蜥无易伤</small></header><main>${cols}</main>`);
    await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    await p.screenshot({path:path.join(__dirname,'aim.png'),fullPage:true});
 }finally{await b.close()}
})();
