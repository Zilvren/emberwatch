import { upgradeEncounters } from './encounter-data.mjs';
import { upgradeWording } from './auto-links.mjs';
import { work, ui, tables, request, changes, mutate, differences, copy, upgradeScavenging, upgradeSupplyRates } from './workshop.js';
import { esc, icon, btn, note, modal, disabled } from './forms.js';
import { grades, supplyGrades } from './faces.js';

const fields = {
    cards: '卡牌',
    recipes: '配方',
    count: '数量',
    materials: '材料',
    products: '产物',
    name: '名称',
    title: '名称',
    id: '编号',
    tag: '分类',
    cost: '费用',
    text: '说明',
    summary: '简述',
    weight: '重量',
    supplyValue: '兑换价值',
    fixedReward: '固定奖励',
    initialCount: '旧版初始数量',
    synthesisOnly: '合成专用',
    canSynthesize: '可作材料',
    starter: '起手',
    discoveryPool: '战斗奖励池',
    rarity: '稀有度',
    rewardWeight: '奖励权重',
    reward: '投放',
    oncePerBattle: '每场限用',
    art: '备用插画',
    artKey: '指定插画',
    color: '标识色',
    weaponSlots: '武器槽',
    effect: '效果',
    type: '类型',
    role: '身份',
    labyrinth: '迷宫',
    amount: '数值',
    hits: '段数',
    block: '格挡',
    rule: '规则',
    rage: '蓄势',
    damage: '伤害',
    threshold: '门槛',
    extraDraw: '追加抽牌',
    equippedStrength: '装备力量',
    bonus: '加成',
    bonusWhen: '触发条件',
    fist: '拳法',
    generatedCards: '生成牌',
    attack: '普攻',
    strongAttack: '重击',
    hp: '生命',
    actions: '动作',
    loopStart: '循环起点',
    override: '覆盖',
    formationHealth: '编组生命',
    rewardSupplies: '物资点奖励',
    rewardChoices: '战后候选数',
    actorId: '战斗形象',
    early: '前期',
    late: '后期',
    elite: '精英',
    boss: '首领',
    earlyThreshold: '前期场数',
    relics: '遗物',
    relicChest: '遗物宝箱',
    relicSheet: '宝箱图集',
    skills: '技能',
    tasks: '任务',
    departure: '出发整备',
    price: '单价',
    secondSlotCost: '第二栏解锁费用',
    thirdSlotCost: '第三栏解锁费用',
    openingBlock: '开场格挡',
    openingDraw: '起手多抽',
    requires: '前置技能',
    stamina: '体力',
    instruction: '目标',
    initialSupplies: '初始物资',
    initialDay: '初始天数',
    initialHealth: '初始生命',
    maxHealth: '生命上限',
    surfaceTitles: '地表名',
    restoreHealth: '恢复生命',
    companions: '同行',
    supplies: '物资',
    enemyId: '怪物',
    routes: '路线',
    routeDescriptions: '路线说明',
    fixedNodeId: '起点',
    icon: '图标',
    config: '生成',
    totalNodes: '节点总数',
    bossDegreeMax: '首领最多分支',
    bossDegreeMin: '首领最少分支',
    campfireBudget: '营火预算',
    extraRiftCount: '额外裂隙',
    rooms: '节点房间',
    battleRooms: '战斗房间',
    grades: '稀有度',
    foil: '出闪率',
    depth: '深度',
    spareParts: '备用物资',
    synthesisBoost: '材料倍率',
    battle: '战斗',
    supply: '物资',
    combat: '战斗',
    inventory: '库存',
    drawPerTurn: '每回合抽牌',
    handLimit: '手牌上限',
    maxStamina: '体力上限',
    calmLimit: '镇静上限',
    maxCalmLimit: '最大镇静上限',
    calmPerTurn: '每回合镇静',
    bloodErosionPercent: '蚀血比例',
    rageLimit: '蓄势上限',
    ragePerAttack: '每次攻击蓄势',
    coverBlock: '掩护门槛',
    comboChoices: '连击候选数',
    fistRecovery: '换气回复',
    temporaryFistRecovery: '临时换气回复',
    drawOnDeferLimit: '暂缓抽牌上限',
    bagCapacity: '背包',
    safeBoxCapacity: '安全箱',
    ...grades,
    red: supplyGrades.red,
};
function names() {
    const data = [work.base, work.data];
    return Object.fromEntries(
        data.flatMap(({ cards, chapter, camp, encounters, extraction }) => [
            ...cards.cards.map((c) => [c.id, c.name]),
            ...camp.skills.map((s) => [s.id, s.name]),
            ...[
                encounters.enemies,
                chapter.nodes,
                camp.relics,
                extraction.relicChest.items,
                camp.tasks,
            ].flatMap((obj) => Object.entries(obj).map(([id, c]) => [id, c.title ?? c.name])),
            ...cards.recipes.map((r) => [
                r.id,
                cards.cards.find((c) => c.id === r.products[0]?.card)?.name ?? r.id,
            ]),
        ])
    );
}
function label(path, lookup) {
    const parts = path.split('.');
    const items = parts.map((v, i) => {
        if (!i && ['plans', 'enemies', 'nodes', 'cards'].includes(v)) return '';
        if (parts[i - 1] === 'formationHealth')
            return v
                .split('+')
                .map((id) => lookup[id] ?? id)
                .join(' + ');
        if (parts[i - 1] === 'grades') return fields[v] ?? v;
        if (i > 1 && parts[0] === 'grades' && parts[1] === 'supply')
            return supplyGrades[v] ?? { low: '低危区', high: '高危区', core: '首领奖励', foil: '出闪率' }[v] ?? v;
        if (i && /^\d+$/.test(v))
            return parts[0] === 'grades' ? (v === '0' ? '浅层' : '深层') : '#' + (Number(v) + 1);
        if (
            i &&
            [
                'cards',
                'plans',
                'enemies',
                'nodes',
                'departure',
                'skills',
                'tasks',
                'recipes',
                'starter',
                'relics',
                'surfaceTitles',
            ].includes(parts[i - 1])
        )
            return lookup[v] ?? v;
        return fields[v] ?? v;
    });
    return items.filter(Boolean).join(' · ') || path;
}
export function valueHtml(v, lookup = {}) {
    if (v === undefined) return '<em>无</em>';
    if (typeof v === 'boolean') return v ? '是' : '否';
    if (Array.isArray(v)) return v.map((k) => valueHtml(k, lookup)).join('、') || '空';
    if (typeof v === 'object' && v) return esc(v.name ?? v.title ?? v.id ?? JSON.stringify(v));
    if (typeof v === 'string' && Object.hasOwn(lookup, v)) return esc(lookup[v]);
    return esc(v === '' ? '空文本' : (v ?? '待填写'));
}
export function diffView(base, data, keys, canRevert = true) {
    const lookup = names();
    return keys
        .map((key) => {
            const rows = differences(
                base[key],
                data[key],
                key === 'four-suit-cards' ? '职业牌' : ''
            );
            if (!rows.length) return '';
            return `<section class="diff"><div class="section-head"><h3>${tables[key]} <small>${key}.json · ${rows.length} 项</small></h3>
            ${canRevert ? btn('还原此表', 'revert', 'undo', key) : ''}</div>
            ${rows
                .map(({ path, from, to }) => {
                    if (
                        path === 'labyrinth.discoveryPool' &&
                        Array.isArray(from) &&
                        Array.isArray(to)
                    ) {
                        const added = to.filter((id) => !from.includes(id)),
                            removed = from.filter((id) => !to.includes(id));
                        if (added.length || removed.length)
                            return `<div class="diff-row"><span>战斗奖励池</span><del>${removed.length ? '移出 ' + valueHtml(removed, lookup) : '—'}</del>${icon('arrow', 14)}<ins>${added.length ? '加入 ' + valueHtml(added, lookup) : '—'}</ins></div>`;
                    }
                    const refs =
                        /artKey|art$|generated|actorId|enemyId|companions|routes|battleRooms|rooms|fixedReward|requires|^late|^early|^elite|^boss|rarity/.test(
                            path
                        );
                    const values = refs ? { ...lookup, ...supplyGrades, ...grades } : {};
                    const display = (v) =>
                        path.endsWith('loopStart') && typeof v === 'number'
                            ? '第 ' + (v + 1) + ' 步'
                            : valueHtml(v, values);
                    const tag =
                        key === 'four-suit-cards'
                            ? path.replace(/^职业牌\.(\d+)/, (_, i) => {
                                  const row = data[key][Number(i)];
                                  return row ? row.code + ' ' + row.name : i;
                              })
                            : label(path, lookup);
                    return `<div class="diff-row"><span title="${esc(path)}">${esc(tag)}</span><del>${display(from)}</del>${icon('arrow', 14)}<ins>${display(to)}</ins></div>`;
                })
                .join('')}</section>`;
        })
        .join('');
}

let pending;
export async function backups() {
    const batches = await request('/api/backups');
    const rows = batches
        .map(
            ({ names, time, id }) => `<div class="backup-row">
        <div><strong>${esc(new Date(time).toLocaleString('zh-CN', { hour12: false }))}</strong>
        <small>${names.map((n) => esc(tables[n])).join(' · ')}</small></div>
        ${btn('查看差异', 'backup', 'compare', id)}</div>`
        )
        .join('');
    modal(
        '项目备份',
        note('按保存时间查看上一个版本。载入时只修改草稿，保存后才会替换项目文件。') +
            (rows || note('还没有备份。首次保存时自动创建。')),
        btn('返回更改记录', 'review', 'left'),
        'review-dialog'
    );
}
export async function inspectDraft(input, title) {
    if (
        !input ||
        Array.isArray(input) ||
        typeof input !== 'object' ||
        !Object.keys(input).length ||
        Object.keys(input).some((key) => !Object.hasOwn(tables, key))
    )
        throw new Error('请使用本工坊导出的数据表。');
    const previousEncounters=upgradeEncounters(input,work.data);
    upgradeScavenging(input);
    upgradeWording(input, work.data);
    if (input.camp?.entryTiers) {
        delete input.camp.entryTiers;
        delete input.camp.autoEntry;
        for (const row of Object.values(input.camp.relics ?? {})) delete row.initialStock;
    }
    for (const [id, row] of Object.entries(input.extraction?.relicChest?.items ?? {})) {
        if (work.data.extraction.relicChest.items[id])
            row.price ??= work.data.extraction.relicChest.items[id].price;
    }
    // A pre-chest draft cannot express temporary relics or their artwork bindings.
    if ([2, 3].includes(input.extraction?.version) && input.extraction.config) {
        if (input.extraction.version === 2 && !input.extraction.relicChest)
            input.extraction.relicChest = copy(work.data.extraction.relicChest);
        input.extraction.config.chestPercent ??= work.data.extraction.config.chestPercent;
        input.extraction.config.relicChestPercent ??= work.data.extraction.config.relicChestPercent;
        input.extraction.version = work.data.extraction.version;
    }
    if (input.artwork?.relicFrames) {
        for (const id of Object.keys(work.data.extraction.relicChest.items))
            input.artwork.relicFrames[id] ??= work.data.artwork.relicFrames[id];
    }
    // Older drafts could move the card while aiming. Targeted faces now stay in their slots.
    if (input.motion?.cards) delete input.motion.cards.aimFollow;
    if (input.motion?.title) {
        delete input.motion.title.warmMotes;
        delete input.motion.title.coolMotes;
    }
    if (input['battle-hud']?.magician) {
        delete input['battle-hud'].magician.barGap;
        delete input['battle-hud'].magician.rowGap;
        delete input['battle-hud'].magician.handGap;
        delete input['battle-hud'].magician.suitGap;
        const marks = input['battle-hud'].magician;
        if (!Object.hasOwn(marks, 'openLight') && marks.columns === 8)
            marks.columns = work.data['battle-hud'].magician.columns;
    }
    const legacySupply = upgradeSupplyRates(input);
    // Old exports have no weapon cadence/charging controls. Preserve these for matching weapons.
    if (
        input.limits?.combat &&
        !Object.hasOwn(input.limits.combat, 'weaponCapacity') &&
        Array.isArray(input.cards?.cards)
    ) {
        const byId = new Map(work.data.cards.cards.map((card) => [card.id, card]));
        for (const card of input.cards.cards) {
            const prev = byId.get(card?.id);
            if (prev?.effect?.type !== 'equip' || card.effect?.type !== 'equip') continue;
            for (const key of ['rageWeapon', 'generateEvery'])
                if (Object.hasOwn(prev, key) && !Object.hasOwn(card, key)) card[key] = prev[key];
        }
    }
    // A legacy eight-table export / backup should not erase additions it could not express.
    for (const path of [
        'theme.pages',
        'theme.curtains',
        'artwork.curtainAtlas',
        'artwork.curtainShapes',
        'artwork.controls',
        'artwork.relicFrames',
        'motion.cards.dragThreshold',
        'motion.dye',
        'motion.intent',
        'motion.status.tearDuration',
        'motion.status.tearDrift',
        'motion.status.tearDrop',
        'motion.turnBanner',
        'motion.title',
        'motion.title.mistSpeed',
        'motion.title.mistStrength',
        'motion.title.twinkleRate',
        'motion.title.twinkleStrength',
        'motion.title.wallTravel',
        'motion.title.sillTravel',
        'title-dust',
        'motion.victory',
        'motion.defeat',
        'theme.layers.Defeat',
        'theme.layers.CardDye',
        'texts.groups.Defeat',
        'texts.groups.TitleScreen',
        'texts.groups.SaveRepository',
        'texts.groups.CardBrowserPage',
        'theme.layers.Victory',
        'texts.groups.Victory',
        'theme.layers.TurnBanner',
        'texts.groups.TurnBanner',
        'battle-hud.frames.sword',
        'shoulder-lighting.magician',
        'battle-hud.magician',
        'battle-hud.magician.badges',
        'battle-hud.magician.fullGlowResource',
        'battle-hud.magician.fullGlowCell',
        'battle-hud.magician.buttonOffset',
        'battle-hud.magician.dieSize',
        'battle-hud.magician.openSize',
        'battle-hud.magician.openLight',
        'battle-hud.magician.dragThreshold',
        'battle-hud.magician.dragRadius',
        'battle-hud.magician.returnDelay',
        'battle-hud.magician.foldSeconds',
        'battle-hud.magician.settleSeconds',
        'battle-hud.magician.rollSeconds',
        'battle-hud.magician.rollHeight',
        'battle-hud.magician.glowRiseSeconds',
        'battle-hud.vitals.statusRowGap',
        'motion.cards.dragLift',
        'motion.cards.dragPlayRise',
        'motion.cards.dragTilt',
        'motion.cards.dragInertia',
        'motion.cards.dragRebound',
        'motion.cards.dragReturnTime',
        'motion.cards.aimLift',
        'motion.cards.stockThreshold',
        'motion.cards.stockLift',
        'chapter.undergroundTitle',
        'camp-presentation.warrior',
        'starting-relics.warrior',
        'theme.warriorLayout',
        'cards.labyrinth.warriorExtras',
        'camp.departure',
        'camp.dialogue',
        'camp.shelfSize',
        'camp.relics.keeper_watch.freeSkill',
        'limits.combat.weaponCapacity',
        'limits.finishers',
        'limits.fist',
        'limits.warnings',
        'limits.returnSeconds',
        'rewards.supplyChoices',
        'rewards.guaranteeFinisher',
        'rewards.stockFallback',
        'rewards.battleMinimum',
        'encounters.initialSteps',
        'encounters.weights',
        'extraction.placement',
        'terrace.relicSheet',
        'terrace.forest',
        'terrace.ambience',
        'terrace.ambience.trees',
        'terrace.landmarks.size.relicChest',
        'extraction.legacy',
    ]) {
        const keys = path.split('.'),
            leaf = keys.pop();
        const target = keys.reduce((v, k) => v?.[k], input);
        const current = keys.reduce((v, k) => v?.[k], work.data);
        if (target && typeof target === 'object' && !Object.hasOwn(target, leaf))
            target[leaf] = copy(current[leaf]);
    }
    const keys = Object.keys(input).filter((key) => !work.locked.includes(key));
    for (const key of Object.keys(input))
        if (
            work.locked.includes(key) &&
            JSON.stringify(input[key]) !== JSON.stringify(work.data[key])
        )
            throw new Error(tables[key] + ' 只读，不能用导入文件覆盖。');
    const batch = changes();
    for (const key of keys) batch[key] = { catalog: input[key], revision: work.revisions[key] };
    const canonical = await request('/api/inspect', 'POST', { changes: batch });
    const data = { ...work.data };
    for (const key of keys) data[key] = canonical[key].catalog;
    const diff = diffView(work.data, data, keys, false);
    pending = { keys, data };
    modal(
        title,
        (legacySupply ? note('物资每组权重不再适用，保留当前单张概率。') : '') +
        (previousEncounters?note('旧版怪物仅迁移可用的属性、行动及编组编辑。旧能力参数与描述不再适用，保留新版机制。请核对差异后载入。'):'')+
        note('对比当前草稿与将要载入的内容。载入后仍可撤销。') + (diff || note('内容与草稿一致。')),
        btn('取消', 'review') +
            btn('载入草稿', 'apply-draft', 'check', '', 'primary', disabled(!diff)),
        'review-dialog'
    );
}
export function applyDraft() {
    if (!pending) return;
    mutate('载入草稿', () => {
        for (const key of pending.keys) work.data[key] = copy(pending.data[key]);
    });
    pending = null;
    ui.preview = {};
}
export function fileImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
        const [file] = input.files;
        if (!file) return;
        try {
            if (file.size > 1024 * 1024) throw new Error('请选择 1 MB 以内的工坊数据。');
            await inspectDraft(
                JSON.parse((await file.text()).replace(/^\uFEFF/, '')),
                '导入工坊数据'
            );
        } catch (error) {
            showImportFailure(error);
        }
    };
    input.click();
}
export function showImportFailure(error) {
    modal(
        '无法载入这份数据',
        note('当前草稿与项目文件均未改变。') + `<p>${esc(error.message)}</p>`,
        btn('返回更改记录', 'review', 'left')
    );
}

export function issueDestination(message) {
    const path = message.split(' ')[0],
        [table, key, id] = path.split('.');
    if (table === 'texts') return { page: 'texts', target: path.slice(6) };
    if (
        table === 'limits' ||
        table === 'motion' ||
        table === 'sound' ||
        table === 'extraction' ||
        table === 'theme'
    )
        return { page: table, target: path };
    if (table === 'cards') {
        const card = work.data.cards.cards.find(
            (c) => c.id === key || message.startsWith('cards · ' + c.name + '：')
        );
        if (card) return { page: card.role === 'supply' ? 'supplies' : 'cards', target: card.id };
        return { page: 'profession' };
    }
    if (table === 'enemies' || table === 'encounters') return null;
    if (table === 'chapter') {
        if (key === 'nodes' || key === 'surfaceTitles') return { page: 'chapter', target: id };
        if (message.includes('route')) return null;
        return { page: 'chapter', target: 'initial' };
    }
    if (table === 'camp') return { page: 'camp', target: key };
    if (table === 'rewards') return { page: 'rewards', target: 'rules' };
    if (table === 'four-suit-cards') return { page: 'profession', target: key };
    if (
        (table === 'suit-enemies' && key === 'enemies') ||
        (table === 'suit-traits' && key === 'traits')
    )
        return { page: 'bestiary', target: id };
    if (table === 'suit-enemies' && key==='formations')return {page:'lineups',target:'pairs'};
    if (table === 'suit-traits'&&key==='phaseTurns')return {page:'lineups',target:path};
    if (table === 'suit-enemies') return { page: 'lineups', target: key==='deepHealthBonus'?path:key };
    if (table === 'suit-expedition') return { page: 'journey', target: path };
    if (Object.hasOwn(tables, table)) return { page: 'config', target: path };
    return null;
}
export function problemText(msg) {
    const [path, ...parts] = msg.split(' · ');
    const key = path.split('.')[0];
    if (!Object.hasOwn(tables, key)) return msg;
    const labelText = path === key ? '' : label(path.slice(key.length + 1), names());
    return [tables[key], labelText, parts.join(' · ') || '请检查取值与引用']
        .filter(Boolean)
        .join(' · ');
}
