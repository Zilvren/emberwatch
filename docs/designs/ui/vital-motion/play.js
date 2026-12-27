// Disposable preview of the first play only. No edits to the shipping bundle, rules, or save system.
(() => {
    const query = new URLSearchParams(location.search);
    if (query.get('save') !== 'off' || query.get('preview') !== 'encounter') return;
    const { motion, marks, trace } = window.vitalBeat;
    const key = Object.hasOwn(motion.labels, query.get('v')) ? query.get('v') : 'B';
    const record = query.has('capture');
    const sampleId = 'preview-two-strikes';
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const color = (css) => new cc.Color().fromHEX(css);
    function check(result) {
        if (!result.ok) throw Error(result.message);
    }
    function setup(game) {
        const b = game.battle;
        if (b.enemy !== 's04' || b.companions?.[0]?.enemy !== 's05' || b.turn !== 1)
            throw Error('双怪测试遭遇已更改');
        check(game.endTurn());
        for (let i = 0; i < 2; i++) {
            const id = 'review-attack-' + i;
            b.hand.push({ id, kind: 'suit_b1', temporary: true });
            check(game.play(id, 0));
        }
        check(game.endTurn());
        b.hand.splice(2, 0, { id: sampleId, kind: 'suit_06', temporary: true });
    }
    function graphics(parent, name, order) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        parent.addChild(n);
        n.addComponent('cc.UITransform').setContentSize(1, 1);
        if (order !== undefined) n.setSiblingIndex(order);
        return n.addComponent('cc.Graphics');
    }
    function overlay(meter) {
        const root = meter.root,
            bar = meter.progress.paintedFill.node;
        const width = bar.getComponent('cc.UITransform').width;
        const line = graphics(root, 'LostHealth', bar.getSiblingIndex() + 1);
        const fragments = graphics(root, 'ShieldBreak');
        const home = root.position.clone();
        line.node.setPosition(bar.position);
        fragments.node.setPosition(meter.defense.root.position);
        function fracture(time, active) {
            fragments.clear();
            if (!active || time >= motion.scatter || time < 0) return;
            const t = time / motion.scatter;
            for (const part of motion.cuts) {
                const [vx, vy] = part.velocity,
                    points = part.poly;
                const angle = time * part.spin,
                    s = Math.sin(angle),
                    c = Math.cos(angle),
                    size = 1 - t * t * 0.44;
                const cx = points.reduce((n, p) => n + p[0], 0) / points.length;
                const cy = points.reduce((n, p) => n - p[1], 0) / points.length;
                const dx = cx + time * vx,
                    dy = cy + time * vy - 360 * time * time;
                const ink = color(part.tint);
                ink.a = Math.round(245 * (1 - smoothStep(t, 0.28, 1)));
                fragments.fillColor = ink;
                points.forEach(([x, y], i) => {
                    const u = (x - cx) * size,
                        v = (-y - cy) * size;
                    const px = dx + c * u - s * v,
                        py = dy + s * u + c * v;
                    if (i) fragments.lineTo(px, py);
                    else fragments.moveTo(px, py);
                });
                fragments.close();
                fragments.fill();
            }
        }
        function smoothStep(t, a, b) {
            t = Math.max(0, Math.min(1, (t - a) / (b - a)));
            return t * t * (3 - 2 * t);
        }
        function paint(mode, run, seconds, f) {
            line.clear();
            const px = width / run.before.max;
            const remaining = (f.edge - f.hp) * px;
            if (remaining > 0.12 && f.opacity > 0.01) {
                const mix = motion.pale.map((v, i) =>
                    Math.round(v + (motion.hot[i] - v) * f.flash)
                );
                const x = px * f.hp - width / 2;
                line.fillColor = new cc.Color(...mix, Math.round(255 * f.opacity));
                line.rect(x, -2.7, remaining, 5.4);
                line.fill();
            }
            if (mode === 'C') {
                root.setPosition(home.x + f.recoil * 0.64, home.y - f.recoil, home.z);
                const hit = run.steps.find((m) => m.broken);
                fracture(seconds - (hit?.at || 0), !!hit);
            }
        }
        function reset() {
            line.clear();
            fragments.clear();
            root.setPosition(home);
        }
        return { paint, reset };
    }
    function install() {
        const director = cc.director.getScene().getComponentInChildren('GameDirector');
        const game = window.__survivalGame;
        setup(game);
        director.refresh(true);
        const target = director.renderer.opponents[0];
        const meter = director.renderer.battleLayout.enemyControls[0].meter;
        const nativeRender = meter.render.bind(meter),
            nativeEffect = director.effect.bind(director);
        const nativePlay = director.playCard.bind(director),
            nativeTurn = director.enemyTurn.bind(director);
        const label = meter.name.string;
        const hud = overlay(meter);
        const events = [];
        const before = copy(meter.state);
        const controls = record ? null : toolbar();
        const snapshot = () => ({
            key,
            clock,
            issued,
            impact,
            done,
            stage,
            lines: events.slice(),
            remaining: game.battle?.hp,
            visible: parseInt(meter.current.string, 10),
            bar: meter.progress.paintedFill.fillRange,
            armor: meter.defense.root.active ? Number(meter.defense.amount.string) : 0,
            statuses: meter.state.effects.map((e) => e.icon),
            shield: meter.defense.root.active,
            trail: lastFrame ? lastFrame.edge - lastFrame.hp : 0,
            meter: [meter.root.worldPosition.x, 900 - meter.root.worldPosition.y],
            actor: [target.node.worldPosition.x, 900 - target.node.worldPosition.y],
            source: before,
            steps: run?.steps ?? [],
            reduced: director.ui.reduced,
            hand: game.battle?.hand.map((c) => c.kind),
            effectCount: director.effectsRoot.children.length,
        });
        let clock = 0,
            issued = null,
            impact = null,
            stage = 'ready',
            done = false,
            run = null,
            lastFrame = null;
        let current = key;
        const remember = (event, extra = {}) =>
            events.push({ event, t: clock, hp: parseInt(meter.current.string, 10), ...extra });
        function conclude() {
            if (!run || done) return;
            done = true;
            stage = 'done';
            lastFrame = null;
            if (run.custom) {
                hud.reset();
                nativeRender(run.after, label);
            }
            controls?.complete();
            remember('settled');
        }
        function strike(index) {
            const hit = run.steps[index];
            const shown = {
                ...run.after,
                hp: hit.to,
                defense: { ...run.after.defense, amount: hit.guard },
            };
            // For 破局 the vulnerability is applied after the first hit and before the second.
            nativeRender(shown, label);
            if (index) target.playAction('hurt', false);
            const text = (hit.broken ? '破甲 ' : '') + '−' + hit.loss;
            nativeEffect('attack', target, text);
            const floating = director.effectsRoot.children.at(-1);
            const digits = floating?.getComponentInChildren('cc.Label');
            if (digits) {
                // Leave space for the original card's exit animation and the second float.
                const p = digits.node.position;
                digits.fontFamily = 'Cambria, "Noto Serif SC", SimSun, serif';
                digits.fontSize = index === 0 ? 26 : 33;
                digits.lineHeight = digits.fontSize + 5;
                digits.enableOutline = true;
                digits.outlineWidth = 1.8;
                digits.outlineColor = color('#191622');
                digits.color = color(index === 0 ? '#ffdeba' : '#fff1dc');
                digits.node.setPosition(
                    p.x + (index === 0 ? 50 : 104),
                    p.y + (index === 0 ? 50 : 4),
                    p.z
                );
            }
            run.shown = index;
            remember('hit', { index, text });
        }
        function frame() {
            if (!run || done || impact === null) return;
            const age = clock - impact;
            if (!run.custom) {
                if (age > 0.75) conclude();
                return;
            }
            const f = trace(current, run.steps, age);
            if (f.index > run.shown) strike(f.index);
            lastFrame = f;
            hud.paint(current, run, age, f);
            if (f.ended) conclude();
        }
        // Take the hit signal from the original actor callback. Never use the card-click time as impact time.
        director.effect = function (kind, actor, text) {
            if (run && !done && impact === null && actor === target && kind === 'attack') {
                impact = clock;
                stage = 'impact';
                remember('contact', { text });
                if (run.custom) {
                    frame();
                    return;
                }
                remember('original', { text });
            }
            return nativeEffect(kind, actor, text);
        };
        director.playCard = function (id, slot) {
            if (
                issued !== null ||
                id !== sampleId ||
                (slot ?? 0) !== 0 ||
                director.ui.busy ||
                game.cardBlocked(game.battle.hand.find((c) => c.id === id))
            ) {
                if (run && !done) conclude();
                return nativePlay(id, slot);
            }
            const initial = copy(meter.state);
            const result = nativePlay(id, slot);
            const action = game.lastCombatEvents;
            if (!action.some((item) => item.type === 'card-play-start' && item.cardId === id))
                return result;
            issued = clock;
            const after = copy(meter.state);
            const hits = marks(initial, after, action, 0);
            run = {
                before: initial,
                after,
                steps: hits,
                shown: -1,
                custom: current !== '00' && !director.ui.reduced && !!hits.length,
            };
            if (run.custom) nativeRender(initial, label);
            stage = 'committed';
            remember('commit', { after: after.hp });
            controls?.lock();
            if (director.ui.reduced || !hits.length) conclude();
            return result;
        };
        director.enemyTurn = function () {
            conclude();
            return nativeTurn();
        };
        const tick = (dt) => {
            if (!Number.isFinite(dt)) throw Error('缺少引擎时间步长');
            clock += Math.max(0, dt);
            if (!run || done) return;
            if (!meter.root.isValid || game.phase !== 'battle' || director.ui.reduced) {
                conclude();
                return;
            }
            if (impact === null && clock - issued > 1.0) {
                conclude();
                return;
            }
            frame();
        };
        director.schedule(tick, 0);
        const launch = () => {
            if (
                issued !== null ||
                director.ui.busy ||
                !game.battle.hand.some((c) => c.id === sampleId)
            )
                return false;
            director.playCard(sampleId, 0);
            return issued !== null;
        };
        const choose = (value) => {
            if (issued !== null || !Object.hasOwn(motion.labels, value)) return false;
            current = value;
            controls?.highlight(value);
            return true;
        };
        window.beatTrial = { launch, choose, read: () => ({ ...snapshot(), key: current }) };
        choose(key);
        if (!record && query.has('auto')) window.setTimeout(launch, 650);
    }

    function toolbar() {
        const css = document.createElement('style');
        css.textContent =
            'html #trial{position:fixed;top:7px;left:50%;transform:translateX(-50%);z-index:80;display:flex;align-items:center;gap:5px;color:#efe6d8;font:14px "Microsoft YaHei",sans-serif;white-space:nowrap}#trial button,#trial a{font:inherit;color:inherit;border:0;cursor:pointer;background:#0d1724cc;text-decoration:none;padding:8px 11px}#trial [aria-pressed=true],#trial a:hover,#trial button:hover{border-bottom:1px solid #ffe5ac;color:#ffde9a}#trial #use{background:#ebd9b7;color:#182131}#trial button:disabled{cursor:default;opacity:.65}@media(max-width:1000px),(max-height:560px){html #trial{top:3px;gap:2px;font-size:11px}#trial button,#trial a{padding:4px 6px}}';
        document.head.appendChild(css);
        const nav = document.createElement('nav');
        nav.id = 'trial';
        const options = [];
        for (const [id, name] of Object.entries(motion.labels)) {
            const el = document.createElement('button');
            el.dataset.code = id;
            el.textContent = id === '00' ? '00 原版' : id + ' ' + name;
            el.onclick = () => {
                if (!window.beatTrial.choose(id)) location.assign('/play.html?v=' + id);
            };
            nav.appendChild(el);
            options.push(el);
        }
        const use = document.createElement('button');
        use.id = 'use';
        use.textContent = '打出《破局》';
        use.onclick = () => window.beatTrial.launch();
        nav.appendChild(use);
        const again = document.createElement('button');
        again.textContent = '重置';
        again.onclick = () => location.reload();
        nav.appendChild(again);
        const videos = document.createElement('a');
        videos.href = '/';
        videos.textContent = '同步对照';
        nav.appendChild(videos);
        document.body.appendChild(nav);
        return {
            highlight(id) {
                for (const b of options)
                    b.setAttribute('aria-pressed', String(b.dataset.code === id));
                const p = new URL(location.href);
                p.searchParams.set('v', id);
                history.replaceState(null, '', p);
            },
            lock() {
                use.disabled = true;
            },
            complete() {
                use.disabled = false;
                use.textContent = '再看一次';
                use.onclick = () =>
                    location.assign('/play.html?v=' + window.beatTrial.read().key + '&auto=1');
            },
        };
    }
    function wait() {
        const s = window.__emberUI?.snapshot();
        if (
            !s?.ready ||
            s.phase !== 'battle' ||
            s.busy ||
            s.handMotion?.dealing ||
            !window.cc?.director?.getScene()
        )
            return requestAnimationFrame(wait);
        try {
            install();
        } catch (e) {
            window.beatError = e.stack;
            console.error(e);
        }
    }
    wait();
})();
