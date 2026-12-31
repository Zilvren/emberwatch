import { activeEffects } from '../../core/state/SuitState';
import { inkColor, pigment } from '../Palette';
import artwork from '../../../config/presentation/artwork.json';
import { campRelic, type CampRelic } from '../../core/content/GateCamp';
import { isRelicId, relicInfo, type RelicId } from '../../core/content/ExpeditionRelics';
import { phrases } from '../InterfaceText';
import type { StartingRelic } from '../../core/content/StartingRelics';
import { suitCard, type Suit } from '../../core/content/SuitCards';
import type { GameReadModel } from '../../core/GameReadModel';
import { Graphics, Node, Sprite, SpriteAtlas, SpriteFrame, UITransform } from 'cc';
import { battleRelicBarLayout, type ShoulderWindow } from '../actors/ShoulderComposition';
import { dispatchCardTooltip } from './UIEvents';
import { showStartingRelic } from './StartingRelicArt';
import { stoneRelicLayout } from './StatusBarLayout';

const say = phrases('RelicChestPanel');
const suitText = phrases('SuitCombat');
type BattleRelic =
    | (StartingRelic & { readonly source: 'starting' })
    | (CampRelic & { readonly source: 'expedition' })
    | { readonly id: RelicId; readonly name: string; readonly effect: string; readonly source: 'found' };

export function expeditionRelicFrame(id: RelicId, atlas: SpriteAtlas | null): SpriteFrame | null {
    return atlas?.getSpriteFrame(artwork.relicFrames[id]) ?? null;
}

interface RelicSlotView {
    readonly root: Node;
    readonly shadow: Graphics;
    readonly aura: Graphics;
    readonly icon: Sprite;
    relic?: BattleRelic;
    face?: Suit;
    primed: boolean;
    hovered: boolean;
}

/** Keep the starting and carried slots stable as the player opens more chests. */
export function carriedRelics(game: GameReadModel): BattleRelic[] {
    const relics: BattleRelic[] = game.startingRelics.map(relic => ({ ...relic, source: 'starting' as const }));
    for (const id of game.carriedRelics) {
        const relic = campRelic(id);
        if (relic) relics.push({ ...relic, source: 'expedition' });
    }
    const found = game.extractionMap?.foundRelics;
    for (const id of Object.keys(found ?? {})) {
        if (!isRelicId(id)) continue;
        const count = found?.[id];
        if (!count) continue;
        const info = relicInfo(id, count);
        const name = count > 1 ? say('counted', info.name, count) : info.name;
        relics.push({ id, name, effect: info.effect, source: 'found' });
    }
    return relics;
}

/**
 * Relics share the stone row with navigation on the surface. Other rooms use
 * the original transparent row directly above PlayerVitals,
 * plus an instant hover tooltip explaining each relic's name and effect.
 */
export class BattleRelicBar {
    private readonly container: Node;
    private readonly slots: RelicSlotView[] = [];
    private layout = { left: -692, y: 354, slotSize: 44, gap: 10, scale: 1 };
    private signature = '';
    private reduced = false;
    private frame?: ShoulderWindow;
    private onStone = false;
    private count = 0;

    constructor(
        screen: Node,
        private readonly atlas: SpriteAtlas | null
    ) {
        const existing = screen.getChildByName('BattleRelicBar');
        if (existing) existing.destroy();
        this.container = new Node('BattleRelicBar');
        this.container.layer = screen.layer;
        screen.addChild(this.container);
        this.container.addComponent(UITransform).setContentSize(320, 48);
        this.container.active = false;
    }

    fit(frame: ShoulderWindow, onStone = false): void {
        this.frame = frame;
        this.onStone = onStone;
        this.layout = onStone
            ? stoneRelicLayout(frame.width, frame.height, this.count)
            : battleRelicBarLayout(frame);
        this.container.setPosition(this.layout.left, this.layout.y, 0);
        this.positionSlots();
    }

    render(game: GameReadModel, reduced = false): void {
        this.reduced = reduced;
        const relics = game.phase === 'battle' ? carriedRelics(game) : [];
        if (relics.length !== this.count) {
            this.count = relics.length;
            if (this.frame && this.onStone) this.fit(this.frame, true);
        }
        const freeSkillReady = !!(activeEffects(game.battle)?.turn.freeSkill || game.battle?.calm?.freeSkill);
        const face = game.battle?.suit?.face;
        const nextSignature = relics.map((item) => item.source + item.id + item.name).join(',') + '|' + (freeSkillReady ? 1 : 0) + '|' + (face ?? '');
        this.container.active = relics.length > 0;
        if (nextSignature === this.signature) return;
        this.signature = nextSignature;

        while (this.slots.length < relics.length) {
            this.slots.push(this.createSlot(this.slots.length));
        }
        this.slots.forEach((slot, index) => {
            const relic = relics[index];
            slot.relic = relic;
            slot.root.active = !!relic;
            if (!relic) {
                if (slot.hovered) {
                    slot.hovered = false;
                    dispatchCardTooltip(slot.root, { anchor: slot.root, entries: [], active: false });
                }
                return;
            }
            slot.face = relic.source === 'starting' ? face : undefined;
            if (relic.source === 'starting') {
                showStartingRelic(slot.icon, relic.id, face);
            } else {
                slot.icon.spriteFrame = expeditionRelicFrame(relic.id, this.atlas);
            }
            slot.primed = relic.id === 'keeper_watch' && freeSkillReady;
            this.drawSlotDecor(slot);
            if (slot.hovered) this.publishTooltip(slot);
        });
        this.positionSlots();
    }

    private createSlot(index: number): RelicSlotView {
        const root = new Node(`RelicSlot${index}`);
        root.layer = this.container.layer;
        this.container.addChild(root);
        root.addComponent(UITransform).setContentSize(44, 44);

        const shadowNode = new Node('Shadow');
        shadowNode.layer = root.layer;
        root.addChild(shadowNode);
        const shadow = shadowNode.addComponent(Graphics);

        const auraNode = new Node('Aura');
        auraNode.layer = root.layer;
        root.addChild(auraNode);
        const aura = auraNode.addComponent(Graphics);

        const iconNode = new Node('Icon');
        iconNode.layer = root.layer;
        root.addChild(iconNode);
        iconNode.addComponent(UITransform).setContentSize(42, 42);
        const icon = iconNode.addComponent(Sprite);
        icon.sizeMode = Sprite.SizeMode.CUSTOM;
        icon.trim = false;

        const view: RelicSlotView = { root, shadow, aura, icon, primed: false, hovered: false };
        root.on(Node.EventType.MOUSE_ENTER, () => this.setHovered(view, true));
        root.on(Node.EventType.MOUSE_LEAVE, () => this.setHovered(view, false));
        root.on(Node.EventType.TOUCH_START, () => this.setHovered(view, !view.hovered));
        root.on('control-key-focus', (focused: boolean) => this.setHovered(view, focused));
        return view;
    }

    private setHovered(slot: RelicSlotView, hovered: boolean): void {
        if (!slot.relic || !slot.icon.enabled) hovered = false;
        if (slot.hovered === hovered) return;
        slot.hovered = hovered;
        const scale = this.layout.scale * (hovered ? 1.14 : 1);
        slot.root.setScale(scale, scale, 1);
        this.drawSlotDecor(slot);
        this.publishTooltip(slot);
    }

    private publishTooltip(slot: RelicSlotView): void {
        if (!slot.hovered || !slot.relic) {
            dispatchCardTooltip(slot.root, { anchor: slot.root, entries: [], active: false });
            return;
        }
        dispatchCardTooltip(slot.root, {
            anchor: slot.root,
            keepClear: this.onStone
                ? this.container.parent?.getChildByName('PlayerVitals')?.getChildByName('BattleArt-meter') ?? undefined
                : undefined,
            entries: [
                {
                    kind: 'detail',
                    title: slot.relic.name,
                    meta: slot.relic.source === 'starting' ? '职业遗物' : slot.relic.source === 'found' ? say('found') : '遗物',
                    status: slot.primed ? '本回合首张技能免费' : slot.face ? `当前骰面 ${slot.face}` : undefined,
                    statusTone: slot.primed ? 'ready' : undefined,
                    body: slot.relic.effect,
                },
                ...(slot.relic.id === 'four_suit_die' ? [{
                    kind: 'keyword' as const,
                    title: '开局罗盘',
                    body: suitText('openingCompass', suitCard('suit_b4')!.name),
                }] : []),
            ],
            reduced: this.reduced,
            immediate: true,
            active: true,
        });
    }

    private drawSlotDecor(slot: RelicSlotView): void {
        const s = slot.shadow;
        s.clear();
        // Subtle translucent contact shadow only — keeps the relic bar fully transparent.
        s.fillColor = inkColor(pigment.BattleRelicBar.shadow);
        s.circle(0, -2, 20);
        s.fill();

        const a = slot.aura;
        a.clear();
        if (slot.primed || slot.hovered) {
            a.strokeColor = slot.hovered
                ? inkColor(pigment.BattleRelicBar.activeRing)
                : inkColor(pigment.BattleRelicBar.idleRing);
            a.lineWidth = slot.hovered ? 1.6 : 1.25;
            a.circle(0, 0, 22);
            a.stroke();
        }
    }

    private positionSlots(): void {
        const { slotSize, gap, scale } = this.layout;
        const step = slotSize + gap;
        this.slots.forEach((slot, index) => {
            slot.root.setPosition(slotSize / 2 + index * step, 0, 0);
            const s = scale * (slot.hovered ? 1.14 : 1);
            slot.root.setScale(s, s, 1);
        });
    }

    dispose(): void {
        for (const slot of this.slots) {
            if (slot.hovered) {
                dispatchCardTooltip(slot.root, { anchor: slot.root, entries: [], active: false });
            }
        }
        if (this.container.isValid) this.container.destroy();
    }
}
