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

let banjoAudio: HTMLAudioElement | null = null;
let banjoWantsPlay = false;

function getBanjoAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!banjoAudio) {
    banjoAudio = new Audio('/audio/banjo-loop.mp3');
    banjoAudio.loop = true;
    banjoAudio.volume = 0.45;
  }
  return banjoAudio;
}

/** Starts looping the banjo gameplay MP3 unless muted. */
export function startBanjoMusic(muted: boolean): void {
  if (muted) {
    stopBanjoMusic();
    return;
  }

  banjoWantsPlay = true;
  try {
    const audio = getBanjoAudio();
    if (!audio) {
      return;
    }
    audio.muted = false;
    void audio.play().catch(() => {
      // Autoplay may be blocked until first tap; retried in resumeBanjoIfNeeded().
    });
  } catch {
    // Ignore audio errors.
  }
}

/** Resumes banjo music on first user gesture if autoplay was initially blocked. */
export function resumeBanjoIfNeeded(muted: boolean): void {
  if (muted || !banjoWantsPlay) {
    return;
  }
  try {
    const audio = getBanjoAudio();
    if (audio && audio.paused) {
      void audio.play().catch(() => {});
    }
  } catch {
    // Ignore audio errors.
  }
}

/** Stops and rewinds the banjo gameplay MP3. */
export function stopBanjoMusic(): void {
  banjoWantsPlay = false;
  try {
    if (banjoAudio) {
      banjoAudio.pause();
      banjoAudio.currentTime = 0;
    }
  } catch {
    // Ignore audio errors.
  }
}
