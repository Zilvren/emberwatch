import { pageSizes } from '../ui/PageSettings';
import motion from '../../../config/presentation/motion.json';
import { _decorator, Component, EventMouse, game as engine, Label, Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { FIST_RECOVERY, TEMPORARY_FIST_RECOVERY } from '../../core/content/CardCatalog';
import { ButtonAction } from '../ui/ButtonAction';
import { missingSynthesisMaterials } from '../../core/content/RecipeCatalog';
import { SelectableCard } from './SelectableCard';
import { phrases } from '../InterfaceText';
const say = phrases('RewardSelection');
const { ccclass, property } = _decorator;

@ccclass('RewardSelection')
export class RewardSelection extends Component {
    @property(Label) heading: Label | null = null;
    @property({ type: [Node] }) cardHolders: Node[] = [];
    @property(ButtonAction) confirm: ButtonAction | null = null;
    @property(Label) hint: Label | null = null;
    private canvas: HTMLCanvasElement | null = null;
    private rightButtonBlocked = false;
    showingPointerHint = false;

    onEnable(): void {
        if (typeof window === 'undefined') return;
        this.canvas = engine.canvas;
        this.canvas?.addEventListener('mousedown', this.blockRightDown, true);
        this.canvas?.addEventListener('contextmenu', this.onContextMenu, true);
        window.addEventListener('mouseup', this.blockRightUp, true);
    }
    onDisable(): void {
        this.canvas?.removeEventListener('mousedown', this.blockRightDown, true);
        this.canvas?.removeEventListener('contextmenu', this.onContextMenu, true);
        if (typeof window !== 'undefined') window.removeEventListener('mouseup', this.blockRightUp, true);
        this.canvas = null;
        this.rightButtonBlocked = false;
    }
    // Cocos turns desktop mouse clicks into touch events for its buttons.
    // Ignore the secondary button cleanly so right-click never triggers a left-click selection.
    private blockRightDown = (event: MouseEvent): void => {
        if (!this.node.activeInHierarchy || event.button !== EventMouse.BUTTON_RIGHT) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.rightButtonBlocked = true;
    };
    private blockRightUp = (event: MouseEvent): void => {
        if (event.button !== EventMouse.BUTTON_RIGHT || !this.rightButtonBlocked) return;
        this.rightButtonBlocked = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    private onContextMenu = (event: MouseEvent): void => {
        if (!this.node.activeInHierarchy) return;
        event.preventDefault();
    };
    refresh(game: GameReadModel, selection: number, page = 0, _canReadDetails = true, reduced = false): void {
        const missing = missingSynthesisMaterials(game.content.catalog.recipes, game.usableCards);
        const battleChoice = game.battle?.cardChoice;
        const mode = battleChoice?.mode;
        const battle = game.battle;
        const action = battleChoice?.mode === 'warrior' ? battleChoice.action : undefined;
        const byKind = mode === 'fist-discovery' || action === 'switch-result' || action === 'continue-combo';
        const pile = action ? [...battle!.hand,...battle!.draw,...battle!.discard]
            : mode === 'replace-weapon' ? (battle?.weapons ?? (battle?.weapon ? [battle.weapon] : []))
            : mode === 'discard-to-top' ? battle?.discard
            : mode === 'deck-discovery' ? [...battle!.draw, ...battle!.discard] : battle?.hand;
        const cards = battleChoice
            ? battleChoice.ids.slice(page * pageSizes.choices, (page + 1) * pageSizes.choices).map((id) =>
                byKind ? id : pile!.find((card) => card.id === id)!.kind)
            : game.rewards?.cards ?? [];
        const taken = !!game.rewards?.cardTaken;
        const supplyOffer = !battleChoice && game.content.cards[cards[0]]?.role === 'supply';
        const warriorTitles = {
            trade:say('trade'), adapt:say('adapt'), 'adapt-more':say('more'), fetchWeapon:say('fetchWeapon'),
            copyAttack:say('copyAttack'), surprise:say('surprise'), retrieve:say('retrieve'), lastRetrieve:say('lastRetrieve'),
            'continue-combo':say('continueCombo'), 'switch-result':say('switchResult'),
        };
        const choiceTitle = {
            warrior: action ? warriorTitles[action] : '',
            'retain-hand': say('retain'),
            'replace-weapon': say('replace'),
            'discard-to-top': say('top'),
            'deck-discovery': say('deckCombo'),
            'fist-discovery': say('specialCombo'),
            'switch-stance': say('change'),
            'recover-stamina': say('recover'),
        };
        if (this.heading)
            this.heading.string = mode ? choiceTitle[mode]
                : supplyOffer ? say('supply') : say('fight');
        this.cardHolders.forEach((holder, slot) => {
            const index = (cards.length === 1 ? 0 : slot) + page * pageSizes.choices;
            const kind = cards.length === 1 ? (slot === 1 ? cards[0] : undefined) : cards[slot];
            holder.active = !!kind;
            if (!kind) return;
            const view = holder.getComponentInChildren(SelectableCard);
            if (!view) throw new Error('Reward candidate holder has no SelectableCard instance.');
            view.show(
                kind,
                game,
                'reward-select-' + index,
                selection === index,
                '',
                !taken,
                battleChoice ? '' : game.rewardCardBlocked(kind),
                missing.has(kind),
                undefined,
                undefined,
                supplyOffer ? { foil: game.rewards?.supplyFoils?.[index], reduced } :
                    battleChoice && !byKind ? { boundMove: pile?.find(c => c.id === battleChoice.ids[index])?.boundMove } : undefined
            );
        });
        const kind = cards[selection - page * pageSizes.choices],
            reason = kind && !battleChoice ? game.rewardCardBlocked(kind) : '';
        const stock = supplyOffer ? kind ?? cards[0] : undefined;
        const pages = battleChoice ? Math.ceil(battleChoice.ids.length / pageSizes.choices) : 1;
        const choiceHint = battleChoice?.mode === 'warrior' && battleChoice.sourceId ? say('cancelHint')
            : mode === 'switch-stance' ? say('changeHint')
            : mode === 'recover-stamina' ? say('recoverHint', FIST_RECOVERY, TEMPORARY_FIST_RECOVERY)
            : mode === 'deck-discovery' ? say('deckHint')
            : mode === 'fist-discovery' ? say('fistHint')
            : say('skipHint');
        const unlocked = game.rewards?.guaranteedFinisher;
        const unlockHint = unlocked && cards.indexOf(unlocked) >= 0 && !taken && !kind
            ? say('unlock', game.content.cards[unlocked].name) : '';
        const selected = kind && game.content.cards[kind];
        const selectedRules = selected && selected.fist && !taken ? selected.text : '';
        this.showingPointerHint = !battleChoice && !stock && !unlockHint && !selectedRules && !kind;
        if (this.confirm) {
            this.confirm.actionId = battleChoice ? 'resolve-choice-confirm' : 'discover-confirm';
            this.confirm.setText(
                taken
                    ? say('taken')
                    : kind
                      ? (action ? (action==='adapt' || action==='adapt-more' || action==='trade' ? say('consume') : say('pick'))
                      : mode === 'recover-stamina' ? say('remove') : mode === 'switch-stance' ? say('discard')
                          : say('take'))
                          + (supplyOffer && game.rewards?.supplyFoils?.[selection]
                              ? say('foil', game.content.cards[kind].name) : game.content.cards[kind].name)
                      : say('choose')
            );
            this.confirm.setEnabled(!!kind && !taken && !reason);
        }
        if (this.hint)
            this.hint.string = battleChoice
                ? (pages > 1 ? say('page', page + 1, pages) : '') + choiceHint
                : stock ? game.rewardCardBlocked(stock) ? say('noSpace')
                    : (game.rewardZone(stock) === 'overflow'
                    ? say('safe')
                    : say('bag'))
                : unlockHint || selectedRules || (kind ? say('deck')
                    : say('hover', motion.cards.tooltipDelay));
    }
}
