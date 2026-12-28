import { CardSet } from '../content/ContentRegistry';
import rewards from '../../../config/gameplay/rewards.json';
import { countKinds, recipeAvailability, payableRecipes } from '../content/RecipeCatalog';
import { ActionResult, CardKind, OwnedCard } from '../RulesTypes';
import type { Feedback, SynthesisState } from './RuleContext';
import { phrases } from '../content/GameText';
const say = phrases('SynthesisRules');

export class SynthesisRules {
    private previous?: {
        health: number;
        weaponHealth: number;
        cards: OwnedCard[];
        revision: number;
        spentMaterials?: NonNullable<SynthesisState['battle']>['spentMaterials'];
        boosts: Record<string, number>;
        boostedRecipes: string[];
        materialBoostedRecipes: string[];
    };

    constructor(
        private readonly state: SynthesisState,
        private readonly feedback: Feedback,
        private readonly content: Pick<CardSet, 'cards' | 'catalog'>,
        private readonly newCard: (kind: CardKind) => OwnedCard
    ) {}

    blocked(mapUnlocked: boolean): string {
        if (this.state.phase === 'rest') return '';
        if (this.state.profession === 'warrior' && ['battle','map','rewards'].indexOf(this.state.phase) >= 0) {
            const battle = this.state.battle;
            if (battle?.pendingEnemy !== undefined || battle?.cardChoice || battle?.cardEffects?.choice)
                return say('battleOnly');
            return '';
        }
        if (this.state.phase === 'battle') return say('battleOnly');
        if (this.state.phase === 'map')
            return mapUnlocked ? '' : say('needRelic');
        return say('location');
    }

    get canUndo(): boolean {
        return this.previous?.revision === this.state.revision;
    }

    close(): void {
        this.previous = undefined;
    }

    private boostNextMaterials(recipeId: string): void {
        const boostedRecipes = this.state.synthesisBoostedRecipes ?? [];
        if (boostedRecipes.indexOf(recipeId) >= 0) return;
        const recipe = this.content.catalog.recipes.find(({ id }) => id === recipeId);
        if (!recipe) return;
        const products = new Set(recipe.products.map(({ card }) => card));
        const currentMaterials = new Set(recipe.materials.map(({ card }) => card));
        const boosts = this.state.synthesisRewardBoosts ?? (this.state.synthesisRewardBoosts = {});
        for (const next of this.content.catalog.recipes) {
            if (!next.materials.some(({ card }) => products.has(card))) continue;
            for (const material of next.materials) {
                if (products.has(material.card) || currentMaterials.has(material.card)) continue;
                if (this.content.cards[material.card]?.reward)
                    boosts[material.card] = Math.max(rewards.synthesisBoost, boosts[material.card] ?? 1);
            }
        }
        boostedRecipes.push(recipeId);
        this.state.synthesisBoostedRecipes = boostedRecipes;
    }

    craft(recipeId: string, mapUnlocked: boolean): ActionResult {
        const blocked = this.blocked(mapUnlocked);
        if (blocked) return this.feedback.result(false, blocked);
        const catalog = this.content.catalog;
        const recipe = payableRecipes(catalog.recipes, this.state.cards, this.content.cards, catalog.labyrinth?.starter)
            .find(({ id }) => id === recipeId);
        if (!recipe) return this.feedback.result(false, say('missingRecipe'));
        if (recipeAvailability(recipe, countKinds(this.state.cards)).status !== 'ready')
            return this.feedback.result(false, say('materialsMissing'));

        const needed = new Map(recipe.materials.map(({ card, count }) => [card, count]));
        const previousCards = this.state.cards;
        const { health, weaponHealth } = this.state;
        const previousBoosts = { ...(this.state.synthesisRewardBoosts ?? {}) };
        const previousBoostedRecipes = [...(this.state.synthesisBoostedRecipes ?? [])];
        const previousMaterialBoostedRecipes = [...(this.state.synthesisMaterialBoostedRecipes ?? [])];
        const battle = this.state.battle;
        const spentMaterials = battle?.spentMaterials;
        const consumed: OwnedCard[] = [];
        const cards = previousCards.filter((card) => {
            const kind = card.kind;
            const remaining = needed.get(kind) ?? 0;
            if (!remaining) return true;
            consumed.push(card);
            needed.set(kind, remaining - 1);
            return false;
        });
        for (const { card, count } of recipe.products) {
            for (let index = 0; index < count; index++) {
                const product = this.newCard(card);
                if (this.content.cards[card].effect.warrior?.rule === 'bound-fist') {
                    product.boundMove = consumed.find(c => this.content.cards[c.kind].fist?.type === 'move')!.kind;
                }
                cards.push(product);
            }
        }
        // The current encounter keeps its dealt instances. Only the expedition deck changes.
        if (battle) {
            battle.spentMaterials = [
                ...(spentMaterials ?? []),
                ...consumed.map(({ id, kind, boundMove }) => ({
                    id, kind, ...(boundMove ? { boundMove } : {}),
                })),
            ];
        }
        this.state.cards = cards;
        this.boostNextMaterials(recipeId.split('/')[0]);
        const products = recipe.products.map(
            ({ card, count }) => `${this.content.cards[card].name} ×${count}`
        );
        const message = say('success', products.join('、'));
        const result = this.feedback.result(true, message);
        this.previous = {
            health, weaponHealth,
            cards: previousCards,
            spentMaterials,
            revision: this.state.revision,
            boosts: previousBoosts,
            boostedRecipes: previousBoostedRecipes,
            materialBoostedRecipes: previousMaterialBoostedRecipes,
        };
        return result;
    }

    undo(mapUnlocked: boolean): ActionResult {
        const blocked = this.blocked(mapUnlocked);
        if (blocked) return this.feedback.result(false, blocked);
        if (!this.previous || !this.canUndo)
            return this.feedback.result(false, say('noUndo'));
        this.state.cards = this.previous.cards;
        this.state.health = this.previous.health;
        this.state.weaponHealth = this.previous.weaponHealth;
        if (this.state.battle) {
            if (this.previous.spentMaterials) this.state.battle.spentMaterials = this.previous.spentMaterials;
            else delete this.state.battle.spentMaterials;
        }
        this.state.synthesisRewardBoosts = this.previous.boosts;
        this.state.synthesisBoostedRecipes = this.previous.boostedRecipes;
        this.state.synthesisMaterialBoostedRecipes = this.previous.materialBoostedRecipes;
        this.close();
        const message = say('undo');
        return this.feedback.result(true, message);
    }
}
