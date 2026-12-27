// Review board only. The images are high-DPI screen captures; no mock status text is drawn here.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path');
const { chromium } = require('playwright');
function frame(id) {
    const bytes = fs.readFileSync(path.join(__dirname, 'frames', id + '.png'));
    return '<img src="data:image/png;base64,' + bytes.toString('base64') + '">';
}
const choices = [
    ['00', '原版'],
    ['A', '精修原版'],
    ['B', '暗石细框'],
    ['C', '无框悬浮'],
];
const refined = [
    ['C', '原稿'],
    ['C1', '去边'],
    ['C2', '收细'],
    ['C3', '并排'],
];
const heading = (title, sub) =>
    `<header><b>THE END</b><h1>${title}</h1><span>${sub}</span></header>`;
const name = ([key, label]) => `<section><b>${key}</b><span>${label}</span></section>`;
const css = `<meta charset="UTF-8"><style>
*{box-sizing:border-box}body{margin:0;background:#101824;color:#f0e7d7;font:21px "Noto Serif SC",SimSun,serif;padding:0 32px 24px}
header{display:flex;align-items:center;height:80px;border-bottom:1px solid #806950;gap:32px}
header b{font:21px Georgia,serif;letter-spacing:4px;color:#eac891}
header span{margin-left:auto;color:#bbc7d5;font-size:17px;letter-spacing:1px}
h1{font-size:26px;font-weight:500;margin:0;letter-spacing:2px}
.grid{display:grid;gap:13px;grid-template-columns:140px 390px 402px 402px;align-items:center}
.grid img{width:100%;border-radius:5px;display:block} h3{font-size:19px;font-weight:normal;text-align:center;color:#d9cfb8;margin:23px 0 4px;letter-spacing:1.5px}
section{display:flex;flex-direction:column;gap:9px;padding-left:6px}
section b{font:30px Georgia;color:#ebc790}
section span{font-size:20px}
footer{display:flex;justify-content:space-between;margin-top:22px;padding:18px 0 0;font-size:17px;letter-spacing:1px;color:#b8c5d4;border-top:1px solid #3d4752}
.wide{display:grid;grid-template-columns:1fr 1fr;column-gap:21px}
.wide article section{padding:15px 0 12px;flex-direction:row;gap:15px;align-items:center}
.wide img{width:100%;display:block;border-radius:4px}
</style>`;
async function build() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage();
        async function page(key, w, html) {
            await p.setViewportSize({ width: w, height: 340 });
            await p.setContent(css + html);
            await p.evaluate(() =>
                Promise.all([
                    document.fonts.ready,
                    ...[...document.images].map((im) => im.decode()),
                ])
            );
            await p.screenshot({ path: path.join(__dirname, key + '.png'), fullPage: true });
        }
        const groups = ['player', 'crow', 'lizard'];
        const rows = choices
            .map(
                (v) => name(v) + groups.map((g) => frame('desk-wounded-' + v[0] + '-' + g)).join('')
            )
            .join('');
        await page(
            'comparison',
            1437,
            heading('生命条与状态图标', '第 3 回合　 /　 同帧对照') +
                '<main class="grid"><h3></h3><h3>主角　·　格挡与减伤</h3><h3>偷灰鸦　·　护甲、虚弱与易伤</h3><h3>埋砂蜥　·　虚弱</h3>' +
                rows +
                '</main>' +
                '<footer><span>双怪战斗　 /　 实机局部放大</span><span>青色叠甲　减伤　　　金色断剑　虚弱　　　红色裂盾　易伤</span></footer>'
        );
        const cleaner = refined
            .map(
                (v) => name(v) + groups.map((g) => frame('desk-wounded-' + v[0] + '-' + g)).join('')
            )
            .join('');
        await page(
            'refined',
            1437,
            heading('C　·　血条与状态', '同一回合　 /　 实机局部放大') +
                '<main class="grid"><h3></h3><h3>主角</h3><h3>偷灰鸦</h3><h3>埋砂蜥</h3>' +
                cleaner +
                '</main>'
        );
        for (const [prefix, title] of [
            ['desk-wounded', '战斗全景'],
            ['phone-wounded', '手机横屏'],
            ['desk-opening', '无状态开局'],
            ['desk-boss', '低生命与首领'],
        ]) {
            const content = choices
                .map((v) => '<article>' + name(v) + frame(prefix + '-' + v[0]) + '</article>')
                .join('');
            await page(
                prefix + '-board',
                prefix.startsWith('phone') ? 1773 : 2005,
                heading(title, 'Pink / Cocos　 ·　 Web Desktop') +
                    '<main class="wide">' +
                    content +
                    '</main>'
            );
            const trial = refined
                .map((v) => '<article>' + name(v) + frame(prefix + '-' + v[0]) + '</article>')
                .join('');
            await page(
                prefix + '-c',
                prefix.startsWith('phone') ? 1773 : 2005,
                heading('C　·　' + title, 'Pink / Cocos　 ·　 Web Desktop') +
                    '<main class="wide">' +
                    trial +
                    '</main>'
            );
        }
    } finally {
        await b.close();
    }
}
build().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
