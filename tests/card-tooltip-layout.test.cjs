const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('../tools/load-ts.cjs').createLoader();
const {
    tooltipBody,
    tooltipLines,
    tooltipTextWidth,
    tooltipStatus,
    tooltipHeading,
    tooltipMetrics,
    tooltipPosition,
} = load('assets/game/presentation/cards/CardTooltipLayout.ts');
const motion = require('../assets/config/presentation/motion.json');
const theme = require('../assets/config/presentation/theme.json');

test('Card notes retain authored paragraphs, avoid opening lines with punctuation and keep counts with units', () => {
    const copy = '获得12点格挡。然后抽3张牌。\n保留「一枚筹码」，再获得15点格挡。';
    const output = tooltipLines(copy, 143, 17);
    assert.equal(output.replaceAll('\n', ''), copy.replaceAll('\n', ''));
    assert.ok(output.includes('。\n保留'));
    assert.doesNotMatch(output, /\n[，。、」]|「\n|\d\n[\d点张]/);
    for (const line of output.split('\n')) assert.ok(tooltipTextWidth(line, 17) <= 143);
    assert.equal(tooltipStatus('本次额外生效12次'), '本次额外生效 12 次');
    assert.equal(tooltipStatus(undefined), undefined);
    assert.equal(tooltipLines('甲\n\n乙', 200, 17), '甲\n\n乙');
});

test('Half-em punctuation keeps a sentence together without giving extra width to ideographs', () => {
    const phrase = '把牌染成与原来不同的花色，才算已染色。';
    const next = '染回原色或回合结束时，染色消失。';
    const body = tooltipBody(phrase + next, 316, 17, 17);
    assert.equal(body.text, phrase + '\n' + next);
    assert.equal(body.width, 325);
    assert.equal(tooltipBody('甲'.repeat(19), 316, 17, 17).width, 316);
    assert.match(tooltipBody('甲'.repeat(19), 316, 17, 17).text, /\n/);
    assert.equal(tooltipBody('格挡', 316, 17, 17).width, 316);
});

test('Dense notes try more room before reducing type. A long category gets its own line', () => {
    const standard = { ...motion.cards, tooltipWidth: 350, tooltipBodySize: 17 };
    const base = tooltipMetrics(standard, 900);
    const wider = tooltipMetrics(standard, 900, 1);
    assert.equal(base.width, 350);
    assert.equal(wider.body, base.body);
    assert.ok(wider.width > base.width);
    assert.equal(tooltipMetrics(standard, 900, 4).body, 14);
    assert.ok(tooltipMetrics(standard, 390).body > base.body);
    assert.equal(tooltipHeading('投石', '1 体力 · 攻击', base).inline, true);
    assert.equal(tooltipHeading('投石', '需要完整显示的分类说明'.repeat(3), base).inline, false);
    assert.equal(tooltipHeading('投石', undefined, base).inline, false);
});

test('A stack opens on the available side, keeps the HUD clear and snaps the leading corner to a render pixel', () => {
    for (const [left, right, top, side] of [
        [-687, -479.26, -375, 'right'],
        [92, 267, -189, 'left'],
        [-267, -92, -189, 'right'],
        [428.7, 616, -130, 'left'],
        [-88, 88, 406, 'right'],
    ]) {
        const pos = tooltipPosition({ left, right, top }, 350, 546, 1440, 900, 16, 0.5);
        assert.equal(pos.side, side);
        assert.ok(side === 'left' ? pos.x + 175 < left : pos.x - 175 > right);
        assert.ok(pos.y + 273 <= 450 - 84 && pos.y - 273 >= -450 + 16);
        assert.ok(Number.isInteger((pos.y + 273) * 2));
        assert.ok(Number.isInteger((pos.x - 175) * 2));
    }
});

test('Older workshop drafts receive current note defaults, keep edited values and remain stable on re-import', async () => {
    const { upgradeWording } = await import('../tools/card-editor/auto-links.mjs');
    const current = { motion, theme };
    const old = {
        motion: { cards: { tooltipWidth: 264, boxGap: 7, tooltipDelay: 2 } },
        theme: {
            layers: {
                CardHoverTooltip: {
                    layoutBoxesTitleColor2: '#eadec8',
                    layoutBoxesBodyColor: '#abcd11',
                    drawQuietBoxGStrokeColor: '#deadbecc',
                    drawQuietBoxGFillColor2: '#1c1b22f8',
                    createBoxLabelShadowColor: '#06050aa0',
                },
            },
        },
    };
    upgradeWording(old, current);
    assert.equal(old.motion.cards.tooltipWidth, motion.cards.tooltipWidth);
    assert.equal(old.motion.cards.tooltipDelay, 2);
    assert.equal(old.motion.cards.tooltipBodySize, motion.cards.tooltipBodySize);
    assert.deepEqual(old.theme.layers.CardHoverTooltip, {
        ...theme.layers.CardHoverTooltip,
        body: '#abcd11',
        edge: '#deadbe',
    });
    const snapshot = structuredClone(old);
    upgradeWording(old, current);
    assert.deepEqual(old, snapshot);
    const authored = { motion: { cards: { tooltipWidth: 303, boxGap: 11 } } };
    upgradeWording(authored, current);
    assert.equal(authored.motion.cards.tooltipWidth, 303);
    assert.equal(authored.motion.cards.boxGap, 11);
});
