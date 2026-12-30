(() => {
    const cfg = window.breakthrough,
        q = new URLSearchParams(location.search);
    if (!cfg || q.get('save') !== 'off' || q.get('preview') !== 'encounter') return;
    const capture = q.has('capture'),
        mode = q.get('mode'),
        scene = q.get('scene'),
        plan = cfg.scenes[scene],
        slot = plan.slot;
    const fail = (error) => {
        window.doubleError = error.stack || String(error);
        console.error(error);
    };
    const round = (x) => Math.round(x * 1000) / 1000;
    let prepared = false;
    function arrange(d, g) {
        const b = g.battle;
        if (plan.setup) {
            const prior = b.hand.find((c) => c.kind === plan.setup);
            if (!prior) throw Error('起手牌不满足试演条件');
            const result = d.session.execute({ type: 'play-card', id: prior.id, target: slot });
            if (!result.ok) throw Error(result.message);
        }
        b.hand.splice(Math.floor(b.hand.length / 2), 0, {
            id: 'double-cut-study',
            kind: cfg.card,
            temporary: true,
        });
        d.refresh(true);
    }
    function install(d, g) {
        const b = g.battle,
            actor = d.renderer.opponents[slot],
            meter = d.renderer.combatMeter(slot);
        if (cfg.native && window.makeDoubleCut) throw Error('正式效果录像不加载候选脚本');
        const blades = cfg.native
            ? () =>
                  d.strikeFlash.live
                      .filter((s) => s.node.activeInHierarchy && s.blade.part)
                      .map((s) => ({
                          i: s.blade.part === 'heavy' ? 1 : 0,
                          part: s.blade.part,
                          age: s.age,
                          followAt: Number.isFinite(s.followAt) ? s.followAt : null,
                          size: s.size,
                          x: round(s.node.position.x),
                          y: round(s.node.position.y),
                          angle: round(s.node.angle),
                          offset: [
                              round(s.node.position.x - s.origin.x),
                              round(s.node.position.y - s.origin.y),
                          ],
                          radius: round(s.size * s.blade.cut.centerRadius),
                      }))
            : window.makeDoubleCut(d, mode);
        const contacts = [],
            cues = [],
            original = meter.impact.bind(meter);
        const target = () => (slot === 0 ? b : b.companions[slot - 1]);
        let frame = -1,
            started = false;
        meter.impact = (hit, reduced) => {
            original(hit, reduced);
            if (hit.sourceCardKind === cfg.card)
                contacts.push({
                    frame,
                    slot: hit.slot,
                    index: hit.index,
                    kind: hit.sourceCardKind,
                    amount: hit.loss,
                    hp: hit.hp,
                    armor: hit.guard,
                    absorbed: hit.absorbed,
                    vulnerable: meter.state.effects.some((e) => e.icon === 'vulnerable'),
                    uses: (hit.uses || []).map((x) => x.icon),
                });
        };
        const trigger = meter.triggerStatus.bind(meter);
        meter.triggerStatus = (icon) => {
            cues.push({ frame, icon });
            return trigger(icon);
        };
        function fire() {
            if (started || d.ui.busy || d.ui.overlay || g.phase !== 'battle') return false;
            const card = b.hand.find((c) => c.id === 'double-cut-study');
            if (!card || g.cardBlocked(card)) return false;
            started = true;
            d.playCard(card.id, slot);
            return true;
        }
        function sample() {
            const p = (actor.impactAnchor ?? actor.node).worldPosition,
                s = meter.state,
                t = target();
            const floats = d.effectsRoot.children
                .filter((n) => n.activeInHierarchy && n.name === 'FloatingText')
                .map((n) => {
                    const label = n.getComponentInChildren('cc.Label');
                    return [label.string, round(n.worldPosition.x), round(n.worldPosition.y)];
                });
            const icon = meter.statuses.tracks.find((r) => r.icon === 'vulnerable');
            const badge = icon && meter.badges[icon.index];
            const ink = badge?.root.getComponent('cc.UIOpacity');
            const life = meter.root.worldPosition;
            const shape = actor.sculpt?.art?.node ?? actor.node;
            return {
                hp: t.hp,
                armor: t.armor ?? 0,
                weakness: t.vulnerable ?? 0,
                partner: b.companions?.length ? (slot ? b.hp : b.companions[0].hp) : null,
                hud: s.hp,
                guard: s.defense.amount,
                icons: s.effects.map((c) => c.icon + ':' + c.amount),
                badge: badge
                    ? [
                          round(badge.root.worldPosition.x),
                          round(badge.root.worldPosition.y),
                          ink.opacity,
                      ]
                    : null,
                anchor: [p.x, p.y].map(round),
                vitals: [life.x, life.y].map(round),
                actor: [
                    shape.position.x,
                    shape.position.y,
                    shape.scale.x,
                    shape.scale.y,
                    shape.angle,
                ].map(round),
                phase: g.phase,
                busy: d.ui.busy,
                reduced: d.ui.reduced,
                energy: b.stamina,
                turn: b.turn,
                cards: b.hand.map((c) => c.kind),
                floats,
                blades: blades(),
                oldBlade:
                    !cfg.native &&
                    d.dragLayer.children.some(
                        (n) => n.activeInHierarchy && n.name === 'StrikeFlash'
                    ),
            };
        }
        window.doubleRun = {
            scene,
            mode,
            sample,
            fire,
            contacts,
            cues,
            advance(n) {
                frame = n;
                if (n === cfg.action && !fire()) throw Error('没能打出破局');
            },
        };
        if (!capture) {
            d.schedule(() => frame++, 0);
            toolbar(window.doubleRun);
        }
    }
    function toolbar(run) {
        const nav = document.createElement('nav');
        nav.style.cssText =
            'position:fixed;top:5px;left:50%;transform:translateX(-50%);display:flex;gap:4px;align-items:center;background:#0e1a29ef;color:#f6e8d1;font:clamp(11px,1vw,15px) "Microsoft YaHei",sans-serif;white-space:nowrap;z-index:15;padding:4px';
        const add = (tag, t = '') => {
            const n = document.createElement(tag);
            n.textContent = t;
            n.style.cssText =
                'background:#1b2a3b;border:none;text-decoration:none;font:inherit;color:inherit;padding:6px 9px;cursor:pointer';
            nav.append(n);
            return n;
        };
        const open = (v, key, auto) =>
            location.assign('/play.html?mode=' + v + '&scene=' + key + (auto ? '&auto=1' : ''));
        function select(label, items, current, cb) {
            const n = add('select');
            n.setAttribute('aria-label', label);
            for (const [id, row] of Object.entries(items))
                n.add(new Option((row.note && id !== 'base' ? id + ' · ' : '') + row.title, id));
            n.value = current;
            n.onchange = () => cb(n.value);
        }
        select('方案', cfg.modes, mode, (v) => open(v, scene));
        select('目标', cfg.scenes, scene, (s) => open(mode, s));
        const play = add('button', '打出《破局》');
        play.style.background = '#f1d3a3';
        play.style.color = '#162232';
        play.onclick = () => {
            if (run.fire()) play.textContent = '再看一次';
            else open(mode, scene, true);
        };
        add('button', '重置').onclick = () => open(mode, scene, false);
        if (!cfg.native) add('a', '对照').href = '/?view=' + mode;
        document.body.append(nav);
        if (q.has('auto')) setTimeout(() => play.click(), 430);
    }
    function wait() {
        try {
            const s = window.__emberUI?.snapshot();
            if (!s?.ready || s.phase !== 'battle' || s.handMotion?.dealing || s.busy)
                return requestAnimationFrame(wait);
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            if (!prepared) {
                prepared = true;
                arrange(d, __survivalGame);
                return requestAnimationFrame(wait);
            }
            install(d, __survivalGame);
        } catch (e) {
            fail(e);
        }
    }
    wait();
})();
