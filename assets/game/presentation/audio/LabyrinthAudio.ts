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
const volume: Record<Clip, number> = { exploration: 0.21, battle: 0.15, draw: 0.23, moth: 0.2 };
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
    if (game.scenario.labyrinth) {
        switch (game.phase) {
            case 'battle': return 'battle';
            case 'map':
            case 'rest':
            case 'rewards': return 'exploration';
        }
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
    private dealtTurn = 0;
    private readonly buffers = new Map<Clip, Promise<AudioBuffer>>();
    private readonly voices = new Map<AudioBufferSourceNode, GainNode>();

    constructor(private readonly audibleContext: () => AudioContext | null) {}

    get active(): boolean { return this.score !== null; }

    update(game: GameReadModel, restoring: boolean): void {
        this.score = scoreFor(game);
        const battle = this.score === 'battle' ? game.battle : null;
        const entered = battle !== this.encounter;
        if (entered) this.dealtTurn = 0;
        this.encounter = battle;
        this.sync();
        if (!battle) return;
        if (entered && !restoring && battle.enemy === 'ash-moth') this.playCue('moth');
        if (!battle.discovery && battle.hand.length && this.dealtTurn !== battle.turn) {
            this.dealtTurn = battle.turn;
            if (!restoring) this.playCue('draw');
        }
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

    private playCue(clip: 'draw' | 'moth'): void {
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
        const pending = loadClip(context, clip).catch((error) => {
            this.buffers.delete(clip);
            throw error;
        });
        this.buffers.set(clip, pending);
        return pending;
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
            gain.disconnect();
            source.stop();
            source.disconnect();
        }
        this.voices.clear();
    }

    dispose(): void {
        this.score = null;
        this.encounter = null;
        this.silence();
        this.buffers.clear();
    }
}
