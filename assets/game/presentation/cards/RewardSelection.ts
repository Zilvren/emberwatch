import { pageSizes } from '../ui/PageSettings';
import { CardPageLayer } from './CardBrowserPage';
import motion from '../../../config/presentation/motion.json';
import { _decorator, Component, EventMouse, game as engine, Label, Node, Prefab } from 'cc';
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
    browseTemplate!: Prefab;
    private grid?: CardPageLayer;
    fitBrowser() {
        this.grid?.fit();
    }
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
        this.grid?.dispose();
        this.grid = undefined;
        this.canvas?.removeEventListener('mousedown', this.blockRightDown, true);
        this.canvas?.removeEventListener('contextmenu', this.onContextMenu, true);
        if (typeof window !== 'undefined')
            window.removeEventListener('mouseup', this.blockRightUp, true);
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
    refresh(game: GameReadModel, selection: number, _canReadDetails = true): void {
        const missing = missingSynthesisMaterials(game.content.catalog.recipes, game.usableCards);
        const battleChoice = game.battle?.cardChoice;
        const mode = battleChoice?.mode;
        const battle = game.battle;
        const pile =
            mode === 'replace-weapon'
                ? (battle?.weapons ?? (battle?.weapon ? [battle.weapon] : []))
                : mode === 'discard-to-top'
                  ? battle?.discard
                  : mode === 'deck-discovery'
                    ? [...battle!.draw, ...battle!.discard]
                    : battle?.hand;
        const cards = battleChoice
            ? battleChoice.ids.map((id) =>
                  mode === 'fist-discovery' ? id : pile!.find((card) => card.id === id)!.kind
              )
            : (game.rewards?.cards ?? []);
        const taken = !!game.rewards?.cardTaken;
        const supplyOffer = !battleChoice && game.content.cards[cards[0]]?.role === 'supply';
        const choiceTitle = {
            'retain-hand': say('retain'),
            'replace-weapon': say('replace'),
            'discard-to-top': say('top'),
            'deck-discovery': say('deckCombo'),
            'fist-discovery': say('specialCombo'),
            'switch-stance': say('change'),
            'recover-stamina': say('recover'),
        };
        if (this.heading)
            this.heading.string = mode
                ? choiceTitle[mode]
                : supplyOffer
                  ? say('supply')
                  : say('fight');
        const scroll = !!battleChoice;
        if (!scroll && this.grid) {
            this.grid.dispose();
            this.grid = undefined;
        }
        this.cardHolders.forEach((holder, slot) => {
            if (scroll) {
                holder.active = false;
                return;
            }
            const index = cards.length === 1 ? 0 : slot;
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
                missing.has(kind)
            );
        });
        const kind = cards[selection],
            reason = kind && !battleChoice ? game.rewardCardBlocked(kind) : '';
        const stock = supplyOffer ? (kind ?? cards[0]) : undefined;
        const choiceHint =
            mode === 'switch-stance'
                ? say('changeHint')
                : mode === 'recover-stamina'
                  ? say('recoverHint', FIST_RECOVERY, TEMPORARY_FIST_RECOVERY)
                  : mode === 'deck-discovery'
                    ? say('deckHint')
                    : mode === 'fist-discovery'
                      ? say('fistHint')
                      : say('skipHint');
        const unlocked = game.rewards?.guaranteedFinisher;
        const unlockHint =
            unlocked && cards.indexOf(unlocked) >= 0 && !taken && !kind
                ? say('unlock', game.content.cards[unlocked].name)
                : '';
        const selected = kind && game.content.cards[kind];
        const selectedRules = selected && selected.fist && !taken ? selected.text : '';
        this.showingPointerHint = !battleChoice && !stock && !unlockHint && !selectedRules && !kind;
        if (this.confirm) {
            this.confirm.actionId = battleChoice ? 'resolve-choice-confirm' : 'discover-confirm';
            this.confirm.setText(
                taken
                    ? say('taken')
                    : kind
                      ? (mode === 'recover-stamina'
                            ? say('remove')
                            : mode === 'switch-stance'
                              ? say('discard')
                              : say('take')) + game.content.cards[kind].name
                      : say('choose')
            );
            this.confirm.setEnabled(!!kind && !taken && !reason);
        }
        if (scroll && battleChoice && mode) {
            this.grid ??= new CardPageLayer(this.node, game, this.browseTemplate);
            const cancel = mode === 'switch-stance' || mode === 'recover-stamina';
            this.grid.show({
                key: mode + ':' + battleChoice.ids.join(','),
                title: choiceTitle[mode],
                columns: cards.length <= pageSizes.choices ? cards.length : pageSizes.columns,
                backAction: 'rewards-done',
                backLabel: cancel ? say('cancel') : say('pass'),
                items: cards.map((id, i) => ({
                    kind: id,
                    action: 'reward-select-' + i,
                    selected: i === selection,
                    needed: missing.has(id),
                })),
                footer: {
                    id: 'resolve-choice-confirm',
                    label: this.confirm?.caption?.string || say('choose'),
                    disabled: !kind,
                },
            });
        }
        if (this.hint)
            this.hint.string = battleChoice
                ? choiceHint
                : stock
                  ? game.rewardCardBlocked(stock)
                      ? say('noSpace')
                      : game.rewardZone(stock) === 'overflow'
                        ? say('safe')
                        : say('bag')
                  : unlockHint ||
                    selectedRules ||
                    (kind ? say('deck') : say('hover', motion.cards.tooltipDelay));
    }
}
