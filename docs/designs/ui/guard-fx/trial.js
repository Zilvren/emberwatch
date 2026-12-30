// Drive a two-turn battle through the game's own card and turn commands.
(() => {
    const args = new URLSearchParams(location.search),
        cfg = window.guardStudy;
    if (!cfg || args.get('save') !== 'off' || args.get('preview') !== 'encounter') return;
    const mode = args.get('mode'),
        capture = args.has('capture');
    function install(d, g) {
        const m = d.renderer.combatMeter(-1),
            shield = m.defense,
            hero = d.hero;
        if (cfg.native && (!m.guard || window.guardArt)) throw Error('原生格挡组件未加载');
        if (!cfg.native && m.guard)
            throw Error('请用接入前的游戏导出比较候选，原生录像用 official 参数');
        const fx = window.guardArt?.(shield, mode, cfg) ?? {
            start() {},
            tick() {},
            clear() {},
            state() {
                return m.guard?.cue ? [m.guard.cue, Math.round(m.guard.age * 1000)] : null;
            },
        };
        const events = [],
            hits = [],
            commands = [];
        let frame = -1,
            elapsed = 0,
            started = false,
            step = 0,
            next = 0,
            readyAt = 0;
        const record = (kind, from, to) =>
            events.push({ frame, kind, from, to, turn: g.battle.turn });
        const paint = m.paint.bind(m),
            tick = m.tick.bind(m),
            impact = m.impact.bind(m),
            reset = m.reset.bind(m);
        m.paint = (state, instant, absorbed) => {
            const before = m.state?.defense.amount ?? 0;
            paint(state, instant, absorbed);
            const after = state.defense.amount;
            if (before === after) return;
            const kind =
                after > before ? (before ? 'stack' : 'gain') : after === 0 ? 'empty' : 'absorb';
            record(kind, before, after);
            if (!after || d.ui.reduced) fx.clear();
            else if (after > before) fx.start(kind);
        };
        m.impact = (hit, reduced) => {
            impact(hit, reduced);
            hits.push({
                frame,
                hp: hit.hp,
                guard: hit.guard,
                absorbed: hit.absorbed,
                loss: hit.loss,
            });
            if (hit.guard > 0 && hit.absorbed > 0 && !reduced) fx.start('absorb');
        };
        if (!cfg.native) {
            m.tick = (dt) => {
                tick(dt);
                if (d.ui.reduced || !shield.root.activeInHierarchy || !Number.isFinite(dt))
                    fx.clear();
                else fx.tick(dt);
            };
            m.reset = () => {
                reset();
                fx.clear();
            };
        }
        function stepBattle(now) {
            if (
                !started ||
                step >= 5 ||
                now + 1e-8 < next ||
                d.ui.busy ||
                d.ui.overlay ||
                g.phase !== 'battle'
            )
                return;
            const b = g.battle;
            if (step === 3) {
                if (b.turn !== 2 || window.__emberUI.snapshot().handMotion?.dealing) return;
                if (!readyAt) readyAt = now + cfg.waitTurn / cfg.fps;
                if (now < readyAt) return;
            }
            const end = step === 2 || step === 4;
            commands.push({ frame, turn: b.turn, action: end ? 'end' : cfg.card });
            if (end) d.enemyTurn();
            else {
                const c = b.hand.find((c) => c.kind === cfg.card);
                if (!c || g.cardBlocked(c)) throw Error('《防御》无法使用');
                d.playCard(c.id);
            }
            step++;
            next = now + cfg.spacing / cfg.fps;
        }
        function fire() {
            if (started || d.ui.busy || d.ui.overlay || g.phase !== 'battle' || g.battle.turn !== 1)
                return false;
            started = true;
            stepBattle(elapsed);
            return true;
        }
        const round = (n) => Math.round(n * 1000) / 1000;
        function sample() {
            const n = hero.sculpt.art.node,
                b = g.battle,
                h = shield.root,
                coord = h.worldPosition;
            const scale = h.worldScale;
            const labels = d.effectsRoot.children
                .filter((e) => e.name === 'FloatingText' && e.activeInHierarchy)
                .map((e) => [
                    e.getComponentInChildren('cc.Label').string,
                    round(e.position.x),
                    round(e.position.y),
                ]);
            return {
                turn: b.turn,
                hp: m.state.hp,
                amount: m.state.defense.amount,
                shown: h.activeInHierarchy,
                digit: shield.amount.string,
                anchor: [coord.x, coord.y, scale.x].map(round),
                hpLabel: m.current.string,
                labels,
                actor: [n.position.x, n.position.y, n.angle, n.scale.x, n.scale.y].map(round),
                busy: d.ui.busy,
                energy: b.stamina,
                reduced: d.ui.reduced,
                breakAge: Number.isFinite(m.motion.broken) ? round(m.motion.broken) : null,
                fx: fx.state(),
            };
        }
        window.guardRun = {
            events,
            hits,
            commands,
            fire,
            sample,
            mode,
            advance(n) {
                frame = n;
                elapsed = n / cfg.fps;
                if (n === cfg.first && !fire()) throw Error('无法开始试演');
                stepBattle(elapsed);
            },
        };
        if (!capture) {
            d.schedule((dt) => {
                frame++;
                elapsed += dt;
                stepBattle(elapsed);
            }, 0);
            toolbar(window.guardRun);
        }
    }
    function toolbar(run) {
        const nav = document.createElement('nav');
        nav.style.cssText =
            'position:fixed;top:4px;left:50%;transform:translateX(-50%);background:#0e1826ee;color:#f7e8cf;display:flex;align-items:center;gap:5px;z-index:25;white-space:nowrap;padding:4px;font:clamp(11px,1vw,15px) "Microsoft YaHei",sans-serif';
        const add = (tag, text) => {
            const n = document.createElement(tag);
            n.textContent = text;
            n.style.cssText =
                'padding:6px 10px;background:#1a293b;color:inherit;font:inherit;text-decoration:none;cursor:pointer;border:0';
            nav.append(n);
            return n;
        };
        const select = add('select', '');
        select.setAttribute('aria-label', '切换格挡特效');
        for (const [id, v] of Object.entries(cfg.modes))
            select.add(new Option((id === 'base' ? '' : id + ' · ') + v.name, id));
        select.value = mode;
        const go = (id, play) => location.assign('/play.html?mode=' + id + (play ? '&auto=1' : ''));
        select.onchange = () => go(select.value, false);
        const play = add('button', '试打两回合');
        play.style.background = '#efd4a4';
        play.style.color = '#14202c';
        play.onclick = () => {
            if (run.fire()) play.textContent = '再看一次';
            else go(mode, true);
        };
        add('button', '重置').onclick = () => go(mode, false);
        if (!cfg.native) add('a', '返回对照').href = '/?view=' + mode;
        document.body.append(nav);
        if (args.has('auto')) setTimeout(() => play.click(), 360);
    }
    function boot() {
        const state = window.__emberUI?.snapshot();
        if (!state?.ready || state.busy || state.phase !== 'battle' || state.handMotion?.dealing)
            return requestAnimationFrame(boot);
        try {
            install(cc.director.getScene().getComponentInChildren('GameDirector'), __survivalGame);
        } catch (e) {
            window.guardError = e.stack;
            console.error(e);
        }
    }
    boot();
})();
