// Render a comparison sheet from engine screenshots. No buttons are drawn in this file.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright');
const path = require('node:path'),
    fs = require('node:fs');
const native = process.argv.includes('--native');
const hybrid = !native && process.argv.includes('--edge');
const output = native
    ? path.join(__dirname, 'arc')
    : hybrid
      ? path.join(__dirname, 'hybrid')
      : __dirname;
const img = (name) =>
    'data:image/png;base64,' +
    fs.readFileSync(path.join(output, 'frames', name + '.png'), 'base64');
const variations = hybrid
    ? [
          ['01', '原轮廓'],
          ['A', '极细'],
          ['B', '细线'],
          ['C', '加重'],
      ]
    : [
          ['00', '原版'],
          ['01', '单向切角'],
          ['02', '弧形金托'],
          ['03', '双线横牌'],
      ];
const states = [
    ['normal', '常态'],
    ['hover', '悬停'],
    ['pressed', '按下'],
    ['focus', '焦点'],
    ['disabled', '禁用'],
];
const css = `<style>
*{box-sizing:border-box}body{margin:0;background:#201f23;color:#f2e7d6;font:18px SimSun,serif;-webkit-font-smoothing:antialiased}
header,.cap{display:flex;align-items:center;justify-content:space-between}
header{height:67px;margin:0 30px;border-bottom:1px solid #625541}
b{font:19px Georgia;letter-spacing:3px;color:#e6c190}header span{font-size:22px}small{font-size:16px;color:#b8afa5}
main{display:grid;margin:18px 25px 24px;grid-template-columns:70px repeat(4,1fr);gap:10px 14px;text-align:center;}
h2{margin:0 0 5px;font:22px SimSun;color:#f2e4ce}em{font:20px Georgia;font-style:normal;color:#dcba87}
i{font:18px SimSun;align-self:center;color:#d6cabb}
.tile{margin:auto;width:274px;height:118px;overflow:hidden;position:relative;border-radius:4px}
.tile img{display:block;position:absolute;width:320px;top:-25px;right:0}
.cap{height:44px;padding:0 28px;justify-content:flex-start;gap:18px} .cap small{margin-left:auto}
.strip{width:100%;height:300px;position:relative;overflow:hidden} .strip img{position:absolute;left:0;bottom:0;width:100%;display:block}
.phone .strip{height:151px}.phone .cap{padding:0 17px;font-size:16px}
</style>`;
async function main() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        async function save(key, html, width) {
            await page.setViewportSize({ width, height: 300 });
            await page.setContent('<meta charset="utf-8">' + css + html);
            await page.evaluate(() =>
                Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])
            );
            await page.screenshot({ path: path.join(output, key + '.png'), fullPage: true });
        }
        const heading = (name, note) =>
            '<header><b>THE END</b><span>' + name + '</span><small>' + note + '</small></header>';

        if (native) {
            const status = states
                .map(
                    ([key, title]) =>
                        `<section><h2>${title}</h2><div class="tile"><img src="${img('desktop-02-' + key)}"></div></section>`
                )
                .join('');
            const style =
                '<style>.gallery{display:flex;gap:12px;padding:24px 20px 30px;text-align:center}.gallery h2{margin-bottom:16px;font-size:19px}.gallery .tile{width:255px;height:113px}.gallery img{width:304px;top:-24px}</style>';
            await save(
                'states',
                style +
                    heading('结束回合　·　02 弧形金托', '正式构建　 /　 实机局部放大') +
                    `<div class="gallery">${status}</div>`,
                1364
            );
            return;
        }
        if (hybrid) {
            const designs = variations.slice(1);
            const card = (key, slot = 'full') =>
                `<div class="pic ${slot}"><img src="${img((slot === 'phonecut' ? 'phone' : 'desktop') + '-' + key + '-normal')}"></div>`;
            const roots = `<section class="parents"><em>01</em> 单向切角 ${card('01', 'sample')} <b>+</b> ${card('03', 'sample')} <em>03</em> 双线横牌</section>`;
            const compare = designs
                .map(
                    ([id, label]) => `<article><h2><em>${id}</em>　${label}</h2>${card(id)}
                <div class="sizes">${card(id, 'desktopcut')}${card(id, 'phonecut')}</div></article>`
                )
                .join('');
            const style = `<style>
            .parents{display:flex;align-items:center;justify-content:center;gap:16px;padding:22px 0;margin:0 30px;border-bottom:1px solid #453e39}
            .parents b{padding:0 14px} .parents em{margin-right:-8px}
            .choices{display:flex;justify-content:center;gap:20px;padding:27px 0 13px}
            .pic{overflow:hidden;position:relative;border-radius:5px}
            .pic img{position:absolute;right:0;top:50%;transform:translateY(-50%)}
            .full{width:345px;height:156px}.full img{width:416px}
            .sample{width:250px;height:100px}.sample img{width:302px}
            article h2{text-align:center;margin-bottom:18px}
            .sizes{display:flex;align-items:center;justify-content:space-around;gap:13px;padding:10px 0}
            .desktopcut{width:178px;height:77px}.desktopcut img{width:208px}
            .phonecut{width:78px;height:48px}.phonecut img{width:118px}
            footer{text-align:center;font-size:15px;color:#cfc2ad;letter-spacing:.5px;padding:0 0 20px;}
            </style>`;
            await save(
                'comparison',
                style +
                    heading('结束回合　·　单向双线', '01 + 03　 /　 线宽对照') +
                    roots +
                    '<section class="choices">' +
                    compare +
                    '</section><footer>上方为原稿　·　中排为实机局部放大　·　下排为桌面与手机横屏原尺寸</footer>',
                1140
            );
        }
        const columns = variations.map(([id, name]) => `<h2><em>${id}</em>　${name}</h2>`).join('');
        const values = states
            .map(
                ([state, caption]) =>
                    `<i>${caption}</i>` +
                    variations
                        .map(
                            ([id]) =>
                                `<div class=tile><img src="${img('desktop-' + id + '-' + state)}"></div>`
                        )
                        .join('')
            )
            .join('');
        await save(
            'states',
            heading('结束回合 · 交互状态', '战斗实机局部放大') +
                `<main><div></div>${columns}${values}</main>`,
            1280
        );
        const rows = (tag) =>
            variations
                .slice(1)
                .map(
                    ([id, title]) =>
                        `<div class=cap><em>${id}</em><span>${title}</span><small>${tag === 'desktop' ? '1440 × 900' : '844 × 390'}</small></div><div class=strip><img src="${img(tag + '-' + id)}"></div>`
                )
                .join('');
        await save('battle', rows('desktop'), 1440);
        await save('landscape', '<div class=phone>' + rows('phone') + '</div>', 844);
    } finally {
        await browser.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
