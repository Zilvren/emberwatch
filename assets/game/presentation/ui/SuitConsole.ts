import { BlockInputEvents, Button, Color, Graphics, Label, Node, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { ReadonlyValue } from '../../core/state/GameState';
import { activeEffects, type SuitChoice, type SuitOption } from '../../core/state/SuitState';
import { inkColor, pigment } from '../Palette';
import { SuitPicker } from './SuitPicker';
import { suitPickerModel } from './SuitPickerModel';
import type { HandPresentation } from '../cards/HandPresentation';
import { handChoiceModel } from '../cards/HandChoiceModel';
import { HandTargetPicker } from './HandTargetPicker';

const ivory = inkColor(pigment.SuitConsole.ivory);
const pale = inkColor(pigment.SuitConsole.pale);
const gold = inkColor(pigment.SuitConsole.gold);
const textFont = '"Noto Serif SC", "STSong", "SimSun", serif';

function element(
    parent: Node,
    name: string,
    x: number,
    y: number,
    width: number,
    height: number
): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.setPosition(x, y);
    node.addComponent(UITransform).setContentSize(width, height);
    return node;
}
function caption(
    parent: Node,
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    color: Color,
    text = '',
    left = false
): Label {
    const label = element(parent, name, x, y, w, h).addComponent(Label);
    label.horizontalAlign = left ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.fontFamily = textFont;
    label.fontSize = size;
    label.lineHeight = size + 6;
    label.overflow = Label.Overflow.SHRINK;
    label.enableWrapText = h >= 2 * (size + 5);
    label.color = color;
    label.string = text;
    return label;
}
function plate(node: Node, lit = false): void {
    const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    const { width, height } = node.getComponent(UITransform)!;
    const line = (inset: number) => {
        const w = width / 2 - inset,
            h = height / 2 - inset,
            k = 9;
        g.moveTo(-w + k, -h);
        g.lineTo(w - k, -h);
        g.lineTo(w, -h + k);
        g.lineTo(w, h - k);
        g.lineTo(w - k, h);
        g.lineTo(-w + k, h);
        g.lineTo(-w, h - k);
        g.lineTo(-w, -h + k);
        g.close();
    };
    g.clear();
    g.fillColor = lit
        ? inkColor(pigment.SuitConsole.activePlate)
        : inkColor(pigment.SuitConsole.idlePlate);
    line(0);
    g.fill();
    g.strokeColor = lit
        ? inkColor(pigment.SuitConsole.activeTrim)
        : inkColor(pigment.SuitConsole.idleTrim);
    g.lineWidth = 1.35;
    line(1);
    g.stroke();
    g.lineWidth = 0.8;
    g.strokeColor = lit
        ? inkColor(pigment.SuitConsole.activeRing)
        : inkColor(pigment.SuitConsole.idleRing);
    line(4);
    g.stroke();
}
function button(node: Node, click: () => void): void {
    node.addComponent(Button).transition = Button.Transition.NONE;
    node.on(Node.EventType.MOUSE_ENTER, () => plate(node, true));
    node.on(Node.EventType.MOUSE_LEAVE, () => plate(node));
    node.on(Button.EventType.CLICK, click);
}

/** The game owns the durable decision. The picker owns only the current local selection. */
export class SuitConsole {
    private modal: Node | null = null;
    private picker?: SuitPicker;
    private handTarget?: HandTargetPicker;
    private undoPlay?: () => void;
    private returning = false;
    private visibleChoice?: ReadonlyValue<SuitChoice>;
    private width = 1440;
    private height = 900;

    constructor(
        private readonly screen: Node,
        private readonly hand: HandPresentation | null,
        private readonly answer: (id: string) => void,
        private readonly invalidate: () => void,
        private readonly reduced: () => boolean,
        private readonly withdraw: (stacked: boolean) => void
    ) {
        if (typeof window !== 'undefined') window.addEventListener('keydown', this.onKey, true);
    }

    dispose(): void {
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this.onKey, true);
        this.closeModal();
    }
    get blocked(): boolean {
        return !!this.modal;
    }
    get moving(): boolean {
        return !!this.picker?.moving;
    }
    tick(dt: number) {
        this.picker?.tick(dt);
        this.handTarget?.tick();
    }
    pickerButtons() {
        return this.picker?.buttons() ?? this.handTarget?.buttons();
    }
    get dialog(): Node | null {
        return this.modal;
    }
    cancel(): void {
        if (this.undoPlay) return this.undoPlay();
        const option = this.visibleChoice?.options.find(
            (item) => item.id === 'cancel' || item.id === 'skip'
        );
        if (option) this.choose(option.id);
    }
    private closeModal(): void {
        this.returning = false;
        this.picker?.dispose();
        this.picker = undefined;
        this.handTarget?.dispose();
        this.handTarget = undefined;
        if (this.modal?.isValid) {
            this.modal.active = false;
            this.modal.destroy();
        }
        this.modal = null;
        this.undoPlay = undefined;
        this.visibleChoice = undefined;
    }

    private onKey = (event: KeyboardEvent): void => {
        if (!this.blocked || !this.screen.activeInHierarchy || event.repeat) return;
        if (event.key === 'Escape') this.cancel();
        else if (this.picker) this.picker.key(event.key);
        else if (this.handTarget) this.handTarget.key(event.key);
        else if (/^[0-9]$/.test(event.key)) {
            const option =
                this.visibleChoice?.options[event.key === '0' ? 9 : Number(event.key) - 1];
            if (option) this.choose(option.id);
        }
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    fit(width: number, height: number): void {
        if (!this.picker && !this.handTarget && this.width === width && this.height === height)
            return;
        this.width = width;
        this.height = height;
        this.layout();
    }
    private layout() {
        if (!this.modal) return;
        this.modal.getComponent(UITransform)!.setContentSize(this.width, this.height);
        if (this.picker) {
            this.picker.fit(this.width, this.height);
            return;
        }
        if (this.handTarget) {
            this.handTarget.fit(this.width, this.height);
            return;
        }
        const g = this.modal.getComponent(Graphics) ?? this.modal.addComponent(Graphics);
        g.clear();
        g.fillColor = inkColor(pigment.SuitConsole.shadow);
        g.rect(-this.width / 2, -this.height / 2, this.width, this.height);
        g.fill();
        const body = this.modal.getChildByName('Dialog')!;
        const size = body.getComponent(UITransform)!;
        const scale = Math.min(
            1,
            (this.width - 28) / size.width,
            (this.height - 120) / size.height
        );
        body.setScale(scale, scale, 1);
    }
    render(game: GameReadModel, suspended: boolean): void {
        const state = activeEffects(game.battle);
        const choice = suspended ? undefined : state?.choice;
        // Restore the real hand while the temporary suits still cover it. The closing picker
        // owns input until the complete, restored hand has fanned out once.
        if (this.returning && !suspended && !choice && game.phase === 'battle') {
            this.layout();
            return;
        }
        if (choice === this.visibleChoice) return;
        this.closeModal();
        if (!choice || !state) return;
        this.visibleChoice = choice;
        const modal = (this.modal = element(
            this.screen,
            'SuitDecision',
            0,
            0,
            this.width,
            this.height
        ));
        modal.addComponent(BlockInputEvents);
        const magician = game.battle?.suit && game.profession === 'magician';
        const model = magician ? suitPickerModel(state) : undefined;
        const target = magician ? handChoiceModel(state) : undefined;
        const choose = (id: string) => {
            if (this.visibleChoice === choice) this.choose(id);
        };
        // This belongs to the entire card play, not to the list of legal suit or card ids.
        if (magician && game.canCancelSuitPlay) {
            this.undoPlay = () => {
                if (this.visibleChoice !== choice || this.returning || this.picker?.leaving) return;
                if (!this.picker || this.reduced()) {
                    this.closeModal();
                    this.withdraw(false);
                    return;
                }
                this.returning = true;
                this.picker.finish(() => {
                    this.closeModal();
                    this.hand?.setLocked(false);
                    this.invalidate();
                }, true);
                this.withdraw(true);
            };
        }
        if (model && this.hand?.cardTemplate) {
            this.picker = new SuitPicker(
                modal,
                this.hand,
                model,
                choose,
                this.invalidate,
                this.reduced,
                this.undoPlay
            );
        } else if (target && this.hand && game.battle) {
            this.handTarget = new HandTargetPicker(
                modal,
                this.hand,
                target,
                game.battle.hand,
                choose,
                this.invalidate,
                this.undoPlay
            );
        } else this.showChoices(choice.title, choice.options);
        this.layout();
    }
    private overlay(title: string, width: number, height: number): Node {
        const body = element(this.modal!, 'Dialog', 0, 42, width, height);
        plate(body);
        caption(body, 'Heading', 0, height / 2 - 41, width - 75, 48, 27, ivory, title);
        return body;
    }
    private choose(id: string) {
        if (this.returning || !this.visibleChoice?.options.some((option) => option.id === id)) return;
        const submit = () => {
            this.closeModal();
            this.answer(id);
        };
        if (this.picker) this.picker.finish(submit);
        else submit();
    }
    private showChoices(title: string, options: readonly Readonly<SuitOption>[]): void {
        const large = options.some((item) => item.kind);
        const details = options.some((item) => item.detail);
        const columns = Math.min(large ? 2 : details ? 3 : 4, options.length);
        const rows = Math.ceil(options.length / columns);
        const w = large ? 375 : details ? 285 : Math.min(235, Math.max(181, 756 / columns));
        const h = details || large ? 106 : 91;
        const height = 106 + rows * (h + 8);
        const width = Math.max(500, columns * (w + 12) + 54);
        const body = this.overlay(title, width, height);
        options.forEach((item, i) => {
            const col = i % columns,
                row = Math.floor(i / columns);
            const count = Math.min(columns, options.length - row * columns);
            const x = (col - (count - 1) / 2) * (w + 12);
            const y = height / 2 - 80 - h / 2 - row * (h + 8);
            const el = element(body, 'Answer-' + i, x, y, w, h);
            plate(el);
            button(el, () => this.choose(item.id));
            caption(
                el,
                'Key',
                -w / 2 + 21,
                h / 2 - 20,
                27,
                26,
                16,
                gold,
                i < 10 ? String((i + 1) % 10) : 'Esc'
            );
            const text = caption(
                el,
                'Name',
                0,
                details || large ? 26 : 1,
                w - 65,
                details || large ? 30 : h - 22,
                details || large ? 21 : 23,
                ivory,
                item.label
            );
            text.fontFamily = '"Microsoft YaHei", "Segoe UI Symbol", sans-serif';
            if (item.detail) caption(el, 'Detail', 0, -19, w - 26, 54, 16, pale, item.detail);
        });
    }
}
