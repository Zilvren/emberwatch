import { inkColor, pigment } from '../Palette';
import { Graphics, Label, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { Profession } from '../../core/content/Professions';
import { RELIC_SLOT_COSTS, type CampRelicId } from '../../core/content/GateCamp';
import { phrases } from '../InterfaceText';
import { place } from './CampRoomLayout';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';

// Only the controls drawn by the folio belong to this contract.
interface DeparturePanel {
    readonly node: Node;
    readonly choices: readonly ButtonAction[];
    readonly confirm: ButtonAction | null;
    readonly close: ButtonAction | null;
    readonly relicLoadout: Node | null;
    readonly relicChoices: readonly ButtonAction[];
    readonly relicEffect: Label | null;
}

const say = phrases('EntrySelection');
const cream = inkColor(pigment.DepartureFolio.cream);
const brass = inkColor(pigment.DepartureFolio.brass);
const dim = inkColor(pigment.DepartureFolio.dim);
const serif = '"Noto Serif SC","STSong","SimSun",serif';
const left = Label.HorizontalAlign.LEFT;
const right = Label.HorizontalAlign.RIGHT;

function ink(
    node: Node,
    name: string,
    text: string,
    x: number,
    y: number,
    w: number,
    font: number,
    color = cream,
    align = left,
    height = font * 1.6
): Label {
    let child = node.getChildByName(name);
    if (!child) {
        child = new Node(name);
        child.layer = node.layer;
        child.parent = node;
        child.addComponent(UITransform);
        child.addComponent(Label);
    }
    const label = child.getComponent(Label)!;
    label.fontFamily = serif;
    label.fontSize = font;
    label.lineHeight = Math.round(font * 1.35);
    label.enableWrapText = height > font * 2;
    label.overflow = Label.Overflow.SHRINK;
    label.horizontalAlign = align;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.color = color;
    label.string = text;
    place(child, x, y, w, height);
    return label;
}

// Keep native button events, focus, disabled state and keyboard navigation.
function control(button: ButtonAction, x: number, y: number, w: number, h: number): Graphics {
    const view = button.getComponent(ButtonPresentation)!;
    view.surface!.active = false;
    button.caption!.node.active = false;
    view.resize(w, h);
    const node = button.node;
    place(node, x, y);
    const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    g.clear();
    return g;
}

function mark(g: Graphics, selected: boolean, w: number, h: number): void {
    const x = -w / 2;
    g.fillColor = selected ? inkColor(pigment.DepartureFolio.selectedBorder) : inkColor(pigment.DepartureFolio.idleBorder);
    g.rect(x, -h / 2, w, 1.5);
    g.fill();
    if (!selected) return;
    g.fillColor = inkColor(pigment.DepartureFolio.tint);
    g.rect(x, -h / 2 + 2, w, h - 3);
    g.fill();
    g.fillColor = brass;
    g.moveTo(x + 16, 7);
    g.lineTo(x + 22, 0);
    g.lineTo(x + 16, -7);
    g.lineTo(x + 10, 0);
    g.close();
    g.fill();
}

interface Departure {
    game: GameReadModel;
    profession: Profession;
    selected: readonly CampRelicId[];
    icon: Sprite | null;
    startingName?: string;
}

/** The same class art stays visible between the two steps. Only the side columns change. */
export class DepartureFolio {
    private model?: Departure;
    private width = 1440;
    private height = 900;
    private readonly hover = new Map<ButtonPresentation, Label>();

    constructor(private readonly panel: DeparturePanel) {}

    fit(width: number, height: number): void {
        this.width = width;
        this.height = height;
        if (this.model && this.panel.node.activeInHierarchy) this.draw(this.model);
    }

    refresh(model: Departure): void {
        this.model = model;
        this.draw(model);
    }

    update(): void {
        this.hover.forEach((label, button) => {
            const state = button.state;
            const color =
                state === 'disabled'
                    ? dim
                    : state === 'pressed' ||
                        state === 'hover' ||
                        state === 'focus' ||
                        button.variant === 'primary'
                      ? brass
                      : cream;
            if (!label.color.equals(color)) label.color = color;
        });
    }

    private draw({ game, profession, selected, icon, startingName }: Departure): void {
        const panel = this.panel,
            root = panel.node;
        const scale = Math.min(this.width / 1440, this.height / 710);
        const w = this.width / scale,
            h = this.height / scale;
        const x = -0.31 * w, y = Math.min(0.1 * h, 105), other = 0.322 * w;
        const stock = panel.relicLoadout!;
        const show = panel.relicChoices.filter((b) => b.node.active);
        root.setScale(scale, scale, 1);
        const cover = root.getChildByName('EntryBackdrop')!;
        place(cover, 0, 0, w, h);
        const shade = cover.getComponent(Graphics)!;
        shade.clear();
        shade.enabled = profession === 'magician';
        if (shade.enabled) {
            // Fade the card table behind the relic slots without dimming the figure.
            const wash = inkColor(pigment.CampClassSelection.background);
            wash.a = 14;
            shade.fillColor = wash;
            for (let i = 0; i < 20; i++) {
                const t = i / 20;
                shade.rect(-w / 2, -h / 2, w * (0.42 - 0.14 * t), h * (0.56 - 0.29 * t));
                shade.fill();
            }
        }
        stock.getChildByName('RelicDivider')!.active = false;
        this.hover.clear();
        const track = (b: ButtonAction, label: Label) =>
            this.hover.set(b.getComponent(ButtonPresentation)!, label);
        control(panel.close!, -0.404 * w, h / 2 - 47, 198, 76);
        track(panel.close!, ink(panel.close!.node, 'BackText', say('backToClass'), 0, 0, 188, 23));
        ink(root, 'EntryTitle', say('preparation'), x, y + 158, 410, 52);
        ink(root, 'EntrySummary', say('available', game.supplies), x, y + 97, 404, 24, brass);
        ink(root, 'Budget', say('budget'), x + 108, y + 97, 186, 22, dim, right);
        ink(root, 'Slots', say('carry', selected.length, game.relicSlots), x, y + 30, 410, 25);

        panel.choices.forEach((b, i) => {
            if (!b.node.active) return;
            const active = !!selected[i] || b.getComponent(ButtonPresentation)!.variant === 'primary';
            const g = control(b, x, y - 36 - i * 72, 410, 72);
            mark(g, active, 410, 72);
            const tone = !b.enabled ? dim : active ? brass : cream;
            ink(b.node, 'Index', ['I','II','III'][i], -152, 0, 42, 22, dim);
            const gap = RELIC_SLOT_COSTS[i] - game.supplies;
            const hint = selected[i] ? say('remove') : i === game.relicSlots && gap > 0 ? say('short', gap) : '';
            track(b, ink(b.node, 'SlotName', b.caption!.string, hint ? -20 : 30, 0, hint ? 210 : 310, 22, tone));
            ink(b.node, 'Hint', hint, 143, 0, 112, 19, selected[i] ? dim : inkColor(pigment.DepartureFolio.unavailable), right);
        });
        ink(root, 'EntryDetail', say('consume'), x, y - 258, 410, 21, shade.enabled ? cream : dim);
        const columns = show.length > 4 ? 2 : 1;
        const rows = Math.ceil(show.length / columns);
        const head = y + (rows > 3 ? 161 : 116);
        if (icon) place(icon.node, other - 140, head, 76, 76);
        ink(stock, 'BuiltIn', say('intrinsic'), other + 44, head + 24, 240, 20, brass).node.active = !!startingName;
        ink(stock, 'BuiltInName', startingName ?? '', other + 44, head - 19, 240, 33).node.active = !!startingName;
        ink(
            stock,
            'RelicSlot',
            say('warehouse'),
            other,
            head - 87,
            374,
            25,
            brass
        );
        show.forEach((b, i) => {
            const active = selected.some(id => id === b.payload);
            const width = columns === 1 ? 374 : 196;
            const cx = other + (columns === 1 ? 0 : i % 2 ? 105 : -105);
            const g = control(b, cx, head - 139 - 56 * Math.floor(i / columns), width, 56);
            mark(g, active, width, 56);
            track(
                b,
                ink(b.node, 'Relic', b.caption!.string, 12, 0, width - 38, 22, active ? brass : cream)
            );
        });
        const effectY = head - 154 - 56 * rows;
        ink(
            stock,
            'RelicEffect',
            panel.relicEffect!.string,
            other,
            effectY,
            374,
            21,
            dim,
            left,
            82
        );
        stock.getChildByName('RelicCost')!.active = false;
        const pay = panel.confirm!;
        const arrow = control(pay, 0.353 * w, -0.4 * h, 339, 79);
        track(pay, ink(pay.node, 'PayText', pay.caption!.string, -42, 0, 246, 28, brass, right));
        arrow.fillColor = brass;
        arrow.rect(107, -1, 48, 2);
        arrow.fill();
        arrow.moveTo(145, 8);
        arrow.lineTo(164, 0);
        arrow.lineTo(145, -8);
        arrow.lineTo(151, 0);
        arrow.close();
        arrow.fill();
    }
}
