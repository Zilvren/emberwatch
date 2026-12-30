import { pageSizes } from './PageSettings';
import type { GameReadModel } from '../../core/GameReadModel';
import { countKinds, recipeAvailability, payableRecipes } from '../../core/content/RecipeCatalog';
import { phrases } from '../InterfaceText';
const say = phrases('RecipePanelModel');

export type RecipeFilter = 'all' | 'ready' | 'partial';
export interface RecipeBrowseState {
    filter: RecipeFilter;
    category: string;
    byName: boolean;
    page: number;
    recipeId: string;
    card: string;
}
export const recipePageSize = pageSizes.recipes;

export function initialRecipeBrowse(): RecipeBrowseState {
    return { filter: 'all', category: '', byName: false, page: 0, recipeId: '', card: '' };
}

export function recipeBrowse(game: GameReadModel, browse: Readonly<RecipeBrowseState>) {
    const definitions = game.content.cards;
    const counts = countKinds(game.cards);
    const catalog = game.content.catalog;
    const recipes = payableRecipes(catalog.recipes, game.cards, definitions, catalog.labyrinth?.starter).map((recipe) => {
        const categories = recipe.products.map(
            ({ card }) => definitions[card].tag.split('·')[0].trim() || say('other')
        );
        let title = recipe.products
            .map(({ card, count }) => `${definitions[card].name}${count > 1 ? ` ×${count}` : ''}`)
            .join(' + ');
        const alt = recipe.blockAlternative;
        if (alt) title += ' · ' + say('blockCost', alt.total, alt.minimum);
        if (recipe.id.includes('/') || definitions[recipe.products[0].card].effect.warrior?.rule === 'bound-fist')
            title += ' · ' + recipe.materials.slice(1).map(row => definitions[row.card].name + (row.count > 1 ? ' ×' + row.count : '')).join('、');
        return { recipe, ...recipeAvailability(recipe, counts), categories, title };
    });
    const categories = Array.from(
        new Set(recipes.reduce<string[]>((all, entry) => all.concat(entry.categories), []))
    );
    const filtered = recipes.filter(
        (entry) =>
            (browse.filter === 'all' || entry.status === browse.filter) &&
            (!browse.category || entry.categories.indexOf(browse.category) >= 0)
    );
    if (browse.byName)
        filtered.sort((left, right) => left.title.localeCompare(right.title, 'zh-CN'));
    const totalPages = Math.max(1, Math.ceil(filtered.length / recipePageSize));
    const selectedIndex = filtered.findIndex(({ recipe }) => recipe.id === browse.recipeId);
    const page =
        selectedIndex >= 0
            ? Math.floor(selectedIndex / recipePageSize)
            : Math.max(0, Math.min(browse.page, totalPages - 1));
    const rows = filtered.slice(page * recipePageSize, (page + 1) * recipePageSize);
    const selected = recipes.find(({ recipe }) => recipe.id === browse.recipeId) ?? rows[0];
    const card =
        selected &&
        browse.card &&
        [...selected.recipe.materials, ...selected.recipe.products].some(
            ({ card }) => card === browse.card
        )
            ? browse.card
            : '';
    return { rows, allRows: filtered, categories, selected, card, page, totalPages };
}
