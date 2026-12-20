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

/** Plays a bubbly cartoon water "sploosh" sound when a cow is tapped. */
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

    // 1) Cartoon water droplet / bubble pitch bounce
    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = 'sine';
    dropOsc.frequency.setValueAtTime(210, now);
    dropOsc.frequency.exponentialRampToValueAtTime(740, now + 0.045);
    dropOsc.frequency.exponentialRampToValueAtTime(420, now + 0.085);
    dropOsc.frequency.exponentialRampToValueAtTime(940, now + 0.13);

    dropGain.gain.setValueAtTime(0.001, now);
    dropGain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    dropOsc.connect(dropGain);
    dropGain.connect(ctx.destination);
    dropOsc.start(now);
    dropOsc.stop(now + 0.145);

    // 2) Soft resonant water splash shimmer
    const sampleCount = Math.floor(ctx.sampleRate * 0.11);
    const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.8);
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.11);
    filter.Q.setValueAtTime(3.2, now);

    const splashGain = ctx.createGain();
    splashGain.gain.setValueAtTime(0.14, now);
    splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    noiseSrc.connect(filter);
    filter.connect(splashGain);
    splashGain.connect(ctx.destination);
    noiseSrc.start(now);
  } catch {
    // Ignore audio errors on locked or unsupported contexts.
  }
}

/** Plays a quick rising sparkle drumroll while a Barn Chest is cracking open. */
export function playChestDrumroll(muted: boolean): void {
  if (muted) {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const steps = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    steps.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.095;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  } catch {
    // Ignore audio errors.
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
let targetBanjoVolume = 0.18;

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
    banjoAudio.volume = targetBanjoVolume;
  }
  return banjoAudio;
}

/** Starts or updates the looping banjo MP3 at the requested volume unless muted. */
export function startBanjoMusic(muted: boolean, volume = 0.18): void {
  clearFadeInterval();
  targetBanjoVolume = Math.max(0, Math.min(1, volume));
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
    audio.volume = targetBanjoVolume;
    audio.muted = false;
    if (audio.paused) {
      void audio.play().catch(() => {
        // Autoplay may be blocked until first tap; retried in resumeBanjoIfNeeded().
      });
    }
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
      audio.volume = targetBanjoVolume;
      void audio.play().catch(() => {});
    }
  } catch {
    // Ignore audio errors.
  }
}

/** Smoothly fades out the banjo music over `durationMs`, then pauses. */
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
      banjoAudio.volume = targetBanjoVolume;
    }
  }, stepMs);
}

/** Stops the banjo gameplay MP3. */
export function stopBanjoMusic(): void {
  banjoWantsPlay = false;
  clearFadeInterval();
  try {
    if (banjoAudio) {
      banjoAudio.pause();
      banjoAudio.volume = targetBanjoVolume;
    }
  } catch {
    // Ignore audio errors.
  }
}
