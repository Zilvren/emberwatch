import { inkColor, pigment } from '../Palette';
import { Graphics, Label, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { Profession } from '../../core/content/Professions';
import { ENTRY_TIERS, ENTRY_TIER_IDS, type EntryTierId } from '../../core/content/EntryTiers';
import { RELIC_SLOT_COUNT, type CampRelicId } from '../../core/content/GateCamp';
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
    selection: EntryTierId;
    relic?: CampRelicId;
    icon: Sprite | null;
    startingName?: string;
    budgets: string[];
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

    private draw({ game, profession, selection, relic, icon, startingName, budgets }: Departure): void {
        const panel = this.panel,
            root = panel.node;
        const scale = Math.min(this.width / 1440, this.height / 710);
        const w = this.width / scale,
            h = this.height / scale;
        const x = -0.31 * w,
            y = 0.12 * h,
            other = 0.322 * w;
        const tier = ENTRY_TIERS[selection];
        const stock = panel.relicLoadout!;
        const show = panel.relicChoices.filter((b) => b.node.active);
        root.setScale(scale, scale, 1);
        const cover = root.getChildByName('EntryBackdrop')!;
        place(cover, 0, 0, w, h);
        const shade = cover.getComponent(Graphics)!;
        shade.clear();
        shade.enabled = profession === 'magician';
        if (shade.enabled) {
            // Fade the card table behind the cost summary without dimming the figure.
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
        ink(root, 'TierHeading', say('investment'), x - 126, y + 49, 92, 20, dim);
        ink(
            root,
            'CostHeading',
            say('spend'),
            x - 9,
            y + 49,
            96,
            20,
            dim,
            Label.HorizontalAlign.CENTER
        );
        ink(root, 'StaminaHeading', say('perTurn'), x + 112, y + 49, 151, 20, dim, right);

        panel.choices.forEach((b, i) => {
            const t = ENTRY_TIERS[ENTRY_TIER_IDS[i]],
                active = selection === t.id;
            const g = control(b, x, y - i * 72, 410, 72);
            mark(g, active, 410, 72);
            const tone = !b.enabled ? dim : active ? brass : cream;
            const price = b.enabled
                ? t.cost
                    ? String(t.cost)
                    : say('free')
                : say('short', t.cost, t.cost - game.supplies);
            track(b, ink(b.node, 'Tier', t.name, -124, 0, 96, 25, tone));
            ink(
                b.node,
                'Price',
                price,
                -9,
                0,
                114,
                23,
                b.enabled ? tone : inkColor(pigment.DepartureFolio.unavailable),
                Label.HorizontalAlign.CENTER
            );
            ink(b.node, 'Budget', budgets[i], 112, 0, 150, 23, tone, right);
        });
        ink(
            root,
            'EntryDetail',
            say('remaining', game.supplies - tier.cost),
            x,
            y - 298,
            409,
            23,
            shade.enabled ? cream : dim
        );

        // Leave a full line of space above the payment action when all three relics are stocked.
        const head = show.length ? y + (show.length >= 3 ? 154 : 130) : y + 55;
        if (icon) place(icon.node, other - 140, head, 76, 76);
        ink(stock, 'BuiltIn', say('intrinsic'), other + 44, head + 24, 240, 20, brass).node.active = !!startingName;
        ink(stock, 'BuiltInName', startingName ?? '', other + 44, head - 19, 240, 33).node.active = !!startingName;
        ink(
            stock,
            'RelicSlot',
            say('carry', relic ? 1 : 0, RELIC_SLOT_COUNT),
            other,
            head - 100,
            374,
            25,
            brass
        );
        show.forEach((b, i) => {
            const active = (relic ?? '') === b.payload;
            const g = control(b, other, head - 152 - 60 * i, 374, 60);
            mark(g, active, 374, 60);
            track(
                b,
                ink(b.node, 'Relic', b.caption!.string, 12, 0, 332, 23, active ? brass : cream)
            );
        });
        const effectY = head - 164 - 60 * show.length;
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
        place(stock.getChildByName('RelicCost')!, other, effectY - 54, 374, 28);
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
