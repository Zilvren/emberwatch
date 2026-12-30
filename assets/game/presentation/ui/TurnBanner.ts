import { Graphics, Label, Node, UIOpacity, UITransform, Vec2 } from 'cc';
import motion from '../../../config/presentation/motion.json';
import { applySerifFont } from '../cards/CardFaceAssets';
import {
    bannerDuration,
    bannerFacets,
    bannerFrame,
    type TurnSide,
} from '../effects/TurnBannerMotion';
import { phrases } from '../InterfaceText';
import { inkColor, pigment } from '../Palette';

const settings = motion.turnBanner,
    palette = pigment.TurnBanner;
const title = phrases('TurnBanner'),
    roundText = phrases('StatusBarModel');

function part(parent: Node, name: string, width: number, height: number): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(width, height);
    return node;
}
function lettering(parent: Node, name: string, size: number, width: number): Label {
    const label = part(parent, name, width, size * 1.75).addComponent(Label);
    applySerifFont(label);
    label.fontSize = size;
    label.lineHeight = Math.round(size * 1.3);
    label.isBold = true;
    label.enableWrapText = false;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.enableOutline = true;
    label.outlineWidth = size > 30 ? 1.3 : 1;
    label.outlineColor = inkColor(palette.outline);
    label.enableShadow = true;
    label.shadowColor = inkColor(palette.shadow);
    label.shadowBlur = 5;
    label.shadowOffset = new Vec2(0, -2);
    return label;
}

/** A passive cue for a real handoff. Never owns the input lock or delays an action. */
export class TurnBanner {
    private readonly root: Node;
    private readonly opacity: UIOpacity;
    private readonly lines: Graphics;
    private readonly letters: Label[];
    private readonly number: Label;
    private readonly captions = {
        enemy: Array.from(title('enemy')),
        player: Array.from(title('player')),
    };
    private side: TurnSide | null = null;
    private age = 0;
    private awaitingTurn: number | null = null;
    private lastLength = -1;
    constructor(private readonly battle: Node) {
        this.root = part(battle, 'TurnBanner', 560, 116);
        this.root.active = false;
        this.opacity = this.root.addComponent(UIOpacity);
        this.lines = part(this.root, 'FineRules', 540, 30).addComponent(Graphics);
        this.letters = Array.from(
            { length: Math.max(this.captions.enemy.length, this.captions.player.length) },
            (_, i) => lettering(this.root, 'Title' + i, settings.fontSize, 76)
        );
        this.number = lettering(this.root, 'Round', settings.numberSize, 185);
        this.number.color = inkColor(palette.number);
    }

    get active(): boolean {
        return !!this.side || this.awaitingTurn !== null;
    }

    begin(turn: number): void {
        this.awaitingTurn = turn;
        this.show('enemy', turn);
    }

    clear(): void {
        this.awaitingTurn = null;
        this.hide();
    }

    private hide(): void {
        this.root.active = false;
        this.opacity.opacity = 0;
        this.side = null;
    }

    private show(side: TurnSide, turn: number): void {
        this.side = side;
        this.age = 0;
        this.lastLength = -1;
        this.root.setSiblingIndex(this.battle.children.length - 1);
        const chars = this.captions[side];
        for (const [i, label] of this.letters.entries()) {
            label.node.active = i < chars.length;
            label.string = chars[i] ?? '';
            label.color = inkColor(palette[`${side}Ink`]);
        }
        this.number.node.active = side === 'player';
        if (side === 'player') this.number.string = roundText('turn', turn);
        this.opacity.opacity = 0;
        this.root.active = true;
    }

    tick(dt: number, turn: number, busy: boolean): void {
        // The rules advance at the last hit. Only show the new turn when control returns.
        if (this.awaitingTurn !== null && !busy) {
            if (turn === this.awaitingTurn) return this.clear();
            this.awaitingTurn = null;
            this.show('player', turn);
        }
        const side = this.side;
        if (!side) return;
        this.age += dt;
        if (this.age >= bannerDuration(side, settings)) return this.hide();
        const count = this.captions[side].length;
        const frame = bannerFrame(side, this.age, count, settings);
        this.root.setPosition(0, this.battle.getComponent(UITransform)!.height / 2 - frame.top);
        this.opacity.opacity = Math.round(255 * frame.opacity);
        for (let i = 0; i < count; i++)
            this.letters[i].node.setPosition(i * frame.pitch - frame.half, frame.lift);
        this.number.node.setPosition(0, frame.numberY);
        if (this.lastLength === frame.length) return;
        this.lastLength = frame.length;
        this.lines.node.setPosition(0, frame.lift);
        this.lines.clear();
        const facets = bannerFacets(frame.length);
        for (const dir of [-1, 1])
            for (const { points, core, alpha } of facets) {
                const color = inkColor(core ? palette[`${side}Core`] : palette[`${side}Line`]);
                color.a = Math.round(255 * alpha);
                this.lines.fillColor = color;
                this.lines.moveTo((frame.inset + points[0][0]) * dir, points[0][1]);
                for (let i = 1; i < points.length; i++)
                    this.lines.lineTo((frame.inset + points[i][0]) * dir, points[i][1]);
                this.lines.close();
                this.lines.fill();
            }
    }
}
