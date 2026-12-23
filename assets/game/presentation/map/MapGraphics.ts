import { Color, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { pigment } from '../Palette';
const SERIF_FONT = '"Source Han Serif SC", "Noto Serif SC", "Songti SC", "SimSun", serif';
export function hex(code: string, alpha = 255): Color {
    const color = new Color().fromHEX(code);
    color.a = alpha;
    return color;
}

export function clamp(value: number, lo: number, hi: number): number {
    return Math.max(lo, Math.min(hi, value));
}

export function makeNode(parent: Node, name: string, width = 0, height = 0): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    const ui = node.addComponent(UITransform);
    if (width || height) ui.setContentSize(width, height);
    return node;
}

export function makeSprite(
    parent: Node,
    name: string,
    frame: SpriteFrame | null,
    width: number,
    height: number,
    tint?: Color
): Sprite {
    const node = makeNode(parent, name, width, height);
    const sp = node.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.trim = false;
    if (frame) sp.spriteFrame = frame;
    if (tint) sp.color = tint;
    return sp;
}

export function makeLabel(
    parent: Node,
    name: string,
    text: string,
    fontSize: number,
    colorHex: string,
    width = 220,
    height = 30,
    align: Label['horizontalAlign'] = Label.HorizontalAlign.CENTER,
    opts?: { outlineColor?: string; outlineWidth?: number; shadow?: boolean; bold?: boolean }
): Label {
    const node = makeNode(parent, name, width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontFamily = SERIF_FONT;
    label.useSystemFont = true;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.32);
    label.horizontalAlign = align;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.overflow = Label.Overflow.SHRINK;
    label.isBold = !!opts?.bold;
    label.color = hex(colorHex);
    if (opts?.outlineColor) {
        label.enableOutline = true;
        label.outlineColor = hex(opts.outlineColor, 240);
        label.outlineWidth = opts.outlineWidth ?? 2.6;
    }
    if (opts?.shadow) {
        label.enableShadow = true;
        label.shadowColor = hex(pigment.ParchmentOnionMap.makeLabelLabelShadowColor, 230);
        label.shadowOffset.set(0, -1.5);
        label.shadowBlur = 3;
    }
    return label;
}
