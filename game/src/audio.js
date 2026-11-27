// All sound is synthesised with WebAudio: a cheerful looping autumn tune plus one-shot
// effects. No audio files, no network. The context is created on the first user gesture
// (browsers block audio before one); every call is guarded so the game plays silently
// where audio is unavailable, such as a screenshot run.

/** Eighth-note melody, MIDI numbers; 0 is a rest. A bouncy folk-ish loop in C major. */
const MELODY = [
  72, 0, 76, 79, 76, 0, 72, 0,
  74, 0, 77, 76, 74, 0, 71, 0,
  72, 0, 76, 79, 81, 0, 79, 76,
  77, 76, 74, 72, 74, 0, 0, 0,
];
/** One bass note per bar (four eighth-notes), MIDI numbers. */
const BASS = [48, 55, 53, 55];
const STEP_SECONDS = 60 / 132 / 2;

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let musicTimer = null;
  let nextNoteTime = 0;
  let stepIndex = 0;
  let muted = false;
  let musicOn = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, start, duration, type, gainValue, slideTo) {
    if (!context || muted) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noiseBurst(start, duration, gainValue, lowFreq) {
    if (!context || muted) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start);
  }

  function scheduleStep(index, when) {
    const melody = MELODY[index % MELODY.length];
    if (melody) tone(midiToFreq(melody), when, STEP_SECONDS * 0.9, 'triangle', 0.11);
    if (index % 8 === 0) {
      const bass = BASS[(index / 8 | 0) % BASS.length];
      tone(midiToFreq(bass), when, STEP_SECONDS * 3.4, 'sine', 0.14);
    }
    if (index % 4 === 2) tone(midiToFreq(84), when, STEP_SECONDS * 0.4, 'sine', 0.03);
  }

  function tick() {
    if (!context || !musicOn) return;
    while (nextNoteTime < context.currentTime + 0.25) {
      scheduleStep(stepIndex, nextNoteTime);
      stepIndex += 1;
      nextNoteTime += STEP_SECONDS;
    }
  }

  return {
    /** Call from any user gesture: unlocks audio and starts the tune. */
    unlock() {
      const ctx = ensure();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!musicOn) {
        musicOn = true;
        nextNoteTime = ctx.currentTime + 0.06;
        stepIndex = 0;
        if (!musicTimer) musicTimer = setInterval(tick, 90);
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      const ctx = ensure();
      if (ctx) tone(660, ctx.currentTime, 0.07, 'square', 0.06);
    },
    jump() {
      const ctx = ensure();
      if (ctx) tone(300, ctx.currentTime, 0.16, 'sine', 0.12, 620);
    },
    slide() {
      const ctx = ensure();
      if (ctx) noiseBurst(ctx.currentTime, 0.14, 0.08, 900);
    },
    corn() {
      const ctx = ensure();
      if (!ctx) return;
      tone(880, ctx.currentTime, 0.09, 'sine', 0.1);
      tone(1318, ctx.currentTime + 0.07, 0.12, 'sine', 0.09);
    },
    feather() {
      const ctx = ensure();
      if (!ctx) return;
      [1046, 1318, 1568].forEach((freq, i) => tone(freq, ctx.currentTime + i * 0.06, 0.12, 'triangle', 0.09));
    },
    hit() {
      const ctx = ensure();
      if (!ctx) return;
      noiseBurst(ctx.currentTime, 0.22, 0.22, 500);
      tone(140, ctx.currentTime, 0.25, 'sawtooth', 0.14, 70);
    },
    caught() {
      const ctx = ensure();
      if (!ctx) return;
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, ctx.currentTime + i * 0.16, 0.18, 'triangle', 0.12));
    },
    escaped() {
      const ctx = ensure();
      if (!ctx) return;
      [523, 659, 784, 1046, 1318].forEach((freq, i) => tone(freq, ctx.currentTime + i * 0.09, 0.22, 'triangle', 0.11));
    },
  };
}
