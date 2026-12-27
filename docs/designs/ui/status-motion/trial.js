// No-save test hand. Skill resolution, damage and the transition to the next turn come from the game.
(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('save') !== 'off') return;
    const config = window.statusConfig,
        scene = q.get('scene'),
        mode = q.get('v'),
        plan = config.scenes[scene];
    let prepared = false;
    const check = (r) => {
        if (!r.ok) throw Error(r.message);
    };
    function init(d, g) {
        check(d.session.execute({ type: 'start', tier: 'standard', profession: plan.profession }));
        check(
            d.session.execute({
                type: 'preview-enemy',
                enemy: config.enemy,
                partner: config.partner,
            })
        );
        if (g.profession !== plan.profession) throw Error('职业不匹配');
        const b = g.battle;
        if (b.enemy !== config.enemy || b.companions[0].enemy !== config.partner)
            throw Error('遭遇不匹配');
        const cards = plan.cards.map((kind, i) => ({ id: 'sample-' + i, kind, temporary: true }));
        b.hand.splice(0, 0, ...cards);
        d.refresh(true);
        prepared = true;
    }
    function install(d, g) {
        const driver = window.observeStatusMotion(d);
        const b = g.battle,
            plays = [];
        let launch = -1,
            ticks = 0,
            index = 0,
            automated = false,
            done = false;
        function state() {
            const enemy = (e) => ({ hp: e.hp, w: e.weak || 0, v: e.vulnerable || 0 });
            return {
                hp: g.health,
                strength: g.strength,
                left: enemy(b),
                right: enemy(b.companions[0]),
                energy: b.stamina,
                turn: b.turn,
                phase: g.phase,
            };
        }
        let base = 0;
        const show = () => {
            if (!window.uiButtons) return;
            const { step, run } = window.uiButtons;
            run.disabled = automated && !done;
            step.disabled = automated || index >= plan.commands.length;
            const card = b.hand.find((c) => c.id === 'sample-' + index);
            step.textContent = card
                ? '打出「' + g.content.cards[card.kind].name + '」'
                : index < plan.commands.length
                  ? '结束回合'
                  : '已完成';
            if (done) run.textContent = '再看一次';
        };
        function command() {
            if (index >= plan.commands.length || d.ui.busy || d.ui.overlay || g.phase !== 'battle')
                return false;
            if (launch < 0) launch = ticks;
            const id = 'sample-' + index,
                card = b.hand.find((c) => c.id === id);
            const before = state();
            if (index < plan.cards.length) {
                if (!card || g.cardBlocked(card))
                    throw Error(id + ' 手牌不可用 ' + (card ? g.cardBlocked(card) : 'missing'));
                d.playCard(id, 0);
                if (b.hand.some((c) => c.id === id)) throw Error('未打出 ' + id);
            } else d.enemyTurn();
            plays.push({ at: ticks - launch, kind: card?.kind || 'turn', before, after: state() });
            index++;
            show();
            return true;
        }
        function run() {
            if (index || automated) return false;
            launch = ticks;
            base = driver.frame;
            automated = true;
            show();
            return command();
        }
        d.schedule((dt) => {
            ticks++;
            if (automated && !done) {
                const age = ticks - launch;
                if (index < plan.commands.length && age >= plan.commands[index] - plan.commands[0])
                    command();
                if (age >= plan.frames - plan.commands[0] - 1) {
                    done = true;
                    show();
                }
            }
            driver.tick(dt);
        }, 0);
        window.motionCheck = {
            mode,
            scene,
            plays,
            run,
            command,
            read: () => ({
                state: state(),
                busy: d.ui.busy,
                step: index,
                slots: driver.read(),
                events: driver.events.map((e) => ({
                    ...e,
                    frame: e.frame - base + plan.commands[0] - 1,
                })),
                done,
            }),
        };
        if (!q.has('capture')) {
            const bar = document.createElement('nav');
            bar.style.cssText =
                'position:fixed;z-index:40;display:flex;gap:5px;align-items:center;padding:4px;left:50%;transform:translateX(-50%);top:3px;white-space:nowrap;background:#0d1724df;font:clamp(11px,1.02vw,15px) "Microsoft YaHei",sans-serif';
            const add = (name, t = '') => {
                const el = document.createElement(name);
                el.style.cssText =
                    'color:#f6e9d0;background:#1b2b3b;padding:5px 8px;border:0;font:inherit;cursor:pointer';
                el.textContent = t;
                bar.append(el);
                return el;
            };
            const go = (v, s, a) =>
                location.assign('/play.html?v=' + v + '&scene=' + s + (a ? '&auto=1' : ''));
            const stage = add('select');
            add('span', '已接入 B + C');
            for (const [k, v] of Object.entries(config.scenes))
                if (k !== 'rush') stage.add(new Option(v.name, k));

            stage.value = scene;

            stage.onchange = () => go(mode, stage.value, false);

            const play = add('button', '连续演示'),
                step = add('button', '下一步');
            play.style.color = '#142533';
            play.style.background = '#e6cd99';
            play.onclick = () => {
                if (!run()) go(mode, scene, true);
            };
            step.onclick = command;
            add('button', '重置').onclick = () => go(mode, scene, false);
            add('a', '对照').href = '/';
            document.body.append(bar);
            window.uiButtons = { run: play, step };
            show();
            if (q.has('auto')) setTimeout(run, 500);
        }
    }
    function wait() {
        const s = window.__emberUI?.snapshot();
        if (!s?.ready || s.busy || s.handMotion?.dealing) return requestAnimationFrame(wait);
        try {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = __survivalGame;
            if (!prepared) {
                init(d, g);
                requestAnimationFrame(wait);
                return;
            }
            if (s.phase !== 'battle') return requestAnimationFrame(wait);
            install(d, g);
        } catch (e) {
            window.trialFailed = e.stack;
            console.error(e);
        }
    }
    wait();
})();
