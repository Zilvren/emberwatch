import {
    BlockInputEvents,
    Button,
    Graphics,
    Label,
    Node,
    Sprite,
    SpriteAtlas,
    UITransform,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import {
    RELIC_CHEST,
    RELIC_CHEST_CHOICES,
    relicInfo,
    type RelicId,
} from '../../core/content/ExpeditionRelics';
import { hex, makeLabel, makeNode, makeSprite } from '../map/MapGraphics';
import { terraceFrame } from '../map/TerraceArt';
import { terracePaintSize } from '../map/TerraceLayout';
import { phrases } from '../InterfaceText';
import { ButtonAction } from './ButtonAction';
import { ButtonPresentation } from './ButtonPresentation';
import { ButtonFocusGroup } from './ButtonFocusGroup';
import { expeditionRelicFrame } from './BattleRelicBar';

const say = phrases('RelicChestPanel');
const ivory = '#F4EBD9',
    gold = '#E3C187',
    muted = '#C1CDDA';
// The table scales to the viewport. A higher raster density keeps the type sharp on mobile.
const density = 2;
function label(
    parent: Node,
    name: string,
    text: string,
    size: number,
    color: string,
    width: number,
    height: number
) {
    const result = makeLabel(
        parent,
        name,
        text,
        size * density,
        color,
        width * density,
        height * density,
        Label.HorizontalAlign.CENTER
    );
    result.node.setScale(1 / density, 1 / density, 1);
    return result;
}

function interactive(parent: Node, id: string, w: number, h: number) {
    const node = makeNode(parent, id, w, h);
    node.addComponent(Button).transition = Button.Transition.NONE;
    const action = node.addComponent(ButtonAction);
    action.actionId = id;
    node.addComponent(ButtonPresentation);
    node.on(Button.EventType.CLICK, () => action.activate());
    return action;
}

function rule(ink: Graphics, x: number, y: number, half: number) {
    ink.fillColor = hex(gold, 122);
    ink.rect(x - half, y - 0.6, half * 2, 1.2);
    ink.fill();
    ink.fillColor = hex(gold);
    ink.moveTo(x, y + 4);
    ink.lineTo(x + 4, y);
    ink.lineTo(x, y - 4);
    ink.lineTo(x - 4, y);
    ink.close();
    ink.fill();
}

class Choice {
    readonly action: ButtonAction;
    private readonly ink: Graphics;
    private readonly picture: Sprite;
    private readonly title: Label;
    private readonly body: Label;
    private readonly note: Label;
    private selected = false;
    private hover = false;
    private portrait = false;

    constructor(parent: Node) {
        this.action = interactive(parent, 'relic-select', 330, 380);
        const root = this.action.node;
        this.ink = root.addComponent(Graphics);
        this.picture = makeSprite(root, 'Relic', null, 154, 154);
        this.title = label(root, 'Name', '', 31, ivory, 296, 52);
        this.action.caption = this.title;
        this.body = label(root, 'Effect', '', 22, muted, 292, 100);
        this.body.enableWrapText = true;
        this.body.lineHeight = 32 * density;
        this.note = label(root, 'Status', '', 18, gold, 280, 32);
        root.on(Node.EventType.MOUSE_ENTER, () => {
            this.hover = true;
            this.paint();
        });
        root.on(Node.EventType.MOUSE_LEAVE, () => {
            this.hover = false;
            this.paint();
        });
        root.on('control-key-focus', (focused: boolean) => {
            this.hover = focused;
            this.paint();
        });
    }

    bind(
        id: RelicId,
        count: number,
        selected: boolean,
        hasRepeats: boolean,
        atlas: SpriteAtlas | null
    ) {
        if (this.action.payload !== id) this.hover = false;
        this.action.payload = id;
        this.selected = selected;
        const info = relicInfo(id);
        this.title.string = info.name;
        this.body.string =
            info.effect.indexOf('\n') >= 0 ? info.effect : info.effect.replace('，', '，\n');
        this.note.string = count ? say('stack', count, count + 1) : hasRepeats ? say('new') : '';
        this.picture.spriteFrame = expeditionRelicFrame(id, atlas);
        this.paint();
    }

    fit(i: number, portrait: boolean) {
        this.portrait = portrait;
        const node = this.action.node;
        node.setPosition(portrait ? 0 : (i - 1) * 354, portrait ? 199 - i * 214 : -4);
        node.getComponent(UITransform)!.setContentSize(portrait ? 625 : 330, portrait ? 195 : 380);
        this.body.getComponent(UITransform)!.width = (portrait ? 376 : 292) * density;
        this.note.node.setPosition(portrait ? 95 : 0, portrait ? -65 : 157);
        this.paint();
    }

    private paint() {
        const g = this.ink;
        const { width: w, height: h } = this.action.getComponent(UITransform)!;
        const active = this.selected || this.hover;
        const annotated = !!this.note.string;
        const artY = this.portrait ? 0 : annotated ? 64 : 81;
        this.picture.node.setPosition(this.portrait ? -212 : 0, artY);
        this.title.node.setPosition(
            this.portrait ? 95 : 0,
            this.portrait ? (annotated ? 59 : 46) : -38
        );
        this.body.node.setPosition(
            this.portrait ? 95 : 0,
            this.portrait ? (annotated ? 0 : -20) : -118
        );
        const stroke = this.selected ? '#F1CA81' : this.hover ? '#C7AD81' : '#526379';
        g.clear();
        g.fillColor = hex(this.selected ? '#283949' : this.hover ? '#243547' : '#172536', 249);
        g.roundRect(-w / 2, -h / 2, w, h, 10);
        g.fill();
        g.strokeColor = hex(stroke);
        g.lineWidth = this.selected ? 3 : 1.5;
        g.roundRect(-w / 2, -h / 2, w, h, 10);
        g.stroke();
        for (const dx of [-1, 1])
            for (const dy of [-1, 1]) {
                const x = dx * (w / 2 - 9),
                    y = dy * (h / 2 - 9);
                g.moveTo(x - dx * 20, y);
                g.lineTo(x, y);
                g.lineTo(x, y - dy * 20);
                g.stroke();
            }
        for (let j = 10; j > 0; j--) {
            g.fillColor = hex(this.selected ? '#FBC76D' : '#A5CDE6', active ? 6 : 3);
            g.ellipse(this.portrait ? -212 : 0, artY, 9.5 * j, 9.1 * j);
            g.fill();
        }
        if (!this.portrait) rule(g, 0, -73, 102);
        if (this.selected) {
            const x = w / 2 - 38,
                y = h / 2 - 34;
            g.strokeColor = hex(gold);
            g.lineWidth = 4;
            g.moveTo(x - 11, y);
            g.lineTo(x - 3, y - 7);
            g.lineTo(x + 12, y + 9);
            g.stroke();
        }
        this.title.color = hex(this.selected ? gold : ivory);
        this.picture.node.setScale(active ? 1.055 : 1, active ? 1.055 : 1, 1);
    }
}

/** The offer belongs to the saved expedition. Only highlighting a candidate is UI state. */
export class RelicChestPanel {
    private readonly root: Node;
    private readonly table: Node;
    private readonly choices: Choice[] = [];
    private readonly heading: Label;
    private readonly hint: Label;
    private readonly chest: Sprite;
    private readonly confirm: ButtonAction;
    private width = 1440;
    private height = 900;

    constructor(
        parent: Node,
        private readonly atlas: SpriteAtlas | null
    ) {
        this.root = makeNode(parent, 'RelicChestPanel');
        this.root.active = false;
        this.root.addComponent(BlockInputEvents);
        this.root.addComponent(Graphics);
        this.table = makeNode(this.root, 'Relics');
        const chestSize = terracePaintSize('openedChest', 88);
        this.chest = makeSprite(this.table, 'OpenChest', terraceFrame('openedChest'), chestSize, chestSize);
        this.heading = label(this.table, 'Title', RELIC_CHEST.title, 44, ivory, 360, 72);
        this.hint = label(this.table, 'Hint', say('hint'), 22, muted, 660, 45);
        for (let i = 0; i < RELIC_CHEST_CHOICES; i++) this.choices.push(new Choice(this.table));
        this.confirm = interactive(this.table, 'relic-claim', 350, 72);
        this.confirm.node.addComponent(Graphics);
        this.confirm.caption = label(this.confirm.node, 'Caption', '', 26, ivory, 325, 58);
        const focus = this.root.addComponent(ButtonFocusGroup);
        focus.modal = true;
        focus.buttons = [...this.choices.map((c) => c.action.node), this.confirm.node];
        focus.initialButton = this.choices[0].action.node;
    }

    fit(width: number, height: number) {
        this.width = width;
        this.height = height;
        if (!this.root.active) return;
        this.root.getComponent(UITransform)!.setContentSize(width, height);
        const g = this.root.getComponent(Graphics)!;
        g.clear();
        g.fillColor = hex('#07121E', 222);
        g.rect(-width / 2, -height / 2, width, height);
        g.fill();
        const portrait = width / height < 0.95;
        const k = portrait
            ? Math.min(width / 690, height / 994)
            : Math.min(width / 1140, height / 722);
        this.table.setScale(k, k, 1);
        const top = portrait ? 426 : 285;
        this.chest.node.setPosition(-22 * RELIC_CHEST.title.length - 14, top + 4);
        this.heading.node.setPosition(44, top);
        this.hint.node.setPosition(0, top - 63);
        this.confirm.node.setPosition(0, portrait ? -405 : -276);
        this.choices.forEach((choice, i) => choice.fit(i, portrait));
    }

    render(game: GameReadModel, selected: string) {
        const offer = game.extractionMap?.relicOffer;
        const open = !!offer && game.phase === 'map';
        if (this.root.active !== open) {
            this.root.active = open;
            if (open) {
                this.root.setSiblingIndex(this.root.parent!.children.length - 1);
                this.fit(this.width, this.height);
            }
        }
        if (!open || !offer) return;
        const stock = game.extractionMap?.foundRelics;
        const hasRepeats = offer.some((id) => !!stock?.[id]);
        offer.forEach((id, i) =>
            this.choices[i].bind(id, stock?.[id] ?? 0, id === selected, hasRepeats, this.atlas)
        );
        const id = offer.find((x) => x === selected);
        this.confirm.setEnabled(!!id);
        this.confirm.setText(id ? say('take', relicInfo(id).name) : say('pick'));
        const ink = this.confirm.node.getComponent(Graphics)!;
        ink.clear();
        ink.fillColor = hex(id ? '#624528' : '#243344');
        ink.roundRect(-175, -36, 350, 72, 7);
        ink.fill();
        ink.strokeColor = hex(id ? gold : '#788693');
        ink.lineWidth = 2;
        ink.roundRect(-175, -36, 350, 72, 7);
        ink.stroke();
    }
}
