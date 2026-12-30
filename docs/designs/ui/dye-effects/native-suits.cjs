// Four independent plays of the shipped card, synchronized by the observed stroke progress.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { serve, from } = require(path.join(root, 'tools/qa/magician-choices-fixture.cjs'));
const { SUITS } = from('core/content/SuitCards');
const { suitNames } = from('presentation/cards/SuitFace');
const { dye } = require(path.join(root, 'assets/config/presentation/motion.json'));
const study = process.argv.includes('--diamond');
const comparison = study ? require('./diamond-study.json') : SUITS.map(suit => ({suit, label:suit+'　'+suitNames[suit]}));
const out = path.join(__dirname, study ? 'diamond' : 'native');
const folder = path.join(out, 'suit-passes');
const fps = 30;
fs.mkdirSync(folder, {recursive:true});

async function record(browser, origin, {suit, palette}, errors) {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {if (m.type()==='error') errors.push(m.text())});
    await page.goto(origin + '/newColor.html?save=on');
    const point = name => page.evaluate(id => {
        const director = cc.director.getScene().getComponentInChildren('GameDirector');
        const n = director.compass.pickerButtons().find(b => b.node.name === id && b.interactable).node;
        return [Math.round(n.worldPosition.x), Math.round(900 - n.worldPosition.y)];
    }, name);
    await page.waitForFunction(mark => {
        const scene = window.cc?.director?.getScene?.();
        return scene?.getComponentInChildren('GameDirector')?.compass?.pickerButtons()
            ?.some(b => b.node.name === 'Suit-' + mark && b.interactable);
    }, suit, {timeout:45000}).catch(async error => {
        console.error(errors.slice(0,3), await page.evaluate(() => {
            const d=window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector');
            return [d?.game?.phase,d?.compass?.pickerButtons()?.map(b=>b.node.name)];
        }));
        throw error;
    });
    await page.waitForTimeout(540);
    // A candidate only changes the colors in this isolated page. Never write to the project's theme.
    if (palette) await page.evaluate(async colors => {
        const {pigment} = await System.import('chunks:///_virtual/Palette.js');
        ['Shadow','Deep','Ink','Wash','Edge','Glint'].forEach((tone,i) => {
            pigment.CardDye['diamond'+tone] = colors[i];
            if (pigment.CardDye['diamond'+tone] !== colors[i]) throw Error('Unapplied ink');
        });
    }, palette);
    await page.mouse.click(...await point('Suit-' + suit));
    await page.waitForTimeout(540);
    const [x,y] = await point('HandTarget-1');
    await page.mouse.move(x, y);
    await page.waitForTimeout(380);
    await page.evaluate(cx => {
        if (window.dyeReview) throw Error('Unexpected review overlay');
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const ref = d.game.battle.hand[1];
        const card = d.hand.getCard(ref.id);
        const canvas = cc.game.canvas, cv = document.createElement('canvas');
        cv.width=400; cv.height=564;
        const ctx = cv.getContext('2d',{alpha:false});
        const frames = [];
        let last = -2, started = false, ended = false;
        const record = () => {
            const effect = card.inspect().dyeMotion;
            if (effect) started = true;
            const t = effect ? effect.progress : started ? 1 : 0;
            if (t <= last || (t < 1 && t-last < .02)) return;
            last = t;
            ctx.drawImage(canvas,(cx-100)*canvas.width/1440,605*canvas.height/900,
                200*canvas.width/1440,282*canvas.height/900,0,0,cv.width,cv.height);
            const mark = card.dieSprite.node.active ? card.dieSprite.spriteFrame.name.slice(-1) : null;
            frames.push({t,mark,img:cv.toDataURL('image/png').split(',')[1]});
            if (t===1) {
                ended=true;
                cc.director.off(cc.Director.EVENT_AFTER_DRAW,record);
            }
        };
        window.inkFrames = () => ended && { id:ref.id,kind:ref.kind,turn:d.game.battle.suit.turn.dye,frames };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,record);
    }, x);
    await page.waitForTimeout(120);
    await page.mouse.click(x,y);
    await page.waitForFunction(()=>!!window.inkFrames(),null,{timeout:5500});
    const result = await page.evaluate(()=>window.inkFrames());
    await page.close();
    const {frames,kind,id,turn} = result;
    assert.equal(kind,'suit_b2');
    assert.deepEqual(turn,{[id]:suit});
    assert(frames.length >= 10);
    for (const f of frames) assert.equal(f.mark, f.t < dye.pulse ? null : suit);
    console.log(suit,id,kind,frames.length,frames.find(f=>f.mark).t.toFixed(3));
    return result;
}

function ff(...args) {
    const r = spawnSync(process.env.FFMPEG || 'ffmpeg',['-y','-loglevel','error','-threads','3',...args],
        {cwd:out,windowsHide:true,encoding:'utf8'});
    if (r.status!==0) throw Error(r.error?.message || r.stderr);
}

(async()=>{
    const server=serve({out:path.join(out,'fixtures')});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    const shots=[],errors=[];
    try {
        const url = 'http://127.0.0.1:' + (process.env.THE_END_LOCAL_FIXTURE_PORT || server.address().port);
        for (const option of comparison) shots.push(await record(browser,url,option,errors));
        assert.deepEqual(errors,[]);
        assert.equal(new Set(shots.map(s=>s.id)).size,1);
        const page = await browser.newPage({viewport:{width:1624,height:68}});
        const labels = comparison.map(option => '<span>'+option.label+'</span>');
        await page.setContent('<style>body{background:#121822;color:#eddcbd;font:600 29px/68px "SimSun",serif;display:flex;gap:8px;text-align:center;margin:0}span{width:400px}</style>'+labels.join(''));
        await page.screenshot({path:path.join(folder,'suits.png')});
        const indices = Math.ceil(dye.duration*fps);
        const streams = [];
        for (const [i,shot] of shots.entries()) {
            for (let j=0;j<=indices;++j) {
                const time = Math.min(1,j/(dye.duration*fps));
                const snap = shot.frames.reduce((a,b)=>Math.abs(a.t-time)<Math.abs(b.t-time)?a:b);
                fs.writeFileSync(path.join(folder,i+'-'+String(j).padStart(3,'0')+'.png'),Buffer.from(snap.img,'base64'));
            }
            for (const row of shot.frames) delete row.img;
            streams.push('-framerate',String(fps),'-i','suit-passes/'+i+'-%03d.png');
        }
        fs.writeFileSync(path.join(out,'suit-passes.json'),JSON.stringify({comparison,shots,errors},null,2));
        const filter = '[1:v][2:v][3:v][4:v]xstack=inputs=4:layout=0_0|408_0|816_0|1224_0:fill=0x121822[grid];'+
          '[0:v][grid]vstack=shortest=1,tpad=start_mode=clone:start_duration=0.32:stop_mode=clone:stop_duration=0.88,format=yuv420p[out]';
        ff('-loop','1','-framerate','30','-i','suit-passes/suits.png',...streams,'-filter_complex',filter,'-map','[out]',
            '-c:v','libx264','-crf','15','-an','-movflags','+faststart','suits.mp4');
        ff('-i','suits.mp4','-vf','fps=25,scale=976:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','suits.gif');
        ff('-ss',String(.333+dye.duration*.40),'-i','suits.mp4','-frames:v','1','suits.png');
    } finally {await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
