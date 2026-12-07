// Synthesised sound: kick thumps, post clangs, whistles and a crowd that
// swells when the ball crosses the line. Everything is WebAudio, so the
// game ships no audio files and makes no network request.

let ctx = null;
let crowdGain = null;
let crowdLevel = 0.04;
let unlocked = false;

function ensureContext() {
  if (!unlocked) return null;
  if (ctx) return ctx;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();
  startCrowd(ctx);
  return ctx;
}

function startCrowd(audio) {
  const seconds = 2;
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.92 + white * 0.08;
    data[i] = last * 2.4;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  crowdGain = audio.createGain();
  crowdGain.gain.value = crowdLevel;
  source.connect(filter).connect(crowdGain).connect(audio.destination);
  source.start();
}

export function setCrowdEnergy(energy) {
  crowdLevel = 0.03 + Math.max(0, Math.min(1, energy)) * 0.16;
  if (ctx && crowdGain) {
    crowdGain.gain.setTargetAtTime(crowdLevel, ctx.currentTime, 0.25);
  }
}

function tone(freq, dur, type, gainValue, slideTo) {
  const audio = ensureContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
  gain.gain.setValueAtTime(gainValue, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + dur);
}

export function playKick(power) {
  tone(150 + power * 90, 0.09, 'sine', 0.22, 55);
}

export function playPost() {
  tone(1240, 0.28, 'triangle', 0.14, 1180);
  tone(1860, 0.18, 'sine', 0.07, 1790);
}

export function playWhistle(blasts) {
  const audio = ensureContext();
  if (!audio) return;
  for (let i = 0; i < blasts; i += 1) {
    const start = audio.currentTime + i * 0.24;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.18);
  }
}

export function playGoalRoar() {
  setCrowdEnergy(1);
  tone(392, 0.5, 'triangle', 0.1, 523);
  tone(523, 0.7, 'triangle', 0.08, 659);
}

export function playSave() {
  tone(220, 0.12, 'sine', 0.16, 120);
  setCrowdEnergy(0.65);
}

export function playTackle() {
  tone(110, 0.08, 'square', 0.08, 70);
}

export function unlockAudio() {
  unlocked = true;
  const audio = ensureContext();
  if (audio && audio.state === 'suspended') audio.resume();
}
