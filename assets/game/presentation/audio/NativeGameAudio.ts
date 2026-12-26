import { Game, assetManager, game, native, resources } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import directories from '../../../config/catalogs/media-directories.json';
import sound from '../../../config/presentation/sound.json';
import type { GameAudio } from './GameAudio';
import { dieClips } from './DieRollAudio';

type SoundKind = Parameters<GameAudio['play']>[0];
type ToneKind = keyof typeof sound.tones;
type Score = 'exploration' | 'battle';
type Loop = 'campfire' | Score;

// PinK's native player is provided by JSB, where the browser Web Audio graph is unavailable.
interface NativeAudioEngine {
    preload(path: string, complete: (success: boolean) => void): void;
    play2d(path: string, loop: boolean, volume: number): number;
    stop(id: number): void;
    getCurrentTime(id: number): number;
    setCurrentTime(id: number, seconds: number): void;
    getVolume(id: number): number;
    setVolume(id: number, volume: number): void;
    setFinishCallback(id: number, complete: () => void): void;
}

function toneWave(tone: (typeof sound.tones)[ToneKind]): ArrayBuffer {
    const rate = 44100;
    const frames = Math.ceil(rate * tone.seconds);
    const buffer = new ArrayBuffer(44 + frames * 2);
    const bytes = new Uint8Array(buffer);
    const header = new DataView(buffer);
    const ascii = (offset: number, value: string) => {
        for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i);
    };
    ascii(0, 'RIFF');
    header.setUint32(4, buffer.byteLength - 8, true);
    ascii(8, 'WAVEfmt ');
    header.setUint32(16, 16, true);
    header.setUint16(20, 1, true);
    header.setUint16(22, 1, true);
    header.setUint32(24, rate, true);
    header.setUint32(28, rate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    ascii(36, 'data');
    header.setUint32(40, frames * 2, true);
    const floor = 0.0001;
    const peak = Math.max(floor, tone.peak);
    let phase = 0;
    for (let i = 0; i < frames; i++) {
        const t = i / rate;
        const frequency = tone.start * Math.pow(tone.end / tone.start, t / tone.seconds);
        phase = (phase + frequency / rate) % 1;
        const gain =
            t < tone.attack
                ? floor * Math.pow(peak / floor, t / tone.attack)
                : peak * Math.pow(floor / peak, (t - tone.attack) / (tone.seconds - tone.attack));
        const sine = Math.sin(phase * Math.PI * 2);
        let wave = sine;
        if (tone.wave === 'triangle') wave = (Math.asin(sine) * 2) / Math.PI;
        else if (tone.wave === 'square') wave = phase < 0.5 ? 1 : -1;
        else if (tone.wave === 'sawtooth') wave = phase * 2 - 1;
        header.setInt16(
            44 + i * 2,
            Math.round(Math.max(-1, Math.min(1, wave * gain)) * 32767),
            true
        );
    }
    return buffer;
}

function scoreFor(game: GameReadModel): Score | null {
    switch (game.phase) {
        case 'battle':
            return 'battle';
        case 'map':
        case 'rewards':
        case 'rest':
            return 'exploration';
        default:
            return null;
    }
}

/** Native audio uses the same recordings and authored tuning as the browser game. */
export class NativeGameAudio {
    private readonly engine = (
        globalThis as typeof globalThis & {
            jsb?: { AudioEngine?: NativeAudioEngine };
        }
    ).jsb?.AudioEngine;
    private silent = false;
    private hidden = false;
    private disposed = false;
    private camp = false;
    private score: Score | null = null;
    private encounter: GameReadModel['battle'] = null;
    private requested: Loop | null = null;
    private track: { kind: Loop; id: number } | null = null;
    private generation = 0;
    private readonly voices = new Set<number>();
    private readonly fades = new Map<number, ReturnType<typeof setInterval>>();
    private readonly preloads = new Map<string, Promise<boolean>>();
    private readonly tonePaths = new Map<ToneKind, string>();
    private dieQuiet = false;
    private readonly diePaths = new Map<number, string>();
    private readonly runs = {
        draw: { last: -Infinity, count: 0 },
        discard: { last: -Infinity, count: 0 },
    };

    readonly labyrinth = {
        update: (game: GameReadModel, restoring: boolean) => this.updateLabyrinth(game, restoring),
        playDieContact: (index: number) => {
            const path = this.diePaths.get(index);
            if (path && this.audible && this.score === 'battle' && !this.camp) {
                this.start(path, false, sound.mix[dieClips[index]]);
            }
        },
        setDieQuiet: (quiet: boolean) => {
            this.dieQuiet = quiet;
            if (this.track?.kind !== 'battle' || this.requested !== 'battle') return;
            this.fade(this.track.id, quiet ? 0 : sound.mix.battle,
                quiet ? sound.mix.dieFadeOut : sound.mix.dieFadeIn);
        },
    };

    listenForActivation(): void {
        if (!this.engine) return;
        game.on(Game.EVENT_HIDE, this.hide);
        game.on(Game.EVENT_SHOW, this.show);
        void this.preload(this.resourcePath(sound.campfire.file));
        for (const key of Object.keys(sound.files) as (keyof typeof sound.files)[]) {
            const path = this.resourcePath(sound.files[key]);
            const index = dieClips.findIndex(clip => clip === key);
            void this.preload(path).then(ready => {
                if (ready && index >= 0) this.diePaths.set(index, path);
            });
        }
        for (const kind of Object.keys(sound.tones) as ToneKind[]) {
            void this.preload(this.tonePath(kind));
        }
    }

    get muted(): boolean {
        return this.silent;
    }
    set muted(value: boolean) {
        this.silent = value;
        this.sync();
    }

    setCampAmbience(active: boolean): void {
        this.camp = active;
        this.sync();
    }

    play(kind: SoundKind): void {
        if (this.camp || !this.audible) return;
        if (kind === 'card-draw' || kind === 'card-discard') {
            const clip = kind === 'card-draw' ? 'draw' : 'discard';
            const run = this.runs[clip];
            const now = Date.now() / 1000;
            run.count =
                now - run.last <= sound[clip].runWindow ? (run.count + 1) % sound.mix.runLength : 0;
            run.last = now;
            void this.playEffect(
                this.resourcePath(sound.files[clip]),
                sound[clip].volume * Math.pow(sound.mix.runFade, run.count)
            );
        } else {
            void this.playEffect(this.tonePath(kind), 1);
        }
    }

    dispose(): void {
        this.disposed = true;
        game.off(Game.EVENT_HIDE, this.hide);
        game.off(Game.EVENT_SHOW, this.show);
        this.sync();
    }

    private get audible(): boolean {
        return !!this.engine && !this.silent && !this.hidden && !this.disposed;
    }
    private hide = () => {
        this.hidden = true;
        this.sync();
    };
    private show = () => {
        this.hidden = false;
        this.sync();
    };

    private updateLabyrinth(view: GameReadModel, restoring: boolean): void {
        this.score = scoreFor(view);
        const battle = this.score === 'battle' ? view.battle : null;
        const entered = this.encounter !== battle;
        this.encounter = battle;
        if (entered) {
            for (const run of [this.runs.draw, this.runs.discard]) {
                run.last = -Infinity;
                run.count = 0;
            }
        }
        this.sync();
        if (entered && battle && !restoring && sound.arrivals.indexOf(battle.enemy) >= 0) {
            void this.playEffect(this.resourcePath(sound.files.moth), sound.mix.moth);
        }
    }

    private resourcePath(file: string): string {
        try {
            const dot = file.lastIndexOf('.');
            const asset = resources.getInfoWithPath(directories.sound + '/' + file.slice(0, dot));
            if (!asset) return '';
            const url = assetManager.utils.getUrlWithUuid(asset.uuid, {
                isNative: true,
                nativeExt: file.slice(dot),
            });
            return native.fileUtils.fullPathForFilename(url) || url;
        } catch (error) {
            console.warn('[the end] Native audio unavailable', file, error);
            return '';
        }
    }

    private tonePath(kind: ToneKind): string {
        const cached = this.tonePaths.get(kind);
        if (cached) return cached;
        try {
            const tone = sound.tones[kind];
            const directory = native.fileUtils.getWritablePath() + 'tone-cache/';
            native.fileUtils.createDirectory(directory);
            const path =
                directory +
                [kind, tone.wave, tone.start, tone.end, tone.seconds, tone.peak, tone.attack].join(
                    '-'
                ) +
                '.wav';
            if (
                !native.fileUtils.isFileExist(path) &&
                !native.fileUtils.writeDataToFile(toneWave(tone), path)
            )
                return '';
            this.tonePaths.set(kind, path);
            return path;
        } catch (error) {
            console.warn('[the end] Native tone unavailable', error);
            return '';
        }
    }

    private preload(path: string): Promise<boolean> {
        if (!path || !this.engine) return Promise.resolve(false);
        const cached = this.preloads.get(path);
        if (cached) return cached;
        const pending = new Promise<boolean>((resolve) => {
            try {
                this.engine!.preload(path, resolve);
            } catch {
                resolve(false);
            }
        });
        this.preloads.set(path, pending);
        void pending.then((ok) => {
            if (!ok) this.preloads.delete(path);
        });
        return pending;
    }

    private sync(): void {
        const desired = this.audible ? (this.camp ? 'campfire' : this.score) : null;
        if (desired === this.requested && (desired !== null || (this.audible && !this.track)))
            return;
        this.requested = desired;
        const generation = ++this.generation;
        if (!desired) {
            for (const id of this.voices) this.stop(id);
            this.track = null;
            return;
        }
        const path = this.resourcePath(
            desired === 'campfire' ? sound.campfire.file : sound.files[desired]
        );
        void this.preload(path).then((ready) => {
            if (generation !== this.generation) return;
            if (!ready) {
                this.requested = null;
                return;
            }
            const previous = this.track;
            const id = this.start(path, true, 0);
            if (id < 0) {
                this.requested = null;
                return;
            }
            if (previous) {
                if (previous.kind !== 'campfire' && desired !== 'campfire') {
                    this.engine!.setCurrentTime(id, this.engine!.getCurrentTime(previous.id));
                }
                this.fade(previous.id, 0, sound.mix.crossfade, true);
            }
            this.track = { kind: desired, id };
            this.fade(
                id,
                desired === 'campfire' ? sound.campfire.volume :
                    desired === 'battle' && this.dieQuiet ? 0 : sound.mix[desired],
                desired === 'campfire' ? sound.campfire.fadeIn : sound.mix.crossfade
            );
        });
    }

    private async playEffect(path: string, gain: number): Promise<void> {
        const generation = this.generation;
        if (
            !(await this.preload(path)) ||
            generation !== this.generation ||
            !this.audible ||
            this.camp
        )
            return;
        this.start(path, false, gain);
    }

    private start(path: string, loop: boolean, volume: number): number {
        const id = this.engine!.play2d(path, loop, volume);
        if (id >= 0) {
            this.voices.add(id);
            if (!loop) this.engine!.setFinishCallback(id, () => this.voices.delete(id));
        }
        return id;
    }

    private fade(id: number, volume: number, seconds: number, stop = false): void {
        const previous = this.fades.get(id);
        if (previous !== undefined) clearInterval(previous);
        const start = Date.now();
        const from = this.engine!.getVolume(id);
        const timer = setInterval(() => {
            const progress = Math.min(1, (Date.now() - start) / Math.max(1, seconds * 1000));
            this.engine!.setVolume(id, from + (volume - from) * progress);
            if (progress === 1) {
                clearInterval(timer);
                this.fades.delete(id);
                if (stop) this.stop(id);
            }
        }, 30);
        this.fades.set(id, timer);
    }

    private stop(id: number): void {
        const timer = this.fades.get(id);
        if (timer !== undefined) clearInterval(timer);
        this.fades.delete(id);
        this.voices.delete(id);
        this.engine?.stop(id);
    }
}
