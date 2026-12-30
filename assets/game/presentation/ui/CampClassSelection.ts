import { inkColor, pigment } from '../Palette';
import {
    _decorator,
    Color,
    Component,
    Graphics,
    Label,
    Node,
    Sprite,
    SpriteFrame,
    UITransform,
} from 'cc';
import type { Profession } from '../../core/content/Professions';
import { startingRelicsForScenario } from '../../core/content/StartingRelics';
import { sculptFrame } from '../ExpeditionArt';
import type { GameReadModel } from '../../core/GameReadModel';
import limits from '../../../config/gameplay/limits.json';
import camp from '../../../config/presentation/camp-presentation.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { showStartingRelic } from './StartingRelicArt';
import { place } from './CampRoomLayout';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

const { ccclass } = _decorator;
const gold = inkColor(pigment.CampClassSelection.gold);

// The unclipped magician cel leaves 40 transparent rows below the leading shoe.
const magicianSole = 1496 / 1536;

function fitCardRoom(backdrop: Node, width: number, height: number): void {
    const size = backdrop.getComponent(Sprite)!.spriteFrame!.originalSize;
    const scale = Math.max(width / size.width, height / size.height);
    const w = size.width * scale, h = size.height * scale;
    // Interpolate the reviewed 4:3, 16:10 and 16:9 crops. Keep the window clear
    // of the title and the chair clear of the relic text without exposing an edge.
    const aspect = width / height;
    const compact = Math.max(0, Math.min(1, (1.6 - aspect) / (1.6 - 4 / 3)));
    const wide = Math.max(0, Math.min(1, (aspect - 1.6) / (16 / 9 - 1.6)));
    const desiredX = height * (0.024 - 0.056 * compact - 0.024 * wide);
    const overflow = Math.max(0, (w - width) / 2);
    place(backdrop, Math.max(-overflow, Math.min(overflow, desiredX)), (h - height) * 0.32, w, h);
}

function drawShoeShadows(node: Node, ground: number, scale: number): void {
    // All offsets are relative to the front sole, in the source cel's pixels.
    place(node, 0, ground);
    node.setScale(scale, scale, 1);
    const g = node.getComponent(Graphics)!;
    g.clear();
    const ink = new Color(7, 11, 21, 0);
    const shade = (x: number, y: number, rx: number, ry: number, alpha: number) => {
        ink.a = alpha;
        g.fillColor = ink;
        g.ellipse(x, y, rx, ry);
        g.fill();
    };
    for (let i = 14; i >= 1; i--) {
        const t = i / 14;
        shade(-66 + 143 * t, 5 - 5 * t, 96 + 198 * t, 9 + 25 * t, 9);
        shade(-50, 20, 16 + 25 * t, 3 + 11 * t, 18);
        shade(-95, 4, 48 + 59 * t, 3 + 11 * t, 31);
        shade(48, 44, 25 + 57 * t, 3 + 11 * t, 24);
    }
}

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

/** Changing the highlighted portrait previews a profession without committing an expedition. */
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

    private magician!: SpriteFrame;
    private warrior!: SpriteFrame;
    private selected?: Profession;
    private width = 1440;
    private height = 900;

    onLoad(): void {
        const frame = this.node.getChildByPath('Room/Figure')!.getComponent(Sprite)!.spriteFrame!;
        this.magician = frame;
        this.warrior = sculptFrame(camp.warrior.actorId);
        const portrait = (
            id: Profession,
            source: SpriteFrame,
            size: number,
            dx: number,
            dy: number
        ) => {
            const sprite = this.page
                .getChildByPath('Roster/camp-class-' + id + '/Portrait')!
                .getComponent(Sprite)!;
            const side = Math.round(source.originalSize.width * size);
            const x = source.rect.x + Math.round((source.originalSize.width - side) * dx);
            const y = source.rect.y + Math.round(dy);
            sprite.spriteFrame = sliceAtlasFrame(source, x, y, side, side);
        };
        portrait('magician', frame, 0.48, 0.5, 20);
        portrait('warrior', this.warrior, 0.55, 0.57, 30);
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

    render(
        game: GameReadModel,
        selected: Profession,
        detailOpen: boolean,
        preparing: boolean
    ): void {
        const relic = startingRelicsForScenario(game.scenario, selected)[0];
        const relicButton = this.page.getChildByName('camp-class-relic')!;
        if (this.selected !== selected) {
            this.selected = selected;
            const role = camp[selected];
            const figure = this.node.getChildByPath('Room/Figure')!.getComponent(Sprite)!;
            figure.spriteFrame = selected === 'warrior' ? this.warrior : this.magician;
            const title = this.page.getChildByPath('Profile/Name')!.getComponent(Label)!;
            title.string = [...role.name].join(' ');
            this.page.getChildByPath('Profile/Subtitle')!.getComponent(Label)!.string = [
                ...role.subtitle,
            ].join(' ');
            this.page.getChildByPath('Profile/Intro')!.getComponent(Label)!.string = role.intro;
            const roster = this.page.getChildByName('Roster')!;
            this.drawRoster(roster.getComponent(Graphics)!, selected);
            this.fitWindow(this.width, this.height);
        }
        this.page.active = !preparing;
        relicButton.active = !!relic;
        this.detail.active = !!relic && detailOpen && !preparing;
        this.page.getChildByPath('Profile/Stats')!.getComponent(Label)!.string =
            `生命  ${game.scenario.initialHealth}    ·    每回合抽  ${limits.combat.drawPerTurn}  张`;
        if (!relic || preparing) return;
        showStartingRelic(relicButton.getChildByName('Die')!.getComponent(Sprite)!, relic.id);
        relicButton.getChildByName('RelicName')!.getComponent(Label)!.string = relic.name;
        const summary = relicButton.getChildByName('Rule')!.getComponent(Label)!;
        summary.enableWrapText = true;
        summary.string = selected === 'warrior' ? relic.effect : camp.magician.relicSummary;
        if (this.detail.active) {
            this.detail.getChildByName('Title')!.getComponent(Label)!.string =
                '固有遗物 · ' + relic.name;
            const text = this.detail.getChildByName('Body')!.getComponent(Label)!;
            text.enableWrapText = true;
            text.string = relic.effect;
        }
    }

    fitWindow(width: number, height: number): void {
        this.width = width;
        this.height = height;
        const room = this.node.getChildByName('Room')!;
        const full = (node: Node) => node.getComponent(UITransform)!.setContentSize(width, height);
        full(this.node);
        full(room);
        full(this.page);
        const figure = room.getChildByName('Figure')!;
        const size = figure.getComponent(Sprite)!.spriteFrame!.originalSize;
        const warrior = this.selected === 'warrior';
        const scale = warrior
            ? Math.min((0.78 * height) / size.height, (0.4 * width) / size.width)
            : Math.min((0.86 * height) / size.height, (0.4 * width) / size.width);
        const ground = -height * 0.407;
        const sole = warrior ? 1 : magicianSole;
        const y = ground + (sole - 0.5) * size.height * scale;
        place(figure, 0, y, size.width * scale, size.height * scale);
        const backdrop = room.getChildByName('Backdrop');
        const shadow = room.getChildByName('GroundShadow');
        const neutral = room.getComponent(Graphics)!;
        const painted = !!backdrop && !warrior;
        if (backdrop) backdrop.active = painted;
        if (shadow) shadow.active = painted;
        if (backdrop && painted) {
            neutral.clear();
            fitCardRoom(backdrop, width, height);
            if (shadow) drawShoeShadows(shadow, ground, scale);
        } else {
            this.drawNeutral(neutral, width, height);
        }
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

    private drawRoster(g: Graphics, selected: Profession): void {
        g.clear();
        const index = selected === 'warrior' ? 1 : 0;
        for (let i = 0; i < 4; i++) {
            const x = -151 + i * 101;
            g.fillColor = i !== index ? inkColor(pigment.CampClassSelection.mutedMarker) : gold;
            g.rect(x - 46, -46, 92, 92);
            g.fill();
            g.fillColor =
                i !== index
                    ? inkColor(pigment.CampClassSelection.emptySlot)
                    : inkColor(pigment.CampClassSelection.filledSlot);
            g.rect(x - 44, -44, 88, 88);
            g.fill();
            if (i >= 2) {
                g.lineWidth = 2.6;
                g.strokeColor = inkColor(pigment.CampClassSelection.outline);
                g.circle(x, 10, 13);
                g.stroke();
                g.moveTo(x - 25, -28);
                g.quadraticCurveTo(x, 6, x + 25, -28);
                g.close();
                g.stroke();
            } else if (i === index) {
                g.fillColor = gold;
                star(g, x, 46, 10);
            }
        }
    }

    // Fallback for professions without their own room.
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
