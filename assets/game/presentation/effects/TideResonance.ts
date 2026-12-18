import { pigment, inkColor } from '../Palette';
import { Graphics, Node, UIOpacity, Vec3, tween } from 'cc';

function mark(layer: Node, name: string, position: Vec3): Graphics {
    const node = new Node(name);
    node.layer = layer.layer;
    node.parent = layer;
    node.setPosition(position);
    const ink = node.addComponent(Graphics);
    ink.strokeColor = inkColor(pigment.TideResonance.markInkStrokeColor);
    return ink;
}
export function ringImpact(layer: Node, at: Vec3, reduced: boolean): void {
    const ink = mark(layer, 'PressureImpact', at);
    ink.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3 + 0.24;
        ink.arc(0, 0, 24, angle, angle + 1.52, false);
        ink.stroke();
    }
    ink.strokeColor = inkColor(pigment.TideResonance.ringImpactInkStrokeColor);
    ink.lineWidth = 2;
    ink.circle(0, 0, 9);
    ink.stroke();
    const node = ink.node;
    if (!reduced) {
        node.setScale(0.65, 0.65, 1);
        tween(node)
            .to(0.16, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'quadOut' })
            .start();
    }
    tween(node.addComponent(UIOpacity))
        .delay(0.07)
        .to(0.15, { opacity: 0 })
        .call(() => node.destroy())
        .start();
}
