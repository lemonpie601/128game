// Web Audio API 프로시저럴 사운드 엔진 (외부 파일 불필요, 뱀서 특유의 타격감과 보석 연쇄음 구현)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.gemCombo = 0;
    this.lastGemTime = 0;
    this.lastHitTime = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.28;
    this.masterGain.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  tone(freq, endFreq, duration, type = 'triangle', volume = 0.25, delay = 0) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration = 0.08, volume = 0.15, filterFreq = 900) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  playGem() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastGemTime < 38) return;
    if (now - this.lastGemTime > 420) this.gemCombo = 0;
    else this.gemCombo = Math.min(this.gemCombo + 1, 14);
    this.lastGemTime = now;
    const scale = [523, 587, 659, 698, 784, 880, 988, 1046, 1175, 1318, 1397, 1568, 1760, 1975, 2093];
    const f = scale[this.gemCombo] || 1046;
    this.tone(f, f * 1.18, 0.075, 'sine', 0.16);
  }

  playHit(crit = false) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastHitTime < 35) return;
    this.lastHitTime = now;
    if (crit) {
      this.tone(420, 140, 0.09, 'sawtooth', 0.22);
      this.tone(880, 1320, 0.06, 'triangle', 0.15);
    } else {
      this.tone(210 + Math.random() * 45, 75, 0.06, 'square', 0.1);
    }
  }

  playWhip() {
    this.noise(0.11, 0.22, 1600);
    this.tone(360, 110, 0.1, 'sawtooth', 0.12);
  }

  playWand() {
    this.tone(720, 1120, 0.08, 'sine', 0.12);
  }

  playKnife() {
    this.noise(0.05, 0.12, 2600);
    this.tone(950, 480, 0.05, 'triangle', 0.08);
  }

  playFire() {
    this.noise(0.14, 0.22, 520);
    this.tone(180, 65, 0.16, 'sawtooth', 0.18);
  }

  playLightning() {
    this.noise(0.16, 0.28, 2200);
    this.tone(1200, 160, 0.14, 'sawtooth', 0.2);
  }

  playWater() {
    this.tone(440, 260, 0.12, 'sine', 0.14);
    this.noise(0.08, 0.1, 1400);
  }

  playPlayerHurt() {
    this.tone(150, 55, 0.18, 'sawtooth', 0.3);
    this.noise(0.12, 0.25, 400);
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.22, 'triangle', 0.26, idx * 0.07);
    });
  }

  playChest() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.25, 'triangle', 0.28, idx * 0.08);
      this.tone(n * 0.5, n * 0.5, 0.25, 'sine', 0.16, idx * 0.08);
    });
  }

  playBossWarn() {
    for (let i = 0; i < 3; i++) {
      this.tone(110, 82, 0.32, 'sawtooth', 0.32, i * 0.36);
    }
  }

  playPickup() {
    this.tone(660, 990, 0.12, 'sine', 0.22);
    this.tone(990, 1320, 0.15, 'triangle', 0.2, 0.08);
  }

  playRosary() {
    this.tone(440, 1760, 0.45, 'sine', 0.3);
    this.noise(0.35, 0.25, 2400);
  }

  playGameOver() {
    const notes = [330, 293, 261, 196];
    notes.forEach((n, i) => this.tone(n, n * 0.92, 0.35, 'sawtooth', 0.22, i * 0.18));
  }
}

export const sound = new SoundEngine();
