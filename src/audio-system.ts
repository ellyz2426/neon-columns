// Audio system for Neon Columns VR
import { createSystem } from '@iwsdk/core';
import { state, on } from './game-system';

type BufMap = Record<string, AudioBuffer>;

function tone(ctx: AudioContext, freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, freqEnd?: number): AudioBuffer {
  const sr = ctx.sampleRate, len = Math.floor(sr * dur), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / sr, frac = i / len, f = freqEnd ? freq + (freqEnd - freq) * frac : freq;
    const env = Math.exp(-frac * 4) * vol;
    let s = 0;
    if (type === 'sine') s = Math.sin(2 * Math.PI * f * t);
    else if (type === 'square') s = Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1;
    else if (type === 'triangle') s = 2 * Math.abs(2 * (f * t % 1) - 1) - 1;
    else s = 2 * (f * t % 1) - 1;
    d[i] = s * env;
  }
  return buf;
}

function melody(ctx: AudioContext, notes: number[], nd: number, type: OscillatorType = 'sine', vol = 0.12): AudioBuffer {
  const sr = ctx.sampleRate, total = Math.floor(sr * nd * notes.length), buf = ctx.createBuffer(1, total, sr), d = buf.getChannelData(0);
  for (let n = 0; n < notes.length; n++) {
    const off = Math.floor(n * nd * sr), nl = Math.floor(nd * sr);
    for (let i = 0; i < nl; i++) {
      const t = i / sr, env = Math.exp(-(i / nl) * 3) * vol;
      d[off + i] = Math.sin(2 * Math.PI * notes[n] * t) * env;
    }
  }
  return buf;
}

export class AudioSystem extends createSystem({}) {
  private ctx: AudioContext | null = null;
  private bufs: BufMap = {};
  private gain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicOsc: OscillatorNode | null = null;
  private musicPlaying = false;
  private pv = 0;

  init() {
    const initAudio = () => {
      if (this.ctx) return;
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain(); this.gain.gain.value = 0.5; this.gain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.08; this.musicGain.connect(this.ctx.destination);
      this.genBufs();
    };
    window.addEventListener('click', initAudio, { once: false });
    window.addEventListener('keydown', initAudio, { once: false });

    on('piece_move', () => this.sfx('move'));
    on('piece_rotate', () => this.sfx('rotate'));
    on('piece_lock', () => this.sfx('lock'));
    on('hard_drop', () => this.sfx('drop'));
    on('match_found', (_c: unknown, ch: unknown) => { this.sfx((ch as number) >= 3 ? 'chain_big' : (ch as number) >= 2 ? 'chain' : 'match'); });
    on('gems_cleared', () => this.sfx('clear'));
    on('gravity_tick', () => this.sfx('gravity'));
    on('level_up', () => this.sfx('levelup'));
    on('game_over', () => this.sfx('gameover'));
    on('game_start', () => { this.sfx('start'); this.startMusic(); });
    on('magic_clear', () => this.sfx('magic'));
    on('achievement_unlocked', () => this.sfx('achievement'));
    on('pause', () => this.stopMusic());
    on('unpause', () => this.startMusic());
  }

  private genBufs(): void {
    if (!this.ctx) return; const c = this.ctx;
    this.bufs.move = tone(c, 440, 0.06, 'sine', 0.08);
    this.bufs.rotate = tone(c, 660, 0.08, 'triangle', 0.1);
    this.bufs.lock = tone(c, 220, 0.12, 'square', 0.08);
    this.bufs.drop = tone(c, 150, 0.15, 'sawtooth', 0.12);
    this.bufs.match = tone(c, 880, 0.2, 'sine', 0.12);
    this.bufs.chain = melody(c, [660, 880], 0.1, 'sine', 0.14);
    this.bufs.chain_big = melody(c, [660, 880, 1100, 1320], 0.08, 'sine', 0.16);
    this.bufs.clear = tone(c, 523, 0.15, 'triangle', 0.1);
    this.bufs.gravity = tone(c, 200, 0.05, 'sine', 0.04);
    this.bufs.levelup = melody(c, [523, 659, 784, 1047], 0.12, 'sine', 0.15);
    this.bufs.gameover = melody(c, [440, 392, 349, 330], 0.2, 'sine', 0.15);
    this.bufs.start = melody(c, [330, 440, 523, 660], 0.1, 'triangle', 0.12);
    this.bufs.magic = melody(c, [880, 1100, 1320, 1760], 0.08, 'sine', 0.18);
    this.bufs.achievement = melody(c, [523, 659, 784, 1047, 1320], 0.1, 'triangle', 0.14);
  }

  private sfx(name: string): void {
    if (!this.ctx || !this.gain || !state.soundEnabled) return;
    const buf = this.bufs[name]; if (!buf) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    this.pv = (this.pv + 1) % 4;
    src.playbackRate.value = [1.0, 1.02, 0.98, 1.04][this.pv];
    src.connect(this.gain); src.start();
  }

  private startMusic(): void {
    if (!this.ctx || !this.musicGain || !state.musicEnabled || this.musicPlaying) return;
    this.musicPlaying = true;
    const osc = this.ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 55;
    const g = this.ctx.createGain(); g.gain.value = 0.04; osc.connect(g); g.connect(this.musicGain); osc.start();
    this.musicOsc = osc;
    const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.5;
    const g2 = this.ctx.createGain(); g2.gain.value = 0.025; o2.connect(g2); g2.connect(this.musicGain); o2.start();
  }

  private stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicOsc) { try { this.musicOsc.stop(); } catch { /* */ } this.musicOsc = null; }
  }

  update() {
    if (this.gain) this.gain.gain.value = state.soundEnabled ? 0.5 : 0;
    if (this.musicGain) this.musicGain.gain.value = state.musicEnabled ? 0.08 : 0;
    if (!state.playing && this.musicPlaying) this.stopMusic();
  }
}
