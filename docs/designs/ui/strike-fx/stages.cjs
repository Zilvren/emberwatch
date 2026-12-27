// Contact sheet, same crop and frame index in all four columns. Only column titles are HTML.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    path = require('path'),
    fs = require('fs'),
    { execFileSync } = require('child_process');
const study = require('./study.json'),
    when = require('./timing.json').scenes.strike.first;
const keys = Object.keys(study.modes),
    phases = [
        [0, '起刀'],
        [3, '展开'],
        [7, '收刀'],
    ];
async function main() {
    const cells = [];
    for (const [offset, label] of phases) {
        cells.push(
            '<div class="row"><b>' +
                label +
                '</b><span>＋' +
                Math.round((offset * 1000) / study.fps) +
                ' ms</span></div>'
        );
        for (const k of keys) {
            const png = execFileSync(
                process.env.FFMPEG_PATH || 'ffmpeg',
                [
                    '-hide_banner',
                    '-v',
                    'error',
                    '-i',
                    'strike-' + k + '.mp4',
                    '-vf',
                    "select='eq(n," + (when + offset) + ")',crop=438:346:1228:428",
                    '-frames:v',
                    '1',
                    '-f',
                    'image2pipe',
                    '-c:v',
                    'png',
                    'pipe:1',
                ],
                { cwd: __dirname, windowsHide: true, maxBuffer: 3e6 }
            );
            cells.push('<img src="data:image/png;base64,' + png.toString('base64') + '">');
        }
    }
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const p = await b.newPage({ viewport: { width: 1492, height: 1090 } });
        const style =
            '*{box-sizing:border-box}body{margin:0;padding:22px 28px 32px;background:#0e1927;color:#f3e9d3;font:23px Georgia,"Source Han Serif SC",SimSun,serif}header{display:flex;align-items:center;gap:35px;padding-bottom:20px;border-bottom:1px solid #675947}header b{letter-spacing:.14em;color:#e5bf89;font-weight:500}header span{margin-left:auto;font-size:19px;color:#acbecc}main{display:grid;grid-template-columns:108px repeat(4,1fr);align-items:center;gap:10px;padding-top:16px}img{width:100%;display:block}h2{font:normal 22px/1.8 Georgia,"Source Han Serif SC",SimSun,serif;text-align:center;margin:0}h2 b,.row b{color:#e8c692;font-weight:normal}.row span{display:block;margin-top:12px;font:17px Georgia;color:#adbfcc}';
        await p.setContent(
            '<!doctype html><meta charset="utf-8"><style>' +
                style +
                '</style><header><b>THE END</b>《打击》　象牙细锋<span>同一目标　/　同一帧</span></header><main><div></div>' +
                keys.map((k) => '<h2><b>' + k + '</b>　' + study.modes[k].name + '</h2>').join('') +
                cells.join('') +
                '</main>'
        );
        await p.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map((i) => i.decode()));
        });
        const height = await p.evaluate(
            () => Math.ceil(document.querySelector('main').getBoundingClientRect().bottom) + 26
        );
        await p.setViewportSize({ width: 1492, height });
        await p.screenshot({ path: path.join(__dirname, 'stages.png') });
        console.log('Sheet', 1492, height);
    } finally {
        await b.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
