import { pigment, inkColor } from '../Palette';
import motion from '../../../config/presentation/motion.json';
import { Color, Graphics, Label, Node, Tween, tween, UITransform, Vec2, Vec3 } from 'cc';
import type { CardTooltipItem, CardTooltipRequest } from '../ui/UIEvents';

/** Seconds of continuous hover before the full-text inspection stack reveals beside a card. */
export const CARD_TOOLTIP_DELAY = motion.cards.tooltipDelay;

const TOOLTIP_FONT = '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif';
const MAX_TOOLTIP_BOXES = motion.cards.tooltipCount;
const BOX_WIDTH = motion.cards.tooltipWidth;
const BOX_PAD_X = 15;
const BOX_PAD_Y = 12;
const BOX_GAP = motion.cards.boxGap;
const ANCHOR_GAP = motion.cards.anchorGap;
const CORNER_RADIUS = 5;

interface TooltipBoxView {
    node: Node;
    bg: Graphics;
    title: Label;
    meta: Label;
    status: Label;
    body: Label;
}

const NO_LINE_START = new Set(['，', '。', '、', '：', '；', '！', '？', '）', '】', '」', '》', '·']);

function estimateWrappedHeight(text: string, maxWidth: number, fontSize: number, lineHeight: number): number {
    const paragraphs = text.split('\n');
    let lines = 0;
    for (const paragraph of paragraphs) {
        if (!paragraph) {
            lines += 1;
            continue;
        }
        let width = 0;
        let paraLines = 1;
        for (const ch of Array.from(paragraph)) {
            const cw = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? fontSize : fontSize * 0.54;
            if (width + cw > maxWidth && width > 0 && !NO_LINE_START.has(ch)) {
                paraLines += 1;
                width = cw;
            } else {
                width += cw;
            }
        }
        lines += paraLines;
    }
    return Math.max(lineHeight, lines * lineHeight);
}

/**
 * Scheme 2 minimal split tooltip stack:
 * Uniform quiet dark-slate rounded boxes with a subtle 1px border (zero ornament clutter),
 * revealing beside any hovered card after continuous hover exceeds 1.5s.
 */
export class CardHoverTooltip {
    private readonly layer: Node;
    private readonly boxes: TooltipBoxView[] = [];
    private anchor: Node | null = null;
    private entries: readonly CardTooltipItem[] = [];
    private reduced = false;
    private pendingShow = false;
    private pendingElapsed = 0;
    private stackHeight = 0;
    private side: 'left' | 'right' | 'none' = 'none';
    private windowWidth = 1440;
    private windowHeight = 900;

    constructor(private readonly root: Node) {
        this.layer = new Node('CardHoverTooltipLayer');
        this.layer.layer = root.layer;
        root.addChild(this.layer);
        this.layer.addComponent(UITransform);
        this.layer.active = false;

        for (let i = 0; i < MAX_TOOLTIP_BOXES; i++) {
            this.boxes.push(this.createBox(i));
        }
    }

    private createBox(index: number): TooltipBoxView {
        const node = new Node(`TooltipBox${index}`);
        node.layer = this.layer.layer;
        this.layer.addChild(node);
        node.addComponent(UITransform);
        const bg = node.addComponent(Graphics);

        const makeLabel = (
            name: string,
            fontSize: number,
            lineHeight: number,
            bold: boolean,
            color: Color,
            align: 'left' | 'right' = 'left'
        ) => {
            const child = new Node(name);
            child.layer = node.layer;
            node.addChild(child);
            const ut = child.addComponent(UITransform);
            ut.setAnchorPoint(align === 'right' ? 1 : 0, 1);
            const label = child.addComponent(Label);
            label.useSystemFont = true;
            label.fontFamily = TOOLTIP_FONT;
            label.fontSize = fontSize;
            label.lineHeight = lineHeight;
            label.isBold = bold;
            label.color = color;
            label.horizontalAlign = align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.LEFT;
            label.verticalAlign = Label.VerticalAlign.TOP;
            label.enableWrapText = true;
            label.overflow = Label.Overflow.RESIZE_HEIGHT;
            label.shadowColor = inkColor(pigment.CardHoverTooltip.createBoxLabelShadowColor);
            label.shadowOffset = new Vec2(0, -1);
            label.shadowBlur = 1.5;
            label.enableShadow = true;
            return label;
        };

        const title = makeLabel('Title', 15, 21, true, new Color().fromHEX(pigment.CardHoverTooltip.createBoxTitle), 'left');
        const meta = makeLabel('Meta', 12, 17, false, new Color().fromHEX(pigment.CardHoverTooltip.createBoxMeta), 'right');
        meta.enableWrapText = false;
        meta.overflow = Label.Overflow.NONE;
        const status = makeLabel('Status', 12, 17, false, new Color().fromHEX(pigment.CardHoverTooltip.createBoxStatus), 'left');
        const body = makeLabel('Body', 14, 20, false, new Color().fromHEX(pigment.CardHoverTooltip.createBoxBody), 'left');
        node.active = false;
        return { node, bg, title, meta, status, body };
    }

    handle(request: CardTooltipRequest): void {
        if (!request.active || !request.entries.length || !request.anchor?.isValid || !request.anchor.activeInHierarchy) {
            if (!request.active) this.hide(request.anchor);
            else this.hide();
            return;
        }
        const sameAnchor = this.anchor === request.anchor;
        this.entries = request.entries.slice(0, MAX_TOOLTIP_BOXES);
        this.reduced = !!request.reduced;

        if (sameAnchor) {
            if (this.layer.active) this.layoutBoxes();
            return;
        }

        // New card hovered: hide any previous popup immediately and arm the 1.5s dwell timer.
        Tween.stopAllByTarget(this.layer);
        this.layer.setScale(1, 1, 1);
        this.layer.active = false;
        this.stackHeight = 0;
        this.side = 'none';
        this.anchor = request.anchor;
        if (request.immediate) {
            this.pendingShow = false;
            this.pendingElapsed = 0;
            this.reveal();
            return;
        }
        this.pendingShow = true;
        this.pendingElapsed = 0;
    }

    tick(dt: number): void {
        if (this.pendingShow) {
            if (!this.anchor?.isValid || !this.anchor.activeInHierarchy) {
                this.hide();
                return;
            }
            this.pendingElapsed += Math.max(0, dt);
            if (this.pendingElapsed >= CARD_TOOLTIP_DELAY) {
                this.pendingShow = false;
                this.reveal();
            }
            return;
        }
        if (!this.layer.active) return;
        if (!this.anchor?.isValid || !this.anchor.activeInHierarchy) {
            this.hide();
            return;
        }
        this.positionLayer();
    }

    hide(anchor?: Node): void {
        if (anchor && this.anchor && this.anchor !== anchor) return;
        this.anchor = null;
        this.entries = [];
        this.pendingShow = false;
        this.pendingElapsed = 0;
        this.stackHeight = 0;
        this.side = 'none';
        Tween.stopAllByTarget(this.layer);
        this.layer.setScale(1, 1, 1);
        this.layer.active = false;
    }

    refresh(): void {
        if (this.pendingShow || this.layer.active) {
            if (!this.anchor?.isValid || !this.anchor.activeInHierarchy) {
                this.hide();
                return;
            }
            if (this.layer.active) this.layoutBoxes();
        }
    }

    fitWindow(width: number, height: number): void {
        this.windowWidth = width;
        this.windowHeight = height;
        if (this.layer.active && this.anchor?.isValid && this.anchor.activeInHierarchy) {
            this.positionLayer();
        }
    }

    inspect(): {
        visible: boolean;
        pending: boolean;
        delayRemaining: number;
        titles: string[];
        side: 'left' | 'right' | 'none';
    } {
        if (this.pendingShow) {
            return {
                visible: false,
                pending: true,
                delayRemaining: Math.max(0, Number((CARD_TOOLTIP_DELAY - this.pendingElapsed).toFixed(2))),
                titles: this.entries.map((entry) => entry.title),
                side: 'none',
            };
        }
        if (!this.layer.active) {
            return { visible: false, pending: false, delayRemaining: 0, titles: [], side: 'none' };
        }
        return {
            visible: true,
            pending: false,
            delayRemaining: 0,
            titles: this.entries.map((entry) => entry.title),
            side: this.side,
        };
    }

    dispose(): void {
        Tween.stopAllByTarget(this.layer);
        if (this.layer.isValid) this.layer.destroy();
    }

    private reveal(): void {
        if (!this.anchor?.isValid || !this.anchor.activeInHierarchy || !this.entries.length) {
            this.hide();
            return;
        }
        this.layer.setSiblingIndex(this.root.children.length - 1);
        this.layer.active = true;
        this.layoutBoxes();
        Tween.stopAllByTarget(this.layer);
        if (this.reduced) {
            this.layer.setScale(1, 1, 1);
        } else {
            this.layer.setScale(0.97, 0.97, 1);
            tween(this.layer)
                .to(0.08, { scale: new Vec3(1, 1, 1) }, { easing: 'quadOut' })
                .start();
        }
    }

    private layoutBoxes(): void {
        const anchor = this.anchor;
        const rootTransform = this.root.getComponent(UITransform);
        const anchorTransform = anchor?.getComponent(UITransform);
        if (!anchor || !rootTransform || !anchorTransform) {
            this.hide();
            return;
        }

        const innerW = BOX_WIDTH - BOX_PAD_X * 2;
        const heights: number[] = [];

        this.boxes.forEach((box, index) => {
            const entry = this.entries[index];
            box.node.active = !!entry;
            if (!entry) return;

            const isMain = entry.kind === 'detail';
            const padY = isMain ? BOX_PAD_Y : BOX_PAD_Y - 1;
            const titleFontSize = isMain ? 15 : 14;
            const titleLineH = isMain ? 21 : 20;
            const bodyFontSize = isMain ? 14 : 13;
            const bodyLineH = isMain ? 20 : 19;

            const hasMeta = !!entry.meta;
            box.meta.node.active = hasMeta;
            let metaReserve = 0;
            if (hasMeta) {
                box.meta.string = entry.meta!;
                box.meta.color = new Color().fromHEX(isMain ? pigment.CardHoverTooltip.createBoxMeta : pigment.CardHoverTooltip.layoutBoxesMetaColor);
                try {
                    box.meta.updateRenderData(true);
                } catch {
                    // Fallback width estimation below.
                }
                const measuredMetaW = box.meta.node.getComponent(UITransform)?.width ?? 0;
                metaReserve = Math.max(measuredMetaW, entry.meta!.length * 9) + 10;
            }

            const titleMaxW = Math.max(88, innerW - metaReserve);
            box.title.fontSize = titleFontSize;
            box.title.lineHeight = titleLineH;
            box.title.color = new Color().fromHEX(isMain ? pigment.CardHoverTooltip.layoutBoxesTitleColor : pigment.CardHoverTooltip.layoutBoxesTitleColor2);
            box.title.string = entry.title;
            const titleUt = box.title.node.getComponent(UITransform)!;
            titleUt.width = titleMaxW;
            try {
                box.title.updateRenderData(true);
            } catch {
                // Headless fallback below.
            }
            const estTitleH = estimateWrappedHeight(entry.title, titleMaxW, titleFontSize, titleLineH);
            const titleH = titleUt.height >= titleLineH && titleUt.height < 120 ? titleUt.height : estTitleH;
            titleUt.setContentSize(titleMaxW, titleH);

            const hasStatus = !!entry.status;
            box.status.node.active = hasStatus;
            let statusH = 0;
            if (hasStatus) {
                box.status.string = entry.status!;
                box.status.color = new Color().fromHEX(entry.statusTone === 'ready' ? pigment.CardHoverTooltip.layoutBoxesStatusColor : pigment.CardHoverTooltip.createBoxStatus);
                box.status.node.getComponent(UITransform)!.setContentSize(innerW, 17);
                statusH = 17;
            }

            box.body.fontSize = bodyFontSize;
            box.body.lineHeight = bodyLineH;
            box.body.color = new Color().fromHEX(isMain ? pigment.CardHoverTooltip.createBoxBody : pigment.CardHoverTooltip.layoutBoxesBodyColor);
            box.body.string = entry.body;
            const bodyUt = box.body.node.getComponent(UITransform)!;
            bodyUt.width = innerW;
            try {
                box.body.updateRenderData(true);
            } catch {
                // Headless fallback below.
            }
            const estBodyH = estimateWrappedHeight(entry.body, innerW, bodyFontSize, bodyLineH);
            const bodyH = bodyUt.height >= bodyLineH && bodyUt.height < 420 ? bodyUt.height : estBodyH;
            bodyUt.setContentSize(innerW, bodyH);

            const afterTitleGap = hasStatus ? 2 : 5;
            const afterStatusGap = hasStatus ? 4 : 0;
            const boxH = Math.ceil(padY + titleH + afterTitleGap + statusH + afterStatusGap + bodyH + padY);
            heights.push(boxH);

            box.node.getComponent(UITransform)!.setContentSize(BOX_WIDTH, boxH);
            const topEdge = boxH / 2 - padY;
            const leftEdge = -BOX_WIDTH / 2 + BOX_PAD_X;
            const rightEdge = BOX_WIDTH / 2 - BOX_PAD_X;

            box.title.node.setPosition(leftEdge, topEdge, 0);
            if (hasMeta) {
                box.meta.node.setPosition(rightEdge, topEdge - 2, 0);
            }
            let cursor = topEdge - titleH - afterTitleGap;
            if (hasStatus) {
                box.status.node.setPosition(leftEdge, cursor, 0);
                cursor -= statusH + afterStatusGap;
            }
            box.body.node.setPosition(leftEdge, cursor, 0);

            this.drawQuietBox(box.bg, BOX_WIDTH, boxH);
        });

        const totalH = heights.reduce((sum, h) => sum + h, 0) + Math.max(0, heights.length - 1) * BOX_GAP;
        this.stackHeight = totalH;
        let cursorY = totalH / 2;
        heights.forEach((boxH, index) => {
            this.boxes[index].node.setPosition(0, cursorY - boxH / 2, 0);
            cursorY -= boxH + BOX_GAP;
        });

        this.positionLayer();
    }

    private positionLayer(): void {
        const anchor = this.anchor;
        const rootTransform = this.root.getComponent(UITransform);
        const anchorTransform = anchor?.getComponent(UITransform);
        if (!anchor || !rootTransform || !anchorTransform || this.stackHeight <= 0) {
            this.hide();
            return;
        }
        const totalH = this.stackHeight;

        const worldBox = anchorTransform.getBoundingBoxToWorld();
        const low = rootTransform.convertToNodeSpaceAR(new Vec3(worldBox.xMin, worldBox.yMin, 0));
        const high = rootTransform.convertToNodeSpaceAR(new Vec3(worldBox.xMax, worldBox.yMax, 0));
        const halfW = this.windowWidth / 2;
        const halfH = this.windowHeight / 2;
        const marginX = 14;

        const rightX = high.x + ANCHOR_GAP + BOX_WIDTH / 2;
        const leftX = low.x - ANCHOR_GAP - BOX_WIDTH / 2;
        const fitsRight = rightX + BOX_WIDTH / 2 <= halfW - marginX;
        this.side = fitsRight ? 'right' : 'left';
        let x = fitsRight ? rightX : leftX;
        x = Math.max(-halfW + BOX_WIDTH / 2 + marginX, Math.min(halfW - BOX_WIDTH / 2 - marginX, x));

        const maxTop = halfH - 84;
        const minBottom = -halfH + 16;
        let centerY = high.y - totalH / 2;
        if (centerY + totalH / 2 > maxTop) centerY = maxTop - totalH / 2;
        if (centerY - totalH / 2 < minBottom) centerY = minBottom + totalH / 2;
        this.layer.setPosition(x, centerY, 0);
    }

    /** Scheme 2: quiet matte dark slate rounded box + restrained 1px muted bronze border, zero extra ornament. */
    private drawQuietBox(g: Graphics, w: number, h: number): void {
        const hw = w / 2;
        const hh = h / 2;
        const r = CORNER_RADIUS;
        g.clear();

        // Soft grounding shadow
        g.fillColor = inkColor(pigment.CardHoverTooltip.drawQuietBoxGFillColor);
        g.roundRect(-hw + 1, -hh - 3, w, h, r + 1);
        g.fill();

        // Quiet matte dark slate body + single crisp 1.15px muted antique bronze outline
        g.fillColor = inkColor(pigment.CardHoverTooltip.drawQuietBoxGFillColor2);
        g.strokeColor = inkColor(pigment.CardHoverTooltip.drawQuietBoxGStrokeColor);
        g.lineWidth = 1.15;
        g.roundRect(-hw, -hh, w, h, r);
        g.fill();
        g.stroke();
    }
}
