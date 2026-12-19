import { CampAtmosphere } from '../effects/CampAtmosphere';
import { campFraming } from './CampFraming';
import { Color, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from './ButtonAction';
import { place } from './CampRoomLayout';

/** The visible scene and all station bounds are authored together in a 1440 × 810 prefab. */
export class GateCampLayout {
    private readonly sky: CampAtmosphere;
    private readonly painting: Sprite;
    private readonly header: Node;
    private readonly receipt: Label;
    private readonly stations: { node: Node; sign: Node }[];

    constructor(private readonly camp: Node) {
        this.sky = camp.getComponentInChildren(CampAtmosphere)!;
        this.painting = camp.getChildByName('CampPainting')!.getComponent(Sprite)!;
        this.header = camp.getChildByName('CampHeader')!;
        const summary = new Node('ExpeditionResult');
        summary.layer = this.header.layer;
        summary.parent = this.header;
        summary.addComponent(UITransform).setContentSize(540, 38);
        const text = (this.receipt = summary.addComponent(Label));
        text.overflow = Label.Overflow.SHRINK;
        text.enableWrapText = false;
        text.fontSize = 18;
        text.lineHeight = 25;
        text.fontFamily = '"Noto Serif SC","STSong","SimSun",serif';
        text.color = new Color(238, 198, 134);
        const cog = this.header.getChildByName('settings')!.addComponent(Graphics);
        cog.strokeColor = new Color(246, 234, 209);
        cog.lineWidth = 2;
        for (let i = 0; i < 32; i++) {
            const angle = ((i + 0.5) * Math.PI) / 16;
            const r = i % 4 === 0 || i % 4 === 3 ? 13 : 10;
            const x = r * Math.cos(angle),
                y = r * Math.sin(angle);
            if (i) cog.lineTo(x, y);
            else cog.moveTo(x, y);
        }
        cog.close();
        cog.stroke();
        cog.circle(0, 0, 4);
        cog.stroke();
        this.stations = camp.getChildByName('CampControls')!.children.map((node) => {
            return { node, sign: node.getComponent(ButtonAction)!.caption!.node.parent! };
        });
    }

    render(game: GameReadModel, overlayOpen: boolean): void {
        this.header.active = !overlayOpen;
        const settled = game.settlement;
        this.receipt.string = settled
            ? (game.entryTier ? '通关返营' : '撤离返营') +
              '   ·   物资卡入库 ' +
              settled.returnedCards +
              ' 张   ·   本次战斗牌已重置'
            : game.failureReason;
        const label = (name: string) => this.header.getChildByName(name)!.getComponent(Label)!;
        label('Day').string = '第 ' + game.day + ' 天';
        label('Supplies').string = '物资  ' + game.supplies;
        label('Clears').string = '通关  ' + (game.mapClears[game.scenario.id] ?? 0);
    }

    fit(width: number, height: number, unitsPerPixel: number): void {
        const frame = campFraming(width, height, unitsPerPixel);
        this.camp.getComponent(UITransform)!.setContentSize(width, height);
        this.painting.spriteFrame = this.sky[frame.format];
        this.painting.sizeMode = Sprite.SizeMode.CUSTOM;
        place(this.painting.node, 0, 0, frame.width, frame.height);
        this.sky.stars = frame.stars;
        place(this.sky.journalAnchor!, frame.book.x, frame.book.y);
        place(this.sky.node, 0, 0, width, height);
        for (const { node, sign } of this.stations) {
            const box = frame.station(node.name, sign.getComponent(UITransform)!.width);
            place(node, box.x, box.y, box.width, box.height);
            place(sign, box.tag.x, box.tag.y);
            sign.setScale(frame.signScale, frame.signScale, 1);
        }
        const ink = Math.min(
            width / 404,
            Math.max(0.87 * unitsPerPixel, Math.min(width / 1390, height / 798))
        );
        const bar = this.header;
        const widthInBar = width / ink;
        const compact = widthInBar < 558;
        const small = widthInBar < 925;
        const left = -widthInBar / 2,
            right = -left;
        place(bar, 0, height / 2 - 24 * ink, widthInBar, 48);
        bar.setScale(ink, ink, 1);
        for (const [name, x] of [
            ['Day', left + 72],
            ['Supplies', left + 213],
            ['Clears', left + 365],
            ['audio', right - 86],
            ['settings', right - 32],
        ] as const) {
            place(bar.getChildByName(name)!, x, 0);
        }
        bar.getChildByName('Clears')!.active = !compact;
        this.receipt.node.setPosition(small ? 0 : 151, small ? -49 : 0);
        this.receipt.enableOutline = small;
        if (small) {
            this.receipt.outlineWidth = 2;
            this.receipt.outlineColor = new Color(15, 16, 23);
        }
        this.receipt.node
            .getComponent(UITransform)!
            .setContentSize(small ? widthInBar - 40 : Math.min(620, widthInBar - 622), 36);
        const g = bar.getComponent(Graphics)!;
        g.clear();
        g.fillColor = new Color(13, 17, 27, 206);
        g.rect(left, -24, widthInBar, 48);
        g.fill();
        g.strokeColor = new Color(202, 172, 127, 142);
        g.lineWidth = 1;
        g.moveTo(left, -24);
        g.lineTo(right, -24);
        for (const x of compact
            ? [left + 136, right - 122]
            : [left + 136, left + 289, right - 122]) {
            g.moveTo(x, 10);
            g.lineTo(x, -10);
        }
        g.stroke();
    }
}
