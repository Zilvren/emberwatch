// The same limits drive browser controls, field search and write validation.
export const navigationFields = [
    ['transparency', '青石顶板透明度（%）', 0, 100],
    ['iconSize', '战斗导航图标尺寸', 36, 54],
    ['touchIconSize', '战斗导航触控尺寸', 44, 62],
];
export const vitalFields = [
    ['barWidth', '生命条宽度', 168, 190],
    ['defenseOffset', '护盾水平偏移', 100, 120],
    ['statusGap', '状态图标间距', 38, 56],
    ['statusRowGap', '状态行距', 32, 48],
    ['statusOffset', '状态行下移', 21, 32],
    ['smallScreenHeight', '小屏放大起始高度', 350, 780],
    ['maxScale', '小屏最大倍率', 1, 1.38, 0.01],
];
export const magicianFields = [
    ['buttonOffset', '战斗骰与能量球中心距离', 70, 120, 1, 'px'],
    ['dieSize', '战斗骰显示尺寸', 72, 98, 1, 'px'],
    ['openSize', '展开单面尺寸', 52, 66, 1, 'px'],
    ['openLight', '展开补光档位', 0, 2, 1, '0 原色 · 1 微亮 · 2 中亮'],
    ['dragThreshold', '转动起始距离', 3, 12, 1, 'px'],
    ['dragRadius', '转动半圈所需距离', 72, 200, 1, 'px'],
    ['returnDelay', '查看后停留时长', .4, 4, .05, '秒'],
    ['foldSeconds', '展开时长', .1, 1.5, .01, '秒'],
    ['settleSeconds', '收起与归位时长', .1, 1, .01, '秒'],
    ['rollSeconds', '掷骰总时长', .7, 3, .05, '秒'],
    ['rollHeight', '原地抛骰高度', 8, 28, 1, 'px'],
    ['glowRiseSeconds', '集齐四花时渐亮时长', .1, 2, .01, '秒'],
    ['breathSeconds', '四花呼吸周期', 1, 12, 0.01, '秒'],
    ['risePercent', '渐亮时长占比', 15, 85, 0.5, '%'],
    ['glowOpacity', '花色峰值不透明度', 0, 255, 1],
];
export const pickerFields = [
    ['pickerStackScale', '原手牌收拢比例', .46, .7, .01, '倍'],
    ['pickerStackStep', '原手牌叠放间距', 2, 6, 1, 'px'],
    ['pickerStackTime', '原手牌收拢时长', .1, .5, .005, '秒'],
    ['pickerDealTime', '花色牌扇开时长', .1, .5, .005, '秒'],
    ['pickerStagger', '花色牌展开间隔', 0, .08, .001, '秒'],
    ['pickerRestoreTime', '原手牌恢复时长', .1, .6, .005, '秒'],
    ['pickerHover', '花色牌悬停抬起', 0, 18, 1, 'px'],
    ['pickerLift', '花色牌选中抬起', 19, 34, 1, 'px'],
    ['pickerSeconds', '花色牌抬起时长', 0, .35, .005, '秒'],
    ['choiceMuted', '不可选手牌不透明度', 56, 180, 1],
    ['choiceGap', '染色与保留提示间距', 28, 56, 1, 'px'],
];
