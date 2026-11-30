import { Node, UITransform } from 'cc';
import { ButtonAction } from './ButtonAction';
import { place } from './CampRoomLayout';

/** Keep the original gate and stations registered while the window reveals more of the same scene. */
export class GateCampLayout {
    private readonly surround: Node;
    private readonly shade: Node;
    private readonly book: Node;
    private readonly cloth: Node;
    private readonly stations: {
        node: Node; sign: Node; x: number; y: number; width: number; height: number;
    }[];

    constructor(private readonly camp: Node) {
        this.surround = camp.getChildByName('Surround')!;
        this.shade = camp.getChildByName('EdgeLight')!;
        const inscriptions = camp.getChildByName('CampPainting')!.getChildByName('Inscriptions')!;
        this.book = inscriptions.getChildByName('OpenJournal')!;
        this.cloth = inscriptions.getChildByName('CounterCloth')!;
        this.stations = camp.getChildByName('CampControls')!.children.map(node => {
            const { width, height } = node.getComponent(UITransform)!;
            const { x, y } = node.position;
            return { node, sign: node.getComponent(ButtonAction)!.caption!.node.parent!, x, y, width, height };
        });
    }

    fit(width: number, height: number, unitsPerPixel: number): void {
        // The gate axis is 663 units from the right edge. Its five stations fit in a 1326 × 570 crop.
        const stationsFit = Math.min(width / 1326, height / 570);
        const scale = Math.max(stationsFit, width / 2674, height / 3600);
        const w = width / scale, h = height / scale;
        this.camp.setScale(scale, scale, 1);
        this.camp.getComponent(UITransform)!.setContentSize(w, h);
        this.surround.active = w > 1326.001 || h > 900.001;
        place(this.shade, 0, 0, w, h);

        const pixel = unitsPerPixel / scale;
        const ink = Math.min(2.5, Math.max(1, .66 * pixel));
        const bookScale = Math.min(1.55, ink), clothScale = Math.min(1.85, ink);
        this.book.setScale(-bookScale, bookScale, 1);
        this.cloth.setScale(clothScale, clothScale, 1);
        for (const { node, sign, x, y, width: authoredWidth, height: authoredHeight } of this.stations) {
            sign.setScale(ink, ink, 1);
            const signSize = sign.getComponent(UITransform)!;
            const halfW = Math.max(authoredWidth, 44 * pixel) / 2;
            const halfH = Math.max(authoredHeight, 44 * pixel) / 2;
            const left = Math.min(x - halfW, sign.position.x - signSize.width * ink / 2);
            const right = Math.max(x + halfW, sign.position.x + signSize.width * ink / 2);
            const bottom = Math.min(y - halfH, sign.position.y - signSize.height * ink / 2);
            const top = Math.max(y + halfH, sign.position.y + signSize.height * ink / 2);
            place(node, (left + right) / 2, (bottom + top) / 2, right - left, top - bottom);
        }
    }
}
