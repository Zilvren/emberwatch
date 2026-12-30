// Fixture only. The native session still owns card costs, healing, limits, flight and input.
(() => {
    const q = new URLSearchParams(location.search),
        cfg = window.healStudy;
    if (!cfg || q.get('save') !== 'off') return;
    const id = q.get('mode'),
        scene = q.get('scene'),
        profile = cfg.scenes[scene],
        capture = q.has('capture');
    const error = (e) => {
        window.healError = e.stack || String(e);
        console.error(e);
    };
    const round = (x) => Math.round(x * 1000) / 1000;
    function arrange(d, g) {
        for (const command of [
            { type: 'start', tier: 'standard', profession: 'warrior' },
            { type: 'preview-enemy', enemy: cfg.enemy },
        ]) {
            const r = d.session.execute(command);
            if (!r.ok) throw Error(r.message);
        }
        const b = g.battle;
        g.health -= profile.missing;
        b.hand.splice(
            Math.floor(b.hand.length / 2),
            0,
            ...cfg.cards.map((kind, i) => ({ id: 'heal-study-' + i, kind, temporary: true }))
        );
        d.refresh(true);
    }
    function install(d, g) {
        const b = g.battle,
            m = d.renderer.combatMeter(-1),
            fill = m.progress.paintedFill;
        if (g.profession !== 'warrior' || !m || !fill) throw Error('战斗样本未正确载入');
        const commands = [],
            events = [];
        let frame = 0,
            time = 0,
            first = -1,
            index = 0;
        if (cfg.native && (!m.healing || window.createHealStudy))
            throw Error('需要包含原生生命回复的游戏构建');
        if (!cfg.native && m.healing) throw Error('历史对照需要接入前的固定导出');
        const study =
            cfg.native || id === 'base' ? null : window.createHealStudy(m, id, cfg.modes[id]);
        if (study) {
            const paint = m.paint.bind(m),
                tick = m.tick.bind(m),
                reset = m.reset.bind(m);
            m.paint = (state, instant, absorbed) => {
                const before = m.state;
                paint(state, instant, absorbed);
                if (
                    instant ||
                    d.ui.reduced ||
                    !before ||
                    state.max !== before.max ||
                    state.hp < before.hp
                )
                    study.clear();
                else if (state.hp > before.hp) study.begin(before.hp, state.hp, state.max);
                else study.render();
            };
            m.tick = (dt) => {
                tick(dt);
                if (d.ui.reduced || !Number.isFinite(dt)) study.clear();
                else study.tick(dt);
            };
            m.reset = () => {
                study.clear();
                reset();
            };
        }
        if (!cfg.native) {
            const effect = d.effect.bind(d);
            d.effect = (kind, actor, text, hit) => {
                if (kind === 'heal' && actor === d.hero) {
                    events.push({ frame, kind, text });
                    if (study) return;
                }
                return effect(kind, actor, text, hit);
            };
        }
        function play() {
            const card = b.hand.find((c) => c.id === 'heal-study-' + index);
            if (!card) throw Error('找不到试演牌');
            const before = g.health,
                blocked = g.cardBlocked(card);
            if (blocked) throw Error(blocked);
            d.playCard(card.id);
            const command = {
                frame,
                kind: card.kind,
                before,
                after: g.health,
                energy: b.stamina,
                heal: g.lastCombatEvents
                    .filter((e) => e.type === 'heal-player')
                    .reduce((sum, e) => sum + e.amount, 0),
            };
            if (before >= g.health || b.hand.some((c) => c.id === card.id))
                throw Error('样本未完成真实治疗结算');
            commands.push(command);
            index++;
        }
        const canPlay = () => !d.ui.busy && !d.ui.overlay && g.phase === 'battle' && b.turn === 1;
        function fire() {
            if (first >= 0 || !canPlay()) return false;
            first = time;
            play();
            return true;
        }
        function follow() {
            if (
                first >= 0 &&
                index === 1 &&
                time - first >= (profile.gap ?? cfg.gap) / cfg.fps - 1e-6 &&
                canPlay()
            )
                play();
        }
        function sample() {
            const n = d.hero.sculpt?.art?.node ?? d.hero.node;
            const pos = fill.node.worldPosition;
            const rect = fill.node.getComponent('cc.UITransform');
            const labels = d.effectsRoot.children
                .filter(
                    (item) =>
                        item.activeInHierarchy && ['FloatingText', 'HealBurst'].includes(item.name)
                )
                .map((item) => item.getComponentInChildren('cc.Label')?.string ?? item.name);
            return {
                hp: g.health,
                max: m.state.max,
                hud: m.state.hp,
                amount: m.current.string,
                energy: b.stamina,
                turn: b.turn,
                phase: g.phase,
                guard: m.state.defense.amount,
                busy: d.ui.busy,
                hand: b.hand.map((c) => c.kind),
                actor: [n.position.x, n.position.y, n.angle, n.scale.x, n.scale.y].map(round),
                anchor: [pos.x, pos.y, rect.width, rect.height, fill.node.worldScale.x].map(round),
                reduced: d.ui.reduced,
                range: round(fill.fillRange),
                scale: round(m.current.node.scale.x),
                original: labels,
                fx: cfg.native
                    ? m.healing.brush?.node.active
                        ? { sy: round(fill.node.scale.y), visible: true }
                        : null
                    : (study?.sample() ?? null),
            };
        }
        window.healRun = {
            id,
            scene,
            commands,
            events,
            sample,
            fire,
            advance(n) {
                frame = n;
                time = n / cfg.fps;
                if (frame === cfg.first && !fire()) throw Error('试演未就绪');
                follow();
            },
        };
        if (!capture) {
            d.schedule((dt) => {
                frame++;
                time += dt;
                try {
                    follow();
                } catch (e) {
                    index = 2;
                    error(e);
                }
            }, 0);
            toolbar(healRun);
        }
    }
    function toolbar(run) {
        const bar = document.createElement('nav');
        bar.style.cssText =
            'position:fixed;top:5px;left:50%;transform:translateX(-50%);display:flex;gap:5px;align-items:center;background:#0e1a29ef;padding:4px;color:#f5e7d1;font:clamp(11px,1vw,15px) "Microsoft YaHei",sans-serif;z-index:18;white-space:nowrap';
        function add(tag, str = '') {
            const n = document.createElement(tag);
            n.style.cssText =
                'background:#1d2c40;border:0;cursor:pointer;color:inherit;font:inherit;padding:6px 9px;text-decoration:none';
            n.textContent = str;
            bar.append(n);
            return n;
        }
        const open = (i, s, auto = false) =>
            location.assign('/play.html?mode=' + i + '&scene=' + s + (auto ? '&auto=1' : ''));
        const select = (label, items, key, change) => {
            const el = add('select');
            el.setAttribute('aria-label', label);
            for (const [k, o] of Object.entries(items))
                el.add(new Option((o.hint && k !== 'base' ? k + ' · ' : '') + o.name, k));
            el.value = key;
            el.onchange = () => change(el.value);
        };
        select('方案', cfg.modes, id, (k) => open(k, scene));
        select('战斗样本', cfg.scenes, scene, (k) => open(id, k));
        const play = add('button', '连用两张');
        play.style.background = '#f6d6a2';
        play.style.color = '#192333';
        play.onclick = () => {
            if (run.commands.length || __survivalGame.health !== run.initialHp || !run.fire())
                open(id, scene, true);
            else play.textContent = '再看一次';
        };
        run.initialHp = __survivalGame.health;
        add('button', '重置').onclick = () => open(id, scene);
        if (!cfg.native) add('a', '返回对照').href = '/?view=' + id;
        document.body.append(bar);
        if (q.has('auto')) setTimeout(() => play.click(), 400);
    }
    let armed = false;
    function wait() {
        try {
            const state = window.__emberUI?.snapshot();
            if (!state?.ready || state.busy || state.handMotion?.dealing)
                return requestAnimationFrame(wait);
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = __survivalGame;
            if (!armed) {
                armed = true;
                arrange(d, g);
                return requestAnimationFrame(wait);
            }
            if (state.phase !== 'battle') return requestAnimationFrame(wait);
            install(d, g);
        } catch (e) {
            error(e);
        }
    }
    wait();
})();
