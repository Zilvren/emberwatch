import { Node, Sprite, UIOpacity } from 'cc';
import type {
    ParchmentMapViewModel as Model,
    ParchmentNodeView as Point,
    ParchmentGateView as Gate,
} from './ExtractionMapViewModel';
import type { TerrainFilter } from './TerraceArt';
import { TerraceFlag } from './TerraceFlag';
import { releaseLock, travelFlag } from './TerraceJourney';
import { dispatchCardTooltip, type CardTooltipItem } from '../ui/UIEvents';
import { ButtonAction } from '../ui/ButtonAction';
import { phrases } from '../InterfaceText';
import { RELIC_CHEST } from '../../core/content/ExpeditionRelics';
import theme from '../../../config/presentation/terrace.json';

const say = phrases('TerraceControls');
const mapLabel = phrases('ParchmentOnionMap');
const region = phrases('ExtractionMapViewModel');

type Place = Point | Gate;
type Mark = {
    icon: Node;
    shade: Node;
    light?: Node;
    extent: number;
    focus: number;
    press: number;
    y: number;
};

function nameFor(p: Place) {
    return 'edgeId' in p ? 'gate-' + p.edgeId : p.current ? 'hero-token' : 'node-' + p.id;
}

// Only public information is presented. Unrevealed rooms never get hover targets.
function tip(p: Place): CardTooltipItem {
    if ('edgeId' in p) {
        const high = p.targetDanger === 'high';
        const core = p.targetDanger === 'core';
        const action = p.adjacent ? say('gateTip') : say('farGate');
        return {
            kind: 'detail',
            title: high ? say('danger') : say('locked'),
            meta: core ? '' : high ? region('high') : region('low'),
            body: core ? action : high ? region('highDetail') : region('lowDetail'),
            status: core ? undefined : action,
        };
    }
    if (p.pendingLoot) return { kind: 'detail', title: say('pending'), body: say('take') };
    const title =
        p.role === 'relicChest'
            ? RELIC_CHEST.title
            : p.role === 'monster' ||
                p.role === 'elite' ||
                p.role === 'unknown' ||
                p.role === 'start'
              ? say(p.role)
              : mapLabel(p.role);
    const body = () => {
        if (p.cleared) return say('return');
        switch (p.role) {
            case 'boss':
                return say('bossTip');
            case 'rift':
                return say('riftTip');
            case 'monster':
            case 'elite':
                return say('fightTip');
            case 'unknown':
                return say('eventTip');
            case 'chest':
                return say('chestTip');
            case 'campfire':
                return say('restTip');
            case 'relicChest':
                return say('relicTip');
            case 'start':
                return say('originTip');
        }
    };
    return { kind: 'detail', title, body: p.reachable ? body() : say('distant') };
}

export class TerraceFeedback {
    private readonly marks = new Map<string, Mark>();
    private readonly links = new Map<string, { opacity: UIOpacity; lit: Node }>();
    private readonly moving = new Set<Mark>();
    private readonly arriving = new Map<UIOpacity, ButtonAction>();
    private flag?: TerraceFlag;
    private selected?: Mark;
    private pressed?: Mark;
    private hint?: Node;
    private locked = false;
    private blocked = false;

    constructor(
        private readonly model: Model,
        private readonly filter: TerrainFilter
    ) {}

    link(key: string, base: Node, lit: Node) {
        lit.active = false;
        this.links.set(key, { opacity: base.addComponent(UIOpacity), lit });
    }

    mark(icon: Node, shade: Node, extent: number, light?: Node) {
        this.marks.set(icon.name, {
            icon,
            shade,
            extent,
            light,
            focus: 0,
            press: 0,
            y: icon.position.y,
        });
        if (icon.name === 'hero-token') {
            this.flag = new TerraceFlag(
                icon,
                extent,
                this.filter,
                0.5 + icon.position.x / (2 * this.model.worldHalfWidth)
            );
        }
    }

    bind(hit: Node, p: Place) {
        const key = nameFor(p),
            mark = this.marks.get(key);
        if (!mark || this.model.readonly) return;
        const fade = mark.icon.getComponent(UIOpacity);
        const button = hit.getComponent(ButtonAction);
        if (fade && fade.opacity < 128 && button) {
            button.setEnabled(false);
            this.arriving.set(fade, button);
        }
        const hover = (on: boolean, keyboard = false) => {
            if (
                this.locked ||
                this.blocked ||
                (on && fade && fade.opacity < 128) ||
                (!on && this.selected !== mark)
            )
                return;
            this.select(on ? key : '');
            if (on) {
                this.hint = hit;
                dispatchCardTooltip(hit, {
                    anchor: hit,
                    keepClear: this.marks.get('hero-token')?.icon,
                    entries: [tip(p)],
                    active: true,
                    immediate: keyboard,
                    reduced: this.filter.reduced,
                });
            }
        };
        hit.on(Node.EventType.MOUSE_ENTER, () => hover(true));
        hit.on(Node.EventType.MOUSE_LEAVE, () => hover(false));
        hit.on('control-key-focus', (on: boolean) => hover(on, true));
        hit.on(Node.EventType.TOUCH_START, () => {
            if (this.locked || this.blocked || (fade && fade.opacity < 128)) return;
            this.select(key);
            this.pressed = mark;
        });
        const release = () => {
            if (this.pressed === mark) this.clear();
        };
        hit.on(Node.EventType.TOUCH_CANCEL, release);
        hit.on(Node.EventType.TOUCH_END, release);
    }

    private select(key: string) {
        if (this.hint?.isValid)
            dispatchCardTooltip(this.hint, { anchor: this.hint, entries: [], active: false });
        this.hint = undefined;
        const mark = this.marks.get(key);
        if (this.selected) this.moving.add(this.selected);
        this.selected = mark;
        if (mark) this.moving.add(mark);
        this.pressed = undefined;
        const emphasis = this.links.has(key);
        for (const [id, link] of this.links) {
            link.opacity.opacity = !emphasis ? 255 : id === key ? 0 : 110;
            link.lit.active = id === key;
        }
    }

    clear() {
        if (this.selected || this.pressed || this.hint) this.select('');
    }

    block(value: boolean) {
        this.blocked = value;
        if (value) this.clear();
    }

    update(dt: number) {
        this.flag?.update();
        for (const [fade, button] of this.arriving) {
            if (fade.opacity < 128) continue;
            button.setEnabled(true);
            this.arriving.delete(fade);
        }
        if (this.locked) return;
        const step = this.filter.reduced ? 1 : Math.min(1, dt * 17);
        for (const m of this.moving) {
            const on = m === this.selected,
                down = m === this.pressed;
            m.focus += ((on ? 1 : 0) - m.focus) * step;
            m.press += ((down ? 1 : 0) - m.press) * Math.min(1, step * 2);
            if (
                Math.abs(m.focus - Number(on)) < 0.006 &&
                Math.abs(m.press - Number(down)) < 0.006
            ) {
                m.focus = Number(on);
                m.press = Number(down);
                this.moving.delete(m);
            }
            const zoom = 1 + (theme.interface.hoverScale - 1) * m.focus - 0.16 * m.press;
            m.icon.setScale(zoom, zoom, 1);
            const lift = m.focus * 2.4 - m.press * 5;
            m.icon.setPosition(m.icon.position.x, m.y + lift);
            m.shade.setScale(1 - 0.05 * lift, 1 - 0.04 * lift, 1);
            if (m.light && m.light.name === 'PathLight') {
                const s = 1 + m.focus * 0.25;
                m.light.setScale(s, s, 1);
                const sp = m.light.getComponent(Sprite)!;
                const c = sp.color.clone();
                c.a = Math.min(255, theme.interface.reachLight + Math.round(62 * m.focus));
                sp.color = c;
            }
        }
    }

    begin(key: string) {
        const target = this.marks.get(key),
            hero = this.marks.get('hero-token');
        if (!target || !hero?.light || this.locked || target === hero) return;
        const gate = this.model.gates.find((g) => g.adjacent && nameFor(g) === key);
        const point = this.model.nodes.find((n) => n.reachable && !n.current && nameFor(n) === key);
        if (!gate && !point) return;
        this.clear();
        this.update(1);
        this.locked = true;
        this.select(key);
        const loot = hero.icon.getChildByName('PendingLoot');
        if (loot && point) loot.active = false;
        if (gate)
            return releaseLock(
                target.icon,
                gate.targetDanger === 'high',
                target.extent,
                target.shade
            );
        const keep = point!.role === 'boss' || point!.role === 'rift',
            offset = theme.landmarks.offsetHero;
        return travelFlag(
            hero.icon,
            hero.shade,
            hero.light,
            point!.x + (keep ? offset.x * theme.landmarks.size[point!.role] : 0),
            point!.y + (keep ? offset.y * theme.landmarks.size[point!.role] : 0),
            target.icon
        );
    }
}
