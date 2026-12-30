// A uses the shipping list unmodified. Only historical alternatives install a layout override.
window.setupClaimStudy = (d, g, cfg, sample, query) => {
    const mode = query.get('mode'),
        settings = cfg.options[mode],
        screen = d.scene.screens.rewards;
    const wind = d.renderer.breeze.current?.scene,
        startedAt = wind?.elapsed;
    const events = [];
    let frame = -1,
        first = -1,
        preview,
        started = false,
        dt = 0;
    const bounds = (n) => n.getComponent('cc.UITransform');
    const color = (r, g, b, a) => new cc.Color(r, g, b, Math.round(a));
    function newChild(parent, name, w, h) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        parent.addChild(n);
        n.addComponent('cc.UITransform').setContentSize(w, h);
        return n;
    }
    function decorate(view) {
        const { list, combat, supply, proceed, separators } = view.controls;
        separators.node.active = false;
        view.controls.tickList = () => {};
        if (mode === 'base') {
            return () => {
                view.listTitle.setPosition(0, 154);
                list.setPosition(0, -23);
                const two = combat.node.active && supply.node.active;
                proceed.setPosition(0, two ? -122 : -88);
            };
        }
        const column = mode === 'C',
            plate = mode === 'B';
        const rows = [combat, supply].map((row) => {
            const n = row.node,
                label = n.getChildByName('Name'),
                arrow = n.getChildByName('Arrow'),
                glyph = n.getChildByName('Glyph');
            const base = newChild(n, 'RowFace', settings.rowWidth, 60);
            base.setSiblingIndex(0);
            const graphics = base.addComponent('cc.Graphics');
            const detail = row.detail;
            const entry = { n, label, arrow, glyph, detail, graphics, over: false, amount: 0 };
            n.on('mouse-enter', () => (entry.over = true));
            n.on('mouse-leave', () => (entry.over = false));
            n.on('control-key-focus', (v) => (entry.over = v));
            return entry;
        });
        const divider = newChild(list, 'Separator', 440, 155).addComponent('cc.Graphics');
        const solid = (graphics, x, y, w, h, ink) => {
            graphics.fillColor = ink;
            graphics.rect(x, y, w, h);
            graphics.fill();
        };
        function hairline(c, x, y, w, level, vertical = false) {
            const steps = 42,
                unit = w / steps;
            for (let j = 0; j < steps; j++) {
                const a = level * Math.sin((Math.PI * (j + 0.5)) / steps) ** 0.82;
                solid(
                    c,
                    vertical ? x : x + j * unit,
                    vertical ? y + j * unit : y,
                    vertical ? 1 : unit + 0.15,
                    vertical ? unit + 0.15 : 1,
                    color(213, 186, 136, a)
                );
            }
        }
        function face(row, f) {
            const { graphics: c } = row;
            c.clear();
            const w = settings.rowWidth,
                edge = w / 2;
            if (plate) {
                // Narrow, matte bands. Accent only the leading edge.
                const a = 165 + 45 * f;
                c.fillColor = color(15 + 21 * f, 25 + 12 * f, 36 + 3 * f, a);
                c.moveTo(-edge + 6, 24);
                c.lineTo(edge - 6, 24);
                c.lineTo(edge, 18);
                c.lineTo(edge, -18);
                c.lineTo(edge - 6, -24);
                c.lineTo(-edge + 6, -24);
                c.lineTo(-edge, -18);
                c.lineTo(-edge, 18);
                c.close();
                c.fill();
                hairline(c, -edge + 6, 23, w - 12, 122 + 75 * f);
                hairline(c, -edge + 6, -24, w - 12, 60 + 62 * f);
                solid(c, -edge, -15, 1.6, 30, color(231, 193, 121, 135 + 95 * f));
            } else if (column) {
                hairline(c, -63, -67, 126, 65 + 135 * f);
            }
            row.detail.color = color(191 + 53 * f, 190 + 26 * f, 178 - 8 * f, 255);
        }
        function layout(row, x, y) {
            const { n, label, detail, glyph, arrow } = row;
            bounds(n).setContentSize(settings.rowWidth, column ? 150 : 58);
            bounds(glyph).setContentSize(settings.icon, settings.icon);
            n.setPosition(x, y);
            if (column) {
                glyph.setPosition(0, 38);
                label.setPosition(0, -6);
                detail.node.setPosition(0, -39);
                label.getComponent(cc.Label).horizontalAlign = cc.Label.HorizontalAlign.CENTER;
                detail.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
                arrow.active = false;
            } else {
                glyph.setPosition(-150, 0);
                label.setPosition(-50, 0);
                detail.node.setPosition(64, 0);
                arrow.setPosition(162, 0);
            }
            face(row, 0);
        }
        let before = '',
            age = 0;
        return function update(delta) {
            if (!list.activeInHierarchy) {
                before = '';
                return;
            }
            const offered = rows.filter((r) => r.n.active);
            const signature = offered.map((r) => r.n.name).join(',');
            if (before !== signature) {
                before = signature;
                age = 0;
                divider.clear();
                const single = offered.length === 1;
                const step = settings.gap;
                if (column && !single) hairline(divider, 0, -72, 149, 127, true);
                offered.forEach((row, i) => {
                    row.over = false;
                    row.amount = 0;
                    row.i = i;
                    const relative = i - (offered.length - 1) / 2;
                    layout(row, column ? relative * step : 0, column ? 0 : -relative * step);
                });
            }
            age += delta;
            const u = d.ui.reduced ? 1 : Math.min(1, age / settings.intro);
            view.listTitle.setPosition(0, (column ? 136 : 115) - 16 * (1 - u) ** 3);
            list.setPosition(0, -9 - 12 * (1 - u) ** 3);
            proceed.setPosition(0, column ? -133 : offered.length === 2 ? -116 : -86);
            for (const row of offered) {
                const e = d.ui.reduced ? 1 : 1 - Math.exp(-20 * delta),
                    next = row.amount + ((row.over ? 1 : 0) - row.amount) * e;
                if (Math.abs(next - row.amount) > 0.0001) face(row, next);
                row.amount = next;
                if (!column) row.arrow.setPosition(162 + 4 * next, 0);
                row.n.setScale(1, 1, 1);
                row.glyph.setScale(1 + next * 0.065, 1 + next * 0.065, 1);
            }
        };
    }
    const cue = (delta) => {
        dt = delta;
    };
    d.schedule(cue, 0);
    const update = () => {
        if (first >= 0 && g.phase !== 'rewards') {
            cc.director.off(cc.Director.EVENT_AFTER_UPDATE, update);
            d.unschedule(cue);
            preview = undefined;
            return;
        }
        if (g.phase === 'rewards' && d.renderer.activeScreen === screen) {
            const view = d.renderer.rewards.victory;
            if (!view) return;
            if (first < 0) {
                first = Math.max(0, frame);
                events.push({ event: 'list', frame });
                if (mode !== 'A') preview = decorate(view);
            }
            preview?.(dt);
        }
    };
    cc.director.on(cc.Director.EVENT_AFTER_UPDATE, update);
    function fire() {
        if (!started && g.phase === 'battle' && !d.ui.busy) {
            started = true;
            d.playCard(sample.id, sample.target);
        }
    }
    function button(id) {
        const command = screen
            .getComponentsInChildren('ButtonAction')
            .find((a) => a.enabled && a.node.activeInHierarchy && a.actionId === id);
        if (!command) throw Error('Missing ' + id);
        return command;
    }
    window.claimRun = {
        events,
        fire,
        advance(i) {
            frame = i;
            if (i === cfg.trigger) fire();
            if (i === cfg.rowHover) button('victory-battle').node.emit('control-key-focus', true);
            if (i === cfg.open) {
                button('victory-battle').node.emit('control-key-focus', false);
                button('victory-battle').activate();
            }
            if (i === cfg.highlight)
                button('reward-select-1').node.getComponent('SelectableCard').setFocused(true);
            if (i === cfg.choose) {
                const b = button('reward-select-1');
                b.node.getComponent('SelectableCard').setFocused(false);
                b.activate();
            }
            if (i === cfg.take) button('discover-confirm').activate();
        },
        sample() {
            return {
                frame,
                phase: g.phase,
                screen: d.renderer.activeScreen.name,
                busy: d.ui.busy,
                first,
                picker: d.ui.rewardPicker,
                selection: d.ui.rewardSelection,
                items: g.rewards?.cards ?? [],
                cards: g.cards.length,
                continuous: wind ? d.renderer.breeze.current?.scene === wind : null,
                elapsed: wind ? wind.elapsed - startedAt : null,
            };
        },
    };
    if (!query.has('manual') && !query.has('capture')) setTimeout(fire, 480);
};
