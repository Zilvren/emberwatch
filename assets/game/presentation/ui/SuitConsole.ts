import { BlockInputEvents, Button, Color, Graphics, Label, Node, UITransform } from 'cc';
import { SUITS, suitCard, type Suit } from '../../core/content/SuitCards';
import type { GameReadModel } from '../../core/GameReadModel';
import type { ReadonlyValue } from '../../core/state/GameState';
import type { SuitBattleState, SuitOption } from '../../core/state/SuitState';
import { battleEnemies } from '../../core/queries/BattleQueries';
import { encounterDescription } from '../../core/queries/EncounterQueries';

const names: Record<Suit, string> = { '♠': '黑桃', '♦': '方片', '♣': '梅花', '♥': '红桃' };
const ivory = new Color(247, 233, 204);
const pale = new Color(209, 207, 204);
const gold = new Color(230, 192, 127);
const textFont = '"Noto Serif SC", "STSong", "SimSun", serif';
const symbolFont = '"Segoe UI Symbol", "Apple Symbols", sans-serif';

function element(
    parent: Node,
    name: string,
    x: number,
    y: number,
    width: number,
    height: number
): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.setPosition(x, y);
    node.addComponent(UITransform).setContentSize(width, height);
    return node;
}
function caption(
    parent: Node,
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    color: Color,
    text = '',
    left = false
): Label {
    const label = element(parent, name, x, y, w, h).addComponent(Label);
    label.horizontalAlign = left ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.fontFamily = textFont;
    label.fontSize = size;
    label.lineHeight = size + 6;
    label.overflow = Label.Overflow.SHRINK;
    label.enableWrapText = h >= 2 * (size + 5);
    label.color = color;
    label.string = text;
    return label;
}
function plate(node: Node, lit = false): void {
    const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    const { width, height } = node.getComponent(UITransform)!;
    const line = (inset: number) => {
        const w = width / 2 - inset,
            h = height / 2 - inset,
            k = 9;
        g.moveTo(-w + k, -h);
        g.lineTo(w - k, -h);
        g.lineTo(w, -h + k);
        g.lineTo(w, h - k);
        g.lineTo(w - k, h);
        g.lineTo(-w + k, h);
        g.lineTo(-w, h - k);
        g.lineTo(-w, -h + k);
        g.close();
    };
    g.clear();
    g.fillColor = lit ? new Color(65, 52, 42, 249) : new Color(16, 19, 29, 235);
    line(0);
    g.fill();
    g.strokeColor = lit ? gold : new Color(156, 133, 109, 232);
    g.lineWidth = 1.5;
    line(1);
    g.stroke();
    g.lineWidth = 0.75;
    g.strokeColor = new Color(158, 131, 96, 100);
    line(4);
    g.stroke();
}
function button(node: Node, click: () => void): void {
    node.addComponent(Button).transition = Button.Transition.NONE;
    node.on(Node.EventType.MOUSE_ENTER, () => plate(node, true));
    node.on(Node.EventType.MOUSE_LEAVE, () => plate(node));
    node.on(Button.EventType.CLICK, click);
}

type View = ReadonlyValue<SuitBattleState>;

/** A choice belongs to the rules stack. Only the expanded help page is local UI state. */
export class SuitConsole {
    private readonly panel: Node;
    private readonly bulbs: Array<{ icon: Label; ring: Graphics }> = [];
    private readonly face: Label;
    private readonly cycle: Label;
    private readonly bonus: Label;
    private modal: Node | null = null;
    private help = false;
    private visibleChoice?: View['choice'];
    private suspended = false;
    private width = 1440;
    private height = 900;
    private key = '';

    constructor(
        private readonly screen: Node,
        private readonly answer: (id: string) => void,
        private readonly refresh: () => void
    ) {
        this.panel = element(screen, 'SuitCompass', -520, 293, 348, 130);
        plate(this.panel);
        button(this.panel, () => {
            if (this.suspended || this.blocked) return;
            this.help = true;
            this.refresh();
        });
        this.face = caption(this.panel, 'ActiveSuit', -68, 40, 180, 31, 22, ivory, '', true);
        this.cycle = caption(this.panel, 'Rounds', 81, 40, 96, 31, 18, gold);
        caption(this.panel, 'Help', 145, 40, 28, 29, 18, pale, '?');
        for (let i = 0; i < 4; i++) {
            const bulb = element(this.panel, 'Lamp' + i, -112 + 75 * i, 1, 58, 46);
            const ring = bulb.addComponent(Graphics);
            const icon = caption(bulb, 'Pip', 0, 1, 46, 44, 29, ivory, SUITS[i]);
            icon.fontFamily = symbolFont;
            this.bulbs.push({ icon, ring });
        }
        this.bonus = caption(this.panel, 'Progress', 0, -40, 321, 32, 17, pale);
        this.panel.active = false;
        if (typeof window !== 'undefined') window.addEventListener('keydown', this.onKey, true);
    }

    dispose(): void {
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this.onKey, true);
        this.closeModal();
    }
    get blocked(): boolean {
        return !!this.modal;
    }
    private closeModal(): void {
        if (this.modal?.isValid) {
            this.modal.active = false;
            this.modal.destroy();
        }
        this.modal = null;
        this.visibleChoice = undefined;
    }
    private onKey = (event: KeyboardEvent): void => {
        if (!this.blocked || !this.screen.activeInHierarchy || event.repeat) return;
        if (event.key === 'Escape' && this.help) this.hideHelp();
        else {
            const options = this.visibleChoice?.options;
            const option =
                event.key === 'Escape'
                    ? options?.find((item) => item.id === 'cancel' || item.id === 'skip')
                    : /^[0-9]$/.test(event.key)
                      ? options?.[event.key === '0' ? 9 : Number(event.key) - 1]
                      : null;
            if (option) this.choose(option.id);
        }
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    fit(width: number, height: number): void {
        if (this.width === width && this.height === height) return;
        this.width = width;
        this.height = height;
        const scale = height > width ? 1.16 : 1;
        this.panel.setScale(scale, scale, 1);
        this.panel.setPosition(-width / 2 + 21 + 174 * scale, height / 2 - 87 - 65 * scale);
        if (this.modal) {
            this.modal.getComponent(UITransform)!.setContentSize(width, height);
            this.shade(this.modal);
        }
    }
    render(game: GameReadModel, suspended: boolean): void {
        this.suspended = suspended;
        const b = game.battle,
            suit = b?.suit;
        this.panel.active = !!suit;
        if (!b || !suit || suspended) {
            this.help = false;
            this.closeModal();
            return;
        }
        const key = [game.revision, b.turn, b.enemy, suit.face, suit.lit.join('')].join('/');
        if (key !== this.key) {
            this.key = key;
            this.updateDial(suit);
        }
        const choice = suit.choice;
        if (!choice && !this.help) this.closeModal();
        else if (!this.modal || choice !== this.visibleChoice) {
            this.closeModal();
            this.visibleChoice = choice;
            if (choice) this.showChoices(choice.title, choice.options);
            else this.showHelp(game, suit);
        }
    }
    private updateDial(s: View): void {
        this.face.string = names[s.face] + '当令' + (s.turn.locked ? ' · 固定' : '');
        this.cycle.string = '满轮 ' + s.rounds;
        for (let i = 0; i < this.bulbs.length; i++) {
            const { icon, ring: g } = this.bulbs[i],
                suit = SUITS[i];
            const active = s.face === suit || s.turn.extra.indexOf(suit) >= 0;
            const lit = s.lit.indexOf(suit) >= 0;
            g.clear();
            g.fillColor = active
                ? new Color(126, 88, 46)
                : lit
                  ? new Color(52, 57, 65)
                  : new Color(21, 26, 36);
            g.circle(0, 0, 20);
            g.fill();
            g.strokeColor = active ? gold : lit ? new Color(203, 188, 153) : new Color(82, 85, 96);
            g.lineWidth = active ? 2 : 1;
            g.circle(0, 0, 20);
            g.stroke();
            if (lit) {
                g.fillColor = gold;
                g.circle(0, -20, 3);
                g.fill();
            }
            icon.color = active ? ivory : lit ? new Color(225, 202, 162) : new Color(130, 135, 149);
        }
        const facts = [s.lit.length === 4 ? '再前进一次满轮' : '亮灯 ' + s.lit.length + '/4'];
        if (s.turn.freeSkill) facts.push('技能免费');
        if (s.turn.credit) facts.push('减费 ' + s.turn.credit);
        if (s.preventHits) facts.push('免伤 ' + s.preventHits);
        if (s.dyed) facts.push('染牌 ' + s.dyed);
        if (s.powers.length) facts.push('能力 ' + s.powers.length);
        if (facts.length === 1 && s.lit.length !== 4) facts.push('满轮 +1 体力，抽 1');
        this.bonus.string = facts.join('  ·  ');
    }
    private shade(node: Node): void {
        const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        g.clear();
        g.fillColor = new Color(7, 10, 18, 155);
        g.rect(-this.width / 2, -this.height / 2, this.width, this.height);
        g.fill();
    }
    private overlay(title: string, width: number, height: number): Node {
        const root = (this.modal = element(
            this.screen,
            'SuitDecision',
            0,
            0,
            this.width,
            this.height
        ));
        this.shade(root);
        root.addComponent(BlockInputEvents);
        const body = element(root, 'Dialog', 0, 42, width, height);
        plate(body);
        caption(body, 'Heading', 0, height / 2 - 41, width - 75, 48, 27, ivory, title);
        return body;
    }
    private choose(id: string): void {
        if (!this.visibleChoice || this.suspended) return;
        this.closeModal();
        this.answer(id);
    }
    private showChoices(title: string, options: readonly Readonly<SuitOption>[]): void {
        const large = options.some((item) => item.kind);
        const columns = Math.min(large ? 2 : 4, options.length);
        const rows = Math.ceil(options.length / columns);
        const w = large ? 375 : Math.min(235, Math.max(181, 756 / columns));
        const h = large ? 92 : 91;
        const height = 106 + rows * (h + 8);
        const body = this.overlay(title, Math.max(500, columns * (w + 12) + 54), height);
        options.forEach((item, i) => {
            const col = i % columns,
                row = Math.floor(i / columns);
            const count = Math.min(columns, options.length - row * columns);
            const x = (col - (count - 1) / 2) * (w + 12);
            const y = height / 2 - 80 - h / 2 - row * (h + 8);
            const el = element(body, 'Answer-' + i, x, y, w, h);
            plate(el);
            button(el, () => this.choose(item.id));
            caption(el, 'Key', -w / 2 + 21, h / 2 - 20, 27, 26, 16, gold, String((i + 1) % 10));
            const text = caption(
                el,
                'Name',
                0,
                large ? 24 : 1,
                w - 65,
                large ? 29 : h - 22,
                large ? 21 : 23,
                ivory,
                item.label
            );
            text.fontFamily = '"Microsoft YaHei", "Segoe UI Symbol", sans-serif';
            if (item.detail) caption(el, 'Detail', 0, -15, w - 26, 46, 16, pale, item.detail);
        });
    }
    private hideHelp(): void {
        this.help = false;
        this.closeModal();
        this.refresh();
    }
    private showHelp(game: GameReadModel, s: View): void {
        const panel = this.overlay('四色罗盘', 780, 546);
        const enemies = battleEnemies(game.battle!).filter((e) => e.hp > 0);
        const powers = s.powers.map((kind) => suitCard(kind)?.name).join('、');
        const lines = [
            '每回合先转到一种未亮花色。与骰面相同的牌当令，触发牌面上的额外效果。',
            '四盏灯亮齐后，再前进一步才满轮。回复 1 体力并抽 1 张，新骰面点亮第一盏灯。',
            '染色持续到回合结束。同名牌可配对，升级前后仍算同名。能力持续到战斗结束。',
            '本轮染牌 ' + s.turn.dyed + '    本场染牌 ' + s.dyed + '    本场满轮 ' + s.rounds,
            '已部署   ' + (powers || '暂无能力'),
            ...enemies.map(
                (e) => game.scenario.enemies[e.enemy].title + '    ' + encounterDescription(e)
            ),
        ];
        lines.forEach((line, i) =>
            caption(
                panel,
                'Rule' + i,
                0,
                166 - 54 * i,
                700,
                50,
                19,
                i >= 3 ? gold : pale,
                line,
                true
            )
        );
        const back = element(panel, 'Close', 0, -221, 158, 48);
        plate(back);
        button(back, () => this.hideHelp());
        caption(back, 'Name', 0, 1, 136, 40, 21, ivory, '回到战斗');
    }
}
