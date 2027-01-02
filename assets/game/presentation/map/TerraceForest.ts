import { Color, Node, SpriteFrame, UITransform } from 'cc';
import layout from '../../../config/presentation/terrace.json';
import wind from '../../../config/presentation/battle-breeze.json';
import { BranchWind } from '../effects/BranchWind';
import { makeNode, makeSprite } from './MapGraphics';
import { forestBands, forestCuts, forestTints, type ForestPart, treeRigs } from './TerraceCanopy';

type Hinge = { node: Node; part: ForestPart; x: number; span: number };

/** A single sorted sprite batch under the fog. Retain it across route redraws.
 * Each branch rotates about its own attachment to the crown. The trunk and
 * contact shadow remain rooted in the untrimmed 3840 x 2160 coordinate space. */
export class TerraceForest {
    private readonly hinges: Hinge[] = [];
    private readonly breeze = new BranchWind(wind.scenes.surface);
    private root?: Node;
    private resting = true;

    bind(parent: Node, width: number, height: number, frames: SpriteFrame[]) {
        if (!this.root) {
            this.root = makeNode(parent, 'TerraceForest', 3840, 2160);
            for (const band of forestBands) {
                if (!layout.forest[band]) continue;
                const layer = makeNode(this.root, band);
                const shade = makeNode(layer, 'Contact');
                for (const tree of treeRigs) {
                    if (tree.band !== band) continue;
                    const { x, foot, trunk, crown, shadow, branches, haze } = tree;
                    const ground = this.place(shade, frames, shadow, new Color(...forestTints[0], Math.round(108 * haze)));
                    ground.setPosition(x - 1920 + shadow.x, 1080 - foot + shadow.y);
                    const group = makeNode(layer, 'Tree-' + x + '-' + foot);
                    group.setPosition(x - 1920, 1080 - foot);
                    const alpha = Math.round(haze * 255);
                    const [r,g,b] = forestTints[tree.leaves];
                    const color = new Color(r, g, b, alpha);
                    this.place(group, frames, trunk, new Color(...forestTints[1], alpha));
                    const foliage = makeNode(group, crown.name);
                    foliage.setPosition(crown.x, crown.y);
                    if (crown.mirror) foliage.setScale(-1, 1, 1);
                    this.hinge(foliage, crown, x);
                    for (const branch of branches) {
                        const tip = this.place(foliage, frames, branch, color);
                        this.hinge(tip, branch, x);
                    }
                    // Draw the core last, concealing the cut ends of the sprays.
                    this.place(foliage, frames, {...crown, name:'Core', x:0, y:0, mirror:false}, color);
                }
            }
        } else this.root.parent = parent;
        this.root.setScale(width / 3840, height / 2160, 1);
    }

    private place(parent: Node, frames: SpriteFrame[], p: ForestPart, color: Color) {
        const [, , w, h, ox, oy] = forestCuts[p.tile];
        const n = makeSprite(parent, p.name, frames[p.tile], p.w, p.h, color).node;
        n.getComponent(UITransform)!.setAnchorPoint(ox / w, 1 - oy / h);
        n.setPosition(p.x, p.y);
        if (p.mirror) n.setScale(-1, 1, 1);
        n.angle = p.angle;
        return n;
    }

    private hinge(node: Node, part: ForestPart, x: number) {
        const scale = wind.width / 3840;
        this.hinges.push({node, part, x: x * scale, span: part.w * scale * (part.mirror ? -1 : 1)});
    }

    update(elapsed: number, strength: number) {
        if (!this.root?.parent || (!strength && this.resting)) return;
        this.resting = strength === 0;
        this.breeze.sample(elapsed);
        for (const {node, part, x, span} of this.hinges) {
            node.angle = part.angle + this.breeze.swing(x, span, part.phase) * strength * part.response;
        }
    }

    /** Sample the canopy's local gust at a normalized map longitude. */
    gustAt(u: number) {
        return this.breeze.swing(u * wind.width, 60, 0) * layout.ambience.trees;
    }

    detach() {
        this.root?.removeFromParent();
    }

    destroy() {
        if (this.root?.isValid) this.root.destroy();
        this.root = undefined;
        this.hinges.length = 0;
    }
}
