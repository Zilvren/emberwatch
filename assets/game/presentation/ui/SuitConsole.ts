import { inkColor, pigment } from '../Palette';
import { BlockInputEvents, Button, Color, Graphics, Label, Node, UITransform } from 'cc';
import { SUITS, suitCard } from '../../core/content/SuitCards';
import type { GameReadModel } from '../../core/GameReadModel';
import type { ReadonlyValue } from '../../core/state/GameState';
import type { SuitAmountChoice, SuitBattleState, SuitOption } from '../../core/state/SuitState';
import { battleEnemies } from '../../core/queries/BattleQueries';
import { encounterDescription } from '../../core/queries/EncounterQueries';
import { wagerQuote } from '../../core/queries/SuitQueries';
import { suitNames as names } from '../cards/SuitFace';

const ivory = inkColor(pigment.SuitConsole.ivory);
const pale = inkColor(pigment.SuitConsole.pale);
const gold = inkColor(pigment.SuitConsole.gold);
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
    g.fillColor = lit ? inkColor(pigment.SuitConsole.activePlate) : inkColor(pigment.SuitConsole.idlePlate);
    line(0);
    g.fill();
    g.strokeColor = lit ? inkColor(pigment.SuitConsole.activeTrim) : inkColor(pigment.SuitConsole.idleTrim);
    g.lineWidth = 1.35;
    line(1);
    g.stroke();
    g.lineWidth = 0.8;
    g.strokeColor = lit ? inkColor(pigment.SuitConsole.activeRing) : inkColor(pigment.SuitConsole.idleRing);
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
    private amountDraft?: {
        value: number;
        fresh: boolean;
        range: Readonly<SuitAmountChoice>;
        display: Label;
    };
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
        this.bonus = caption(this.panel, 'Progress', 0, -39, 321, 46, 15, pale);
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
        this.amountDraft = undefined;
    }
    private onKey = (event: KeyboardEvent): void => {
        if (!this.blocked || !this.screen.activeInHierarchy || event.repeat) return;
        if (event.key === 'Escape' && this.help) this.hideHelp();
        else if (this.amountDraft) {
            if (event.key === 'Enter') this.confirmAmount();
            else if (event.key === 'Escape') {
                const option = this.visibleChoice?.options.find(
                    (item) => item.id === 'amount:0' || item.id === 'cancel'
                );
                if (option) this.choose(option.id);
            } else if (/^[0-9]$/.test(event.key)) this.editAmount(event.key);
            else if (event.key === 'Backspace') this.editAmount('back');
            else if (event.key === 'Delete') this.editAmount('clear');
        } else {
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
            const body = this.modal.getChildByName('Dialog');
            if (body) this.fitDialog(body);
        }
    }
    render(game: GameReadModel, suspended: boolean): void {
        this.suspended = suspended;
        const b = game.battle,
            suit = b?.suit;
        // Keep the top-left compass panel hidden; only interactive card-choice modals remain active.
        this.panel.active = false;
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
            if (choice?.amount) this.showAmount(choice.title, choice.options, choice.amount);
            else if (choice) this.showChoices(choice.title, choice.options);
            else this.showHelp(game, suit);
        }
    }
    private updateDial(s: View): void {
        this.face.string = s.gamble
            ? '赌局 · ' + names[s.face]
            : names[s.face] + '当令' + (s.turn.locked ? ' · 固定' : '');
        this.cycle.string = s.gamble ? '骰面开奖' : '满轮 ' + s.rounds;
        for (let i = 0; i < this.bulbs.length; i++) {
            const { icon, ring: g } = this.bulbs[i],
                suit = SUITS[i];
            const active = !s.gamble && (s.face === suit || s.turn.extra.indexOf(suit) >= 0);
            const lit = s.lit.indexOf(suit) >= 0;
            g.clear();
            g.fillColor = active
                ? inkColor(pigment.SuitConsole.selectedFace)
                : lit
                  ? inkColor(pigment.SuitConsole.litFace)
                  : inkColor(pigment.SuitConsole.idleFace);
            g.circle(0, 0, 20);
            g.fill();
            g.strokeColor = active ? gold : lit ? inkColor(pigment.SuitConsole.litBorder) : inkColor(pigment.SuitConsole.idleBorder);
            g.lineWidth = active ? 2 : 1;
            g.circle(0, 0, 20);
            g.stroke();
            if (lit) {
                g.fillColor = gold;
                g.circle(0, -20, 3);
                g.fill();
            }
            icon.color = active ? ivory : lit ? inkColor(pigment.SuitConsole.litIcon) : inkColor(pigment.SuitConsole.idleIcon);
        }
        const facts = [
            s.gamble
                ? '筹码引擎'
                : s.lit.length === 4
                  ? '再掷或向前满轮'
                  : '亮灯 ' + s.lit.length + '/4',
        ];
        if (s.turn.freeSkill) facts.push('技能免费');
        if (s.turn.credit) facts.push('减费 ' + s.turn.credit);
        if (s.preventHits) facts.push('免伤 ' + s.preventHits);
        if (s.dyed) facts.push('染牌 ' + s.dyed);
        if (s.powers.length) facts.push('能力 ' + s.powers.length);
        if (s.debt) facts.push('待还 ' + s.debt + ' 费');
        const ticket = s.ticket;
        let betting = '底池 ' + s.pot + ' 枚';
        if (ticket) {
            const q = wagerQuote(ticket);
            const pursuit = ticket.riders.reduce((sum, rider) => sum + rider.damage, 0);
            betting += ' · 押 ' + ticket.colors.join('') + q.principal;
            if (ticket.rescues) betting += ' · 改运 ' + ticket.rescues;
            if (pursuit) betting += ' · 追击 ' + pursuit;
        } else if (s.lastWager) {
            const last = s.lastWager;
            betting +=
                ' · ' +
                last.face +
                { win: '命中', refund: '退本', loss: '认亏' }[last.outcome] +
                (last.net > 0 ? ' +' + last.net : last.net < 0 ? ' ' + last.net : '');
        }
        this.bonus.string = facts.join(' · ') + '\n' + betting;
    }
    private shade(node: Node): void {
        const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        g.clear();
        g.fillColor = inkColor(pigment.SuitConsole.shadow);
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
        this.fitDialog(body);
        return body;
    }
    private fitDialog(body: Node): void {
        const size = body.getComponent(UITransform)!;
        const scale = Math.min(
            1,
            (this.width - 28) / size.width,
            (this.height - 120) / size.height
        );
        body.setScale(scale, scale, 1);
    }
    private choose(id: string): void {
        if (!this.visibleChoice || this.suspended) return;
        this.closeModal();
        this.answer(id);
    }
    private showChoices(title: string, options: readonly Readonly<SuitOption>[]): void {
        const large = options.some((item) => item.kind);
        const details = options.some((item) => item.detail);
        const columns = Math.min(large ? 2 : details ? 3 : 4, options.length);
        const rows = Math.ceil(options.length / columns);
        const w = large ? 375 : details ? 285 : Math.min(235, Math.max(181, 756 / columns));
        const h = details || large ? 106 : 91;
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
                details || large ? 26 : 1,
                w - 65,
                details || large ? 30 : h - 22,
                details || large ? 21 : 23,
                ivory,
                item.label
            );
            text.fontFamily = '"Microsoft YaHei", "Segoe UI Symbol", sans-serif';
            if (item.detail) caption(el, 'Detail', 0, -19, w - 26, 54, 16, pale, item.detail);
        });
    }
    private showAmount(
        title: string,
        options: readonly Readonly<SuitOption>[],
        range: Readonly<SuitAmountChoice>
    ): void {
        const body = this.overlay(title, 720, 530);
        const display = caption(body, 'Amount', 0, 165, 650, 50, 30, ivory);
        this.amountDraft = { value: range.initial, fresh: true, range, display };
        this.refreshAmount();
        options.forEach((item, i) => {
            const x = (i - (options.length - 1) / 2) * 164;
            const el = element(body, 'Answer-' + i, x, 98, 156, 62);
            plate(el);
            button(el, () => this.choose(item.id));
            caption(el, 'Name', 0, 12, 144, 30, 21, ivory, item.label);
            if (item.detail) caption(el, 'Detail', 0, -13, 144, 24, 15, pale, item.detail);
        });
        const keys = ['1', '2', '3', 'back', '4', '5', '6', 'clear', '7', '8', '9', '0'];
        keys.forEach((key, i) => {
            const x = ((i % 4) - 1.5) * 114,
                y = 21 - Math.floor(i / 4) * 58;
            const el = element(body, 'AmountKey-' + key, x, y, 102, 48);
            plate(el);
            button(el, () => this.editAmount(key));
            caption(
                el,
                'Name',
                0,
                0,
                94,
                44,
                23,
                ivory,
                key === 'back' ? '退格' : key === 'clear' ? '清空' : key
            );
        });
        const confirm = element(body, 'ConfirmAmount', 0, -174, 232, 54);
        plate(confirm);
        button(confirm, () => this.confirmAmount());
        caption(confirm, 'Name', 0, 0, 222, 48, 23, gold, '确认金额');
    }
    private editAmount(key: string): void {
        const draft = this.amountDraft;
        if (!draft) return;
        const current = String(draft.value);
        const value =
            key === 'clear'
                ? 0
                : key === 'back'
                  ? Number(current.slice(0, -1) || '0')
                  : Number((draft.fresh ? '' : current) + key);
        draft.fresh = false;
        if (Number.isSafeInteger(value) && value >= draft.range.min && value <= draft.range.max)
            draft.value = value;
        this.refreshAmount();
    }
    private refreshAmount(): void {
        if (this.amountDraft) {
            const { display, value, range } = this.amountDraft;
            display.string = '已选 ' + value + ' / ' + range.max + ' 枚';
        }
    }
    private confirmAmount(): void {
        if (this.amountDraft) this.choose('amount:' + this.amountDraft.value);
    }
    private hideHelp(): void {
        this.help = false;
        this.closeModal();
        this.refresh();
    }
    private showHelp(game: GameReadModel, s: View): void {
        const panel = this.overlay('四色罗盘与底池', 780, 590);
        const enemies = battleEnemies(game.battle!).filter((e) => e.hp > 0);
        const powers = s.powers.map((kind) => suitCard(kind)?.name).join('、');
        const quote = s.ticket ? wagerQuote(s.ticket) : undefined;
        const lines = [
            '每回合自然掷骰与提前开奖均为四色等概率。牌效向前选择未亮花色并点灯，回拨只切换花色。',
            '四灯齐亮后，再正式掷骰或向前结算满轮，回复 1 体力并抽 1 张。',
            '本场染牌 ' +
                s.dyed +
                ' · 本回合 ' +
                s.turn.dyed +
                ' · 满轮 ' +
                s.rounds +
                '。染色在回合结束恢复。',
            '底池可跨回合保留，兑现按实际支出。共同赌单同赢同输，正掷落空时改运可补掷保本。',
            '可用本金 ' +
                s.pot +
                (s.ticket && quote
                    ? ' · 押 ' +
                      s.ticket.colors.join('') +
                      ' ' +
                      quote.principal +
                      ' 枚，命中返 ' +
                      quote.gross +
                      ' 枚，改运 ' +
                      s.ticket.rescues
                    : ' · 暂无待开奖赌单'),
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
                190 - 49 * i,
                700,
                46,
                19,
                i >= 3 ? gold : pale,
                line,
                true
            )
        );
        const back = element(panel, 'Close', 0, -249, 158, 48);
        plate(back);
        button(back, () => this.hideHelp());
        caption(back, 'Name', 0, 1, 136, 40, 21, ivory, '回到战斗');
    }
}
