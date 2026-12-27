// C2 study. Time is in game seconds. The live combat command owns damage and status changes.
((root) => {
    const motion = {
        labels: { '00': '原版', A: '即时扣血', B: '延迟残影', C: '冲击与残影' },
        gap: 0.225,
        flash: 0.095,
        hold: 0.145,
        chase: 0.32,
        impulse: 0.155,
        scatter: 0.275,
        pale: [248, 195, 158],
        hot: [255, 237, 197],
        push: [2.0, 3.5],
        cuts: [
            {
                poly: [
                    [-14.6, -11],
                    [-8.8, -15],
                    [0, -11.8],
                    [-3, -2],
                    [-13, 5],
                ],
                velocity: [-58, 44],
                spin: -2.8,
                tint: '#92aec2',
            },
            {
                poly: [
                    [0, -11.8],
                    [8.8, -15],
                    [14.6, -11],
                    [13.7, -2],
                    [3, 2],
                    [-3, -2],
                ],
                velocity: [41, 88],
                spin: 3.4,
                tint: '#adc5d6',
            },
            {
                poly: [
                    [-3, -2],
                    [3, 2],
                    [1, 8],
                    [-6, 12],
                    [-13, 5],
                ],
                velocity: [-20, -6],
                spin: 4.5,
                tint: '#698aa7',
            },
            {
                poly: [
                    [3, 2],
                    [13.7, -2],
                    [13, 5],
                    [6, 12],
                    [1, 8],
                ],
                velocity: [71, 12],
                spin: -3.7,
                tint: '#6685a2',
            },
            {
                poly: [
                    [-6, 12],
                    [1, 8],
                    [6, 12],
                    [0, 15],
                ],
                velocity: [15, -38],
                spin: 5.7,
                tint: '#82a8c0',
            },
        ],
    };
    const clamp = (t) => Math.min(1, Math.max(0, t));
    const smooth = (t) => {
        const u = clamp(t);
        return u * u * (3 - 2 * u);
    };
    function marks(before, after, events, slot) {
        const hits = events.filter((e) => e.type === 'damage-enemy' && e.enemySlot === slot);
        let hp = before.hp,
            guard = before.defense.amount;
        const sequence = hits.map((e, index) => {
            const broken = guard > 0 && guard === (e.armorBlocked || 0);
            guard = Math.max(0, guard - (e.armorBlocked || 0));
            const entry = {
                from: hp,
                to: e.remainingHp,
                loss: e.amount,
                guard,
                broken,
                blocked: e.armorBlocked || 0,
                at: motion.gap * index,
            };
            if (hp - e.amount !== entry.to) return null;
            hp = entry.to;
            return entry;
        });
        if (
            sequence.length !== 2 ||
            sequence.some((v) => !v) ||
            hp !== after.hp ||
            guard !== after.defense.amount ||
            !hp
        )
            return [];
        return sequence;
    }
    // Only the HP overlay is animated. Its old value remains legible through the gap.
    function trace(key, sequence, seconds) {
        let edge = sequence[0].from,
            shown = 0;
        const follow = (from, to, age) =>
            from + (to - from) * smooth((age - motion.hold) / motion.chase);
        while (shown + 1 < sequence.length && seconds + 1e-7 >= sequence[shown + 1].at) {
            const m = sequence[shown];
            edge = follow(edge, m.to, sequence[shown + 1].at - m.at);
            shown++;
        }
        const m = sequence[shown],
            age = Math.max(0, seconds - m.at);
        const flash = 1 - smooth(age / motion.flash);
        const delayed = key === 'B' || key === 'C';
        const tail = delayed ? follow(edge, m.to, age) : m.from;
        const pulse = clamp(age / motion.impulse);
        const recoil =
            key === 'C'
                ? motion.push[shown] * Math.sin(pulse * Math.PI * 2.1) * (1 - pulse) ** 1.65
                : 0;
        return {
            index: shown,
            hp: m.to,
            guard: m.guard,
            edge: delayed ? tail : flash > 0.002 ? tail : m.to,
            opacity: delayed ? 0.86 + 0.14 * flash : flash,
            flash,
            age,
            recoil,
            ended:
                shown === sequence.length - 1 &&
                age >= (delayed ? motion.hold + motion.chase : motion.flash),
        };
    }
    if (typeof module !== 'undefined') module.exports = { motion, marks, trace };
    else root.vitalBeat = { motion, marks, trace };
})(globalThis);
