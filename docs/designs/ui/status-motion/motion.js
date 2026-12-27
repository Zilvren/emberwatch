// Read the native status rows after each engine step. No graphics, timing or game methods are replaced.
window.observeStatusMotion = function (d) {
    const meters = [-1, 0, 1]
        .map((owner) => ({ owner, m: d.renderer.combatMeter(owner) }))
        .filter((e) => e.m);
    const events = [];
    let previous = [],
        frame = 0;
    function read() {
        const states = [];
        let exiting = 0;
        for (const { owner, m } of meters) {
            if (!m.root.activeInHierarchy) continue;
            const strip = m.statuses;
            exiting += strip.exits.length;
            for (const row of strip.tracks) {
                const b = m.badges[row.index],
                    icon = b.sprite.node,
                    amount = b.amount.node;
                const samples = (strip.halves || []).filter((p) => p.node.activeInHierarchy);
                states.push({
                    owner,
                    icon: row.icon,
                    amount: row.amount,
                    index: row.index,
                    x: icon.worldPosition.x,
                    y: icon.worldPosition.y,
                    scale: icon.scale.x,
                    digit: amount.scale.x,
                    tilt: icon.angle,
                    alpha: b.root.getComponent('cc.UIOpacity').opacity,
                    parts: b.sprite.enabled ? 0 : samples.length,
                    usedAt: Number.isFinite(row.usedAt) ? row.usedAt : null,
                    ready: b.sprite.enabled || samples.length === 2,
                    shown: amount.getComponent('cc.Label').string,
                    anchor: b.root.position.x,
                    dx: icon.position.x,
                    dy: icon.position.y,
                });
            }
        }
        return { states, exiting };
    }
    function match(a, b) {
        return a.owner === b.owner && a.icon === b.icon;
    }
    function tick() {
        frame++;
        const now = read().states;
        const note = (s, type, from, to) =>
            events.push({ frame, type, owner: s.owner, icon: s.icon, from, to });
        for (const old of previous)
            if (!now.some((x) => match(x, old))) note(old, 'leave', old.amount, 0);
        for (const item of now) {
            const old = previous.find((x) => match(x, item));
            if (!old) note(item, 'gain', 0, item.amount);
            else {
                if (old.amount !== item.amount)
                    note(
                        item,
                        old.amount < item.amount ? 'stack' : 'decay',
                        old.amount,
                        item.amount
                    );
                if (old.index !== item.index) note(item, 'move', item.amount, item.amount);
                if (item.usedAt !== null && old.usedAt !== item.usedAt)
                    note(item, 'use', item.amount, item.amount);
            }
        }
        previous = now;
    }
    return {
        tick,
        read,
        events,
        get frame() {
            return frame;
        },
    };
};
