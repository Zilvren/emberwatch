// Candidate-only. One actual timeline contact creates exactly one blade.
window.makeDoubleCut = function makeDoubleCut(d, mode) {
    const { Node, Color } = cc,
        { drawStrike, StrikeSequence, strikeSize } = window.cutGeometry;
    const { blade, ink, modes, card } = window.breakthrough,
        style = modes[mode];
    const parent = d.dragLayer ?? d.effectsRoot;
    const sequence = new StrikeSequence(),
        live = [];
    const pigments = Object.fromEntries(
        Object.entries(ink).map(([name, value]) => [name, new Color().fromHEX(value)])
    );
    const clamp = (n) => Math.max(0, Math.min(1, n));
    const smooth = (n) => {
        const u = clamp(n);
        return u * u * (3 - 2 * u);
    };
    const isBreak = (h) => h.sourceCardKind === card && !h.counter && h.slot >= 0 && h.count === 2;
    function profile(index) {
        const cut = style.cuts[index],
            speed = cut.time ?? 1;
        return {
            ...blade,
            width: blade.width * (cut.width ?? 1),
            span: blade.span * (cut.span ?? 1),
            reach: blade.reach * speed,
            tailStart: blade.tailStart * speed + (cut.hold ?? 0),
            life: blade.life * speed,
            glint: blade.glint * speed,
        };
    }
    // Same mounting points for A, B and C. The opening cut clears the first damage lane.
    function pathFor(hit) {
        const p = sequence.next(hit.slot, blade);
        const reverse = p.angle > 90 && p.angle < 270 ? 180 : 0;
        const slope = Math.abs(p.angle - reverse);
        return hit.index === 0
            ? { x: -p.x, y: -p.y, angle: reverse - Math.max(32, slope - 6) }
            : { x: p.y, y: p.x, angle: reverse + Math.min(73, slope + 14) };
    }
    function stroke(s) {
        const { age, g, params, size, cut } = s;
        g.clear();
        let time = age,
            weight = 1,
            opacity = 1;
        if (cut.overlap) {
            // Keep the waist of the departing edge moving through the crossing, then let it catch up.
            const t0 = params.tailStart,
                turn = style.gap + 0.032;
            if (age > t0) {
                const ease = 0.18,
                    slowEnd = t0 + (turn - t0) * ease;
                const t = clamp((age - turn) / (params.life - turn));
                time =
                    age <= turn
                        ? t0 + ease * (age - t0)
                        : slowEnd + (params.life - slowEnd) * (0.16 * t + 0.84 * t * t);
                weight = 1 - 0.32 * smooth((age - t0) / (turn - t0));
                opacity = 1 - 0.25 * smooth((age - t0) / (turn - t0));
            }
        }
        s.visible = false;
        drawStrike(time, size, params, (key, alpha, lead, tail, rad) => {
            const mid = (lead + tail) * 0.5,
                color = pigments[key];
            const radius = rad * weight * (key === 'strikeCore' ? (cut.core ?? 1) : 1);
            color.a = Math.round(255 * opacity * alpha);
            g.fillColor = color;
            g.moveTo(tail, 0);
            g.lineTo(mid, radius);
            g.lineTo(lead, 0);
            g.lineTo(mid, -radius);
            g.close();
            g.fill();
            if (key === 'strikeIvory') {
                s.visible = true;
                s.blade = [tail, lead, radius * 2];
            }
        });
    }
    function make(hit, origins) {
        if (!style.cuts || !isBreak(hit) || hit.loss <= 0 || d.ui.reduced) return;
        const actor = d.renderer.opponents[hit.slot];
        if (!actor?.node?.activeInHierarchy) return;
        // Share the contact origin across the pair. The native hurt motion can still move the actor.
        if (!origins.has(hit.slot)) {
            const anchor = actor.impactAnchor ?? actor.node;
            origins.set(
                hit.slot,
                parent.getComponent('cc.UITransform').convertToNodeSpaceAR(anchor.worldPosition)
            );
        }
        const at = origins.get(hit.slot);
        const body = actor.node.getComponent('cc.UITransform'),
            size = strikeSize(body.width, body.height, blade);
        const path = pathFor(hit);
        const node = new Node('BreakthroughEdge');
        node.layer = parent.layer;
        node.addComponent('cc.UITransform');
        node.setPosition(at.x + path.x * size, at.y + path.y * size, 0);
        node.angle = path.angle;
        const g = node.addComponent('cc.Graphics');
        parent.addChild(node);
        const sweep = {
            node,
            g,
            size,
            path,
            age: 0,
            params: profile(hit.index),
            cut: style.cuts[hit.index],
            index: hit.index,
        };
        live.push(sweep);
        stroke(sweep);
    }
    function tick(dt) {
        for (let i = live.length - 1; i >= 0; i--) {
            const s = live[i];
            s.age += dt;
            if (!s.node.isValid || s.age >= s.params.life || d.ui.reduced) {
                live.splice(i, 1);
                if (s.node.isValid) {
                    s.node.active = false;
                    s.node.destroy();
                }
            } else stroke(s);
        }
    }
    if (style.cuts) {
        const line = d.vitalTimeline,
            start = line.start.bind(line),
            prior = d.strikeFlash.tick.bind(d.strikeFlash),
            clear = d.strikeFlash.clear.bind(d.strikeFlash);
        line.start = (hits, show, done, reduced) => {
            // Only stagger presentation. The rules have already resolved both hits and saved their order.
            const origins = new Map();
            const retimed =
                style.gap && !reduced
                    ? hits
                          .map((h) => (isBreak(h) ? { ...h, at: h.index * style.gap } : h))
                          .sort((a, b) => a.at - b.at)
                    : hits;
            return start(
                retimed,
                (h) => {
                    if (!reduced) make(h, origins);
                    show(h);
                },
                done,
                reduced
            );
        };
        d.strikeFlash.tick = (dt) => {
            prior(dt);
            tick(dt);
        };
        d.strikeFlash.clear = () => {
            tick(Infinity);
            clear();
            sequence.leaveBattle();
        };
    }
    const round = (x) => Math.round(x * 1000) / 1000;
    return () =>
        live
            .filter((s) => s.visible && s.node.activeInHierarchy)
            .map((s) => ({
                i: s.index,
                x: round(s.node.position.x),
                y: round(s.node.position.y),
                angle: round(s.node.angle),
                offset: [round(s.path.x * s.size), round(s.path.y * s.size)],
                radius: round(s.size * blade.centerRadius),
                blade: s.blade.map(round),
            }));
};
