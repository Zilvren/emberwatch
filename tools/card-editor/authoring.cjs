// Author-facing numeric controls. Use one set of ranges for HTTP, CLI and the browser.
const fs = require('node:fs');
const path = require('node:path');
const project = path.resolve(__dirname, '../..');
const { isDeepStrictEqual } = require('node:util');
const { files } = require('../config-paths.cjs');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const textContract = read(files.texts);
const themeContract = read(files.theme);
const artworkContract = read(files.artwork);
const parameters = {};
function group(base, fields) {
    for (const [key, [label, min, max, step = 1, unit = '']] of Object.entries(fields))
        parameters[base + '.' + key] = { label, min, max, step, unit };
}
const seconds = (label, max = 3, min = 0) => [label, min, max, 0.01, '秒'];
const volume = (label) => [label, 0, 1, 0.001];
group('motion.cards', {
    dragThreshold: ['手牌起拖距离', 1, 48, 1, 'px'],
    dragLift: ['非指向牌拖动上移', 0, 120, 1, 'px'],
    dragTilt: ['非指向牌最大倾角', 0, 18, 0.5, '°'],
    dragInertia: ['非指向牌惯性偏移', 0, 16, 1, 'px'],
    dragRebound: ['非指向牌急停回摆', 0, 30, 1, '%'],
    dragReturnTime: seconds('非指向牌取消归位', 0.5),
    aimLift: ['瞄准额外上移', 0, 90, 1, 'px'],
    stockThreshold: ['物资起拖距离', 1, 48, 1, 'px'],
    stockLift: ['物资拖动上移', 0, 80, 1, 'px'],
    tooltipDelay: seconds('说明框延时', 6),
    tooltipCount: ['最多说明框', 1, 6],
    tooltipWidth: ['说明框宽度', 180, 440, 1, 'px'],
    anchorGap: ['卡面间距', 0, 48, 1, 'px'],
    boxGap: ['说明框间距', 0, 36, 1, 'px'],
    spacing: ['手牌间距', -40, 48, 1, 'px'],
    fanCurve: ['弧度高度', 0, 80, 1, 'px'],
    fanAngle: ['扇形角度', 0, 18, 0.5, '°'],
    handPadding: ['手牌边距', 6, 18, 1, 'px'],
    handHeight: ['手牌区高度', 240, 320, 1, 'px'],
    handSingleScale: ['单张手牌缩放', 0.8, 1.2, 0.01, '倍'],
    handFullScale: ['满手缩放', 0.6, 1, 0.01, '倍'],
    handSinkRatio: ['手牌固定下沉比例', 0, 0.32, 0.001],
    handReadOffset: ['收拢牌面文字区上移', 0, 80, 1, 'px'],
    handMinTextRatio: ['密集手牌最小文字区宽度', 0.68, 0.84, 0.01],
    hoverLift: ['展开后底部留白', 0, 110, 1, 'px'],
    hoverScale: ['悬停缩放', 1, 1.6, 0.01, '倍'],
    hoverTime: seconds('悬停过渡', 1),
});
group('motion.flight', {
    drawSpacing: ['抽牌间隔', 0, 0.5, 0.001, '秒'],
    drawTime: seconds('抽牌飞行', 3, 0.03),
    reflowTime: seconds('补位时间', 2, 0.01),
    discardSpacing: ['弃牌间隔', 0, 0.5, 0.001, '秒'],
    discardTime: seconds('弃牌飞行', 3, 0.03),
    vanishTime: seconds('临时牌消散', 2, 0.01),
    reshuffleLead: seconds('洗牌后等待', 2),
    reshuffleTime: seconds('洗牌光束', 2, 0.02),
    reshuffleGap: ['光束间隔', 0, 0.5, 0.001, '秒'],
    drawReveal: ['抽牌显形进度', 0, 0.95, 0.01],
    discardHide: ['弃牌消失进度', 0.05, 1, 0.01],
    drawLift: ['抽牌弧高', 0, 360, 1, 'px'],
    discardLift: ['弃牌弧高', 0, 360, 1, 'px'],
    drawArc: ['抽牌弧顶横向位置', 0.05, 0.95, 0.01],
    discardArc: ['弃牌弧顶横向位置', 0.05, 0.95, 0.01],
    turnAngle: ['飞行倾角', -90, 90, 1, '°'],
});
group('motion.resolve', {
    enter: seconds('入场', 2, 0.01),
    hold: seconds('停留', 3, 0.01),
    discard: seconds('飞入弃牌堆', 2, 0.01),
    equip: seconds('装备离场', 2, 0.01),
    exhaust: seconds('消耗离场', 2, 0.01),
    quick: seconds('连续出牌离场', 1, 0.01),
    centerY: ['展示中心高度', -120, 160, 1, 'px'],
    scale: ['展示缩放', 0.6, 1.7, 0.01, '倍'],
});
group('motion.camera', {
    zoom: ['初始倍率', 0.6, 3, 0.01, '倍'],
    zoomMax: ['最大倍率', 1, 4, 0.01, '倍'],
    wheelStep: ['滚轮步长', 0.01, 0.75, 0.01],
    buttonStep: ['按钮步长', 0.01, 1, 0.01],
    zoomSpeed: ['缩放速度', 0.1, 12, 0.1, '倍/秒'],
    panSpeed: ['移动速度', 50, 5000, 10, 'px/s'],
    dragThreshold: ['拖拽阈值', 1, 40, 1, 'px'],
    bossBias: ['向首领偏移比例', 0, 0.85, 0.01],
});
group('motion.vitals', {
    hitGap: ['逐击间隔', 0.06, 0.5, 0.005, '秒'],
    comboLimit: ['连击展开时长上限', 0.2, 1.5, 0.005, '秒'],
    flashTime: ['命中亮色时长', 0.02, 0.3, 0.005, '秒'],
    trailHold: ['残影停留', 0, 0.5, 0.005, '秒'],
    trailTime: ['残影收回', 0.05, 0.8, 0.005, '秒'],
    recoilTime: ['血条回弹时长', 0.04, 0.35, 0.005, '秒'],
    recoil: ['普通命中位移', 0, 8, 0.1, 'px'],
    lastRecoil: ['末击位移', 0, 10, 0.1, 'px'],
    shatterTime: ['碎盾消散时长', 0.06, 0.5, 0.005, '秒'],
    shatterSpread: ['碎盾散开倍率', 0, 1.7, 0.05],
});
group('motion.status', {
    gain: ['获得状态时长', 0.06, 0.75, 0.01, '秒'],
    stack: ['叠加与减层时长', 0.06, 0.75, 0.01, '秒'],
    slide: ['换位时长', 0.04, 0.5, 0.01, '秒'],
    exit: ['消失时长', 0.06, 0.6, 0.01, '秒'],
    rise: ['进退位移', 0, 8, 0.5, 'px'],
    scale: ['出现时图标放大比例', 0, 0.42, 0.01],
    digit: ['层数放大比例', 0, 0.6, 0.01],
    trigger: ['生效时长', 0.08, 0.65, 0.01, '秒'],
    triggerScale: ['生效时缩放幅度', 0, 0.48, 0.01],
    triggerRise: ['生效时位移', 0, 9, 0.5, 'px'],
    split: ['易伤裂盾张开距离', 0, 5, 0.1, 'px'],
    angle: ['虚弱断剑摆角', 0, 28, 1, '°'],
});
group('motion.strike', {
    width: ['刀光中段宽度', 2, 24, 0.5, 'px'],
    span: ['刀身长度倍率', 0.5, 1.3, 0.01],
    reach: ['刀尖到达时间', 0.01, 0.1, 0.001, '秒'],
    tailStart: ['尾锋起收时间', 0.01, 0.15, 0.001, '秒'],
    glint: ['亮芯掠过用时', 0.02, 0.3, 0.001, '秒'],
    life: ['刀光总时长', 0.07, 0.42, 0.001, '秒'],
    riseAngle: ['上挑基准角度', 35, 65, 1, '°'],
    fallAngle: ['下劈基准角度', 35, 65, 1, '°'],
    angleRange: ['倾角变化幅度', 8, 24, 1, '°'],
    centerRadius: ['刀刃中心活动半径比例', 0.02, 0.12, 0.001],
    minSize: ['小目标基准尺寸下限', 80, 180, 1, 'px'],
    maxSize: ['大目标基准尺寸上限', 160, 260, 1, 'px'],
});
group('motion.numbers', {
    number: ['普通伤害字号', 24, 56, 1, 'px'],
    finisher: ['连击末击字号', 24, 60, 1, 'px'],
    guard: ['抵挡提示字号', 18, 36, 1, 'px'],
    ink: ['文字描边宽度', 0, 4, 0.1, 'px'],
    normalX: ['普通命中横移', -100, 130, 1, 'px'],
    normalY: ['普通命中上移', -60, 100, 1, 'px'],
    firstX: ['第一行横移', -100, 130, 1, 'px'],
    firstY: ['第一行上移', -60, 100, 1, 'px'],
    secondX: ['第二行横移', -100, 130, 1, 'px'],
    secondY: ['第二行上移', -60, 100, 1, 'px'],
    thirdX: ['追击横移', -100, 130, 1, 'px'],
    thirdY: ['追击上移', -90, 100, 1, 'px'],
    heroX: ['主角受击横移', -100, 130, 1, 'px'],
    heroY: ['主角受击上移', -60, 140, 1, 'px'],
    margin: ['屏幕两侧留距', 40, 150, 1, 'px'],
    rise: ['上浮距离', 0, 60, 1, 'px'],
    drift: ['上浮横移', -30, 30, 1, 'px'],
    lastDrift: ['末击上浮横移', -30, 30, 1, 'px'],
    pop: ['初显放大比例', 0, 0.3, 0.005],
    inTime: ['放大用时', 0.01, 0.2, 0.001, '秒'],
    settle: ['恢复原大时刻', 0.02, 0.4, 0.001, '秒'],
    still: ['开始淡出时刻', 0.05, 0.8, 0.001, '秒'],
    life: ['显示总时长', 0.1, 1.5, 0.001, '秒'],
});
group('motion.feedback', {
    toast: seconds('短提示停留', 10, 0.1),
    defeatFadeIn: seconds('战败幕布淡入', 4, 0.01),
    captionIn: seconds('文字淡入', 4, 0.01),
    hold: seconds('战败文字停留', 8, 0.1),
    captionOut: seconds('文字淡出', 4, 0.01),
    defeatFadeOut: seconds('幕布淡出', 4, 0.01),
});
group('sound.campfire', { volume: volume('营火音量'), fadeIn: seconds('营火淡入', 10) });
group('sound.mix', {
    exploration: volume('探索配乐'),
    battle: volume('战斗配乐'),
    moth: volume('入场提示'),
    crossfade: seconds('交叉淡化', 6),
    cueWindow: seconds('入场音效等待上限', 3, 0.01),
    cardWindow: seconds('翻牌音效等待上限', 2, 0.01),
    runFade: volume('连续播放保留音量'),
    pitchJitter: ['音高随机幅度', 0, 0.25, 0.005],
    runLength: ['连续计数周期', 1, 16],
});
for (const side of ['draw', 'discard']) {
    group('sound.' + side, {
        volume: volume('音量'),
        runWindow: seconds('连续判定窗口', 2),
        rate: ['基础播放速度', 0.25, 2, 0.005, '倍'],
        rateStep: ['连续速度增量', -0.12, 0.12, 0.005],
        pan: ['起始声像', -1, 1, 0.01],
        panStep: ['声像增量', -0.5, 0.5, 0.01],
        panMin: ['最左声像', -1, 1, 0.01],
        panMax: ['最右声像', -1, 1, 0.01],
    });
    group('sound.fallback.' + side, {
        start: ['起始频率', 20, 12000, 1, 'Hz'],
        end: ['终止频率', 20, 12000, 1, 'Hz'],
        seconds: ['时长', 0.02, 0.8, 0.001, '秒'],
        peak: ['峰值增益', 0, 0.25, 0.001],
    });
}
group('sound.discard', { rateMin: ['最低播放速度', 0.1, 2, 0.01, '倍'] });
for (const kind of ['tap', 'attack', 'block', 'heal', 'loot', 'enemy'])
    group('sound.tones.' + kind, {
        start: ['起始频率', 20, 6000, 1, 'Hz'],
        end: ['终止频率', 20, 6000, 1, 'Hz'],
        seconds: ['音长', 0.01, 1, 0.001, '秒'],
        peak: ['峰值增益', 0, 0.25, 0.001],
        attack: ['起音', 0.001, 0.3, 0.001, '秒'],
    });
group('extraction.config', {
    chestPercent: ['古石匣占比', 0, 100, 1, '%'],
    relicChestPercent: ['遗物宝箱占比', 0, 100, 1, '%'],
});
group('extraction.placement', {
    highShare: ['高危区比例', 0, 1, 0.01],
    highMinimum: ['高危区保底', 2, 7],
    elitePerHigh: ['每个高危区精英数', 0, 4],
    startBattles: ['起始主路战斗数', 1, 6],
    startChests: ['起始支路优先保留古石匣', 0, 6],
    innerShare: ['内环节点占比', 0.15, 0.6, 0.01],
    rotationDegrees: ['全图随机旋转', 0, 45, 1, '°'],
    branchChance: ['支路分叉概率', 0, 1, 0.01],
    mirrorChance: ['三分支镜像概率', 0, 1, 0.01],
    riftSideBias: ['侧翼裂隙偏好', 0, 2, 0.01],
    riftJitter: ['裂隙随机幅度', 0, 1, 0.01],
    minSpacing: ['节点目标间距', 48, 135, 1, 'px'],
});
group('extraction.legacy', {
    rest: ['休息点目标', 1, 10],
    elite: ['精英目标', 0, 10],
    salvage: ['搜刮点目标', 1, 20],
    restFrom: ['休息起始层', 1, 15],
    restUntil: ['休息截止层', 1, 15],
    eliteFrom: ['精英起始层', 1, 15],
});
group('encounters.initialSteps', { front: ['前排与单怪首步', 1, 100], rear: ['后排首步', 1, 100] });
group('limits.warnings', {
    health: ['低生命预警', 0, 100000],
    supplies: ['物资点预警', 0, 100000],
});
group('limits', { returnSeconds: seconds('旧路线自动返营', 60, 0.01) });
group('limits.combat', { weaponCapacity: ['武器槽总数', 1, 3] });
group('rewards.supplyChoices', {
    field: ['搜刮物资候选数', 0, 3],
    battle: ['战后物资候选数', 0, 3],
});
for (const [grade, name] of Object.entries({ common: '白色', rare: '蓝色', scarce: '金色', red: '红色' })) {
    group('rewards.grades.supply.' + grade, {
        low: ['低危区' + name + '物资概率', 0, 100, 0.01, '%'],
        high: ['高危区' + name + '物资概率', 0, 100, 0.01, '%'],
        core: ['首领奖励' + name + '物资概率', 0, 100, 0.01, '%'],
        foil: [name + '物资出闪率', 0, 100, 0.01, '%'],
    });
}
group('rewards', { battleMinimum: ['战斗卡候选保底', 0, 3] });
group('camp', { shelfSize: ['仓库每页件数', 1, 6] });

group('theme.pages', {
    pile: ['牌堆每页卡数', 1, 3],
    choices: ['战斗选牌每页张数', 1, 3],
    recipes: ['配方每页条数', 1, 6],
    inventory: ['旧行囊每页条数', 1, 6],
    columns: ['牌组每行张数', 1, 5],
    shop: ['遗物商店每页件数', 1, 3],
});
const themeNumbers = {
    button: {
        height: [24, 96],
        compactHeight: [22, 72],
        largeHeight: [30, 128],
        paddingX: [0, 36],
        fontSize: [10, 36],
        lineWidth: [0, 6, 0.05],
        pressOffset: [0, 12],
        pressScale: [0.8, 1.2, 0.01],
        pressDuration: [0.01, 0.5, 0.01],
    },
    card: {
        width: [148, 340],
        height: [230, 530],
        padding: [0, 32],
        radius: [0, 30],
        lineWidth: [0, 6, 0.05],
        titleSize: [12, 36, 0.1],
        bodySize: [10, 30, 0.1],
        smallSize: [8, 24, 0.1],
        descriptionSize: [8, 24, 0.1],
        statusSize: [8, 22, 0.1],
        compactTitle: [9, 26, 0.1],
        compactBody: [8, 22, 0.1],
        compactType: [7, 18, 0.1],
        compactDescription: [7, 20, 0.1],
        compactStatus: [7, 18, 0.1],
        hoverLift: [0, 60],
        hoverScale: [1, 1.4, 0.01],
        readingLift: [0, 180],
    },
    panel: {
        padding: [8, 60],
        margin: [4, 60],
        gap: [0, 48],
        buttonHeight: [32, 88],
        titleSize: [14, 44],
        bodySize: [11, 32],
        lineHeight: [16, 50],
        subtitleSize: [10, 28],
        lineWidth: [0, 5, 0.1],
        backdropAlpha: [0, 255],
    },
    hud: {
        height: [60, 128],
        narrowHeight: [100, 160],
        floatingButtonHeight: [24, 56],
        buttonHeight: [22, 56],
        labelSize: [9, 26],
        valueSize: [13, 40],
        hintSize: [8, 22],
        wideMin: [800, 2000],
        compactMin: [640, 1200],
    },
};
const themeLabels = {
    narrowHeight: '窄屏高度',
    floatingButtonHeight: '悬浮按钮高度',
    compactTitle: '小卡名称',
    compactBody: '小卡效果',
    compactType: '小卡类型',
    compactDescription: '小卡说明',
    compactStatus: '小卡状态',
    descriptionSize: '说明字号',
    statusSize: '状态字号',
    height: '高度',
    width: '宽度',
    compactHeight: '小按钮高',
    largeHeight: '大按钮高',
    paddingX: '水平留白',
    padding: '内边距',
    fontSize: '字号',
    lineWidth: '线宽',
    pressOffset: '按下位移',
    pressScale: '按下缩放',
    pressDuration: '按下过渡',
    radius: '圆角',
    titleSize: '标题字号',
    bodySize: '正文字号',
    smallSize: '注释字号',
    hoverLift: '抬升',
    hoverScale: '缩放',
    readingLift: '展开高度',
    margin: '外边距',
    gap: '间隙',
    buttonHeight: '按钮高度',
    lineHeight: '行高',
    subtitleSize: '副标题字号',
    backdropAlpha: '底幕浓度',
    labelSize: '标签字号',
    valueSize: '数值字号',
    hintSize: '提示字号',
    wideMin: '宽屏断点',
    compactMin: '紧凑断点',
};
for (const [block, rows] of Object.entries(themeNumbers))
    for (const [k, range] of Object.entries(rows))
        group('theme.' + block, { [k]: [themeLabels[k], ...range] });

Object.assign(parameters['theme.card.width'], { label: '展开目标宽度' });
Object.assign(parameters['theme.card.height'], { label: '展开目标高度' });
Object.assign(parameters['theme.card.smallSize'], { label: '类型字号' });
const layoutFields = {
    badgeX: ['徽章与帘布中心 X', 18, 63, 0.5],
    badgeY: ['徽章中心 Y', 15, 60, 0.5],
    costSealWidth: ['体力圆槽宽度', 36, 80],
    costSealOffsetY: ['体力圆槽纵向偏移', -12, 20, 0.25],
    weightWidth: ['重量徽章直径', 40, 90],
    curtainDrop: ['帘布中心距徽章', 48, 102, 0.5],
    curtainWidth: ['帘布宽度', 42, 94],
    curtainHeight: ['帘布高度', 92, 164],
    artHeight: ['插画高度', 170, 260],
    artOffset: ['插画下移', -40, 40, 0.5],
    dividerY: ['分隔纹中心 Y', 260, 284, 0.5],
    dividerWidth: ['分隔纹宽度', 148, 224],
    gemSize: ['条件标记尺寸', 24, 60],
    titleY: ['名称中心 Y', 213, 250, 0.5],
    typeY: ['类型中心 Y', 233, 270, 0.5],
    effectOffset: ['效果下移', -16, 16, 0.5],
    detailOffset: ['说明下移', -16, 16, 0.5],
};
group('theme.layout', layoutFields);
const { weightWidth, ...warriorLayoutFields } = layoutFields;
group('theme.warriorLayout', { ...warriorLayoutFields, gemSize: ['百兵之心尺寸', 24, 60] });
const curtainLabels = { attack: '攻击', skill: '防御／技能', weapon: '武器／能力', supply: '物资' };
for (const [type, label] of Object.entries(curtainLabels)) {
    group('theme.curtains.' + type, {
        brightness: [label + '帘布亮度', 0.5, 1.5, 0.01],
        shadowOpacity: [label + '独立投影浓度', 0, 1, 0.01],
        shadowX: [label + '投影横向位移', -12, 12, 0.5],
        shadowY: [label + '投影纵向位移', -12, 16, 0.5],
    });
}
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const nonempty = (v) => typeof v === 'string' && !!v.trim();
const signatures = (v) =>
    [...v.matchAll(/\{(\d+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
function validateAuthored(tables, assets, check) {
    const {
        motion,
        sound,
        artwork,
        theme,
        texts,
        camp,
        chapter,
        extraction,
        limits,
        encounters,
        rewards,
        cards,
    } = tables;
    const exact = (row, keys, label) => {
        const valid =
            record(row) &&
            Object.keys(row).length === keys.length &&
            keys.every((key) => Object.hasOwn(row, key));
        check(valid, label + ' · 字段与当前工程不一致');
        return valid;
    };
    const fields = (row, keys, label) => exact(row, keys.split(' '), label);
    const flag = (v, p) => check(typeof v === 'boolean', p + ' · 需要开关值');
    const only = (list, test, max = Infinity) =>
        Array.isArray(list) && list.length <= max && list.every(test);
    const unique = (list) => list.length === new Set(list).size;
    for (const [key, shape] of Object.entries(parameters)) {
        const v = key.split('.').reduce((obj, k) => obj?.[k], tables);
        check(
            Number.isFinite(v) &&
                v >= shape.min &&
                v <= shape.max &&
                (shape.step !== 1 || Number.isSafeInteger(v)),
            key + ' · ' + shape.label + ' 应在 ' + shape.min + '～' + shape.max + ' 之间'
        );
    }
    for (const key of ['theme', 'texts', 'motion', 'sound', 'artwork'])
        check(tables[key]?.version === 1, key + '.version');
    const matching = (input, contract, prefix, leaf) => {
        if (!exact(input, Object.keys(contract), prefix)) return;
        for (const [key, template] of Object.entries(contract)) {
            const path = prefix + '.' + key;
            if (record(template)) matching(input[key], template, path, leaf);
            else leaf(input[key], template, path);
        }
    };
    const bindings = gameTextCalls();
    for (const [key, expected] of bindings) {
        const [group, id] = key.split('.');
        const v = texts.groups?.[group]?.[id];
        check(
            nonempty(v) && signatures(v) === expected,
            'texts.groups.' + key + ' · 占位符须与原生调用一致'
        );
    }
    matching(texts, textContract, 'texts', (v, template, p) => {
        if (p === 'texts.version') return;
        if (p.startsWith('texts.groups.'))
            check(bindings.has(p.slice('texts.groups.'.length)), p + ' · 游戏里没有此文案的调用');
        const valid =
            nonempty(v) &&
            v.length <= Math.max(500, typeof template === 'string' ? template.length * 3 : 0) &&
            signatures(v) === signatures(template) &&
            !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
        check(
            valid,
            p +
                ' · 文字不能为空或包含非法括号，请保留 ' +
                (template.match(/\{\d+\}/g) ?? []).join(' ') +
                ' 占位符'
        );
    });
    matching(theme, themeContract, 'theme', (v, template, p) => {
        if (p === 'theme.name') check(v === 'ashen-labyrinth', 'theme.name · 主题标识受保护');
        else if (typeof template === 'string')
            check(
                typeof v === 'string' &&
                    v.length === template.length &&
                    /^#[\da-f]{6}([\da-f]{2})?$/i.test(v),
                p + ' · 须保留原有颜色位数'
            );
    });
    for (const key of ['layout', 'warriorLayout'])
        check(theme[key].titleY < theme[key].typeY, 'theme.' + key + '.titleY · 卡名需要位于类型上方');
    check(theme.hud.compactMin < theme.hud.wideMin, 'theme.hud · 紧凑断点应小于宽屏断点');
    check(theme.panel.bodySize <= theme.panel.lineHeight, 'theme.panel · 行高不能小于正文字号');
    fields(motion, 'version cards flight resolve camera feedback vitals numbers status strike', 'motion');
    const strike = motion.strike;
    check(strike && strike.reach <= strike.tailStart,
        'motion.strike.tailStart · 尾锋应在刀尖到达后收起');
    check(strike && strike.tailStart < strike.life && strike.glint <= strike.life,
        'motion.strike.life · 总时长应覆盖刀尖、尾锋和亮芯');
    check(strike && strike.maxSize >= strike.minSize,
        'motion.strike.maxSize · 目标尺寸上限不能小于下限');
    check(motion.vitals.comboLimit >= motion.vitals.hitGap,
        'motion.vitals.comboLimit · 展开时长上限不能短于逐击间隔');
    const numbers = motion.numbers;
    check(numbers && numbers.inTime < numbers.settle,
        'motion.numbers.inTime · 放大用时须短于恢复原大的时间');
    check(numbers && numbers.settle <= numbers.still,
        'motion.numbers.still · 数字恢复原大后才能开始淡出');
    check(numbers && numbers.still < numbers.life,
        'motion.numbers.life · 显示总时长须大于开始淡出的时间');
    for (const name of ['cards', 'flight', 'resolve', 'camera', 'feedback', 'vitals', 'numbers', 'status', 'strike']) {
        const base = 'motion.' + name + '.';
        exact(
            motion[name],
            Object.keys(parameters)
                .filter((k) => k.startsWith(base))
                .map((k) => k.slice(base.length)),
            'motion.' + name
        );
    }
    check(
        motion.cards.handFullScale <= motion.cards.handSingleScale,
        'motion.cards.handFullScale · 满手缩放不能超过单张手牌缩放'
    );
    check(
        motion.camera.zoom <= motion.camera.zoomMax,
        'motion.camera.zoom · 初始倍率不能超过最大倍率'
    );
    fields(sound, 'version files campfire mix arrivals draw discard tones fallback', 'sound');
    fields(sound.files, 'exploration battle draw discard moth', 'sound.files');
    for (const [k, file] of Object.entries({ ...sound.files, campfire: sound.campfire.file })) {
        check(
            assets.media.sound.includes(file),
            'sound.files.' + k + ' · 音频未在原生资源目录中找到'
        );
    }
    check(
        only(
            sound.arrivals,
            (id) => typeof id === 'string' && Object.hasOwn(
                (tables['suit-enemies'] ?? read(path.join(project,'assets/config/gameplay/suit-enemies.json'))).enemies, id)
        ) && unique(sound.arrivals),
        'sound.arrivals · 请重新选择已有的入场物种'
    );
    fields(sound.tones, 'tap attack block heal loot enemy', 'sound.tones');
    fields(sound.fallback, 'draw discard', 'sound.fallback');
    for (const name of [
        'draw',
        'discard',
        'campfire',
        'mix',
        ...Object.keys(sound.tones).map((k) => 'tones.' + k),
        'fallback.draw',
        'fallback.discard',
    ]) {
        const prefix = 'sound.' + name + '.';
        const keys = Object.keys(parameters)
            .filter((k) => k.startsWith(prefix))
            .map((k) => k.slice(prefix.length));
        if (name === 'campfire') keys.push('file');
        if (name.startsWith('tones.')) keys.push('wave');
        exact(
            name.split('.').reduce((obj, k) => obj[k], sound),
            keys,
            'sound.' + name
        );
    }
    for (const k of ['draw', 'discard'])
        check(sound[k].panMin <= sound[k].panMax, 'sound.' + k + ' · 左声像不能超过右声像');
    for (const [name, tone] of Object.entries(sound.tones)) {
        check(tone.attack < tone.seconds, 'sound.tones.' + name + ' · 起音应短于音长');
        check(
            ['sine', 'square', 'triangle', 'sawtooth'].includes(tone.wave),
            'sound.tones.' + name + ' · 未知波形'
        );
    }
    const rolePool = (list) =>
        only(list, (v) => ['monster', 'chest', 'unknown'].includes(v), 24) && list.length > 0;
    const p = extraction.placement,
        l = extraction.legacy;
    const chest = extraction.relicChest;
    fields(chest, 'title items pool', 'extraction.relicChest');
    fields(chest.items, 'scale_shield quill_book wind_wheel ember_censer victory_bell hunter_badge', 'extraction.relicChest.items');
    check(nonempty(chest.title) && chest.title.length <= 8, 'extraction.relicChest.title · 请填写 1～8 字的标题');
    const names = new Set(Object.values(camp.relics).map(row => row.name.trim()));
    for (const [id, item] of Object.entries(chest.items)) {
        const key = 'extraction.relicChest.items.' + id;
        fields(item, 'name amount effect price', key);
        check(nonempty(item.name) && item.name.length <= 9 && !names.has(item.name.trim()), key + '.name · 请填写不重复的 1～9 字名称');
        names.add(item.name.trim());
        check(Number.isSafeInteger(item.amount) && item.amount > 0 && item.amount <= 99, key + '.amount · 数值应为 1～99');
        check(nonempty(item.effect) && item.effect.includes('{amount}'), key + '.effect · 效果说明需引用 {amount}');
    }
    check(only(chest.pool, id => typeof id === 'string' && (Object.hasOwn(chest.items, id) || Object.hasOwn(camp.relics, id))) &&
        unique(chest.pool) && chest.pool.filter(id => Object.hasOwn(chest.items, id)).length >= 3,
        'extraction.relicChest.pool · 遗物编号需有效且不重复，至少启用三件可叠加的遗物');
    fields(
        p,
        'highShare highMinimum elitePerHigh highLeaves startBattles startChests startAfterBattles startSide lowPattern innerShare rotationDegrees branchChance mirrorChance riftSideBias riftJitter minSpacing',
        'extraction.placement'
    );
    for (const k of ['highLeaves', 'startSide', 'lowPattern'])
        check(rolePool(p[k]), 'extraction.placement.' + k + ' · 节点序列需包含 1～24 个有效节点');
    check(rolePool([p.startAfterBattles]), 'extraction.placement.startAfterBattles');
    fields(
        l,
        'rest elite salvage restFrom restUntil eliteFrom restRoom eliteRoom salvageRoom battleRooms firstBattleRoom midRestRoom lastRestRoom bossRoom',
        'extraction.legacy'
    );
    for (const [role, type] of Object.entries({
        firstBattleRoom: 'battle',
        midRestRoom: 'rest',
        lastRestRoom: 'rest',
        bossRoom: 'battle',
    }))
        check(
            chapter.nodes[l[role]]?.type === type,
            'extraction.legacy.' + role + ' · 固定地点类型不匹配'
        );
    check(l.restFrom <= l.restUntil, 'extraction.legacy.restFrom · 起始层不能高于截止层');
    check(
        chapter.nodes[l.restRoom]?.type === 'rest' &&
            chapter.nodes[l.eliteRoom]?.icon === 'elite' &&
            chapter.nodes[l.salvageRoom]?.type === 'scavenge',
        'extraction.legacy · 请核对特殊地点类型'
    );
    check(
        only(
            l.battleRooms,
            (id) => chapter.nodes[id]?.type === 'battle' && chapter.nodes[id].icon === 'battle'
        ) && l.battleRooms.length > 0,
        'extraction.legacy.battleRooms · 需要可用的战斗房间'
    );
    check(nonempty(chapter.undergroundTitle), 'chapter.undergroundTitle · 地下区域名称不能为空');
    fields(limits.warnings, 'health supplies', 'limits.warnings');
    fields(
        limits.finishers,
        'strike-two parry-two hooks-three straight-three parry-three straight-four parry-four',
        'limits.finishers'
    );
    for (const [id, value] of Object.entries(limits.finishers))
        check(
            Number.isInteger(value) && value >= 1 && value <= 100,
            'limits.finishers.' + id + ' · 优先级应为 1～100 的整数'
        );
    fields(limits.fist, 'fetch discovery stance combos', 'limits.fist');
    const moves = ['left-hook', 'right-hook', 'uppercut', 'straight', 'parry'];
    for (const [id, min, max] of [
        ['fetch', 1, 5],
        ['discovery', limits.combat.comboChoices, 5],
        ['stance', 2, 2],
    ]) {
        const list = limits.fist[id];
        check(
            only(list, (v) => moves.includes(v), max) && unique(list) && list.length >= min,
            'limits.fist.' + id + ' · 需要 ' + min + '～' + max + ' 种不同的基础招式'
        );
    }
    const combos = [];
    for (let mask = 0; mask < 1 << moves.length; mask++) {
        const set = moves.filter((_, i) => mask & (1 << i));
        if (set.length >= 2 && !(set.includes('straight') && set.includes('parry')))
            combos.push(set.join('+'));
    }
    if (exact(limits.fist.combos, combos, 'limits.fist.combos'))
        for (const key of combos)
            check(
                Object.hasOwn(limits.finishers, limits.fist.combos[key]) &&
                    typeof limits.fist.combos[key] === 'string',
                'limits.fist.combos.' + key + ' · 请选用现有收招'
            );
    fields(rewards.supplyChoices, 'field battle', 'rewards.supplyChoices');
    flag(rewards.guaranteeFinisher, 'rewards.guaranteeFinisher');
    flag(rewards.stockFallback, 'rewards.stockFallback');
    flag(camp.relics.survey_map.revealSupplies, 'camp.relics.survey_map.revealSupplies');
    flag(camp.relics.keeper_watch.freeSkill, 'camp.relics.keeper_watch.freeSkill');
    check(
        only(
            camp.dialogue,
            (v) =>
                record(v) &&
                nonempty(v.line) &&
                v.line.length <= 300 &&
                nonempty(v.next) &&
                v.next.length <= 36 &&
                Object.keys(v).length === 2,
            64
        ) && camp.dialogue.length > 0,
        'camp.dialogue · 至少一段对话，台词和下个话题不能为空'
    );
    fields(encounters.initialSteps, 'front rear', 'encounters.initialSteps');
    fields(encounters.weights, 'early late elite boss', 'encounters.weights');
    for (const key of ['early', 'late', 'elite', 'boss']) {
        const rows = encounters[key],
            weights = encounters.weights[key];
        check(
            record(weights) &&
                Object.entries(weights).every(
                    ([id, n]) =>
                        rows.some((row) => row.join('+') === id) &&
                        Number.isFinite(n) &&
                        n >= 0.01 &&
                        n <= 100
                ),
            'encounters.weights.' + key + ' · 编组权重须在 0.01～100 之间且对应现有行'
        );
    }
    fields(
        artwork,
        'version rooms defaultRoom firstLayer mapIcons aliases skillFrames inventoryOrder controls relicFrames curtainAtlas curtainShapes',
        'artwork'
    );
    // Coordinates describe the imported texture; only the category-to-shape bindings change.
    check(isDeepStrictEqual(artwork.curtainAtlas, artworkContract.curtainAtlas),
        'artwork.curtainAtlas · 图集裁区与既有资源不一致');
    const curtains = artwork.curtainAtlas;
    if (curtains) {
        check(curtains.width === assets.curtainTexture.width,
            'artwork.curtainAtlas.width · 图集宽度不匹配');
        check(curtains.height === assets.curtainTexture.height,
            'artwork.curtainAtlas.height · 图集高度不匹配');
        check(
            curtains.tileWidth * 4 === curtains.width && curtains.tileHeight * 4 === curtains.height &&
                curtains.clothWidth > 0 && curtains.clothWidth <= curtains.tileWidth &&
                curtains.clothHeight > 0 && curtains.clothHeight <= curtains.tileHeight,
            'artwork.curtainAtlas · 图集尺寸或裁区不匹配'
        );
    }
    fields(artwork.curtainShapes, 'attack skill weapon supply', 'artwork.curtainShapes');
    for (const [type, shape] of Object.entries(artwork.curtainShapes ?? {})) {
        check(Object.hasOwn(artworkContract.curtainAtlas.rows, shape),
            'artwork.curtainShapes.' + type + ' · 帘形不存在');
    }
    const roomArt = (n) => nonempty(n) && assets.media.rooms.includes(n + '.jpg');
    check(roomArt(artwork.defaultRoom), 'artwork.defaultRoom · 无效的默认背景');
    check(['surface', 'underground'].includes(artwork.firstLayer), 'artwork.firstLayer');
    check(
        record(artwork.rooms) &&
            Object.entries(artwork.rooms).every(
                ([id, entry]) =>
                    !!chapter.nodes[id] &&
                    record(entry) &&
                    Object.entries(entry).every(
                        ([region, file]) =>
                            ['surface', 'underground'].includes(region) && roomArt(file)
                    )
            ),
        'artwork.rooms · 请检查房间与背景文件的引用'
    );
    exact(artwork.mapIcons, Object.keys(artworkContract.mapIcons), 'artwork.mapIcons');
    for (const [id, name] of Object.entries(artwork.mapIcons))
        check(
            typeof name === 'string' && assets.media.icons.includes(name + '.png'),
            'artwork.mapIcons.' + id + ' · 图标资源不存在'
        );
    exact(artwork.controls, Object.keys(artworkContract.controls), 'artwork.controls');
    for (const [id, frame] of Object.entries(artwork.controls))
        check(
            nonempty(frame) &&
                (Object.hasOwn(assets.atlas.controls.frames, frame) ||
                    (frame === 'native' && assets.nativeIcons.includes(id))),
            'artwork.controls.' + id + ' · 未找到控件图标'
        );
    exact(
        artwork.relicFrames,
        [...Object.keys(camp.relics), ...Object.keys(chest.items), 'emptyShelf'],
        'artwork.relicFrames'
    );
    for (const [id, frame] of Object.entries(artwork.relicFrames))
        check(
            nonempty(frame) && Object.hasOwn(assets.atlas.relics.frames, frame),
            'artwork.relicFrames.' + id + ' · 未找到遗物插画'
        );
    fields(artwork.skillFrames, 'footing guard initiative', 'artwork.skillFrames');
    for (const id of Object.values(artwork.skillFrames))
        check(Object.hasOwn(assets.paintings.cards, id), 'artwork.skillFrames · 技能插画不存在');
    check(
        record(artwork.aliases) &&
            Object.entries(artwork.aliases).every(
                ([id, frame]) => /^[a-z][a-z0-9_-]{1,47}$/.test(id) && assets.frames.has(frame)
            ),
        'artwork.aliases · 别名或图集帧无效'
    );
    check(
        only(artwork.inventoryOrder, (k) =>
            ['attack', 'dodge', 'knife', 'evade', 'repair', 'heavy', 'slash', 'cash'].includes(k)
        ) &&
            artwork.inventoryOrder.length === 8 &&
            unique(artwork.inventoryOrder),
        'artwork.inventoryOrder · 物品顺序有重复或无效的编号'
    );
}

// Read the consuming code once per server process. A manually edited texts.json must also
// be checked on a cold start, even if no known-good copy of that file is available.
let callSites;
function gameTextCalls() {
    if (callSites) return callSites;
    const { ts } = require('../load-ts.cjs');
    const dir = path.join(project, 'assets/game');
    const rows = new Map();
    for (const name of fs.readdirSync(dir, { recursive: true })) {
        if (!name.endsWith('.ts')) continue;
        const code = fs.readFileSync(path.join(dir, name), 'utf8');
        if (!code.includes('phrases(')) continue;
        const source = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true);
        let group;
        function visit(node) {
            if (
                ts.isVariableDeclaration(node) &&
                node.initializer &&
                ts.isCallExpression(node.initializer) &&
                node.initializer.expression.getText(source) === 'phrases' &&
                ts.isStringLiteral(node.initializer.arguments[0])
            )
                group = node.initializer.arguments[0].text;
            if (
                group &&
                ts.isCallExpression(node) &&
                ts.isIdentifier(node.expression) &&
                node.expression.text === 'say'
            ) {
                const [id, ...parameters] = node.arguments;
                if (ts.isStringLiteral(id)) {
                    const signature = parameters
                        .map((_, i) => String(i))
                        .sort()
                        .join(',');
                    const key = group + '.' + id.text;
                    if (rows.has(key) && rows.get(key) !== signature)
                        throw new Error('文案参数数量不一致 ' + key);
                    rows.set(key, signature);
                }
            }
            ts.forEachChild(node, visit);
        }
        visit(source);
    }
    callSites = rows;
    return rows;
}

module.exports = { parameters, validateAuthored };
