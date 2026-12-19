import { pigment, inkColor } from '../Palette';
import artwork from '../../core/content/artwork.json';
import { _decorator, Component, Graphics, Label, Node, Sprite, SpriteAtlas, SpriteFrame, UIOpacity, UISkew, UITransform } from 'cc';
import { CAMP_SKILLS, trainingBlocked } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from './ButtonAction';
import { place, roomBody } from './CampRoomLayout';
import { sealRelief, WorkbenchPlane, type WorkbenchFormat } from './WorkbenchPlane';
import { phrases } from '../../core/content/GameText';
const say = phrases('CampSkillTree');
const { ccclass, property } = _decorator;

const chalkColors = {
    learned: inkColor(pigment.CampSkillTree.learned),
    open: inkColor(pigment.CampSkillTree.open),
    locked: inkColor(pigment.CampSkillTree.locked),
};
const studyFrames: Record<string, string> = artwork.skillFrames;
interface InkAnchor {
    button: ButtonAction;
    x: number;
    y: number;
    hit: UITransform;
    width: number;
    height: number;
    face: Node;
    faceSkew: UISkew;
    pigment: UIOpacity;
    selected: Node;
    learned: Node;
    focusStroke: Node;
}

// One coordinate and its tangent on a unit cubic, from 0 to 1.
function curve(t: number, first: number, second: number) {
    const s = 1 - t;
    return {
        value: 3 * s * s * t * first + 3 * s * t * t * second + t * t * t,
        tangent: 3 * (s * s * first + 2 * s * t * (second - first) + t * t * (1 - second)),
    };
}
// Insets on the three imported paintings, measured from their outside edges in source pixels.
const deskEdges = {
    landscape: { side:125, top:178, bottom:161, topRail:125, lampLeft:144, lampRight:298 },
    portrait: { side:95, top:174, bottom:174, topRail:136, lampLeft:90, lampRight:164 },
    panorama: { side:122, top:137, bottom:127, topRail:98, lampLeft:112, lampRight:246 },
};

@ccclass('CampSkillTree')
export class CampSkillTree extends Component {
    @property({ type: [ButtonAction] }) nodes: ButtonAction[] = [];
    @property(Node) chart: Node = null!;
    @property(Node) painting: Node = null!;
    @property(SpriteFrame) landscape: SpriteFrame = null!;
    @property(SpriteFrame) portrait: SpriteFrame = null!;
    @property(SpriteFrame) panorama: SpriteFrame = null!;
    @property(Graphics) chalk: Graphics = null!;
    @property(Node) note: Node = null!;
    @property(Label) skillName: Label = null!;
    @property(Sprite) study: Sprite = null!;
    @property(SpriteAtlas) illustrations: SpriteAtlas = null!;
    @property(Label) fee: Label = null!;
    @property(Label) effect: Label = null!;
    @property(ButtonAction) learn: ButtonAction = null!;
    @property(Label) trainingStatus: Label = null!;
    private edges = deskEdges.landscape;
    private format: WorkbenchFormat = 'landscape';
    private unitsPerCssPixel = 1;
    private anchors?: InkAnchor[];

    fitWindow(width: number, height: number, unitsPerPixel: number): void {
        const aspect = width / height;
        const format = aspect < 1.10 ? 'portrait' : aspect > 2.20 ? 'panorama' : 'landscape';
        const frame = this[format];
        const sprite = this.painting.getComponent(Sprite)!;
        if (sprite.spriteFrame !== frame) sprite.spriteFrame = frame;
        this.format = format;
        this.edges = deskEdges[format];
        const paintingScale = Math.min(width / frame.originalSize.width, height / frame.originalSize.height);
        this.painting.parent!.setScale(paintingScale, paintingScale, 1);
        place(this.painting, 0, 0, width / paintingScale, height / paintingScale);
        // At the same aspect ratio a split window needs bigger type relative to the artwork.
        const uiScale = Math.min(width / 475, height / 560, Math.max(width / 1440, height / 920, .82 * unitsPerPixel));
        this.unitsPerCssPixel = unitsPerPixel / uiScale;
        this.node.setScale(uiScale, uiScale, 1);
        this.node.getComponent(UITransform)!.setContentSize(width / uiScale, height / uiScale);
    }

    render(game: GameReadModel, selected: string | null): void {
        const learned = game.campSkills ?? [];
        const skill = CAMP_SKILLS.find(node => node.id === selected);
        const { body } = roomBody(this.node, false);
        const viewport = this.node.getComponent(UITransform)!;
        const paintScale = viewport.width / this.painting.getComponent(UITransform)!.width;
        // Only the quiet slate stretches. Keep the bronze rim, crystal and compass at their authored scale.
        const right = Math.min(690, body.width / 2, viewport.width / 2 - this.edges.side * paintScale);
        const left = -right;
        const boardTop = Math.min(body.y + body.height / 2, viewport.height / 2 - this.edges.top * paintScale);
        const boardBottom = Math.max(body.y - body.height / 2, -viewport.height / 2 + this.edges.bottom * paintScale);
        const boardWidth = right - left, boardHeight = boardTop - boardBottom;
        const side = boardWidth >= 740;
        const noteWidth = side ? Math.min(388, Math.max(280, boardWidth * .33)) : Math.min(560, boardWidth - 8);
        const inner = noteWidth - (side ? 44 : 34);
        const inlineArtWidth = Math.min(142, inner * .29);
        const textWidth = side ? inner : inner - inlineArtWidth - 16;
        const charsPerLine = Math.max(1, Math.floor(textWidth / this.effect.fontSize));
        const lines = Math.max(...CAMP_SKILLS.map(item => Math.ceil(item.effect.length / charsPerLine)));
        const copyHeight = lines * this.effect.lineHeight + 8;
        const artWidth = side ? Math.min(220, inner, (boardHeight - 163 - copyHeight) * 184 / 132) : inlineArtWidth;
        const artHeight = artWidth * 132 / 184;
        const noteHeight = side ? 155 + artHeight + copyHeight : 113 + Math.max(artHeight, 32 + copyHeight);
        // Reserve the reader's space even while it is closed, so the next click hits the same seal.
        const chartTop = boardTop - (side ? 10 : 12);
        const chartBottom = boardBottom + (side ? 16 : noteHeight + 14);
        const chartHeight = chartTop - chartBottom;
        const chartRight = right - (side ? noteWidth + 24 : 0);
        // Allocate the drawing on the stone before projecting its individual marks.
        const scale = Math.min((chartRight - left - 16) / 456, chartHeight / 297, 1.38);
        const spreadY = Math.min((chartHeight - 134 * scale) / 163, scale * 1.48);
        const cx = (left + chartRight) / 2, cy = (chartTop + chartBottom - 7 * spreadY) / 2;
        place(this.chart, cx, cy);
        const plane = new WorkbenchPlane(this.format, viewport.width, viewport.height, paintScale, cx, cy);
        const rowDepth = spreadY / plane.depthScale;
        const header = this.node.getChildByName('Header')!;
        const defaultOffset = viewport.height / 2 - header.position.y + 25;
        const headerOffset = Math.max(31, Math.min(defaultOffset, this.edges.topRail * paintScale / 2));
        place(header, 0, viewport.height / 2 - headerOffset + 25);
        const heading = header.getChildByName('Title')!;
        const lampLeft = -viewport.width / 2 + this.edges.lampLeft * paintScale;
        if (-body.width / 2 + 138 > lampLeft) {
            const titleLeft = -viewport.width / 2 + this.edges.lampRight * paintScale;
            const titleWidth = body.width / 2 - 156 - titleLeft;
            place(heading, titleLeft + titleWidth / 2, -25, titleWidth, 56);
        }
        this.chalk.clear();
        if (!this.anchors) {
            this.anchors = this.nodes.map(button => {
                const node = button.node, hit = node.getComponent(UITransform)!;
                const face = node.getChildByName('ButtonSurface')!.getChildByName('SealFace')!;
                return { button, x:node.position.x, y:node.position.y, hit, width:hit.width, height:hit.height,
                    face, faceSkew:face.getComponent(UISkew)!, pigment:face.getComponent(UIOpacity)!,
                    selected:face.getChildByName('Selected')!, learned:face.getChildByName('Learned')!,
                    focusStroke:node.getChildByName('KeyboardFocus')!.getChildByName('ChalkFocus')! };
            });
        }
        const minHit = Math.min(44 * this.unitsPerCssPixel, chartHeight * .45, (chartRight - left) * .45);
        const fit = plane.fit(this.anchors, scale, rowDepth, (chartRight - left) / 2 - 2,
            chartBottom - cy, chartTop - cy, minHit);
        const inkSize = scale * fit, inkRows = rowDepth * fit;
        for (const anchor of this.anchors) {
            const button = anchor.button;
            const stamp = plane.stamp(anchor.x * inkSize, anchor.y * inkRows, inkSize);
            const relief = sealRelief(stamp);
            place(button.node, stamp.position.x, stamp.position.y);
            button.node.angle = plane.angle;
            button.node.setScale(stamp.scaleX, stamp.scaleX, 1);
            const touch = minHit / stamp.scaleX;
            anchor.hit.setContentSize(Math.max(anchor.width, touch), Math.max(anchor.height, touch));
            place(anchor.face, relief.x, relief.y);
            anchor.face.setScale(1, relief.ratio, 1);
            anchor.faceSkew.setSkew(relief.skew, 0);
            const entry = CAMP_SKILLS.find(item => item.id === button.payload)!;
            const known = learned.indexOf(entry.id) >= 0;
            const locked = !!entry.requires && learned.indexOf(entry.requires) < 0;
            button.setText(entry.name);
            const caption = button.caption!;
            // The native label is drawn at double resolution and displayed at half scale.
            const em = Math.min(36, Math.max(25, Math.ceil(18 * this.unitsPerCssPixel / stamp.scaleX)));
            caption.fontSize = em * 2;
            caption.lineHeight = (em + 5) * 2;
            caption.isBold = em * stamp.scaleX < 24 * this.unitsPerCssPixel;
            const captionY = relief.contactY - 7 - em / 2;
            place(caption.node, 0, captionY);
            place(anchor.focusStroke, 0, captionY - em / 2 - 4);
            anchor.pigment.opacity = locked && entry.id !== selected ? 182 : 250;
            anchor.selected.active = entry.id === selected;
            anchor.learned.active = known;
            const parent = this.anchors.find(other => other.button.payload === entry.requires);
            if (parent) this.drawBranch(plane, parent, anchor, inkSize, inkRows, known, locked);
        }
        this.note.active = !!skill;
        this.learn.payload = skill?.id ?? '';
        if (!skill) return;
        this.skillName.string = skill.name;
        this.study.spriteFrame = this.illustrations.getSpriteFrame(studyFrames[skill.id]);
        this.fee.string = say('cost', skill.cost, game.supplies);
        this.effect.string = skill.effect;
        const reason = trainingBlocked(skill, learned, game.supplies);
        this.learn.setText(reason || say('learn'));
        this.learn.setEnabled(!reason);
        this.learn.node.getChildByName('ButtonSurface')!.active = !reason;
        this.trainingStatus.node.active = !!reason;
        this.trainingStatus.string = reason;

        const top = noteHeight / 2;
        place(this.note, side ? right - noteWidth / 2 : (left + right) / 2, boardBottom + top,
            noteWidth, noteHeight);
        const strip = this.note.getChildByName('TitleStroke')!;
        place(strip, 0, top - 27);
        strip.setScale((noteWidth - 10) / 280, 1, 1);
        place(this.skillName.node, 12, top - 27, inner - 24, 44);
        place(this.study.node, side ? 0 : (artWidth - inner) / 2, top - 55 - artHeight / 2, artWidth, artHeight);
        const textX = side ? 0 : (inner - textWidth) / 2;
        const textTop = top - (side ? 62 + artHeight : 54);
        place(this.fee.node, textX, textTop - 14, textWidth, 30);
        place(this.effect.node, textX, textTop - 32 - copyHeight / 2, textWidth, copyHeight);
        place(this.learn.node, 0, -top + 34);
    }

    private drawBranch(plane: WorkbenchPlane, from: InkAnchor, to: InkAnchor,
        size: number, rowDepth: number, known: boolean, locked: boolean): void {
        const way = Math.sign(to.x - from.x);
        const start = plane.rimPoint(from.x * size, from.y * rowDepth, size, way, -.42);
        const end = plane.rimPoint(to.x * size, to.y * rowDepth, size, -way * .37, 1);
        const dx = end.x - start.x, dy = end.y - start.y;
        const g = this.chalk;
        g.fillColor = known ? chalkColors.learned : locked ? chalkColors.locked : chalkColors.open;
        const halfWidth = (known ? 1.35 : 1) * size;
        const otherEdge = [];
        // Project both edges of the ink stroke, so its thickness follows the same plane as the rings.
        for (let i = 0; i <= 28; i++) {
            const horizontal = curve(i / 28, .85, .90), depth = curve(i / 28, .025, .40);
            const x = start.x + dx * horizontal.value, y = start.y + dy * depth.value;
            const tx = dx * horizontal.tangent, ty = dy * depth.tangent;
            const normal = halfWidth / Math.hypot(tx, ty);
            const edge = plane.project(x - ty * normal, y + tx * normal);
            if (i === 0) g.moveTo(edge.x, edge.y); else g.lineTo(edge.x, edge.y);
            otherEdge.push(plane.project(x + ty * normal, y - tx * normal));
        }
        for (let i = otherEdge.length - 1; i >= 0; i--) g.lineTo(otherEdge[i].x, otherEdge[i].y);
        g.close();
        g.fill();
    }
}
