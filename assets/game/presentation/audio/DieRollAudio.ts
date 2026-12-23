/** In contact order. The animation owns the clock, both backends own their mix. */
export const dieClips = ['dieStrike', 'dieBounce', 'dieTap', 'dieSettle'] as const;

export interface DieRollAudio {
    playDieContact(index: number): void;
    setDieQuiet(quiet: boolean): void;
}
