// Synthesised sound: no audio files. A WebAudio crowd (filtered noise that
// swells on a goal), a kick thump, a pass tick and the referee's whistle.
// Everything is created lazily on the first user gesture, so the page never
// needs autoplay permission up front.
let ctx = null;
let crowdGain = null;
let crowdFilter = null;
let crowdLevel = 0.05; // baseline murmur
let cheerUntil = 0;

function ensureAudio() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  // Crowd bed: looped noise through a band-pass, quiet until a goal.
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  crowdFilter = ctx.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 700;
  crowdFilter.Q.value = 0.6;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = crowdLevel;
  noise.connect(crowdFilter).connect(crowdGain).connect(ctx.destination);
  noise.start();
  return ctx;
}

export function unlockAudio() {
  const audio = ensureAudio();
  if (audio && audio.state === 'suspended') audio.resume();
}

function tone(freq, duration, type, volume, when = 0) {
  const audio = ensureAudio();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = audio.currentTime + when;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playKick(power = 1) {
  const audio = ensureAudio();
  if (!audio) return;
  // Low thump: a sine that drops in pitch.
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(55, audio.currentTime + 0.09);
  gain.gain.setValueAtTime(0.5 * power, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.15);
}

export function playPass() {
  tone(620, 0.07, 'triangle', 0.12);
}

export function playWhistle(blasts = 1) {
  // The referee's pea whistle: two close high tones, warbling.
  const audio = ensureAudio();
  if (!audio) return;
  for (let b = 0; b < blasts; b++) {
    const start = audio.currentTime + b * 0.45;
    for (const freq of [2350, 2450]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.02);
      gain.gain.setValueAtTime(0.07, start + 0.3);
      gain.gain.linearRampToValueAtTime(0, start + 0.36);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    }
  }
}

export function playCheer() {
  const audio = ensureAudio();
  if (!audio) return;
  cheerUntil = performance.now() + 3500;
  crowdLevel = 0.5;
  if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.5, audio.currentTime + 0.1);
  // A rising "goooal" swell over the crowd noise.
  tone(392, 0.9, 'sawtooth', 0.05);
  tone(523, 0.9, 'sawtooth', 0.05, 0.15);
  tone(659, 1.1, 'sawtooth', 0.06, 0.3);
}

export function updateCrowdSound(now) {
  if (!ctx || !crowdGain) return;
  if (now > cheerUntil && crowdLevel > 0.05) {
    crowdLevel = 0.05;
    crowdGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1.5);
  }
}

export function playClick() {
  tone(880, 0.05, 'sine', 0.08);
}
