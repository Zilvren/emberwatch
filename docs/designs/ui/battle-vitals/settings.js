// All sizes below are in battle-local game units. A/B/C change presentation only.
window.vitalsKit = {
    themes: {
        '00': { name: '原版' },
        A: { name: '精修原版', step: 44, row: -36 },
        B: { name: '暗石细框', step: 45, row: -39 },
        C: { name: '无框悬浮', step: 46, row: -26 },
        C1: { name: '去边', step: 46, row: -26, line: 7 },
        C2: { name: '收细', step: 48, row: -24, line: 5.8 },
        C3: { name: '并排', step: 48, row: -22, line: 5 },
    },
    cases: {
        wounded: '双怪 · 状态与护甲',
        opening: '探路犬 · 满血开局',
        boss: '首领 · 低生命',
        free: '双怪 · 自由试打',
    },
    effects: {
        weak: {
            name: '虚弱',
            tone: 'honey',
            unit: '回合',
            detail: '攻击伤害降低 25%。每次行动后减少一层。',
        },
        vulnerable: {
            name: '易伤',
            tone: 'coral',
            unit: '回合',
            detail: '受到的攻击伤害提高 50%。每次行动后减少一层。',
        },
        reduction: {
            name: '减伤',
            tone: 'aqua',
            unit: '点',
            detail: '本回合，敌人每段攻击的伤害都会减少。',
        },
        prevent: { name: '免伤', tone: 'aqua', unit: '次', detail: '抵消下一次穿透格挡的伤害。' },
        strength: { name: '力量', tone: 'honey', unit: '点', detail: '提高攻击伤害。' },
        counter: { name: '反击', tone: 'aqua', unit: '次', detail: '已准备的反击。' },
        guard: { name: '格挡', tone: 'ice', unit: '点', detail: '抵挡即将受到的攻击伤害。' },
        armor: {
            name: '护甲',
            tone: 'ice',
            unit: '点',
            detail: '优先抵挡受到的伤害，出手前清除。',
        },
    },
    tones: {
        honey: ['#fff1bf', '#e6b46b', '#a15e37'],
        coral: ['#ffd6ab', '#ee866e', '#aa3f44'],
        aqua: ['#d6fff1', '#72cfbf', '#337477'],
        ice: ['#ebf3fc', '#94b9de', '#50668b'],
    },
    // The same sequence is applied once to the disposable run, before selecting a skin.
    // Use the regular card resolution path. No hand values or status counters are faked in the renderer.
    prepare(game, mode) {
        const b = game.battle;
        const ok = (result) => {
            if (!result.ok) throw Error(result.message);
        };
        let sequence = 0;
        function cast(kind, slot) {
            const id = 'review-card-' + ++sequence;
            b.hand.push({ id, kind: 'suit_' + kind, temporary: true });
            ok(game.play(id, slot));
        }
        if (mode === 'wounded') {
            ok(game.endTurn());
            cast('b1', 0);
            cast('b1', 1);
            cast('b1_plus', 1);
            ok(game.endTurn());
            cast('65');
            cast('62', 0);
            cast('29');
        } else if (mode === 'boss') {
            cast('65');
            for (let n = 0; n < 6; n++) ok(game.endTurn());
            cast('55_plus', 0);
            cast('62', 0);
            cast('b2');
        }
    },
};
