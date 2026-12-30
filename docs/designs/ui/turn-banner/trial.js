// Loaded only in the save-off comparison page. This scene layer has no input listeners.
(() => {
    const cfg = window.bannerStudy,
        args = new URLSearchParams(location.search);
    if (!cfg || args.get('save') !== 'off') return;
    const mode = args.get('mode'),
        style = cfg.options[mode];
    const clamp = (t) => Math.max(0, Math.min(1, t));
    const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
    const color = (hex, alpha = 1) =>
        new cc.Color(
            parseInt(hex.slice(1, 3), 16),
            parseInt(hex.slice(3, 5), 16),
            parseInt(hex.slice(5, 7), 16),
            Math.round(255 * clamp(alpha))
        );
    function attach(parent, name, w, h) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        parent.addChild(n);
        n.addComponent('cc.UITransform').setContentSize(w, h);
        return n;
    }
    function glyph(parent, name, size, w, face) {
        const n = attach(parent, name, w, size * 1.75);
        const label = n.addComponent(cc.Label);
        label.useSystemFont = true;
        label.fontFamily = face;
        label.fontSize = size;
        label.lineHeight = Math.round(size * 1.3);
        label.isBold = true;
        label.enableWrapText = false;
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        label.enableOutline = true;
        label.outlineWidth = size > 30 ? 1.3 : 1;
        label.outlineColor = color('#0a1526', 0.82);
        label.enableShadow = true;
        label.shadowColor = color('#030813', 0.9);
        label.shadowBlur = 5;
        label.shadowOffset = new cc.Vec2(0, -2);
        return label;
    }
    // A matte horizontal dry-brush stroke. Rasterize the edge grain once, outside the frame loop.
    function ink(parent) {
        const w = style.width,
            h = 116;
        const c = document.createElement('canvas');
        c.width = w * 2;
        c.height = h * 2;
        const ctx = c.getContext('2d');
        ctx.scale(2, 2);
        ctx.translate(w / 2, h / 2);
        let seed = 1701;
        const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
        const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        for (const [x, a] of [
            [0, 0],
            [0.085, 0.12],
            [0.22, 0.72],
            [0.38, 0.98],
            [0.61, 1],
            [0.76, 0.77],
            [0.93, 0.12],
            [1, 0],
        ])
            grad.addColorStop(
                x,
                style.tint +
                    Math.round(a * 255)
                        .toString(16)
                        .padStart(2, '0')
            );
        ctx.strokeStyle = grad;
        for (let i = 0; i < 470; i++) {
            const y = (rand() + rand() - 1) * 56,
                v = y / 56;
            const x0 = -w * 0.5 + rand() * 55 + Math.max(0, -v) * 27;
            const x1 = w * 0.5 - rand() * 47 - Math.max(0, v) * 28;
            ctx.globalAlpha = (0.025 + 0.075 * rand()) * (1 - 0.37 * Math.abs(v));
            ctx.lineWidth = 0.45 + 8 * rand() ** 2;
            ctx.beginPath();
            ctx.moveTo(x0, y + rand() * 1.6);
            ctx.bezierCurveTo(-95, y * 1.12 - 5, 112, y * 1.07 + 4, x1, y - 4 + 6 * rand());
            ctx.stroke();
        }
        const tex = new cc.Texture2D();
        tex.image = new cc.ImageAsset(c);
        const frame = new cc.SpriteFrame();
        frame.texture = tex;
        const backdrop = attach(parent, 'Ink', w, h),
            sprite = backdrop.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        sprite.color = new cc.Color(255, 255, 255, Math.round(255 * style.strength));
        return backdrop;
    }
    function rule(g, p, side, run, inner) {
        const length = style.reach * run;
        if (!length) return;
        for (const { points, core, alpha } of cfg.strokes) {
            g.fillColor = color(core ? p.core : p.line, alpha);
            g.moveTo(side * (inner + length * points[0][0]), points[0][1]);
            for (const [x, y] of points.slice(1)) g.lineTo(side * (inner + length * x), y);
            g.close();
            g.fill();
        }
    }
    function banner(d) {
        const battle = d.scene.screens.battle;
        const root = attach(battle, 'ReviewTurnBanner', 560, 116);
        const opacity = root.addComponent('cc.UIOpacity');
        const brush = mode === 'C' ? ink(root) : null;
        const lines =
            mode === 'B' ? attach(root, 'FineRules', 540, 30).addComponent('cc.Graphics') : null;
        const face = d.renderer.battleLayout.enemyControls[0].intent.amount.node.getComponent(
            cc.Label
        ).fontFamily;
        const title = [0, 1, 2, 3].map((i) => glyph(root, 'Title' + i, cfg.fontSize, 76, face));
        const number = glyph(root, 'Round', cfg.numberSize, 185, face);
        let age = 0,
            phase = '',
            turn = 0;
        function clear() {
            root.active = false;
            phase = '';
            opacity.opacity = 0;
        }
        function show(key, n) {
            phase = key;
            age = 0;
            turn = n;
            root.active = true;
            const p = cfg.sides[phase];
            title.forEach((l, i) => {
                l.string = p.title[i];
                l.color = color(p.ink);
            });
            number.node.active = key === 'player';
            number.string = '第 ' + turn + ' 回合';
            number.color = color('#edcf99');
            root.setSiblingIndex(battle.children.length - 1);
            draw(0);
        }
        function draw(dt) {
            if (!phase) return;
            const p = cfg.sides[phase],
                player = phase === 'player';
            age += dt;
            if (age >= p.in + p.hold + p.out) {
                clear();
                return;
            }
            const t = clamp(age / p.in),
                reveal = 1 - (1 - t) ** 3,
                fade = smooth((age - p.in - p.hold) / p.out);
            const height = battle.getComponent('cc.UITransform').height;
            const lift = player ? 13 : 0;
            root.setPosition(0, height / 2 - cfg.position + (reveal - 1) * 4 + fade * 3);
            opacity.opacity = Math.round(255 * smooth(t) * (1 - fade));
            const pitch = cfg.fontSize + cfg.tracking - 5 * (1 - reveal) + 2 * fade;
            title.forEach((l, i) => l.node.setPosition((i - 1.5) * pitch, lift));
            number.node.setPosition(0, -28);
            if (brush) brush.setScale(0.75 + 0.25 * reveal + 0.045 * fade, player ? 1 : 0.8, 1);
            if (lines) {
                lines.clear();
                lines.node.setPosition(0, lift);
                const length = (1 - (1 - clamp(age / (p.in + 0.09))) ** 3) * (1 - 0.18 * fade);
                for (const side of [-1, 1])
                    rule(lines, p, side, length, 1.5 * pitch + cfg.fontSize * 0.5 + style.gap);
            }
        }
        clear();
        return {
            show,
            draw,
            clear,
            sample: () => [
                phase,
                opacity.opacity,
                turn,
                root.position.y,
                number.node.active ? number.string : '',
            ],
        };
    }
    function install(d, game) {
        // Preserve the historical options on this save-off page once B is in the main build.
        if (d.turnBanner) {
            d.turnBanner.clear();
            d.turnBanner.begin = () => {};
        }
        const mark = mode === 'base' ? null : banner(d);
        let turn = 0,
            frame = -1,
            elapsed = 0;
        const events = [];
        const press = d.enemyTurn.bind(d);
        d.enemyTurn = () => {
            const b = game.battle,
                first = b && !d.ui.busy && b.pendingEnemy === undefined;
            const n = b?.turn;
            press();
            if (first && game.phase === 'battle' && (d.ui.busy || game.battle?.turn !== n)) {
                turn = n;
                events.push({ frame, event: 'enemy', turn });
                if (!d.ui.reduced && d.ui.busy) mark?.show('enemy', turn);
            }
        };
        d.schedule((dt) => {
            elapsed = dt;
        }, 0);
        // The second hit updates the rule turn before the player's controls are released.
        cc.director.on(cc.Director.EVENT_AFTER_UPDATE, () => {
            const b = game.battle;
            if (
                game.phase !== 'battle' ||
                !b ||
                d.ui.overlay ||
                d.ui.reduced ||
                d.compass?.blocked
            ) {
                mark?.clear();
                turn = 0;
                return;
            }
            if (turn && !d.ui.busy) {
                if (b.turn !== turn) {
                    mark?.show('player', b.turn);
                    events.push({ frame, event: 'player', turn: b.turn });
                } else mark?.clear();
                turn = 0;
            }
            mark?.draw(elapsed);
        });
        const members = d.renderer.battleLayout.enemyControls;
        const end = d.scene.screens.battle.getChildByName('end-turn').getComponent('ButtonAction');
        window.turnBannerReview = {
            events,
            advance(i) {
                frame = i;
                if (i === cfg.trigger) end.activate();
            },
            sample() {
                const b = game.battle;
                return {
                    frame,
                    life: game.health,
                    turn: b.turn,
                    busy: d.ui.busy,
                    button: end.node.getComponent('cc.Button').interactable,
                    locked: d.hand.locked,
                    discards: d.hand.discarding,
                    draws: d.hand.dealingIds.size,
                    actors: d.renderer.opponents.map((a) => {
                        const p = a.node.getChildByName('Clay').position;
                        return [p.x, p.y];
                    }),
                    badges: members.map((c) => [
                        c.clash.phase,
                        c.clash.opacity.opacity,
                        c.clash.right.angle,
                        c.intent.amount.node.getComponent(cc.Label).string,
                    ]),
                    banner: mark?.sample() ?? null,
                };
            },
        };
    }
    function boot() {
        try {
            const s = window.__emberUI?.snapshot();
            if (!s?.ready || s.phase !== 'battle' || s.busy || s.handMotion?.dealing)
                return requestAnimationFrame(boot);
            install(
                cc.director.getScene().getComponentInChildren('GameDirector'),
                window.__survivalGame
            );
        } catch (e) {
            window.intentError = e.stack || String(e);
            console.error(e);
        }
    }
    boot();
})();
