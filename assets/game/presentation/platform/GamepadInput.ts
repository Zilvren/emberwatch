import { type EventGamepad, game, Game, input, Input, sys } from 'cc';
import {
    PadEdges,
    padBindings,
    panVector,
    webSample,
    type PadAction,
    type PadSample,
} from './PadActions';

function nativeSample(pad: EventGamepad['gamepad']): PadSample {
    const stick = pad.leftStick.getValue(),
        pan = pad.rightStick.getValue(),
        dpad = pad.dpad.getValue();
    let buttons = 0;
    const set = (key: PadAction, value: number) => {
        if (value > 0.5) buttons |= 1 << padBindings[key];
    };
    set('confirm', pad.buttonSouth.getValue());
    set('back', pad.buttonEast.getValue());
    set('inspect', pad.buttonWest.getValue());
    set('turn', pad.buttonNorth.getValue());
    set('previous', pad.buttonL1.getValue());
    set('next', pad.buttonR1.getValue());
    set('menu', pad.buttonOptions.getValue());
    set('left', -dpad.x);
    set('right', dpad.x);
    set('up', dpad.y);
    set('down', -dpad.y);
    return { buttons, x: stick.x, y: stick.y, panX: pan.x, panY: pan.y };
}

interface Device {
    edges: PadEdges;
    sample: PadSample;
    seen: boolean;
    fresh: boolean;
}

/** The last device to provide a fresh input owns the focus. Never merge two controllers. */
export class GamepadInput {
    private devices = new Map<number, Device>();
    private owner?: number;
    private suspended = false;
    private blocked = false;

    constructor(
        private readonly action: (key: PadAction) => void,
        private readonly pan: (x: number, y: number, dt: number) => void,
        private readonly release: () => void
    ) {
        if (sys.isNative) {
            input.on(Input.EventType.GAMEPAD_INPUT, this.native, this);
            input.on(Input.EventType.GAMEPAD_CHANGE, this.native, this);
        } else if (typeof window !== 'undefined') {
            window.addEventListener('blur', this.blur);
            window.addEventListener('focus', this.resume);
            window.addEventListener('pointermove', this.pointer, true);
            window.addEventListener('keydown', this.pointer, true);
        }
        game.on(Game.EVENT_HIDE, this.blur, this);
        game.on(Game.EVENT_SHOW, this.resume, this);
        for (const kind of otherInputs) input.on(kind, this.pointer, this);
    }

    dispose(): void {
        input.off(Input.EventType.GAMEPAD_INPUT, this.native, this);
        input.off(Input.EventType.GAMEPAD_CHANGE, this.native, this);
        game.off(Game.EVENT_HIDE, this.blur, this);
        game.off(Game.EVENT_SHOW, this.resume, this);
        for (const kind of otherInputs) input.off(kind, this.pointer, this);
        if (!sys.isNative && typeof window !== 'undefined') {
            window.removeEventListener('blur', this.blur);
            window.removeEventListener('focus', this.resume);
            window.removeEventListener('pointermove', this.pointer, true);
            window.removeEventListener('keydown', this.pointer, true);
        }
    }

    private pointer = () => {
        if (this.owner === undefined) return;
        this.owner = undefined;
        this.release();
    };
    private blur = () => {
        this.suspended = true;
        this.devices.clear();
        this.pointer();
    };
    private resume = () => {
        this.suspended = false;
    };

    private receive(id: number, sample: PadSample): void {
        const device = this.devices.get(id);
        if (device) {
            device.sample = sample;
            device.seen = true;
        } else this.devices.set(id, { edges: new PadEdges(), sample, seen: true, fresh: true });
    }

    private native(event: EventGamepad): void {
        const pad = event.gamepad;
        if (pad.connected) this.receive(pad.deviceId, nativeSample(pad));
        else this.disconnect(pad.deviceId);
    }

    private disconnect(id: number): void {
        this.devices.delete(id);
        if (this.owner === id) this.pointer();
    }

    private pollWeb(): void {
        if (this.blocked || typeof navigator === 'undefined' || !navigator.getGamepads) return;
        let pads: (Gamepad | null)[];
        try {
            pads = navigator.getGamepads();
        } catch {
            // Sandboxed embeds can deny gamepad access. Keep pointer and keyboard operational.
            this.blocked = true;
            this.devices.clear();
            this.pointer();
            return;
        }
        for (const pad of pads) {
            if (pad?.connected && pad.mapping === 'standard')
                this.receive(pad.index, webSample(pad));
        }
    }

    update(dt: number, enabled: boolean): void {
        if (this.suspended) return;
        if (!sys.isNative) this.pollWeb();
        let handled = false;
        for (const [id, device] of this.devices) {
            if (!device.seen) {
                this.disconnect(id);
                continue;
            }
            device.seen = sys.isNative;
            const key = device.edges.read(device.sample, dt, enabled);
            const waking = device.fresh && this.owner === undefined && !!device.sample.buttons;
            device.fresh = false;
            if (handled || !enabled) continue;
            if (key || waking) {
                this.owner = id;
                this.action(key ?? 'confirm');
                handled = true;
            } else if (this.owner === id) {
                const pan = panVector(device.sample.panX, device.sample.panY);
                if (pan) this.pan(pan.x, pan.y, Math.min(dt, 0.05));
            }
        }
    }
}

const otherInputs = [
    Input.EventType.MOUSE_MOVE,
    Input.EventType.MOUSE_DOWN,
    Input.EventType.MOUSE_WHEEL,
    Input.EventType.TOUCH_START,
    Input.EventType.KEY_DOWN,
] as const;
