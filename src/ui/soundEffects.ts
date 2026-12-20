/**
 * Lightweight Web Audio API sound synthesizer for subtle cow pop, moo,
 * bell chime, and pour-out feedback with zero external audio asset dependencies.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }

  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }

  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }

  return sharedAudioCtx;
}

/** Plays a crisp, bubbly pop + tiny cowbell overtone when a cow is tapped. */
export function playPopSound(muted: boolean): void {
  if (muted) {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    // Ignore audio errors on locked or unsupported contexts.
  }
}

/** Plays a warm low moo + cheerful cowbell ding when clearing a stage or opening a chest. */
export function playClearChime(muted: boolean): void {
  if (muted) {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;

    // Gentle moo undertone
    const mooOsc = ctx.createOscillator();
    const mooGain = ctx.createGain();
    mooOsc.type = 'triangle';
    mooOsc.frequency.setValueAtTime(155, now);
    mooOsc.frequency.linearRampToValueAtTime(125, now + 0.24);
    mooGain.gain.setValueAtTime(0.09, now);
    mooGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    mooOsc.connect(mooGain);
    mooGain.connect(ctx.destination);
    mooOsc.start(now);
    mooOsc.stop(now + 0.27);

    // Two-note cowbell chime
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const bellOsc = ctx.createOscillator();
      const bellGain = ctx.createGain();
      const start = now + idx * 0.09;
      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(freq, start);
      bellGain.gain.setValueAtTime(0.12, start);
      bellGain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      bellOsc.connect(bellGain);
      bellGain.connect(ctx.destination);
      bellOsc.start(start);
      bellOsc.stop(start + 0.24);
    });
  } catch {
    // Ignore audio errors.
  }
}

/** Plays a descending pour-out tone on stage timeout or sudden death. */
export function playTimeoutSound(muted: boolean): void {
  if (muted) {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  } catch {
    // Ignore audio errors.
  }
}

// Upbeat G-major bluegrass banjo roll pattern (MIDI note frequencies in Hz)
// Pattern: G-B-D-G-D-B-G-D | C-E-G-C-G-E-C-G | D-F#-A-D-A-F#-D-A | G-B-D-G-E-D-B-G
const BANJO_PATTERN_HZ: readonly number[] = [
  196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 196.0, 293.66,
  261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 392.0,
  293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 293.66, 440.0,
  196.0, 246.94, 293.66, 392.0, 329.63, 293.66, 246.94, 196.0,
];

let banjoTimerId: number | null = null;
let banjoStep = 0;

function playBanjoPluck(ctx: AudioContext, freq: number, accent: boolean): void {
  const now = ctx.currentTime;

  // Triangle body + filtered sawtooth twang for authentic banjo snap
  const bodyOsc = ctx.createOscillator();
  const twangOsc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  bodyOsc.type = 'triangle';
  bodyOsc.frequency.setValueAtTime(freq, now);

  twangOsc.type = 'sawtooth';
  twangOsc.frequency.setValueAtTime(freq * 2, now);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq * 3.2, now);
  filter.Q.setValueAtTime(2.2, now);

  const peak = accent ? 0.065 : 0.042;
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

  bodyOsc.connect(gain);
  twangOsc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  bodyOsc.start(now);
  twangOsc.start(now);
  bodyOsc.stop(now + 0.17);
  twangOsc.stop(now + 0.17);
}

/** Starts looping upbeat banjo-style gameplay music unless muted. */
export function startBanjoMusic(muted: boolean): void {
  stopBanjoMusic();
  if (muted || typeof window === 'undefined') {
    return;
  }

  banjoStep = 0;
  const stepMs = 115; // ~130 BPM sixteenth/eighth bluegrass roll

  banjoTimerId = window.setInterval(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx || ctx.state !== 'running') {
        return;
      }
      const freq = BANJO_PATTERN_HZ[banjoStep % BANJO_PATTERN_HZ.length];
      const accent = banjoStep % 4 === 0;
      playBanjoPluck(ctx, freq, accent);
      banjoStep += 1;
    } catch {
      // Ignore audio errors.
    }
  }, stepMs);
}

/** Stops the looping banjo gameplay music. */
export function stopBanjoMusic(): void {
  if (banjoTimerId !== null && typeof window !== 'undefined') {
    window.clearInterval(banjoTimerId);
    banjoTimerId = null;
  }
}
