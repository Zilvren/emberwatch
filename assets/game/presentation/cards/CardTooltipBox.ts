import {
    Color,
    Graphics,
    Label,
    Node,
    Rect,
    Size,
    Sprite,
    SpriteFrame,
    Texture2D,
    UITransform,
} from 'cc';
import { pigment, inkColor } from '../Palette';
import type { CardTooltipItem } from '../ui/UIEvents';
import {
    applySerifFont,
    CARD_FACE_TEXT_DENSITY,
    placeCardText,
    prepareCardTextSampling,
    setCardTextFont,
} from './CardFaceAssets';
import {
    tooltipBody,
    tooltipHeading,
    tooltipLines,
    tooltipStatus,
    type tooltipMetrics,
} from './CardTooltipLayout';

const style = pigment.CardHoverTooltip;
const readingFont =
    '"Noto Sans SC Medium", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';
type Metrics = ReturnType<typeof tooltipMetrics>;

/** Read the quiet center of the rule paper already owned by the card prefab. */
export function tooltipPaper(texture?: Texture2D | null): SpriteFrame | null {
    if (!texture) return null;
    const u = texture.width / 768,
        v = texture.height / 600;
    const rect = new Rect(410 * u, 388 * v, 332 * u, 180 * v);
    const frame = new SpriteFrame();
    frame.reset({ texture, rect, originalSize: new Size(rect.width, rect.height) });
    frame.packable = false;
    return frame;
}

function child(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform);
    return node;
}

function label(parent: Node, name: string, title = false) {
    const text = child(parent, name).addComponent(Label);
    if (title) applySerifFont(text);
    else applySerifFont(text, readingFont);
    text.isBold = title;
    text.enableShadow = false;
    text.enableOutline = false;
    text.enableWrapText = true;
    text.overflow = Label.Overflow.RESIZE_HEIGHT;
    text.verticalAlign = Label.VerticalAlign.TOP;
    return text;
}

function measure(
    text: Label,
    content: string | undefined,
    tint: string,
    size: number,
    lineHeight: number,
    x: number,
    width: number,
    { right = false, bodyPadding = 0 }: { right?: boolean; bodyPadding?: number } = {}
) {
    text.node.active = !!content;
    if (!content) return 0;
    const box = text.node.getComponent(UITransform)!;
    box.setAnchorPoint(right ? 1 : 0, 1);
    text.horizontalAlign = right ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.LEFT;
    text.color = inkColor(tint);
    setCardTextFont(text, size, lineHeight);
    const flow = bodyPadding
        ? tooltipBody(content, width, size, bodyPadding)
        : { text: tooltipLines(content, width, size), width };
    text.string = flow.text;
    placeCardText(text, x, 0, flow.width, lineHeight);
    text.updateRenderData(true);
    prepareCardTextSampling(text);
    return Math.ceil(box.height / CARD_FACE_TEXT_DENSITY);
}

function bevel(g: Graphics, width: number, height: number, cut: number, y = 0) {
    const w = width / 2,
        h = height / 2;
    g.moveTo(-w + cut, h + y);
    g.lineTo(w - cut, h + y);
    g.lineTo(w, h - cut + y);
    g.lineTo(w, -h + cut + y);
    g.lineTo(w - cut, -h + y);
    g.lineTo(-w + cut, -h + y);
    g.lineTo(-w, -h + cut + y);
    g.lineTo(-w, h - cut + y);
    g.close();
}

/** One independent block per explanation. All children are passive, so the pointer stays on the card. */
export class CardTooltipBox {
    readonly node: Node;
    readonly title: Label;
    readonly meta: Label;
    readonly status: Label;
    readonly body: Label;
    private readonly surface: Graphics;
    private readonly ink: Graphics;
    private readonly paper?: UITransform;

    constructor(parent: Node, index: number, frame: SpriteFrame | null) {
        const node = (this.node = child(parent, 'TooltipBox' + index));
        this.surface = node.addComponent(Graphics);
        if (frame) {
            const stock = child(node, 'RulePaper').addComponent(Sprite);
            stock.sizeMode = Sprite.SizeMode.CUSTOM;
            stock.spriteFrame = frame;
            this.paper = stock.node.getComponent(UITransform)!;
        }
        this.ink = child(node, 'Rim').addComponent(Graphics);
        this.title = label(node, 'Title', true);
        this.meta = label(node, 'Meta');
        this.status = label(node, 'Status');
        this.body = label(node, 'Body');
        node.active = false;
    }

    layout(entry: CardTooltipItem, m: Metrics) {
        this.node.active = true;
        const { width, padding, vertical } = m;
        const inner = width - 2 * padding,
            left = -inner / 2;
        const { titleWidth, metaWidth, inline } = tooltipHeading(entry.title, entry.meta, m);
        const titleH = measure(
            this.title,
            entry.title,
            style.title,
            m.title,
            m.title + 6,
            left,
            inline ? inner - metaWidth - 12 : inner
        );
        const metaH = measure(
            this.meta,
            entry.meta,
            style.meta,
            m.meta,
            m.meta + 7,
            inline ? -left : left,
            inline ? metaWidth : inner,
            { right: inline }
        );
        const statusH = measure(
            this.status,
            tooltipStatus(entry.status),
            entry.statusTone === 'unmet' ? style.muted : style.status,
            m.status,
            m.status + 7,
            left,
            inner
        );
        const bodyH = measure(
            this.body,
            entry.body,
            style.body,
            m.body,
            m.body + m.leading,
            left,
            inner,
            { bodyPadding: padding }
        );
        const metaY = inline ? 4 : titleH + 1;
        const statusY = Math.max(titleH + 1, metaH ? metaY + metaH : 0);
        const bodyY = statusY + (statusH ? statusH + 2 : 0);
        const height = vertical * 2 - 1 + bodyY + bodyH;
        const top = height / 2 - vertical;
        const setY = (text: Label, y: number) =>
            text.node.setPosition(text.node.position.x, top - y);
        setY(this.title, 0);
        setY(this.meta, metaY);
        setY(this.status, statusY);
        setY(this.body, bodyY);
        this.node.getComponent(UITransform)!.setContentSize(width, height);
        this.draw(width, height, entry.meta ? 0 : titleWidth + padding + 12, top - m.title * 0.72);
        return height;
    }

    private draw(w: number, h: number, ruleStart: number, ruleY: number) {
        const g = this.surface,
            ink = this.ink;
        g.clear();
        ink.clear();
        g.fillColor = inkColor(style.shadow);
        bevel(g, w + 2, h + 2, 7, -3);
        g.fill();
        g.fillColor = inkColor(style.paper);
        bevel(g, w, h, 6);
        g.fill();
        this.paper?.setContentSize(w - 8, h - 8);
        ink.fillColor = inkColor(style.shade);
        bevel(ink, w - 3, h - 3, 5);
        ink.fill();
        ink.lineWidth = 1;
        ink.strokeColor = inkColor(style.edge);
        bevel(ink, w - 3, h - 3, 5);
        ink.stroke();
        // The lit bevels match the top-left light on the hand frame.
        ink.strokeColor = inkColor(style.corner);
        const x = (w - 3) / 2,
            y = (h - 3) / 2;
        ink.moveTo(-x, y - 14);
        ink.lineTo(-x, y - 5);
        ink.lineTo(-x + 5, y);
        ink.lineTo(-x + 28, y);
        ink.stroke();
        if (!ruleStart || w - ruleStart < 38) return;
        const line = inkColor(style.hairline),
            length = w - ruleStart - 17;
        ink.lineWidth = 0.85;
        for (let i = 0; i < 12; i++) {
            ink.strokeColor = new Color(
                line.r,
                line.g,
                line.b,
                Math.round((line.a * (12 - i)) / 12)
            );
            ink.moveTo(-w / 2 + ruleStart + (length * i) / 12, ruleY);
            ink.lineTo(-w / 2 + ruleStart + (length * (i + 1)) / 12, ruleY);
            ink.stroke();
        }
    }
}
