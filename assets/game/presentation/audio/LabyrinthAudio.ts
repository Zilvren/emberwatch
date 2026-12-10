import { assetManager, resources } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';

const files = {
    exploration: 'labyrinth-exploration.ogg',
    battle: 'labyrinth-battle.ogg',
    draw: 'draw-cards.wav',
    moth: 'ash-moth-arrival.wav',
};
type Clip = keyof typeof files;
type Score = 'exploration' | 'battle';
export type CardFoleyKind = 'card-draw' | 'card-discard' | 'card-shuffle';
const volume: Record<Clip, number> = { exploration: 0.21, battle: 0.15, draw: 0.19, moth: 0.2 };
const crossfade = 0.65;

async function loadClip(context: AudioContext, clip: Clip): Promise<AudioBuffer> {
    const [name, extension] = files[clip].split('.');
    const asset = resources.getInfoWithPath('audio/' + name);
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

export class LabyrinthAudio {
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
        if (entered && !restoring && battle.enemy === 'ash-moth') this.playCue('moth');
    }

    /**
     * Play per-card matte cardstock foley synced 1:1 with HandPresentation flight beams.
     * Returns true when owned by the decoded sample pipeline (immediate or in-flight decode).
     */
    playCardSfx(kind: CardFoleyKind, onUnavailable?: () => void): boolean {
        const context = this.audibleContext();
        if (!context || context.state !== 'running') return false;
        const cached = this.decoded.get('draw');
        if (cached) {
            this.triggerCardBuffer(context, cached, kind);
            return true;
        }
        if (this.score === null) return false;
        const generation = this.generation;
        const triggered = context.currentTime;
        void this.buffer(context, 'draw').then((loaded) => {
            if (generation !== this.generation || context.state !== 'running') return;
            if (context.currentTime - triggered < 0.22) {
                this.triggerCardBuffer(context, loaded, kind);
            }
        }).catch(() => onUnavailable?.());
        return true;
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
        for (const cue of ['moth', 'draw'] as const) {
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
            if (context.currentTime - triggered < 0.7) this.start(context, buffer, clip);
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
        if (kind === 'card-draw') {
            this.drawStreak = now - this.lastDrawAt <= 0.36 ? (this.drawStreak + 1) % 6 : 0;
            this.lastDrawAt = now;
            const step = this.drawStreak;
            this.startProcessed(context, buffer, {
                when: now,
                rate: 0.88 + step * 0.03,
                gain: volume.draw,
                pan: Math.max(-0.4, Math.min(0.34, -0.34 + step * 0.145)),
            });
            return;
        }
        if (kind === 'card-discard') {
            this.discardStreak = now - this.lastDiscardAt <= 0.3 ? (this.discardStreak + 1) % 6 : 0;
            this.lastDiscardAt = now;
            const step = this.discardStreak;
            this.startProcessed(context, buffer, {
                when: now,
                rate: Math.max(0.68, 0.80 - step * 0.025),
                gain: 0.15,
                pan: Math.min(0.42, 0.06 + step * 0.08),
                lowpassHz: 780,
            });
            return;
        }
        // Soft 3-pass right-to-left warm misty riffle synced with reshuffle light-beam streams.
        const offsets = [0, 0.048, 0.096];
        const rates = [0.84, 0.89, 0.94];
        const pans = [0.28, 0, -0.28];
        for (let i = 0; i < offsets.length; i++) {
            this.startProcessed(context, buffer, {
                when: now + offsets[i],
                rate: rates[i],
                gain: 0.125,
                pan: pans[i],
                lowpassHz: 950,
            });
        }
    }

    private startProcessed(
        context: AudioContext,
        buffer: AudioBuffer,
        options: { when: number; rate: number; gain: number; pan: number; lowpassHz?: number }
    ): AudioBufferSourceNode {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.playbackRate.value = options.rate;
        gain.gain.value = options.gain;

        const chain: AudioNode[] = [];
        let tail: AudioNode = source;
        if (options.lowpassHz) {
            const filter = context.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = options.lowpassHz;
            filter.Q.value = 0.7;
            tail.connect(filter);
            chain.push(filter);
            tail = filter;
        }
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

    private start(context: AudioContext, buffer: AudioBuffer, clip: Clip, loopOffset?: number): AudioBufferSourceNode {
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer;
        source.loop = loopOffset !== undefined;
        source.connect(gain);
        gain.connect(context.destination);
        const now = context.currentTime;
        if (source.loop) {
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(volume[clip], now + crossfade);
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
