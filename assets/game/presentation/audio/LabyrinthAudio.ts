import directories from '../../../config/catalogs/media-directories.json';
import sound from '../../../config/presentation/sound.json';
import { assetManager, resources } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { dieClips, type DieRollAudio } from './DieRollAudio';

const files = sound.files;
type Clip = keyof typeof files;
type Score = 'exploration' | 'battle';
export type CardFoleyKind = 'card-draw' | 'card-discard';
const cardClip: Record<CardFoleyKind, 'draw' | 'discard'> = { 'card-draw': 'draw', 'card-discard': 'discard' };
const volume = sound.mix;
const crossfade = volume.crossfade;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

async function loadClip(context: AudioContext, clip: Clip): Promise<AudioBuffer> {
    const [name, extension] = files[clip].split('.');
    const asset = resources.getInfoWithPath(directories.sound + '/' + name);
    if (!asset) throw new Error('Missing labyrinth audio: ' + name);
    const url = assetManager.utils.getUrlWithUuid(asset.uuid, { isNative: true, nativeExt: '.' + extension });
    const response = await fetch(url);
    if (!response.ok) throw new Error(name + ' returned HTTP ' + response.status);
    return context.decodeAudioData(await response.arrayBuffer());
}

function scoreFor(game: GameReadModel): Score | null {
    switch (game.phase) {
        case 'battle': return 'battle';
        case 'map':
        case 'rest':
        case 'rewards': return 'exploration';
    }
    return null;
}

export class LabyrinthAudio implements DieRollAudio {
    private dieQuiet = false;
    private score: Score | null = null;
    private requested: Score | null = null;
    private generation = 0;
    private downbeat: number | null = null;
    private music: AudioBufferSourceNode | null = null;
    private encounter: GameReadModel['battle'] = null;
    private drawStreak = 0;
    private lastDrawAt = -10;
    private discardStreak = 0;
    private lastDiscardAt = -10;
    private readonly buffers = new Map<Clip, Promise<AudioBuffer>>();
    private readonly decoded = new Map<Clip, AudioBuffer>();
    private readonly voices = new Map<AudioBufferSourceNode, GainNode>();
    private readonly voiceNodes = new Map<AudioBufferSourceNode, AudioNode[]>();

    constructor(private readonly audibleContext: () => AudioContext | null) {}

    get active(): boolean { return this.score !== null; }

    update(game: GameReadModel, restoring: boolean): void {
        this.score = scoreFor(game);
        const battle = this.score === 'battle' ? game.battle : null;
        const entered = battle !== this.encounter;
        if (entered) {
            this.drawStreak = 0;
            this.discardStreak = 0;
        }
        this.encounter = battle;
        this.sync();
        if (!battle) return;
        if (entered && !restoring && sound.arrivals.indexOf(battle.enemy) >= 0) this.playCue('moth');
    }

    /**
     * Play one recorded book page turn per card, synced 1:1 with HandPresentation flight starts.
     * Returns true when owned by the decoded sample pipeline (immediate or in-flight decode).
     */
    playCardSfx(kind: CardFoleyKind, onUnavailable?: () => void): boolean {
        const context = this.audibleContext();
        if (!context || context.state !== 'running') return false;
        const clip = cardClip[kind];
        const cached = this.decoded.get(clip);
        if (cached) {
            this.triggerCardBuffer(context, cached, kind);
            return true;
        }
        if (this.score === null) return false;
        const generation = this.generation;
        const triggered = context.currentTime;
        void this.buffer(context, clip).then((loaded) => {
            if (generation !== this.generation || context.state !== 'running') return;
            if (context.currentTime - triggered < volume.cardWindow) {
                this.triggerCardBuffer(context, loaded, kind);
            }
        }).catch(() => onUnavailable?.());
        return true;
    }

    playDieContact(index: number): void {
        const context = this.audibleContext();
        const clip = dieClips[index];
        const buffer = this.decoded.get(clip);
        // A late decode must never replay a missed impact during the reveal.
        if (this.score === 'battle' && context?.state === 'running' && buffer) {
            this.start(context, buffer, clip);
        }
    }

    setDieQuiet(quiet: boolean): void {
        this.dieQuiet = quiet;
        if (this.score !== 'battle' || !this.music || this.music.buffer !== this.decoded.get('battle')) return;
        const gain = this.voices.get(this.music)?.gain;
        if (!gain) return;
        const now = this.music.context.currentTime;
        const level = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(level, now);
        gain.linearRampToValueAtTime(quiet ? 0 : volume.battle, now + (quiet ? volume.dieFadeOut : volume.dieFadeIn));
    }

    sync(): void {
        const score = this.score;
        const context = score ? this.audibleContext() : null;
        if (!score || !context || context.state !== 'running') {
            if (this.requested || this.voices.size) this.silence();
            return;
        }
        if (this.requested === score) return;
        this.requested = score;
        const generation = ++this.generation;
        void this.buffer(context, score).then((buffer) => {
            if (generation !== this.generation) return;
            const now = context.currentTime;
            if (this.music) {
                const gain = this.voices.get(this.music)!.gain;
                const level = gain.value;
                gain.cancelScheduledValues(now);
                gain.setValueAtTime(level, now);
                gain.linearRampToValueAtTime(0, now + crossfade);
                this.music.stop(now + crossfade);
            }
            // Both arrangements use the same bars. Enter the new arrangement at the same beat.
            this.downbeat ??= now;
            this.music = this.start(context, buffer, score, (now - this.downbeat) % buffer.duration);
        }).catch((error) => {
            if (generation === this.generation) this.requested = null;
            console.warn('[the end] Labyrinth music unavailable', error);
        });
        for (const cue of ['moth', 'draw', 'discard', ...dieClips] as const) {
            void this.buffer(context, cue).catch(() => {});
        }
    }

    private playCue(clip: 'moth'): void {
        const context = this.audibleContext();
        if (!context || context.state !== 'running') return;
        const generation = this.generation, encounter = this.encounter, turn = encounter?.turn;
        const triggered = context.currentTime;
        void this.buffer(context, clip).then((buffer) => {
            if (generation !== this.generation || encounter !== this.encounter || turn !== encounter?.turn) return;
            if (context.currentTime - triggered < volume.cueWindow) this.start(context, buffer, clip);
        }).catch((error) => console.warn('[the end] Labyrinth cue unavailable', error));
    }

    private buffer(context: AudioContext, clip: Clip): Promise<AudioBuffer> {
        const existing = this.buffers.get(clip);
        if (existing) return existing;
        const pending = loadClip(context, clip).then((loaded) => {
            this.decoded.set(clip, loaded);
            return loaded;
        }).catch((error) => {
            this.buffers.delete(clip);
            this.decoded.delete(clip);
            throw error;
        });
        this.buffers.set(clip, pending);
        return pending;
    }

    private triggerCardBuffer(context: AudioContext, buffer: AudioBuffer, kind: CardFoleyKind): void {
        const now = context.currentTime;
        // Cards that follow quickly form a run: each is slightly lighter and drifts across the stereo
        // field, so overlapping page turns stay readable instead of stacking into one loud noise.
        const run = this.cardRun(kind, now);
        const tuning = sound[cardClip[kind]];
        const gain = tuning.volume * Math.pow(volume.runFade, run);
        const jitter = 1 + (Math.random() * 2 - 1) * volume.pitchJitter;
        const rate = tuning.rate + run * tuning.rateStep;
        this.startProcessed(context, buffer, {
            when: now,
            rate: Math.max(kind === 'card-discard' ? sound.discard.rateMin : 0.1, rate) * jitter,
            gain,
            pan: clamp(tuning.pan + run * tuning.panStep, tuning.panMin, tuning.panMax),
        });
    }

    private cardRun(kind: CardFoleyKind, now: number): number {
        if (kind === 'card-draw') {
            this.drawStreak = now - this.lastDrawAt <= sound.draw.runWindow ? (this.drawStreak + 1) % volume.runLength : 0;
            this.lastDrawAt = now;
            return this.drawStreak;
        }
        this.discardStreak = now - this.lastDiscardAt <= sound.discard.runWindow ? (this.discardStreak + 1) % volume.runLength : 0;
        this.lastDiscardAt = now;
        return this.discardStreak;
    }

    private startProcessed(
        context: AudioContext,
        buffer: AudioBuffer,
        options: { when: number; rate: number; gain: number; pan: number }
    ): AudioBufferSourceNode {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.playbackRate.value = options.rate;
        gain.gain.value = options.gain;

        const chain: AudioNode[] = [];
        let tail: AudioNode = source;
        if (typeof context.createStereoPanner === 'function') {
            const panner = context.createStereoPanner();
            panner.pan.value = options.pan;
            tail.connect(panner);
            chain.push(panner);
            tail = panner;
        }
        tail.connect(gain);
        gain.connect(context.destination);

        this.voices.set(source, gain);
        this.voiceNodes.set(source, chain);
        source.onended = () => {
            source.disconnect();
            for (const node of chain) node.disconnect();
            gain.disconnect();
            this.voices.delete(source);
            this.voiceNodes.delete(source);
        };
        source.start(options.when);
        return source;
    }

    private start(context: AudioContext, buffer: AudioBuffer, clip: Score | 'moth' | typeof dieClips[number], loopOffset?: number): AudioBufferSourceNode {
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer;
        source.loop = loopOffset !== undefined;
        source.connect(gain);
        gain.connect(context.destination);
        const now = context.currentTime;
        if (source.loop) {
            gain.gain.setValueAtTime(0, now);
            const target = clip === 'battle' && this.dieQuiet ? 0 : volume[clip];
            gain.gain.linearRampToValueAtTime(target, now + crossfade);
        } else gain.gain.value = volume[clip];
        this.voices.set(source, gain);
        source.onended = () => {
            source.disconnect();
            gain.disconnect();
            this.voices.delete(source);
        };
        source.start(now, loopOffset ?? 0);
        return source;
    }

    private silence(): void {
        this.generation++;
        this.requested = null;
        this.downbeat = null;
        this.music = null;
        for (const [source, gain] of this.voices) {
            source.onended = null;
            const chain = this.voiceNodes.get(source);
            if (chain) {
                for (const node of chain) node.disconnect();
            }
            gain.disconnect();
            try { source.stop(); } catch { /* Already stopped or not started. */ }
            source.disconnect();
        }
        this.voices.clear();
        this.voiceNodes.clear();
    }

    dispose(): void {
        this.score = null;
        this.encounter = null;
        this.silence();
        this.buffers.clear();
        this.decoded.clear();
    }
}
