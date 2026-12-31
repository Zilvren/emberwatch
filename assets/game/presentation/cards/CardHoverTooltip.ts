import { Node, Tween, tween, UIOpacity, UITransform, Vec3, view, type Texture2D } from 'cc';
import motion from '../../../config/presentation/motion.json';
import type { CardTooltipItem, CardTooltipRequest } from '../ui/UIEvents';
import { CardTooltipBox, tooltipPaper } from './CardTooltipBox';
import { tooltipMetrics, tooltipPosition } from './CardTooltipLayout';

const config = motion.cards;
export const CARD_TOOLTIP_DELAY = config.tooltipDelay;
const MAX_TOOLTIP_BOXES = config.tooltipCount;

/** A single dwell timer and a pool of independently measured, vertically stacked notes. */
export class CardHoverTooltip {
    private readonly layer: Node;
    private readonly opacity: UIOpacity;
    private readonly boxes: CardTooltipBox[] = [];
    private readonly paper: ReturnType<typeof tooltipPaper>;
    private anchor: Node | null = null;
    private keepClear?: Node;
    private entries: readonly CardTooltipItem[] = [];
    private reduced = false;
    private pendingShow = false;
    private pendingElapsed = 0;
    private stackHeight = 0;
    private sheetWidth = 0;
    private side: 'left' | 'right' | 'none' = 'none';
    private windowWidth = 1440;
    private windowHeight = 900;
    private unitsPerPixel = 1;

    constructor(
        private readonly root: Node,
        texture?: Texture2D | null
    ) {
        this.layer = new Node('CardHoverTooltipLayer');
        this.layer.layer = root.layer;
        root.addChild(this.layer);
        this.layer.addComponent(UITransform);
        this.opacity = this.layer.addComponent(UIOpacity);
        this.layer.active = false;
        this.paper = tooltipPaper(texture);
        for (let i = 0; i < MAX_TOOLTIP_BOXES; i++)
            this.boxes.push(new CardTooltipBox(this.layer, i, this.paper));
    }

    handle(request: CardTooltipRequest): void {
        if (
            !request.active ||
            !request.entries.length ||
            !request.anchor?.isValid ||
            !request.anchor.activeInHierarchy
        ) {
            if (!request.active) this.hide(request.anchor);
            else this.hide();
            return;
        }
        const sameAnchor = this.anchor === request.anchor;
        this.keepClear = request.keepClear;
        this.entries = request.entries.slice(0, MAX_TOOLTIP_BOXES);
        this.reduced = !!request.reduced;

        if (sameAnchor) {
            if (this.layer.active) this.layoutBoxes();
            return;
        }

        // Switching cards clears the old popup and starts a fresh dwell interval.
        Tween.stopAllByTarget(this.opacity);
        this.opacity.opacity = 255;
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
        this.keepClear = undefined;
        this.entries = [];
        this.pendingShow = false;
        this.pendingElapsed = 0;
        this.stackHeight = 0;
        this.side = 'none';
        Tween.stopAllByTarget(this.opacity);
        this.opacity.opacity = 255;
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

    fitWindow(width: number, height: number, unitsPerPixel = 1): void {
        this.unitsPerPixel = unitsPerPixel;
        this.windowWidth = width;
        this.windowHeight = height;
        if (this.layer.active && this.anchor?.isValid && this.anchor.activeInHierarchy) {
            this.layoutBoxes();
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
                delayRemaining: Math.max(
                    0,
                    Number((CARD_TOOLTIP_DELAY - this.pendingElapsed).toFixed(2))
                ),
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
        Tween.stopAllByTarget(this.opacity);
        if (this.layer.isValid) this.layer.destroy();
        this.paper?.destroy();
    }

    private reveal(): void {
        if (!this.anchor?.activeInHierarchy || !this.entries.length) return this.hide();
        this.layer.setSiblingIndex(this.root.children.length - 1);
        this.layer.active = true;
        this.layoutBoxes();
        Tween.stopAllByTarget(this.opacity);
        // Preserve the reveal time without resizing glyphs between subpixels.
        this.opacity.opacity = this.reduced ? 255 : 0;
        if (!this.reduced)
            tween(this.opacity).to(0.08, { opacity: 255 }, { easing: 'quadOut' }).start();
    }

    private layoutBoxes(): void {
        const room = Math.max(1, this.windowHeight - 100);
        const displayHeight = this.windowHeight / this.unitsPerPixel;
        const maxWidth = Math.max(1, this.windowWidth - 28);
        this.boxes.forEach((box, i) => {
            if (!this.entries[i]) box.node.active = false;
        });
        for (let pass = 0; pass <= 4; pass++) {
            const metrics = tooltipMetrics(config, displayHeight, pass);
            metrics.width = Math.min(metrics.width, maxWidth);
            const heights = this.entries.map((entry, i) => this.boxes[i].layout(entry, metrics));
            const height =
                heights.reduce((sum, h) => sum + h, 0) +
                Math.max(0, heights.length - 1) * metrics.gap;
            if (height > room && pass < 4) continue;
            const scale = Math.min(1, room / height);
            this.sheetWidth = metrics.width * scale;
            this.stackHeight = height * scale;
            this.layer.setScale(scale, scale, 1);
            this.layer.getComponent(UITransform)!.setContentSize(metrics.width, height);
            let y = height / 2;
            for (const [i, h] of heights.entries()) {
                this.boxes[i].node.setPosition(0, y - h / 2, 0);
                y -= h + metrics.gap;
            }
            break;
        }
        this.positionLayer();
    }

    private positionLayer(): void {
        const root = this.root.getComponent(UITransform);
        const anchor = this.anchor?.getComponent(UITransform);
        if (!root || !anchor || this.stackHeight <= 0) return this.hide();
        const bounds = anchor.getBoundingBoxToWorld();
        const low = root.convertToNodeSpaceAR(new Vec3(bounds.xMin, bounds.yMin, 0));
        const high = root.convertToNodeSpaceAR(new Vec3(bounds.xMax, bounds.yMax, 0));
        const avoid = this.keepClear?.activeInHierarchy
            ? this.keepClear.getComponent(UITransform)?.getBoundingBoxToWorld()
            : null;
        if (avoid) {
            const right = root.convertToNodeSpaceAR(new Vec3(avoid.xMax, avoid.yMax, 0)).x;
            if (right + config.anchorGap + this.sheetWidth <= this.windowWidth / 2 - 14)
                high.x = Math.max(high.x, right);
        }
        const pose = tooltipPosition(
            { left: low.x, right: high.x, top: high.y },
            this.sheetWidth,
            this.stackHeight,
            this.windowWidth,
            this.windowHeight,
            config.anchorGap,
            1 / Math.max(0.01, view.getScaleX())
        );
        this.side = pose.side;
        const pos = this.layer.position;
        if (pos.x !== pose.x || pos.y !== pose.y) this.layer.setPosition(pose.x, pose.y, 0);
    }
}
