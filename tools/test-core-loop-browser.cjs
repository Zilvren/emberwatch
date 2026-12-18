const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const active = new Map([
    ['browser-core-loop', ''], ['browser-card-foley', 'foley'], ['browser-labyrinth-audio', 'music'],
]);
const selected = process.argv[2] || process.env.CORE_LOOP_BROWSER_SCENARIO || 'browser-core-loop';
if (active.has(selected)) {
    const result = require('node:child_process').spawnSync(process.execPath,
        [path.join(__dirname, 'test-production-web.cjs'), active.get(selected)].filter(Boolean), { stdio: 'inherit' });
    if (result.error) throw result.error;
    process.exit(result.status ?? 1);
}
const { chromium } = require('playwright');
const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(file => fs.existsSync(file));
const scenarioName = selected;
if (!/^browser-[a-z0-9-]+$/.test(scenarioName)) throw new Error('Invalid browser scenario name');
const baseUrl = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:7457/';
const relativeOutput = 'output/playwright/core-loop/' + scenarioName;
const output = path.join(root, relativeOutput);
fs.mkdirSync(output, { recursive: true });
const report = {
    project: 'The end', date: new Date().toISOString(), passed: false,
    platform: 'Pink/Cocos web-desktop', viewports: ['1440x900', '1024x768'],
    scenario: scenarioName,
    preparation: 'Archived QA scenario using isolated browser storage.',
    runtimeErrors: [], consoleErrors: [],
};
(async () => {
    const browser = await chromium.launch({
        headless: true,
        ...(executable ? { executablePath: executable } : {}),
    });
    let page;
    try {
        const record = scenarioName === 'browser-tide-motion';
        page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: record ? 'no-preference' : 'reduce',
            ...(record ? {recordVideo:{dir:output,size:{width:1152,height:720}}} : {}) });
        page.on('pageerror', error => report.runtimeErrors.push(String(error)));
        page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
        const helper = fs.readFileSync(path.join(__dirname, 'browser-helper.js.txt'), 'utf8');
        const scenario = fs.readFileSync(path.join(__dirname, scenarioName + '.js.txt'), 'utf8');
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        const code = (helper + '\n' + scenario)
            .replaceAll('output/playwright/', relativeOutput + '/')
            .replaceAll('http://127.0.0.1:7457/', baseUrl);
        report.checks = await new AsyncFunction('page', 'runtimeErrors', code)(page, report.runtimeErrors);
        report.passed = report.checks?.passed !== false && !report.runtimeErrors.length && !report.consoleErrors.length;
    } catch (error) {
        report.error = String(error.stack || error);
        if (page && !page.isClosed()) {
            await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});
            report.lastState = await page.evaluate(()=>{
                const u=globalThis.__emberUI?.snapshot();
                return u && {phase:u.phase,busy:u.busy,selected:u.selectedCard,hero:u.heroMotion,rig:u.heroRig?.actor, hp:globalThis.__survivalGame.battle?.hp, events:globalThis.__tideCastEvents};
            }).catch(()=>null);
        }
    } finally {
        const video=page?.video();
        if (video) {
            await page.close();
            await video.saveAs(path.join(output,'tide-encounters.webm'));
            await video.delete();
        }
        await browser.close();
        fs.writeFileSync(path.join(output, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
    }
    console.log(JSON.stringify(report, null, 2));
    if (!report.passed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
