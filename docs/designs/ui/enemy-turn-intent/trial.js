// Review fixture only. Observe the native action callbacks, never predict damage or advance the turn.
(() => {
    const cfg = window.intentStudy,
        q = new URLSearchParams(location.search),
        mode = q.get('mode');
    if (!cfg || q.get('save') !== 'off') return;
    const plan = cfg.options[mode];
    const unit = (t) => Math.min(1, Math.max(0, t));
    const ease = (t) => unit(t) ** 2 * (3 - 2 * unit(t));
    const mix = (a, b, u) => a + (b - a) * u;
    const round = (n) => Math.round(n * 1000) / 1000;
    function lightCopy(glyph) {
        // Use the original swords' alpha, including the gap between the hilts.
        const copy = new cc.Node('ReviewSwordLight');
        copy.layer = glyph.layer;
        glyph.addChild(copy);
        const sprite = copy.addComponent(cc.Sprite);
        sprite.spriteFrame = glyph.getComponent(cc.Sprite).spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        copy.getComponent('cc.UITransform').setContentSize(
            glyph.getComponent('cc.UITransform').contentSize
        );
        sprite.dstBlendFactor = 1; // additive destination
        sprite.color = new cc.Color(255, 245, 218, 0);
        return sprite;
    }
    function install(d, game, rig) {
        const actors = d.renderer.opponents,
            controls = d.renderer.battleLayout.enemyControls;
        if (actors.length !== 2 || controls.length !== 2)
            throw Error('Expected a paired encounter');
        const events = [];
        let clock = 0,
            active = -1,
            frame = -1,
            returning = null;
        const rows = actors.map((actor, i) => {
            // The old studies run in a separate save-off page. Never layer them over the shipped cue.
            const shipped = d.renderer.intentClash?.(i);
            if (shipped) {
                shipped.reset();
                shipped.begin = shipped.sync = () => {};
            }
            const intent = controls[i].intent;
            const amount = intent.amount.node,
                label = amount.getComponent(cc.Label);
            const body = actor.node.getChildByName('Clay').getComponent(cc.Sprite);
            const original = body.color.clone(),
                text = label.color.clone();
            const opacity =
                mode === 'base'
                    ? null
                    : (intent.node.getComponent('cc.UIOpacity') ??
                      intent.node.addComponent('cc.UIOpacity'));
            const light = mode === 'A' ? lightCopy(intent.attackGlyph) : null;
            const layers = [amount, intent.node.getChildByName('BattleArt-intent')].filter(Boolean);
            const row = {
                actor,
                intent,
                label,
                amount,
                opacity,
                body,
                original,
                text,
                light,
                layers,
                swords: rig?.(intent.attackGlyph),
                baseY: amount.position.y,
                rest: [],
                start: null,
                hit: null,
                from: 1,
                shade: 1,
            };
            return row;
        });
        function pose(r, scale, y, alpha, shade, glint = 0) {
            r.shade = shade;
            if (r.opacity) r.opacity.opacity = Math.round(255 * unit(alpha));
            if (mode === 'C') {
                const c = r.original;
                r.body.color = new cc.Color(
                    Math.round(c.r * shade),
                    Math.round(c.g * shade),
                    Math.round(c.b * shade),
                    c.a
                );
            } else {
                // Move only the glyph, number and their shadow. Preserve the inspector and collision bounds.
                for (const { node, pos, size } of r.rest) {
                    node.setPosition(pos.x * scale, pos.y * scale + y, pos.z);
                    node.setScale(size.x * scale, size.y * scale, size.z);
                }
                if (r.light) {
                    r.light.color = new cc.Color(
                        255,
                        245,
                        218,
                        Math.round(255 * plan.light * glint)
                    );
                    r.label.color = cc.Color.lerp(new cc.Color(), r.text, cc.Color.WHITE, glint);
                }
            }
        }
        function begin(i) {
            if (active === -1) {
                returning = null;
                for (const r of rows) {
                    r.start = r.hit = null;
                    r.text = r.label.color.clone();
                    r.rest = r.layers.map((node) => ({
                        node,
                        pos: node.position.clone(),
                        size: node.scale.clone(),
                    }));
                }
            }
            active = i;
            for (const r of rows) r.from = r.shade;
            rows[i].start = clock;
        }
        function restore() {
            // Native refresh owns the next turn's positions and values.
            active = -1;
            returning = null;
            for (const r of rows) {
                r.swords?.reset();
                pose(r, 1, 0, 1, 1);
                r.rest = [];
                r.start = r.hit = null;
            }
        }
        function draw() {
            if (mode === 'base' || active < 0) return;
            if (d.ui.reduced || game.phase !== 'battle') return restore();
            const t = clock - rows[active].start;
            if (!d.ui.busy || returning !== null) {
                if (returning === null) {
                    returning = clock;
                    for (const r of rows) {
                        r.from = r.shade;
                        r.swords?.reset();
                        // Refresh refits the new amount but leaves the previous scale and shadow in place.
                        for (const { node, pos, size } of r.rest) {
                            node.setScale(size);
                            if (node !== r.amount) node.setPosition(pos);
                        }
                        r.rest = [];
                        r.text = r.label.color.clone();
                    }
                }
                const u = ease((clock - returning) / cfg.returnTime);
                for (const r of rows) pose(r, 1, 0, u, mix(r.from, 1, u));
                if (u === 1) restore();
                return;
            }
            for (const [i, r] of rows.entries()) {
                const elapsed = r.start === null ? 0 : clock - r.start;
                const exit = r.hit === null ? 0 : ease((clock - r.hit) / plan.exit);
                if (r.swords) {
                    const age = r.hit === null ? null : clock - r.hit;
                    if (r.start !== null) r.swords.move(elapsed, age);
                    const fade = age === null ? 0 : ease((age - cfg.bind) / (plan.exit - cfg.bind));
                    pose(r, 1, 0, 1 - fade, 1);
                } else if (mode === 'C') {
                    const shade = mix(r.from, i === active ? 1 : plan.shade, ease(t / plan.shift));
                    const visibility = mix(
                        plan.restOpacity,
                        1,
                        unit((shade - plan.shade) / (1 - plan.shade))
                    );
                    pose(r, 1, 0, (1 - exit) * visibility, shade);
                } else if (exit === 1) {
                    pose(r, 1, 0, 0, 1);
                } else if (r.start === null) {
                    pose(r, 1, 0, 1, 1);
                } else if (mode === 'A') {
                    const gleam = ease(elapsed / plan.rise) * (1 - exit);
                    pose(r, 1 + (plan.scale - 1) * gleam - exit * 0.1, 0, 1 - exit, 1, gleam);
                } else {
                    const rise = 1 - (1 - unit(elapsed / plan.rise)) ** 3;
                    const fall = r.hit !== null ? 1 : unit((elapsed - plan.rise) / plan.fall) ** 2;
                    const lift = plan.lift * rise;
                    pose(
                        r,
                        1 + 0.055 * rise - 0.19 * fall - 0.25 * exit,
                        mix(lift, -plan.drop, fall) - exit * 5,
                        1 - exit,
                        1
                    );
                }
            }
        }
        const mark = (event, slot, kind) =>
            events.push({ frame, event, slot, kind, life: game.health, turn: game.battle?.turn });
        for (const [i, r] of rows.entries()) {
            const play = r.actor.playAction.bind(r.actor);
            r.actor.playAction = (kind, reduced, contact, complete, ...rest) => {
                if (!['attack', 'prepare'].includes(kind) || !d.ui.busy)
                    return play(kind, reduced, contact, complete, ...rest);
                mark('start', i, kind);
                if (mode !== 'base' && !reduced && !d.ui.reduced) begin(i);
                return play(
                    kind,
                    reduced,
                    () => {
                        r.hit = clock;
                        contact?.();
                        mark('hit', i, kind);
                    },
                    () => {
                        mark('rest', i, kind);
                        complete?.();
                    },
                    ...rest
                );
            };
        }
        d.schedule((dt) => {
            clock += dt;
        }, 0);
        cc.director.on(cc.Director.EVENT_AFTER_UPDATE, draw);
        window.intentRun = {
            events,
            advance(i) {
                frame = i;
                if (i === cfg.trigger)
                    d.scene.screens.battle
                        .getChildByName('end-turn')
                        .getComponent('ButtonAction')
                        .activate();
            },
            sample() {
                const b = game.battle;
                return {
                    frame,
                    life: game.health,
                    turn: b.turn,
                    busy: d.ui.busy,
                    discarding: d.hand.discarding,
                    actors: rows.map((r) => [
                        round(r.body.node.position.x),
                        round(r.body.node.position.y),
                    ]),
                    badges: rows.map((r) => ({
                        value: r.label.string,
                        blades: r.swords?.sample() ?? null,
                        scale: round(r.amount.scale.x),
                        y: round(r.amount.position.y - r.baseY),
                        layers: r.layers.map((n) =>
                            [n.position.x, n.position.y, n.scale.x, n.scale.y].map(round)
                        ),
                        text: [r.label.color.r, r.label.color.g, r.label.color.b],
                        alpha: r.opacity?.opacity ?? 255,
                        shade: r.body.color.r,
                        box: round(r.intent.node.getComponent('cc.UITransform').width),
                    })),
                };
            },
        };
    }
    async function boot() {
        try {
            const s = window.__emberUI?.snapshot();
            if (!s?.ready || s.phase !== 'battle' || s.busy || s.handMotion?.dealing)
                return requestAnimationFrame(boot);
            const rig = cfg.clash && mode !== 'base' ? await window.prepareClash(cfg, plan) : null;
            install(
                cc.director.getScene().getComponentInChildren('GameDirector'),
                __survivalGame,
                rig
            );
        } catch (e) {
            window.intentError = e.stack || String(e);
            console.error(e);
        }
    }
    boot();
})();
