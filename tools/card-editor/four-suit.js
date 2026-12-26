'use strict';

const $ = (id) => document.getElementById(id);
const modes = { cards: 'four-suit-cards', enemies: 'suit-enemies', journey: 'suit-expedition' };
const labels = {
    cost: '体力',
    damage: '伤害',
    hits: '段数',
    block: '格挡',
    draw: '抽牌',
    boost: '强化数值',
    bonus: '额外收益',
    next: '下回合收益',
    weak: '虚弱',
    vulnerable: '易伤',
    dye: '染牌张数',
    energy: '回复体力',
    chips: '筹码收入',
    stake: '定额下注',
    odds: '单色返还倍率',
    dualOdds: '双色返还倍率',
    debt: '预支还款',
    hp: '生命值',
    supplies: '物资奖励',
    startingHealth: '主角生命上限',
    initialSupplies: '初始物资',
    recovery: '营火恢复',
    emergencyStamina: '紧急档体力',
    lowEntryBonus: '低投入档额外体力',
    lowBonusInterval: '额外体力间隔',
    vulnerablePercent: '易伤后伤害百分比',
    rareOffer: '金牌出现率',
    bossRareChance: '首领战金牌出现率',
    shell: '薄壳',
    armor: '护甲',
    armorCap: '护甲上限',
    reduction: '减伤',
    bite: '补咬',
    blast: '爆炸',
    reward: '收益',
    penalty: '追加伤害',
    barDamage: '撞闩追加伤害',
    barCap: '每回合撞闩次数',
    strength: '力量',
    strengthCap: '力量上限',
    echoDamage: '回声追击',
    guards: '格挡次数',
    shave: '削减格挡',
    gaps: '裂缝',
    nails: '钉子数量',
    marks: '标记数',
    pounce: '追击',
    shot: '射击',
    earlyHit: '提前攻击',
    followUp: '追击值',
    fee: '额外体力',
    turns: '回合数',
    position: '位置',
    slot: '手牌位置',
    locks: '锁环数',
    threshold: '触发阈值',
    length: '记忆张数',
    armorPercent: '护甲转化比例',
    spike: '地刺伤害',
    leftSlot: '左刺位置',
    rightSlot: '右刺位置',
    weightCap: '砝码上限',
    smelt: '熔铸需求',
    blockPerEcho: '回声所需格挡',
    tunedBlock: '调音后格挡',
    echoCap: '回声上限',
    occupiedCap: '封格上限',
    start: '起点',
    size: '格数',
    damageGoal: '攻击目标',
    blockGoal: '格挡目标',
    bonusCap: '加伤上限',
    limit: '次数上限',
};
const ranks = { basic: '基础', common: '白', rare: '蓝', scarce: '金' };
const types = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const tiers = { s: '普通', e: '精英', b: '首领' };
const symbols = ['♠', '♦', '♣', '♥'];
const illustrations = new Map();
const symbol = (code) =>
    code === 'B1' || code === 'B2'
        ? '无花色'
        : code === 'B3'
          ? '♠'
          : code === 'B4'
            ? '♣'
            : symbols[Math.floor((Number(code) - 1) / 18)];
const clone = (value) => JSON.parse(JSON.stringify(value));
let original,
    draft,
    items = [],
    current,
    mode = 'cards',
    busy = false;

function cell(tag, value) {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
}
async function request(endpoint, method = 'GET', data) {
    const response = await fetch('/api/four-suit' + endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
        cache: 'no-store',
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.error || '没有收到工坊回应');
    return value;
}
function changes() {
    const changed = {};
    for (const key of Object.keys(draft ?? {})) {
        if (JSON.stringify(draft[key].catalog) !== JSON.stringify(original[key].catalog))
            changed[key] = draft[key];
    }
    return changed;
}
function changed(item) {
    return item.groups.some((g) => JSON.stringify(g.before) !== JSON.stringify(g.values));
}
function updateStatus() {
    const n = Object.keys(changes()).length;
    $('state').textContent = busy ? '处理中…' : n ? n + ' 张数据表有修改' : '与项目一致';
    $('save').disabled = busy || !n || Object.values(draft).some((x) => x.readOnly);
    $('reset').disabled = busy || !changed(current);
    $('preview').disabled = busy;
    for (const el of $('list').children)
        el.classList.toggle('active-change', changed(items[Number(el.dataset.i)]));
}
function group(key, index) {
    const take = (src) => {
        const data = src[key].catalog;
        return key === modes.enemies
            ? data.enemies[index]
            : key === 'suit-traits'
              ? data.traits[index]
              : key === modes.cards
                ? data[index]
                : data;
    };
    return { values: take(draft), before: take(original) };
}
function selectMode(key, index = 0) {
    mode = key;
    $('search').value = '';
    $('suit').hidden = key !== 'cards';
    $('suit').value = '';
    $('type').hidden = $('search').hidden = key === 'journey';
    const categories = key === 'cards' ? types : tiers;
    $('type').replaceChildren(
        new Option('全部类型', ''),
        ...Object.entries(categories).map(([k, v]) => new Option(v, k))
    );
    document
        .querySelectorAll('nav button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === key)));
    const table = draft[modes[key]].catalog;
    if (key === 'cards')
        items = table.map((x, i) => ({
            id: x.code,
            name: x.name,
            type: x.type,
            rank: ranks[x.rarity],
            suit: x.suit === null ? '无花色' : x.suit ?? symbol(x.code),
            groups: [group(modes.cards, i)],
        }));
    else if (key === 'enemies')
        items = Object.entries(table.enemies).map(([id, x]) => ({
            id,
            name: x.title,
            type: id[0],
            groups: [group(modes.enemies, id), group('suit-traits', id)],
        }));
    else items = [{ id: '旅程', name: '主角与探索', groups: [group(modes.journey)] }];
    select(items[index] ?? items[0]);
    $('list').scrollTop = 0;
}
function list() {
    const needle = $('search').value.toLocaleLowerCase().trim();
    const type = $('type').value,
        suit = $('suit').value;
    $('list').replaceChildren();
    items.forEach((item, i) => {
        if (type && item.type !== type) return;
        if (suit && item.suit !== suit) return;
        if (!(item.id + ' ' + item.name).toLocaleLowerCase().includes(needle)) return;
        const row = document.createElement('button');
        row.dataset.i = i;
        if (item === current) row.setAttribute('aria-current', 'true');
        row.classList.toggle('active-change', changed(item));
        const pip = cell('b', item.suit || '');
        pip.dataset.symbol = item.suit || '';
        if (mode === 'journey') row.append(cell('span', item.name));
        else
            row.append(
                cell('em', item.id.toUpperCase()),
                pip,
                cell('span', item.name),
                cell('small', item.rank ? item.rank + ' · ' + types[item.type] : tiers[item.type])
            );
        row.onclick = () => select(item);
        $('list').append(row);
    });
    if (!$('list').children.length) $('list').append(cell('p', '没有匹配项'));
}
function info() {
    const first = current.groups[0].values;
    const text = $('text');
    text.replaceChildren();
    function line(title, string) {
        const p = cell('p', '');
        p.append(cell('strong', title), cell('span', string));
        text.append(p);
    }
    const format = (template, values, side) =>
        template.replace(/\{(\w+)\}/g, (_, k) => {
            const n = values[k];
            return String(Array.isArray(n) ? n[side] : n);
        });
    if (mode === 'cards') {
        const cost = [first.cost].flat();
        line('普通', cost[0] + ' 费  ·  ' + format(first.text, first, 0));
        line(
            '升级',
            (cost[1] ?? cost[0]) + ' 费  ·  ' + format(first.upText ?? first.text, first, 1)
        );
    } else if (mode === 'enemies') {
        const trait = current.groups[1].values;
        line('招式', first.cycle.map((v) => (Array.isArray(v) ? v.join(' × ') : v)).join('  →  '));
        line('机制', format(trait.rule, trait, 0));
    } else {
        line('牌组', '5 张无花色打击、5 张无花色防御、顺风一击和起手拨骰。');
        line('奖励', '72 张奖励牌，其中 39 张有花色、33 张无花色。金牌出现率按低危至核心区插值，0.1 表示 10%。');
    }
}
function fields() {
    $('fields').replaceChildren();
    for (const { values, before } of current.groups) {
        for (const [key, v] of Object.entries(values)) {
            if (
                key === 'starter' ||
                key === 'version' ||
                !(Array.isArray(v) || typeof v === 'number')
            )
                continue;
            const add = (rowTitle, obj, prior, indexes, fieldTitles) => {
                const label = document.createElement('label');
                if (indexes.length === 1) label.className = 'single';
                const title = cell('span', rowTitle);
                title.append(cell('small', fieldTitles.join('  /  ')));
                label.append(title);
                indexes.forEach((i, j) => {
                    const input = document.createElement('input');
                    const rate = key === 'rareOffer' || key === 'bossRareChance';
                    input.type = 'number';
                    input.min = rate || mode === 'cards' ? 0 : 1;
                    input.max = rate ? 1 : 10000;
                    input.step = rate ? '.01' : 1;
                    input.required = true;
                    input.value = obj[i];
                    input.setAttribute('aria-label', rowTitle + ' ' + fieldTitles[j]);
                    input.classList.toggle('changed', obj[i] !== prior[i]);
                    input.oninput = () => {
                        obj[i] = input.validity.valid ? input.valueAsNumber : null;
                        input.classList.toggle('changed', obj[i] !== prior[i]);
                        info();
                        updateStatus();
                        $('message').textContent = '';
                    };
                    label.append(input);
                });
                $('fields').append(label);
            };
            if (key === 'cycle')
                v.forEach((step, i) => {
                    const label = '第 ' + (i + 1) + ' 招';
                    if (Array.isArray(step))
                        add(label, step, before.cycle[i], [0, 1], ['每段伤害', '段数']);
                    else add(label, v, before.cycle, [i], ['伤害']);
                });
            else if (Array.isArray(v))
                add(
                    labels[key] || key,
                    v,
                    before[key],
                    [0, 1],
                    key === 'rareOffer' ? ['起始值', '终点值'] : ['普通', '升级']
                );
            else
                add(
                    labels[key] || key,
                    values,
                    before,
                    [key],
                    [mode === 'cards' ? '普通和升级共用' : key]
                );
        }
    }
}
function select(item) {
    current = item;
    $('message').textContent = '';
    $('name').textContent = item.name;
    $('meta').textContent =
        mode === 'cards'
            ? [item.id, item.suit, types[item.type], item.rank].join('  ·  ')
            : mode === 'enemies'
              ? item.id.toUpperCase() + '  ·  ' + tiers[item.type]
              : '四面骰  /  探索参数';
    $('loadout').hidden = mode !== 'cards';
    const art = $('art');
    art.className = mode === 'cards' ? 'card' : '';
    if (mode === 'cards') {
        const { name, grid: n, slot } = illustrations.get(item.id);
        art.style.backgroundImage = 'url("/art/four-suit/' + name + '.png")';
        art.style.backgroundSize = 100 * n + '% ' + 100 * n + '%';
        art.style.backgroundPosition =
            ((slot % n) * 100) / (n - 1) + '% ' + (Math.floor(slot / n) * 100) / (n - 1) + '%';
    } else {
        art.style.background = 'center / cover url("/art/four-suit/camp.png")';
        if (mode === 'enemies') $('enemy').value = item.id;
    }
    list();
    info();
    fields();
    updateStatus();
}
function setup(tables) {
    original = tables;
    draft = clone(tables);
    const last = $('enemy').value;
    $('enemy').replaceChildren(
        ...Object.entries(tables[modes.enemies].catalog.enemies).map(
            ([id, e]) => new Option(id.toUpperCase() + '  ' + e.title, id)
        )
    );
    $('enemy').value = last || 's03';
    selectMode(mode, items.indexOf(current));
}
// An explicit null suit is valid. Only a previously numeric field can be an empty input.
function missingNumber(original, value) {
    if (typeof original === 'number') return !Number.isFinite(value);
    return original !== null && typeof original === 'object' &&
        Object.keys(original).some(key => missingNumber(original[key], value?.[key]));
}
async function apply(save) {
    if (busy) return;
    if (!save && (!$('seed').validity.valid || !Number.isSafeInteger($('seed').valueAsNumber))) {
        $('message').textContent = '请填写 1 到 4294967295 之间的整数种子。';
        return;
    }
    if (Object.entries(changes()).some(([key, row]) => missingNumber(original[key].catalog, row.catalog))) {
        $('message').textContent = '先补齐标红的数字，再试打或保存。';
        return;
    }
    busy = true;
    updateStatus();
    $('message').textContent = '';
    const main = document.querySelector('main');
    main.inert = true;
    try {
        if (save) {
            const next = await request('', 'PUT', changes());
            setup(next);
            $('message').textContent = '本地数据和备份已保存。下一次导出将使用这些数值。';
        } else {
            const code = current.id.toLowerCase();
            const suffix = code === 'b1' ? '_s' : code === 'b2' ? '_d' : '';
            const kind =
                mode === 'cards' && $('print').value !== 'normal'
                    ? 'suit_' + code + suffix + ($('print').value === 'plus' ? '_plus' : '')
                    : undefined;
            const { url } = await request('/preview', 'POST', {
                changes: changes(),
                seed: $('seed').valueAsNumber,
                enemy: $('enemy').value,
                card: kind,
            });
            $('test-title').textContent =
                '无存档试打  ·  ' +
                $('enemy').selectedOptions[0].text +
                '  ·  种子 ' +
                $('seed').value;
            document.querySelector('iframe').src = url;
            $('trial').showModal();
        }
    } catch (e) {
        $('message').textContent = e.message;
    } finally {
        main.inert = false;
        busy = false;
        updateStatus();
    }
}
$('search').oninput = $('type').onchange = $('suit').onchange = list;
$('reset').onclick = () => {
    for (const { values, before } of current.groups) Object.assign(values, clone(before));
    select(current);
};
$('save').onclick = () => {
    $('changed').textContent = '将更新 ' + Object.keys(changes()).join('、') + '。';
    $('confirm').showModal();
};
$('cancel').onclick = () => $('confirm').close();
$('write').onclick = () => {
    $('confirm').close();
    apply(true);
};
$('preview').onclick = () => apply(false);
$('close').onclick = () => $('trial').close();
$('trial').onclose = () => {
    document.querySelector('iframe').src = 'about:blank';
};
document
    .querySelectorAll('nav button')
    .forEach((b) => (b.onclick = () => selectMode(b.dataset.mode)));
window.addEventListener('beforeunload', (event) => {
    if (Object.keys(changes()).length) {
        event.preventDefault();
        event.returnValue = true;
    }
});
Promise.all([request(''), fetch('/shared/card-atlases.json').then(r => r.json())])
    .then(([tables, { paintings }]) => {
        for (const { name, grid, codes } of paintings.sheets)
            codes.forEach((code, slot) => illustrations.set(code, { name, grid, slot }));
        setup(tables);
    })
    .catch((e) => {
        $('state').textContent = e.message;
    });
