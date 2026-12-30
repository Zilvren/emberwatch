// Lay out unaltered real Cocos screenshots at a common scale in the review document.
const fs = require('node:fs'),
    path = require('node:path');
const { chromium } = require('playwright');
const { base } = require('./fixture.cjs');
require(path.join(base, 'tools/stage-art-review.cjs')).runReview(__filename);
const cfg = require('./study.json');
const layouts = Object.entries(cfg.layouts);
const panel = (file, title, k = 0.86, w = 602, h = 400, y = 423) => {
    const src = fs.readFileSync(path.join(__dirname, file + '.png')).toString('base64');
    return (
        '<section><h2>' +
        title +
        '</h2><div style="width:' +
        w +
        'px;height:' +
        h +
        'px"><img src="data:image/png;base64,' +
        src +
        '" style="width:' +
        1440 * k +
        'px;left:' +
        (w / 2 - 720 * k) +
        'px;top:' +
        (h / 2 - y * k) +
        'px"></div></section>'
    );
};
const css =
    '*{box-sizing:border-box;margin:0}body{background:#0e1521;color:#f1e8d4;font-family:"Noto Serif SC",SimSun,serif;padding:20px 24px 26px;display:grid;gap:18px 14px; width:max-content}h2{font-size:18px;letter-spacing:2px;font-weight:600;padding:0 1px 10px}b{color:#dfb978;font-family:Georgia,serif;margin-right:13px}div{overflow:hidden;position:relative}img{position:absolute}';
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width: 1600, height: 1640 } });
        const render = async (name, columns, panels) => {
            await page.setContent(
                '<!doctype html><meta charset="utf-8"><style>' +
                    css +
                    'body{height:max-content;align-content:start;grid-template-columns:repeat(' +
                    columns +
                    ',max-content)}</style><body>' +
                    panels.join('') +
                    '</body>'
            );
            await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
            await page.locator('body').screenshot({ path: path.join(__dirname, name + '.png') });
        };
        await render(
            'board',
            2,
            layouts.flatMap(([key, l]) => [
                panel(
                    key + '-open',
                    '<b>' + key + '</b>' + l.name + '　·　押注',
                    0.91,
                    622,
                    420,
                    423
                ),
                panel(
                    key + '-advance',
                    '<b>' + key + '</b>' + l.name + '　·　前进',
                    0.91,
                    622,
                    420,
                    423
                ),
            ])
        );
        await render('wager', 2, [
            panel('O-open', '<b>00</b>原界面', 0.73, 637, 437, 417),
            panel('B-open', '<b>B</b>待选', 0.93, 637, 437, 421),
            panel('B-single', '<b>B</b>单押', 0.93, 637, 437, 421),
            panel('B-double', '<b>B</b>双押', 0.93, 637, 437, 421),
        ]);
        await render('advance', 2, [
            panel('O-advance', '<b>00</b>原界面', 0.74, 637, 355, 419),
            panel('B-pair', '<b>B</b>剩两种花色', 0.93, 637, 355, 422),
            panel('B-advance', '<b>B</b>剩三种花色', 0.93, 637, 355, 422),
            panel('B-round', '<b>B</b>新一轮', 0.93, 637, 355, 422),
        ]);
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
