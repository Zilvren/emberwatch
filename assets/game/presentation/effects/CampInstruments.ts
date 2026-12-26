import { inkColor, pigment } from '../Palette';
import { Color, Graphics, Mask, Node, Sprite, SpriteFrame, Texture2D, UITransform } from 'cc';
import camp from '../../../config/presentation/camp-presentation.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';

const { plate, instruments: art } = camp;
const { motion, pieces } = art;
const [width, height] = plate.size;
type Piece = keyof typeof pieces;
type Part = Piece | 'tumbler';
type GlowGroup = { root: Node; pool: Sprite[]; used: number };
type Interest = {
    gate: boolean;
    bench: boolean;
    journal: boolean;
    keeper: boolean;
    warehouse: boolean;
};
const targets: Record<Part, keyof Interest> = {
    scroll: 'journal',
    journal: 'journal',
    pen: 'journal',
    ink: 'journal',
    left: 'keeper',
    right: 'keeper',
    stand: 'keeper',
    arm: 'keeper',
    pack: 'warehouse',
    tumbler: 'warehouse',
};

function child(parent: Node, name: string, w: number, h: number) {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(w, h);
    return node;
}

function picture(parent: Node, id: string, frame: SpriteFrame, w: number, h: number) {
    const sprite = child(parent, id, w, h).addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = frame;
    return sprite;
}

function position(node: Node, x: number, y: number) {
    node.setPosition(x - width / 2, height / 2 - y);
}

// The same small radial texture serves as ambient occlusion and reflected light.
function radial() {
    const side = 128;
    const pixels = new Uint8Array(side * side * 4).fill(255);
    for (let y = 0; y < side; y++)
        for (let x = 0; x < side; x++) {
            const dx = (2 * x + 1) / side - 1,
                dy = (2 * y + 1) / side - 1;
            pixels[4 * (y * side + x) + 3] = Math.round(
                255 * Math.max(0, 1 - dx * dx - dy * dy) ** 3
            );
        }
    const texture = new Texture2D();
    texture.reset({ width: side, height: side, format: Texture2D.PixelFormat.RGBA8888 });
    texture.uploadData(pixels);
    const frame = new SpriteFrame();
    frame.texture = texture;
    frame.packable = false;
    return { texture, frame };
}

/** All parts live between CampPainting and Inscriptions. No additional hit
 * regions, input listeners or gameplay state are attached to these sprites. */
export class CampInstruments {
    private readonly root: Node;
    private readonly soft = radial();
    private readonly frames: SpriteFrame[] = [];
    private readonly sprites = {} as Record<Part, Sprite>;
    private readonly parts: Part[] = [];
    private readonly seals: SpriteFrame[];
    private readonly disc: Sprite;
    private readonly shadow: GlowGroup;
    private readonly glows: GlowGroup;
    private readonly ink: Graphics;
    private readonly focus = { journal: 0, keeper: 0, gate: 0, warehouse: 0, bench: 0 };
    private readonly suspension = [0, 0];
    private readonly omega = [0, 0];
    private readonly tint = new Color();
    private beam = motion.balanceRest;
    private velocity = 0;
    private clock = 0;
    private night = false;
    private reduced = false;
    private dirty = true;

    constructor(
        painting: Sprite,
        gear: SpriteFrame,
        balance: SpriteFrame,
        day: SpriteFrame,
        night: SpriteFrame
    ) {
        const root = (this.root = child(painting.node, 'CampInstruments', width, height));
        root.setSiblingIndex(painting.node.getChildByName('Inscriptions')!.getSiblingIndex());
        const lighting = (name: string): GlowGroup => ({
            root: child(root, name, width, height),
            pool: [],
            used: 0,
        });
        this.shadow = lighting('Contact');
        for (const name of Object.keys(pieces) as Piece[]) {
            const { sheet, rect, pin, at, size } = pieces[name];
            const frame = this.cut(sheet === 'gear' ? gear : balance, rect);
            const s = picture(root, name, frame, size[0], size[1]);
            s.node
                .getComponent(UITransform)!
                .setAnchorPoint((pin[0] - rect[0]) / rect[2], 1 - (pin[1] - rect[1]) / rect[3]);
            position(s.node, at[0], at[1]);
            this.sprites[name] = s;
            this.parts.push(name);
        }
        const lock = art.lock;
        this.sprites.tumbler = this.rotor('Lock', this.cut(gear, lock.slice(4, 8)), lock);
        this.parts.push('tumbler');
        this.seals = [day, night].map((f) => this.cut(f, art.seal.slice(4, 8)));
        this.disc = this.rotor('MoonSeal', this.seals[0], art.seal);
        this.glows = lighting('InlayLight');
        const paper = child(root, 'PaperAndGlints', width, height);
        position(paper, 0, 0);
        paper.setScale(1, -1, 1);
        this.ink = paper.addComponent(Graphics);
    }

    private cut(sheet: SpriteFrame, [x, y, w, h]: number[]) {
        const frame = sliceAtlasFrame(sheet, x, y, w, h);
        this.frames.push(frame);
        return frame;
    }
    private rotor(id: string, frame: SpriteFrame, layout: number[]) {
        const [x, y, w, h] = layout;
        const aperture = child(this.root, id, w, h);
        position(aperture, x, y);
        aperture.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
        return picture(aperture, id + 'Axis', frame, layout[8], layout[9]);
    }
    private spot(
        group: GlowGroup,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        g: number,
        b: number,
        a: number,
        angle = 0
    ) {
        let sprite = group.pool[group.used++];
        if (!sprite) {
            sprite = picture(group.root, 'Falloff', this.soft.frame, 2, 2);
            group.pool.push(sprite);
        }
        sprite.node.active = a >= 1;
        if (a < 1) return;
        position(sprite.node, x, y);
        sprite.node.angle = angle;
        sprite.node.setScale(w, h, 1);
        sprite.color = this.tint.set(r, g, b, Math.min(255, Math.round(a)));
    }
    fit(size: UITransform, landscape: boolean, night: boolean) {
        this.root.active = landscape;
        if (!landscape) return;
        this.night = night;
        this.root.setScale(size.width / width, size.height / height, 1);
        this.disc.spriteFrame = this.seals[Number(night)];
        this.shadow.used = 0;
        for (const [x, y, w, h, a, angle] of art.contactShadows)
            this.spot(this.shadow, x, y, w, h, 10, 15, 30, a, angle);
        for (const id of ['camp-skills', 'camp-journal', 'camp-warehouse'] as const) {
            const [, , , , x, y] = plate.marks[id];
            const w = art.labels[id][1],
                chest = id === 'camp-warehouse';
            this.spot(
                this.shadow,
                x,
                y,
                w * 0.88,
                chest ? 26 : 37,
                10,
                15,
                30,
                chest ? 105 : night ? 48 : 65
            );
        }
        this.dirty = true;
    }
    private balance(t: number, dt: number, focus: number, reduced: boolean) {
        const s = this.sprites;
        const [cx, cy] = pieces.arm.at,
            [radius, drop] = art.hook;
        // The two bowls swing about their hooks, never rotating as a rigid bar.
        const rest = reduced
            ? motion.balanceRest
            : motion.balanceRest + 0.48 * Math.sin(t * 1.51) + 0.16 * Math.sin(t * 2.72);
        let left = dt;
        while (left > 0) {
            const step = Math.min(left, 1 / 120);
            left -= step;
            const torque =
                (rest + focus * motion.balanceTilt - this.beam) * motion.stiffness -
                this.velocity * motion.damping;
            this.velocity += torque * step;
            this.beam += this.velocity * step;
            for (let i = 0; i < 2; i++) {
                const acceleration = torque * (i ? -0.126 : 0.115);
                this.omega[i] +=
                    (acceleration -
                        motion.pendulumStiffness * this.suspension[i] -
                        motion.pendulumDamping * this.omega[i]) *
                    step;
                this.suspension[i] += this.omega[i] * step;
            }
        }
        if (reduced) {
            this.beam = rest;
            this.velocity = 0;
            this.suspension.fill(0);
            this.omega.fill(0);
        }
        const th = (this.beam * Math.PI) / 180;
        s.arm.node.angle = -this.beam;
        for (let i = 0; i < 2; i++) {
            const n = i ? s.right.node : s.left.node;
            const dx = i ? radius : -radius;
            position(
                n,
                cx + dx * Math.cos(th) - drop * Math.sin(th),
                cy + dx * Math.sin(th) + drop * Math.cos(th)
            );
            n.angle = -this.suspension[i];
        }
    }
    private paintLight(t: number) {
        const g = this.ink,
            night = this.night,
            j = this.focus.journal,
            b = this.focus.bench,
            market = this.focus.keeper,
            chest = this.focus.warehouse,
            door = this.focus.gate;
        g.clear();
        this.glows.used = 0;
        const warm = (x: number, y: number, w: number, h: number, a: number) =>
            this.spot(this.glows, x, y, w, h, 255, 216, 128, a);
        const cool = (x: number, y: number, w: number, h: number, a: number) =>
            this.spot(this.glows, x, y, w, h, 136, 206, 255, a);
        const arc = (x: number, y: number, r: number, start: number, length: number, a: number) => {
            if (a < 2) return;
            g.strokeColor = new Color(255, 226, 155, a);
            g.lineWidth = 1.6;
            for (let i = 0; i <= 36; i++) {
                const angle = start + (length * i) / 36;
                const px = x + r * Math.cos(angle),
                    py = y + r * Math.sin(angle);
                if (i) g.lineTo(px, py);
                else g.moveTo(px, py);
            }
            g.stroke();
        };
        cool(1232, 411, 101, 85, door * 64 + 12);
        cool(1215, 457, 131, 12, door * 65);
        {
            const [x, y] = art.seal;
            const pulse = 0.5 + 0.5 * Math.sin(t * 0.94);
            warm(x, y, 42, 43, 15 + 12 * pulse + 66 * door);
            warm(x, y, 5, 9, 72 * Math.sin(door * 3.14));
            arc(x, y, 19, -2.9 + 0.51 * door, 1.23, 35 + 151 * door);
            if (door > 0.015)
                for (let sign of [-1, 1]) {
                    const angle = 1.48 * door;
                    const x = art.seal[0] + sign * 212 * Math.sin(angle),
                        y = 293 - 212 * Math.cos(angle);
                    warm(x, y, 15, 15, 112 * Math.sin(door * 3.14));
                }
        }

        warm(509, 397, 44, 139, b * 47);
        warm(521, 563, 20, 21, b * 80);
        warm(363, 613, 75, 35, j * 43);
        warm(243, 590, 19, 11, j * 86);
        warm(448, 682, 29, 28, market * 57);
        for (const n of [this.sprites.left.node, this.sprites.right.node]) {
            warm(n.position.x + width / 2, height / 2 - n.position.y + 64, 30, 11, market * 103);
        }
        const [lockX, lockY] = art.lock;
        warm(lockX, lockY, 37, 37, chest * 78);
        arc(lockX, lockY, 19, -2.98 + chest * 0.9, 1.32, chest * 184);
        if (chest > 0.04) warm(691 + chest * 16, 689, 6, 5, chest * 182);
        for (let i = this.glows.used; i < this.glows.pool.length; i++)
            this.glows.pool[i].node.active = false;
        // Fold the top sheet over a dark lower page along its diagonal.
        if (j > 0.014 && !this.reduced) {
            const curl = j * (0.91 + 0.08 * Math.cos(2.55 * t)),
                lift = 13 * curl;
            const [x, y] = art.pageCorner;
            const shape = (bx: number, by: number, color: Color) => {
                g.fillColor = color;
                g.moveTo(x - 18 * curl, y + 3 * curl);
                g.quadraticCurveTo(x - 12 * curl, y + 3 * curl, bx, by);
                g.quadraticCurveTo(x - 6 * curl, y - 10 * curl, x - 9 * curl, y - 12 * curl);
                g.close();
                g.fill();
            };
            shape(x - 3 * curl, y - 3 * curl, new Color(87, 54, 34, Math.round(107 * j)));
            shape(
                x - lift - 4 * curl,
                y - lift,
                night ? inkColor(pigment.CampInstruments.ribbonNight) : inkColor(pigment.CampInstruments.ribbonDay)
            );
        }
    }
    update(dt: number, reduced: boolean, interest: Interest) {
        if (!this.root.activeInHierarchy) return;
        const f = this.focus;
        let redraw = this.dirty || !reduced || this.reduced !== reduced;
        this.reduced = reduced;
        for (const id in f) {
            const key = id as keyof Interest;
            const target = Number(interest[key]);
            if (f[key] === target) continue;
            redraw = true;
            f[key] = reduced
                ? target
                : f[key] + (target - f[key]) * (1 - Math.exp(-dt * motion.response));
            if (Math.abs(f[key] - target) < 0.0003) f[key] = target;
        }
        if (!redraw) return;
        this.dirty = false;
        if (!reduced) this.clock += dt;
        const t = this.clock;
        this.balance(t, dt, reduced ? 0 : f.keeper, reduced);
        this.sprites.pen.node.angle = reduced
            ? 0
            : 1.25 * Math.sin(t * 1.62) + 0.35 * Math.sin(t * 2.77) + f.journal * motion.quillTurn;
        this.sprites.tumbler.node.angle = reduced ? 0 : -f.warehouse * motion.lockTurn;
        this.disc.node.angle = reduced ? 0 : -f.gate * motion.sealTurn;
        for (const key of this.parts) {
            const intent = f[targets[key]];
            const m = this.night ? 0.72 + 0.24 * intent : 0.9 + 0.1 * intent;
            this.sprites[key].color = this.tint.set(
                255 * m,
                Math.min(255, (this.night ? 266 : 255) * m),
                Math.min(255, (this.night ? 310 : 255) * m),
                255
            );
        }
        this.paintLight(t);
    }
    reset() {
        this.beam = motion.balanceRest;
        this.velocity = 0;
        this.suspension.fill(0);
        this.omega.fill(0);
        for (const key in this.focus) this.focus[key as keyof Interest] = 0;
        this.dirty = true;
    }
    dispose() {
        if (this.root.isValid) this.root.destroy();
        for (const frame of this.frames) frame.destroy();
        this.soft.frame.destroy();
        this.soft.texture.destroy();
    }
}
