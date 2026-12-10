const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const load = require('../tools/load-ts.cjs').createLoader();
const targeting = load(path.join(root, 'assets/game/presentation/cards/CardTargetArrowMath.ts'));

test('isTargetedCardEffect identifies enemy-targeted damage cards vs self/non-targeted effects', () => {
    assert.equal(targeting.isTargetedCardEffect('damage'), true);
    assert.equal(targeting.isTargetedCardEffect('block'), false);
    assert.equal(targeting.isTargetedCardEffect('skill'), false);
    assert.equal(targeting.isTargetedCardEffect('heal'), false);
    assert.equal(targeting.isTargetedCardEffect('equip'), false);
    assert.equal(targeting.isTargetedCardEffect('power'), false);
    assert.equal(targeting.isTargetedCardEffect(undefined), false);
});

test('targetArrowControlPoint arches steeply upward above both card origin and enemy tip', () => {
    const origin = { x: -80, y: -230 };
    const tip = { x: 280, y: 60 };
    const ctrl = targeting.targetArrowControlPoint(origin, tip);

    assert.ok(ctrl.y > Math.max(origin.y, tip.y), 'control point creates an upward bow');
    assert.ok(
        ctrl.x > origin.x && ctrl.x < (origin.x + tip.x) * 0.5,
        'horizontal bias launches steeply up from the card before sweeping toward the enemy'
    );
});

test('sampleTargetArrow generates unit-tangent flowing chevron links and exact cursor spearhead', () => {
    const origin = { x: 0, y: -230 };
    const tip = { x: 300, y: 80 };
    const geom0 = targeting.sampleTargetArrow(origin, tip, 0.0);
    const geomHalf = targeting.sampleTargetArrow(origin, tip, 0.5);

    assert.equal(geom0.head.x, tip.x);
    assert.equal(geom0.head.y, tip.y);
    assert.ok(Math.abs(Math.hypot(geom0.head.tx, geom0.head.ty) - 1) < 1e-6);
    assert.ok(geom0.nodes.length >= 5 && geom0.nodes.length <= 16);

    for (const node of geom0.nodes) {
        assert.ok(Math.abs(Math.hypot(node.tx, node.ty) - 1) < 1e-6);
        assert.ok(node.scale >= 0.55 && node.scale <= 1.0);
        assert.ok(node.alpha >= 0 && node.alpha <= 1);
        assert.ok(
            Math.hypot(tip.x - node.x, tip.y - node.y) >= 24.9,
            'chevron links keep clean clearance behind spearhead'
        );
    }

    // Flow phase advances nodes smoothly forward toward the target
    assert.notEqual(geom0.nodes[1].x, geomHalf.nodes[1].x);
});

test('sampleTargetArrow handles tiny drag distances safely without NaN tangents', () => {
    const geom = targeting.sampleTargetArrow({ x: 10, y: 10 }, { x: 10, y: 10 }, 0.2);
    assert.equal(geom.nodes.length, 0);
    assert.equal(geom.head.tx, 0);
    assert.equal(geom.head.ty, 1);
});

test('clampReticleSize keeps enemy target lock brackets balanced across small and giant hitboxes', () => {
    const tiny = targeting.clampReticleSize(60, 70);
    const huge = targeting.clampReticleSize(460, 460);
    assert.ok(tiny.width >= 108 && tiny.height >= 128);
    assert.ok(huge.width <= 232 && huge.height <= 256);
});
