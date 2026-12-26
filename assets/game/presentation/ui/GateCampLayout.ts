import { inkColor, pigment } from '../Palette';
import { CampAtmosphere } from '../effects/CampAtmosphere';
import campArt from '../../../config/presentation/camp-presentation.json';
import { campFraming } from './CampFraming';
import { Graphics, Label, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from './ButtonAction';
import { place } from './CampRoomLayout';

/** Keep each prop, its hit box and its inscription on the same painted plane. */
export class GateCampLayout {
    private readonly sky: CampAtmosphere;
    private readonly painting: Sprite;
    private readonly header: Node;
    private readonly receipt: Label;
    private readonly stations: { node: Node; sign: Node }[];

    constructor(
        private readonly camp: Node,
        private readonly night: boolean
    ) {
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
        text.color = inkColor(pigment.GateCampLayout.caption);
        const cog = this.header.getChildByName('settings')!.addComponent(Graphics);
        cog.strokeColor = inkColor(pigment.GateCampLayout.cog);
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
        this.receipt.node.active = !!this.receipt.string;
    }

    fit(width: number, height: number, unitsPerPixel: number): void {
        const frame = campFraming(width, height, unitsPerPixel);
        this.camp.getComponent(UITransform)!.setContentSize(width, height);
        const night = this.night || frame.format !== 'landscape';
        this.painting.spriteFrame =
            frame.format === 'landscape'
                ? night
                    ? this.sky.night
                    : this.sky.day
                : this.sky[frame.format];
        this.painting.sizeMode = Sprite.SizeMode.CUSTOM;
        place(this.painting.node, 0, 0, frame.width, frame.height);
        this.sky.setPainting(this.painting, frame.format === 'landscape', night);
        this.sky.stars = night ? frame.stars : [];
        place(this.sky.journalAnchor!, frame.book.x, frame.book.y);
        place(this.sky.node, 0, 0, width, height);
        for (const { node, sign } of this.stations) {
            const labels=campArt.instruments.labels;
            const [font,span]=labels[node.name as keyof typeof labels];
            const caption=node.getComponent(ButtonAction)!.caption!;
            const wide=frame.format==='landscape';
            const prominent=wide && node.name==='camp-gate';
            const sw=wide?span:38+24*caption.string.length;
            caption.fontSize=wide?font:22;
            caption.lineHeight=caption.fontSize+6;
            caption.spacingX=prominent?2.5:0;
            sign.getComponent(UITransform)!.setContentSize(sw,prominent?46:38);
            caption.getComponent(UITransform)!.setContentSize(sw-(wide?12:16),prominent?38:32);
            const box = frame.station(node.name, sw);
            place(node, box.x, box.y, box.width, box.height);
            place(sign, box.tag.x, box.tag.y);
            sign.setScale(frame.signScale, frame.signScale, 1);
        }
        const ink = Math.max(0.92 * unitsPerPixel, width / 1440);
        const bar = this.header;
        const widthInBar = width / ink;
        place(bar, 0, height / 2 - 32 * ink, widthInBar, 64);
        bar.setScale(ink, ink, 1);
        place(bar.getChildByName('audio')!, widthInBar / 2 - 99, 0);
        place(bar.getChildByName('settings')!, widthInBar / 2 - 45, 0);
        const small = widthInBar < 880;
        this.receipt.enableOutline = true;
        this.receipt.outlineWidth = 2;
        this.receipt.outlineColor = inkColor(pigment.GateCampLayout.receiptStroke);
        place(this.receipt.node, 0, small ? -42 : 0, Math.min(660, widthInBar - 36), 36);
    }
}
