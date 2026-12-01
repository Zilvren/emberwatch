import { Node, UITransform } from 'cc';
import { fitCampRoom } from './CampRoomLayout';

export function fitRestSite(root: Node, width: number, height: number): void {
    const cover = Math.max(width / 1440, height / 900);
    root.getChildByName('Painting')!.setScale(cover, cover, 1);
    root.getChildByName('EdgeShade')!.getComponent(UITransform)!.setContentSize(width, height);
    const controls = root.getChildByName('RestControls')!;
    fitCampRoom(controls, width, height);
    const area = controls.getComponent(UITransform)!;
    const side = area.width / 2 - Math.min(70, area.width * .048);
    const top = area.height / 2 - Math.min(74, area.height * .08);
    controls.getChildByName('Heading')!.setPosition(-side, top - 36);
    controls.getChildByName('Health')!.setPosition(side - 95, top);
    controls.getChildByName('rest-done')!.setPosition(side - 89, -area.height / 2 + 42);

    const row = controls.getChildByName('Choices')!;
    const columns = area.width >= 1000 ? 4 : 2;
    const spacing = Math.min(272, side * 2 / columns);
    const lower = -area.height / 2 + 165;
    row.setPosition(0, columns === 4 ? lower : lower + 195);
    row.children.forEach((choice, index) => {
        choice.setPosition(((index % columns) - (columns - 1) / 2) * spacing,
            -Math.floor(index / columns) * 195);
    });
}
