// Browser contact sheet. Each visible region is part of an unmodified native game capture.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const scenes = [
    ['desktop-scout-open-idle', '探路犬', '移开鼠标'],
    ['desktop-scout-open-inspect', '探路犬', '悬停查看'],
    ['desktop-scout-guard-inspect', '探路犬', '打出一张防御后'],
    ['desktop-repeat-guard-inspect', '脊骨蛙', '第二回合 · 同样有 5 点格挡'],
];
const presentation = `<meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;padding:0 24px 24px;background:#101926;color:#ece4d6;font:21px SimSun,serif}
h1{font:inherit;font-size:25px;letter-spacing:2px;margin:0;line-height:78px;border-bottom:1px solid #7a6855}
b{color:#d8b37d;font:20px Georgia;letter-spacing:3px;margin-right:44px}
main{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px}
h2{font:inherit;color:#e6c997;margin:0;line-height:53px}
small{color:#c0cfdc;margin-left:25px;font-size:18px}
figure{width:100%;margin:0;aspect-ratio:740/442;position:relative;overflow:hidden;border-radius:6px}
img{width:194.5946%;position:absolute;left:-62.16%;top:-40.27%}
</style><h1><b>THE END</b>战斗意图与怪物能力</h1>`;
async function main() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 1546, height: 300 } });
        const rows = scenes.map(([name, subject, state]) => {
            const url =
                'data:image/png;base64,' +
                fs.readFileSync(path.join(__dirname, 'frames', name + '.png'), 'base64');
            return `<section><h2>${subject}<small>${state}</small></h2><figure><img src="${url}"></figure></section>`;
        });
        await p.setContent(presentation + '<main>' + rows.join('') + '</main>');
        await p.evaluate(() =>
            Promise.all([
                document.fonts.ready,
                ...Array.from(document.images, (img) => img.decode()),
            ])
        );
        await p.screenshot({ path: path.join(__dirname, 'hover.png'), fullPage: true });
    } finally {
        await b.close();
    }
}
main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
