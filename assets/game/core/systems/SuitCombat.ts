import limits from '../content/limits.json';
import { suitCard } from '../content/SuitCards';
import {
    actionType,
    copies,
    effectiveSuit,
    payment,
    powerCount,
    snapshot,
    suitPreview,
    usesGambit,
} from '../queries/SuitQueries';
import type { Random } from '../Random';
import type { ActionResult, Battle, CombatCard } from '../RulesTypes';
import {
    newSuitTurn,
    type SuitFinish,
    type SuitOption,
    type SuitPlay,
    type SuitPreview,
    type SuitSnapshot,
} from '../state/SuitState';
import { selectEffect } from './suits/SuitChoices';
import { resolveEffect } from './suits/SuitEffects';
import { SuitRuntime, type SuitPorts } from './suits/SuitRuntime';

export type { SuitPorts } from './suits/SuitRuntime';

/** One command may suspend at any prompt. The only durable continuation is the stack in Battle.suit. */
export class SuitCombat {
    private readonly r: SuitRuntime;

    constructor(b: Battle, random: Random, ports: SuitPorts) {
        this.r = new SuitRuntime(b, random, ports);
    }

    startTurn(openingExtraDraw = 0, freeSkill = false): void {
        const r = this.r,
            { b, s } = r;
        if (s.choice || !r.active) return;
        s.turn = newSuitTurn();
        s.turn.freeSkill = freeSkill;
        s.preventHits = 0;
        r.advance(undefined, true);
        if (!r.active) return;
        r.block(s.nextBlock, 'suit-delay');
        r.draw(s.nextDraw);
        s.nextBlock = s.nextDraw = 0;
        if (b.turn === 1) r.draw(1, true, true);
        r.draw(limits.combat.drawPerTurn + openingExtraDraw, false, true);
        for (const kind of s.powers) {
            const power = suitCard(kind)!;
            if (power.code !== '66') continue;
            const candidates = b.hand.filter((c) => effectiveSuit(s, c) !== s.face);
            for (let i = 0; i < power.dye && candidates.length; i++) {
                const card = r.pick(candidates);
                candidates.splice(candidates.indexOf(card), 1);
                r.dye(card, s.face);
            }
        }
        if (s.nextExtra) {
            s.stack.push({ step: 'extra', count: s.nextExtra });
            s.nextExtra = 0;
            this.drain();
        }
    }

    endTurn(): void {
        const { b, s, ports } = this.r;
        if (s.choice) return;
        const discarded = b.hand.filter((c) => !c.temporary);
        let vanished = b.hand.length - discarded.length;
        for (const zone of [b.draw, b.discard]) {
            for (let i = zone.length - 1; i >= 0; i--) {
                if (!zone[i].temporary) continue;
                zone.splice(i, 1);
                vanished++;
            }
        }
        b.hand = [];
        b.discard.push(...discarded);
        b.stamina = 0;
        s.turn = newSuitTurn();
        ports.emit({
            type: 'end-turn-discard',
            discarded: discarded.length,
            vanished,
            retainedId: null,
        });
    }

    preview(card: CombatCard, target?: number): SuitPreview {
        return suitPreview(this.r.b, card, target, this.r.ports);
    }

    cost(card: CombatCard): number {
        const { b, ports } = this.r;
        const d = suitCard(card.kind)!;
        const normal = payment(b, card, snapshot(b, card, actionType(d)), ports).cost;
        return d.type === 'joker'
            ? Math.min(normal, payment(b, card, snapshot(b, card, 'skill'), ports).cost)
            : normal;
    }

    blocked(card: CombatCard): string {
        const { b, s } = this.r;
        if (b.pendingEnemy !== undefined || !this.r.active) return '当前不能出牌。';
        if (s.choice) return '先完成当前选择。';
        const d = suitCard(card.kind);
        if (!d || !b.hand.some((c) => c.id === card.id && c.kind === card.kind))
            return '这张牌不在手中。';
        if (s.turn.locked && (d.code === '43' || d.code === '44')) return '本回合骰面已固定。';
        if (this.cost(card) > b.stamina) return '体力不足。';
        return '';
    }

    play(id: string, target?: number): ActionResult {
        const r = this.r,
            { b, s } = r;
        const card = b.hand.find((c) => c.id === id);
        if (!card) return { ok: false, message: '这张牌不在手中。' };
        const reason = this.blocked(card);
        if (reason) return { ok: false, message: reason };
        if (target !== undefined && (!Number.isInteger(target) || !r.enemies[target]?.hp))
            return { ok: false, message: '目标已经失效。' };
        s.stack.push({ step: 'play', card, target, auto: false });
        this.drain();
        return { ok: true, message: s.choice?.title ?? '打出' + suitCard(card.kind)!.name + '。' };
    }

    choose(id: string): ActionResult {
        const { s } = this.r;
        if (!s.choice || !s.choice.options.some((option) => option.id === id))
            return { ok: false, message: '选择已失效。' };
        delete s.choice;
        this.drain(id);
        return {
            ok: true,
            message: this.r.s.choice?.title ?? (id === 'cancel' ? '已取消。' : '已结算。'),
        };
    }

    private drain(answer?: string): void {
        const r = this.r,
            s = r.s;
        // 72 removes its reserved entities before any draws. 18 consumes an immutable attack list.
        // Neither a copy nor a history entry schedules another play of its source.
        while (s.stack.length && !s.choice) {
            const task = s.stack.pop()!;
            if (!r.active && task.step !== 'finish') continue;
            switch (task.step) {
                case 'play':
                    this.begin(task, answer);
                    break;
                case 'effect':
                    resolveEffect(r, task);
                    break;
                case 'finish':
                    this.finish(task);
                    break;
                case 'replay': {
                    const shot = s.history[task.index];
                    if (!shot) break;
                    const target = r.enemies[task.focus]?.hp ? task.focus : r.pick(r.living);
                    s.stack.push({ step: 'replay', focus: target, index: task.index + 1 });
                    s.stack.push({ step: 'effect', shot, target, mode: 'history', remaining: 0 });
                    break;
                }
                default:
                    selectEffect(r, task, answer);
            }
            answer = undefined;
        }
    }

    private joker(task: SuitPlay, answer?: string): boolean {
        const r = this.r,
            { b, s, ports } = r;
        if (answer === 'cancel' && !task.auto) return false;
        // Enemy modifiers only apply to real manual plays. The auto branch still sees current debuffs.
        const preview = (slot?: number) => suitPreview(b, task.card, slot, task.auto ? {} : ports);
        if (!task.branch) {
            if (answer !== 'attack' && answer !== 'skill') {
                const view = preview(task.target);
                const damage =
                    task.target === undefined && r.living.length > 1
                        ? Array.from(new Set(r.living.map((slot) => preview(slot).damage))).join(
                              '/'
                          )
                        : String(view.damage);
                const options: SuitOption[] = [];
                for (const type of ['attack', 'skill'] as const) {
                    const shot = snapshot(b, task.card, type, task.auto);
                    const cost = task.auto ? 0 : payment(b, task.card, shot, ports).cost;
                    if (cost > b.stamina) continue;
                    const effect =
                        type === 'attack'
                            ? '压轴 · ' + damage + '伤害'
                            : '护场 · ' + view.block + '格挡';
                    options.push({ id: type, label: effect + '（' + cost + '费）' });
                }
                if (!task.auto) options.push({ id: 'cancel', label: '取消出牌' });
                r.ask(task, '双面王牌 · 选择打法', options);
                return false;
            }
            task.branch = answer;
            answer = undefined;
        }
        if (task.branch === 'attack' && task.target === undefined && r.living.length > 1) {
            const target = r.living.find((slot) => answer === 'enemy-' + slot);
            if (target === undefined) {
                const options: SuitOption[] = r.living.map((slot) => ({
                    id: 'enemy-' + slot,
                    kind: task.card.kind,
                    label: '敌人 ' + (slot + 1) + ' · ' + r.enemies[slot].hp + ' 生命',
                    detail:
                        '压轴 ' +
                        preview(slot).damage +
                        ' 伤害 · 护甲 ' +
                        (r.enemies[slot].armor ?? 0),
                }));
                if (!task.auto) options.push({ id: 'cancel', label: '取消出牌' });
                r.ask(task, '压轴 · 选择攻击目标', options);
                return false;
            }
            task.target = target;
        }
        return !s.choice;
    }

    private begin(task: SuitPlay, answer?: string): void {
        const r = this.r,
            { b, s, ports } = r;
        const { card, auto } = task;
        const d = suitCard(card.kind)!;
        if (d.type === 'joker' && !this.joker(task, answer)) return;
        const type = task.branch ?? actionType(d);
        const target = task.target ?? (auto && d.target ? r.pick(r.living) : r.living[0]);
        const shot = snapshot(b, card, type, auto);
        const cost = auto ? 0 : this.pay(card, shot);
        if (cost === undefined) return;
        const extra = auto ? 0 : this.reserveCopies(shot);
        const wheels = !auto && shot.onSuit && s.turn.activeRound ? s.turn.wheels : 0;
        ports.emit({ type: 'card-play-start', cardId: card.id, kind: card.kind, cost });
        s.stack.push({ step: 'finish', card, shot, auto, powers: s.powers.length, wheels });
        s.stack.push({
            step: 'effect',
            shot,
            mode: auto ? 'auto' : 'active',
            target,
            remaining: extra,
        });
        if (!auto && shot.partner) this.partnerPowers();
    }

    private pay(card: CombatCard, shot: SuitSnapshot): number | undefined {
        const { b, s, ports } = this.r;
        const index = b.hand.findIndex((c) => c.id === card.id && c.kind === card.kind);
        const { cost, credit } = payment(b, card, shot, ports);
        if (index < 0 || cost > b.stamina) return undefined;
        ports.beforePlay?.(card, shot.type);
        b.hand.splice(index, 1);
        b.stamina -= cost;
        s.turn.credit -= credit;
        if (shot.type === 'skill') s.turn.freeSkill = false;
        if (usesGambit(s, shot.suit, shot.type)) s.turn.usedGambit = powerCount(s, '68');
        return cost;
    }

    private reserveCopies(shot: SuitSnapshot): number {
        const { s } = this.r;
        const amount = copies(s, shot);
        if (shot.onSuit) {
            s.turn.usedMirror = powerCount(s, '70');
            if (shot.type === 'attack') s.turn.attackCopies = 0;
        }
        return amount;
    }

    private partnerPowers(): void {
        const r = this.r,
            { s } = r;
        let drawPowers = 0;
        for (const kind of s.powers) {
            const power = suitCard(kind)!;
            if (power.code === '14') r.chase(power.damage, kind);
            if (power.code === '27') r.block(power.block, kind);
            if (power.code === '67' && ++drawPowers > s.turn.usedPairDraw) r.draw(power.draw);
        }
        s.turn.usedPairDraw = drawPowers;
    }

    private finish(task: SuitFinish): void {
        const r = this.r,
            { s, b, ports } = r;
        const { shot, auto, card } = task;
        const d = suitCard(card.kind)!;
        const t = s.turn;
        const changed = shot.onSuit && t.lastColor !== undefined && t.lastColor !== shot.suit;
        if (shot.onSuit) {
            if (t.colors.indexOf(shot.suit) < 0) t.colors.push(shot.suit);
            t.lastColor = shot.suit;
        }
        if (!auto) {
            t.played++;
            if (shot.partner) s.paired++;
            if (shot.dyed && shot.onSuit) {
                s.dyed++;
                t.dyed++;
            }
            if (shot.type === 'attack' && shot.onSuit) s.history.push(shot);
        }
        // Only listeners already present before this event can benefit from it.
        for (let i = 0; i < task.powers && r.active; i++) {
            const kind = s.powers[i],
                power = suitCard(kind)!;
            if (changed && power.code === '13') r.chase(power.damage, kind);
            if (auto || !shot.dyed || !shot.onSuit) continue;
            if (power.code === '31') r.block(power.block, kind);
            if (power.code === '50') {
                r.chase(power.damage, kind);
                if (shot.type === 'skill' && r.active) r.draw(power.draw);
            }
        }
        for (let i = 0; i < task.wheels && r.active; i++)
            if (r.advance()) r.draw(suitCard('suit_54')!.draw);
        const exhausted = d.exhaust || shot.type === 'power';
        if (!exhausted) b.discard.push(card);
        ports.emit({
            type: 'card-disposed',
            cardId: card.id,
            kind: card.kind,
            destination: exhausted ? 'exhausted' : 'discard',
        });
        if (!auto && r.active) ports.afterPlay?.(card, shot.type);
    }
}
