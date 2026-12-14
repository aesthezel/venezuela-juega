let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx) {
        try {
            sharedAudioCtx = new Ctor();
        } catch {
            return null;
        }
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
}

function playTone(
    ctx: AudioContext,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0
) {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
}

/**
 * Golpe cristalino que sube de tono con cada click hacia la apertura.
 */
export function playCrackHit(step: number, totalSteps: number, muted: boolean): void {
    if (muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const progress = totalSteps > 0 ? Math.min(1, step / totalSteps) : 0.5;
    const baseFreq = 240 + progress * 340;
    playTone(ctx, baseFreq, baseFreq * 1.45, 0.13, 'triangle', 0.14);
    playTone(ctx, baseFreq * 2, baseFreq * 1.2, 0.08, 'sine', 0.08, 0.02);
}

/**
 * Explosión y acorde brillante al revelar la carátula 3D.
 */
export function playRevealFanfare(muted: boolean): void {
    if (muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
        playTone(ctx, freq, freq * 1.02, 0.35, 'triangle', 0.12, idx * 0.06);
    });
}

/**
 * Sonido mecánico suave de bisagra al abrir la carcasa del videojuego.
 */
export function playCaseOpen(muted: boolean): void {
    if (muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 160, 420, 0.28, 'sine', 0.13);
    playTone(ctx, 640, 880, 0.18, 'triangle', 0.09, 0.12);
}

/**
 * Destello ascendente al extraer el disco y revelar el serial KEY.
 */
export function playDiscExtract(muted: boolean): void {
    if (muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
        playTone(ctx, freq, freq * 1.01, 0.42, 'sine', 0.11, idx * 0.055);
    });
}
