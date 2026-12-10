import { loadCampfireLoop } from './CampfireLoop';
import { LabyrinthAudio } from './LabyrinthAudio';

export class GameAudio {
    private silent = false;
    private atCamp = false;
    private context: AudioContext | null = null;
    private effects: GainNode | null = null;
    private noiseBuffer: AudioBuffer | null = null;
    private fireBuffer: AudioBuffer | null = null;
    private loadingFire = false;
    private fire: AudioBufferSourceNode | null = null;
    private fireGain: GainNode | null = null;
    private readonly activationEvents = ['pointerdown', 'pointerup', 'keydown', 'click'];
    readonly labyrinth = new LabyrinthAudio(() =>
        this.silent || (typeof document !== 'undefined' && document.hidden) ? null : this.audioContext()
    );

    listenForActivation(): void {
        if (typeof window === 'undefined') return;
        for (const event of this.activationEvents) window.addEventListener(event, this.unlock, true);
        document.addEventListener('visibilitychange', this.syncCamp);
        window.addEventListener('pageshow', this.syncCamp);
    }

    get muted(): boolean { return this.silent; }
    set muted(value: boolean) {
        this.silent = value;
        this.syncCamp();
    }

    setCampAmbience(active: boolean): void {
        if (this.atCamp === active) return;
        this.atCamp = active;
        if (this.effects) this.effects.gain.value = active ? 0 : 1;
        this.syncCamp();
    }

    private audioContext(): AudioContext | null {
        if (!this.context && typeof AudioContext !== 'undefined') {
            try {
                this.context = new AudioContext();
                this.context.onstatechange = () => {
                    this.syncFire();
                    this.labyrinth.sync();
                };
            } catch { /* A device without audio can still play the game. */ }
        }
        return this.context;
    }

    private unlock = (): void => {
        if (this.silent || (typeof document !== 'undefined' && document.hidden)) return;
        const ctx = this.audioContext();
        if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
        if (this.atCamp) this.syncFire();
        this.labyrinth.sync();
    };

    private syncCamp = (): void => {
        if ((this.atCamp || this.labyrinth.active) && !this.silent && (typeof document === 'undefined' || !document.hidden)) this.unlock();
        else {
            this.syncFire();
            this.labyrinth.sync();
        }
    };

    private async prepareFire(ctx: AudioContext): Promise<void> {
        this.loadingFire = true;
        try {
            const buffer = await loadCampfireLoop(ctx);
            if (this.context !== ctx) return;
            this.fireBuffer = buffer;
            this.syncFire();
        } catch (error) {
            console.warn('[the end] Campfire audio unavailable', error);
        } finally {
            this.loadingFire = false;
        }
    }

    private syncFire = (): void => {
        const audible = this.atCamp && !this.silent && (typeof document === 'undefined' || !document.hidden);
        const ctx = audible ? this.audioContext() : null;
        if (!ctx || ctx.state === 'closed') {
            if (this.fire) {
                this.fire.stop();
                this.fire.disconnect();
                this.fireGain?.disconnect();
                this.fire = null;
                this.fireGain = null;
            }
            return;
        }
        if (this.fire) return;
        if (!this.fireBuffer) {
            if (!this.loadingFire) void this.prepareFire(ctx);
            return;
        }
        // A suspended audio clock holds the loop and its fade at the start until playback is allowed.
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = this.fireBuffer;
        source.loop = true;
        source.connect(gain);
        gain.connect(ctx.destination);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.021, ctx.currentTime + 2);
        this.fire = source;
        this.fireGain = gain;
        source.start();
    };

    play(
        kind:
            | 'tap'
            | 'attack'
            | 'block'
            | 'heal'
            | 'loot'
            | 'enemy'
            | 'card-draw'
            | 'card-discard'
            | 'card-shuffle'
    ): void {
        if (this.atCamp || this.muted || typeof AudioContext === 'undefined') return;
        try {
            const ctx = this.audioContext();
            if (!ctx) return;
            if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
            if (!this.effects) {
                this.effects = ctx.createGain();
                this.effects.connect(ctx.destination);
            }
            if (kind === 'card-draw' || kind === 'card-discard' || kind === 'card-shuffle') {
                if (this.labyrinth.playCardSfx(kind, () => this.playPaperSound(ctx, kind))) return;
                this.playPaperSound(ctx, kind);
                return;
            }
            const osc = ctx.createOscillator(),
                gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(this.effects);
            const values = {
                tap: [440, 320, 0.055],
                attack: [180, 55, 0.14],
                block: [620, 220, 0.13],
                heal: [520, 880, 0.22],
                loot: [660, 1050, 0.14],
                enemy: [105, 42, 0.22],
            }[kind];
            osc.type = kind === 'attack' || kind === 'enemy' ? 'triangle' : 'sine';
            const now = ctx.currentTime;
            osc.frequency.setValueAtTime(values[0], now);
            osc.frequency.exponentialRampToValueAtTime(values[1], now + values[2]);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.055, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + values[2]);
            osc.start(now);
            osc.stop(now + values[2] + 0.01);
        } catch {
            /* Browser audio restrictions must never block a game action. */
        }
    }

    private playPaperSound(
        ctx: AudioContext,
        kind: 'card-draw' | 'card-discard' | 'card-shuffle'
    ): void {
        if (!this.effects) return;
        if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
            // Warm pink-shaped fallback noise (used only if draw-cards.wav is unavailable).
            const length = Math.max(1, Math.floor(ctx.sampleRate * 0.18));
            const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0;
            for (let i = 0; i < length; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.99765 * b0 + white * 0.099046;
                b1 = 0.963 * b1 + white * 0.2965164;
                b2 = 0.57 * b2 + white * 1.0526913;
                data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.22));
            }
            this.noiseBuffer = buffer;
        }
        const now = ctx.currentTime;
        const burst = (offset: number, startHz: number, endHz: number, duration: number, peak: number) => {
            const source = ctx.createBufferSource();
            source.buffer = this.noiseBuffer;
            const band = ctx.createBiquadFilter();
            band.type = 'bandpass';
            band.Q.value = 0.8;
            band.frequency.setValueAtTime(startHz, now + offset);
            band.frequency.exponentialRampToValueAtTime(endHz, now + offset + duration);
            const smooth = ctx.createBiquadFilter();
            smooth.type = 'lowpass';
            smooth.frequency.value = 1050;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(peak, now + offset + Math.min(0.026, duration * 0.34));
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
            source.connect(band);
            band.connect(smooth);
            smooth.connect(gain);
            gain.connect(this.effects!);
            source.start(now + offset);
            source.stop(now + offset + duration + 0.015);
        };
        if (kind === 'card-draw') {
            burst(0, 260, 620, 0.13, 0.065);
        } else if (kind === 'card-discard') {
            burst(0, 560, 240, 0.105, 0.048);
        } else {
            burst(0, 340, 660, 0.068, 0.042);
            burst(0.048, 380, 720, 0.068, 0.042);
            burst(0.096, 420, 780, 0.072, 0.042);
        }
    }
    dispose(): void {
        this.labyrinth.dispose();
        this.setCampAmbience(false);
        if (typeof window !== 'undefined') {
            for (const event of this.activationEvents) window.removeEventListener(event, this.unlock, true);
            document.removeEventListener('visibilitychange', this.syncCamp);
            window.removeEventListener('pageshow', this.syncCamp);
        }
        this.effects?.disconnect();
        this.effects = null;
        if (this.context) {
            this.context.onstatechange = null;
            void this.context.close().catch(() => {});
            this.context = null;
        }
        this.fireBuffer = null;
        this.noiseBuffer = null;
    }
}
