// Editable artwork for the M3 node and navigation sprite sheet. Explicit authoring only.
const { chromium } = require('playwright');
const path = require('node:path');
const { glyphs, columns, tile } = require('../assets/game/core/content/terrace.json');
const ink = '#100f1b',
    gold = '#efd096',
    pale = '#fff0ce',
    aqua = '#78ece2';
const defs = `<defs>
<linearGradient id="brass" x2=".22" y2="1"><stop stop-color="#fff0be"/><stop offset=".48" stop-color="#dbac67"/><stop offset="1" stop-color="#9d6a40"/></linearGradient>
<linearGradient id="steel" x2="1" y2=".3"><stop stop-color="#91bfd1"/><stop offset=".47" stop-color="#fff5dc"/><stop offset="1" stop-color="#638198"/></linearGradient>
<linearGradient id="red" x2=".2" y2="1"><stop stop-color="#ffb482"/><stop offset=".45" stop-color="#e26152"/><stop offset="1" stop-color="#8c3140"/></linearGradient>
<linearGradient id="cyan" x2=".6" y2="1"><stop stop-color="#e7ffff"/><stop offset=".45" stop-color="#66eced"/><stop offset="1" stop-color="#147b9b"/></linearGradient>
<g id="blade" stroke="${ink}" stroke-width="3" stroke-linejoin="round">
<path d="M10 8l11 3 27 30-7 7-29-28Z" fill="url(#steel)"/>
<path d="M11 9l32 36-3 2-29-28Z" fill="#658199" stroke="none"/>
<path d="M38 32l-5 8 12-11 1 5-13 13-5-1 10-10zm2 13 5-5 9 10-4 4Z" fill="url(#brass)"/>
<circle cx="52" cy="52" r="4" fill="${gold}"/><path d="M31 47l16-16" stroke="${pale}" stroke-width="1.5"/>
</g>
</defs>`;
const art = {
    monster: '<use href="#blade" transform="translate(64) scale(-1 1)"/><use href="#blade"/>',
    elite: `<path fill="url(#red)" d="M5 7l18 14 9-8 9 8L59 7l-4 21-6 5-1 13-16 12-16-12-1-13-6-5Z"/>
 <path d="M9 13l13 10-7 5Zm46 0L42 23l7 5Z" fill="#ffe4a1" stroke="none"/>
 <path d="M15 27l14 5-1 9-9-4zm34 0-14 5 1 9 9-4Z" fill="${ink}" stroke="none"/>
 <path d="M19 31l7 4-4 1Zm26 0-7 4 4 1ZM32 20l3 5-3 5-3-5Z" stroke="none" fill="#fff4cf"/><path d="m27 46 5 5 5-5" fill="#461b27" stroke-width="2"/>`,
    boss: `<path d="M4 7l15 9 4 7 9-16 9 16 5-7 14-9-4 21-8 7v11L32 60 16 46V35l-8-7Z" fill="url(#brass)"/>
 <path d="M11 18l11 9 10-7 10 7 11-9-4 9-6 5 1 11-12 12-12-12 1-11-6-5Z" fill="#422633" stroke-width="1.5"/>
 <path d="M19 30l10 4 3 18 3-18 10-4-5 9-4 2-4 12-4-12-4-2Z" fill="#ffce81" stroke="none"/>
 <path d="M31 6l5 9-4 6-5-6Z" fill="#f9e6ab" stroke-width="2"/><path d="m21 34 6 3m16-3-6 3" stroke="#fff5cc" stroke-width="2.5"/>`,
    chest: `<path d="M6 27q0-12 10-13h32q10 1 10 13v25H6Z" fill="#975c3b"/><path d="M7 24q0-9 10-9h30q10 0 10 9Z" fill="#d59659" stroke="none"/>
 <path d="M5 29h54v7H5ZM14 15h6v36h-6zm30 0h6v36h-6Z" fill="url(#brass)" stroke-width="2.2"/>
 <path d="M26 28h12v11l-6 4-6-4Z" fill="${pale}" stroke-width="2.5"/><path d="M32 33v4" stroke-width="3"/>`,
    campfire: `<path d="m10 57 43-9M11 48l42 9" fill="none" stroke-width="9"/><path d="m10 57 43-9M11 48l42 9" stroke="#d6a76c" stroke-width="3"/>
 <path d="M31 3c2 15-15 15-13 29l-6-7c-7 18 10 26 20 26 18 0 26-15 17-33l-5 9Q44 12 31 3Z" fill="#fa7943"/>
 <path d="M32 17c2 10-19 23-3 30 11 4 18-7 12-15l-5 4Q39 26 32 17Z" stroke="none" fill="#ffe291"/>`,
    unknown: `<path d="M32 4 58 32 32 60 6 32Z" fill="#181929"/><path d="M32 6 56 32 32 58 8 32Z" stroke="${gold}" stroke-width="2.6" fill="none"/>
 <path d="M24 25c0-10 16-10 16 0q0 5-5 7-4 2-4 6" stroke="${pale}" stroke-width="5.5" fill="none"/><circle cx="31" cy="45" r="3" fill="${pale}" stroke="none"/>`,
    rift: `<path d="M32 2 48 27 39 55 32 62 25 55 16 27Z" fill="url(#cyan)"/><path d="m32 8 1 44-11-24Z" fill="#dcffff" stroke="none"/><path d="m37 24 5 4-8 23Z" fill="#337895" stroke="none"/>`,
    hero: `<path d="M31 4 56 17v27L32 60 8 44V17Z" fill="#0f2332"/>
 <path d="M32 6 54 18v25L32 57 10 43V18Z" fill="none" stroke="${gold}" stroke-width="2.5"/>
 <path d="M32 14 47 43 32 36 17 43Z" stroke="none" fill="${aqua}"/><path d="M32 15v21l-14 6Z" fill="#e3ffff" stroke="none"/>`,
    gate: `<path d="M17 30V20a15 15 0 1 1 30 0v10" stroke-width="11" fill="none"/><path d="M17 30V20a15 15 0 1 1 30 0v10" stroke="${gold}" stroke-width="5" fill="none"/>
 <rect x="8" y="24" width="48" height="33" rx="6" fill="url(#brass)"/>
 <path d="M29 43a6 6 0 1 1 6 0l1 7h-8Z" fill="${ink}" stroke="none"/>`,
    start: `<path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="10" fill="none"/><path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="4" stroke="${gold}" fill="none"/>`,
    hidden: `<circle r="11" cx="32" cy="32" fill="#1d293c"/><circle r="9" cx="32" cy="32" stroke="#adbccd" stroke-width="2.6" fill="none"/><circle r="3" cx="32" cy="32" fill="#bacede" stroke="none"/>`,
    hp: '<path fill="url(#red)" d="M32 57 9 34C-5 14 17-2 32 17 49-2 69 15 55 34Z"/><path d="M13 24q0-9 10-8" stroke="#ffd9be" fill="none"/>',
    supplies:
        '<path fill="url(#brass)" d="M7 18 32 6l25 12v29L32 59 7 47Z"/><path d="M8 18l24 12 24-12M32 30v28M20 12l24 12v12" fill="none"/>',
    deck: `<g fill="#151e2d" stroke="${gold}" stroke-width="4"><path d="m5 19 21-8 12 34-21 8Z"/><path d="M16 9h26v39H16Z"/><path d="m34 7 25 8-13 42-25-8Z"/></g><path d="m43 20 4 14-11 9-3-14Z" fill="${pale}" stroke="none"/>`,
    overview: `<path d="M9 24V9h15m16 0h15v15m0 16v15H40m-16 0H9V40" stroke="${pale}" stroke-width="5" fill="none"/><path d="m32 18 12 14-12 14-12-14Z" fill="${gold}" stroke="none"/>`,
    locate: `<g stroke="${pale}" stroke-width="4" fill="none"><circle cx="32" cy="32" r="19"/><path d="M32 5v14m0 26v14M5 32h14m26 0h14"/></g><circle cx="32" cy="32" r="6" fill="${gold}" stroke="none"/>`,
    legend: `<g stroke="${pale}" stroke-width="4" fill="none"><path d="M5 9q15-1 27 6 10-7 27-6v41q-15-2-27 5-13-7-27-5Zm27 6v40M13 22l11 2m-11 8 11 2m18-11 9-2m-9 12 9-2"/></g>`,
    floor: '<path d="M5 43l27 14 27-14M5 32l27 14 27-14" fill="none" stroke="#e9c78b" stroke-width="5"/><path d="M4 21 32 7l28 14-28 14Z" fill="url(#brass)"/>',
    bag: '<path d="M24 14a8 8 0 0 1 16 0M10 25q0-11 10-11h24q10 0 10 11v30H10Z" fill="url(#brass)"/><path d="M11 24q21 14 42 0M21 55V40h22v15M32 28v7" fill="none"/>',
    settings: `<g stroke="${gold}" fill="none" stroke-width="5"><path d="m26 6 12 0 2 7 6 3 7-1 5 9-5 5v6l5 5-5 9-7-1-6 3-2 7H26l-2-7-6-3-7 1-5-9 5-5v-6l-5-5 5-9 7 1 6-3Z"/><circle cx="32" cy="32" r="9"/></g>`,
};
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({
            viewport: { width: columns * tile, height: Math.ceil(glyphs.length / columns) * tile },
        });
        const shapes = glyphs.map((key, i) => {
            if (!art[key]) throw Error('Unknown icon ' + key);
            return `<g transform="translate(${(i % columns) * 64} ${Math.floor(i / columns) * 64})">${art[key]}</g>`;
        });
        await page.setContent(
            `<style>body{margin:0}</style><svg viewBox="0 0 ${columns * 64} ${Math.ceil(glyphs.length / columns) * 64}" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6">${defs}${shapes.join('')}</svg>`
        );
        await page.screenshot({
            path: path.resolve(__dirname, '../assets/resources/art/onion-map/terrace-icons.png'),
            omitBackground: true,
        });
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
