// Small synthesised sounds, so the game ships without audio files.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try {
  muted = localStorage.getItem('caribbean-trader-muted') === '1';
} catch {
  /* storage is optional */
}

export const isMuted = () => muted;

export function toggleMute(): void {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  try {
    localStorage.setItem('caribbean-trader-muted', muted ? '1' : '0');
  } catch {
    /* storage is optional */
  }
}

/** Must run from a click: browsers block audio before that. */
export function startSound(): void {
  if (ctx) return;
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  // Surf: filtered noise that swells slowly.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
    data[i] = last * 6;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.11;
  const depth = ctx.createGain();
  depth.gain.value = 0.02;
  swell.connect(depth).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  swell.start();
}

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine'): void {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + length + 0.05);
}

export const sounds = {
  coin() {
    tone(1900, 0, 0.12, 0.05, 'triangle');
    tone(2550, 0.05, 0.2, 0.04, 'triangle');
  },
  click: () => tone(420, 0, 0.05, 0.03, 'triangle'),
  bell() {
    for (const at of [0, 0.35]) {
      tone(880, at, 1.2, 0.06);
      tone(2217, at, 0.7, 0.02);
    }
  },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.5, 0.05, 'triangle'));
  },
  no: () => tone(150, 0, 0.16, 0.05, 'triangle'),
};
