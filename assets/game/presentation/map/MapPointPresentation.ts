import { pigment, inkColor } from '../Palette';
import { _decorator, Color, Component, Label } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { NodeKind, Route } from '../../core/RulesTypes';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
import { ButtonAction } from '../ui/ButtonAction';
import { phrases } from '../../core/content/GameText';
const say = phrases('MapPointPresentation');
const { ccclass, property } = _decorator;
@ccclass('MapPointPresentation')
export class MapPointPresentation extends Component {
    @property nodeKind = 'fixed';
    @property branch = '';
    @property(Label) marker: Label | null = null;
    @property(Label) status: Label | null = null;
    @property(ShapeGraphic) plate: ShapeGraphic | null = null;
    @property(ButtonAction) action: ButtonAction | null = null;
    @property(Color) availableFill = inkColor(pigment.MapPointPresentation.availableFill);
    @property(Color) visitedFill = inkColor(pigment.MapPointPresentation.visitedFill);
    @property(Color) lockedFill = inkColor(pigment.MapPointPresentation.lockedFill);
    @property(Color) availableOutline = inkColor(pigment.MapPointPresentation.availableOutline);
    @property(Color) normalOutline = inkColor(pigment.MapPointPresentation.normalOutline);
    refresh(game: GameReadModel): void {
        const kind = this.nodeKind as NodeKind,
            branch = this.branch as Route | '';
        this.node.active = kind === game.scenario.fixedNodeId || game.fixedDone;
        const available = game.currentNode === kind && (!branch || game.route === branch),
            visited = game.visited.indexOf(kind) >= 0 && (!branch || game.route === branch),
            excluded = branch && game.route && game.route !== branch;
        if (this.marker) this.marker.string = visited ? '✓' : available ? '▶' : '◆';
        if (this.status)
            this.status.string = visited
                ? say('done')
                : available
                  ? say('enter')
                  : excluded
                    ? say('other')
                    : game.scenario.nodes[kind]?.type === 'rest'
                      ? say('actions')
                      : say('pending');
        if (this.plate) {
            this.plate.fill = visited
                ? this.visitedFill
                : available
                  ? this.availableFill
                  : this.lockedFill;
            this.plate.outline = available ? this.availableOutline : this.normalOutline;
            this.plate.redraw();
        }
        this.action?.setEnabled(available);
    }
}
