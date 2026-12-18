import { pigment } from '../Palette';
import { _decorator, Color, Component, Graphics, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { ButtonAction } from '../ui/ButtonAction';
import type { RoutePointModel } from './RouteMapModel';
import { drawMapSocket } from './TrailEngraving';
const { ccclass, property, requireComponent } = _decorator;
const iconSlots: Record<RoutePointModel['icon'], number> = {
    battle: 0, elite: 1, rest: 2, scavenge: 3, supply: 3, home: 4,
};

@ccclass('RoutePoint')
@requireComponent(Graphics)
export class RoutePoint extends Component {
    @property(ButtonAction) action: ButtonAction | null = null;
    /** Native RoutePoint prefab frames follow iconSlots. */
    @property({ type: [SpriteFrame] }) iconFrames: SpriteFrame[] = [];
    @property({ type: [SpriteFrame] }) labyrinthFrames: SpriteFrame[] = [];
    private data: RoutePointModel | null = null;
    private hovering = false;
    private glyph: Sprite | null = null;
    onEnable(): void {
        this.node.on(Node.EventType.MOUSE_ENTER, this.enter, this);
        this.node.on(Node.EventType.MOUSE_LEAVE, this.leave, this);
    }
    onDisable(): void {
        this.hovering = false;
        this.node.off(Node.EventType.MOUSE_ENTER, this.enter, this);
        this.node.off(Node.EventType.MOUSE_LEAVE, this.leave, this);
    }
    private enter(): void {
        this.hovering = true;
        this.draw();
    }
    private leave(): void {
        this.hovering = false;
        this.draw();
    }
    private labyrinth = false;
    frameFor(icon: RoutePointModel['icon']): SpriteFrame | null {
        const slot = iconSlots[icon];
        return (this.labyrinth && this.labyrinthFrames[slot]) || this.iconFrames[slot] || null;
    }
    show(data: RoutePointModel, readonly = false, labyrinth = false): void {
        this.data = data;
        this.labyrinth = labyrinth;
        const useGlyph = labyrinth || data.icon === 'scavenge' || data.icon === 'supply';
        if (useGlyph && !this.glyph) {
            const node = new Node('MapGlyph');
            node.layer = this.node.layer;
            this.node.addChild(node);
            node.addComponent(UITransform).setContentSize(62, 62);
            this.glyph = node.addComponent(Sprite);
            this.glyph.sizeMode = Sprite.SizeMode.CUSTOM;
            this.glyph.trim = false;
        }
        if (this.glyph) {
            this.glyph.node.active = useGlyph;
            const prominent = data.icon === 'rest' || data.icon === 'elite' ||
                data.state === 'current' || data.state === 'available';
            const size = labyrinth ? prominent ? 56 : 40 : 62;
            this.glyph.node.getComponent(UITransform)!.setContentSize(size, size);
            const frame = this.frameFor(data.icon);
            if (frame && this.glyph.spriteFrame !== frame) this.glyph.spriteFrame = frame;
        }
        if (this.action) {
            this.action.actionId = data.action || 'map-home';
            this.action.disabledOpacity = 255;
            this.action.setEnabled((data.state === 'available' || !!data.resumeRewards) && !readonly && !!data.action);
        }
        this.draw();
    }
    private draw(): void {
        const d = this.data,
            g = this.getComponent(Graphics);
        if (!d || !g) return;
        const active = d.state === 'available' || d.state === 'current',
            visited = d.state === 'visited';
        g.clear();
        if (this.labyrinth) {
            drawMapSocket(g, d);
            if (this.glyph) this.glyph.color = new Color().fromHEX(active ? pigment.RoutePoint.drawGlyphColor :
                visited ? pigment.RoutePoint.drawGlyphColor2 : d.state === 'excluded' ? pigment.RoutePoint.drawGlyphColor3 : pigment.RoutePoint.drawGlyphColor4);
            return;
        }
        const ink = active ? pigment.RoutePoint.drawInk : pigment.RoutePoint.drawInk2;
        g.strokeColor = new Color().fromHEX(ink);
        g.lineWidth = active || this.hovering ? 2.2 : 1.7;
        if (active || visited || this.hovering) {
            g.strokeColor = new Color().fromHEX(active ? pigment.RoutePoint.drawGStrokeColor : pigment.RoutePoint.drawGStrokeColor2);
            for (let i = 0; i <= 36; i++) {
                const a = (i / 36) * Math.PI * 2,
                    r = 38 + Math.sin(a * 3 + 0.7) * 1.3;
                const x = Math.cos(a) * r,
                    y = Math.sin(a) * r;
                if (i === 0) g.moveTo(x, y);
                else g.lineTo(x, y);
            }
            g.stroke();
        }
        g.strokeColor = new Color().fromHEX(ink);
        g.fillColor = new Color().fromHEX(active ? pigment.RoutePoint.drawGFillColor : pigment.RoutePoint.drawGFillColor2);
        const line = (points: number[]) => {
            g.moveTo(points[0], points[1]);
            for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
            g.stroke();
        };
        const shape = (points: number[], fill: string) => {
            g.fillColor = new Color().fromHEX(fill);
            g.moveTo(points[0], points[1]);
            for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
            g.close();
            g.fill();
            g.stroke();
        };
        const paper = active ? pigment.RoutePoint.drawPaper : pigment.RoutePoint.drawPaper2;
        if (d.fieldSymbol === 'buoy') {
            shape([-29, 5, -17, 17, 13, 18, 29, 5, 21, -8, -20, -8], pigment.RoutePoint.drawColor);
            g.fillColor = new Color().fromHEX(pigment.RoutePoint.drawGFillColor3);
            g.circle(-17, 5, 4);
            g.fill();
            line([-17, -7, -24, -19, -31, -20]);
            line([-5, -7, -11, -23, -18, -24]);
            line([12, -7, 20, -19, 28, -20]);
            line([13, 18, 19, 29]);
        } else if (d.fieldSymbol === 'rotor') {
            g.lineWidth = 6;
            for (let i = 0; i < 3; i++) {
                const a = (i * Math.PI * 2) / 3 + 0.18;
                g.arc(0, 0, 25, a, a + 1.52, false);
                g.stroke();
            }
            g.fillColor = new Color().fromHEX(pigment.RoutePoint.drawGFillColor4);
            g.circle(0, 0, 8);
            g.fill();
            g.lineWidth = 2;
            line([-10, 0, 10, 0]);
        } else if (d.icon === 'battle' || d.icon === 'elite') {
            if (d.icon === 'elite') {
                shape([-24, 24, 14, 29, 26, 18, 27, -18, 0, -28, -27, -18], paper);
                shape([14, 29, 24, 35, 34, 22, 26, 18], pigment.RoutePoint.drawColor2);
                g.fillColor = new Color().fromHEX(ink);
                g.rect(-16, 5, 31, 9);
                g.fill();
                for (const x of [-18, 18]) {
                    g.circle(x, -15, 2);
                    g.fill();
                }
                line([-11, -5, 10, -5]);
            } else {
                shape(
                    [
                        -20, 16, -12, 28, 6, 31, 22, 19, 25, 1, 15, -10, 12, -24, -11, -24, -14,
                        -10, -23, -1,
                    ],
                    paper
                );
                g.fillColor = new Color().fromHEX(ink);
                g.ellipse(-8, 8, 5, 6);
                g.ellipse(9, 9, 5, 6);
                g.fill();
                shape([-2, -2, 3, -2, 1, -7], ink);
                line([-11, -14, 12, -14]);
                for (const x of [-5, 2, 8]) line([x, -15, x, -24]);
            }
        } else if (d.icon === 'rest') {
            shape([-25, -24, -22, -16, 24, -25, 22, -31], pigment.RoutePoint.drawColor2);
            shape([-25, -28, -23, -21, 22, -14, 25, -20], pigment.RoutePoint.drawColor2);
            shape(
                [-17, -9, -22, 6, -9, 20, -3, 34, 12, 21, 21, 4, 13, -10],
                active ? pigment.RoutePoint.drawColor3 : pigment.RoutePoint.drawColor4
            );
            shape([-5, -9, -8, 3, 3, 16, 9, 2, 4, -10], pigment.RoutePoint.drawColor5);
        } else if (d.icon === 'home') {
            shape([-22, 1, -22, -26, 23, -26, 23, 1], paper);
            shape([-31, 0, -1, 30, 31, 1, 27, -4, -1, 21, -27, -5], pigment.RoutePoint.drawColor6);
            shape([-8, -26, -8, -7, 8, -7, 8, -26], pigment.RoutePoint.drawColor2);
            line([-18, -10, -12, -10]);
        } else if (this.glyph) this.glyph.color = new Color().fromHEX(ink);
        if (visited) {
            g.strokeColor = new Color().fromHEX(pigment.RoutePoint.drawGStrokeColor3);
            g.lineWidth = 3;
            line([23, 29, 29, 22, 42, 37]);
        }
    }
}
