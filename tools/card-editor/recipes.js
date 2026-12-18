import { isBattleCard } from '/shared/catalog.js';
import { recipeRelations } from '/shared/recipes.js';
import { ui, work, mutate } from './workshop.js';
import {
    $,
    esc,
    btn,
    action,
    note,
    link,
    empty,
    grid,
    textField,
    num,
    select,
    sect,
    selected,
    confirmAction,
    uniqueId,
    disabled,
} from './forms.js';
import { picture, definitions } from './faces.js';

const catalog = () => work.data.cards;
const current = () => catalog().recipes[ui.recipe];
function names(rows, defs) {
    return rows
        .map(({ card, count }) => `${defs[card]?.name ?? '选择卡牌'} ×${count ?? '—'}`)
        .join(' + ');
}
function recipeList() {
    const defs = definitions();
    return (
        catalog()
            .recipes.map((r, i) => {
                const result = defs[r.products[0]?.card];
                return `<button class="object-row" data-action="recipe" data-key="${i}" data-select-recipe="${i}" ${selected(i === ui.recipe)}>
            ${result ? picture(result) : ''}<span><b>${esc(names(r.products, defs))}</b><small>${esc(names(r.materials, defs))}</small></span></button>`;
            })
            .join('') || note('尚未添加配方。')
    );
}
const choices = (side) =>
    catalog().cards.filter(
        (c) =>
            isBattleCard(c) &&
            !c.chapter &&
            c.fist?.type !== 'finisher' &&
            (side === 'products' || c.canSynthesize)
    );
function recipeFields(recipe) {
    const p = 'cards.recipes.' + ui.recipe + '.';
    const side = (key, label) => {
        const rows = recipe[key];
        const allowed = choices(key);
        return sect(
            label,
            `<div class="stack">${rows
                .map(({ card }, index) => {
                    const list = allowed.filter(
                        (c) => c.id === card || !rows.some((r) => r.card === c.id)
                    );
                    const missing = !list.some((c) => c.id === card);
                    const items = [
                        ...(missing
                            ? [[card, (definitions()[card]?.name ?? '选择卡牌') + ' · 请重新选择']]
                            : []),
                        ...list.map((c) => [c.id, c.name]),
                    ];
                    const field = p + key + '.' + index + '.';
                    return `<div class="recipe-line" data-side="${key}" data-row="${index}">
                ${select(label + '卡牌', field + 'card', items, { attrs: 'data-recipe-field="card"' })}
                ${num('数量', field + 'count', 1, 99, { attrs: 'data-recipe-field="count"' })}
                ${action('close', '移除' + label, 'remove-ingredient', key, `data-index="${index}" data-remove-row ${disabled(rows.length === 1)}`)}</div>`;
                })
                .join('')}</div>`,
            btn(
                '添加' + label,
                'add-ingredient',
                'plus',
                key,
                'subtle',
                `data-add-side="${key}" ${disabled(allowed.every((c) => rows.some((r) => r.card === c.id)))}`
            )
        );
    };
    return `<div class="section">${grid(textField('配方 ID', p + 'id', { max: 48, full: true, attrs: 'data-recipe-field="id" required' }))}</div>
        ${side('materials', '材料')}${side('products', '产物')}`;
}
function tree() {
    const recipe = current();
    if (!recipe) return '';
    const { recipes } = catalog(),
        defs = definitions();
    const kind = ui.focusCard || recipe.products[0]?.card;
    if (!defs[kind]) return note('设置产物后可以查看关系树。');
    function branch(id, direction, seen = new Set(), expanded = new Set()) {
        if (seen.has(id)) return note('检测到循环');
        const related = recipeRelations(recipes, id)[direction];
        if (!related.length) return '';
        if (seen.size >= 4 || expanded.has(id)) return note('选择卡牌继续展开');
        expanded.add(id);
        const path = new Set(seen).add(id);
        const side = direction === 'sources' ? 'materials' : 'products';
        return `<ul class="branches">${related
            .map(
                (row) => `<li>
            <button class="tree-recipe" data-action="recipe" data-key="${recipes.indexOf(row)}">${esc(row.id)}</button>
            ${row[side]
                .map(
                    ({
                        card,
                        count,
                    }) => `<div class="tree-node">${defs[card] ? picture(defs[card]) : ''}
                <button data-action="focus-ingredient" data-key="${esc(card)}">${esc(defs[card]?.name ?? '未配置')} × ${esc(count)}</button></div>
                ${branch(card, direction, path, expanded)}`
                )
                .join('')}</li>`
            )
            .join('')}</ul>`;
    }
    return `<div class="tree-title">${picture(defs[kind])}<strong>${esc(defs[kind].name)}</strong>${link('编辑', 'cards', kind)}</div>
        ${ui.focusCard ? btn('回到当前配方', 'focus-ingredient', 'undo') : ''}
        ${sect('合成来源', branch(kind, 'sources') || note('无上游配方'))}
        ${sect('可合成', branch(kind, 'derivatives') || note('无后续配方'))}`;
}
export function recipesPage() {
    ui.recipe = Math.max(0, Math.min(ui.recipe, catalog().recipes.length - 1));
    const r = current();
    return `<div class="split-page recipe-layout" id="recipe-workspace">
        <aside class="objects" data-scroll="recipes">
            <div class="section-head"><h1>配方 <small>${catalog().recipes.length}</small></h1>
            ${btn('新建', 'add-recipe', 'plus', '', 'subtle', 'id="add-recipe" aria-label="新建配方"')}</div>
            <div id="recipe-list">${recipeList()}</div>
        </aside>
        <div class="scroll-page" data-scroll="recipe-${ui.recipe}">${
            r
                ? `<div class="sides">
            <article class="sheet"><div class="section-head"><h2>配方编辑</h2>
                ${action('delete', '删除配方', 'delete-recipe', '', 'data-remove-recipe')}</div>
                <div id="recipe-form">${recipeFields(r)}</div>
                ${note('通用战斗牌在「投放与引用」中勾选合成材料后可用。旧版配方可用于兼容内容与合成试玩。')}
            </article>
            <article class="sheet"><h2>关系树</h2><div id="recipe-tree">${tree()}</div></article>
        </div>`
                : empty('从一条配方开始', btn('新建配方', 'add-recipe', 'plus'))
        }</div>
    </div>`;
}
export function refreshRecipe() {
    $('#recipe-list').innerHTML = recipeList();
    if ($('#recipe-tree')) $('#recipe-tree').innerHTML = tree();
}
export async function recipeAction(act, key, el) {
    const { recipes } = catalog();
    const first = (side) =>
        choices(side).find((c) => !current()?.[side].some((r) => r.card === c.id))?.id ?? '';
    if (act === 'recipe') {
        ui.recipe = Number(key);
        ui.focusCard = '';
    } else if (act === 'add-recipe') {
        mutate('新建配方', () => {
            const id = uniqueId(
                'recipe',
                recipes.map((r) => r.id)
            );
            recipes.push({
                id,
                materials: [{ card: choices('materials')[0]?.id ?? '', count: 1 }],
                products: [{ card: '', count: 1 }],
            });
            ui.recipe = recipes.length - 1;
            ui.focusCard = '';
        });
    } else if (act === 'delete-recipe') {
        if (
            !(await confirmAction(
                '删除配方？',
                '将删除「' + current().id + '」，材料与产物卡继续保留。'
            ))
        )
            return;
        mutate('删除配方', () => {
            recipes.splice(ui.recipe, 1);
            ui.focusCard = '';
        });
    } else if (act === 'add-ingredient')
        mutate('增加配方条目', () => current()[key].push({ card: first(key), count: 1 }));
    else if (act === 'remove-ingredient')
        mutate('移除配方条目', () => current()[key].splice(Number(el.dataset.index), 1));
    else if (act === 'focus-ingredient') ui.focusCard = key;
    else return false;
    return true;
}
