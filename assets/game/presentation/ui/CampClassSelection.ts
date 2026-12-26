import { inkColor, pigment } from '../Palette';
import { _decorator, Color, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import limits from '../../../config/gameplay/limits.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { startingRelicFrame } from './StartingRelicArt';
import { place } from './CampRoomLayout';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

const { ccclass } = _decorator;
const gold = inkColor(pigment.CampClassSelection.gold);

function line(g: Graphics, x: number, y: number, endX: number, endY: number): void {
    g.moveTo(x, y);
    g.lineTo(endX, endY);
    g.stroke();
}

function star(g: Graphics, x: number, y: number, radius: number): void {
    g.moveTo(x, y + radius);
    g.lineTo(x + radius, y);
    g.lineTo(x, y - radius);
    g.lineTo(x - radius, y);
    g.close();
    g.fill();
}

/** C3-01. The active scenario owns the starting relic and combat values. */
@ccclass('CampClassSelection')
export class CampClassSelection extends Component {
    private get page(): Node {
        return this.node.getChildByName('PageContent')!;
    }
    private get detail(): Node {
        return this.node.getChildByName('camp-class-dismiss')!;
    }
    private readonly highlights: { control: ButtonPresentation; caption: Label; color: Color }[] =
        [];

    onLoad(): void {
        const room = this.node.getChildByName('Room')!;
        const portrait = this.page
            .getChildByPath('Roster/camp-class-magician/Portrait')!
            .getComponent(Sprite)!;
        const figure = room.getChildByName('Figure')!.getComponent(Sprite)!.spriteFrame!;
        const side = Math.round(figure.originalSize.width * 0.48);
        portrait.spriteFrame = sliceAtlasFrame(
            figure,
            Math.round((figure.originalSize.width - side) / 2),
            20,
            side,
            side
        );
        this.drawRoster(this.page.getChildByName('Roster')!.getComponent(Graphics)!);
        const divider = this.page.getChildByName('Profile')!.getComponent(Graphics)!;
        divider.fillColor = inkColor(pigment.CampClassSelection.divider);
        divider.rect(-200, 28, 308, 2);
        divider.fill();
        divider.fillColor = gold;
        star(divider, -72, 29, 3);
        star(divider, -20, 29, 3);
        divider.moveTo(-46, 44);
        divider.lineTo(-43, 32);
        divider.lineTo(-31, 29);
        divider.lineTo(-43, 26);
        divider.lineTo(-46, 14);
        divider.lineTo(-49, 26);
        divider.lineTo(-61, 29);
        divider.lineTo(-49, 32);
        divider.close();
        divider.fill();
        for (const id of ['camp-back', 'camp-class-confirm', 'camp-class-relic']) {
            const node = this.page.getChildByName(id)!;
            const caption = node.getComponent(ButtonAction)!.caption!;
            this.highlights.push({
                control: node.getComponent(ButtonPresentation)!,
                caption,
                color: caption.color.clone(),
            });
        }
        const back = this.page.getChildByName('camp-back')!.getComponent(Graphics)!;
        back.strokeColor = gold;
        back.lineWidth = 3;
        line(back, -57, 8, -65, 0);
        line(back, -65, 0, -57, -8);
        const arrow = this.page.getChildByName('camp-class-confirm')!.getComponent(Graphics)!;
        arrow.fillColor = gold;
        arrow.rect(55, -1, 58, 2);
        arrow.fill();
        arrow.moveTo(100, 9);
        arrow.lineTo(120, 0);
        arrow.lineTo(100, -9);
        arrow.lineTo(108, 0);
        arrow.close();
        arrow.fill();
    }

    update(): void {
        for (const { control, caption, color } of this.highlights) {
            const state = control.state;
            const next =
                state === 'pressed'
                    ? gold
                    : state === 'hover' || state === 'focus'
                      ? Color.WHITE
                      : color;
            if (!caption.color.equals(next)) caption.color = next;
        }
    }

    render(game: GameReadModel, detailOpen: boolean, preparing: boolean): void {
        this.page.active = !preparing;
        if (preparing) return;
        const relic = game.startingRelics[0];
        this.page.getChildByPath('Profile/Stats')!.getComponent(Label)!.string =
            `生命  ${game.scenario.initialHealth}    ·    每回合抽  ${limits.combat.drawPerTurn}  张`;
        const relicButton = this.page.getChildByName('camp-class-relic')!;
        relicButton.getChildByName('Die')!.getComponent(Sprite)!.spriteFrame = startingRelicFrame(
            relic.id
        );
        relicButton.getChildByName('RelicName')!.getComponent(Label)!.string = relic.name;
        this.detail.active = detailOpen && !preparing;
        if (this.detail.active) {
            this.detail.getChildByName('Title')!.getComponent(Label)!.string =
                '固有遗物 · ' + relic.name;
            const text = this.detail.getChildByName('Body')!.getComponent(Label)!;
            text.enableWrapText = true;
            text.string = relic.effect;
        }
    }

    fitWindow(width: number, height: number): void {
        const room = this.node.getChildByName('Room')!;
        const full = (node: Node) => node.getComponent(UITransform)!.setContentSize(width, height);
        full(this.node);
        full(room);
        full(this.page);
        const backdrop = room.getChildByName('Backdrop');
        if (backdrop) {
            const size = backdrop.getComponent(Sprite)!.spriteFrame!.originalSize;
            const scale = Math.max(width / size.width, height / size.height);
            place(backdrop, 0, 0, size.width * scale, size.height * scale);
        } else {
            this.drawNeutral(room.getComponent(Graphics)!, width, height);
        }
        const figure = room.getChildByName('Figure')!;
        const size = figure.getComponent(Sprite)!.spriteFrame!.originalSize;
        const scale = Math.min((0.86 * height) / size.height, (0.4 * width) / size.width);
        place(figure, 0, height * 0.01, size.width * scale, size.height * scale);
        const wide = width / height > 1.88;
        const ink = Math.min(width / 1440, height / (wide ? 680 : 850));
        const anchor = (id: string, x: number, y: number) => {
            const node = this.page.getChildByName(id)!;
            place(node, (x - 0.5) * width, (0.5 - y) * height);
            node.setScale(ink, ink, 1);
        };
        anchor('Profile', 0.19, 0.46);
        anchor('camp-class-relic', 0.83, 0.47);
        anchor('camp-back', 0.096, wide ? 0.064 : 0.056);
        anchor('Roster', 0.183, 0.9);
        anchor('camp-class-confirm', 0.868, 0.9);
        const modalScale = Math.min(width / 690, height / 730);
        const w = width / modalScale,
            h = height / modalScale;
        this.detail.setScale(modalScale, modalScale, 1);
        place(this.detail, 0, 0, w, h);
        const g = this.detail.getComponent(Graphics)!;
        g.clear();
        g.fillColor = inkColor(pigment.CampClassSelection.veil);
        g.rect(-w / 2, -h / 2, w, h);
        g.fill();
        g.fillColor = inkColor(pigment.CampClassSelection.background);
        g.rect(-298, -134, 596, 268);
        g.fill();
        g.strokeColor = gold;
        g.lineWidth = 1;
        g.rect(-292, -128, 584, 256);
        g.stroke();
    }

    private drawRoster(g: Graphics): void {
        for (let i = 0; i < 4; i++) {
            const x = -151 + i * 101;
            g.fillColor = i ? inkColor(pigment.CampClassSelection.mutedMarker) : gold;
            g.rect(x - 46, -46, 92, 92);
            g.fill();
            g.fillColor = i ? inkColor(pigment.CampClassSelection.emptySlot) : inkColor(pigment.CampClassSelection.filledSlot);
            g.rect(x - 44, -44, 88, 88);
            g.fill();
            if (i) {
                g.lineWidth = 2.6;
                g.strokeColor = inkColor(pigment.CampClassSelection.outline);
                g.circle(x, 10, 13);
                g.stroke();
                g.moveTo(x - 25, -28);
                g.quadraticCurveTo(x, 6, x + 25, -28);
                g.close();
                g.stroke();
            } else {
                g.fillColor = gold;
                star(g, x, 46, 10);
            }
        }
    }

    // Only a neutral value ramp until this profession has its own finished illustration.
    private drawNeutral(g: Graphics, w: number, h: number): void {
        g.clear();
        const steps = 180;
        for (let i = 0; i < steps; i++) {
            const t = Math.pow(Math.sin((Math.PI * i) / steps), 3);
            g.fillColor = new Color(17 + 77 * t, 23 + 75 * t, 36 + 70 * t);
            g.rect((i / steps - 0.5) * w, -h / 2, w / steps + 1, h);
            g.fill();
        }
        for (let i = 0; i < 48; i++) {
            g.fillColor = new Color(6, 9, 18, 220 * (1 - i / 48));
            g.rect(-w / 2, -h / 2 + (h * i) / 200, w, h / 200 + 0.05);
            g.fill();
        }
        g.fillColor = inkColor(pigment.CampClassSelection.wash);
        for (let i = 1; i <= 8; i++) {
            g.ellipse(0, -0.407 * h, 0.016 * w * i, 0.002 * h * i);
            g.fill();
        }
    }
}
