import { Button, Graphics, Label, Node, UIOpacity, UITransform } from 'cc';
import { inkColor, pigment } from '../Palette';
import { applySerifFont } from './CardFaceAssets';
import { ButtonAction } from '../ui/ButtonAction';
import { bannerFacets } from '../effects/TurnBannerMotion';

export function part(parent: Node, name: string, w: number, h: number) {
    const n = new Node(name);
    n.layer = parent.layer;
    n.parent = parent;
    n.addComponent(UITransform).setContentSize(w, h);
    return n;
}
export function lettering(
    parent: Node,
    name: string,
    str: string,
    size: number,
    width: number,
    ink = pigment.Victory.title
) {
    const label = part(parent, name, width, size * 1.65).addComponent(Label);
    applySerifFont(label);
    label.fontSize = size;
    label.lineHeight = Math.ceil(size * 1.28);
    label.isBold = true;
    label.enableWrapText = false;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.overflow = Label.Overflow.SHRINK;
    label.color = inkColor(ink);
    label.string = str;
    return label;
}
export function button(
    parent: Node,
    id: string,
    w: number,
    h: number,
    onFocus?: (on: boolean) => void
) {
    const node = part(parent, id, w, h);
    const control = node.addComponent(Button);
    control.transition = Button.Transition.NONE;
    const action = node.addComponent(ButtonAction);
    action.actionId = id;
    node.on(Button.EventType.CLICK, action.activate, action);
    const focus = onFocus ?? ((on: boolean) => node.setScale(on ? 1.035 : 1, on ? 1.035 : 1, 1));
    let mouse = false,
        key = false;
    node.on(Node.EventType.MOUSE_ENTER, () => {
        mouse = true;
        focus(true);
    });
    node.on(Node.EventType.MOUSE_LEAVE, () => {
        mouse = false;
        focus(key);
    });
    node.on('control-key-focus', (on: boolean) => {
        key = on;
        focus(mouse || key);
    });
    node.on(Node.EventType.ACTIVE_IN_HIERARCHY_CHANGED, () => {
        if (!node.activeInHierarchy) {
            mouse = key = false;
            focus(false);
        }
    });
    return node;
}

export const opacity = (n: Node) => n.getComponent(UIOpacity) ?? n.addComponent(UIOpacity);
export function alpha(node: Node, value: number) {
    opacity(node).opacity = Math.round(255 * value);
}

/** Lettering and two fine lines only. No plaque, light wash or decorative sprite. */
export function heading(
    parent: Node,
    text: string,
    size: number,
    colors: Pick<typeof pigment.Victory, 'line' | 'ink' | 'title'> = pigment.Victory
) {
    const root = part(parent, 'Caption', 740, 96);
    const chars = Array.from(text),
        pitch = size * 1.22,
        half = ((chars.length - 1) * pitch) / 2;
    for (const [i, ch] of chars.entries())
        lettering(root, 'Letter' + i, ch, size, size * 1.6, colors.title).node.setPosition(
            i * pitch - half,
            0
        );
    const lines = root.addComponent(Graphics);
    const start = half + size * 0.5 + 37;
    for (const dir of [-1, 1])
        for (const facet of bannerFacets(2.8 * size)) {
            const c = inkColor(facet.core ? colors.ink : colors.line);
            c.a = Math.round(255 * facet.alpha);
            lines.fillColor = c;
            for (const [i, [x, y]] of facet.points.entries()) {
                if (i) lines.lineTo(dir * (start + x), y);
                else lines.moveTo(dir * (start + x), y);
            }
            lines.close();
            lines.fill();
        }
    return root;
}
