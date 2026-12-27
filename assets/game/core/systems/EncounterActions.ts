// Counters for saved encounters created before the v2 monster roster.
import { PREVIOUS_TRAITS as traits } from '../content/PreviousEncounters';
import type { PreviousEncounterState as EncounterState } from '../state/EncounterState';
import { actionIndex, blockedSquares } from '../queries/EncounterPlan';

type BellState = Extract<EncounterState, { kind: 'b07' }>;

/** D = extra draw, E = card energy, H = heavy hit. Order decides which bell is learned. */
export function ringBell(state: BellState, bell: 'D' | 'E' | 'H'): void {
    if (actionIndex(state) !== 0 && state.ringing.indexOf(bell) < 0) state.ringing += bell;
}

function finishEcho(state: Extract<EncounterState, { kind: 'b10' }>, blocked: number): void {
    const step = actionIndex(state);
    const { echoCap, tunedBlock, blockPerEcho } = traits.b10;
    const count = (tuned: boolean) =>
        Math.min(echoCap, Math.floor(blocked / (tuned ? tunedBlock : blockPerEcho)));
    if (step === 0) state.leftEcho = count(state.tunedLeft);
    else if (step === 1) state.rightEcho = count(state.tunedRight);
    else {
        const left = state.tunedLeft ? 0 : state.leftEcho;
        const right = state.tunedRight ? 0 : state.rightEcho;
        if (left > 0 && left >= right) state.tunedLeft = true;
        else if (right > 0) state.tunedRight = true;
        state.leftEcho = state.rightEcho = 0;
    }
}

/** Advance only on an actual enemy action. A saved rear enemy must keep its current threat. */
export function finishEncounterAction(
    s: EncounterState,
    blocked: number,
    remainingBlock: number,
    incoming: number
): void {
    const step = actionIndex(s);
    switch (s.kind) {
        case 's03':
            s.bitten = '';
            s.stumbled = false;
            break;
        case 's04':
            s.ash = 0;
            break;
        case 's05':
            if (s.round === 2) s.sand = false;
            break;
        case 's06':
            s.sharpened = !s.sharpened && blocked === incoming && remainingBlock === 0;
            break;
        case 's07':
            s.previousAttack = '';
            s.reduced = false;
            break;
        case 's08':
            s.guards = 0;
            break;
        case 's09':
            s.heard = false;
            break;
        case 's10':
            s.gaps = traits.s10.gaps;
            break;
        case 's11':
            if (s.nails === traits.s11.nails) s.nails = 0;
            s.collected = false;
            break;
        case 's12':
            s.wrapped = '';
            s.weakened = 0;
            break;
        case 's14':
            s.running = s.struck || s.running === traits.s14.turns ? 0 : s.running + 1;
            s.struck = false;
            break;
        case 's15':
            s.shadow = [];
            break;
        case 'e01':
            s.interrupted = false;
            break;
        case 'e02':
            s.stamp = s.nextStamp;
            s.nextStamp = '';
            break;
        case 'e03':
            if (step === 1) s.locks = traits.e03.locks;
            break;
        case 'e04':
            s.lastPair = s.pair;
            s.pair = '';
            break;
        case 'e06':
            s.left = [];
            s.side = '';
            s.crossed = false;
            break;
        case 'e07':
            s.forged = 0;
            break;
        case 'e08':
            s.named = '';
            s.noise = 0;
            break;
        case 'e11':
            // A surviving second-turn spike moves to an outer hand position on the next deal.
            if (step !== 1) s.leftSpike = s.rightSpike = '';
            break;
        case 'e14':
            s.seals = [];
            s.surcharge = false;
            break;
        case 'e15':
            s.dealt = 0;
            s.defended = false;
            break;
        case 'b01':
            s.bars = 0;
            if (step === 2) s.doors = Math.min(2, s.doors + 1);
            break;
        case 'b05':
            if (step === 2) {
                const { cost, strength, strengthCap, smelt } = traits.b05;
                s.furnace += Math.floor(s.spent / cost);
                s.strength = Math.min(
                    strengthCap,
                    s.strength + strength * Math.floor(s.furnace / smelt)
                );
                s.furnace %= smelt;
                s.spent = 0;
            }
            break;
        case 'b07':
            if (step === 2) {
                const learned = s.ringing.split('').find((bell) => s.learned.indexOf(bell) < 0);
                if (learned) s.learned += learned;
                s.ringing = '';
            }
            s.strike = 0;
            break;
        case 'b10':
            finishEcho(s, blocked);
            break;
        case 'b12':
            if (
                step === 2 &&
                s.occupied.length < traits.b12.occupiedCap &&
                blockedSquares(s).indexOf(s.position) < 0
            )
                s.occupied = [...s.occupied, s.position];
            break;
    }
    s.round++;
    s.acted = true;
    s.played = 0;
    s.activeAttack = '';
}
