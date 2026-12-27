// Draw only the trial surface. The original button owns input, focus, rules, and the caption.
(() => {
    const hybrid = location.pathname === '/edge.html';
    const variants = {
        '00': '当前游戏',
        '01': '单向切角',
        '02': '弧形金托',
        '03': '双线横牌',
        A: '极细',
        B: '细线',
        C: '加重',
    };
    const keys = hybrid ? ['00', '01', '03', 'A', 'B', 'C'] : ['00', '01', '02', '03'];
    const directional = (key) => key === '01' || ['A', 'B', 'C'].includes(key);
    const query = new URLSearchParams(location.search);
    let choice = keys.includes(query.get('variant')) ? query.get('variant') : '00';
    async function tiles(source) {
        const image = new Image();
        image.src = source;
        await image.decode();
        if (image.naturalWidth !== 1254 || image.naturalHeight !== 1254)
            throw Error('图集尺寸与取景框不符');
        const tex = new cc.Texture2D();
        if (cc.game.canvas.getContext('webgl2')) tex.setMipFilter(2);
        tex.image = new cc.ImageAsset(image);
        function slice(x, y, w, h) {
            const frame = new cc.SpriteFrame();
            frame.reset({
                texture: tex,
                rect: new cc.Rect(x, y, w, h),
                originalSize: new cc.Size(w, h),
                offset: new cc.Vec2(0, 0),
                isRotate: false,
            });
            frame.packable = false;
            return frame.addRef();
        }
        return slice;
    }
    async function surfaces() {
        const slice = await tiles('/turn-sheet.png');
        const frames = {
            '01': slice(48, 121, 1167, 277),
            '02': slice(39, 503, 1174, 286),
            '03': slice(46, 888, 1162, 269),
        };
        if (hybrid) {
            const edge = await tiles('/edge-sheet.png');
            frames.A = edge(46, 119, 1171, 277);
            frames.B = edge(46, 500, 1171, 277);
            frames.C = edge(46, 883, 1171, 277);
        }
        return frames;
    }
    function controls() {
        const css = document.createElement('style');
        css.textContent = `
        #turn-options{position:fixed;left:50%;top:8px;transform:translateX(-50%);display:flex;
        align-items:center;gap:2px;padding:3px;background:rgba(30,30,36,.95);border:1px solid #8d7856;border-radius:6px;z-index:50;}
        #turn-options button{color:#efe3cb;white-space:nowrap;background:transparent;border:0;padding:7px 13px;font:14px 'Microsoft YaHei',sans-serif;border-radius:3px;cursor:pointer}
        #turn-options button:hover{background:#49454a}
        #turn-options button[aria-pressed=true]{color:#fff4dc;background:#655038}
        #turn-options button:focus-visible{outline:1px solid #eac78e}
        @media(max-width:950px),(max-height:570px){#turn-options{top:2px;padding:2px}#turn-options button{font-size:11px;padding:5px 6px}}
        `;
        document.head.appendChild(css);
        const nav = document.createElement('nav');
        nav.id = 'turn-options';
        nav.setAttribute('aria-label', '切换结束回合外观');
        for (const key of keys) {
            const btn = document.createElement('button');
            btn.dataset.variant = key;
            btn.textContent = key + ' ' + variants[key];
            btn.type = 'button';
            btn.onclick = () => window.turnStudy.select(key);
            nav.appendChild(btn);
        }
        document.body.appendChild(nav);
        return nav;
    }
    async function install() {
        const art = await surfaces();
        const director = cc.director.getScene().getComponentInChildren('GameDirector');
        const turn = director.scene.screens.battle.getComponent('BattleControls').endTurn;
        const face = turn.paintedSurface;
        const label = turn.caption;
        const size = face.node.getComponent('cc.UITransform');
        const old = {
            frame: face.spriteFrame,
            w: size.width,
            h: size.height,
            det: turn.paintDetail,
            position: label.node.position.clone(),
        };
        const strip = query.has('capture') ? null : controls();
        const color = (hex) => new cc.Color().fromHEX(hex);
        const shadeNode = new cc.Node('ReviewContact');
        shadeNode.layer = face.node.layer;
        face.node.parent.addChild(shadeNode);
        shadeNode.setSiblingIndex(face.node.getSiblingIndex());
        const shadeSize = shadeNode.addComponent('cc.UITransform');
        const shade = shadeNode.addComponent('cc.Sprite');
        shade.sizeMode = face.sizeMode;
        // The original focus node still follows keyboard/gamepad focus. Follow each silhouette
        // with a second stroke instead of placing an angular focus box on a curved surface.
        const focus = turn.focusRing.node;
        const defaultOutline = focus.getComponent('cc.Graphics');
        const nativeOutline = defaultOutline.enabled;
        const currentRim = focus.getChildByName('TurnFocus');
        const currentShadow = turn.surface.getChildByName('BattleArt-turn');
        const currentGleam = face.node.getChildByName('TurnGleam');
        const guide = new cc.Node('ReviewFocus');
        guide.layer = focus.layer;
        focus.addChild(guide);
        guide.addComponent('cc.UITransform').setContentSize(196, 66);
        const border = guide.addComponent('cc.Graphics');
        const outlines = {
            '01': [
                [-98, 21],
                [-87, 33],
                [76, 33],
                [98, 0],
                [76, -33],
                [-87, -33],
                [-98, -21],
            ],
            '03': [
                [-98, 24],
                [-90, 33],
                [90, 33],
                [98, 24],
                [98, -24],
                [90, -33],
                [-90, -33],
                [-98, -24],
            ],
        };
        function outline(key) {
            guide.active = key !== '00';
            defaultOutline.enabled = key === '00' && nativeOutline;
            if (currentRim) currentRim.active = key === '00';
            border.clear();
            if (key === '00') return;
            for (const [width, hex] of [
                [3.4, '#241e1acc'],
                [1.6, '#ffdfa3'],
            ]) {
                border.strokeColor = color(hex);
                border.lineWidth = width;
                if (key === '02') border.roundRect(-98, -33, 196, 66, 30);
                else {
                    const [first, ...rest] = outlines[directional(key) ? '01' : key];
                    border.moveTo(...first);
                    for (const p of rest) border.lineTo(...p);
                    border.close();
                }
                border.stroke();
            }
        }
        const gleamNode = new cc.Node('ReviewGleam');
        gleamNode.layer = face.node.layer;
        face.node.addChild(gleamNode);
        const gleamBox = gleamNode.addComponent('cc.UITransform');
        const gleam = gleamNode.addComponent('cc.Sprite');
        gleam.sizeMode = face.sizeMode;
        gleam.color = color('#ffdfa454');
        gleam._dstBlendFactor = 1;
        gleam._updateBlendFunc();
        const ink = {
            normal: '#f6ebd7',
            hover: '#ffdfa4',
            focus: '#ffdfa4',
            pressed: '#fbe2b2',
            disabled: '#aea9a1',
        };
        const metal = {
            normal: '#edeaeb',
            hover: '#fffdf7',
            focus: '#fffdf7',
            pressed: '#bcb4ae',
            disabled: '#928f92',
        };
        function paint(state) {
            const lit = state === 'hover' || state === 'focus';
            gleamNode.active = lit;
            face.color = color(metal[state] || metal.normal);
            label.color = color(ink[state] || ink.normal);
            shade.color = color(
                lit ? '#161319aa' : state === 'pressed' ? '#1613195a' : '#16131991'
            );
            shade.node.setPosition(
                face.node.position.x,
                face.node.position.y - (state === 'pressed' ? 1 : lit ? 3.6 : 2.5)
            );
        }
        function select(key) {
            if (!keys.includes(key)) throw Error('未知试配方案');
            choice = key;
            const original = choice === '00';
            if (currentShadow) currentShadow.active = original;
            if (currentGleam) currentGleam.active = false;
            shadeNode.active = !original;
            outline(key);
            gleamNode.active = false;
            turn.paintDetail = original ? old.det : paint;
            face.spriteFrame = original ? old.frame : art[key];
            size.setContentSize(original ? old.w : 188, original ? old.h : 58);
            if (!original) {
                gleam.spriteFrame = art[key];
                gleamBox.setContentSize(188, 58);
                shade.spriteFrame = art[key];
                shadeSize.setContentSize(188, 58);
            }
            label.node.setPosition(
                old.position.x + (directional(key) ? -4 : 0),
                old.position.y,
                old.position.z
            );
            turn.refreshInteractable();
            if (strip)
                for (const el of strip.children)
                    el.setAttribute('aria-pressed', String(el.dataset.variant === key));
        }
        function inspect() {
            const target = turn.node.getComponent('cc.UITransform').getBoundingBoxToWorld();
            const box = turn.node.getComponent('cc.UITransform');
            const anchor = [
                turn.node.worldPosition.x,
                turn.node.worldPosition.y,
                box.width * turn.node.worldScale.x,
                box.height * turn.node.worldScale.y,
            ];
            const h = __emberUI.snapshot().hits.find((x) => x.id === 'end-turn');
            return {
                key: choice,
                ...turn.inspect(),
                title: label.string,
                center: [target.center.x, 900 - target.center.y],
                hit: h ? [h.x, h.y, h.width, h.height] : null,
                size: [size.width, size.height],
                anchor,
                worldScale: turn.node.worldScale.x,
                turn: __survivalGame.exportState().battle?.turn,
            };
        }
        select(choice);
        window.turnStudy = { select, inspect };
    }
    function wait() {
        const s = window.__emberUI?.snapshot();
        if (!s?.ready || s.phase !== 'battle' || !window.cc?.director?.getScene())
            return requestAnimationFrame(wait);
        install().catch((e) => {
            window.endArtError = String(e);
            console.error(e);
        });
    }
    wait();
})();
