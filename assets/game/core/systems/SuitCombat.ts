import limits from '../../../config/gameplay/limits.json';
import { suitCard } from '../content/SuitCards';
import {
    actionType,
    amounts,
    attackValue,
    blockValue,
    cashGuard,
    redeemChoice,
    copies,
    matchesDie,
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
import { resolveWagerChoice, rollAndSettle } from './suits/SuitWagers';
import { phrases } from '../content/GameText';
import { SuitRuntime, type SuitPorts } from './suits/SuitRuntime';

export type { SuitPorts } from './suits/SuitRuntime';
const say = phrases('SuitCombat');

/** All continuations live on the Battle stack, including natural-roll choices. */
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
        const repayment = Math.min(s.debt, b.maxStamina, b.stamina);
        b.stamina -= repayment;
        s.debt -= repayment;
        s.stack.push({ step: 'dawn', openingDraw: openingExtraDraw });
        if (b.suit) rollAndSettle(r, true);
        this.drain();
    }

    private dawn(openingDraw: number): void {
        const r = this.r,
            { b, s } = r;
        for (const kind of s.powers) {
            const power = suitCard(kind)!;
            if (power.code === '67') r.deposit(power.chips);
        }
        r.block(s.nextBlock, 'suit-delay');
        s.nextBlock = 0;
        const living = r.living.length;
        r.energy(s.encoreEnergy * living);
        r.draw(s.encoreDraw * living);
        s.encoreEnergy = s.encoreDraw = 0;
        if (b.suit && b.turn === 1) r.draw(1, true, true);
        r.draw(limits.combat.drawPerTurn + openingDraw, false, true);
        for (const kind of s.powers) {
            const power = suitCard(kind)!;
            if (power.code !== '66') continue;
            const candidates = b.hand.filter(c => !matchesDie(s, c, r.ports));
            for (let i = 0; i < power.dye && candidates.length; i++) {
                const card = r.pick(candidates);
                candidates.splice(candidates.indexOf(card), 1);
                r.dye(card, s.face);
            }
        }
        if (r.active) r.ports.afterDraw?.();
        // Honour a choice already earned by an old save. New plays of 封盘 do not grant one.
        if (s.nextExtra) {
            s.stack.push({ step: 'extra', count: s.nextExtra });
            s.nextExtra = 0;
        }
    }

    /** End of player actions. Defense and guard promises remain live until all enemies finish. */
    endTurn(): void {
        const { b, s, ports } = this.r;
        if (s.choice) return;
        const retained = b.hand.filter((c) => !c.temporary && s.turn.retained.indexOf(c.id) >= 0);
        const discarded = b.hand.filter((c) => !c.temporary && retained.indexOf(c) < 0);
        let vanished = b.hand.length - discarded.length - retained.length;
        for (const zone of [b.draw, b.discard]) {
            for (let i = zone.length - 1; i >= 0; i--) {
                if (!zone[i].temporary) continue;
                zone.splice(i, 1);
                vanished++;
            }
        }
        b.hand = retained;
        b.discard.push(...discarded);
        b.stamina = 0;
        s.turn.retained = [];
        s.turn.dye = {};
        s.turn.discounts = {};
        s.turn.credit = 0;
        ports.emit({
            type: 'end-turn-discard',
            discarded: discarded.length,
            vanished,
            retainedId: retained[0]?.id ?? null,
        });
    }

    finishEnemyTurn(): void {
        const { s } = this.r,
            t = s.turn;
        if (t.guardIncome && t.enemyAttacked && !t.enemyLoss) this.r.deposit(t.guardIncome);
        t.guardIncome = 0;
    }
    preview(card: CombatCard, target?: number | null): SuitPreview {
        return suitPreview(this.r.b, card, target, this.r.ports);
    }
    cost(card: CombatCard): number {
        const { b, ports } = this.r,
            d = suitCard(card.kind) ?? ports.cardInfo?.(card.kind)!;
        const normal = payment(b, card, snapshot(b, card, actionType(d),false,ports), ports).cost;
        return d.type === 'joker'
            ? Math.min(normal, payment(b, card, snapshot(b, card, 'skill'), ports).cost)
            : normal;
    }
    blocked(card: CombatCard): string {
        const { b, s } = this.r;
        if (b.pendingEnemy !== undefined || !this.r.active) return '当前不能出牌。';
        if (s.choice) return '先完成当前选择。';
        const d = suitCard(card.kind) ?? this.r.ports.cardInfo?.(card.kind);
        if (!d || d.suit === undefined || !b.hand.some((c) => c.id === card.id && c.kind === card.kind))
            return '这张牌不在手中。';
        if (d.code === '43' && s.turn.locked) return '本回合骰面已固定。';
        if (this.cost(card) > b.stamina) return '体力不足。';
        return '';
    }

    play(id: string, target?: number): ActionResult {
        const r = this.r,
            { b, s } = r,
            card = b.hand.find((c) => c.id === id);
        if (!card) return { ok: false, message: '这张牌不在手中。' };
        const reason = this.blocked(card);
        if (reason) return { ok: false, message: reason };
        if (target !== undefined && (!Number.isInteger(target) || !r.enemies[target]?.hp))
            return { ok: false, message: '目标已经失效。' };
        s.stack.push({ step: 'play', card, target, auto: false });
        this.drain();
        const name = (suitCard(card.kind) ?? r.ports.cardInfo?.(card.kind))!.name;
        return { ok: true, message: s.choice?.title ?? '打出' + name + '。' };
    }

    /** Clicking the chip balance is independent of playing cards and spending stamina. */
    wager(): ActionResult {
        const { b, s } = this.r;
        if (!b.suit || !this.r.active || b.pendingEnemy !== undefined || b.cardChoice || s.choice || s.stack.length)
            return { ok: false, message: say('wagerUnavailable') };
        if (!s.pot) return { ok: false, message: say('noChips') };
        resolveWagerChoice(this.r, { step: 'manual-wager' });
        return { ok: true, message: '' };
    }

    choose(id: string): ActionResult {
        const { s } = this.r,
            choice = s.choice;
        if (!choice?.options.some(option => option.id === id))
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
                case 'dawn':
                    this.dawn(task.openingDraw);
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

    private discardAuto(task: SuitPlay): void {
        if (!task.auto) return;
        const { b, ports } = this.r;
        b.discard.push(task.card);
        ports.emit({
            type: 'card-disposed',
            cardId: task.card.id,
            kind: task.card.kind,
            destination: 'discard',
        });
    }

    private begin(task: SuitPlay, answer?: string): void {
        const r = this.r,
            { b, s, ports } = r,
            { card, auto } = task,
            d = suitCard(card.kind);
        if (!d) {
            const custom = ports.cardInfo?.(card.kind);
            if (!custom || custom.suit === undefined || (auto && ports.canAutoPlay?.(card) === false))
                return this.discardAuto(task);
            const target = task.target ?? (auto && custom.target ? r.pick(r.living) : r.living[0]);
            return this.schedule(task, snapshot(b,card,actionType(custom),auto,ports),target);
        }
        if (answer === 'cancel' || (auto && d.code === '43' && s.turn.locked)) {
            this.discardAuto(task);
            return;
        }
        if (d.type === 'joker' && !this.joker(task, answer)) return;
        const type = task.branch ?? actionType(d);
        if (task.target === undefined)
            task.target = auto && d.target ? r.pick(r.living) : r.living[0];
        const target = task.target,
            enemy = r.enemies[target];
        let redeem: boolean | undefined;
        if (d.code === '03' || d.code === '23') {
            if (s.pot && answer !== 'all' && answer !== 'skip') {
                const dry = snapshot(b, card, type, auto);
                const { title, options } = redeemChoice(d, s.pot);
                for (const option of options) {
                    const values = amounts(b, { ...dry, redeem: option.id === 'all' });
                    const guard = cashGuard(s, values.cash);
                    option.detail = (d.code === '03'
                        ? '造成' + attackValue(b, enemy, d.id, values.damage, auto ? undefined : ports) + '点伤害'
                        : '获得' + blockValue(values.block, d.id, auto ? undefined : ports, card) + '点格挡') +
                        (guard ? '，金库额外提供' + guard + '点格挡' : '');
                }
                r.ask(task, title, options);
                return;
            }
            redeem = answer === 'all';
        }
        const shot = {
            ...snapshot(b, card, type, auto, ports),
            ...(redeem !== undefined ? { redeem } : {}),
        };
        this.schedule(task,shot,target);
    }

    /** One payment, copy reservation and finish record for either authoring format. */
    private schedule({card,auto}: SuitPlay,shot: SuitSnapshot,target: number): void {
        const { s,ports } = this.r;
        const cost = auto ? 0 : this.pay(card, shot);
        if (cost === undefined) return;
        const extra = auto ? 0 : this.reserveCopies(shot);
        // Capture before the effect, so 54 cannot trigger itself or count an automatic card.
        const wheels = !auto && shot.onSuit ? s.turn.wheels.slice() : [];
        ports.emit({ type: 'card-play-start', cardId: card.id, kind: card.kind, cost });
        s.stack.push({
            step: 'finish',
            card,
            shot,
            auto,
            powers: s.powers.length,
            wheels,
        });
        s.stack.push({
            step: 'effect',
            shot,
            mode: auto ? 'auto' : 'active',
            target,
            remaining: extra,
            owner: card.id,
        });
    }

    private pay(card: CombatCard, shot: SuitSnapshot): number | undefined {
        const { b, s, ports } = this.r;
        const index = b.hand.findIndex((c) => c.id === card.id && c.kind === card.kind);
        const { cost, credit } = payment(b, card, shot, ports);
        if (index < 0 || cost > b.stamina) return;
        ports.beforePlay?.(card, shot.type);
        b.hand.splice(index, 1);
        b.stamina -= cost;
        s.turn.paid += cost;
        s.turn.credit -= credit;
        s.turn.retained = s.turn.retained.filter((id) => id !== card.id);
        if (shot.type === 'skill') s.turn.freeSkill = false;
        if (usesGambit(s, shot.suit, shot.type)) s.turn.usedGambit = powerCount(s, '68');
        return cost;
    }

    private reserveCopies(shot: SuitSnapshot): number {
        const { s } = this.r,
            amount = copies(s, shot);
        if (shot.onSuit) {
            s.turn.usedMirror = powerCount(s, '70');
            if (shot.type === 'attack') s.turn.attackCopies = 0;
        }
        return amount;
    }

    private finish(task: SuitFinish): void {
        const r = this.r,
            { s, b, ports } = r,
            { shot, auto, card } = task,
            d = suitCard(card.kind),
            t = s.turn;
        const previous = t.lastColor;
        const changed = shot.onSuit && previous !== undefined && previous !== shot.suit;
        if (shot.onSuit && shot.suit !== null) {
            if (t.colors.indexOf(shot.suit) < 0) t.colors.push(shot.suit);
            t.lastColor = shot.suit;
        }
        // Copies and replays have no finish of their own. An automatic play only records its color.
        const activeOnSuit = !auto && shot.onSuit;
        if (!auto) t.played++;
        if (activeOnSuit) {
            s.onSuitPlays++;
            t.onSuitPlays++;
            if (shot.type === 'attack') s.history.push(shot);
        }
        for (let i = 0; i < task.powers && r.active; i++) {
            const kind = s.powers[i],
                power = suitCard(kind)!;
            if (changed && power.code === '13') r.chase(power.damage, kind);
            if (!activeOnSuit) continue;
            if (power.code === '31') r.block(power.block, kind);
            if (power.code === '50') {
                r.chase(power.damage, kind);
                if (shot.type === 'skill' && r.active) r.draw(power.draw);
            }
        }
        for (let i = 0; i < task.wheels.length && r.active; i++) r.advance();
        const custom = !d ? ports.cardInfo?.(card.kind) : undefined;
        const exhausted = d?.exhaust || custom?.exhaust || (!d && card.temporary) || shot.type === 'power';
        if (!exhausted) b.discard.push(card);
        ports.emit({
            type: 'card-disposed',
            cardId: card.id,
            kind: card.kind,
            destination: custom?.equip ? 'equipped' : exhausted ? 'exhausted' : 'discard',
        });
        if (!auto && r.active) ports.afterPlay?.(card, shot.type);
    }
}
