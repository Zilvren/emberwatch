// The four components of each portrait-light uniform, in shader order.
const vectors = {
    openSky: ['天光强度', '肤色回暖', '轮廓光覆盖', '光向（左负右正）'],
    reflected: ['地面反光红', '地面反光绿', '地面反光蓝', '地面反光强度'],
    keyLight: ['主光红', '主光绿', '主光蓝', '主光强度'],
    edgeLight: ['轮廓光红', '轮廓光绿', '轮廓光蓝', '轮廓光强度'],
};

export const portraitFields = Object.entries(vectors).flatMap(([name, labels]) =>
    labels.map((label, index) => ({
        name, index, label,
        min: (name === 'openSky' && index === 3) || (name === 'reflected' && index < 3) ? -1 : 0,
        max: 1,
        step: 0.001,
    }))
);

export function portraitField(path, titles) {
    const match = /^shoulder-lighting\.magician\.scenes\.([^.]+)\.(\w+)\.(\d)$/.exec(path);
    if (!match) return;
    const [, room, name, index] = match;
    const spec = portraitFields.find(field => field.name === name && field.index === Number(index));
    if (spec) return { ...spec, label: '魔术师受光 · ' + (titles[room] || room) + ' · ' + spec.label };
}
