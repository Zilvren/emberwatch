// The sample only arranges cards in a no-save encounter. Play, damage and impact times belong to the engine.
(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('save') !== 'off' || q.get('preview') !== 'encounter') return;
    const { study, words } = window.studyStart;
    const scene = q.get('scene'),
        plan = study.scenes[scene],
        version = q.get('v');
    function install() {
        const d = cc.director.getScene().getComponentInChildren('GameDirector'),
            game = window.__survivalGame,
            b = game.battle;
        let seq = 0,
            current = version,
            time = 0,
            first = -1,
            repeat = null,
            frames = 0;
        const check = (result) => {
            if (!result.ok) throw Error(result.message);
        };
        function temporary(key, at = b.hand.length) {
            const id = 'study-' + ++seq;
            b.hand.splice(at, 0, { kind: 'suit_' + key, id, temporary: true });
            return id;
        }
        const use = (key) => check(game.play(temporary(key), 0));
        if (b.turn !== 1 || b.enemy !== plan.enemy || b.companions?.[0]?.enemy !== plan.other)
            throw Error('遭遇与样本不同');
        if (scene === 'split' || scene === 'fast') {
            check(game.endTurn());
            use('b1');
            use('b1');
            check(game.endTurn());
        } else if (scene === 'partial' || scene === 'guard') {
            if (scene === 'partial') check(game.endTurn());
            use('b2');
        }
        const card = plan.key
            ? b.hand.find((x) => x.kind === 'suit_' + plan.key)?.id || temporary(plan.key, 2)
            : '';
        const second = plan.repeat && b.hand.find((c) => c.kind === 'suit_b1')?.id;
        if (plan.repeat && !second) throw Error('缺少第二张牌');
        if (b.hp !== plan.start || (b.armor || 0) !== plan.guard)
            throw Error('测试起点与当前数据不一致');
        d.refresh(true);

        const log = [],
            spawned = [],
            base = d.effect.bind(d);
        d.effectsRoot.on(cc.Node.EventType.CHILD_ADDED, (node) => spawned.push(node.name));
        d.effect = (kind, actor, caption, hit) => {
            const count = d.effectsRoot.children.length;
            base(kind, actor, caption, hit);
            if (!hit && caption !== words.blocked) return;
            const node = d.effectsRoot.children.at(-1);
            if (!node || node.name !== 'FloatingText' || d.effectsRoot.children.length === count)
                throw Error('缺少引擎浮字');
            log.push({ at: frames - first, caption, hit: hit ? { ...hit } : null });
        };
        const active = () => d.ui.busy || d.ui.overlay || game.phase !== 'battle';
        function fire() {
            if (first >= 0 || active()) return false;
            first = frames;
            if (card) d.playCard(card, 0);
            else d.enemyTurn();
            if (second) repeat = time + plan.repeat / 60;
            return true;
        }
        d.schedule((dt) => {
            time += dt;
            frames++;
            if (repeat !== null && time + 1e-7 >= repeat) {
                repeat = null;
                d.playCard(second, 0);
            }
        }, 0);
        window.numberStudy = {
            fire,
            log,
            spawned,
            read: () => {
                const v = d.renderer.combatMeter(0),
                    h = d.renderer.combatMeter(-1);
                return {
                    time,
                    frames,
                    job: game.profession,
                    hp: b.hp,
                    guard: b.armor || 0,
                    other: b.companions?.[0]?.hp,
                    health: game.health,
                    state: game.phase,
                    active: active(),
                    version: current,
                    turn: b.turn,
                    shown: v?.state?.hp,
                    armor: v?.state?.defense?.amount,
                    hero: h?.state?.hp,
                    block: h?.state?.defense?.amount,
                    text: d.effectsRoot.children
                        .filter((n) => n.name === 'FloatingText' && n.activeInHierarchy)
                        .map((n) => {
                            const label = n.getComponentInChildren('cc.Label');
                            const rect = label.node
                                .getComponent('cc.UITransform')
                                .getBoundingBoxToWorld();
                            return {
                                text: label.string,
                                opacity: label.node.getComponent('cc.UIOpacity')?.opacity,
                                x: n.position.x,
                                y: n.position.y,
                                scale: n.scale.x,
                                w: rect.width,
                                h: rect.height,
                                fontSize: label.fontSize * label.node.worldScale.y,
                            };
                        }),
                    reduced: d.ui.reduced,
                };
            },
        };
        if (!q.has('record')) {
            const bar = document.createElement('nav');
            Object.assign(bar.style, {
                position: 'fixed',
                background: '#0a1825ed',
                color: '#f9ecda',
                top: '2px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 99,
                padding: '3px',
                font: 'clamp(11px,1.03vw,16px) "Microsoft YaHei",sans-serif',
                display: 'flex',
                gap: '6px',
                alignItems: 'center',
                whiteSpace: 'nowrap',
            });
            const select = (data, value, fn) => {
                const el = document.createElement('select');
                for (const [id, item] of Object.entries(data))
                    el.add(new Option((item.button ? '' : id + ' ') + item.name, id));
                el.value = value;
                el.onchange = () => fn(el.value);
                bar.append(el);
            };
            const go = (v, s, replay = false) =>
                location.assign('/play.html?v=' + v + '&scene=' + s + (replay ? '&auto=1' : ''));

            select(study.scenes, scene, (s) => go(current, s));
            const btn = document.createElement('button');
            btn.textContent = plan.button;
            bar.append(btn);
            const run = () => {
                if (first !== -1 || !fire()) return go(current, scene, true);
                btn.textContent = '再看一次';
            };
            btn.onclick = run;
            const exit = document.createElement('a');
            exit.href = '/';
            exit.textContent = '同步对照';
            bar.append(exit);
            for (const e of bar.children)
                Object.assign(e.style, {
                    cursor: 'pointer',
                    background: '#1b2b3c',
                    font: 'inherit',
                    padding: '5px 7px',
                    color: '#f3e8d9',
                    border: 0,
                });
            btn.style.color = '#152335';
            btn.style.background = '#ecd7ad';
            document.body.append(bar);
            if (q.has('auto')) setTimeout(run, 480);
        }
    }
    function ready() {
        const ui = window.__emberUI?.snapshot();
        if (!ui?.ready || ui.phase !== 'battle' || ui.busy || ui.handMotion?.dealing)
            return requestAnimationFrame(ready);
        try {
            install();
        } catch (e) {
            console.error(e);
            window.studyError = e.stack;
        }
    }
    ready();
})();
