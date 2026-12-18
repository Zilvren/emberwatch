import { pigment } from '../Palette';
import { Graphics, Color, Label, Node, UITransform } from 'cc';
import { BAG_ZONES, SLOT_COUNT, type BagZone } from '../../core/queries/SupplySlots';
import { place } from '../ui/CampRoomLayout';

export interface BagCell { zone: BagZone; slot: number; x: number; y: number; width: number; height: number }

/** Dimensions and drop targets share the same local coordinate system, including after rotation. */
export function layoutSupplyBag(panel: Node, zones: Node[], detail: Node, width: number, height: number): BagCell[] {
    const portrait = width < height;
    const w = portrait ? 680 : 1344, h = portrait ? 1380 : 788;
    const scale = Math.min(width * .96 / w, height * .955 / h);
    panel.setScale(scale, scale, 1);
    panel.getComponent(UITransform)!.setContentSize(w, h);
    place(panel.getChildByName('GridInput')!, 0, 0, w, h);
    place(panel.getChildByName('HeaderRule')!, 0, h / 2 - 109, w - 52, 2);
    const titleWidth = portrait ? 338 : 610;
    place(panel.getChildByName('Title')!, -w / 2 + 30 + titleWidth / 2, h / 2 - 42, titleWidth, 60);
    place(panel.getChildByName('Hint')!, 0, h / 2 - 83, w - 64, 32);
    const hitHeight = portrait ? 82 : 60;
    place(panel.getChildByName('modal-close')!, w / 2 - 61, h / 2 - 43, portrait ? 82 : 78, hitHeight);
    place(panel.getChildByName('bag-sort')!, w / 2 - 213, h / 2 - 43, 192, hitHeight);
    const [bag, box] = zones;
    if (portrait) {
        place(bag, 0, 284, 632, 545);
        place(box, 0, -148, 632, 284);
        place(detail, 0, -485, 632, 348);
    } else {
        place(bag, -263, -43, 752, 630);
        place(box, 393, 111, 496, 322);
        place(detail, 393, -214, 496, 288);
    }
    const cells: BagCell[] = [];
    for (const [i, zone] of BAG_ZONES.entries()) {
        const section = zones[i], transform = section.getComponent(UITransform)!;
        const { width: sw, height: sh } = transform;
        const top = sh / 2, left = -sw / 2, inset = 19;
        place(section.getChildByName('Emblem')!, left + 44, top - 39, 42, 42);
        place(section.getChildByName('Name')!, left + 162, top - 36, 176, 48);
        place(section.getChildByName('Load')!, sw / 2 - 104, top - 35, 166, 38);
        place(section.getChildByName('Policy')!, 0, top - 72, sw - inset * 2, 30);
        place(section.getChildByName('Rule')!, 0, top - 95, sw - inset * 2, 2);
        const count = SLOT_COUNT[zone];
        const baseColumns = i === 0 ? 6 : 5;
        const aspect = (sw - inset * 2) / (sh - 105 - inset);
        // Preserve the native 30/10 grids. Keep partial rows inside the panel for custom capacities.
        const columns = count <= (i === 0 ? 30 : 10)
            ? baseColumns
            : Math.max(baseColumns, Math.ceil(Math.sqrt(count * aspect)));
        const rows = Math.ceil(count / columns);
        const cw = (sw - inset * 2) / columns, ch = (sh - 105 - inset) / rows;
        const grid = section.getChildByName('Cells')!.getComponent(Graphics)!;
        grid.clear();
        grid.fillColor = new Color().fromHEX(i === 0 ? pigment.SupplyBagLayout.layoutSupplyBagGridFillColor : pigment.SupplyBagLayout.layoutSupplyBagGridFillColor2);
        grid.strokeColor = new Color().fromHEX(i === 0 ? pigment.SupplyBagLayout.layoutSupplyBagGridStrokeColor : pigment.SupplyBagLayout.layoutSupplyBagGridStrokeColor2);
        grid.lineWidth = 1.25;
        for (let slot = 0; slot < SLOT_COUNT[zone]; slot++) {
            const x = left + inset + (slot % columns + .5) * cw;
            const y = top - 105 - (Math.floor(slot / columns) + .5) * ch;
            grid.rect(x - cw / 2 + 2, y - ch / 2 + 2, cw - 4, ch - 4);
            grid.fill(); grid.stroke();
            cells.push({ zone, slot, x: x + section.position.x, y: y + section.position.y, width: cw, height: ch });
        }
    }
    const ds = detail.getComponent(UITransform)!;
    const dx = ds.width / 2, dy = ds.height / 2;
    place(detail.getChildByName('ArtBed')!, -dx + 79, dy - 85, 120, 120);
    place(detail.getChildByName('Illustration')!, -dx + 79, dy - 85);
    const textW = ds.width - 175, textX = 66;
    place(detail.getChildByName('ItemName')!, textX, dy - 48, textW, 52);
    place(detail.getChildByName('ItemStats')!, textX, dy - 98, textW, 52);
    place(detail.getChildByName('ItemText')!, 0, -36, ds.width - 48, ds.height - 224);
    detail.getChildByName('ItemText')!.getComponent(Label)!.fontSize = portrait ? 24 : 20;
    place(detail.getChildByName('Transfer')!, dx - 128, -dy + 41, 214, hitHeight);
    place(detail.getChildByName('Discard')!, -dx + 83, -dy + 41, 132, hitHeight);
    return cells;
}
