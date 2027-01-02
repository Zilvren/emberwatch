import {
    Button,
    Color,
    EventKeyboard,
    game,
    input,
    Input,
    KeyCode,
    Label,
    Node,
    sys,
    UITransform,
    view,
    instantiate,
} from 'cc';
import type { JourneyAction, JourneySlot, SlotId } from '../../application/RunPersistence';
import camp from '../../../config/presentation/camp-presentation.json';
import { phrases } from '../InterfaceText';
import { applySerifFont } from '../cards/CardFaceAssets';
import { GamepadInput } from '../platform/GamepadInput';
import type { PadAction } from '../platform/PadActions';
import { RESOLUTION_ROWS, resolutionSize, type ResolutionId } from '../platform/DisplayResolution';
import type { WebViewport } from '../platform/WebViewport';
import { ButtonAction } from './ButtonAction';
import { TitleAtmosphere } from '../effects/TitleAtmosphere';

const say = phrases('TitleScreen');
interface TitleHost {
    slots(): JourneySlot[];
    start(id: SlotId, action: JourneyAction): void;
    muted(): boolean;
    toggleAudio(): void;
    display: WebViewport;
    reduced(): boolean;
    resolution(id: ResolutionId): void;
    tap(): void;
}
interface Choice {
    name: string;
    run(): void;
    detail?: string;
    disabled?: boolean;
}

function dateText(time: number) {
    if (!time) return '';
    const date = new Date(time);
    const two = (n: number) => (n < 10 ? '0' + n : String(n));
    return (
        date.getFullYear() +
        '/' +
        two(date.getMonth() + 1) +
        '/' +
        two(date.getDate()) +
        '  ' +
        two(date.getHours()) +
        ':' +
        two(date.getMinutes())
    );
}

/** Native front door. No live clock, rule commands or play inputs until the player chooses a trip. */
export class TitleScreen {
    private readonly atmosphere: TitleAtmosphere;
    private readonly column: Node;
    private readonly rows: Node[];
    private readonly mark: Node;
    private readonly notice: Label;
    private readonly pad = new GamepadInput(
        (key) => this.navigate(key),
        () => {},
        () => {}
    );
    private items: Choice[] = [];
    private selected = 0;
    private back = () => {};
    private leaving = false;
    private confirmDelay = 0;
    private settingsOpen = false;

    constructor(
        readonly root: Node,
        private readonly host: TitleHost
    ) {
        this.atmosphere = new TitleAtmosphere(root.getChildByName('Desk')!, host.reduced);
        this.column = root.getChildByName('Column')!;
        this.rows = [0, 1, 2, 3].map((i) => this.column.getChildByName('Choice' + i)!);
        this.mark = this.column.getChildByName('Selection')!;
        this.notice = this.column.getChildByName('Notice')!.getComponent(Label)!;
        for (const label of root.getComponentsInChildren(Label)) applySerifFont(label);
        this.rows.forEach((row, i) => {
            row.on(Node.EventType.MOUSE_ENTER, () => this.focus(i));
            row.on(Node.EventType.TOUCH_START, () => this.focus(i));
            row.on(Button.EventType.CLICK, () => this.activate(i));
        });
        this.fit();
        view.on('canvas-resize', this.fit, this);
        if (sys.isBrowser) document.addEventListener('keydown', this.browserKey, true);
        else input.on(Input.EventType.KEY_DOWN, this.keyDown, this);
        this.home();
    }

    update(dt: number) {
        this.atmosphere.update(dt);
        this.confirmDelay = Math.max(0, this.confirmDelay - dt);
        this.pad.update(dt, !this.leaving);
    }
    dispose() {
        this.atmosphere.dispose();
        view.off('canvas-resize', this.fit, this);
        if (sys.isBrowser) document.removeEventListener('keydown', this.browserKey, true);
        else input.off(Input.EventType.KEY_DOWN, this.keyDown, this);
        this.pad.dispose();
        this.root.destroy();
    }

    private fit() {
        const size = view.getVisibleSize(),
            frame = view.getViewportRect();
        const w = size.width + (2 * frame.x) / view.getScaleX();
        const h = size.height + (2 * frame.y) / view.getScaleY();
        if (!(w > 0 && h > 0)) return;
        this.root.getComponent(UITransform)!.setContentSize(w, h);
        this.atmosphere.fit(w, h);
        this.root.getChildByName('Shade')!.getComponent(UITransform)!.setContentSize(w, h);
        const compact = view.getFrameSize().width < 960;
        const text = Math.min((w / 1440) * (compact ? 1.23 : 1), h / 630);
        this.column.setScale(text, text, 1);
        this.column.setPosition(-w * 0.445, 0);
        if (this.settingsOpen) this.settings(this.selected);
    }

    // A freshly loaded canvas does not own keyboard focus until the first pointer press.
    private browserKey = (event: KeyboardEvent) => {
        if (
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.isComposing ||
            (event.target as HTMLElement | null)?.matches?.(
                'input,textarea,select,[contenteditable="true"]'
            )
        )
            return;
        const keys: Record<string, PadAction> = {
            ArrowUp: 'up',
            ArrowDown: 'down',
            ArrowLeft: 'left',
            ArrowRight: 'right',
            Enter: 'confirm',
            ' ': 'confirm',
            Escape: 'back',
            Tab: event.shiftKey ? 'up' : 'down',
        };
        const key = keys[event.key];
        if (!key) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat || key === 'up' || key === 'down') this.navigate(key);
    };
    private keyDown(event: EventKeyboard) {
        switch (event.keyCode) {
            case KeyCode.ARROW_UP:
                return this.navigate('up');
            case KeyCode.ARROW_DOWN:
            case KeyCode.TAB:
                return this.navigate('down');
            case KeyCode.ARROW_LEFT:
                return this.navigate('left');
            case KeyCode.ARROW_RIGHT:
                return this.navigate('right');
            case KeyCode.SPACE:
            case KeyCode.ENTER:
                return this.navigate('confirm');
            case KeyCode.ESCAPE:
                return this.navigate('back');
        }
    }

    private navigate(key: PadAction) {
        if (this.leaving) return;
        if (key === 'back') this.back();
        if (key === 'confirm') this.activate(this.selected);
        if (key === 'menu') this.settingsOpen ? this.home(2) : this.settings();
        if (this.settingsOpen && this.selected === 1 && (key === 'left' || key === 'right'))
            this.stepResolution(key === 'left' ? -1 : 1);
        if (key === 'up' || key === 'down') {
            const n = this.items.length;
            for (let i = 1; i <= n; i++) {
                const index = (this.selected + (key === 'up' ? -i : i) + n) % n;
                if (!this.items[index].disabled) return this.focus(index);
            }
        }
    }
    private focus(i: number) {
        if (this.leaving || !this.items[i] || this.items[i].disabled) return;
        this.selected = i;
        this.mark.setPosition(this.mark.position.x, this.rows[i].position.y);
        this.items.forEach((item, index) => {
            const label = this.rows[index].getChildByName('Option' + index)!.getComponent(Label)!;
            label.color = new Color().fromHEX(
                item.disabled ? '#827e78' : i === index ? '#f3d69a' : '#e0d7c7'
            );
        });
    }
    private activate(i: number) {
        const item = this.items[i];
        if (this.leaving || !item || item.disabled || (this.confirmDelay > 0 && i === 1)) return;
        this.host.tap();
        try {
            item.run();
        } catch (error) {
            this.home();
            this.notice.string = error instanceof Error ? error.message : String(error);
        }
    }
    private page(heading: string, items: Choice[], preferred: number, back: () => void) {
        this.confirmDelay = 0;
        this.settingsOpen = false;
        this.back = back;
        this.notice.string = '';
        this.items = items;
        this.column.getChildByName('Heading')!.getComponent(Label)!.string = heading;
        this.rows.forEach((row, i) => {
            const item = items[i];
            row.active = !!item;
            if (!item) return;
            row.getComponent(Button)!.interactable = !item.disabled;
            const caption = row.getChildByName('Option' + i)!.getComponent(Label)!;
            caption.string = item.name;
            caption.fontSize = heading ? 40 : i === 0 ? 51 : 45;
            caption.lineHeight = heading ? 50 : 64;
            caption.node.setPosition(8, item.detail ? 11 : 0);
            const detail = row.getChildByName('Detail' + i)!.getComponent(Label)!;
            detail.string = item.detail ?? '';
            detail.color = new Color().fromHEX('#c2b4a0');
        });
        this.focus(
            items[preferred] && !items[preferred].disabled
                ? preferred
                : items.findIndex((item) => !item.disabled)
        );
    }
    private start(id: SlotId, action: JourneyAction) {
        this.host.start(id, action);
        this.leaving = true;
        this.notice.string = say('loading');
    }
    private home(preferred = 0) {
        const slots = this.host.slots();
        const saved = slots.filter((slot) => slot.progress);
        const protectedSlot = slots.find((slot) => !slot.progress && slot.warning);
        this.page(
            '',
            [
                {
                    name: say('continue'),
                    disabled: !saved.length,
                    run: () => {
                        if (saved.length === 1 && !saved[0].progress!.recovered)
                            this.start(saved[0].id, 'continue');
                        else this.choose(false);
                    },
                },
                {
                    name: say('new'),
                    run: () => {
                        if (!saved.length && !protectedSlot) this.start(slots[0].id, 'create');
                        else this.choose(true);
                    },
                },
                { name: say('settings'), run: () => this.settings() },
                { name: say('quit'), run: () => this.quit() },
            ],
            preferred,
            () => {}
        );
        if (protectedSlot)
            this.notice.string = say('slot', protectedSlot.id, protectedSlot.warning);
    }
    private choose(fresh: boolean) {
        const slots = this.host.slots();
        const phases = {
            shelter: say('shelter'),
            map: say('map'),
            battle: say('battle'),
            rest: say('rest'),
            rewards: say('rewards'),
            failure: say('failure'),
        };
        const back = () => this.home(fresh ? 1 : 0);
        const choices: Choice[] = slots.map(({ id, progress: p, warning }) => {
            const name = p
                ? say('summary', p.day, phases[p.phase])
                : say(warning ? 'protected' : 'empty');
            const profession =
                p?.profession && p.phase !== 'shelter' ? camp[p.profession].name : '';
            return {
                name: say('slot', id, name),
                detail: p
                    ? [profession, dateText(p.savedAt), p.recovered ? say('backup') : '']
                          .filter(Boolean)
                          .join(' · ')
                    : '',
                disabled: !p && (!!warning || !fresh),
                run: () => {
                    if (!fresh) return this.start(id, 'continue');
                    if (!p) return this.start(id, 'create');
                    const cancel = () => this.choose(true);
                    this.page(
                        say('confirm'),
                        [
                            { name: say('cancel'), run: cancel },
                            {
                                name: say('replace', id),
                                detail: name,
                                run: () => this.start(id, 'replace'),
                            },
                        ],
                        0,
                        cancel
                    );
                    // Slot 2 and the destructive action share a row. Ignore a trailing double click.
                    this.confirmDelay = 0.4;
                },
            };
        });
        const newest = [...slots].sort(
            (a, b) => (b.progress?.savedAt ?? -1) - (a.progress?.savedAt ?? -1)
        )[0];
        const index = fresh
            ? slots.findIndex((s) => !s.progress && !s.warning)
            : slots.indexOf(newest);
        choices.push({ name: say('back'), run: back });
        this.page(say(fresh ? 'selectNew' : 'selectSaved'), choices, index < 0 ? 3 : index, back);
    }
    private settings(index = 0) {
        const back = () => this.home(2);
        const current = this.host.display.resolution;
        this.page(
            say('settings'),
            [
                {
                    name: say(this.host.muted() ? 'soundOff' : 'soundOn'),
                    run: () => {
                        this.host.toggleAudio();
                        this.settings();
                    },
                },
                {
                    name: say('resolution', current?.replace('x', ' × ') ?? '—'),
                    run: () => this.stepResolution(1),
                },
                { name: say('back'), run: back },
            ],
            index,
            back
        );
        this.settingsOpen = true;
    }
    private stepResolution(step: number) {
        const display = this.host.display;
        const limit = display.resolutionLimit;
        const presets: ResolutionId[] = [];
        for (const row of RESOLUTION_ROWS) presets.push(...row);
        const choices = presets.filter((id) => {
            const size = resolutionSize(id);
            return (
                !sys.isNative ||
                (!!limit && size.width <= limit.width && size.height <= limit.height)
            );
        });
        if (!choices.length) return;
        const index = choices.findIndex((id) => id === display.resolution);
        this.host.resolution(choices[(index + choices.length + step) % choices.length]);
        this.settings(1);
    }
    private quit() {
        const back = () => this.home(3);
        if (!sys.isNative) {
            this.notice.string = say('exitBrowser');
            return;
        }
        this.page(
            say('exitTitle'),
            [
                { name: say('cancel'), run: back },
                { name: say('quit'), run: () => game.end() },
            ],
            0,
            back
        );
        this.confirmDelay = 0.4;
    }
}

/** Keep restart as a separate destructive operation. The settings prefab owns the button skin. */
export function addSaveAndReturn(settings: Node) {
    const panel = settings.getChildByName('Panel')!;
    const button = instantiate(panel.getChildByName('help')!);
    button.name = 'save-title';
    const action = button.getComponent(ButtonAction)!;
    action.actionId = button.name;
    action.setText(say('saveTitle'));
    button.getChildByName('Legend')!.getComponent(Label)!.string = say('saveTitle');
    panel.addChild(button);
    ['audio', 'help', 'save-title', 'restart'].forEach((name, i) => {
        const item = panel.getChildByName(name)!;
        item.setPosition((i - 1.5) * 148, item.position.y);
    });
}
