// Cocos review loaded only by battle.html in an isolated browser storage area.
(() => {
    const study = window.suitStudy;
    if (!study || new URLSearchParams(location.search).get('qa') !== '1') return;
    const { cfg, art, hud } = study,
        box = cfg.stage,
        type = cfg.type;
    const ivory = '#f6ecd7',
        brass = '#efcf92',
        hint = '#c6bda9';
    function node(parent, name, x, y, w, h) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        parent.addChild(n);
        n.setPosition(x, y);
        n.addComponent('cc.UITransform').setContentSize(w, h);
        return n;
    }
    function opacity(n, value) {
        const c = n.getComponent('cc.UIOpacity') ?? n.addComponent('cc.UIOpacity');
        if (c.opacity !== value) c.opacity = value;
    }
    function label(parent, id, text, x, y, w, sz, color = ivory) {
        const l = node(parent, id, x, y, w, sz + 17).addComponent(cc.Label);
        l.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        l.verticalAlign = cc.Label.VerticalAlign.CENTER;
        l.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
        l.fontSize = sz;
        l.lineHeight = sz + 7;
        l.enableWrapText = false;
        l.isBold = true;
        l.overflow = cc.Label.Overflow.SHRINK;
        l.color = new cc.Color().fromHEX(color);
        l.enableShadow = true;
        l.shadowColor = new cc.Color(4, 6, 15, 225);
        l.shadowOffset = new cc.Vec2(0, -2);
        l.shadowBlur = 3;
        l.string = text;
        return l;
    }
    function button(n, click, over) {
        const b = n.addComponent(cc.Button);
        b.transition = cc.Button.Transition.NONE;
        const set = (v) => over(v && b.interactable);
        n.on(cc.Node.EventType.MOUSE_ENTER, () => set(true));
        n.on(cc.Node.EventType.MOUSE_LEAVE, () => set(false));
        n.on('control-key-focus', set);
        n.on(cc.Button.EventType.CLICK, () => {
            if (b.interactable) click();
        });
        return b;
    }
    const frames = new Map();
    function tile(host, tag, x, y, size, index, modules) {
        const sprite = node(host, tag, x, y, size, size).addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        if (!frames.has(index)) {
            const base = cc.resources.get(hud.resource + '/spriteFrame', cc.SpriteFrame);
            const side = hud.cellSize * hud.density;
            frames.set(
                index,
                modules.sliceAtlasFrame(
                    base,
                    (index % hud.columns) * side,
                    Math.floor(index / hud.columns) * side,
                    side,
                    side
                )
            );
        }
        sprite.spriteFrame = frames.get(index);
        sprite.node.getComponent('cc.UITransform').setContentSize(size, size);
        return sprite.node;
    }
    function stage(d, modules, model, pose) {
        const host = d.compass;
        const dialog = host.overlay('', box.width, box.height);
        const modal = host.dialog;
        dialog.active = false;
        modal.getComponent(cc.Graphics).clear();
        const dim = node(modal, 'InkShade', 0, 0, host.width, host.height);
        const root = node(modal, 'SuitPicker', 0, 0, box.width, box.height);
        const compact = model.advance,
            { width: w, height: h } = cfg.card;
        const title = compact
            ? model.full
                ? '新一轮 · 选择花色'
                : '选择前进的花色'
            : model.narrow
              ? '改押一种花色'
              : model.card?.name || '选择押注的花色';
        const ty = compact ? box.title - 59 : box.title;
        const titleNode = label(root, 'Heading', title, 0, ty, 525, type.title);
        const gap =
            (title.replace(/[ ·]/g, '').length * type.title) / 2 +
            79 +
            (title.includes('·') ? 21 : 0);
        for (const side of [-1, 1]) {
            const n = node(root, 'Rule', side * gap, ty - 2, 105, 3);
            art.hairline(n);
            n.setScale(-side, 1, 1);
        }
        const chips = modules.tiles.badges + hud.badges.indexOf('chips');
        const addChip = (parent, x, y, size) => tile(parent, 'Chip', x, y, size, chips, modules);
        let live = true,
            controls = [],
            quote,
            submit,
            submitArtwork,
            submitName,
            submitHover = false;
        function fit() {
            const k = Math.min(
                Math.max(1, host.wagerZoom),
                1.5,
                (host.width - 42) / box.width,
                (host.height - 68) / box.height
            );
            root.setScale(k, k, 1);
            root.setPosition(0, box.y * k);
            art.shade(dim, host.width, host.height);
        }
        function send(option) {
            if (
                !option ||
                !live ||
                d.ui.busy ||
                host.suspended ||
                host.visibleChoice !== model.choice ||
                d.game.battle?.suit?.choice !== model.choice ||
                host.dialog !== modal
            )
                return;
            host.choose(option.id);
        }
        function press(i) {
            const suit = model.suits[i];
            if (!suit || !live || !model.canPick(suit)) return;
            const answer = model.pick(suit);
            if (answer) send(answer);
            else repaint();
        }
        function choose() {
            send(model.selected());
        }
        function position(i) {
            const offset = i - (model.suits.length - 1) / 2;
            return {
                x: pose.spacing * offset,
                y: box.row - (compact ? 66 : 0) + pose.rise * (0.5 - (offset / 1.5) ** 2),
                angle: (-pose.tilt * offset) / 1.5,
            };
        }
        function updateFace(c, immediate = false) {
            const selected = model.pending.has(c.suit),
                allowed = model.canPick(c.suit);
            const hover = c.hover && allowed;
            const key = selected ? 'chosen' : hover ? 'hover' : 'paper';
            if (c.key !== key) art.paper(c.paper, c.suit, key, cfg.card);
            c.key = key;
            c.badge.active = selected;
            c.btn.interactable = allowed;
            opacity(c.piece, allowed ? 255 : 127);
            const dy = selected ? cfg.card.lift : hover ? cfg.card.hover : 0;
            const angle = selected ? c.rest.angle * 0.42 : c.rest.angle;
            const scale = selected ? 1.023 : hover ? 1.014 : 1;
            // The entire raised face stays clickable. The invisible hit region also covers its rest position.
            const hit = c.hit.getComponent('cc.UITransform');
            hit.setContentSize(w, h + dy);
            c.hit.setPosition(c.rest.x, c.rest.y + dy / 2);
            c.piece.setPosition(0, -dy / 2);
            const dest = {
                position: new cc.Vec3(0, dy, 0),
                angle,
                scale: new cc.Vec3(scale, scale, 1),
            };
            cc.Tween.stopAllByTarget(c.lift);
            if (
                immediate ||
                d.ui.reduced ||
                matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
                c.lift.setPosition(dest.position);
                c.lift.angle = angle;
                c.lift.setScale(dest.scale);
            } else cc.tween(c.lift).to(cfg.card.duration, dest, { easing: 'quadOut' }).start();
        }
        function price() {
            const rates = model.preview();
            for (const child of [...quote.children]) {
                child.active = false;
                child.destroy();
            }
            const stake = rates[0];
            const chipValue = stake.principal;
            const defs = [
                { pic: true, width: 39 },
                { str: String(chipValue), ink: brass },
            ];
            if (model.narrow) defs.push({ str: '整单', size: 17, ink: hint });
            defs.push({ width: 26 });
            for (const it of rates) {
                if (it !== rates[0]) defs.push({ width: 18 });
                const description = it.count === 2 ? '双押' : '单押';
                defs.push({ str: description, ink: ivory });
                if (!model.narrow) defs.push({ str: '×' + it.odds, ink: brass });
            }
            if (model.selected()) {
                defs.push(
                    { width: 26 },
                    { str: '押中返还', ink: hint },
                    { str: String(stake.gross), ink: brass }
                );
            }
            let width = 0;
            const each = 8;
            for (const def of defs) {
                def.width ??= Math.round(
                    [...def.str].reduce((sum, ch) => sum + (/[0-9]/.test(ch) ? 0.63 : 1.04), 0) *
                        (def.size || type.readout) +
                        6
                );
                width += def.width + each;
            }
            let x = -(width - each) / 2;
            defs.forEach((def, i) => {
                const pos = x + def.width / 2;
                if (def.pic) addChip(quote, pos, 0, 53);
                else if (def.str)
                    label(
                        quote,
                        'Quote' + i,
                        def.str,
                        pos,
                        0,
                        def.width,
                        def.size || type.readout,
                        def.ink
                    );
                else {
                    const g = node(quote, 'Gap', pos, 0, 2, 20).addComponent(cc.Graphics);
                    g.fillColor = new cc.Color(230, 209, 165, 119);
                    g.rect(-0.5, -9, 1, 18);
                    g.fill();
                }
                x += def.width + each;
            });
            const k = Math.min(1, (box.width - 36) / width);
            quote.setScale(k, k, 1);
        }
        function updateButton() {
            if (!submit) return;
            const enabled = !!model.selected();
            submit.interactable = enabled;
            art.action(submitArtwork, !enabled ? 'muted' : submitHover ? 'hover' : 'ready');
            submitName.color = new cc.Color().fromHEX(enabled ? ivory : '#aca89e');
            opacity(submit.node, enabled ? 255 : 195);
        }
        function repaint(initial = false) {
            for (const card of controls) updateFace(card, initial);
            if (!compact) {
                price();
                updateButton();
            }
            d.gamepad?.invalidate();
        }
        for (const [i, suit] of model.suits.entries()) {
            const rest = position(i);
            const hit = node(root, 'Suit-' + suit, rest.x, rest.y, w, h);
            const piece = node(hit, 'Shell', 0, 0, w, h);
            const lift = node(piece, 'Face', 0, 0, w, h);
            const paper = node(lift, 'Ivory', 0, 0, w, h);
            const badge = addChip(lift, 0, -h / 2 + 3, 60);
            const c = { suit, hit, piece, lift, paper, badge, rest, hover: false };
            c.btn = button(
                hit,
                () => press(i),
                (hover) => {
                    if (live && c.hover !== hover) {
                        c.hover = hover;
                        updateFace(c);
                    }
                }
            );
            controls.push(c);
        }
        if (!compact) {
            quote = node(root, 'Quote', 0, box.quote, box.width, 60);
            if (model.cancel) {
                const n = node(root, 'Cancel', -118, box.button, 154, 74);
                const cancel = label(n, 'Text', model.cancel.label, 0, 0, 145, type.action, hint);
                button(
                    n,
                    () => send(model.cancel),
                    (over) => {
                        cancel.color = new cc.Color().fromHEX(over ? ivory : hint);
                    }
                );
            }
            const n = node(root, 'PlaceWager', model.cancel ? 80 : 0, box.button, 162, 74);
            submitArtwork = node(n, 'Metal', 0, 0, 170, 74);
            submitName = label(n, 'Action', '押注', 0, 1, 131, type.action);
            submit = button(n, choose, (over) => {
                submitHover = over;
                updateButton();
            });
        }
        fit();
        repaint(true);
        return {
            modal,
            model,
            controls,
            root,
            submit,
            titleNode,
            choose,
            press,
            fit,
            destroy() {
                live = false;
                for (const c of controls) cc.Tween.stopAllByTarget(c.lift);
            },
        };
    }
    async function init() {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const modules = Object.assign(
            {},
            ...(await Promise.all(
                [
                    'SuitCards',
                    'SuitQueries',
                    'SuitState',
                    'MagicianReadoutModel',
                    'CardFaceAssets',
                ].map((n) => System.import('chunks:///_virtual/' + n + '.js'))
            ))
        );
        const host = d.compass;
        let trial = null;
        function showing() {
            return trial && host.dialog === trial.modal && trial.modal.activeInHierarchy;
        }
        function display() {
            const pose = cfg.layouts[study.layout],
                model = study.selectModel(d.game, modules);
            if (!pose || !model) return false;
            trial = stage(d, modules, model, pose);
            return true;
        }
        for (const name of ['showWager', 'showChoices']) {
            const next = host[name].bind(host);
            host[name] = (...args) => {
                if (!display()) next(...args);
            };
        }
        const close = host.closeModal.bind(host);
        host.closeModal = () => {
            trial?.destroy();
            trial = null;
            close();
        };
        const fit = host.fit.bind(host);
        host.fit = (...args) => {
            const changed =
                host.width !== args[0] || host.height !== args[1] || host.wagerZoom !== args[2];
            fit(...args);
            if (changed && showing()) {
                trial.modal.getComponent(cc.Graphics).clear();
                trial.fit();
            }
        };
        study.setLayout = (code) => {
            if (!cfg.layouts[code] && code !== 'O') return;
            const old = trial,
                held = old ? [...old.model.pending] : [];
            study.layout = code;
            if (parent !== window) parent.postMessage({ pose: code }, location.origin);
            if (host.blocked && d.game.battle?.suit?.choice) {
                host.closeModal();
                host.render(d.game, false);
                if (trial && trial.model.mode === 'wager')
                    for (const s of held) trial.press(trial.model.suits.indexOf(s));
                d.gamepad?.invalidate();
            }
        };
        const originalKey = host.onKey;
        window.removeEventListener('keydown', originalKey, true);
        window.addEventListener(
            'keydown',
            (event) => {
                if (
                    !host.blocked ||
                    !host.screen.activeInHierarchy ||
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey
                )
                    return;
                if (event.repeat) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    return;
                }
                const key = event.key.toUpperCase();
                if (['A', 'B', 'C', 'O'].includes(key) && study.selectModel(d.game, modules))
                    study.setLayout(key);
                else if (!showing()) return originalKey(event);
                else if (event.key === 'Escape') host.cancel();
                else if (/^[1-4]$/.test(event.key)) trial.press(Number(event.key) - 1);
                else if (event.key === 'Enter') trial.choose();
                else if (
                    key === 'ARROWRIGHT' ||
                    key === 'ARROWLEFT' ||
                    key === 'TAB' ||
                    event.key === ' '
                ) {
                    const active = trial.controls.filter((c) => c.btn.interactable);
                    let i = active.findIndex((c) => c.hover);
                    if (event.key === ' ') {
                        if (i >= 0) trial.press(trial.controls.indexOf(active[i]));
                    } else if (active.length) {
                        const reverse = key === 'ARROWLEFT' || event.shiftKey;
                        i =
                            i < 0
                                ? reverse
                                    ? active.length - 1
                                    : 0
                                : (i + (reverse ? -1 : 1) + active.length) % active.length;
                        for (const c of trial.controls)
                            c.hit.emit('control-key-focus', active[i] === c);
                    }
                }
                event.preventDefault();
                event.stopImmediatePropagation();
            },
            true
        );
        study.view = () => trial;
        study.open = () => {
            const cmd = study.action;
            if (cmd === 'manual') d.act({ type: 'wager' });
            else if (cmd) d.playCard(d.game.battle.hand.find((c) => c.kind === cmd).id, 0);
        };
        study.ready = true;
        if (!new URLSearchParams(location.search).has('hold')) study.open();
    }
    function boot() {
        const snap = window.__emberUI?.snapshot?.();
        if (snap?.phase !== 'battle' || snap.busy || snap.handMotion?.dealing)
            requestAnimationFrame(boot);
        else
            init().catch((e) => {
                study.error = String(e.stack);
                console.error(e);
            });
    }
    boot();
})();
