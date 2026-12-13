// Procedural WebAudio: every sound is synthesised in code — chimes for the
// bell, splashes for the flood, thuds for anchor chains. No audio files.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** One enveloped oscillator note with an optional pitch glide. */
function tone({ freq, end, type = 'sine', seconds = 0.18, gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), start + seconds);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

/** Filtered noise burst — splashes, impacts, crumbling pews. */
function noise({ seconds = 0.2, gain = 0.1, delay = 0, lowpass = 900 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

/** A struck bell: inharmonic partials over a deep fundamental. */
function bell(freq = 392, seconds = 1.4, gain = 0.16) {
  for (const [ratio, level] of [[1, 1], [2.02, 0.55], [2.74, 0.32], [3.76, 0.18], [5.4, 0.08]]) {
    tone({ freq: freq * ratio, type: 'sine', seconds: seconds * (1 / ratio ** 0.4), gain: gain * level });
  }
}

export const sfx = {
  select() { tone({ freq: 660, end: 880, seconds: 0.09, gain: 0.06 }); },
  cursor() { tone({ freq: 440, seconds: 0.04, gain: 0.025, type: 'triangle' }); },
  move() { noise({ seconds: 0.28, gain: 0.07, lowpass: 700 }); tone({ freq: 180, end: 120, seconds: 0.2, gain: 0.04 }); },
  splash() { noise({ seconds: 0.4, gain: 0.1, lowpass: 1100 }); },
  swing() { noise({ seconds: 0.14, gain: 0.08, lowpass: 2600 }); tone({ freq: 520, end: 190, seconds: 0.14, gain: 0.05, type: 'sawtooth' }); },
  bow() { tone({ freq: 900, end: 240, seconds: 0.16, gain: 0.07, type: 'triangle' }); noise({ seconds: 0.1, gain: 0.04, lowpass: 3200 }); },
  hit() { noise({ seconds: 0.22, gain: 0.16, lowpass: 500 }); tone({ freq: 110, end: 55, seconds: 0.25, gain: 0.14 }); },
  miss() { noise({ seconds: 0.18, gain: 0.05, lowpass: 1800 }); },
  death() { tone({ freq: 320, end: 60, seconds: 0.7, gain: 0.12, type: 'triangle' }); noise({ seconds: 0.6, gain: 0.08, lowpass: 600, delay: 0.05 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ freq: f, seconds: 0.35, gain: 0.08, delay: i * 0.09 })); },
  chime() { bell(587, 1.1, 0.13); bell(880, 0.8, 0.07); },
  bulwark() { tone({ freq: 196, end: 147, seconds: 0.4, gain: 0.12, type: 'square' }); noise({ seconds: 0.15, gain: 0.05, lowpass: 900 }); },
  dash() { noise({ seconds: 0.3, gain: 0.09, lowpass: 1500 }); tone({ freq: 300, end: 700, seconds: 0.22, gain: 0.05 }); },
  turnPlayer() { bell(440, 0.7, 0.09); },
  turnEnemy() { tone({ freq: 147, end: 98, seconds: 0.6, gain: 0.11, type: 'triangle' }); noise({ seconds: 0.5, gain: 0.05, lowpass: 500 }); },
  ringBell() { bell(262, 2.6, 0.2); bell(392, 2.2, 0.12); },
  victory() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => bell(f, 1.6, 0.13), i * 220)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, seconds: 0.8, gain: 0.1, delay: i * 0.3, type: 'triangle' })); },
  ui() { tone({ freq: 740, seconds: 0.06, gain: 0.05, type: 'triangle' }); },
  denied() { tone({ freq: 160, end: 120, seconds: 0.16, gain: 0.08, type: 'square' }); },
};
