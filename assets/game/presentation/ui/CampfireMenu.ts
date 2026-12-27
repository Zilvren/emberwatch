import { Label, Node } from 'cc';
import type { GameCommand } from '../../application/GameSession';
import type { GameReadModel } from '../../core/GameReadModel';
import { phrases } from '../InterfaceText';
import { ButtonAction } from './ButtonAction';
import { CampfirePanel } from './CampfirePanel';
import { campfireOptions, campfireSelection, type CampfirePage } from './CampfireMenuModel';

const say = phrases('CampfireMenu');

/** Packing is independent. Only a confirmed rest or upgrade unlocks departure. */
export class CampfireMenu {
    private readonly controls: Node;
    private readonly heal: ButtonAction;
    private readonly edit: ButtonAction;
    private readonly done: ButtonAction;
    private readonly healCaption: string;
    private readonly healNote: Label;
    private readonly editNote: Label;
    private readonly day: Label;
    private readonly editHint: string;
    private panel?: CampfirePanel;
    private game?: GameReadModel;
    private page = 0;
    private selected = '';
    private mode?: CampfirePage;

    constructor(
        rest: Node,
        private readonly run: (command: GameCommand) => void
    ) {
        const controls = (this.controls = rest.getChildByName('RestControls')!);
        const row = controls.getChildByName('Choices')!;
        this.heal = row.getChildByName('rest-heal')!.getComponent(ButtonAction)!;
        this.edit = row.getChildByName('rest-synthesis')!.getComponent(ButtonAction)!;
        this.done = controls.getChildByName('rest-done')!.getComponent(ButtonAction)!;
        this.healCaption = this.heal.caption!.string;
        this.healNote = this.heal.node
            .getChildByPath('ButtonSurface/Description')!
            .getComponent(Label)!;
        this.editNote = this.edit.node
            .getChildByPath('ButtonSurface/Description')!
            .getComponent(Label)!;
        this.day = controls.getChildByPath('Heading/Day')!.getComponent(Label)!;
        this.editHint = this.editNote.string;
        controls.on(Node.EventType.SIZE_CHANGED, this.paint, this);
    }

    get blocked(): boolean {
        return this.mode !== undefined;
    }
    get dialog(): Node | null {
        return this.mode ? this.controls.getChildByName('CampfireMenu') : null;
    }
    cancel(): void {
        this.act(this.mode === 'upgrade' ? 'back' : 'cancel', '');
    }

    render(g: GameReadModel, overlayOpen: boolean): void {
        const options = campfireOptions(g);
        if (!options) {
            if (this.game) {
                this.close();
                this.game = undefined;
                this.editNote.string = this.editHint;
                this.heal.setText(this.healCaption);
                this.done.setEnabled(true);
                this.heal.setEnabled(true);
                this.edit.setEnabled(true);
            }
            return;
        }
        this.game = g;
        this.day.string = options.status;
        this.done.setEnabled(options.canLeave);
        this.heal.setText(options.restOnly && !options.used ? say('restTitle') : this.healCaption);
        this.heal.setEnabled(options.canHeal);
        this.edit.setEnabled(options.canEdit);
        // GameRenderer supplies the actual recovery preview until the action is spent.
        if (options.used) this.healNote.string = options.spent;
        else if (options.restOnly) this.healNote.string = say('restHint');
        this.editNote.string = options.spent || (options.canEdit ? this.editHint : say('maxDeck'));
        if (overlayOpen || options.used) this.close();
        else this.paint();
    }

    open(action?: 'heal'): void {
        const options = this.game && campfireOptions(this.game);
        if (
            !options ||
            this.blocked ||
            !this.controls.activeInHierarchy ||
            !(action === 'heal' ? options.canHeal : options.canEdit)
        )
            return;
        this.panel ??= new CampfirePanel(this.controls, (id, payload) => this.act(id, payload));
        this.page = 0;
        this.selected = '';
        this.mode = action ?? 'deck';
        this.paint();
    }

    close(): void {
        this.mode = undefined;
        this.selected = '';
        this.panel?.hide();
    }

    private paint(): void {
        if (!this.mode || !this.panel || !this.game) return;
        const options = campfireOptions(this.game);
        if (!options || options.used) return this.close();
        this.page = this.panel.show(this.game, options, this.mode, this.selected, this.page);
    }

    private act(id: string, payload: string): void {
        const g = this.game;
        if (!g || !this.mode) return;
        const options = campfireOptions(g);
        if (!options || options.used || id === 'cancel') return this.close();
        switch (id) {
            case 'previous':
                this.page--;
                break;
            case 'next':
                this.page++;
                break;
            case 'card':
                if (!options.deck.some((c) => c.id === payload)) return;
                this.selected = payload;
                this.mode = 'upgrade';
                break;
            case 'back':
                this.mode = 'deck';
                break;
            case 'confirm': {
                if (this.mode === 'deck') return;
                let command: GameCommand;
                if (this.mode === 'heal') {
                    if (!options.canHeal) return;
                    command = { type: 'rest' };
                } else {
                    if (!campfireSelection(g, this.selected)) return;
                    command = { type: 'campfire', action: 'upgrade', id: this.selected };
                }
                // Release the input gate before the command synchronously re-renders the room.
                this.close();
                this.run(command);
                return;
            }
            default:
                return;
        }
        this.paint();
    }
}
