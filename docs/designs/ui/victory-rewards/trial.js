// A save-off review of the existing combat/reward scene. The original ButtonActions own all decisions.
(() => {
    const query = new URLSearchParams(location.search);
    if (query.get('save') !== 'off' || !window.victoryReview) return;
    const { study: cfg, sample } = window.victoryReview,
        mode = cfg.focus ? 'A' : query.get('mode'),
        opt = cfg.options[query.get('mode')];
    const clamp = (x) => Math.max(0, Math.min(1, x)),
        smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
    const out = (x) => 1 - (1 - clamp(x)) ** 3,
        mix = (a, b, t) => a + (b - a) * t;
    function approach(d, g) {
        const m = g.extractionMap;
        m.currentNodeId = sample.from;
        m.revealedSectors = m.map.sectors.map((s) => s.id);
        m.exploredNodeIds = [...new Set([m.map.startNodeId, sample.from])];
        if (!g.enterNode(sample.node).ok) throw Error('战场不可达');
        for (const [name, ...args] of sample.actions) {
            const result = g[name](...args);
            if (!result.ok) throw Error(result.message);
        }
        if (g.phase !== 'battle' || !g.battle.hand.some((c) => c.id === sample.id))
            throw Error('收尾牌不一致');
        d.refresh(true);
    }
    const bounds = (n) => n.getComponent('cc.UITransform');
    const child = (p, name, w, h) => {
        const n = new cc.Node(name);
        n.layer = p.layer;
        p.addChild(n);
        n.addComponent('cc.UITransform').setContentSize(w, h);
        return n;
    };
    function alpha(n, a) {
        const opacity = n.getComponent('cc.UIOpacity') ?? n.addComponent('cc.UIOpacity');
        const v = Math.round(clamp(a) * 255);
        if (opacity.opacity !== v) opacity.opacity = v;
    }
    const prints = [];
    function print(parent, name, w, h) {
        const n = child(parent, name, w, h),
            s = n.addComponent(cc.Sprite);
        s.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        let previous = null,
            token = '';
        function draw(key, paint, density = 2) {
            if (token === key) return;
            token = key;
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(w * density);
            canvas.height = Math.ceil(h * density);
            const c = canvas.getContext('2d');
            c.scale(density, density);
            c.translate(w / 2, h / 2);
            paint(c, w, h);
            const t = new cc.Texture2D();
            t.image = new cc.ImageAsset(canvas);
            const f = new cc.SpriteFrame();
            f.texture = t;
            s.spriteFrame = f;
            bounds(n).setContentSize(w, h);
            if (previous) {
                previous.frame.destroy();
                previous.texture.destroy();
                previous.image?.destroy?.();
            }
            previous = { frame: f, texture: t, image: t.image };
        }
        prints.push(() => {
            s.spriteFrame = null;
            previous?.frame.destroy();
            previous?.texture.destroy();
            previous?.image?.destroy?.();
        });
        return { n, draw };
    }
    function build(d, g, screen) {
        const get = (id) => screen.getChildByName(id);
        const face = get('RewardHeading').getComponent(cc.Label).fontFamily;
        const ink = victoryInk(face),
            { text, bag, path, pale, gold } = ink;
        const rewards = screen.getComponent('RewardSelection');
        const focus = opt.blur
            ? window.createRewardFocus(screen, opt, { child, bounds, alpha })
            : null;

        const amount = g.rewards.supplies;
        const side = mode === 'C',
            fan = mode === 'B';
        // Let the same WindScene continue under the new native card layout.
        const scrim = get('RewardScrim');
        scrim.active = false;
        const under = child(screen, 'RewardLight', 1, 1);
        under.setSiblingIndex(get('RewardHeading').getSiblingIndex());
        const wash = print(under, 'Evening', 2440, 1060);
        wash.draw(
            'lighting',
            (c, w, h) => {
                c.fillStyle = '#060f1e';
                c.globalAlpha = opt.veil;
                c.fillRect(-w / 2, -h / 2, w, h);
                c.globalAlpha = 1;
                ink.veil(c, w, h, fan ? 'B' : 'A');
            },
            1
        );
        const ribbon = print(under, 'Ledger', 540, 940);
        if (side)
            ribbon.draw('sidebar', (c, w, h) => {
                c.fillStyle = ink.grad(c, -270, 0, 263, 0, [
                    [0, '#07101bee'],
                    [0.49, '#0a1423f2'],
                    [0.79, '#0c1929e8'],
                    [0.84, '#0e1c29da'],
                    [1, '#0c192900'],
                ]);
                c.fillRect(-270, -470, 540, 940);
                path(
                    c,
                    'M143 -418 V-9 L148 0 143 9 V418',
                    null,
                    ink.grad(c, 143, -418, 143, 418, [
                        [0, '#ae946000'],
                        [0.3, '#edca8166'],
                        [0.65, '#edca8166'],
                        [1, '#ae946000'],
                    ]),
                    1
                );
            });
        ribbon.n.active = side;
        const shade = print(under, 'MintedShadow', 1340, 330);
        shade.draw(
            'ground',
            (c) => {
                c.scale(1, 0.23);
                c.fillStyle = ink.wash(c, 0, 0, 665, '#050b18ca');
                c.fillRect(-670, -670, 1340, 1340);
            },
            1
        );
        const top = child(screen, 'Aftermath', 1, 1);
        const crest = print(top, 'Insignia', side ? 320 : mode === 'A' ? 744 : 648, side ? 170 : 168);
        crest.draw(mode, (c) => ink.title(c, mode));
        const title = print(top, 'Victory', 340, 76);
        title.n.active = side;
        if (side) title.draw(mode, (c) => ink.lettering(c, 'C', '战斗胜利'));
        const gain = mode === 'A' ? null : print(top, 'Count', 160, 42);
        gain?.draw('sup', (c) => {
            bag(c, -25, 0, 0.76, gold);
            text(c, '+' + amount, 13, 0, 24, gold, 0, true);
        });

        const marker = print(screen, 'Selection', 248, 44);
        marker.draw('tip', (c) => ink.marker(c, mode));
        const hover = cfg.hover && query.get('mode') !== 'base' ? cfg.hover : null;
        const actors = rewards.cardHolders.map((n, index) => ({
            n,
            index,
            lift: 0,
            focus: 0,
            dim: 0,
            view: hover ? n.getComponentInChildren('SelectableCard') : null,
        }));
        function resetHover() {
            for (const row of actors) {
                row.focus = row.dim = 0;
                if (row.view?.card?.hovered) row.view.setFocused(false);
            }
        }
        const buttons = ['reward-confirm', 'rewards-done'].map((id) => {
            const node = get(id),
                widget = node.getComponent('ButtonPresentation');
            const w = id === 'reward-confirm' ? (side ? 264 : 238) : 142;
            const h = id === 'reward-confirm' ? 62 : 52;
            widget.resize(w, h);
            widget.surface.active = false;
            const layer = print(node, 'ReviewControl', w, h);
            return { id, node, widget, layer, w, h };
        });
        const glints = opt.dustCount ? child(screen, 'VictoryDust', 600, 240) : null;
        const motes = glints?.addComponent('cc.Graphics');
        const rewardLayers = [top, under, ...buttons.map((b) => b.node)];
        if (glints) rewardLayers.push(glints);
        const nativeLabels = ['RewardHeading', 'RewardCapacity', 'RewardSelectionHint'];
        let closed = false;
        let age = 0,
            pageAge = 0,
            previous = '',
            first = true,
            selection = -1,
            selectedTime = 0;
        const nav = child(screen, 'VictoryNavigation', 1, 1);
        const railHud = d.scene.hud.getComponent('StatusBar');
        const safe = () => g.phase === 'rewards' && !d.ui.overlay && !d.ui.busy;
        const setClosed = (value) => {
            closed = value;
            resetHover();
            d.cardTooltip?.hide();
        };
        function entry(name, width, callback) {
            const item = print(nav, name, width, 62);
            item.n.addComponent(cc.Button);
            item.n.on('click', () => {
                if (safe()) callback();
            });
            item.n.on('mouse-enter', () => {
                item.n.setScale(1.04, 1.04, 1);
            });
            item.n.on('mouse-leave', () => {
                item.n.setScale(1, 1, 1);
            });
            return item;
        }
        function navIcon(item, source, x) {
            const node = child(item.n, 'Glyph', 33, 33),
                icon = node.addComponent(cc.Sprite);
            icon.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            icon.spriteFrame = source.getComponent('ButtonPresentation').paintedIcon.spriteFrame;
            bounds(node).setContentSize(33, 33);
            node.setPosition(x, 0);
        }
        const deck = entry('VictoryDeck', 99, () => {
            d.ui.bagFilter = 'deck';
            d.router.handle({ id: 'bag', payload: '' });
        });
        const inventory = entry('VictoryBag', 114, () =>
            d.router.handle({ id: 'supply-bag', payload: '' })
        );
        navIcon(deck, railHud.bag, -23);
        navIcon(inventory, railHud.utilities[0], -32);
        const close = entry('VictoryHide', 62, () => setClosed(true));
        close.draw('x', (c) => path(c, 'M-9 -9 L9 9 M9 -9 L-9 9', null, pale, 2.4));
        const reopen = entry('VictoryReturn', 240, () => setClosed(false));
        reopen.draw('open', (c, w, h) => ink.action(c, w, h, '返回奖励', 'primary', 'normal'));
        const keydown = (e) => {
            if (e.key === 'Escape' && !e.repeat && safe()) {
                e.preventDefault();
                e.stopImmediatePropagation();
                setClosed(!closed);
            }
        };
        window.addEventListener('keydown', keydown, true);
        const hideIds = ['claim-supplies', 'reward-bag', ...nativeLabels];

        function draw(dt) {
            const reduced = d.ui.reduced;
            const r = g.rewards;
            if (!r) return;
            const items = r.cards.map((kind) => g.content.cards[kind]);
            const supply = items[0]?.role === 'supply';
            const key = r.cards.join('|');
            const selected = d.ui.rewardSelection,
                pick = items[selected];
            if (previous !== key) {
                resetHover();
                first = !previous;
                previous = key;
                pageAge = 0;
                for (const a of actors) a.lift = 0;
            }
            if (selection !== selected) {
                selection = selected;
                selectedTime = 0;
            }
            selectedTime += dt;
            age += dt;
            pageAge += dt;
            const t = reduced ? 10 : age,
                pt = reduced ? 10 : pageAge;
            const w = bounds(screen).width,
                edge = w / 2;

            for (const id of hideIds) get(id).active = false;
            const sy = bounds(screen).height / 2 - 37,
                slots = g.supplySlots.base;
            const capacity = g.baseWeight + '/' + slots.length;
            deck.draw(String(g.usableCards.length), (c) =>
                text(c, String(g.usableCards.length), 13, 0, 21, pale, 0, true)
            );
            inventory.draw(capacity, (c) => text(c, capacity, 15, 0, 20, pale, 0, true, 53));
            deck.n.setPosition(edge - 277, sy);
            inventory.n.setPosition(edge - 161, sy);
            close.n.setPosition(edge - 52, sy);
            reopen.n.setPosition(0, -324);
            nav.active = !d.ui.overlay;
            close.n.active = !closed;
            reopen.n.active = closed;
            for (const part of rewardLayers) part.active = !closed;
            for (const row of actors)
                row.n.active =
                    !closed && (items.length === 1 ? row.index === 1 : row.index < items.length);
            marker.n.active = false;
            focus?.tick(t, closed);
            if (closed) return;
            scrim.active = false;
            const pane = side ? Math.min(400, w * 0.278) : 0,
                center = pane / 2;
            const rail = -edge + pane / 2;
            const fade = out(t / 0.5);
            alpha(under, 0.25 + 0.75 * fade);
            ribbon.n.setPosition(rail + pane / 2 - 143, 0);
            ribbon.n.setScale(1, Math.max(1, bounds(screen).height / 940), 1);
            shade.n.setPosition(center, -184);
            const hz = out(t / (fan ? 0.51 : 0.42));
            alpha(top, smooth(t / 0.25));
            top.setPosition(0, 16 * (1 - hz));
            if (side) {
                ribbon.n.setPosition(ribbon.n.position.x - (1 - hz) * 100, 0);
                const settle = out((t - 0.13) / 0.49);
                crest.n.setPosition(mix(0, rail, settle), mix(174, 220, settle));
                crest.n.setScale(1.24 - 0.24 * settle, 1.24 - 0.24 * settle, 1);
                title.n.setPosition(mix(0, rail, settle), mix(65, 92, settle));
                gain.n.setPosition(rail, 26);
                alpha(gain.n, settle);
            } else {
                crest.n.setPosition(0, mix(206, fan ? 327 : 317, hz));
                crest.n.setScale(
                    (fan ? 0.72 : 0.88) + (fan ? 0.28 : 0.12) * hz,
                    0.95 + 0.05 * hz,
                    1
                );

                if (gain) {
                    gain.n.setPosition(0, 258);
                    alpha(gain.n, out((t - 0.15) / 0.27));
                }
            }
            const reveal = first ? (side ? 0.42 : fan ? 0.22 : 0.15) : 0;
            const rowY = opt.center;
            const space = side ? Math.min(opt.spacing, (w - pane - 58) / 3.04) : opt.spacing;
            const scale = side ? Math.min(opt.scale, space / 318) : opt.scale;

            const ch = items.length === 1;
            const ready = first ? opt.intro : 0.29;
            const centerShift = items.length === 2 ? 0.5 : 1;
            const active =
                hover && safe() ? actors.find((a) => a.n.active && a.view?.card?.hovered) : null;
            const response = hover && !reduced ? 1 - Math.exp(-dt * hover.response) : 1;
            for (const row of actors) {
                const { n, index: i } = row;
                if (!n.active) continue;
                const j = ch ? 0 : i,
                    k = ch ? 0 : i - centerShift;
                const chosen = !!pick && selected === j;
                const u = clamp(
                    (pt - reveal - (ch ? 0 : fan ? Math.abs(k) : i) * opt.stagger) / ready
                );
                const travel = out(u);
                const f = fan ? 1 - Math.pow(1 - u, 4) : travel;
                const lift = chosen ? 1 : 0;
                row.lift = mix(row.lift, lift, reduced ? 1 : 1 - Math.exp(-dt * 20));
                const z = row.lift,
                    xy = center + space * k,
                    homeY = rowY - (fan ? 25 * Math.abs(k) : 0);
                let px = xy,
                    py = homeY,
                    rotation = 0,
                    s = scale;
                if (side) {
                    px += 100 * (1 - travel);
                    py -= 12 * (1 - travel);
                } else if (fan) {
                    px = mix(0, xy, f);
                    py = mix(-62, homeY, travel) + Math.sin(u * Math.PI) * 13;
                    rotation = -(ch ? 0 : 6.4) * k * f * (1 - z);
                    s *= 0.65 + 0.35 * travel;
                } else py -= 54 * (1 - travel);
                if (ch) s *= fan ? 1.01 : 1.045;
                // Hover is a reading aid. Only the existing selected index owns the underline and confirmation.
                row.focus = mix(row.focus, active === row ? 1 : 0, response);
                row.dim = mix(row.dim, active && active !== row ? 1 : 0, response);
                const rise = Math.max(z * 12, row.focus * (hover?.rise ?? 0));
                s *= 1 + Math.max(0.043 * z, row.focus * ((hover?.zoom ?? 1) - 1));
                n.setPosition(px, py + rise);
                n.setScale(s, s, 1);
                n.angle = rotation;
                const dimmed = 1 - row.dim * (1 - (hover?.others ?? 1));
                alpha(
                    n,
                    smooth(u * 3.1) *
                        Math.min(dimmed, pick && !chosen ? 0.84 + 0.16 * row.focus : 1)
                );

                if (chosen) {
                    marker.n.setPosition(px, py + rise - 206 * s - 19);
                    alpha(marker.n, smooth(selectedTime / 0.13));
                }
            }
            marker.n.active = !!pick;
            for (const b of buttons) {
                if (!b.node.active) continue;
                const confirm = b.id === 'reward-confirm';
                const logical = confirm ? 'primary' : 'skip';
                const inactive = !b.widget.interactable;
                const textValue = confirm
                    ? pick && inactive
                        ? '空间不足'
                        : pick
                          ? supply
                              ? g.rewardZone(r.cards[selected]) === 'overflow'
                                  ? '存入安全箱'
                                  : '放入背包'
                              : '加入牌组'
                          : '领取'
                    : '略过';
                const state = inactive ? 'disabled' : b.widget.state;
                const hkey = [textValue, state, logical].join(':');
                b.widget.surface.active = false;
                if (bounds(b.node).width !== b.w) b.widget.resize(b.w, b.h);
                b.layer.draw(hkey, (c, bw, bh) => ink.action(c, bw, bh, textValue, logical, state));
                if (side) {
                    b.node.setPosition(rail, confirm ? -125 : -208);
                } else if (fan) {
                    b.node.setPosition(confirm ? -69 : 143, -331);
                } else {
                    b.node.setPosition(confirm ? 0 : 330, -303);
                }
                alpha(b.layer.n, smooth((pt - (first ? (side ? 0.37 : 0.32) : 0.03)) / 0.25));
            }
            motes?.clear();
            if (motes && !reduced && t < 1.28) {
                glints.setPosition(
                    side ? mix(0, rail, out((t - 0.13) / 0.49)) : 0,
                    side ? 220 : 303
                );
                const total = opt.dustCount;
                for (let i = 0; i < total; i++) {
                    const u = clamp((t - (i % 6) * 0.045) / 0.95);
                    const rad = (i * 2.4) % 6.28,
                        dist = (side ? 65 : 144) + (i % 7) * 12;
                    const x = Math.cos(rad) * dist * (0.56 + out(u) * 0.64),
                        y = Math.sin(rad) * 28 + u * 54;
                    const a = Math.sin(Math.PI * u);
                    const sz = (1 + (i % 4) * 0.55) * a;
                    if (sz < 0.06) continue;
                    motes.fillColor = new cc.Color(255, 224, 165, Math.round(192 * a));
                    motes.moveTo(x, y + sz * 1.6);
                    motes.lineTo(x + sz * 0.72, y);
                    motes.lineTo(x, y - sz * 1.6);
                    motes.lineTo(x - sz * 0.72, y);
                    motes.close();
                    motes.fill();
                }
            }
        }
        draw.dispose = () => {
            resetHover();
            focus?.dispose();
            window.removeEventListener('keydown', keydown, true);
            for (const release of prints.splice(0)) release();
            for (const name of [...nativeLabels, 'RewardScrim']) get(name).active = true;
            for (const row of actors) {
                row.n.angle = 0;
                alpha(row.n, 1);
            }
            for (const b of buttons) {
                b.widget.surface.active = true;
                b.node.active = true;
            }
            for (const n of [under, top, marker.n, glints, nav, ...buttons.map((b) => b.layer.n)]) {
                if (!n) continue;
                n.active = false;
                n.destroy();
            }
        };
        return draw;
    }
    function install(d, g) {
        // Historical card-only studies use the choice layout beneath their own presentation.
        // The current claim study always uses the native victory screen.
        const presenter = d.renderer.rewards;
        const render = presenter.render.bind(presenter);
        presenter.render = (node, mode, restoring) => {
            if (mode === 'victory' && g.rewards?.source === sample.node) {
                d.ui.rewardPicker = true;
                return render(node, 'choice', restoring);
            }
            return render(node, mode, restoring);
        };
        let draw,
            elapsed = 0,
            frame = -1,
            first = -1,
            played = false;
        const screen = d.scene.screens.rewards,
            wind = d.renderer.breeze.current?.scene;
        const startTime = wind?.elapsed,
            events = [];
        const button = (n) => screen.getChildByName(n).getComponent('ButtonAction').activate();
        function fire() {
            if (!played && g.phase === 'battle' && !d.ui.busy) {
                played = true;
                d.playCard(sample.id, sample.target);
            }
        }
        const tick = (dt) => {
            elapsed = dt;
        };
        d.schedule(tick, 0);
        const update = () => {
            if (first >= 0 && g.phase !== 'rewards') {
                presenter.render = render;
                d.ui.rewardPicker = false;
                draw?.dispose();
                draw = null;
                cc.director.off(cc.Director.EVENT_AFTER_UPDATE, update);
                d.unschedule(tick);
                return;
            }
            if (mode !== 'base' && g.phase === 'rewards' && d.toastRoot) d.toastRoot.active = false;
            if (
                d.renderer.activeScreen === screen &&
                g.phase === 'rewards' &&
                g.rewards?.source === sample.node
            ) {
                if (first < 0) {
                    first = Math.max(0, frame);
                    events.push({ event: 'rewards', frame });
                    if (mode !== 'base') draw = build(d, g, screen);
                }
                draw?.(elapsed);
            }
        };
        cc.director.on(cc.Director.EVENT_AFTER_UPDATE, update);
        window.victoryStudyRun = {
            events,
            fire,
            advance(i) {
                frame = i;
                if (i === cfg.trigger) fire();
                const pass = cfg.passes?.find(([at]) => at === i);
                if (pass) {
                    for (const [j, n] of screen
                        .getComponent('RewardSelection')
                        .cardHolders.entries())
                        n.getComponentInChildren('SelectableCard').setFocused(j === pass[1]);
                }
                if (i === cfg.select)
                    screen
                        .getChildByName('RewardCandidate1Host')
                        .getComponentInChildren('SelectableCard')
                        .action.activate();
                if (i === cfg.confirm) button('reward-confirm');
            },
            sample() {
                return {
                    frame,
                    phase: g.phase,
                    screen: d.renderer.activeScreen.name,
                    busy: d.ui.busy,
                    first,
                    selection: d.ui.rewardSelection,
                    ...(cfg.hover && first >= 0
                        ? {
                              poses: screen
                                  .getComponent('RewardSelection')
                                  .cardHolders.map((n) => [
                                      n.scale.x,
                                      n.position.y,
                                      n.getComponent('cc.UIOpacity')?.opacity ?? 255,
                                  ]),
                          }
                        : {}),
                    items: g.rewards?.cards ?? [],
                    cards: g.cards.length,
                    continuous: wind ? d.renderer.breeze.current?.scene === wind : null,
                    elapsed: wind ? wind.elapsed - startTime : null,
                };
            },
        };
        if (!query.has('manual') && !query.has('capture')) setTimeout(fire, 520);
    }
    let arranged = false;
    function boot() {
        try {
            const s = window.__emberUI?.snapshot();
            if (!s?.ready || s.busy || s.handMotion?.dealing) return requestAnimationFrame(boot);
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = d.game;
            if (!arranged) {
                approach(d, g);
                arranged = true;
                return requestAnimationFrame(boot);
            }
            if (!d.ui.reduced && !d.renderer.breeze.current?.scene && !d.renderer.breeze.failed)
                return requestAnimationFrame(boot);
            if (cfg.claim) window.setupClaimStudy(d, g, cfg, sample, query);
            else install(d, g);
        } catch (e) {
            window.intentError = e.stack || String(e);
            console.error(e);
        }
    }
    boot();
})();
