import { pigment, inkColor } from '../Palette';
import { _decorator, Color, Component, Graphics, Node, Sprite, UITransform } from 'cc';
const { ccclass, property, requireComponent, executeInEditMode } = _decorator;

/** Quiet paper geometry. Edge variation is fixed, so it never jitters between frames. */
@ccclass('PaperPanel')
@executeInEditMode
@requireComponent(Graphics)
export class PaperPanel extends Component {
    @property(Color) fill = inkColor(pigment.PaperPanel.fill);
    @property(Color) line = inkColor(pigment.PaperPanel.line);
    @property(Color) innerLine = inkColor(pigment.PaperPanel.innerLine);
    @property lineWidth = 1.2;
    @property corner = 5;
    @property(Sprite) artwork: Sprite | null = null;
    fieldStock = false;
    metalTrim = false;
    primaryTrim = false;
    onEnable(): void {
        this.node.on(Node.EventType.SIZE_CHANGED, this.redraw, this);
        this.redraw();
    }
    onDisable(): void {
        this.node.off(Node.EventType.SIZE_CHANGED, this.redraw, this);
    }
    redraw(): void {
        const g = this.getComponent(Graphics),
            size = this.getComponent(UITransform)?.contentSize;
        if (!g || !size) return;
        g.clear();
        if (this.artwork) {
            this.artwork.getComponent(UITransform)?.setContentSize(size);
            return;
        }
        const w = size.width / 2,
            h = size.height / 2,
            r = Math.min(this.corner, w * 0.35, h * 0.35);
        g.fillColor = this.fill;
        g.strokeColor = this.line;
        g.lineWidth = this.lineWidth;
        if (this.metalTrim) {
            g.moveTo(-w + r, -h);
            g.lineTo(w - r, -h);
            g.lineTo(w, -h + r);
            g.lineTo(w, h - r);
            g.lineTo(w - r, h);
            g.lineTo(-w + r, h);
            g.lineTo(-w, h - r);
            g.lineTo(-w, -h + r);
            g.close();
            g.fill();
            g.stroke();
            const inset = Math.min(4, h * 0.22);
            const ir = Math.max(2, r - inset * 0.65);
            g.strokeColor = this.innerLine;
            g.lineWidth = 0.85;
            g.moveTo(-w + inset, -h + inset + ir);
            g.lineTo(-w + inset, h - inset - ir);
            g.lineTo(-w + inset + ir, h - inset);
            g.lineTo(w - inset - ir, h - inset);
            g.lineTo(w - inset, h - inset - ir);
            g.lineTo(w - inset, -h + inset + ir);
            g.lineTo(w - inset - ir, -h + inset);
            g.lineTo(-w + inset + ir, -h + inset);
            g.close();
            g.stroke();
            if (this.primaryTrim && this.fill.a > 0 && size.width >= 88 && size.height >= 34) {
                // Structural inward copper bevel brackets echoing BattleControls 'End Turn' stops.
                const edgeX = w - Math.min(13, Math.max(8, size.width * 0.065));
                const arm = Math.min(5.5, h * 0.26);
                g.strokeColor = this.line;
                g.lineWidth = 1.1;
                for (const side of [-1, 1]) {
                    g.moveTo(side * (edgeX - 3.5), arm);
                    g.lineTo(side * edgeX, 0);
                    g.lineTo(side * (edgeX - 3.5), -arm);
                    g.stroke();
                }
            }
            return;
        }
        g.moveTo(-w + r, -h);
        g.lineTo(w - r, -h + 0.35);
        g.lineTo(w, -h + r);
        g.lineTo(w - 0.3, h - r);
        g.lineTo(w - r, h);
        g.lineTo(-w + r, h - 0.25);
        g.lineTo(-w, h - r);
        g.lineTo(-w + 0.25, -h + r);
        g.close();
        g.fill();
        g.stroke();
        if (this.fieldStock) {
            g.strokeColor = inkColor(pigment.PaperPanel.redrawGStrokeColor);
            g.lineWidth = 2;
            g.moveTo(-w + 4, h - 29);
            g.lineTo(-w + 4, h - 9);
            g.lineTo(-w + 9, h - 4);
            g.lineTo(-w + 34, h - 4);
            g.stroke();
            g.lineWidth = 1.3;
            for (let i = 0; i < 3; i++) {
                g.moveTo(w - 11 - i * 5, -h + 5);
                g.lineTo(w - 6 - i * 5, -h + 10);
            }
            g.stroke();
        }
        g.strokeColor = this.innerLine;
        g.lineWidth = 0.65;
        g.moveTo(-w + 8, h - 5);
        g.lineTo(w - 8, h - 5.3);
        g.stroke();
    }
}
