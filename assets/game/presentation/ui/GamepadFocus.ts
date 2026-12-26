import { Graphics, Node, UITransform, Vec3 } from 'cc';
import { inkColor, pigment } from '../Palette';
import type { BagCell } from '../cards/SupplyBagLayout';
import { ButtonAction } from './ButtonAction';

export interface FocusTarget {
    node: Node;
    id: string;
    payload?: string;
    cell?: BagCell;
    readOnly?: boolean;
}

function anchor(target: FocusTarget): Node {
    const { node } = target;
    if (node.parent?.name === 'CampControls')
        return node.getComponent(ButtonAction)?.caption?.node.parent ?? node;
    return node;
}

export function focusPoint(target: FocusTarget): Vec3 {
    const node = anchor(target),
        cell = target.cell;
    return cell
        ? node.getComponent(UITransform)!.convertToWorldSpaceAR(new Vec3(cell.x, cell.y, 0))
        : node.worldPosition;
}

/** Only draw focus corners where the native view has no focus treatment of its own. */
export class GamepadFocus {
    private readonly brackets: Graphics;
    private shape = '';

    constructor(private readonly root: Node) {
        const node = new Node('GamepadFocus');
        node.layer = root.layer;
        root.addChild(node);
        node.addComponent(UITransform);
        this.brackets = node.addComponent(Graphics);
        this.hide();
    }

    hide(): void {
        this.brackets.node.active = false;
    }

    show(target: FocusTarget): void {
        this.brackets.node.active =
            !target.cell &&
            target.id !== 'card-select' &&
            target.id !== 'camp-class-dismiss' &&
            !target.id.startsWith('enemy-target');
        this.track(target);
    }

    track(target: FocusTarget): void {
        const g = this.brackets;
        if (!g.node.active) return;
        const node = anchor(target),
            box = node.getComponent(UITransform)!;
        const local = this.root.getComponent(UITransform)!.convertToNodeSpaceAR(focusPoint(target));
        const width =
            (target.cell?.width ?? box.width) *
            Math.abs(node.worldScale.x / this.root.worldScale.x);
        const height =
            (target.cell?.height ?? box.height) *
            Math.abs(node.worldScale.y / this.root.worldScale.y);
        if (!target.cell) {
            local.x += (0.5 - box.anchorX) * width;
            local.y += (0.5 - box.anchorY) * height;
        }
        g.node.setPosition(local);
        const w = Math.round(width / 2) + 3,
            h = Math.round(height / 2) + 3;
        const next = w + '/' + h;
        if (next === this.shape) return;
        this.shape = next;
        g.clear();
        const size = Math.min(17, w * 0.45, h * 0.55);
        for (const dark of [true, false]) {
            g.lineWidth = dark ? 5 : 2.5;
            g.strokeColor = inkColor(
                dark ? pigment.PlayerControls.hintTipPaperFillColor : pigment.GateCampLayout.caption
            );
            for (const x of [-1, 1])
                for (const y of [-1, 1]) {
                    g.moveTo(x * (w - size), y * h);
                    g.lineTo(x * w, y * h);
                    g.lineTo(x * w, y * (h - size));
                }
            g.stroke();
        }
    }
}
