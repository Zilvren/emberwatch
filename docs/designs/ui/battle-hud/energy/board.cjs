// Rebuild from unmodified, no-save battle captures only.
if (require.main === module)
    require('../../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path');
const { chromium } = require('playwright');
async function board() {
    const root = path.join(__dirname, 'selected', 'states');
    const url = (tag, key) =>
        'data:image/png;base64,' +
        fs.readFileSync(path.join(root, tag + '-' + key + '-icon.png'), 'base64');
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await browser.newPage({ viewport: { width: 1080, height: 365 } });
        const entries = [
            ['3', '回合开始'],
            ['2', '打出第 1 张'],
            ['1', '打出第 2 张'],
            ['0', '体力耗尽'],
            ['next', '下回合'],
        ];
        await p.setContent(`<style>
 *{box-sizing:border-box}body{background:#172a36;color:#f3e9d3;margin:0 26px;font-family:SimSun,serif}
 header{font-size:20px;display:flex;align-items:center;justify-content:space-between;height:60px;border-bottom:1px solid #79694f}
 b{font:18px Georgia;letter-spacing:3px;color:#f3d09c}small{color:#b4d3d6;font-size:15px}
 main{display:flex;justify-content:space-between;padding-top:17px}section{text-align:center;font-size:17px}
 img{display:block;margin-top:11px;border-radius:4px}img.desktop{width:182px;margin:12px auto 8px}
 img.phone{width:65px;margin:0 auto}
 </style><header><b>THE END</b><span>01　青蓝圆槽</span><small>上排桌面局部　/　下排横屏模拟</small></header>
 <main>${entries.map(([key, name]) => `<section>${name}<img class="desktop" src="${url('desktop', key)}"><img class="phone" src="${url('landscape', key)}"></section>`).join('')}</main>`);
        await p.evaluate(() =>
            Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])
        );
        await p.screenshot({
            path: path.join(__dirname, 'selected', 'stamina.png'),
            fullPage: true,
        });
    } finally {
        await browser.close();
    }
}
module.exports = board;
if (require.main === module)
    board().catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
