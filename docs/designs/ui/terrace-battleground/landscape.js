// Loaded only by the local review page before the Pink game starts.
(() => {
    const config = JSON.parse(document.getElementById('scenes')?.textContent || '{}');
    const themes = config.themes ?? {
        ledge: 'A　岩阶下',
        lakeshore: 'B　隔湖望台',
        cove: 'B+　湾口草甸',
        highpass: 'C　云海上沿',
        overlook: 'D　旧稿',
        wall: 'E　旧外墙'
    };
    const query = new URLSearchParams(location.search);
    const boss = query.get('enemy') === 'b05';
    let scene = Object.hasOwn(themes, query.get('scene')) ? query.get('scene') : (config.initial ?? 'cove');
    const url = (key, chief) => {
        const next = new URLSearchParams({seed: '17', save: 'off', preview: 'encounter',
            enemy: chief ? 'b05' : 's01', scene: key});
        if (!chief) next.set('partner', 's02');
        return '?' + next;
    };
    history.replaceState(null, '', url(scene, boss));
    const nav = document.createElement('nav');
    const style = document.createElement('style');
    style.textContent = `
      nav{position:absolute;z-index:10;display:flex;align-items:center;gap:3px;top:6px;left:50%;transform:translateX(-50%);
        background:rgba(10,17,30,.94);border:1px solid #75684c;border-radius:4px;padding:3px;white-space:nowrap}
      nav button{background:none;color:#c2c7d1;border:0;padding:5px 11px;font:14px "Noto Serif SC",serif;cursor:pointer}
      nav button[aria-pressed=true],nav button:hover{color:#ffe8ae;background:#373023}
      nav button:nth-last-child(2){border-left:1px solid #75684c}
      nav[hidden]{display:none}
      @media(max-width:1050px),(max-height:620px){nav{top:2px;gap:0;padding:1px}nav button{font-size:11px;padding:3px 4px}}
      @media(max-width:730px){nav{max-width:65vw;overflow-x:auto}nav button{font-size:10px}}
      #GameCanvas{visibility:hidden}
    `;
    document.head.append(style);
    document.body.append(nav);
    nav.textContent = '正在载入星辉高台…';
    nav.style.color = '#dfd3bb';
    function attach() {
        const director = window.cc?.director;
        const d = director?.getScene()?.getComponentInChildren('GameDirector');
        const battle = d?.renderer?.shoulder;
        if (!battle?.backdrop?.spriteFrame || !battle.currentWindow) {
            requestAnimationFrame(attach);
            return;
        }
        const room = battle.backdrop;
        const frames = {};
        for (const [id, name] of Object.entries(config.native ?? {})) {
            frames[id] = cc.resources.get('art/shoulder/' + name + '/spriteFrame', cc.SpriteFrame);
        }
        let mapped;
        function paint() {
            if (d.renderer.shoulder !== battle || !room.isValid) return;
            const frame = frames[scene];
            if (!frame) return;
            const win = battle.currentWindow;
            if (mapped === win && room.spriteFrame === frame) return;
            mapped = win;
            room.spriteFrame = frame;
            if (scene === 'wall') battle.light.apply(room, 'room');
            else room.customMaterial = null;
            const aspect = frame.originalSize.width / frame.originalSize.height;
            const h = Math.max(win.height + 12 + win.height * .12 * win.portrait, (win.width + 16) / aspect);
            room.node.getComponent('cc.UITransform').setContentSize(h * aspect, h);
        }
        function select(key) {
            if (!frames[key]) return;
            scene = key;
            paint();
            for (const btn of nav.querySelectorAll('button[data-key]'))
                btn.setAttribute('aria-pressed', String(btn.dataset.key === scene));
            document.title = '星辉高台 · ' + themes[key];
            history.replaceState(null, '', url(scene, boss));
        }
        function button(text, handler, key) {
            const el = document.createElement('button');
            el.textContent = text;
            if (key) el.dataset.key = key;
            el.onclick = () => { handler(); el.blur(); };
            nav.append(el);
        }
        const keys = Object.keys(themes);
        const load = name => new Promise((resolve, reject) => {
            cc.assetManager.loadRemote(location.origin + '/' + name + '.png', (error, art) => {
                if (error) return reject(error);
                const texture = new cc.Texture2D();
                texture.image = art;
                const frame = new cc.SpriteFrame();
                frame.texture = texture;
                frame.addRef();
                frames[name] = frame;
                resolve();
            });
        });
        // A new turn refreshes the original room. Restore the chosen plate before drawing it.
        director.on('director_before_draw', paint);
        Promise.all(keys.filter(k => !frames[k]).map(load)).then(() => {
            nav.replaceChildren();
            for (const key of keys) button(themes[key], () => select(key), key);
            button(boss ? '换双怪' : '换首领', () => location.assign(url(scene, !boss)));
            button('收起 H', () => {nav.hidden = true;});
            const shortcuts = config.keys ?? {KeyA:'ledge', KeyB:'lakeshore', Equal:'cove', KeyC:'highpass', KeyD:'overlook', KeyE:'wall'};
            // The game canvas handles keyboard input once a card is clicked.
            window.addEventListener('keydown', e => {
                if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
                if (e.code === 'KeyH') nav.hidden = !nav.hidden;
                else if (shortcuts[e.code]) select(shortcuts[e.code]);
                else return;
                e.stopPropagation();
            }, true);
            window.addEventListener('pointerdown', e => {
                if (nav.hidden && e.clientY < 32 && Math.abs(e.clientX-innerWidth/2) < 110) nav.hidden = false;
            });
            select(scene);
            document.getElementById('GameCanvas').style.visibility = 'visible';
            window.terraceReview = {select, keys, nav, current: () => scene, ready: () => room.spriteFrame === frames[scene]};
        }).catch(err => {
            nav.textContent = '试稿载入失败，请刷新重试';
            console.error(err);
        });
    }
    requestAnimationFrame(attach);
})();
