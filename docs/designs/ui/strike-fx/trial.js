// Observe the native effect. In the six-hit sample only, add temporary strikes to a short hand.
(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('save') !== 'off' || q.get('preview') !== 'encounter') return;
    const config = window.strikeConfig,
        key = q.get('scene'),
        plan = config.scenes[key],
        mode = 'live',
        capture = q.has('capture');
    async function install(d, g) {
        const b = g.battle,
            opponents = d.renderer.opponents;
        const actors = [d.hero, ...opponents].filter((a) => a?.sculpt);
        const contacts = [],
            anchor = d.dragLayer || d.effectsRoot;
        let counter = 0,
            frame = 0,
            first = -1,
            follow = -1,
            count = 0,
            turnEnded = false,
            extra = 0;
        const time = () => (capture ? frame : counter);
        for (const [slot, actor] of opponents.entries()) {
            if (!actor?.sculpt) continue;
            const meter = d.renderer.combatMeter(slot),
                base = meter.impact.bind(meter);
            meter.impact = (hit, reduced) => {
                base(hit, reduced);
                if (!hit.counter && hit.loss) {
                    const origin = anchor
                        .getComponent('cc.UITransform')
                        .convertToNodeSpaceAR((actor.impactAnchor ?? actor.node).worldPosition);
                    const body = actor.node.getComponent('cc.UITransform');
                    contacts.push({
                        n: time(),
                        slot,
                        hp: hit.hp,
                        loss: hit.loss,
                        kind: hit.sourceCardKind,
                        center: [origin.x, origin.y],
                        body: [body.width, body.height],
                    });
                }
            };
        }
        function hand() {
            return b.hand.filter((c) => c.kind === config.card);
        }
        function supply() {
            if (!plan.series) return;
            const n = 3 - hand().length;
            if (n < 1) return;
            for (let j = 0; j < n; j++)
                b.hand.push({ id: 'demo-' + ++extra, kind: config.card, temporary: true });
            d.refresh();
        }
        supply();
        function strike() {
            const card = hand()[0];
            if (!card || g.cardBlocked(card)) throw Error('打击不可用');
            d.playCard(card.id, plan.slot);
            count++;
        }
        function fire() {
            if (first >= 0 || d.ui.busy || d.ui.overlay || g.phase !== 'battle') return false;
            first = time();
            strike();
            if (plan.series || plan.repeat) follow = first + (plan.repeat || 36);
            return true;
        }
        d.schedule(() => {
            counter++;
            if (follow < 0 || time() < follow || d.ui.busy || d.ui.overlay || g.phase !== 'battle')
                return;
            if (plan.series && count === 3 && !turnEnded) {
                turnEnded = true;
                d.enemyTurn();
                follow = time() + 32;
                return;
            }
            if (plan.series && count === 3) {
                if (b.turn !== 2 || window.__emberUI.snapshot().handMotion?.dealing) return;
                supply();
            }
            strike();
            follow = plan.series && count < 6 ? time() + 36 : -1;
        }, 0);
        const snapshot = () => {
            const round = (v) => Math.round(v * 1000) / 1000;
            const figures = actors.map((a) => {
                const n = a.sculpt.art.node,
                    t = a.node.getChildByName('TargetBounds');
                return [
                    n.position.x,
                    n.position.y,
                    n.angle,
                    n.scale.x,
                    n.scale.y,
                    a.node.position.x,
                    a.node.position.y,
                    t.position.x,
                    t.position.y,
                ].map(round);
            });
            const meters = actors
                .map((_, i) => i - 1)
                .map((s) => {
                    const m = d.renderer.combatMeter(s);
                    return [
                        m.state.hp,
                        m.state.defense.amount,
                        ...m.state.effects.map((f) => f.icon + f.amount),
                    ];
                });
            const floats = d.effectsRoot.children
                .filter((n) => n.name === 'FloatingText' && n.activeInHierarchy)
                .map((n) => [
                    n.getComponentInChildren('cc.Label').string,
                    round(n.position.x),
                    round(n.position.y),
                ]);
            return {
                figures,
                meters,
                floats,
                busy: d.ui.busy,
                phase: g.phase,
                hp: [b.hp, ...(b.companions ?? []).map((x) => x.hp)],
                energy: b.stamina,
                reduced: d.ui.reduced,
                fx: anchor.children.filter((n) => n.name === 'StrikeFlash' && n.activeInHierarchy)
                    .length,
                paths: anchor.children
                    .filter((n) => n.name === 'StrikeFlash' && n.activeInHierarchy)
                    .map((n) => [n.position.x, n.position.y, n.angle].map(round)),
                turn: b.turn,
                extra,
            };
        };
        window.impactCheck = {
            key,
            mode,
            fire,
            contacts,
            sample: snapshot,
            frame(n) {
                frame = n;
            },
        };
        if (!capture) toolbar(impactCheck);
    }
    function toolbar(study) {
        const el = document.createElement('nav');
        el.style.cssText =
            'position:fixed;top:4px;left:50%;transform:translateX(-50%);background:#111e2be0;display:flex;align-items:center;gap:5px;z-index:25;white-space:nowrap;padding:3px;font:clamp(11px,1vw,15px) "Microsoft YaHei",sans-serif';
        function add(name, text) {
            const n = document.createElement(name);
            n.textContent = text || '';
            n.style.cssText =
                'padding:6px 9px;font:inherit;color:#f6ecda;background:#182938;border:0;cursor:pointer';
            el.append(n);
            return n;
        }
        function select(rows, chosen, label, fn) {
            const n = add('select');
            n.setAttribute('aria-label', label);
            for (const [id, item] of Object.entries(rows))
                n.add(new Option((item.hint ? id + ' ' : '') + item.name, id));
            n.value = chosen;
            n.onchange = () => fn(n.value);
        }
        const open = (s, v, auto) =>
            location.assign('/play.html?scene=' + s + '&v=' + v + (auto ? '&auto=1' : ''));
        select(config.scenes, key, '场景', (s) => open(s, mode, false));
        add('span', '01B 疾切');
        const play = add(
            'button',
            plan.series ? '连续打六张' : plan.repeat ? '打出两张' : '打出《打击》'
        );
        play.style.color = '#112030';
        play.style.background = '#f3d69f';
        const start = () => {
            if (!study.fire()) open(key, mode, false);
            else play.textContent = '再看一次';
        };
        play.onclick = start;
        add('button', '重置').onclick = () => open(key, mode, false);
        add('a', '对照').href = '/?scene=' + key;
        document.body.append(el);
        if (q.has('auto')) setTimeout(start, 500);
    }
    function wait() {
        const s = window.__emberUI?.snapshot();
        if (!s?.ready || s.busy || s.phase !== 'battle' || s.handMotion?.dealing)
            return requestAnimationFrame(wait);
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        install(d, __survivalGame).catch((e) => {
            window.impactError = e.stack;
            console.error(e);
        });
    }
    wait();
})();
