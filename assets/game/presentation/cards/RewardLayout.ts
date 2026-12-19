import { Label, Node, UITransform } from 'cc';
import { ButtonPresentation } from '../ui/ButtonPresentation';
import { place } from '../ui/CampRoomLayout';

/** A single material card is centered. Three battle rewards form a triangle on narrow windows. */
export function arrangeRewards(screen: Node, width: number, height: number, single: boolean) {
    const compact = width / height < 1.08;
    const scale = compact
        ? Math.min(width / 672, height / 1300)
        : Math.min(width / 1192, height / 880);
    screen.setScale(scale, scale, 1);
    const node = (name: string) => screen.getChildByName(name)!;
    screen.getComponent(UITransform)!.setContentSize(width / scale, height / scale);
    for (const name of ['SceneEdgeShade', 'RewardScrim'])
        node(name)
            .getComponent(UITransform)!
            .setContentSize(width / scale, height / scale);
    for (let i = 0; i < 3; i++) {
        const holder = node('RewardCandidate' + i + 'Host');
        const x = compact ? (single || i === 2 ? 0 : (i - 0.5) * 309) : (i - 1) * 370;
        const y = compact ? (single ? 50 : i === 2 ? -169 : 251) : 5;
        holder.setPosition(x, y);
        const factor = compact && single ? 1.37 : compact ? 0.97 : 1;
        holder.setScale(factor, factor, 1);
    }
    const label = (id: string, y: number, w: number, h: number, size: number) => {
        const n = node(id),
            caption = n.getComponent(Label)!;
        place(n, 0, y, w, h);
        caption.enableWrapText = true;
        caption.fontSize = size;
        caption.lineHeight = size + 6;
    };
    label('RewardHeading', compact ? 564 : 300, compact ? 600 : 1000, 56, compact ? 37 : 32);
    label('RewardCapacity', compact ? 515 : 260, compact ? 600 : 1000, 42, compact ? 23 : 19);
    label(
        'RewardSelectionHint',
        compact ? -426 : -236,
        compact ? 605 : 1110,
        compact ? 72 : 44,
        compact ? 22 : 18
    );
    const button = (name: string, x: number, y: number, w: number, h: number) => {
        const n = node(name);
        n.setPosition(x, y);
        n.getComponent(ButtonPresentation)?.resize(w, h);
    };
    button(
        'reward-confirm',
        compact ? -78 : 0,
        compact ? -512 : -298,
        compact ? 390 : 370,
        compact ? 66 : 52
    );
    button(
        'rewards-done',
        compact ? 204 : 370,
        compact ? -512 : -298,
        compact ? 152 : 224,
        compact ? 66 : 52
    );
    button('claim-supplies', compact ? -147 : -370, compact ? -595 : -370, 250, compact ? 60 : 46);
    button('reward-bag', compact ? 147 : 0, compact ? -595 : -370, 250, compact ? 60 : 46);
    return { width: width / scale, height: height / scale };
}
