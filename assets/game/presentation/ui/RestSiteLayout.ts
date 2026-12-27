import { Node, UITransform } from 'cc';
import { fitCampRoom } from './CampRoomLayout';

export function fitRestSite(root: Node, width: number, height: number): void {
    const cover = Math.max(width / 1440, height / 900);
    root.getChildByName('Painting')!.setScale(cover, cover, 1);
    root.getChildByName('EdgeShade')!.getComponent(UITransform)!.setContentSize(width, height);
    const controls = root.getChildByName('RestControls')!;
    fitCampRoom(controls, width, height);
    const area = controls.getComponent(UITransform)!;
    const side = area.width / 2 - Math.min(70, area.width * 0.048);
    const top = area.height / 2 - Math.min(74, area.height * 0.08);
    controls.getChildByName('Heading')!.setPosition(-side, top - 36);
    controls.getChildByName('Health')!.setPosition(side - 95, top);
    controls.getChildByName('rest-done')!.setPosition(side - 89, -area.height / 2 + 42);

    const row = controls.getChildByName('Choices')!;
    const columns = area.width >= 880 ? 3 : 2;
    const spacing = Math.min(310, (side * 2) / columns);
    const rows = Math.ceil(row.children.length / columns);
    row.setPosition(0, -area.height / 2 + 174);
    row.children.forEach((choice, index) => {
        const line = Math.floor(index / columns);
        const count = Math.min(columns, row.children.length - line * columns);
        choice.setPosition(
            ((index % columns) - (count - 1) / 2) * spacing,
            (rows - 1 - line) * 204
        );
    });
}
