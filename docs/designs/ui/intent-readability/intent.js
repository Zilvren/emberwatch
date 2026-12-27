// Only the no-save QA page has a case selector. All hints are the shipping Cocos nodes.
(() => {
    const params = new URLSearchParams(location.search);
    if (params.has('capture')) return;
    const menu = document.createElement('select');
    menu.id = 'intent-study';
    menu.setAttribute('aria-label', '切换试打遭遇');
    menu.style.cssText =
        'position:fixed;top:5px;left:50%;transform:translateX(-50%);z-index:99;background:#1b202b;color:#f2dfbe;border:1px solid #a78c69;border-radius:4px;padding:5px 9px;font:clamp(11px,1.6vh,16px) "Microsoft YaHei",sans-serif';
    for (const [key, text] of [
        ['scout', '探路犬 · 试胆'],
        ['repeat', '脊骨蛙 · 次回合连击'],
        ['pair', '偷灰鸦与埋砂蜥'],
        ['boss', '巨钟铸师 · 铸钟'],
    ]) {
        menu.appendChild(new Option(text, key, false, (params.get('case') || 'scout') === key));
    }
    menu.onchange = () => location.assign('/?case=' + menu.value);
    document.body.appendChild(menu);
})();
