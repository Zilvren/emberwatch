import { Color, Graphics, Node, UITransform, Vec3 } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { inkColor, pigment } from '../Palette';
import {
    drawStrike,
    StrikeSequence,
    strikeSize,
    type StrikePigment,
    type DrawFacet,
} from './StrikeMotion';

const settings = motion.strike;

interface Sweep {
    node: Node;
    brush: Graphics;
    draw: DrawFacet;
    size: number;
    age: number;
}

/** Draw in the flight layer so an outgoing card cannot mask the next blade. */
export class StrikeFlash {
    private readonly sequence = new StrikeSequence();
    private readonly live: Sweep[] = [];
    private readonly colors: Record<StrikePigment, Color> = {
        strikeRim: inkColor(pigment.BattleControls.strikeRim),
        strikeEdge: inkColor(pigment.BattleControls.strikeEdge),
        strikeIvory: inkColor(pigment.BattleControls.strikeIvory),
        strikeCore: inkColor(pigment.BattleControls.strikeCore),
    };

    hit(parent: Node, anchor: Vec3, body: UITransform, slot: number): void {
        const at = parent.getComponent(UITransform)!.convertToNodeSpaceAR(anchor);
        const cut = this.sequence.next(slot, settings);
        const size = strikeSize(body.width, body.height, settings);
        const node = new Node('StrikeFlash');
        node.layer = parent.layer;
        node.addComponent(UITransform);
        node.setPosition(at.x + cut.x * size, at.y + cut.y * size, 0);
        node.angle = cut.angle;
        const brush = node.addComponent(Graphics);
        parent.addChild(node);
        const draw: DrawFacet = (pigment, opacity, front, rear, radius) => {
            const color = this.colors[pigment];
            color.a = Math.round(255 * opacity);
            brush.fillColor = color;
            const mid = (front + rear) * 0.5;
            brush.moveTo(rear, 0);
            brush.lineTo(mid, radius);
            brush.lineTo(front, 0);
            brush.lineTo(mid, -radius);
            brush.close();
            brush.fill();
        };
        this.live.push({ node, brush, draw, size, age: 0 });
        drawStrike(0, size, settings, draw);
    }

    tick(dt: number): void {
        for (let i = this.live.length - 1; i >= 0; --i) {
            const s = this.live[i];
            s.age += dt;
            if (!s.node.isValid || s.age >= settings.life) {
                this.remove(i);
                continue;
            }
            s.brush.clear();
            drawStrike(s.age, s.size, settings, s.draw);
        }
    }

    clear(): void {
        while (this.live.length) this.remove(this.live.length - 1);
        this.sequence.leaveBattle();
    }

    private remove(index: number) {
        const [s] = this.live.splice(index, 1);
        if (s.node.isValid) {
            s.node.active = false;
            s.node.destroy();
        }
    }
}
