import { Button, Label, Node, UITransform, Vec2 } from 'cc';
import { inkColor, pigment } from '../Palette';
const colors = pigment.SuitPicker;

export function element(parent: Node, name: string, x: number, y: number, w = 0, h = 0) {
    const n = new Node(name);
    n.layer = parent.layer;
    parent.addChild(n);
    n.setPosition(x, y);
    n.addComponent(UITransform).setContentSize(w, h);
    return n;
}
export function label(
    parent: Node,
    name: string,
    text: string,
    x: number,
    y: number,
    w: number,
    size: number,
    color = colors.ivory
) {
    const line = element(parent, name, x, y, w, size + 17).addComponent(Label);
    line.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
    line.horizontalAlign = Label.HorizontalAlign.CENTER;
    line.verticalAlign = Label.VerticalAlign.CENTER;
    line.overflow = Label.Overflow.SHRINK;
    line.enableWrapText = false;
    line.fontSize = size;
    line.lineHeight = size + 7;
    line.isBold = true;
    line.enableShadow = true;
    line.shadowColor = inkColor(colors.shadow);
    line.shadowOffset = new Vec2(0, -2);
    line.shadowBlur = 3;
    line.color = inkColor(color);
    line.string = text;
    return line;
}
export function button(node: Node, activate: () => void, focus: (on: boolean) => void) {
    const button = node.addComponent(Button);
    button.transition = Button.Transition.NONE;
    node.on(Node.EventType.MOUSE_ENTER, () => focus(button.interactable));
    node.on(Node.EventType.MOUSE_LEAVE, () => focus(false));
    node.on('control-key-focus', focus);
    node.on(Button.EventType.CLICK, () => {
        if (button.interactable) activate();
    });
    return button;
}

/** The wager and the two steps of a card play share the same small action under the turn button. */
export function cancelButton(parent: Node, title: string, cancel: () => void) {
    const node = element(parent, 'Cancel', 0, 0, 154, 52);
    const text = label(node, 'Text', title, 0, 0, 145, 22, colors.hint);
    return button(node, cancel, hot => {
        text.color = inkColor(hot ? colors.ivory : colors.hint);
    });
}

export function placeCancel(control: Button, turn: Node) {
    const point = control.node.parent!.getComponent(UITransform)!.convertToNodeSpaceAR(turn.worldPosition);
    control.node.setPosition(point.x, point.y - 64);
}
