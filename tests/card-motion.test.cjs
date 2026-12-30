const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const load = require('../tools/load-ts.cjs').createLoader();
const curves = load(path.join(root, 'assets/game/presentation/cards/CardMotionCurves.ts'));

const dragSettings = { dragInertia: 8, dragTilt: 11, dragRebound: 23 };

test('a free card can lead the pointer across the play line only on a deliberate upward release', () => {
    const area = { xMin: 16, xMax: 1424, yMin: 279, yMax: 815 };
    const start = { x: 352, y: 100 };
    const drop = (x, y, top) => curves.freeCardInPlayArea(start, { x, y }, top, area, 1);
    assert.ok(drop(352, 190, 348), 'the face is already in the battlefield');
    assert.ok(drop(550, 300, 458), 'ordinary diagonal drag into the battlefield');
    assert.ok(!drop(352, 190, 278), 'the card has not yet reached the play line');
    assert.ok(!drop(352, 100, 320), 'tap');
    assert.ok(!drop(352, 116, 300), 'returned to the starting area');
    assert.ok(!drop(810, 190, 348), 'sideways movement within the fan');
    assert.ok(!drop(12, 315, 473), 'outside the side margin');
    assert.ok(!drop(352, 820, 978), 'over the top bar');
});

test('the required net rise is in battle units, independent of zoom and where the card was pressed', () => {
    const { dragPlayRise } = require('../assets/config/presentation/motion.json').cards;
    for (const scale of [0.5, 1, 1.5]) {
        const area = { xMin: 0, xMax: 720, yMin: 279 * scale, yMax: 815 * scale };
        const start = { x: 352, y: 256 * scale };
        const release = (dy) => curves.freeCardInPlayArea(
            start, { x: start.x, y: start.y + dy * scale }, 420 * scale, area, scale
        );
        assert.ok(!release(dragPlayRise - 1));
        assert.ok(release(dragPlayRise));
    }
});

test('the live drag preset has a smaller lean and stop overshoot than the original spring', () => {
    const cards = require('../assets/config/presentation/motion.json').cards;
    const old = dragAndStop(60, 60, 1400);
    const current = dragAndStop(60, 60, 1400, cards);
    assert.ok(Math.abs(current[0]) < Math.abs(old[0]) / 2);
    assert.ok(Math.max(...current) < Math.max(...old) / 2);
    assert.ok(cards.dragInertia <= dragSettings.dragInertia / 2);
});

function dragAndStop(fps, inputHz, speed, settings = dragSettings) {
    const drag = new curves.CardDragMotion(settings);
    const stopped = [];
    for (let i = 1; i <= fps * 1.5; i++) {
        const x = speed * Math.floor(Math.min(i / fps, 0.5) * inputHz) / inputHz;
        drag.step(x, 0, 1 / fps);
        if (i >= fps / 2) stopped.push(drag.angle);
        assert.ok(Math.abs(drag.angle) <= settings.dragTilt);
        assert.ok(Math.hypot(drag.offsetX, drag.offsetY) <= settings.dragInertia + 1e-8);
    }
    assert.equal(drag.step(speed / 2, 0, 1 / fps), false);
    assert.ok(drag.angle === 0 && drag.offsetX === 0 && drag.offsetY === 0);
    return stopped;
}

test('a quick stop produces a small counter-swing and settles even between touch samples', () => {
    for (const fps of [30, 60, 120, 144]) {
        const angles = dragAndStop(fps, Math.min(fps, 60), 1400);
        assert.ok(angles[0] < -9);
        const peak = Math.max(...angles);
        assert.ok(peak > 1.4 && peak < 2.3);
        assert.ok(angles.slice(Math.ceil(0.4 * fps)).every(a => Math.abs(a) < 0.2));
    }
});

test('slow adjustment barely swings and zero rebound returns without passing upright', () => {
    assert.ok(Math.max(...dragAndStop(60, 60, 90)) < 0.25);
    const none = dragAndStop(60, 60, 1400, { ...dragSettings, dragRebound: 0 });
    assert.ok(none.every(angle => angle <= 0));
});

test('vertical inertia, reversal and long frames stay within the configured travel', () => {
    const drag = new curves.CardDragMotion(dragSettings);
    for (let i = 1; i <= 25; i++) drag.step(0, i * 20, 1 / 60);
    assert.ok(drag.offsetY < -5 && drag.angle === 0);
    for (let i = 1; i <= 10; i++) drag.step(0, 500, 1 / 60);
    assert.ok(drag.offsetY > 0);
    for (let i = 1; i <= 18; i++) drag.step(i * 30, 500, 1 / 60);
    assert.ok(drag.angle < 0);
    for (let i = 1; i <= 12; i++) drag.step(540 - i * 30, 500 - i * 30, 1 / 60);
    assert.ok(drag.angle > 0 && Math.hypot(drag.offsetX, drag.offsetY) <= 8.00001);
    drag.step(180, 140, 2);
    assert.ok(drag.angle === 0 && drag.offsetX === 0 && drag.offsetY === 0);
});

test('fan changes ease both ends, finish exactly and stay in sync across frame rates', () => {
    const face = { width: 174, height: 258 };
    const from = curves.battleHandSlots(1, 1204, face)[0];
    const to = curves.battleHandSlots(10, 1204, face)[0];
    const keys = ['x', 'y', 'angle', 'scale', 'focusShift'];
    for (const fps of [30, 60, 120, 144]) {
        const slot = new curves.HandSlotMotion(from);
        slot.moveTo(to);
        let time = 0, previous = 0;
        assert.equal(slot.scale, from.scale);
        while (time < curves.REFLOW_SECONDS) {
            slot.tick(1 / fps);
            time += 1 / fps;
            const t = Math.min(1, time / curves.REFLOW_SECONDS);
            const progress = (slot.scale - from.scale) / (to.scale - from.scale);
            assert.ok(progress >= previous && progress <= 1);
            if (t < .2) assert.ok(progress < t);
            if (t > .8 && t < 1) assert.ok(progress > t);
            for (const k of keys)
                assert.ok(Math.abs(slot[k] - (from[k] + progress * (to[k] - from[k]))) < 1e-8, k);
            previous = progress;
        }
        assert.equal(slot.moving, false);
        for (const k of keys) assert.equal(slot[k], to[k]);
    }
});

test('rapid play and redraw preserve velocity, including a reversal just before landing', () => {
    const face = { width: 174, height: 258 };
    const at = n => curves.battleHandSlots(n, 1204, face)[0];
    const slot = new curves.HandSlotMotion(at(5));
    const fields = ['x', 'y', 'angle', 'scale'];
    const pose = () => fields.map(key => slot[key]);
    const eps = 1e-6;
    slot.moveTo(at(4));
    slot.tick(curves.REFLOW_SECONDS * .45 - eps);
    for (const count of [3, 6, 2]) {
        const before = pose();
        slot.tick(eps);
        const atChange = pose();
        slot.moveTo(at(count));
        assert.deepEqual(pose(), atChange);
        slot.tick(eps);
        pose().forEach((value, i) => {
            const v0 = (atChange[i] - before[i]) / eps;
            const v1 = (value - atChange[i]) / eps;
            assert.ok(Math.abs(v1 - v0) < .05, fields[i] + ' keeps its velocity');
        });
        slot.tick(.04);
    }
    slot.tick(curves.REFLOW_SECONDS);
    assert.deepEqual(pose(), fields.map(k => at(2)[k]));
    slot.moveTo(at(1));
    slot.moveTo(at(2));
    slot.tick(.06);
    assert.deepEqual(pose(), fields.map(k => at(2)[k]), 'same-frame replacement has no size pulse');
    slot.moveTo(at(10), true);
    assert.equal(slot.moving, false);
    assert.deepEqual(pose(), fields.map(k => at(10)[k]));
});

test('handFanSlots keeps symmetric spacing, downward outer curve, and opposing fan angles', () => {
    const slots = curves.handFanSlots(4, 174, 10, 960, 7, 2.2);
    assert.equal(slots.length, 4);
    assert.ok(Math.abs(slots[0].x + slots[3].x) < 1e-6);
    assert.ok(Math.abs(slots[1].x + slots[2].x) < 1e-6);
    assert.ok(slots[0].y < slots[1].y);
    assert.ok(slots[0].angle > 0 && slots[3].angle < 0);
    assert.ok(Math.abs(slots[0].angle + slots[3].angle) < 1e-6);
});

test('drawArcPlan launches from draw pile along an elevated Bezier arc into the exact target hand slot', () => {
    const origin = { x: -639, y: -83 };
    const target = { x: 92, y: -3.5, angle: -1.1 };
    const plan0 = curves.drawArcPlan(origin, target, 0, 0);
    const plan2 = curves.drawArcPlan(origin, target, 2, 0.18);

    assert.equal(plan0.delay, 0);
    assert.ok(plan2.delay > plan0.delay + 0.18);

    const pStart = curves.quadraticBezierPoint(plan0.start, plan0.control, plan0.end, 0);
    const pMid = curves.quadraticBezierPoint(plan0.start, plan0.control, plan0.end, 0.5);
    const pEnd = curves.quadraticBezierPoint(plan0.start, plan0.control, plan0.end, 1);

    assert.deepEqual(pStart, origin);
    assert.deepEqual(pEnd, { x: target.x, y: target.y });
    assert.ok(pMid.y > Math.max(origin.y, target.y), 'arc midpoint rises above both endpoints');
    assert.ok(plan0.startScale < 0.4 && plan0.endScale === 1);
    assert.equal(plan0.endAngle, target.angle);
});

test('discardArcPlan sweeps cleanly from hand slot into discard pile with right-to-left stagger', () => {
    const dest = { x: 669, y: -83 };
    const start = { x: -92, y: -3.5, angle: 1.1 };
    const plan0 = curves.discardArcPlan(start, dest, 0);
    const plan3 = curves.discardArcPlan(start, dest, 3);

    assert.equal(plan0.delay, 0);
    assert.ok(plan3.delay > plan0.delay);

    const pStart = curves.quadraticBezierPoint(plan0.start, plan0.control, plan0.end, 0);
    const pEnd = curves.quadraticBezierPoint(plan0.start, plan0.control, plan0.end, 1);
    assert.deepEqual(pStart, { x: start.x, y: start.y });
    assert.deepEqual(pEnd, dest);
    assert.equal(plan0.startScale, 1);
    assert.ok(plan0.endScale < 0.35);
    assert.ok(plan0.endAngle > 20, 'tilts card top/head leftward (+CCW) as aerodynamic drag sweeping into right discard pile');
});

test('classifyEndTurnFate distinguishes retained, non-fist temporary vanish, and normal/fist discard', () => {
    assert.equal(curves.classifyEndTurnFate({ id: 'c1', temporary: false }, 'c1', false), 'retain');
    assert.equal(curves.classifyEndTurnFate({ id: 'c2', temporary: true }, null, false), 'vanish');
    assert.equal(curves.classifyEndTurnFate({ id: 'c3', temporary: true }, null, true), 'discard');
    assert.equal(curves.classifyEndTurnFate({ id: 'c4', temporary: false }, 'c1', false), 'discard');
});

test('shouldAnimateReshuffle triggers only when discard recycles into draw during a draw', () => {
    assert.equal(curves.shouldAnimateReshuffle(2, 6, 4, 0, 4), true);
    assert.equal(curves.shouldAnimateReshuffle(6, 4, 2, 4, 4), false);
    assert.equal(curves.shouldAnimateReshuffle(-1, -1, 6, 0, 4), false);
    assert.equal(curves.shouldAnimateReshuffle(0, 0, 0, 0, 0), false);
});

test('cardMidpointVisibility morphs cards into/out of light beams around the arc midpoint', () => {
    // Draw: invisible while white light beam travels first 40%, then emerges smoothly to full size
    assert.equal(curves.cardMidpointVisibility('draw', 0).visible, false);
    assert.equal(curves.cardMidpointVisibility('draw', 0.38).visible, false);
    const drawMid = curves.cardMidpointVisibility('draw', 0.65);
    assert.equal(drawMid.visible, true);
    assert.ok(drawMid.scale > 0.4 && drawMid.scale < 0.95);
    assert.equal(curves.cardMidpointVisibility('draw', 1).scale, 1);
    assert.equal(curves.cardMidpointVisibility('draw', 1).opacity, 255);

    // Discard: shrinks smoothly from full size down to invisible right around midpoint (~0.52)
    assert.equal(curves.cardMidpointVisibility('discard', 0).scale, 1);
    assert.equal(curves.cardMidpointVisibility('discard', 0).opacity, 255);
    const discQuarter = curves.cardMidpointVisibility('discard', 0.26);
    assert.equal(discQuarter.visible, true);
    assert.ok(discQuarter.scale < 0.85 && discQuarter.opacity < 220);
    assert.equal(curves.cardMidpointVisibility('discard', 0.52).visible, false);
    assert.equal(curves.cardMidpointVisibility('discard', 0.8).opacity, 0);
});

test('beamWindow and quadraticBezierTangent produce unit tangents and smooth beam retraction', () => {
    const tan = curves.quadraticBezierTangent({ x: 0, y: 0 }, { x: 100, y: 120 }, { x: 200, y: 0 }, 0.5);
    assert.ok(Math.abs(Math.hypot(tan.x, tan.y) - 1) < 1e-6);
    assert.ok(tan.x > 0.99);

    assert.equal(curves.beamWindow(0).alpha, 0);
    const mid = curves.beamWindow(0.6);
    assert.ok(mid.head === 0.6 && mid.tail > 0 && mid.alpha === 1);
    const retract = curves.beamWindow(1.2);
    assert.equal(retract.head, 1);
    assert.ok(retract.tail > 0.5 && retract.alpha > 0 && retract.alpha < 1);
    assert.equal(curves.beamWindow(1.6).alpha, 0);
});

test('easeFlightProgress stays monotonic across [0, 1] and avoids cubicOut initial frame-jump', () => {
    for (const mode of ['draw', 'discard', 'reshuffle']) {
        assert.equal(curves.easeFlightProgress(mode, 0), 0);
        assert.equal(curves.easeFlightProgress(mode, 1), 1);
        let prev = -1;
        for (let i = 0; i <= 20; i++) {
            const val = curves.easeFlightProgress(mode, i / 20);
            assert.ok(val >= prev, `${mode} easing must be monotonic`);
            prev = val;
        }
    }
    // Draw beam at t=0.20 stays well below cubicOut's 0.488 jump so the beam flows smoothly across many frames
    assert.ok(curves.easeFlightProgress('draw', 0.2) < 0.35);
    assert.ok(curves.easeFlightProgress('discard', 0.5) === 0.5);
});

test('cardFlightAngle applies visible-window head-left (+CCW) tilt on both draw bloom and discard sweep', () => {
    // Draw: holds head-left (+34 deg) at midpoint emerge, stays clearly tilted during bloom, settles to target angle
    assert.equal(curves.cardFlightAngle('draw', 0.4, 34, -2), 34);
    assert.ok(curves.cardFlightAngle('draw', 0.55, 34, -2) > 25);
    assert.equal(curves.cardFlightAngle('draw', 1, 34, -2), -2);

    // Discard: starts upright at hand angle, leans head-left (+CCW) while shrinking, reaches +34 deg by midpoint vanish
    assert.equal(curves.cardFlightAngle('discard', 0, -2, 34), -2);
    assert.ok(curves.cardFlightAngle('discard', 0.32, -2, 34) > 20);
    assert.equal(curves.cardFlightAngle('discard', 0.52, -2, 34), 34);
});

test('pickHoveredCardId selects overlapped hand cards cleanly and keeps hysteresis on lifted visual', () => {
    assert.equal(curves.isPointInCardLocalRect(0, 0, 174, 258), true);
    assert.equal(curves.isPointInCardLocalRect(87, 129, 174, 258), true);
    assert.equal(curves.isPointInCardLocalRect(88, 0, 174, 258), false);
    assert.equal(curves.isPointInCardLocalRect(0, 0, 0, 258), false);

    // Overlap: prefers rightmost (topmost fan order) when entering fresh
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: true, insideLifted: false },
                { id: 'c2', insideBase: true, insideLifted: false },
            ],
            ''
        ),
        'c2'
    );

    // Keeps current hovered card while pointer remains inside its base rect even in overlap zone
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: true, insideLifted: true },
                { id: 'c2', insideBase: true, insideLifted: false },
            ],
            'c1'
        ),
        'c1'
    );

    // The raised card's resting box can overlap the next exposed title in a full hand.
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: true, insideLifted: false },
                { id: 'c2', insideBase: true, insideLifted: false, insideName: true },
            ],
            'c1'
        ),
        'c2'
    );

    // Switches immediately when pointer moves off c1's base rect onto c2's base rect
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: false, insideLifted: true },
                { id: 'c2', insideBase: true, insideLifted: false },
            ],
            'c1'
        ),
        'c2'
    );

    // Retains lifted card when pointer rises into its lifted visual overhang above all base rects
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: false, insideLifted: true },
                { id: 'c2', insideBase: false, insideLifted: false },
            ],
            'c1'
        ),
        'c1'
    );

    // Clears hover cleanly once pointer leaves both base and lifted rects
    assert.equal(
        curves.pickHoveredCardId(
            [
                { id: 'c1', insideBase: false, insideLifted: false },
                { id: 'c2', insideBase: false, insideLifted: false },
            ],
            'c1'
        ),
        ''
    );
});
