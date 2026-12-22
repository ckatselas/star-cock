// Tiny Web Audio chiptune engine: square/triangle/saw oscillators + noise.
import { onAudioGesture, playThroughSilentSwitch, setSoundWanted } from './silentSwitch.js';

let ctx = null;
let master = null;
let muted = false;
let noiseBuf = null;

export function initAudio() {
  playThroughSilentSwitch();
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.22;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // 8-bit style stepped noise
    let v = 0;
    for (let i = 0; i < d.length; i++) {
      if (i % 4 === 0) v = Math.random() * 2 - 1;
      d[i] = v;
    }
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
onAudioGesture(() => initAudio());

export function setMuted(m) {
  muted = m;
  setSoundWanted(!m);
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.22, ctx.currentTime, 0.02);
}
export const isMuted = () => muted;

// Silence everything when the app is backgrounded; pick back up on return.
export function suspendAudio() {
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}
export function resumeAudio() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

function tone(freq, dur, { type = 'square', vol = 0.4, slide = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function noise(dur, { vol = 0.4, delay = 0, freq = 1500, q = 0.7 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.03);
}

export const sfx = {
  flap() {
    noise(0.07, { vol: 0.35, freq: 2500 });
    tone(260, 0.07, { slide: 520, vol: 0.18 });
  },
  empty() { tone(110, 0.12, { vol: 0.25 }); },
  cluck() {
    tone(900, 0.04, { vol: 0.2, slide: 600 });
    tone(1100, 0.05, { vol: 0.2, slide: 700, delay: 0.07 });
  },
  warn() { tone(1400, 0.05, { vol: 0.15 }); tone(1400, 0.05, { vol: 0.15, delay: 0.08 }); },
  launch() {
    tone(180, 1.4, { slide: 2400, vol: 0.3 });
    tone(90, 1.4, { type: 'sawtooth', slide: 1200, vol: 0.15 });
    noise(1.2, { vol: 0.35, freq: 3000 });
  },
  twinkle() {
    [96, 91, 96, 100].forEach((m, i) => tone(midi(m), 0.08, { type: 'triangle', delay: i * 0.07, vol: 0.25 }));
  },
  boing(v = 1) { tone(140, 0.28, { type: 'triangle', slide: 620, vol: 0.5 * v }); },
  land() {
    [72, 76, 79, 84, 79, 84].forEach((m, i) => tone(midi(m), 0.11, { delay: 0.25 + i * 0.08, vol: 0.28 }));
  },
  crash() {
    noise(0.6, { vol: 0.7, freq: 900 });
    tone(420, 0.7, { type: 'sawtooth', slide: 35, vol: 0.3 });
  },
  start() {
    [60, 64, 67, 72].forEach((m, i) => tone(midi(m), 0.09, { delay: i * 0.06, vol: 0.25 }));
  },
  ready() { tone(midi(79), 0.08, { vol: 0.2 }); },
  gameover() {
    [67, 66, 65, 64, 60].forEach((m, i) => tone(midi(m), i === 4 ? 0.6 : 0.22, { type: 'square', delay: i * 0.24, vol: 0.28 }));
    [43, 42, 41, 40, 36].forEach((m, i) => tone(midi(m), i === 4 ? 0.6 : 0.22, { type: 'triangle', delay: i * 0.24, vol: 0.4 }));
  },
  hiscore() {
    [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => tone(midi(m), 0.08, { delay: 1.4 + i * 0.06, vol: 0.22 }));
  },
};

// --- Original music (both tunes composed for this game) ---
const TITLE = {
  step: 0.16,
  lead: [
    72, null, 76, 79, 81, 79, 76, null, 74, null, 77, 81, 79, 77, 74, null,
    72, null, 76, 79, 84, 83, 81, 79, 77, 76, 74, 71, 72, null, 67, null,
  ],
  roots: [48, 45, 50, 43, 48, 41, 43, 48],
  leadVol: 0.13,
  style: 'drive',
};

// "Rooster Polka": an original oom-pah tune in F for gameplay
const POLKA = {
  step: 0.14,
  lead: [
    72, 69, 65, 69, 70, 74, 72, null, 70, 67, 64, 67, 69, 72, 70, null,
    69, 72, 77, 76, 74, 72, 70, 69, 67, 70, 69, 67, 65, null, 60, null,
  ],
  roots: [41, 46, 48, 41, 41, 46, 48, 41],
  chords: { 41: [65, 69, 72], 46: [65, 70, 74], 48: [64, 67, 72] },
  leadVol: 0.07,
  style: 'polka',
};

let musicTimer = null;
let nextTime = 0;
let step = 0;
let song = null;
let tempo = 1;

function playStep(sg, s, delay) {
  const lead = sg.lead[s];
  if (lead) tone(midi(lead), sg.step * tempo * 0.85, { vol: sg.leadVol, delay });
  const root = sg.roots[Math.floor(s / 4)];
  if (sg.style === 'polka') {
    const beat = s % 4;
    if (beat === 0) tone(midi(root - 12), sg.step * tempo * 0.9, { type: 'triangle', vol: 0.3, delay });
    else if (beat === 2) tone(midi(root - 5), sg.step * tempo * 0.9, { type: 'triangle', vol: 0.3, delay });
    else {
      sg.chords[root].forEach((m) => tone(midi(m - 12), 0.05, { vol: 0.03, delay }));
      noise(0.025, { vol: 0.07, freq: 4500, delay });
    }
  } else {
    tone(midi(s % 2 ? root + 12 : root), sg.step * 0.8, { type: 'triangle', vol: 0.35, delay });
    if (s % 4 === 2) noise(0.04, { vol: 0.12, freq: 6000, delay });
  }
}

function startSong(sg) {
  if (!ctx) return;
  if (musicTimer && song === sg) return;
  stopSong();
  song = sg;
  nextTime = ctx.currentTime + 0.05;
  step = 0;
  musicTimer = setInterval(() => {
    while (nextTime < ctx.currentTime + 0.25) {
      playStep(song, step % 32, nextTime - ctx.currentTime);
      nextTime += song.step * tempo;
      step++;
    }
  }, 50);
}

function stopSong() {
  clearInterval(musicTimer);
  musicTimer = null;
  song = null;
}

export const music = {
  start() { startSong(TITLE); },
  startGame(level = 1) {
    tempo = Math.max(0.7, 1 - (level - 1) * 0.03); // speeds up as levels climb
    startSong(POLKA);
  },
  stop: stopSong,
  get playing() { return !!musicTimer; },
};
