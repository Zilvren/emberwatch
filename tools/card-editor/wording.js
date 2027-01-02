import { interfaceValues as ruleValues } from '/shared/interface-text.js';
import { renderText, textIssues } from '/shared/rule-text.js';
import { example } from './word-examples.js';
import { work, ui, at, currentPath } from './workshop.js';
import {
    $,
    esc,
    icon,
    btn,
    heading,
    selected,
    tabs,
    search,
    textField,
    optionList,
    note,
    link,
    empty,
} from './forms.js';

const titles = {
    SuitCombat: '魔术师卡牌机制',
    CardText: '卡牌数值说明',
    WorldText: '营地效果条件',
    GameSession: '新局与继续',
    SaveRepository: '进度保存与恢复',
    RunSaveCodec: '存档兼容提示',
    LabyrinthEnemies: '怪物行动名称',
    FistCards: '临时拳牌标签',
    SurvivalGame: '探索进度',
    CardCatalog: '卡牌效果说明',
    GateCamp: '营地限制',
    ExplorationQueries: '区域与门锁',
    CombatRules: '战斗提示',
    ExplorationRules: '探索提示',
    ExtractionMapState: '移动与撤离',
    FistCombat: '拳法连击',
    InventoryRules: '物资整理',
    RewardRules: '奖励领取',
    ShelterRules: '营地结算',
    SynthesisRules: '合成提示',
    GameDirector: '过场与浮字',
    GameRenderer: '战斗与休息点',
    CampfireMenu: '营火休整',
    BattlePileModel: '牌堆名称',
    BattlePilePanel: '牌堆查看',
    CardPresentation: '卡面操作',
    CardReader: '卡牌详情',
    CardViewModel: '卡面与词条',
    HandPresentation: '手牌提示',
    InventoryGrid: '牌组筛选与排序',
    InventoryRowPresentation: '出战牌组',
    InventoryViewModel: '安全箱提示',
    RewardChoice: '领取按钮',
    RewardScreenPresenter: '奖励页面',
    RewardSelection: '选择卡牌',
    SelectableCard: '候选卡面',
    SupplyBagPanel: '背包与安全箱',
    ExtractionMapViewModel: '门锁悬停说明',
    MapPointPresentation: '旧地图地点',
    ParchmentOnionMap: '迷宫图例与操作',
    RouteMap: '路线概览',
    RouteMapModel: '路线地点',
    CampRelicShop: '遗物商店',
    CampSkillTree: '技能树',
    CampTaskJournal: '任务日志',
    CampViewModel: '任务状态',
    CampWarehouse: '营地仓库',
    EnemyIntent: '敌人意图',
    TurnBanner: '回合交替',
    Victory: '卡牌奖励',
    Defeat: '战败结算',
    CardBrowserPage: '全屏看牌',
    BattleVitals: '生命、护盾与状态',
    EntrySelection: '出发选项',
    PopupPresenter: '帮助与确认',
    RecipePanel: '配方页',
    RecipePanelModel: '配方分类',
    ShelterSummaryModel: '返营摘要',
    StatusBarModel: '状态栏',
    TideBattleLayout: '战斗站位',
    camp: '门前营地',
    'camp-keeper': '守门人商店',
    'camp-journal': '任务日志',
    'camp-skills': '技能树',
    'camp-warehouse': '仓库',
    battle: '战斗',
    rest: '休息点',
    map: '地图',
    shelter: '返营',
    settings: '设置',
    recipes: '配方',
    'supply-bag': '物资背包',
    'camp-station': '柜台',
    'battle-pile': '牌堆',
    entry: '出发',
    help: '生存手册',
    hud: '状态栏',
    inventory: '行囊',
    defeat: '失败过场',
};
const basePath = () => 'texts.' + ui.wordingTab + '.' + ui.textGroup + '.' + ui.textKey;
const tokens = (line) => [...(line || '').matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();
const groupLabel = (group) => titles[group] ?? group;
const activeGroups = tab => Object.fromEntries(Object.entries(work.data.texts[tab])
    .filter(([group])=>currentPath('texts.'+tab+'.'+group)));
function entries(tab) {
    return Object.entries(activeGroups(tab)).flatMap(([group, rows]) =>
        Object.entries(rows).map(([key, text]) => ({
            group,
            key,
            text,
            original: work.base.texts[tab][group][key],
            path: tab + '.' + group + '.' + key,
        }))
    );
}
export function searchWording() {
    return ['groups', 'labels'].flatMap((tab) =>
        entries(tab).map((r) => ({
            title: r.text.trim().slice(0, 36),
            key: r.path,
            group: groupLabel(r.group),
            page: 'texts',
            symbol: 'ink',
            tags: r.text + ' ' + groupLabel(r.group),
        }))
    );
}
export function chooseText(key) {
    if (!key) return;
    const [tab, group, id] = key.split('.');
    if (work.data.texts[tab]?.[group]?.[id] === undefined) return;
    Object.assign(ui, {
        wordingTab: tab,
        textGroup: group,
        textKey: id,
        textCategory: '',
        textFilter: '',
        textChanged: false,
        samples: {},
    });
}
function matches() {
    const query = ui.textFilter.trim().toLowerCase();
    return entries(ui.wordingTab).filter(
        (r) =>
            (!ui.textCategory || ui.textCategory === r.group) &&
            (!ui.textChanged || r.text !== r.original) &&
            [r.key, r.text, r.original, groupLabel(r.group)].some((s) =>
                s.toLowerCase().includes(query)
            )
    );
}
function list() {
    const rows = matches();
    return (
        `<div class="word-total">${rows.length} 条文案</div>` +
        (rows
            .map(
                (
                    r
                ) => `<button data-action="auth-pick-text" data-key="${esc(r.path)}" class="word-row" ${selected(r.key === ui.textKey && r.group === ui.textGroup)}>
    <small>${esc(groupLabel(r.group))}${r.text !== r.original ? '<i class="edited"></i>' : ''}</small>
    <b>${esc(r.text.trim() || '未填写')}</b></button>`
            )
            .join('') || empty('没有找到文案', btn('清空筛选', 'auth-clear-words')))
    );
}
function preview() {
    const path = basePath(),
        line = at(path),
        before = at(path, work.base);
    const fields = ruleValues(work.data);
    const values = tokens(before).map((token, i) => ui.samples?.[token] || example(i));
    const result = renderText(line, fields, values);
    const bad =
        !line.trim() ||
        tokens(line).join('|') !== tokens(before).join('|') ||
        textIssues(line, fields, ui.wordingTab === 'groups').length > 0;
    return `<div class="word-sample ${bad ? 'bad' : ''}"><span>${icon(bad ? 'alert' : 'eye')}${bad ? '缺少文字或替换标记不匹配' : '显示示例'}</span><p>${esc(result)}</p></div>`;
}
export function wordingPage() {
    const data = activeGroups(ui.wordingTab);
    if (!data[ui.textGroup]?.hasOwnProperty(ui.textKey)) {
        ui.textCategory = '';
        ui.textFilter = '';
        ui.textChanged = false;
        ui.textGroup = Object.keys(data)[0];
        ui.textKey = Object.keys(data[ui.textGroup])[0];
        ui.samples = {};
    }
    const p = basePath(),
        original = at(p, work.base),
        slots = tokens(original);
    return `<div class="collection-page">
    <header class="collection-tools">${heading(
        'ink',
        '文案库',
        '',
        tabs(
            'wordingTab',
            [
                ['groups', '游戏文案'],
                ['labels', '原生标签'],
            ],
            'segmented'
        ) + link('守门人对话', 'camp', 'dialogue')
    )}</header>
    <div class="word-grid">
    <aside class="word-menu">
        <div class="word-filter">${search('textFilter', '搜索内容、用途或字段', 'id="text-search"')}
            <div class="inline"><select data-search="textCategory" aria-label="文案分组">${optionList([['', '所有分组'], ...Object.keys(data).map((k) => [k, groupLabel(k)])], ui.textCategory ?? '')}</select>
            <button data-action="auth-text-dirty" aria-pressed="${!!ui.textChanged}" class="btn subtle">已改</button></div>
        </div>
        <div id="word-list" data-scroll="words-${ui.wordingTab}">${list()}</div>
    </aside>
    <section class="scroll-page" data-scroll="entry-${esc(ui.textKey)}"><div class="word-content">
        <div class="section-head"><h2>${esc(groupLabel(ui.textGroup))}</h2>${btn('恢复已保存', 'auth-reset-value', 'undo', p)}</div>
        <code>${esc(ui.textGroup + ' / ' + ui.textKey)}</code>
        <div id="live-text">${preview()}</div>
        <div class="sheet stack">${textField('显示文字', p, { rows: Math.min(10, Math.max(3, Math.ceil(original.length / 28) + 1)), max: Math.max(500, original.length * 3), attrs: 'id="text-body"', meta: slots.length ? '保留位置标记' : '' })}
            ${
                slots.length
                    ? `<div class="sample-fields">${slots.map((k, i) => `<label><b>${k}</b><input data-sample="${k}" aria-label="示例 ${k}" placeholder="${esc(example(i))}" value="${esc(ui.samples?.[k])}"></label>`).join('')}</div>
            ${note('示例优先读取当前草稿。「运行时」代表本局实际值。可以输入临时示例，清空后恢复自动预览。')}`
                    : note(
                          ui.wordingTab === 'labels'
                              ? '保留原生布局和按钮命令。名称过长时，请在游戏中检查可读性。'
                              : '仅修改文字。改变游戏数值请前往对应的数据页。'
                      )
            }
            <div class="original"><small>已保存的文字</small><p>${esc(original)}</p></div>
        </div>
    </div></section>
    </div></div>`;
}
export function refreshText(input) {
    if (!input || input.dataset.search) $('#word-list').innerHTML = list();
    else if (input.dataset.bind) {
        $('#live-text').innerHTML = preview();
        const active = $('.word-row[aria-current=true] b');
        if (active) active.textContent = input.value || '未填写';
        const marker = $('.word-row[aria-current=true] small');
        if (marker)
            marker.innerHTML =
                esc(groupLabel(ui.textGroup)) +
                (at(basePath()) === at(basePath(), work.base) ? '' : '<i class="edited"></i>');
    }
}
document.addEventListener('input', (e) => {
    if (!e.target.dataset.sample) return;
    ui.samples ??= {};
    ui.samples[e.target.dataset.sample] = e.target.value;
    $('#live-text').innerHTML = preview();
});
export function wordAction(act, key) {
    if (act === 'auth-pick-text') {
        const [, group, id] = key.split('.');
        ui.textGroup = group;
        ui.textKey = id;
        ui.samples = {};
    } else if (act === 'auth-text-dirty') ui.textChanged = !ui.textChanged;
    else if (act === 'auth-clear-words') {
        ui.textChanged = false;
        ui.textFilter = '';
        ui.textCategory = '';
    } else return false;
    return true;
}
