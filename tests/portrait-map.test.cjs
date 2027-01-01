const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const from = (file) => load(path.join(__dirname, '../assets/game', file + '.ts'));
const { FOUR_SUIT_SCENARIO, ASHEN_LABYRINTH_SCENARIO } = from('core/content/GameScenario');
const { generateExtractionMap } = from('core/content/ExtractionMap');
const { createExtractionProgress } = from('core/systems/ExtractionMapState');
const { buildParchmentMapView } = from('presentation/map/ExtractionMapViewModel');
const { PORTRAIT_ZOOM, portraitExits, portraitFocus } = from('presentation/map/PortraitMapLayout');

function game(seed = 17) {
    return {
        scenario: FOUR_SUIT_SCENARIO,
        phase: 'map',
        extractionMap: createExtractionProgress(generateExtractionMap(seed)),
    };
}

test('classic landscape keeps the 1440×900 parchment and right legend at 16:9, 16:10 and 4:3', () => {
    const g = game();
    g.scenario = ASHEN_LABYRINTH_SCENARIO;
    for (const [w, h] of [
        [1920, 1080],
        [1440, 900],
        [1024, 768],
    ]) {
        const m = buildParchmentMapView(g, '', w, h);
        assert.equal(m.portrait, undefined);
        assert.equal(m.fitScale, Math.min(w / 1440, h / 900));
        assert.deepEqual(
            [m.designWidth, m.designHeight, m.scrollX, m.scrollY, m.scrollWidth, m.scrollHeight],
            [1440, 900, -29, -9, 926, 734]
        );
        assert.deepEqual(
            [m.legendX, m.legendY, m.legendWidth, m.legendHeight],
            [551, -25, 194, 462]
        );
        assert.equal(m.overviewZoom, 0.586);
    }
    assert.equal(buildParchmentMapView(g, '', 390, 844).portrait, undefined);
});

test('a narrow side pane keeps the same M3 artwork, fog paths, room IDs and read-only semantics', () => {
    const g=game(), base=buildParchmentMapView(g,'',1440,900);
    for(const [w,h] of [[896,1202],[901,900],[900,901],[900,900],[390,844],[844,390]]){
        for(const readOnly of [false,true]){
            const m=buildParchmentMapView(g,'',w,h,readOnly);
            assert.ok(m.zones && m.zones.length===g.extractionMap.map.sectors.length);
            assert.deepEqual(m.edges.map(e=>e.id),base.edges.map(e=>e.id));
            assert.deepEqual(m.nodes.map(n=>n.id),base.nodes.map(n=>n.id));
            assert.equal(m.currentNodeId,base.currentNodeId);
            assert.ok(m.worldHalfWidth / m.worldHalfHeight > 1.5);
            assert.ok(m.overviewZoom * m.worldHalfWidth * 2 <= m.scrollWidth + .01);
            assert.ok(m.overviewZoom * m.worldHalfHeight * 2 <= m.scrollHeight + .01);
            assert.ok(m.nodes.some(n=>n.reachable) !== readOnly);
        }
    }
});

test('portrait preserves the generated board and camera geometry across CSS and Cocos viewport units', () => {
    const g = game(),
        p = g.extractionMap;
    const baseline = buildParchmentMapView(g, '', 1440, 900);
    const phone = buildParchmentMapView(g, '', 390, 844);
    const logical = buildParchmentMapView(g, '', 1440, (844 * 1440) / 390);
    assert.ok(phone.scrollHeight * phone.fitScale > 650);
    assert.ok(phone.scrollWidth * phone.fitScale > 330);
    assert.ok(Math.abs(logical.scrollHeight - phone.scrollHeight) < 1e-6);
    assert.deepEqual(
        logical.portrait,
        phone.portrait && { ...phone.portrait, fitScale: logical.fitScale }
    );
    for (const m of [phone, logical]) {
        assert.equal(m.nodes.length, 70);
        assert.ok(m.overviewZoom * m.worldHalfWidth * 2 <= m.scrollWidth);
        assert.ok(m.overviewZoom * m.worldHalfHeight * 2 <= m.scrollHeight);
        assert.equal(m.currentNodeId, p.currentNodeId);
        for (const [i, node] of m.nodes.entries()) {
            const old = baseline.nodes[i];
            assert.equal(node.id, old.id);
            assert.equal(node.actionId, old.actionId);
            assert.ok(Math.abs((node.x - m.scrollX) / m.radiusX - (old.x - baseline.scrollX) / baseline.radiusX) < 1e-6);
            assert.ok(Math.abs((node.y - m.scrollY) / m.radiusY - (old.y - baseline.scrollY) / baseline.radiusY) < 1e-6);
        }
    }
});

test('zoom strip, map, legend, gate preview, optional boss, return and descend controls never overlap', () => {
    const g = game(),
        p = g.extractionMap;
    const buttons = Object.values(PORTRAIT_ZOOM).filter((entry) => typeof entry === 'object');
    for (const [i, b] of buttons.entries()) {
        assert.ok(Math.abs(b.x) + b.width / 2 <= PORTRAIT_ZOOM.width / 2);
        if (i) assert.ok(buttons[i - 1].x + buttons[i - 1].width / 2 < b.x - b.width / 2);
    }
    for (const [width, height] of [
        [320, 568],
        [375, 667],
        [390, 844],
        [430, 932],
        [768, 1024],
        [800, 840],
    ]) {
        for (const state of ['start', 'rift', 'boss', 'won', 'reading']) {
            p.currentNodeId =
                state === 'rift'
                    ? p.map.mainRiftNodeId
                    : state === 'start'
                      ? p.map.startNodeId
                      : p.map.bossNodeId;
            p.bossDefeated = state === 'won';
            const m = buildParchmentMapView(g, '', width, height, state === 'reading'),
                l = m.portrait;
            const lower = l.paperY - l.paperHeight / 2,
                upper = l.paperY + l.paperHeight / 2;
            assert.ok(lower < l.scrollY - l.scrollHeight / 2);
            assert.ok(upper > l.scrollY + l.scrollHeight / 2);
            assert.ok(l.legendWidth <= m.scrollWidth && l.legendHeight <= m.scrollHeight);
            assert.ok(
                268 * l.popupScale + 20 <= m.scrollWidth &&
                    172 * l.popupScale + 20 <= m.scrollHeight
            );
            assert.ok(l.zoomY + PORTRAIT_ZOOM.height / 2 < lower);
            assert.ok(l.zoomY - PORTRAIT_ZOOM.height / 2 > -m.designHeight / 2);
            assert.ok((PORTRAIT_ZOOM.height - 6) * l.fitScale >= 44);
            assert.ok(68 * l.fitScale >= 44);
            assert.equal(m.canDescend, state === 'won');
            assert.equal(m.canChallengeBoss, state === 'boss');
            assert.equal(m.canExtract, state === 'rift' || state === 'won');
            if (m.canExtract || m.canChallengeBoss) {
                assert.ok(l.zoomY + 37 < l.exitY - 34);
                assert.ok(l.exitY + 34 < l.guideY - 38);
                assert.ok(l.guideY + 38 < lower);
                assert.ok(m.designWidth > 2 * 216 + 18);
            }
            if (state === 'reading') {
                assert.ok(l.closeY - 34 > upper);
                assert.ok(l.closeX + 39 < m.designWidth / 2);
                assert.ok(m.nodes.every((n) => !n.actionId));
            }
        }
    }
});

test('390×844 focus keeps the player and at least one destination visible across the tree', () => {
    for (let seed = 1; seed <= 64; seed++) {
        const g = game(seed),
            p = g.extractionMap;
        p.revealedSectors = p.map.sectors.map((s) => s.id);
        for (const n of p.map.nodes) {
            p.currentNodeId = n.id;
            const m = buildParchmentMapView(g, '', 390, 844);
            const x = m.currentNodeX - m.scrollX,
                y = m.currentNodeY - m.scrollY;
            const all = m.nodes.filter((node) => node.reachable);
            const targets = portraitExits(
                { x: m.currentNodeX, y: m.currentNodeY },
                all,
                m.portrait,
                1
            );
            const dx = portraitFocus(
                x,
                targets.map((t) => t.x - m.scrollX),
                m.scrollWidth,
                m.worldHalfWidth,
                1
            );
            const dy = portraitFocus(
                y,
                targets.map((t) => t.y - m.scrollY),
                m.scrollHeight,
                m.worldHalfHeight,
                1
            );
            const shown = (px, py) =>
                Math.abs(px + dx) <= m.scrollWidth / 2 - 32 &&
                Math.abs(py + dy) <= m.scrollHeight / 2 - 32;
            assert.ok(shown(x, y), n.id);
            assert.ok(
                all.some((t) => shown(t.x - m.scrollX, t.y - m.scrollY)),
                seed + ' ' + n.id
            );
        }
    }
});
