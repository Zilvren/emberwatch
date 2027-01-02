'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { files, appearanceFiles } = require('../config-paths.cjs');
const root = path.resolve(__dirname, '../..');
const config = path.join(root, 'assets/config');

// One declaration drives discovery, navigation, the snapshot, validation and session injection.
// The first page is a focused editor. Every editable field also has a path in the inspector.
const definitions = {
    'four-suit-cards': [
        '编号卡牌与升级',
        '职业',
        'profession',
        '按卡号维护原画、牌效和所属职业，普通与升级版归属一致。',
    ],
    'suit-expedition': ['探索与奖励', '职业', 'journey'],
    'starting-relics': ['出生遗物', '职业', 'journey'],
    'suit-enemies': ['怪物与遭遇', '职业', 'bestiary'],
    'suit-traits': ['怪物机制', '职业', 'bestiary'],
    'previous-encounters': [
        '旧战斗兼容记录', '工程', 'config',
        '仅供已开战的旧存档继续结算及旧版指纹识别。新战斗使用怪物与遭遇、怪物机制。', true,
    ],
    'previous-warrior-cards': [
        '战士旧档牌效', '工程', 'config',
        '用于接续旧存档中已持有或已展示的牌。', true,
    ],
    camp: ['入场、技能、任务与商店', '世界', 'camp'],
    extraction: ['地图生成', '世界', 'extraction'],
    chapter: [
        '章节与房间',
        '世界',
        'chapter',
        '角色生命、初始物资、休息恢复和怪物由职业配置覆盖。',
    ],
    rewards: [
        '奖励与物资',
        '世界',
        'rewards',
        '魔术师的罕见战斗牌概率取自探索参数。战士使用战斗牌稀有度表。',
    ],
    limits: ['战斗与背包上限', '世界', 'limits'],
    cards: [
        '自定义卡牌与物资',
        '职业',
        'cards',
        '每张牌可选所属职业。初始发放、战斗奖励和物资投放都会按归属筛选。',
    ],
    texts: ['文案与原生标签', '文案', 'texts'],
    'camp-presentation': ['营地与选人', '场景', 'config'],
    terrace: ['星辉高台与战场分区', '场景', 'config'],
    'shoulder-composition': ['战斗构图', '场景', 'config'],
    'shoulder-lighting': ['战斗受光', '场景', 'config'],
    'battle-breeze': ['战场风动', '场景', 'config'],
    'battle-hud': ['战斗界面', '表现', 'config'],
    'starting-relic-art': ['固有遗物图集', '表现', 'config'],
    theme: ['界面主题', '表现', 'theme'],
    motion: ['动效与交互', '表现', 'motion'],
    sound: ['声音', '表现', 'sound'],
    artwork: ['资源映射', '表现', 'artwork'],
    'card-atlases': [
        '卡图与分隔纹',
        '资源',
        'config',
        '格位按卡号关联，修改烘焙参数还需重新制作图集。',
    ],
    'actor-atlases': ['角色与怪物图集', '资源', 'config'],
    'meadow-blooms': [
        '漫山遍野花簇取样', '资源', 'config',
        '按原画分离的花簇裁区和坐标。换画后重新取样，风速和摆幅在动效与交互的卡牌奖励中调整。', true,
    ],
    'title-dust': [
        '行者桌案光尘取样', '资源', 'config',
        '按原画像素标定的光尘位置、色彩和轮廓。换画后重新取样，漂移参数在动效的初始界面中调整。', true,
    ],
    'media-directories': [
        '媒体资源目录',
        '资源',
        'config',
        '仅允许项目中已存在且具备相应资源的目录。',
    ],
    enemies: ['历史行动记录', '工程', 'config', '仅用于历史数据校验，不参与当前战斗。', true],
    encounters: ['历史编组记录', '工程', 'config', '仅用于历史数据校验，不参与当前遭遇。', true],
    'classic-v1': [
        '旧存档外观快照',
        '工程',
        'config',
        '发行时的兼容快照，修改会破坏旧档校验。',
        true,
    ],
    'bundled-tables': [
        '原生加载路径',
        '工程',
        'config',
        '与 Pink 资源路径和加载代码配套，迁移资源时同步更新。',
        true,
    ],
};
const paired = new Map(
    Object.entries(appearanceFiles).map(([k, f]) => [path.basename(f, '.json'), k])
);
const relative = (file) => path.relative(root, file).split(path.sep).join('/');
function inventory(dir = config) {
    const list = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, e.name);
        if (e.isDirectory()) list.push(...inventory(file));
        else if (e.isFile() && e.name.endsWith('.json')) list.push(file);
    }
    return list;
}
function registry() {
    const paths = { ...files },
        extra = new Set(),
        issues = [];
    for (const file of inventory()) {
        const key = path.basename(file, '.json');
        if (paired.has(key) && file === appearanceFiles[paired.get(key)]) continue;
        if (
            !/^[a-z][a-z0-9-]*$/.test(key) ||
            key === 'constructor' ||
            (paths[key] && paths[key] !== file)
        )
            throw new Error('配置名称重复或无效 ' + relative(file));
        paths[key] = file;
        if (!Object.hasOwn(definitions, key)) {
            extra.add(key);
            issues.push('新增配置尚未登记用途、校验和试玩入口 ' + relative(file));
        }
    }
    for (const file of inventory(path.join(root, 'assets/resources/data')))
        if (!Object.values(paths).includes(file))
            issues.push('动态数据尚未接入工坊 ' + relative(file));
    for (const name of Object.keys(definitions))
        if (!paths[name] || !fs.existsSync(paths[name])) issues.push('工坊配置缺少源文件 ' + name);
    const metadata = {};
    for (const name of [...Object.keys(definitions), ...extra]) {
        if (!paths[name]) continue;
        const [title, group, page, note = '', locked = false] = definitions[name] ?? [
            name,
            '待登记',
            'config',
            '已发现新数据，登记校验和试玩方式后才能写入。',
            true,
        ];
        metadata[name] = {
            title,
            group,
            page,
            note,
            locked,
            sources: [paths[name], appearanceFiles[name]].filter(Boolean).map(relative),
        };
    }
    return { paths, metadata, issues };
}
function projectResources(existing, options, isolated, registry) {
    const resources = { ...existing };
    for (const [key, file] of Object.entries(registry.paths)) {
        if (resources[key]) {
            if (registry.metadata[key].locked)
                resources[key] = { ...resources[key], readOnly: true };
            continue;
        }
        const custom =
            options.files?.[key] ??
            (options.suitDirectory && require('../config-paths.cjs').suitNames.includes(key)
                ? path.join(options.suitDirectory, key + '.json')
                : null);
        resources[key] = {
            file: custom ?? file,
            indent: 4,
            readOnly: registry.metadata[key].locked || (isolated && !custom),
        };
    }
    return resources;
}
module.exports = { registry, projectResources, relative, root, inventory };
