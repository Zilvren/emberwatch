import { Graphics, Node, Sprite } from 'cc';
import { hex, makeNode } from './MapGraphics';
import type { TerrainFilter } from './TerraceArt';
import scene from '../../../config/presentation/terrace.json';

// Local coordinates follow the approved pennant's 274 × 303 drawing.
// The staff and lashings are rigid. A travelling fold reaches the hem last.
export class TerraceFlag {
    private readonly fabric: Graphics;
    private readonly root: Node;
    private readonly still: Sprite;
    private last = -1;

    constructor(
        node: Node,
        extent: number,
        private readonly filter: TerrainFilter,
        private readonly x: number
    ) {
        this.still = node.getComponent(Sprite)!;
        this.root = makeNode(node, 'WindFlag');
        const s = extent / 303;
        this.root.setScale(s, s, 1);
        this.fabric = makeNode(this.root, 'Cloth').addComponent(Graphics);
        const staff = makeNode(this.root, 'Staff').addComponent(Graphics);
        staff.lineCap = Graphics.LineCap.ROUND;
        const line = (x: number, y: number, u: number, v: number, width: number, color: string) => {
            staff.lineWidth = width;
            staff.strokeColor = hex(color);
            staff.moveTo(x, y);
            staff.lineTo(u, v);
            staff.stroke();
        };
        line(-117, 130, -71, -135, 34, '#141623');
        line(-117, 130, -71, -135, 22, '#683e31');
        line(-121, 131, -77, -132, 11, '#ac6844');
        line(-121, 133, -120, 127, 14, '#edac6f');
        line(-116, 137, -122, 135, 7, '#ffe3ab');
        for (const [x, y] of [
            [-113, 112],
            [-110, 97],
            [-91, -16],
            [-88, -31],
        ]) {
            line(x - 13, y - 4, x + 13, y + 4, 17, '#281d20');
            line(x - 13, y - 4, x + 13, y + 4, 10, '#ad7140');
            line(x - 11, y - 1, x + 11, y + 5, 5, '#ffdb95');
        }
        this.update();
    }

    update() {
        const strength = scene.interface.flagWind;
        const moving = !this.filter.reduced && !!strength && !!scene.ambience.speed;
        this.root.active = moving;
        this.still.enabled = !moving;
        if (!moving) return;
        const time = this.filter.windTime;
        if (time - this.last < 1 / 30) return;
        this.last = time;
        const g = this.fabric;
        g.clear();
        // A tapered sail has two tied corners. Displacement and slack grow
        // toward its free end. Lower fibres lag the upper edge in a gust.
        const gust = this.filter.forest.gustAt(this.x);
        const point = (x: number, y: number) => {
            const u = Math.max(0, (x + 90) / 222);
            const phase = time * 3.45 - u * 5.3 + y * 0.006;
            const lift =
                strength *
                u *
                (Math.sin(phase) * (14 + gust * 4) + 4 * Math.sin(phase * 1.71) + gust * 7);
            const slack = strength * u * u * (4.5 + 4 * Math.cos(phase));
            return [x - slack, y + lift] as const;
        };
        const draw = (fill: string, outline = false) => {
            g.fillColor = hex(fill);
            if (outline) {
                g.lineWidth = 14;
                g.strokeColor = hex('#0d1724');
                g.stroke();
            }
            g.fill();
        };
        const move = (x: number, y: number) => g.moveTo(...point(x, y));
        const line = (x: number, y: number) => g.lineTo(...point(x, y));
        const curve = (a: number, b: number, c: number, d: number, x: number, y: number) =>
            g.bezierCurveTo(...point(a, b), ...point(c, d), ...point(x, y));
        const crest = 98 + strength * 6 * Math.sin(time * 3.45);
        move(-101, 103);
        curve(-44, 78, -38, crest + 15, 8, 78);
        curve(50, 40, 36, 82, 95, 60);
        curve(116, 53, 127, 40, 131, 28);
        curve(53, 51, 70, -2, 21, -19);
        curve(-11, -34, -40, -9, -81, -27);
        g.close();
        draw('#17616c', true);
        move(-99, 101);
        curve(-45, 78, -38, crest + 14, 8, 77);
        curve(46, 45, 47, 76, 92, 59);
        line(120, 38);
        curve(42, 65, 19, -19, -82, -16);
        line(-51, 46);
        g.close();
        draw('#349393');
        move(-94, 97);
        curve(-47, 79, -35, crest + 11, 0, 80);
        line(-44, 64);
        g.close();
        draw('#80c6b7');
        move(-86, 92);
        line(-44, 64);
        line(-70, -2);
        line(-77, 38);
        g.close();
        draw('#226e78');
        move(-79, -13);
        curve(-12, 11, 16, -5, 63, 27);
        curve(23, -44, -25, -2, -79, -24);
        g.close();
        draw('#104452');
        move(-40, -6);
        line(13, 48);
        line(77, 53);
        line(18, 19);
        g.close();
        draw('#57aca5');
        move(-81, -12);
        curve(-10, 98, -16, 14, 91, 58);
        curve(12, 5, -11, 62, -81, -12);
        g.close();
        draw('#ffebc6');
        move(-56, 14);
        line(-24, 40);
        line(-38, 37);
        g.close();
        draw('#eab87f');
    }
}
