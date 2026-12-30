import { Button, Node, Sprite, UIOpacity, UITransform } from 'cc';
import hud from '../../../config/presentation/battle-hud.json';
import type { HandChoiceModel } from '../cards/HandChoiceModel';
import type { HandPresentation } from '../cards/HandPresentation';
import type { CardPresentation } from '../cards/CardPresentation';
import { phrases } from '../InterfaceText';
import { button, element, label, cancelButton, placeCancel } from './ChoiceControls';
import { dieFaceFrame } from './StartingRelicArt';
import { applyPickerFrame } from './MagicianArt';

const say = phrases('SuitCombat');
interface Target {
    slot: number;
    card: CardPresentation;
    id: string;
    button: Button;
    box: UITransform;
}

/** Modal input above the real cards. No second hand or card copy is created. */
export class HandTargetPicker {
    private readonly hitLayer: Node;
    private readonly header: Node;
    private readonly shade: Node;
    private readonly targets: Target[] = [];
    private readonly muted = new Map<UIOpacity, number>();
    private readonly turn: UIOpacity;
    private readonly cancel?: Button;
    private readonly turnAlpha: number;
    private focusId = '';
    private disposed = false;
    private submitted = false;

    constructor(
        modal: Node,
        private readonly hand: HandPresentation,
        model: HandChoiceModel,
        order: readonly { readonly id: string }[],
        private readonly answer: (id: string) => void,
        private readonly invalidate: () => void,
        undoPlay?: () => void
    ) {
        const screen = modal.parent!;
        this.turn =
            screen.getChildByName('end-turn')!.getComponent(UIOpacity) ??
            screen.getChildByName('end-turn')!.addComponent(UIOpacity);
        this.turnAlpha = this.turn.opacity;
        this.turn.opacity = 0;
        this.shade = element(screen, 'HandChoiceShade', 0, 0);
        applyPickerFrame(this.shade.addComponent(Sprite), 'shade');
        this.shade.addComponent(UIOpacity).opacity = 99;
        this.shade.setSiblingIndex(hand.node.getSiblingIndex());
        this.hitLayer = element(modal, 'HandTargets', 0, 0);
        if (undoPlay) this.cancel = cancelButton(this.hitLayer, say('cancelCardPlay'), undoPlay);
        this.header = element(this.hitLayer, 'Action', 0, 0);
        if (model.suit) {
            const die = element(this.header, 'TargetSuit', -53, 0, 42, 42).addComponent(Sprite);
            die.sizeMode = Sprite.SizeMode.CUSTOM;
            die.spriteFrame = dieFaceFrame(model.suit);
            label(this.header, 'Heading', say('dyeTarget', model.remaining), 24, 0, 130, 25);
        } else label(this.header, 'Heading', say('keepTarget'), 0, 0, 220, 25);
        order.forEach(({ id }, slot) => {
            const card = hand.getCard(id);
            if (!card) return;
            if (!model.allowed(id)) {
                const fade = card.node.getComponent(UIOpacity) ?? card.node.addComponent(UIOpacity);
                this.muted.set(fade, fade.opacity);
                fade.opacity = hud.magician.choiceMuted;
                return;
            }
            const hit = element(this.hitLayer, 'HandTarget-' + slot, 0, 0);
            const box = hit.getComponent(UITransform)!;
            const control = button(
                hit,
                () => this.pick(id),
                (on) => this.focus(id, on)
            );
            this.targets.push({ slot, button: control, card, box, id });
        });
        this.invalidate();
    }

    buttons() {
        const buttons = this.targets.map((target) => target.button);
        if (this.cancel) buttons.push(this.cancel);
        return buttons;
    }

    fit(w: number, h: number) {
        this.shade.getComponent(UITransform)!.setContentSize(w + 4, h + 4);
        const parent = this.hitLayer.parent!;
        const point = parent
            .getComponent(UITransform)!
            .convertToNodeSpaceAR(this.hand.node.worldPosition);
        const k = this.hand.node.worldScale.x / parent.worldScale.x;
        this.hitLayer.setPosition(point.x, point.y);
        this.hitLayer.setScale(k, k, 1);
        if (this.cancel) placeCancel(this.cancel, this.turn.node);
        this.tick();
    }

    tick() {
        if (this.disposed) return;
        for (const { button, card, box, id } of this.targets) {
            const n = card.node;
            const enabled =
                n.activeInHierarchy && n.parent === this.hand.node && this.hand.choiceReady(id);
            if (button.interactable !== enabled) {
                button.interactable = enabled;
                this.invalidate();
            }
            if (!enabled) continue;
            const size = n.getComponent(UITransform)!;
            const height = size.height;
            const extra = id === this.focusId ? this.hand.hoverLift * 2 : 0;
            if (box.width !== size.width || box.height !== height + extra) {
                box.setContentSize(size.width, height + extra);
                box.setAnchorPoint(0.5, height / (2 * (height + extra)));
            }
            const hit = button.node;
            if (!hit.position.equals(n.position)) hit.setPosition(n.position);
            if (!hit.scale.equals(n.scale)) hit.setScale(n.scale);
            if (Math.abs(hit.angle - n.angle) > 0.001) hit.angle = n.angle;
        }
        const top = this.hand.topOfFan(125) / this.hand.node.scale.x;
        const y = top + hud.magician.choiceGap;
        if (Math.abs(this.header.position.y - y) > 0.1) this.header.setPosition(0, y);
    }

    key(key: string) {
        if (/^[0-9]$/.test(key)) {
            const item = this.targets.find((t) => t.slot === (key === '0' ? 9 : Number(key) - 1));
            if (item) this.pick(item.id);
        } else if (key === 'Enter' || key === ' ') {
            this.pick(this.focusId);
        } else if (key === 'ArrowRight' || key === 'ArrowLeft') {
            const list = this.targets.filter((t) => t.button.interactable);
            if (!list.length) return;
            const step = key === 'ArrowRight' ? 1 : -1;
            const cursor = list.findIndex((t) => t.id === this.focusId);
            const index =
                cursor < 0
                    ? step > 0
                        ? 0
                        : list.length - 1
                    : (cursor + list.length + step) % list.length;
            this.focus(list[index].id, true);
        }
    }

    private focus(id: string, active: boolean) {
        if (this.disposed || (!active && this.focusId !== id)) return;
        this.focusId = active ? id : '';
        this.hand.focusChoice(this.focusId);
        const sorted = this.targets.filter((t) => t.id !== this.focusId);
        const top = this.targets.find((t) => t.id === this.focusId);
        if (top) sorted.push(top);
        sorted.forEach((t, i) => t.button.node.setSiblingIndex(i));
    }
    private pick(id: string) {
        if (
            this.disposed ||
            this.submitted ||
            !this.targets.some((t) => t.id === id && t.button.interactable)
        )
            return;
        this.submitted = true;
        this.answer(id);
    }
    dispose() {
        this.disposed = true;
        if (this.hand.isValid) this.hand.focusChoice('');
        for (const [fade, alpha] of this.muted) if (fade.isValid) fade.opacity = alpha;
        if (this.turn.isValid) this.turn.opacity = this.turnAlpha;
        if (this.shade.isValid) {
            this.shade.active = false;
            this.shade.destroy();
        }
    }
}
