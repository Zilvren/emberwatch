// Choose a real card and set the prior battle counters only in this disposable encounter.
(() => {
    const cfg = window.seriesStudy,
        q = new URLSearchParams(location.search);
    if (!cfg || q.get('save') !== 'off') return;
    const capture = q.has('capture'),
        mode = q.get('mode'),
        plan = cfg.options[mode];
    let x = +q.get('x'),
        prepared = false;
    const fail = (e) => {
        window.seriesError = e.stack || String(e);
        console.error(e);
    };
    function choose(d, g) {
        const b = g.battle;
        const kind = mode === 'ramp' && x < 3 ? (x === 1 ? 'suit_b1' : 'suit_06') : plan.kind;
        if (b.suit) {
            b.suit.rounds = mode === 'ramp' ? Math.max(0, x - 3) : 0;
            b.suit.dyed = mode === 'dyed' ? Math.max(0, x - 2) : 0;
        }
        const i = b.hand.findIndex((c) => c.id.startsWith('series-study-'));
        const card = { id: 'series-study-' + mode + '-' + x, kind, temporary: true };
        b.hand.splice(i < 0 ? Math.floor(b.hand.length / 2) : i, i < 0 ? 0 : 1, card);
        d.refresh(true);
        return card;
    }
    function arrange(d, g) {
        for (const cmd of [
            { type: 'start', tier: 'standard', profession: plan.profession },
            { type: 'preview-enemy', enemy: plan.enemy ?? cfg.enemy, partner: plan.partner },
        ]) {
            const result = d.session.execute(cmd);
            if (!result.ok) throw Error(result.message);
        }
        choose(d, g);
    }
    function install(d, g) {
        const b = g.battle,
            meters = [d.renderer.combatMeter(0)];
        if (plan.partner) meters.push(d.renderer.combatMeter(1));
        let card = b.hand.find((c) => c.id.startsWith('series-study-')),
            f = -1,
            started = false;
        const contacts = [],
            blades = [],
            seen = new Set();
        for (const [slot, meter] of meters.entries()) {
            const present = meter.impact.bind(meter);
            meter.impact = (hit, reduced) => {
                present(hit, reduced);
                if (hit.sourceCardKind === card.kind)
                    contacts.push({
                        frame: f,
                        slot,
                        loss: hit.loss,
                        hp: hit.hp,
                        absorbed: hit.absorbed,
                    });
            };
        }
        function fire() {
            if (
                started ||
                g.phase !== 'battle' ||
                d.ui.busy ||
                d.ui.overlay ||
                g.cardBlocked(card) ||
                !b.hand.includes(card)
            )
                return false;
            started = true;
            d.playCard(card.id, 0);
            return true;
        }
        function sample() {
            const current = d.strikeFlash.live.filter((s) => s.node.activeInHierarchy);
            for (const s of current) {
                if (seen.has(s.node)) continue;
                seen.add(s.node);
                blades.push({
                    frame: f,
                    slot: s.slot,
                    part: s.blade.part ?? 'ordinary',
                    reach: s.blade.cut.reach,
                    retreat: s.blade.cut.tailStart,
                    lifetime: s.blade.cut.life,
                    width: s.blade.cut.width,
                    angle: s.node.angle,
                    x: s.node.position.x,
                    y: s.node.position.y,
                    distance: Math.hypot(
                        s.node.position.x - s.origin.x,
                        s.node.position.y - s.origin.y
                    ),
                    radius: s.size * s.blade.cut.centerRadius,
                });
            }
            const floats = d.effectsRoot.children
                .filter((n) => n.name === 'FloatingText' && n.activeInHierarchy)
                .map((n) => n.getComponentInChildren('cc.Label').string);
            return {
                hp: [b.hp, ...(b.companions || []).map((e) => e.hp)],
                bars: meters.map((m) => m.state.hp),
                energy: b.stamina,
                turn: b.turn,
                busy: d.ui.busy,
                reduced: d.ui.reduced,
                live: current.length,
                waiting: d.strikeFlash.pending.length,
                visible: current.map((s) => s.blade.part ?? 'ordinary'),
                floats,
                stamp: f,
            };
        }
        function details() {
            const preview = g.suitPreview(card, 0);
            return {
                id: card.kind,
                name: g.content.cards[card.kind].name,
                count:
                    mode === 'all'
                        ? 1
                        : (preview?.hits ?? g.content.cards[card.kind].effect.hits ?? 1),
                rounds: b.suit?.rounds,
                dyed: b.suit?.dyed,
                bar: meters[0].root.worldPosition.x,
            };
        }
        window.seriesRun = {
            mode,
            contacts,
            blades,
            sample,
            fire,
            details,
            advance(n) {
                f = n;
                if (n === cfg.first && !fire()) throw Error('出牌失败');
            },
            choose(n) {
                if (
                    started ||
                    g.phase !== 'battle' ||
                    b.turn !== 1 ||
                    g.cardBlocked(card) ||
                    !b.hand.includes(card)
                )
                    return false;
                x = n;
                card = choose(d, g);
                return true;
            },
        };
        if (!capture) {
            d.schedule(() => {
                f++;
                sample();
            }, 0);
            toolbar(seriesRun);
        }
    }
    function toolbar(run) {
        const root = document.createElement('nav');
        root.style.cssText =
            'position:fixed;z-index:25;top:5px;left:50%;transform:translateX(-50%);padding:4px;background:#0b1521f2;display:flex;align-items:center;gap:5px;color:#f7e8cf;font:clamp(10px,1vw,14px) "Microsoft YaHei",sans-serif;white-space:nowrap';
        const add = (tag, t = '') => {
            const n = document.createElement(tag);
            n.textContent = t;
            n.style.cssText =
                'padding:6px 8px;border:0;color:inherit;background:#192839;font:inherit;cursor:pointer;text-decoration:none';
            root.append(n);
            return n;
        };
        const go = (id, n, auto = false) =>
            location.assign('/play.html?mode=' + id + '&x=' + n + (auto ? '&auto=1' : ''));
        const select = add('select');
        select.setAttribute('aria-label', '试演卡牌');
        for (const [v, data] of Object.entries(cfg.options)) select.add(new Option(data.label, v));
        select.value = mode;
        select.onchange = () => go(select.value, x);
        const input = add('input');
        input.type = 'range';
        input.style.cssText = 'width:clamp(86px,12vw,175px);accent-color:#dfbd86';
        input.min = mode === 'dyed' ? 2 : 1;
        input.max = cfg.max;
        input.value = x;
        input.setAttribute('aria-label', '攻击段数');
        input.hidden = mode === 'all' || mode === 'fist';
        const label = add('span');
        label.style.background = 'transparent';
        const play = add('button', '出牌');
        play.style.background = '#f3d7a5';
        play.style.color = '#101b2a';
        function show(count) {
            label.textContent = mode === 'all' ? '双目标' : count + ' 段';
        }
        show(run.details().count);
        input.oninput = () => show(+input.value);
        input.onchange = () => {
            if (!run.choose(+input.value)) {
                go(mode, +input.value, true);
                return;
            }
            show(run.details().count);
            history.replaceState(
                null,
                '',
                location.pathname + '?seed=' + cfg.seed + '&save=off&mode=' + mode + '&x=' + x
            );
        };
        play.onclick = () => {
            if (!run.fire()) {
                go(mode, x, true);
                return;
            }
            play.textContent = '再看一次';
        };
        add('button', '重置').onclick = () => go(mode, x);
        add('a', '对照').href = '/';
        document.body.append(root);
        if (q.has('auto')) setTimeout(() => play.click(), 510);
    }
    function boot() {
        try {
            const status = window.__emberUI?.snapshot();
            if (!status?.ready || status.busy || status.handMotion?.dealing)
                return requestAnimationFrame(boot);
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            if (!prepared) {
                prepared = true;
                arrange(d, __survivalGame);
                return requestAnimationFrame(boot);
            }
            if (status.phase !== 'battle') return requestAnimationFrame(boot);
            install(d, __survivalGame);
        } catch (e) {
            fail(e);
        }
    }
    boot();
})();
