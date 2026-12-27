import type { CardDefinition } from './CardTypes';

export interface RecipeCard {
    readonly card: string;
    readonly count: number;
}

export interface RecipeDefinition {
    readonly id: string;
    readonly materials: readonly RecipeCard[];
    readonly products: readonly RecipeCard[];
    /** Keep the first ingredient. Printed block may replace the second ingredient. */
    readonly blockAlternative?: { readonly minimum: number; readonly total: number };
}

export function validateRecipes(
    raw: unknown,
    cards: Record<string, CardDefinition>,
    issues: string[]
): RecipeDefinition[] {
    if (raw === undefined) return [];
    if (!Array.isArray(raw)) {
        issues.push('配方表必须是列表。');
        return [];
    }
    const ids = new Set<string>();
    const signatures = new Set<string>();
    const recipes: RecipeDefinition[] = [];
    for (const [index, input] of raw.entries()) {
        const label = `配方「${typeof input?.id === 'string' ? input.id : index + 1}」`;
        const before = issues.length;
        const id = input?.id;
        if (typeof id !== 'string' || !/^[a-z][a-z0-9_-]{1,47}$/.test(id))
            issues.push(`${label}的 ID 需为 2～48 位小写字母、数字、下划线或短横线，首位为字母。`);
        else if (ids.has(id)) issues.push(`${label}的 ID 重复。`);
        if (typeof id === 'string') ids.add(id);
        const readSide = (rows: unknown, material: boolean): RecipeCard[] => {
            const side = material ? '材料' : '产物';
            if (!Array.isArray(rows) || !rows.length) {
                issues.push(`${label}至少需要一项${side}。`);
                return [];
            }
            const seen = new Set<string>();
            const result: RecipeCard[] = [];
            for (const row of rows) {
                const kind = row?.card;
                const definition = typeof kind === 'string' ? cards[kind] : undefined;
                const count = row?.count;
                if (!definition) {
                    issues.push(
                        `${label}引用了不存在的${side}卡牌「${typeof kind === 'string' ? kind : ''}」。`
                    );
                    continue;
                }
                if (definition.role !== 'basic' && definition.role !== 'normal')
                    issues.push(`${label}的${side}「${definition.name}」须为战斗卡。`);
                else if (definition.chapter || definition.fist?.type === 'finisher')
                    issues.push(`${label}的${side}「${definition.name}」仅用于地下迷宫。`);
                else if (material && !definition.canSynthesize)
                    issues.push(`${label}的材料「${definition.name}」未勾选“可作为合成材料”。`);
                if (seen.has(kind))
                    issues.push(`${label}的${side}「${definition.name}」重复，请合并数量。`);
                seen.add(kind);
                if (!Number.isInteger(count) || count < 1 || count > 99)
                    issues.push(`${label}的${side}「${definition.name}」数量须为 1～99 的整数。`);
                result.push({ card: kind, count });
            }
            return result;
        };
        const materials = readSide(input?.materials, true);
        const products = readSide(input?.products, false);
        if (issues.length !== before) continue;
        const signature = JSON.stringify(
            [materials, products].map((rows) =>
                rows.map(({ card, count }) => `${card}:${count}`).sort()
            )
        );
        if (signatures.has(signature)) issues.push(`${label}的材料和产物与另一条配方相同。`);
        signatures.add(signature);
        const alt = input.blockAlternative;
        if (alt !== undefined && (materials.length !== 2 || !alt ||
            !Number.isInteger(alt.minimum) || !Number.isInteger(alt.total) ||
            alt.minimum < 1 || alt.total < alt.minimum || alt.total > 3 * alt.minimum)) {
            issues.push(label + '的格挡替代配方需要两种材料，且总门槛为单张门槛的 1～3 倍。');
            continue;
        }
        for (const product of products) {
            if (cards[product.card].effect.warrior?.rule === 'bound-fist' &&
                (alt || materials.filter(row => cards[row.card].fist?.type === 'move').length !== 1))
                issues.push(label + '的拳套必须绑定一种基础招式。');
        }
        recipes.push({ id, materials, products, ...(alt ? { blockAlternative: { minimum: alt.minimum, total: alt.total } } : {}) });
    }
    const active = new Set<string>();
    const visited = new Set<string>();
    const edges = new Map<string, Set<string>>();
    for (const recipe of recipes) {
        for (const material of recipe.materials) {
            const destinations = edges.get(material.card) ?? new Set<string>();
            for (const product of recipe.products) destinations.add(product.card);
            edges.set(material.card, destinations);
        }
    }
    const path: string[] = [];
    function cycle(kind: string): boolean {
        if (active.has(kind)) {
            const names = [...path.slice(path.indexOf(kind)), kind].map((id) => cards[id].name);
            issues.push(`配方形成循环：${names.join(' → ')}。`);
            return true;
        }
        if (visited.has(kind)) return false;
        active.add(kind);
        path.push(kind);
        for (const destination of edges.get(kind) ?? []) if (cycle(destination)) return true;
        path.pop();
        active.delete(kind);
        visited.add(kind);
        return false;
    }
    for (const kind of edges.keys()) if (cycle(kind)) break;
    return recipes;
}

/** Show only distinct, minimal payments that the player can actually make. Multiple
 * copies of one card share a row. Starting cards and conditional block never count. */
export function payableRecipes(
    recipes: readonly RecipeDefinition[],
    deck: readonly { readonly kind: string }[],
    definitions: Readonly<Record<string, CardDefinition>>,
    starter: Readonly<Record<string, number>> = {}
): RecipeDefinition[] {
    const result: RecipeDefinition[] = [];
    const counts = countKinds(deck);
    for (const recipe of recipes) {
        result.push(recipe);
        const alt = recipe.blockAlternative;
        if (!alt) continue;
        const core = recipe.materials[0];
        const candidates: { card: string; amount: number; available: number }[] = [];
        for (const [kind, count] of counts) {
            const card = definitions[kind];
            if (
                !card ||
                card.role !== 'normal' ||
                starter[kind] ||
                card.chapter ||
                card.effect.labyrinth ||
                kind === core.card
            )
                continue;
            const amount =
                card.effect.type === 'block'
                    ? card.effect.amount * (card.effect.warrior?.rule === 'doubleBlock' ? 2 : 1)
                    : (card.effect.block ?? 0);
            if (amount >= alt.minimum) candidates.push({ card: kind, amount, available: count });
        }
        candidates.sort((a, b) => b.amount - a.amount || a.card.localeCompare(b.card, 'en'));
        // In descending order the last included card is always the smallest. Stopping
        // at the first sufficient sum prevents unnecessary material consumption.
        const chosen: RecipeCard[] = [];
        function combine(start: number, remaining: number): void {
            for (let i = start; i < candidates.length; i++) {
                const { card, amount, available } = candidates[i];
                for (let count = 1; count <= available; count++) {
                    chosen.push({ card, count });
                    if (count * amount >= remaining) {
                        const key = chosen.map((row) => row.card + ':' + row.count).join(',');
                        result.push({
                            id: recipe.id + '/' + key,
                            materials: [core, ...chosen],
                            products: recipe.products,
                        });
                    } else combine(i + 1, remaining - count * amount);
                    chosen.pop();
                    if (count * amount >= remaining) break;
                }
            }
        }
        combine(0, alt.total);
    }
    return result;
}

export function recipeRelations(recipes: readonly RecipeDefinition[], kind: string) {
    return {
        sources: recipes.filter(({ products }) => products.some(({ card }) => card === kind)),
        derivatives: recipes.filter(({ materials }) => materials.some(({ card }) => card === kind)),
    };
}

export function countKinds(cards: readonly { readonly kind: string }[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const { kind } of cards) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    return counts;
}

export function recipeAvailability(recipe: RecipeDefinition, counts: ReadonlyMap<string, number>) {
    const materials = recipe.materials.map(({ card, count }) => {
        const owned = counts.get(card) ?? 0;
        return { card, count, owned, missing: Math.max(0, count - owned) };
    });
    const status = materials.every(({ missing }) => missing === 0)
        ? 'ready'
        : materials.some(({ owned }) => owned > 0)
          ? 'partial'
          : 'missing';
    return { materials, status } as const;
}

export function missingSynthesisMaterials(
    recipes: readonly RecipeDefinition[],
    battleDeck: readonly { readonly kind: string }[]
): Set<string> {
    const missing = new Set<string>();
    if (!recipes.length) return missing;
    const counts = countKinds(battleDeck);
    for (const recipe of recipes) {
        const availability = recipeAvailability(recipe, counts);
        if (availability.status !== 'partial') continue;
        for (const row of availability.materials) if (row.missing) missing.add(row.card);
    }
    return missing;
}
