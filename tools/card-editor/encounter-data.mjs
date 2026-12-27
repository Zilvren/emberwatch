// Pair membership determines probability and order. Duplicate rows refer to
// one set of encounter data; a reordering must never swap unrelated budgets.
export function syncFormations(table, defaults = {}) {
    const before = table.formations ?? {};
    const next = {};
    for (const pair of table.pairs) {
        if (
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            pair[0] === pair[1] ||
            !pair.every(
                (id) =>
                    typeof id === 'string' && /^s\d+$/.test(id) && Object.hasOwn(table.enemies, id)
            )
        )
            throw new Error('双怪组合需要两种不同的普通怪物。');
        const key = pair.join('+');
        if (Object.hasOwn(next, key)) continue;
        if (before[key] || defaults[key]) {
            next[key] = structuredClone(before[key] ?? defaults[key]);
            continue;
        }
        const members = pair.map((id) => table.enemies[id]);
        next[key] = {
            hp: members.map((row) => row.hp),
            cycle: members.map((row) => structuredClone(row.cycle)),
            supplies: Math.min(10000, members[0].supplies + members[1].supplies),
            rewardChoices: Math.max(...members.map((row) => row.rewardChoices)),
        };
    }
    table.formations = next;
}
export function editPair(path, value, data, base) {
    const match = /^suit-enemies\.pairs\.(\d+)\.([01])$/.exec(path);
    if (!match) return false;
    const table = data['suit-enemies'];
    const pair = table.pairs[Number(match[1])],
        slot = Number(match[2]);
    if (
        !pair ||
        pair[1 - slot] === value ||
        !table.enemies[value] ||
        table.enemies[value].soloOnly ||
        !/^s\d+$/.test(value)
    )
        return true;
    pair[slot] = value;
    syncFormations(table, base?.['suit-enemies']?.formations);
    return true;
}

// Import only compatible fields from the former monster catalog. Compare the
// original values so a V1 export of an unrelated change cannot undo the release.
export function upgradeEncounters(input, current, base) {
    const old = input['suit-enemies'],
        oldBook = input['suit-traits'];
    if (old?.version !== 1 && oldBook?.version !== 1) return false;
    const prior = current['previous-encounters'];
    const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (old?.version === 1) {
        const table = structuredClone(current['suit-enemies']);
        const original = base?.['suit-enemies'];
        if (!old.enemies || !Array.isArray(old.pairs))
            throw new Error('旧怪物表缺少名单或双怪编组。');
        for (const [id, row] of Object.entries(old.enemies)) {
            const target = table.enemies[id];
            const ref = original?.enemies?.[id] ?? prior?.enemies?.[id];
            if (!target || !ref) throw new Error('旧草稿中存在无法识别的怪物 ' + id);
            for (const field of ['title', 'hp', 'rewardChoices', 'supplies', 'soloOnly'])
                if (
                    Object.hasOwn(row, field) &&
                    row[field] !== ref[field] &&
                    Object.hasOwn(target, field)
                )
                    target[field] = row[field];
            row.cycle.forEach((value, i) => {
                if (i < target.cycle.length && !equal(value, ref.cycle[i]))
                    target.cycle[i] = structuredClone(value);
            });
        }
        for (const key of [
            'first',
            'early',
            'late',
            'firstElites',
            'elites',
            'firstBosses',
            'deepBosses',
            'earlyBattles',
            'earlyEliteBattles',
            'pairs',
        ]) {
            if (Object.hasOwn(old, key) && !equal(old[key], original?.[key] ?? table[key]))
                table[key] = structuredClone(old[key]);
        }
        if (!Object.hasOwn(old.enemies.s02 ?? {}, 'soloOnly'))
            table.pairs = table.pairs.filter((pair) => pair.join('+') !== 's01+s02');
        syncFormations(table);
        input['suit-enemies'] = table;
    }
    if (oldBook?.version === 1) {
        // V1 template parameters drive different mechanics. Do not silently
        // relabel new rules as the old hand restrictions.
        input['suit-traits'] = structuredClone(current['suit-traits']);
    }
    return true;
}
