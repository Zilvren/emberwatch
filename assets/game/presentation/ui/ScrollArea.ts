import { Graphics, Mask, Node, ScrollView, UITransform } from 'cc';
import { inkColor, pigment } from '../Palette';
const bounds = (n: Node) => n.getComponent(UITransform)!;

/** A clipped native scroll surface. Retain the offset during selection and detail views. */
export class ScrollArea {
    readonly root: Node;
    readonly content: Node;
    readonly scroll: ScrollView;
    private readonly thumb: Node;
    private readonly paint: Graphics;
    private key?: string;
    private width = 0;
    private height = 0;
    private length = 0;
    constructor(parent: Node | ScrollView, name: string) {
        if (parent instanceof ScrollView) {
            this.scroll = parent;
            this.root = parent.node;
            this.content = parent.content!;
        } else {
            this.root = this.part(parent, name);
            this.root.active = false;
            this.root.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
            this.content = this.part(this.root, 'Content');
            bounds(this.content).setAnchorPoint(0.5, 1);
            this.scroll = this.root.addComponent(ScrollView);
            this.scroll.content = this.content;
        }
        this.scroll.horizontal = false;
        this.scroll.vertical = true;
        this.scroll.cancelInnerEvents = true;
        this.thumb = this.part(this.root, 'ScrollPosition');
        this.paint = this.thumb.addComponent(Graphics);
        this.root.on(ScrollView.EventType.SCROLLING, this.sync, this);
    }
    private part(parent: Node, name: string) {
        const n = new Node(name);
        n.layer = parent.layer;
        n.parent = parent;
        n.addComponent(UITransform).setContentSize(2, 2);
        return n;
    }
    fit(key: string, w: number, h: number, length: number, x = 0, y = 0) {
        const changed = this.key !== key;
        this.root.setPosition(x, y);
        this.root.active = true;
        const actual = Math.max(h, length);
        if (!changed && w === this.width && h === this.height && actual === this.length) return;
        const offset = changed ? 0 : this.scroll.getScrollOffset().y;
        this.scroll.stopAutoScroll();
        this.key = key;
        this.width = w;
        this.height = h;
        this.length = actual;
        bounds(this.root).setContentSize(w, h);
        bounds(this.content).setContentSize(w, actual);
        this.content.setPosition(0, h / 2 + Math.min(Math.max(0, offset), actual - h));
        this.thumb.active = actual > h + 1;
        this.paint.clear();
        if (this.thumb.active) {
            this.paint.fillColor = inkColor(pigment.Victory.line);
            this.paint.rect(-1, -this.thumbHeight, 2, this.thumbHeight);
            this.paint.fill();
            this.sync();
        }
    }
    private get thumbHeight() {
        return Math.max(28, (this.height * this.height) / this.length);
    }
    private sync() {
        if (!this.thumb.active) return;
        const t = Math.max(
            0,
            Math.min(1, this.scroll.getScrollOffset().y / (this.length - this.height))
        );
        this.thumb.setPosition(
            this.width / 2 - 5,
            this.height / 2 - t * (this.height - this.thumbHeight)
        );
    }
    reset() {
        this.key = undefined;
        this.scroll.stopAutoScroll();
    }
    dispose() {
        this.root.active = false;
        this.root.destroy();
    }
}
