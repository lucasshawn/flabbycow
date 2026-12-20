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

/** Plays a liquid milk "sploosh" sound when a cow is tapped. */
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

    // 1) Short filtered noise burst for the wet milk splash
    const sampleCount = Math.floor(ctx.sampleRate * 0.08);
    const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      channelData[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.08);
    filter.Q.setValueAtTime(1.8, now);

    const splashGain = ctx.createGain();
    splashGain.gain.setValueAtTime(0.28, now);
    splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    noiseSrc.connect(filter);
    filter.connect(splashGain);
    splashGain.connect(ctx.destination);
    noiseSrc.start(now);

    // 2) Bubbly liquid bloop undertone
    const osc = ctx.createOscillator();
    const bloopGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.07);

    bloopGain.gain.setValueAtTime(0.16, now);
    bloopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(bloopGain);
    bloopGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  } catch {
    // Ignore audio errors on locked or unsupported contexts.
  }
}

/** Plays an upbeat 4-note fanfare + warm moo when clearing a stage or opening a chest. */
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

    // Gentle celebratory moo
    const mooOsc = ctx.createOscillator();
    const mooGain = ctx.createGain();
    mooOsc.type = 'triangle';
    mooOsc.frequency.setValueAtTime(160, now);
    mooOsc.frequency.linearRampToValueAtTime(135, now + 0.25);
    mooGain.gain.setValueAtTime(0.08, now);
    mooGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    mooOsc.connect(mooGain);
    mooGain.connect(ctx.destination);
    mooOsc.start(now);
    mooOsc.stop(now + 0.29);

    // 4-note victory fanfare (C5 - E5 - G5 - C6)
    const fanfare = [
      { freq: 523.25, delay: 0.0, dur: 0.14 },
      { freq: 659.25, delay: 0.1, dur: 0.14 },
      { freq: 783.99, delay: 0.2, dur: 0.16 },
      { freq: 1046.5, delay: 0.32, dur: 0.38 },
    ];
    for (const note of fanfare) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.delay;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, start);
      gain.gain.setValueAtTime(0.13, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.dur + 0.02);
    }
  } catch {
    // Ignore audio errors.
  }
}

/** Plays a playful descending arcade fanfare on Time's Up or sudden death. */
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
    const notes = [
      { freq: 392.0, delay: 0.0, dur: 0.14 },
      { freq: 369.99, delay: 0.14, dur: 0.14 },
      { freq: 349.23, delay: 0.28, dur: 0.14 },
      { freq: 311.13, delay: 0.42, dur: 0.36 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.delay;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, start);
      if (note.delay > 0.4) {
        osc.frequency.linearRampToValueAtTime(note.freq * 0.92, start + note.dur);
      }
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.dur + 0.02);
    }
  } catch {
    // Ignore audio errors.
  }
}

let banjoAudio: HTMLAudioElement | null = null;
let banjoWantsPlay = false;
let fadeIntervalId: number | null = null;
const BANJO_DEFAULT_VOLUME = 0.18;

function clearFadeInterval(): void {
  if (fadeIntervalId !== null && typeof window !== 'undefined') {
    window.clearInterval(fadeIntervalId);
    fadeIntervalId = null;
  }
}

function getBanjoAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!banjoAudio) {
    banjoAudio = new Audio('/audio/banjo-loop.mp3');
    banjoAudio.loop = true;
    banjoAudio.volume = BANJO_DEFAULT_VOLUME;
  }
  return banjoAudio;
}

/** Starts looping the banjo gameplay MP3 unless muted. */
export function startBanjoMusic(muted: boolean): void {
  clearFadeInterval();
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
    audio.volume = BANJO_DEFAULT_VOLUME;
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
      audio.volume = BANJO_DEFAULT_VOLUME;
      void audio.play().catch(() => {});
    }
  } catch {
    // Ignore audio errors.
  }
}

/** Smoothly fades out the banjo music over `durationMs`, then pauses and rewinds. */
export function fadeOutBanjoMusic(durationMs = 550): void {
  banjoWantsPlay = false;
  clearFadeInterval();

  if (!banjoAudio || banjoAudio.paused || typeof window === 'undefined') {
    stopBanjoMusic();
    return;
  }

  const startVol = banjoAudio.volume;
  const steps = 12;
  const stepMs = Math.max(16, Math.round(durationMs / steps));
  let step = 0;

  fadeIntervalId = window.setInterval(() => {
    step += 1;
    if (!banjoAudio) {
      clearFadeInterval();
      return;
    }
    const ratio = Math.max(0, 1 - step / steps);
    banjoAudio.volume = startVol * ratio;
    if (step >= steps) {
      clearFadeInterval();
      banjoAudio.pause();
      banjoAudio.currentTime = 0;
      banjoAudio.volume = BANJO_DEFAULT_VOLUME;
    }
  }, stepMs);
}

/** Stops and rewinds the banjo gameplay MP3. */
export function stopBanjoMusic(): void {
  banjoWantsPlay = false;
  clearFadeInterval();
  try {
    if (banjoAudio) {
      banjoAudio.pause();
      banjoAudio.currentTime = 0;
      banjoAudio.volume = BANJO_DEFAULT_VOLUME;
    }
  } catch {
    // Ignore audio errors.
  }
}
