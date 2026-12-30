import { _decorator, Component, game, instantiate, Label, Node, screen, sys, UITransform, view } from 'cc';
import { phrases } from '../InterfaceText';
import { isResolution, resolutionSize, RESOLUTION_ROWS, type ResolutionId } from '../platform/DisplayResolution';
import { ButtonAction } from './ButtonAction';

const { ccclass, property } = _decorator;
const say = phrases('ResolutionPicker');

/** The prefab supplies the button, focus ring and check mark for every resolution. */
@ccclass('ResolutionPicker')
export class ResolutionPicker extends Component {
    @property(ButtonAction) automatic!: ButtonAction;
    @property(ButtonAction) firstPreset!: ButtonAction;
    @property(Label) current!: Label;
    @property(Node) options!: Node;
    private display!: {
        readonly resolution: ResolutionId;
        readonly resolutionLimit: { width: number; height: number } | null;
    };
    private readonly choices: ButtonAction[] = [];

    // Bind before the shared theme is installed, so every cloned button and
    // focus ring receives the same native font and copper trim.
    bind(display: ResolutionPicker['display']): void {
        this.display = display;
        if (this.choices.length) return;
        this.choices.push(this.automatic);
        const template = this.firstPreset.node;
        const { x, y } = template.position;
        const step = template.getComponent(UITransform)!.height + 10;
        RESOLUTION_ROWS.forEach((row, i) => {
            row.forEach((id, column) => {
                const node = i === 0 && column === 0 ? template : instantiate(template);
                node.name = 'Resolution-' + id;
                node.setPosition(column ? -x : x, y - step * i);
                const button = node.getComponent(ButtonAction)!;
                button.payload = id;
                button.setText(id.replace('x', ' × '));
                if (node !== template) this.options.addChild(node);
                this.choices.push(button);
            });
        });
    }

    onEnable(): void {
        view.on('canvas-resize', this.refresh, this);
        this.refresh();
    }

    onDisable(): void {
        view.off('canvas-resize', this.refresh, this);
    }

    private refresh(): void {
        if (!this.display) return;
        const selected = this.display.resolution;
        const limit = sys.isNative ? this.display.resolutionLimit : null;
        for (const button of this.choices) {
            const active = button.payload === selected;
            if (sys.isNative && isResolution(button.payload)) {
                const size = resolutionSize(button.payload);
                const fits = !size || (!!limit && size.width <= limit.width && size.height <= limit.height);
                if (fits !== button.enabled) button.setEnabled(fits);
            }
            button.setVariant(active ? 'primary' : 'secondary');
            button.node.getChildByPath('ButtonSurface/Selected')!.active = active;
        }
        const pixels = sys.isNative ? screen.windowSize : (game.canvas ?? screen.windowSize);
        this.current.string = say('current', pixels.width, pixels.height);
        const panel = this.getComponent(UITransform)!;
        const { width, height } = screen.windowSize;
        const scale = Math.min(
            width / view.getScaleX() / (panel.width + 40),
            height / view.getScaleY() / (panel.height + 40),
            Math.max(1, 0.9 * screen.devicePixelRatio / view.getScaleX())
        );
        this.node.setScale(scale, scale, 1);
    }
}
