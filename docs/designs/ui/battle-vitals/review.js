(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('save') !== 'off' || params.get('preview') !== 'encounter') return;
    const kit = window.vitalsKit;
    const mode = Object.hasOwn(kit.cases, params.get('case')) ? params.get('case') : 'wounded';
    let selection = Object.hasOwn(kit.themes, params.get('v')) ? params.get('v') : 'C2';
    const first = ['00', 'A', 'B'].includes(selection);
    const lineup = first ? ['00', 'A', 'B', 'C'] : ['C', 'C1', 'C2', 'C3'];
    async function start() {
        const director = cc.director.getScene().getComponentInChildren('GameDirector');
        const screen = director.scene.screens.battle,
            g = window.__survivalGame;
        if (['wounded', 'boss'].includes(mode)) {
            kit.prepare(g, mode);
            director.refresh(true);
        }
        const state = kit.install ? await kit.install(director, screen, g) : null;
        const select = (key) => {
            if (!Object.hasOwn(kit.themes, key)) throw Error('Unknown skin');
            selection = key;
            state?.select(key);
            const address = new URL(location.href);
            address.searchParams.set('v', key);
            history.replaceState(null, '', address);
            for (const button of document.querySelectorAll('[data-skin]'))
                button.setAttribute('aria-pressed', String(button.dataset.skin === key));
        };
        if (!params.has('capture')) mountControls(select);
        select(selection);
        window.vitalsStudy = { select, inspect: () => ({ selection, mode, ...state?.inspect() }) };
    }
    function mountControls(select) {
        const style = document.createElement('style');
        style.textContent = `
    #vitals-study{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:20;display:flex;gap:5px;align-items:center;padding:3px;background:#101622b8;font:14px "Microsoft YaHei",sans-serif;white-space:nowrap}
    #vitals-study>*{font:inherit;color:#eee2cb;background:transparent;border:0;border-radius:2px;padding:7px 12px;cursor:pointer}
    #vitals-study button[aria-pressed=true]{box-shadow:0 1px #e6c794;color:#ffe1a3}
    #vitals-study button:hover{background:#3b485b}
    #vitals-study select{background:#242c39}
    @media(max-width:900px),(max-height:600px){#vitals-study{top:2px;padding:2px;font-size:11px;gap:1px}#vitals-study>*{padding:4px 5px}}
    `;
        document.head.appendChild(style);
        const nav = document.createElement('nav');
        nav.id = 'vitals-study';
        nav.setAttribute('aria-label', '试配生命条与状态图标');
        for (const key of lineup) {
            const t = kit.themes[key];
            const button = document.createElement('button');
            button.dataset.skin = key;
            button.textContent = key + ' ' + (!first && key === 'C' ? '原稿' : t.name);
            button.onclick = () => select(key);
            nav.appendChild(button);
        }
        const other = document.createElement('button');
        other.textContent = first ? 'C 细调' : '上轮';
        other.onclick = () => location.assign('/?v=' + (first ? 'C2' : '00') + '&case=' + mode);
        nav.appendChild(other);
        const menu = document.createElement('select');
        menu.setAttribute('aria-label', '试打场景');
        for (const [id, label] of Object.entries(kit.cases))
            menu.appendChild(new Option(label, id, false, id === mode));
        function launch(scene) {
            location.assign('/?v=' + selection + '&case=' + scene);
        }
        menu.onchange = () => launch(menu.value);
        nav.appendChild(menu);
        const restart = document.createElement('button');
        restart.textContent = '重置';
        restart.onclick = () => launch(mode);
        nav.appendChild(restart);
        document.body.appendChild(nav);
        document.addEventListener('keydown', (event) => {
            if (event.ctrlKey || event.altKey || event.metaKey || event.target === menu) return;
            const key = event.key.toUpperCase();
            if (first && ['A', 'B', 'C', '0'].includes(key)) select(key === '0' ? '00' : key);
            if (!first && ['C', '0', '1', '2', '3'].includes(key)) select(lineup[Number(key) || 0]);
        });
    }
    function ready() {
        const s = window.__emberUI?.snapshot();
        if (
            !s?.ready ||
            s.phase !== 'battle' ||
            s.busy ||
            s.handMotion?.dealing ||
            !window.cc?.director?.getScene()
        )
            return requestAnimationFrame(ready);
        start().catch((e) => {
            window.vitalsFailure = e.stack;
            console.error(e);
        });
    }
    ready();
})();
