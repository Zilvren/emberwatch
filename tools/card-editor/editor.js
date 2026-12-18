import { startLayoutDrag } from './card-layout.js';
import {
    $,
    all,
    esc,
    icon,
    item,
    btn,
    note,
    link,
    modal,
    confirmAction,
    notice,
    controlValue,
    disabled,
} from './forms.js';
import {
    ui,
    work,
    tables,
    copy,
    at,
    put,
    mutate,
    travel,
    endGroup,
    install,
    refreshDirty,
    changes,
    cachedDraft,
    request,
    saveChanges,
    reconcile,
} from './workshop.js';
import {
    cardPage,
    cardAction,
    editCard,
    refreshCards,
    selectCard,
    resetFilter,
    typeOptions,
    current,
    trialDialog,
} from './cards.js';
import { templatesPage, picture } from './faces.js';
import {
    valueHtml,
    diffView,
    backups,
    inspectDraft,
    applyDraft,
    fileImport,
    showImportFailure,
    issueDestination,
    problemText,
} from './review.js';
import { linksButton, showLinks } from './proofread.js';
import {
    focusValue,
    numericSearch,
    setupValueFields,
    refreshValueFields,
    linkedInput,
    openValues,
    insertValue,
    cardSearchValues,
    sourceFor,
} from './value-fields.js';
import { recipesPage, recipeAction, refreshRecipe } from './recipes.js';
import { rewardsPage, rewardAction, rewardEdit, refreshRewards } from './rewards.js';
import { enemyPage, encountersPage, enemyAction, enemyEdit, refreshEnemies } from './encounters.js';
import {
    authorPages,
    authorAction,
    authorEdit,
    preparePreview,
    authorTarget,
    authorRefresh,
    stopPreview,
    afterRender,
    extraSearch,
} from './author.js';
import {
    campPage,
    chapterPage,
    mapPage,
    limitsPage,
    worldAction,
    worldEdit,
    refreshWorld,
} from './world.js';

const pages = {
    cards: ['卡牌', 'cards', cardPage],
    supplies: ['物资卡', 'supply', cardPage],
    rewards: ['牌组与奖励', 'rewards', rewardsPage],
    recipes: ['配方', 'recipes', recipesPage],
    enemies: ['怪物', 'skull', enemyPage],
    encounters: ['遭遇', 'cross', encountersPage],
    camp: ['营地', 'camp', campPage],
    chapter: ['章节', 'chapter', chapterPage],
    extraction: ['地图', 'map', mapPage],
    limits: ['规则', 'sliders', limitsPage],
    templates: ['模板', 'grid', templatesPage],
    ...authorPages,
};
const isCard = () => ui.page === 'cards' || ui.page === 'supplies';
const pathFor = (key) => (key === 'cards' ? '/' : '/' + key);
const pageFromLocation = () => {
    const query = new URLSearchParams(location.search);
    const key = location.pathname.slice(1) || query.get('page');
    return Object.hasOwn(pages, key) ? key : 'cards';
};
function chrome() {
    $('.workshop-nav').innerHTML =
        Object.entries(pages)
            .map(
                ([key, [title, symbol]]) =>
                    `<a href="${pathFor(key)}" data-page="${key}">${icon(symbol, 17)}<span>${title}</span></a>`
            )
            .join('') + '<div id="proofread"></div>';
    $('#toolbar').innerHTML =
        `<button id="quick-find" data-action="find" aria-label="全局搜索">${icon('search')}<span>搜索内容…</span><kbd>Ctrl K</kbd></button>
        <div class="toolbar-right"><button id="save-state" data-action="review" title="查看更改和校验结果" aria-live="polite"></button>
        <div class="edit-tools">
            ${item('undo', '撤销 Ctrl Z', 'id="undo" data-action="undo"')}
            ${item('redo', '重做 Ctrl Y', 'id="redo" data-action="redo"')}
            ${item('reload', '重新载入项目', 'id="reload" data-action="reload"')}
        </div><button id="play" class="btn outline" data-action="play">${icon('play', 16)}<span>试玩</span></button>
        <button id="save" class="btn primary" data-action="save">${icon('save')}<span>保存</span><kbd>Ctrl S</kbd></button></div>`;
}
function status() {
    const n = work.dirty.length,
        problems = ui.issues.length,
        busy = !ui.ready || ui.saving;
    const label = ui.saving
        ? '正在保存'
        : !ui.ready
          ? '未连接'
          : problems
            ? problems + ' 个问题'
            : n
              ? n + ' 张表待保存'
              : '已同步';
    $('#save-state').innerHTML = `<i></i><span>${label}</span>${icon('down', 13)}`;
    $('#save-state').className = problems ? 'error' : n ? 'pending' : '';
    $('#save-state').setAttribute('aria-label', label + '，查看更改记录');
    $('#save-state').disabled = busy;
    for (const direction of ['undo', 'redo']) {
        const handle = $('#' + direction);
        handle.disabled = busy || !work[direction].length;
        handle.title =
            (direction === 'undo' ? '撤销' : '重做') +
            ' ' +
            (work[direction].at(-1)?.label ?? '') +
            (direction === 'undo' ? ' · Ctrl Z' : ' · Ctrl Y');
    }
    $('#play').disabled = busy || !!problems;
    $('#play span').textContent = n ? '试玩草稿' : '试玩';
    $('#play').title = '用当前数据打开真实游戏，不写项目和存档';
    $('#save').disabled = busy || !n || !!problems;
    $('#save').title = '保存到项目 · Ctrl S';
    $('#reload').disabled = ui.saving;
    $('#quick-find').disabled = busy;
    if (ui.ready) $('#proofread').innerHTML = linksButton();
    $('#main').inert = busy;
    const warning = $('#warning');
    warning.hidden = !problems && !ui.storageError;
    if (!warning.hidden)
        warning.innerHTML = `${icon('alert')}<span>${esc(ui.issues.length ? problemText(ui.issues[0]) : '当前无法缓存草稿，请及时保存或导出。')}</span>${btn(ui.conflict ? '核对冲突' : '查看详情', 'review', 'right')}`;
    else warning.replaceChildren();
    document.title = `${n ? '• ' : ''}${pages[ui.page][0]} · The end 内容工坊`;
    for (const el of all('.workshop-nav a')) {
        const key = el.dataset.page;
        el.classList.toggle(
            'edited-page',
            work.dirty.some(
                (t) =>
                    t === key ||
                    (t === 'cards' && ['supplies', 'recipes', 'rewards'].includes(key)) ||
                    (t === 'encounters' && key === 'enemies')
            )
        );
    }
}
function render(reset = false) {
    if (!ui.ready) return;
    const scrolls = new Map(
        reset
            ? []
            : all('[data-scroll]').map((el) => [el.dataset.scroll, [el.scrollTop, el.scrollLeft]])
    );
    const active = document.activeElement;
    const binding = !reset && active?.dataset.bind;
    const main = $('#main');
    main.dataset.page = ui.page;
    main.classList.toggle('drawer', !!ui.drawer);
    main.setAttribute('aria-busy', 'false');
    sourceFor();
    preparePreview();
    main.innerHTML = pages[ui.page][2]();

    if (isCard()) refreshCards();
    for (const el of all('[data-scroll]')) {
        const pos = scrolls.get(el.dataset.scroll);
        if (pos) [el.scrollTop, el.scrollLeft] = pos;
    }
    if (ui.revealCard) {
        $('#card-list [aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
        ui.revealCard = false;
    }
    if (ui.showFormation) {
        $('.formation:last-child')?.scrollIntoView({ block: 'nearest' });
        ui.showFormation = false;
    }
    if (reset || ui.revealObject) {
        $('.object-row[aria-current=true]')?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
        });
        ui.revealObject = false;
    }
    setupValueFields();
    afterRender();
    if (binding)
        all('[data-bind]')
            .find((el) => el.dataset.bind === binding)
            ?.focus({ preventScroll: true });
    if (ui.focusNew) {
        const el = $('[data-field="name"]') ?? $('#main input[autofocus]');
        el?.focus();
        el?.select();
        ui.focusNew = false;
    }
    for (const el of all('.workshop-nav a')) {
        if (el.dataset.page === ui.page) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
    }
    for (const key of work.locked)
        for (const el of all(`[data-bind^="${key}."]`)) el.disabled = true;
    status();
}
function navigate(page, target = '', push = true) {
    if (!Object.hasOwn(pages, page) || !ui.ready || ui.saving) return;
    if ($('#modal').open) $('#modal').close();
    endGroup();
    ui.drawer = false;
    stopPreview();
    ui.page = page;
    if (!push && isCard() && !target)
        target = new URLSearchParams(location.search).get('card') ?? '';
    authorTarget(page, target);
    if (isCard()) {
        resetFilter();
        ui.preview = {};
        ui.tab = 'basic';
        ui.revealCard = true;
        const i = work.data.cards.cards.findIndex((c) => c.id === target);
        if (i !== -1) selectCard(i);
    } else if (page === 'enemies' && work.data.enemies.plans[target]) {
        ui.enemy = target;
        ui.enemyTab = 'active';
    } else if (page === 'chapter' && Object.hasOwn(work.data.chapter.nodes, target)) {
        ui.room = target;
        ui.chapterTab = 'rooms';
        ui.roomType = '';
        ui.roomFilter = '';
    } else if (page === 'chapter' && ['initial', 'routes'].includes(target)) ui.chapterTab = target;
    else if (page === 'rewards' && ['battle', 'supply', 'starter', 'rules'].includes(target)) {
        ui.pool = target;
        ui.rewardFilter = 'all';
        ui.rewardSearch = '';
    } else if (page === 'recipes' && target)
        ui.recipe = Math.max(
            0,
            work.data.cards.recipes.findIndex((r) => r.id === target)
        );
    else if (
        page === 'camp' &&
        ['entryTiers', 'relics', 'skills', 'tasks', 'dialogue'].includes(target)
    )
        ui.campTab = target;
    if (push && pageFromLocation() !== page) history.pushState(null, '', pathFor(page));
    render(true);
    if (!push) {
        const tab = new URLSearchParams(location.search).get('tab');
        if (tab) $('#main [data-tab-group] [data-key="' + CSS.escape(tab) + '"]')?.click();
    }
    $('.workshop-nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function updateLive(input) {
    refreshValueFields();
    if (authorRefresh(input)) return;
    if (isCard()) refreshCards(false);
    else if (ui.page === 'recipes') refreshRecipe();
    else if (ui.page === 'rewards') refreshRewards(input);
    else if (['enemies', 'encounters'].includes(ui.page)) refreshEnemies();
    else refreshWorld();
}
let timer,
    sequence = 0;
function verify() {
    clearTimeout(timer);
    const id = ++sequence;
    ui.issues = work.data.cards.cards
        .filter((c) => c.proposedId !== undefined)
        .map(
            (c) =>
                'cards.' +
                c.id +
                ' · ' +
                c.name +
                ' 的编号重复或无效。用小写字母开头，填写 2～48 位小写字母、数字、下划线或短横线。'
        );
    ui.conflict = false;
    status();
    if (!work.dirty.length || ui.issues.length) return;
    timer = setTimeout(async () => {
        try {
            await request('/api/validate', 'POST', { changes: changes() });
        } catch (error) {
            if (id !== sequence) return;
            ui.issues = error.issues ?? [error.message];
            ui.conflict = error.status === 409;
            if (!error.status) ui.issues = [];
            status();
        }
    }, 245);
}
async function load(recover = false) {
    clearTimeout(timer);
    sequence++;
    ui.saving = true;
    status();
    try {
        const [snapshot, info, paintings, craft, authoring] = await Promise.all([
            request('/api/workshop'),
            request('/api/status'),
            request('/shared/ui-art.json').catch(() => null),
            request('/shared/craft-art.json').catch(() => null),
            request('/api/authoring'),
        ]);
        const local = recover && cachedDraft();
        const selectedId = ui.ready && isCard() ? current()?.id : null;
        install(snapshot);
        ui.art = { paintings, craft };
        ui.authoring = authoring;
        ui.actorIds = info.actorIds;
        ui.gameBuilt = info.gameBuilt;
        ui.enemy = work.data.enemies.plans[ui.enemy]
            ? ui.enemy
            : Object.keys(work.data.enemies.plans)[0];
        ui.room = work.data.chapter.nodes[ui.room] ? ui.room : work.data.extraction.battleRooms[0];
        ui.card = Math.max(
            0,
            work.data.cards.cards.findIndex((c) => c.id === (selectedId ?? 'lab_anchor'))
        );
        ui.supply = work.data.cards.cards.findIndex((c) => c.role === 'supply');
        ui.saving = false;
        navigate(pageFromLocation(), selectedId ?? '', false);
        if (local?.changes) {
            const merged = reconcile(snapshot, local);
            if (merged.conflicts.length) mergeDialog(snapshot, merged);
            else {
                mutate('恢复未保存的草稿', () => {
                    work.data = merged.data;
                });
                if (work.dirty.length) {
                    notice('已恢复本标签页的草稿，可撤销。');
                    render();
                    verify();
                } else refreshDirty();
            }
        } else refreshDirty();
        if (!paintings || !craft) notice('部分插画图集暂时不可用，可重新载入。', true);
    } catch (error) {
        if (!ui.ready)
            $('#main').innerHTML =
                `<div class="empty"><h2>无法载入项目</h2><p>${esc(error.message)}</p>${btn('重试', 'reload', 'reload')}</div>`;
        else notice(error.message, true);
    } finally {
        ui.saving = false;
        status();
    }
}
async function save() {
    if (ui.saving || !work.dirty.length || ui.issues.length) return false;
    ui.saving = true;
    clearTimeout(timer);
    sequence++;
    status();
    try {
        const names = await saveChanges();
        notice('已保存 ' + names.map((k) => tables[k]).join('、') + '，已备份原文件。');
        render();
        return true;
    } catch (error) {
        ui.conflict = error.status === 409;
        if (error.status === 422 || ui.conflict) ui.issues = error.issues ?? [error.message];
        if (ui.conflict) await review();
        else notice(error.message, true);
        return false;
    } finally {
        ui.saving = false;
        status();
    }
}
async function play(enemy, hand) {
    if (!ui.ready || ui.saving || ui.issues.length) return;
    $('#play').disabled = true;
    try {
        const result = await request('/api/preview', 'POST', {
            changes: changes(),
            seed: ui.seed,
            enemy,
            hand,
        });
        ui.previewEnemy = enemy;
        ui.previewHand = hand;
        $('#play-seed').value = ui.seed;
        $('#play-label').textContent =
            (hand ? '试牌 · ' : '') +
            (enemy ? work.data.encounters.enemies[enemy].title + ' · 首战单怪 · ' : '') +
            (work.dirty.length ? '未保存草稿' : '已保存配置') +
            ' · 不写存档';
        $('#game-frame').src = result.url;
        if (!$('#game-dialog').open) $('#game-dialog').showModal();
    } catch (error) {
        if ($('#game-dialog').open) $('#game-dialog').close();
        notice(error.message, true);
    } finally {
        status();
    }
}
function historyStep(direction) {
    if (ui.saving) return;
    const label = travel(direction);
    if (!label) return;
    if (pageFromLocation() !== ui.page) history.replaceState(null, '', pathFor(ui.page));
    ui.revealCard = true;
    ui.drawer = false;
    render();
    verify();
    notice((direction === 'undo' ? '已撤销 ' : '已重做 ') + label);
}

let pendingMerge;
function mergeDialog(snapshot, merged) {
    pendingMerge = { snapshot, merged };
    const rows = merged.conflicts
        .map(
            ({ path, mine, disk }, i) => `<fieldset class="merge-row"><legend>${esc(path)}</legend>
        <label><input type="radio" name="merge-${i}" value="local"><span>当前草稿</span>${valueHtml(mine)}</label>
        <label><input type="radio" name="merge-${i}" value="disk"><span>项目文件</span>${valueHtml(disk)}</label>
    </fieldset>`
        )
        .join('');
    modal(
        '合并外部修改',
        `${note(rows ? '请为每个冲突选择要保留的值。其他改动会自动合并，确认后仍需保存。' : '两边改动了不同的字段。合并后可以检查草稿，再保存到项目。')}${rows}`,
        btn('导出草稿', 'download', 'download') +
            btn('合并到草稿', 'merge', 'check', '', 'primary'),
        'review-dialog'
    );
}
async function review() {
    if (ui.conflict) {
        const snapshot = await request('/api/workshop');
        return mergeDialog(snapshot, reconcile(snapshot));
    }
    const issues = ui.issues
        .map((msg) => {
            const dest = issueDestination(msg);
            return `<li title="${esc(msg)}">${esc(problemText(msg))}${dest ? link('前往', dest.page, dest.target) : ''}</li>`;
        })
        .join('');
    const groups = diffView(work.base, work.data, work.dirty);
    const backups = '<code>temp/card-editor-backups/</code>';
    const info = `<p class="hint">保存前自动备份到 ${backups}。试玩不会写入存档。修改物种、房间、卡牌或上限可能影响既有存档，发布前请重新构建。</p>`;
    modal(
        '更改记录',
        `${issues ? `<ul class="issue-list">${issues}</ul>` : ''}${linksButton()}${groups || '<p>所有更改均已保存。</p>'}${info}`,
        btn('备份', 'backups', 'clock') +
            btn('导入', 'import', 'external') +
            btn('导出', 'download', 'download') +
            btn('重新载入', 'reload', 'reload') +
            (groups ? btn('保存并试玩', 'save-play', 'play', '', 'primary', disabled(issues)) : ''),
        'review-dialog'
    );
}
function download() {
    const file = new Blob([JSON.stringify(work.data, null, 2) + '\n'], {
        type: 'application/json',
    });
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'the-end-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function find() {
    const { cards, encounters, chapter, camp } = work.data;
    const display = cardSearchValues();
    const entries = [
        ...Object.entries(pages).map(([page, [title, symbol]]) => ({
            title,
            symbol,
            page,
            group: '页面',
        })),
        ...cards.cards.map((c) => ({
            title: c.name,
            symbol: 'cards',
            card: c,
            key: c.id,
            page: c.role === 'supply' ? 'supplies' : 'cards',
            group: '卡牌',
            tags: [display(c).tag, display(c).summary, display(c).text].join(' '),
        })),
        ...Object.entries(encounters.enemies).map(([key, c]) => ({
            title: c.title,
            key,
            page: 'enemies',
            symbol: 'skull',
            group: '怪物',
        })),
        ...Object.entries(chapter.nodes).map(([key, c]) => ({
            title: c.title,
            key,
            page: 'chapter',
            symbol: 'map',
            group: '房间',
            tags: chapter.surfaceTitles[key],
        })),
        ...Object.entries(camp)
            .filter(([k]) => ['entryTiers', 'relics', 'skills', 'tasks'].includes(k))
            .flatMap(([key, rows]) =>
                Object.values(rows).map((c) => ({
                    title: c.name ?? c.title,
                    key,
                    page: 'camp',
                    symbol: 'camp',
                    group: '营地',
                }))
            ),
        ...cards.recipes.map((c) => ({
            title: c.id,
            key: c.id,
            page: 'recipes',
            symbol: 'recipes',
            group: '配方',
            tags: c.products.map((r) => cards.cards.find((v) => v.id === r.card)?.name).join(' '),
        })),
        ...numericSearch(),
        ...extraSearch(),
    ];
    const el = modal(
        '搜索内容',
        `<div class="quick-row"><label class="search">${icon('search')}<input autofocus type="search" id="find" placeholder="搜索卡牌、房间、文案、配色或参数…" autocomplete="off"></label>${item('close', '关闭搜索', 'data-close')}</div><div id="matches"></div>`,
        '',
        'find-dialog'
    );
    const input = $('#find', el);
    let pos = 0;
    function matches() {
        pos = 0;
        const q = input.value.toLowerCase().trim();
        const rows = entries
            .filter((row) =>
                [row.title, row.key, row.tags].some((s) => s?.toLowerCase().includes(q))
            )
            .slice(0, q ? 50 : Object.keys(pages).length);
        $('#matches').classList.toggle('page-links', !q);
        $('#matches').scrollTop = 0;
        $('#matches').innerHTML =
            rows
                .map(
                    (
                        { title, page, key, group, symbol, card },
                        i
                    ) => `<button class="match" data-goto="${page}" data-target="${esc(key)}" aria-selected="${i === 0}">
            ${card ? picture(card) : icon(symbol)}<b>${esc(title)}</b><code>${esc(key)}</code><span>${esc(group)}</span></button>`
                )
                .join('') || note('没有找到相关内容');
    }
    input.oninput = matches;
    input.onkeydown = (e) => {
        const list = all('.match', el);
        if (e.isComposing || !list.length) return;
        if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            list[pos].click();
            return;
        }
        if (
            !['ArrowUp', 'ArrowDown'].includes(e.key) &&
            !(input.value === '' && ['ArrowLeft', 'ArrowRight'].includes(e.key))
        )
            return;
        e.preventDefault();
        list[pos].setAttribute('aria-selected', 'false');
        const cols = $('#matches').classList.contains('page-links')
            ? getComputedStyle($('#matches')).gridTemplateColumns.split(' ').length
            : 1;
        const dir =
            e.key === 'ArrowDown'
                ? cols
                : e.key === 'ArrowUp'
                  ? -cols
                  : e.key === 'ArrowLeft'
                    ? -1
                    : 1;
        pos = (pos + list.length + dir) % list.length;
        list[pos].setAttribute('aria-selected', 'true');
        list[pos].scrollIntoView({ block: 'nearest' });
    };
    matches();
    input.focus();
}
function edit(input) {
    const path = input.dataset.bind;
    const value = linkedInput(path, controlValue(input));
    const label = input.getAttribute('aria-label') ?? '编辑配置';
    const structure = input.type === 'checkbox' || input.tagName === 'SELECT';
    mutate(
        label,
        () => {
            if (authorEdit(path, value, input)) return;
            if (isCard()) editCard(path, value);
            else if (ui.page === 'rewards') rewardEdit(path, value);
            else if (['enemies', 'encounters'].includes(ui.page)) enemyEdit(path, value);
            else if (['camp', 'chapter', 'extraction', 'limits'].includes(ui.page))
                worldEdit(path, value);
            else put(path, value);
        },
        structure ? null : path
    );
    if (structure) render();
    else {
        if (path.startsWith('enemies.formationHealth.') || path.startsWith('encounters.weights.')) {
            for (const peer of all('[data-bind]', $('#main')))
                if (peer !== input && peer.dataset.bind === path) {
                    peer.value = input.value;
                    peer.toggleAttribute('data-modified', at(path) !== at(path, work.base));
                }
        }
        input.toggleAttribute(
            'data-modified',
            !path.startsWith('@') && at(path) !== at(path, work.base)
        );
        updateLive(input);
    }
    verify();
}
function searchInput(el) {
    ui[el.dataset.search] = el.value;
    if (el.id === 'type-search') typeOptions();
    if (isCard()) refreshCards(false, true);
    else updateLive();
}
function handleInput(e) {
    if (ui.saving || !ui.ready || e.isComposing) return;
    const input = e.target;
    if (input.closest('dialog')) return;
    if (input.dataset.search) return searchInput(input);
    if (input.dataset.bind) edit(input);
}
document.addEventListener('input', handleInput);
document.addEventListener('compositionend', (e) => {
    if (e.target.isConnected) handleInput(e);
});
document.addEventListener('focusout', (e) => {
    if (e.target.dataset.bind) endGroup();
    if (e.target.id === 'type-search' && !e.relatedTarget?.closest('#type-options'))
        typeOptions('close');
});
document.addEventListener('pointerdown', (e) => {
    startLayoutDrag(e, () => {
        render();
        verify();
    });
    if (e.target.closest('#type-options')) e.preventDefault();
    if (!e.target.closest('.filter-group')) typeOptions('close');
});

async function click(e) {
    if (e.target.id === 'type-search') return typeOptions();
    const el = e.target.closest('button,a,[data-action],[data-goto]');
    if (!el) return;
    if (el.matches('a[data-page]')) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        navigate(el.dataset.page);
        return;
    }
    const dialog = $('#modal');
    const { action: act, key, goto, ui: setting, step } = el.dataset;
    if (el.hasAttribute('data-close')) return dialog.close();
    if (el.hasAttribute('data-confirm')) return dialog.close('yes');
    if (el.id === 'close-game') return $('#game-dialog').close();
    if (el.id === 'reload-game') {
        if (!$('#play-seed').reportValidity()) return;
        ui.seed = Number($('#play-seed').value);
        return play(ui.previewEnemy, ui.previewHand);
    }
    if (ui.saving) return;
    if (act === 'reload') {
        dialog.close();
        if (
            work.dirty.length &&
            !(await confirmAction(
                '重新载入项目？',
                '将放弃当前全部未保存更改。可先在更改记录中导出草稿。',
                '放弃并重新载入'
            ))
        )
            return;
        return load();
    }
    if (!ui.ready) return;
    if (goto) return navigate(goto, el.dataset.target);
    if (step) {
        const input = el.closest('.stepper').querySelector('input');
        if (input.disabled) return;
        if (Number(step) > 0) input.stepUp();
        else input.stepDown();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        endGroup();
        return;
    }
    if (setting) {
        if (setting === 'soundTab') stopPreview();
        ui[setting] = key;
        if (setting === 'pool') {
            ui.rewardSearch = '';
            ui.rewardFilter = 'all';
        }
        if (setting === 'scope') ui.revealCard = true;
        render();
        return;
    }
    if (!act) return;
    if (act.startsWith('auth-')) {
        if (await authorAction(act, key, el)) {
            render();
            verify();
        }
        return;
    }
    if (act === 'undo' || act === 'redo') return historyStep(act);
    if (act === 'play') return play();
    if (act === 'fight') return play(ui.enemy);
    if (act === 'try-card') {
        if (ui.issues.length) return review();
        return trialDialog();
    }
    if (act === 'trial') {
        const enemy = $('#trial-enemy').value,
            extra = all('[data-trial-card]').map((el) => el.value);
        ui.trials ??= {};
        ui.trials[current().id] = { enemy, extra };
        dialog.close();
        return play(enemy, [current().id, ...extra.filter(Boolean)]);
    }
    if (act === 'play-map') {
        ui.seed = ui.mapSeed;
        return play();
    }
    if (act === 'save') return save();
    if (act === 'find') return find();
    if (act === 'review') return review();
    if (act === 'backups') return backups();
    if (act === 'backup') {
        try {
            await inspectDraft(
                await request('/api/backups?batch=' + encodeURIComponent(key)),
                '载入备份'
            );
        } catch (error) {
            showImportFailure(error);
        }
        return;
    }
    if (act === 'import') return fileImport();
    if (act === 'apply-draft') {
        applyDraft();
        dialog.close();
        render();
        verify();
        notice('已载入草稿，项目文件尚未改变。');
        return;
    }
    if (act === 'proofread') return showLinks();
    if (act === 'values') return openValues(key);
    if (act === 'value-info') return focusValue(key, el.dataset.targetField, navigate, render);
    if (act === 'insert-value') return insertValue(key, render, verify);
    if (act === 'download') return download();
    if (act === 'save-play') {
        dialog.close();
        if (await save()) await play();
        return;
    }
    if (act === 'merge') {
        const { merged, snapshot } = pendingMerge;
        const chosen = all('.merge-row input:checked');
        if (chosen.length !== merged.conflicts.length) {
            const row = all('.merge-row').find((el) => !$('input:checked', el));
            row.querySelector('input').focus();
            return;
        }
        for (const [i, { path, disk }] of merged.conflicts.entries())
            if (chosen[i].value === 'disk') put(path, disk, merged.data);
        install(snapshot);
        mutate('合并外部修改', () => (work.data = merged.data));
        pendingMerge = null;
        dialog.close();
        refreshDirty();
        render();
        verify();
        return;
    }
    if (act === 'revert') {
        // Monster plans, keyed formations and the encounter list may need to roll back together.
        const related = key === 'enemies' ? 'encounters' : key === 'encounters' ? 'enemies' : null;
        const list = [key];
        if (related && work.dirty.includes(related)) {
            const test = { [related]: changes()[related] };
            try {
                await request('/api/validate', 'POST', { changes: test });
            } catch (error) {
                if (error.status !== 422) throw error;
                dialog.close();
                if (
                    !(await confirmAction(
                        '同时还原怪物与遭遇？',
                        '仅还原所选表后，关联数据无法通过校验。两张表可一起还原，其他更改保留。',
                        '一起还原'
                    ))
                )
                    return;
                list.push(related);
            }
        }
        mutate('还原' + tables[key], () => {
            for (const name of list) work.data[name] = copy(work.base[name]);
        });
        dialog.close();
        ui.preview = {};
        render();
        verify();
        return;
    }
    if (act === 'open-list' || act === 'close-list') {
        ui.drawer = act === 'open-list';
        $('#main').classList.toggle('drawer', ui.drawer);
        if (ui.drawer) $('#search')?.focus();
        return;
    }
    if (act === 'sample') {
        const card = work.data.cards.cards.find((c) => c.id === key);
        if (card) {
            navigate(card.role === 'supply' ? 'supplies' : 'cards', key);
            ui.preview = { rarity: el.dataset.grade };
            refreshCards();
        }
        return;
    }
    const handler = isCard()
        ? cardAction
        : ui.page === 'recipes'
          ? recipeAction
          : ui.page === 'rewards'
            ? rewardAction
            : ['enemies', 'encounters'].includes(ui.page)
              ? enemyAction
              : worldAction;
    const result = await handler(act, key, el);
    if (result) {
        ui.revealObject = [
            'create-entry',
            'create-enemy',
            'add-recipe',
            'recipe',
            'room',
            'enemy',
        ].includes(act);
        render();
        verify();
    }
}
document.addEventListener('click', (e) =>
    click(e).catch((error) => {
        console.error(error);
        notice(error.message, true);
    })
);
document.addEventListener('keydown', (e) => {
    if (e.isComposing || !ui.ready || ui.saving || $('dialog[open]')) return;
    const cmd = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.target.matches('g[data-goto]') && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        navigate(e.target.dataset.goto, e.target.dataset.target);
        return;
    }
    if (cmd && ['s', 'z', 'y', 'k'].includes(key)) {
        e.preventDefault();
        if (key === 'k') find();
        else if (key === 's') {
            if (ui.issues.length) void review();
            else void save();
        } else historyStep(key === 'y' || e.shiftKey ? 'redo' : 'undo');
        return;
    }
    if (e.target.id === 'type-search') {
        if (e.key === 'Escape') {
            typeOptions('close');
            e.preventDefault();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            typeOptions(e.key === 'ArrowDown' ? 1 : -1);
        }
        if (e.key === 'Enter' && !$('#type-options').hidden)
            $(
                '#type-options [aria-selected="true"],#type-options:not(:has([aria-selected="true"])) button:first-child'
            )?.click();
        return;
    }
    if (e.target.id === 'search' && e.key === 'Enter') {
        e.preventDefault();
        $('#card-list .card-row')?.click();
        return;
    }
    if (e.target.id === 'search' && e.key === 'ArrowDown') {
        e.preventDefault();
        $('#card-list .card-row')?.focus();
        return;
    }
    if (e.target.matches('.card-row') && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        (e.key === 'ArrowDown'
            ? e.target.nextElementSibling
            : e.target.previousElementSibling
        )?.focus();
        return;
    }
    if (e.key === 'Escape' && ui.drawer) {
        ui.drawer = false;
        $('#main').classList.remove('drawer');
    }
    if (!e.target.closest('input,textarea,select') && !cmd && isCard()) {
        if (e.key === '/') {
            e.preventDefault();
            $('#search')?.focus();
        }
        if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            $(
                '[data-action="cycle"][data-key="' + (e.key === 'ArrowLeft' ? -1 : 1) + '"]'
            )?.click();
        }
    }
});
$('#modal').addEventListener('click', (e) => {
    if (e.target === $('#modal') && e.target.getBoundingClientRect().top > e.clientY)
        e.target.close();
});
$('#game-dialog').addEventListener('close', () => ($('#game-frame').src = 'about:blank'));
window.addEventListener('beforeunload', (e) => {
    if (work.dirty.length) {
        e.preventDefault();
        e.returnValue = '';
    }
});
window.addEventListener('popstate', () => navigate(pageFromLocation(), '', false));
chrome();
void load(true);
