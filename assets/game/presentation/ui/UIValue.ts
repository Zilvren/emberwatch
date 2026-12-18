import { pigment, inkColor } from '../Palette';
import { _decorator, Color, Component, Label } from 'cc';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
const { ccclass, property, requireComponent } = _decorator;
@ccclass('UIValue')
@requireComponent(Label)
export class UIValue extends Component {
    @property key = '';
    @property format = '{value}';
    @property(Color) normalColor = inkColor(pigment.UIValue.normalColor);
    @property(Color) alertColor = inkColor(pigment.UIValue.alertColor);
    @property(ShapeGraphic) plate: ShapeGraphic | null = null;
    @property(Color) normalFill = inkColor(pigment.UIValue.normalFill);
    @property(Color) alertFill = inkColor(pigment.UIValue.alertFill);
    setAlert(value: boolean): void {
        this.getComponent(Label)!.color = value ? this.alertColor : this.normalColor;
        if (this.plate) {
            this.plate.fill = value ? this.alertFill : this.normalFill;
            this.plate.redraw();
        }
    }
    setValue(value: unknown): void {
        const label = this.getComponent(Label)!;
        const text = this.format.replace(/\{value\}/g, String(value ?? ''));
        if (label.string !== text) label.string = text;
    }
}
