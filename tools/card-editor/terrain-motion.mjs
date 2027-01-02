// Shared by the M3 resource editor, configuration search and save validation.
export const terrainMotion = {
    'terrace.ambience.speed': { label: '底画动效速度', max: 2, unit: '倍' },
    'terrace.ambience.grass': { label: '草甸风痕', max: 1 },
    'terrace.ambience.trees': { label: '树冠摇曳', max: 1 },
    'terrace.ambience.water': { label: '湖面波光', max: 1 },
    'terrace.ambience.haze': { label: '湖岸薄雾', max: 1 },
    'terrace.ambience.motes': { label: '草间流萤', max: 1 },
};

for (const field of Object.values(terrainMotion)) {
    field.min = 0;
    field.step = 0.01;
}

export const terraceInterface = {
    'terrace.interface.transparency': { label:'地图青石横栏透明度', min:0, max:100, step:1, unit:'%' },
    'terrace.interface.mistAlpha': { label:'探索雾层不透明度', min:0, max:255, step:1 },
    'terrace.interface.hiddenAlpha': { label:'未揭示节点不透明度', min:0, max:255, step:1 },
    'terrace.interface.reachableScale': { label:'可前往图标倍率', min:0.8, max:1.3, step:0.01, unit:'倍' },
    'terrace.interface.compactScale': { label:'小屏地标倍率', min:0.8, max:1.35, step:0.01, unit:'倍' },
    'terrace.interface.reachLight': { label:'可前往地面暖光', min:0, max:255, step:1 },
    'terrace.interface.hoverScale': { label:'地标悬停倍率', min:1, max:1.3, step:0.01, unit:'倍' },
    'terrace.interface.flagWind': { label:'青旗随风幅度', min:0, max:2, step:0.01, unit:'倍' },
    'terrace.interface.travelSeconds': { label:'沿路行进时长', min:0, max:1.5, step:0.01, unit:'秒' },
    'terrace.interface.unlockSeconds': { label:'开锁时长', min:0, max:1.5, step:0.01, unit:'秒' },
    'terrace.interface.revealSeconds': { label:'迷雾消退时长', min:0, max:2, step:0.01, unit:'秒' },
    'terrace.interface.paperBrightness': { label:'图例纸面亮度', min:65, max:100, step:1, unit:'%' },
};
