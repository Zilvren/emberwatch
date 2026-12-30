import {
    BlockInputEvents,
    EventKeyboard,
    Graphics,
    Input,
    input,
    KeyCode,
    Node,
    Prefab,
    UITransform,
} from 'cc';
import motion from '../../../config/presentation/motion.json';
import type { GameReadModel } from '../../core/GameReadModel';
import type { SceneBindings } from '../ui/GameView';
import { inkColor, pigment } from '../Palette';
import { phrases } from '../InterfaceText';
import { defeatCardPose, pileLayout, reveal, type DefeatSide } from '../effects/DefeatMotion';
import { alpha, button, heading, lettering, part } from './RewardElements';
import { CardBrowserPage, pageScale } from './CardBrowserPage';
import { printCard, setReadOnly, showPrint } from './CardPrint';

const s = motion.defeat,
    colors = pigment.Defeat,
    say = phrases('Defeat');
const box = (n: Node) => n.getComponent(UITransform)!;
function icon(parent: Node, side: DefeatSide) {
    const c = part(parent, 'Symbol', 36, 36).addComponent(Graphics);
    c.node.setPosition(-116, 0);
    c.strokeColor = inkColor(colors[side]);
    c.lineWidth = 1.8;
    function stroke([a, ...points]: [number, number][]) {
        c.moveTo(...a);
        for (const p of points) c.lineTo(...p);
        c.stroke();
    }
    if (side === 'kept') {
        stroke([
            [-14, 3],
            [-14, 7],
            [-10, 11],
            [10, 11],
            [14, 7],
            [14, -9],
            [12, -11],
            [-12, -11],
            [-14, -9],
            [-14, 3],
            [-3, 3],
        ]);
        stroke([
            [3, 3],
            [14, 3],
        ]);
        stroke([
            [-9, 10],
            [-9, 3],
        ]);
        stroke([
            [9, 10],
            [9, 3],
        ]);
        stroke([
            [-3, 5],
            [3, 5],
            [3, -1],
            [0, -4],
            [-3, -1],
            [-3, 5],
        ]);
    } else {
        stroke([
            [-6, 8],
            [-9, 14],
            [-2, 12],
            [2, 14],
            [9, 13],
            [6, 8],
            [-6, 8],
        ]);
        stroke([
            [-5, 6],
            [-10, 2],
            [-14, -5],
            [-13, -10],
            [-8, -13],
            [-5, -13],
        ]);
        stroke([
            [5, 6],
            [11, 1],
            [14, -6],
            [12, -11],
            [8, -13],
            [1, -13],
        ]);
        stroke([
            [1, 4],
            [-2, -3],
            [3, -2],
            [-2, -10],
        ]);
    }
}

function caption(parent: Node, id: string, text: string, x: number, y: number) {
    const b = button(parent, id, 184, 62);
    b.setPosition(x, y);
    lettering(b, 'Text', text, 20, 160, colors.kept);
    return b;
}

export class DefeatScreen {
    readonly root: Node;
    private readonly summary: Node;
    private readonly browser: CardBrowserPage;
    private readonly motions: ((t: number, dt: number) => void)[] = [];
    private age = 0;
    private disposed = false;

    constructor(
        private readonly host: Node,
        private readonly game: GameReadModel,
        scene: SceneBindings,
        private readonly source: Prefab,
        room: Node | undefined,
        private readonly route: (id: string) => void,
        private readonly reduced = false
    ) {
        host.getComponent(BlockInputEvents) ?? host.addComponent(BlockInputEvents);
        this.root = part(host, 'DefeatResult', 1, 1);
        this.browser = new CardBrowserPage(this.root, game, scene, source, room);
        this.summary = part(this.root, 'Summary', 1280, 820);
        const report = game.defeatLoot!,
            both = !!(report.kept.length && report.lost.length);
        const title = heading(this.summary, say('title'), 46, colors);
        title.setPosition(0, 248);
        this.motions.push((t) => {
            alpha(title, reveal((t - 0.13) / s.enter));
            title.setPosition(0, 248 + 15 * (1 - reveal((t - 0.13) / s.enter)));
        });
        if (both) {
            const line = part(this.summary, 'Divider', 2, 360).addComponent(Graphics);
            for (let i = 0; i < 60; i++) {
                const c = inkColor(colors.line);
                c.a = Math.round(142 * Math.sin(((i + 0.5) * Math.PI) / 60));
                line.fillColor = c;
                line.rect(-0.5, -180 + i * 6, 1, 6.1);
                line.fill();
            }
            this.motions.push((t) => alpha(line.node, reveal((t - 0.26) / 0.48)));
        }
        if (!report.kept.length && !report.lost.length) {
            const empty = lettering(this.summary, 'Empty', say('empty'), 24, 520, colors.ink);
            this.motions.push((t) => alpha(empty.node, reveal((t - 0.24) / 0.3)));
        }
        for (const side of ['kept', 'lost'] as const)
            if (report[side].length) this.column(side, both);
        const camp = caption(this.summary, 'defeat-camp', say('camp') + '　›', 0, -253);
        this.motions.push((t) => alpha(camp, reveal((t - 0.94) / 0.28)));
        this.fit();
        if (typeof window !== 'undefined') window.addEventListener('keydown', this.key, true);
        else input.on(Input.EventType.KEY_DOWN, this.nativeKey, this);
    }
    private column(side: DefeatSide, both: boolean) {
        const items = this.game.defeatLoot![side];
        const layout = pileLayout(side, items.length, both);
        let hot = false,
            mix = 0;
        const group = button(this.summary, 'defeat-' + side, 406, 407, (on) => {
            hot = on;
        });
        group.setPosition(layout.x, 0);
        const header = part(group, 'GroupLabel', 270, 50);
        header.setPosition(0, 141);
        icon(header, side);
        lettering(
            header,
            'Name',
            side === 'kept' ? say('kept') : say('lost'),
            22,
            150,
            colors.ink
        ).node.setPosition(-24, 0);
        const count = lettering(
            header,
            'Quantity',
            say('count', items.length),
            22,
            80,
            colors[side]
        );
        count.node.setPosition(103, 0);
        this.motions.push((t, dt) => {
            mix += (Number(hot) - mix) * (1 - Math.exp(-22 * dt));
            alpha(header, reveal((t - (side === 'kept' ? 0.33 : 0.45)) / 0.32));
            header.setPosition(0, 141 + 4 * mix);
        });
        // Stack only the visible layers. The grid below always uses every individual print.
        for (let i = 0; i < layout.faces; i++) {
            const item = items[layout.stacked ? layout.faces - 1 - i : i];
            const view = printCard(this.source, group, 'Print' + i);
            showPrint(view, this.game, {
                ...item, action: 'defeat-print', instance: { foil: item.foil, reduced: this.reduced },
            });
            setReadOnly(view);
            const n = view.node;
            const size = box(view.card?.visualRoot ?? n);
            const fit = 280 / size.width;
            // Darken the face without letting the text of the next card show through it.
            const shade =
                side === 'lost'
                    ? part(n, 'Spent', size.width, size.height).addComponent(Graphics)
                    : null;
            const tint = inkColor(colors.veil);
            let lastTint = -1;
            this.motions.push((t) => {
                const p = defeatCardPose(layout, i, t, mix, s);
                n.setPosition(p.x, p.y);
                n.angle = p.angle;
                n.setScale(p.scale * fit, p.scale * fit, 1);
                alpha(n, p.alpha);
                // Graphics stores its per-vertex alpha in the fill at draw time.
                const level = Math.round(p.dim * 255);
                if (shade && level !== lastTint) {
                    lastTint = level;
                    shade.clear();
                    tint.a = level;
                    shade.fillColor = tint;
                    shade.roundRect(-size.width / 2, -size.height / 2, size.width, size.height, 9);
                    shade.fill();
                }
            });
        }
    }
    private open(side: DefeatSide) {
        const items = this.game.defeatLoot![side];
        if (!items.length || this.browser.open) return;
        this.summary.active = false;
        this.browser.show({
            key: side,
            title: side === 'kept' ? say('kept') : say('lost'),
            items: items.map((c, i) => ({
                ...c, action: 'defeat-inspect-' + i, instance: { foil: c.foil, reduced: this.reduced },
            })),
            backAction: 'defeat-back',
            countColor: colors[side],
            inspectAction: 'defeat-print',
        });
    }
    handle(id: string) {
        if (id === 'defeat-back') {
            if (!this.browser.back()) {
                this.browser.close();
                this.summary.active = true;
            }
        } else if (id.startsWith('defeat-inspect-'))
            this.browser.inspect(Number(id.slice('defeat-inspect-'.length)));
        else if (id === 'defeat-kept' || id === 'defeat-lost')
            this.open(id === 'defeat-kept' ? 'kept' : 'lost');
        else if (id === 'defeat-camp' && !this.browser.open) return true;
        return false;
    }
    private key = (e: KeyboardEvent) => {
        if (e.repeat || this.disposed) return;
        if (e.key === 'Escape' && this.browser.open) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this.route('defeat-back');
        } else if (e.key === 'Enter' && !this.browser.open) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this.route('defeat-camp');
        }
    };
    private nativeKey(e: EventKeyboard) {
        if (e.keyCode === KeyCode.ESCAPE && this.browser.open) this.route('defeat-back');
        if (e.keyCode === KeyCode.ENTER && !this.browser.open) this.route('defeat-camp');
    }
    fit() {
        const { width, height } = box(this.host);
        const scale = pageScale(width, height);
        box(this.root).setContentSize(width, height);
        this.summary.setScale(scale, scale, 1);
        this.browser.fit();
    }
    tick(dt: number, instant: boolean) {
        this.age = instant ? 10 : this.age + dt;
        this.browser.tick(this.age);
        if (!this.browser.open)
            for (const scene of this.motions) scene(this.age, instant ? Infinity : dt);
        return this.age >= 1.12;
    }
    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this.key, true);
        else input.off(Input.EventType.KEY_DOWN, this.nativeKey, this);
        this.browser.dispose();
        this.root.active = false;
        this.root.destroy();
    }
}
