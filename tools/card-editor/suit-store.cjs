const fs = require('node:fs');
const path = require('node:path');
const { createCatalogStore, problem } = require('./catalog-store.cjs');
const { validateSuitData, names } = require('../check-suit-content.cjs');

// Numeric drafts keep their authored schema. A pricing edit cannot replace the roster or a card's effect.
function numericChanges(source, candidate, location) {
    if (source === candidate) return;
    if (typeof source === 'number') {
        const key = location.split('.').pop();
        const rate = location.includes('.rareOffer.') || key === 'bossRareChance';
        const min = rate || source === 0 || location.startsWith('four-suit-cards.') ? 0 : 1;
        const max = rate
            ? 1
            : location.includes('.cycle.') && key === '1' && location.split('.').length === 6
              ? 20
              : location.includes('four-suit-cards.')
                ? 999
                : 10000;
        if (
            !Number.isFinite(candidate) ||
            candidate < min ||
            candidate > max ||
            (!rate && !Number.isSafeInteger(candidate)) ||
            key === 'version'
        ) {
            throw problem(422, location + ' 不是有效的数值。');
        }
        return;
    }
    if (
        !source ||
        typeof source !== 'object' ||
        !candidate ||
        typeof candidate !== 'object' ||
        Array.isArray(source) !== Array.isArray(candidate) ||
        Object.keys(source).length !== Object.keys(candidate).length
    )
        throw problem(422, location + ' 仅允许修改数字。');
    for (const key of Object.keys(source)) {
        if (!Object.hasOwn(candidate, key)) throw problem(422, location + ' 缺少 ' + key);
        numericChanges(source[key], candidate[key], location + '.' + key);
    }
}

function createSuitStore(directory, backups, readOnly = false) {
    const resources = Object.fromEntries(
        names.map((name) => [
            name,
            {
                file: path.join(directory, name + '.json'),
                readOnly,
                indent: 2,
            },
        ])
    );
    return createCatalogStore(
        resources,
        path.join(backups, 'four-suit'),
        fs,
        (tables, originals, changed) => {
            for (const name of changed)
                numericChanges(JSON.parse(originals[name]), tables[name], name);
            if (changed.includes('four-suit-cards')) {
                const prior = JSON.parse(originals['four-suit-cards']);
                if (
                    tables['four-suit-cards'].some(
                        (row, i) => JSON.stringify(row.starter) !== JSON.stringify(prior[i].starter)
                    )
                )
                    throw problem(422, '起始牌组的实体数量应在职业规则中变更。');
            }
            const failures = validateSuitData(tables);
            if (failures.length) throw problem(422, failures.join(' · '), failures);
            return tables;
        }
    );
}
module.exports = { createSuitStore };
