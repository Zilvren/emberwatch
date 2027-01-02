'use strict';
// Inspect the actual map in a disposable Web Desktop session; no game saves.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { servePreview } = require('../serve-preview.cjs');
const { snapshotWeb } = require('./web-snapshot.cjs');
const launch = require('../playwright.config.json').browser.launchOptions;
const { ambience, forest } = require('../../assets/config/presentation/terrace.json');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'terrace-motion');
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
const active = ambience.speed > 0 && !!(ambience.grass || ambience.trees || ambience.water || ambience.haze || ambience.motes);

function readMap() {
    const host = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
        .find(node => node.node.activeInHierarchy);
    if (!host) return null;
    const context = host.inspect();
    const sprite = host.terrain.getChildByName('StarlitTerrace')?.getComponent(cc.Sprite);
    const material = sprite?.customMaterial;
    const time = material?.getProperty('weatherClock');
    const values = material?.getProperty('ambience');
    const layer = host.terrain.getChildByName('TerraceForest');
    return {
        context, elapsed: host.terrainFilter.elapsed, phase: time?.x,
        texture: sprite?.spriteFrame?.name, shader: material?.effectAsset?.name,
        values: values && [values.x, values.y, values.z, values.w],
        bands: layer?.children.map(n=>n.name),
        trees: layer?.children.reduce((s,n)=>s+n.children.length-1,0),
        order: host.terrain.children.map(n=>n.name).slice(0,3),
    };
}

async function waitReady(page, phase) {
    await page.waitForFunction(name => {
        const ui = window.__emberUI?.snapshot();
        return ui?.ready && !ui.busy && !ui.handMotion?.dealing && ui.phase === name;
    }, phase, { timeout: 65000 });
    await page.waitForTimeout(320);
}

async function press(page, action) {
    const [x,y] = await page.evaluate(id => {
        const r = cc.game.canvas.getBoundingClientRect();
        const hit = window.__emberUI.snapshot().hits.find(item => item.id === id && item.enabled);
        if (!hit) throw Error('Unavailable action ' + id);
        const scale = Math.min(r.width / 1440, r.height / 900);
        return [r.x + r.width/2 + (hit.x + hit.width/2 - 720) * scale,
            r.y + r.height/2 + (hit.y + hit.height/2 - 450) * scale];
    }, action);
    await page.mouse.click(x,y);
}

async function checkMapControls(page) {
    const controls = await page.evaluate(() => {
        const scene = cc.director.getScene();
        const rail = scene.getComponentInChildren('GameDirector').mapBar.bar;
        const pack = rail.getChildByName('Pack');
        const map = scene.getComponentsInChildren('ParchmentOnionMap').find(m => m.node.activeInHierarchy);
        const glyph = name => map.zoomBarRoot.getComponentsInChildren(cc.Button)
            .find(b => b.node.name === name)?.node.getChildByName('Icon')?.getComponent(cc.Sprite).spriteFrame?.name;
        return {
            labels: rail.getComponentsInChildren(cc.Label).map(l => l.node.name).sort(),
            area: !!rail.getChildByName('Area'),
            packAction: pack.getComponent('ButtonAction').actionId,
            packOffset: pack.getChildByName('PackGlyph').position.x,
            overview: glyph('ZoomOverviewBtn'),
            legend: glyph('ZoomLegendBtn'),
        };
    });
    assert.deepEqual(controls, {
        labels: ['DeckValue', 'HealthValue', 'SuppliesValue'],
        area: false, packAction: 'supply-bag', packOffset: 0,
        overview: 'terrace-overview', legend: 'terrace-legend',
    });
}

// Exercise the actual scene hierarchy with all unrelated animation paused.
// A hidden forest must reveal a complete static painting, and switching off
// the terrain must leave all tree sprites independently visible.
async function verifyTrees(page) {
    await page.setViewportSize({width:1920, height:1080});
    await page.waitForFunction(() => {
        const m = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
            .find(node => node.node.activeInHierarchy);
        const { width, height } = cc.game.canvas.getBoundingClientRect();
        return width === 1920 && height === 1080 &&
            Math.abs(m.terraceSize.width / m.terraceSize.height - width / height) < .01;
    }, null, {timeout: 10000});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    await page.evaluate(() => {
        cc.director.pause();
        const m = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
            .find(node => node.node.activeInHierarchy);
        for (const child of m.terrain.children)
            child.active = ['StarlitTerrace','TerraceForest'].includes(child.name);
        m.showOverview(true);
        m.terrainFilter.material.setProperty('ambience', new cc.Vec4());
    });
    const frame = async (label, t, showForest, showGround = true) => {
        const stats = await page.evaluate(({t, showForest, showGround}) => {
            const m = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
                .find(node => node.node.activeInHierarchy);
            const trees = m.terrain.getChildByName('TerraceForest');
            m.terrain.getChildByName('StarlitTerrace').active = showGround;
            trees.active = showForest;
            m.terrainFilter.elapsed = t;
            m.terrainFilter.update(0);
            const first = trees.children.flatMap(n => n.children.slice(1))[0];
            const trunk = first.getChildByName('Trunk'), crown = first.getChildByName('Crown');
            return {root: [trunk.worldPosition.x, trunk.worldPosition.y, trunk.angle],
                tip: crown.children[0].angle, crown: crown.angle};
        }, {t, showForest, showGround});
        await page.waitForTimeout(160);
        const png = PNG.sync.read(await page.screenshot({path:path.join(output, label + '.png')}));
        return {stats, png};
    };
    const changes = (a,b) => {
        let n=0;
        for (let k=1;k<a.png.data.length;k+=4)
            if (Math.abs(a.png.data[k]-b.png.data[k])>3) n++;
        return n;
    };
    const a = await frame('pine-lift',1,true), b = await frame('pine-drop',3.5,true);
    assert.deepEqual(a.stats.root,b.stats.root);
    const c = await frame('understory',1,false), d = await frame('ground-only',3.5,false);
    assert.equal(changes(c,d),0,'A tree effect still distorts the painting');
    const motion = changes(a,b);
    const expected = active && ambience.trees >= .1;
    if (expected) {
        assert.notEqual(a.stats.tip,b.stats.tip);
        assert.notEqual(a.stats.crown,b.stats.crown);
        assert.ok(motion > 0,'Sprays are static');
    } else if (!active || !ambience.trees) assert.equal(motion,0);
    const coverage = changes(b,d);
    assert.ok(coverage>500,'The tree layer does not cover the ground');
    await frame('forest-only',1,true,false);
    await page.evaluate(() => cc.director.resume());
    return {motion,coverage};
}

async function verify(page, origin) {
    const state = () => page.evaluate(() => window.__survivalGame.exportState());
    const capture = name => page.screenshot({path: path.join(output, name + '.png')});
    await page.goto(origin + '/?save=off&preview=map&seed=17');
    await waitReady(page, 'map');
    await checkMapControls(page);
    const before = await state();
    const first = await page.evaluate(readMap);
    assert.equal(first.context.mode, 'star-terrace');
    assert.ok(first.shader.endsWith('/terrace-detail'));
    assert.deepEqual(first.values.map(x => +x.toFixed(4)),
        [ambience.grass, ambience.water, ambience.haze, ambience.motes]);
    assert.equal(first.phase < 0, !active);
    assert.deepEqual(first.bands,['far','middle','near'].filter(b=>forest[b]));
    assert.deepEqual(first.order,['StarlitTerrace','TerraceForest','ExplorationFog']);
    assert.equal(first.trees>0,first.bands.length>0);
    const a = PNG.sync.read(await capture('opening'));
    await page.waitForTimeout(720);
    const b = PNG.sync.read(await capture('after'));
    const second = await page.evaluate(readMap);
    assert.equal(second.elapsed > first.elapsed, active);
    assert.deepEqual(first.context, second.context, 'Animation must not redraw the map or update its camera');
    // Ignore the top rail, which can change by one channel level between
    // separate captures even when the full map underneath is static.
    const terrainStart = 4 * a.width * Math.ceil(a.height * 0.08);
    let moved = 0;
    for (let i = terrainStart; i < a.data.length; i += 4) {
        if (Math.abs(a.data[i + 1] - b.data[i + 1]) > 3) moved++;
    }
    if (ambience.grass >= .4 && ambience.speed >= .5) assert.ok(moved > 800, 'Wind missing on meadow');
    await page.emulateMedia({reducedMotion:'reduce'});
    // Media changes and the map's render tick run independently. Wait for the
    // actual static flag and shader before capturing the two reference frames.
    await page.waitForFunction(() => {
        const map = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
            .find(c => c.node.activeInHierarchy);
        const flag = map?.terrain.getChildByName('Landmarks')?.getChildByName('hero-token');
        return flag?.getComponent(cc.Sprite)?.enabled && !flag.getChildByName('WindFlag')?.active &&
            map.terrain.getChildByName('StarlitTerrace').getComponent(cc.Sprite)
                .customMaterial?.getProperty('weatherClock')?.x === -1;
    }, null, {timeout: 5000});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const still = await page.evaluate(readMap);
    assert.equal(still.phase, -1);
    const frame = PNG.sync.read(await capture('still'));
    await page.waitForTimeout(260);
    assert.equal((await page.evaluate(readMap)).elapsed, still.elapsed);
    const later = PNG.sync.read(await capture('still-after'));
    assert.ok(frame.data.subarray(terrainStart).equals(later.data.subarray(terrainStart)),
        'Reduced motion must be still');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForFunction(expected => {
        const map = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
            .find(c => c.node.activeInHierarchy);
        return !matchMedia('(prefers-reduced-motion: reduce)').matches &&
            (map.terrain.getChildByName('StarlitTerrace').getComponent(cc.Sprite)
                .customMaterial.getProperty('weatherClock').x >= 0) === expected;
    }, active, {timeout:5000});
    const resumed = await page.evaluate(readMap);
    assert.equal(resumed.phase >= 0, active);
    const setZoom = z => page.evaluate(zoom => {
        const map = cc.director.getScene().getComponentsInChildren('ParchmentOnionMap')
            .find(n => n.node.activeInHierarchy);
        if (zoom) map.setLinearZoom(zoom, true);
        else map.showOverview(true);
    }, z);
    await setZoom(0);
    await page.waitForTimeout(250);
    const wide = await page.evaluate(readMap);
    assert.equal(wide.context.zoom, +wide.context.overviewZoom.toFixed(3));
    assert.equal(wide.context.paintCount, resumed.context.paintCount);
    await capture('overview');
    await setZoom(1.8);
    await page.waitForTimeout(200);
    const near = await page.evaluate(readMap);
    assert.equal(near.context.paintCount, resumed.context.paintCount);
    assert.ok(near.elapsed >= resumed.elapsed);
    await capture('zoom');
    await page.setViewportSize({width:844, height:390});
    await page.waitForTimeout(440);
    const phone = await page.evaluate(readMap);
    await checkMapControls(page);
    assert.equal(phone.phase >= 0, active);
    await capture('phone');
    await page.setViewportSize({width:390, height:844});
    await page.waitForTimeout(440);
    const narrow = await page.evaluate(readMap);
    assert.ok(narrow.context.portrait);
    assert.equal(narrow.context.mode, 'star-terrace');
    assert.equal(narrow.texture,first.texture);
    assert.deepEqual(narrow.order,first.order);
    await page.waitForTimeout(200);
    assert.equal((await page.evaluate(readMap)).elapsed > narrow.elapsed, active);
    await capture('portrait');
    // The desktop sidebar can be taller than wide. This must only change
    // the framing, including when the camera was already in overview mode.
    await setZoom(0);
    for(const [width,height] of [[896,1202],[900,900],[901,900],[900,901]]){
        await page.setViewportSize({width,height});
        await page.waitForTimeout(410);
        const frame=await page.evaluate(readMap);
        assert.equal(frame.context.mode,'star-terrace');
        assert.equal(frame.context.zoom, +frame.context.overviewZoom.toFixed(3));
        assert.deepEqual(frame.context.nodes.map(n=>n.id),first.context.nodes.map(n=>n.id));
        assert.equal(await page.evaluate(()=>{
            const bar=cc.director.getScene().getComponentInChildren('GameDirector').mapBar.bar;
            return bar.getChildByName('TerraceStoneRail')?.activeInHierarchy;
        }),true);
    }
    await page.setViewportSize({width:1440, height:900});
    await page.waitForTimeout(450);
    const restored = await page.evaluate(readMap);
    assert.equal(restored.phase >= 0, active);
    assert.deepEqual(await state(), before, 'Changing the map view must not change the game');
    const forestPixels = first.trees ? await verifyTrees(page) : undefined;
    await page.setViewportSize({width:1440, height:900});
    await page.goto(origin + '/?save=off&preview=encounter&seed=17&enemy=s04&partner=s05');
    await waitReady(page,'battle');
    const original = await state();
    await press(page,'map');
    await page.waitForFunction(() => window.__emberUI.snapshot().overlay === 'map');
    await page.waitForTimeout(320);
    const overlay = await page.evaluate(readMap);
    assert.equal(overlay.context.mode,'star-terrace');
    assert.equal(overlay.phase >= 0, active);
    assert.equal(overlay.trees, first.trees);
    assert.ok(overlay.context.nodes.every(n=>!n.actionId));
    await capture('read-only');
    await page.setViewportSize({width:896,height:1202});
    await page.waitForTimeout(500);
    const sidebar=await page.evaluate(readMap);
    assert.equal(sidebar.context.mode,'star-terrace');
    assert.ok(sidebar.context.nodes.every(n=>!n.actionId));
    await capture('read-only-narrow');
    await page.setViewportSize({width:1440,height:900});
    await page.waitForTimeout(480);
    await press(page,'modal-close');
    await page.waitForFunction(() => !window.__emberUI.snapshot().overlay);
    assert.deepEqual(await state(),original);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    return {shader:first.shader, texture:first.texture, values:first.values, trees:first.trees, bands:first.bands,
        forestPixels, pixelsChanged:moved,
        elapsed:[first.elapsed,second.elapsed,still.elapsed,resumed.elapsed,near.elapsed],
        zoom:[first.context.zoom,wide.context.zoom,near.context.zoom], readonly:overlay.context.mode};
}

async function run() {
    fs.mkdirSync(output,{recursive:true});
    const snapshot=snapshotWeb(path.join(root,'build/web-desktop'));
    const server=servePreview({port:0,label:'Map motion',directory:snapshot.directory});
    let browser;
    try {
        await once(server,'listening');
        // Keep exact pixel assertions on a reproducible local WebGL backend.
        // The normal compositor sometimes varies by one colour level at edges.
        browser = await chromium.launch({
            ...launch,
            args: [...(launch.args || []), '--mute-audio', '--deterministic-mode',
                '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'],
        });
        const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'no-preference'});
        const errors=[];
        page.on('pageerror',err=>errors.push(err.message));
        page.on('console',msg=>{if(msg.type()==='error'||/Terrain detail unavailable|shader error|failed to compile/i.test(msg.text()))errors.push(msg.text())});
        const result=await verify(page,'http://127.0.0.1:'+server.address().port);
        assert.deepEqual(errors,[]);
        fs.writeFileSync(path.join(output,'report.json'), JSON.stringify(result,null,2));
        console.log(result);
    } finally {
        await browser?.close();
        server.closeAllConnections();
        server.close();
        snapshot.dispose();
    }
}
run().catch(e=>{console.error(e);process.exitCode=1});
