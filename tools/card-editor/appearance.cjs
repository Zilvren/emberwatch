// Maintain the thirteen-table editor protocol while the project stores rules and
// appearance separately. Keys are stable card IDs, never row indices.
const { appearanceFiles } = require('../config-paths.cjs');
const rows = (name, data) => name === 'cards' ? data.cards : [data.spareParts];
const key = row => row.id ?? 'lab_spare_parts';

function joinAppearance(name, data, styles, strict = true) {
    const unused = new Set(Object.keys(styles));
    for (const row of rows(name, data)) {
        if (!strict && (row.art !== undefined || row.color !== undefined)) continue;
        const id = key(row);
        const style = styles[id];
        if (strict && (row.art !== undefined || row.color !== undefined || row.artKey !== undefined || row.ruleFontSize !== undefined))
            throw new Error('视觉字段应存放在独立的表现表中 ' + id);
        if (!style || !Object.hasOwn(styles, id)) throw new Error('缺少卡牌外观 ' + id);
        if (Object.keys(style).some(k => !['art', 'color', 'artKey', 'ruleFontSize'].includes(k)) ||
            !style.art || !style.color) throw new Error('无效的外观字段 ' + id);
        Object.assign(row, style);
        unused.delete(id);
    }
    if (strict && unused.size) throw new Error('无对应卡牌的外观 ' + [...unused].join(', '));
    return data;
}

function splitAppearance(name, catalog) {
    const rules = structuredClone(catalog);
    const styles = Object.create(null);
    for (const row of rows(name, rules)) {
        const { art, color, artKey, ruleFontSize } = row;
        if (!art || !color) throw new Error('缺少卡牌外观 ' + key(row));
        styles[key(row)] = { art, color, ...(artKey ? { artKey } : {}),
            ...(ruleFontSize !== undefined ? { ruleFontSize } : {}) };
        delete row.art;
        delete row.color;
        delete row.artKey;
        delete row.ruleFontSize;
    }
    return { rules, styles };
}

function readTable(name, raw, appearance, strict = true) {
    const data = JSON.parse(raw);
    return appearance === undefined ? data : joinAppearance(name, data, JSON.parse(appearance), strict);
}
module.exports = { readTable, splitAppearance, appearanceFiles };
