/* Taiko Web Audio Engine — Crisp Don/Ka Drums, Hardware-Clock Synth Songs & Local MP3 Beat Detector */

const TAIKO_MUSIC_KEY = 'taiko_music_on_v1';
const TAIKO_SFX_KEY = 'taiko_sfx_on_v1';

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

class TaikoAudio {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuf = null;

    this.musicEnabled = localStorage.getItem(TAIKO_MUSIC_KEY) !== '0';
    this.sfxEnabled = localStorage.getItem(TAIKO_SFX_KEY) !== '0';
    this.unlocked = false;

    // Active Song Playback State
    this.isPlaying = false;
    this.songStartTime = 0;
    this.activeSong = null;
    this.customSource = null;
    this.schedTimer = null;
    this.nextStepIdx = 0;

    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else {
        if (this.isPlaying && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      }
    });
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.55 : 0;
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.95 : 0;
      this.sfxGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.14);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!this.unlocked) {
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        this.unlocked = true;
      } catch (_) {}
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem(TAIKO_MUSIC_KEY, this.musicEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.55 : 0, ctx.currentTime, 0.03);
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    try { localStorage.setItem(TAIKO_SFX_KEY, this.sfxEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.95 : 0, ctx.currentTime, 0.02);
    }
    if (this.sfxEnabled) {
      this.unlock();
      this.playDon(false);
    }
    return this.sfxEnabled;
  }

  /* ==================== Crisp Taiko Drum SFX ==================== */

  playDon(big = false) {
    if (!this.sfxEnabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Deep resonant Taiko drumhead boom
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 168 : 158, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + (big ? 0.19 : 0.14));
    gain.gain.setValueAtTime(big ? 0.72 : 0.58, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.21 : 0.16));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.23);

    // Warm overtone punch
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(240, t);
    o2.frequency.exponentialRampToValueAtTime(92, t + 0.06);
    g2.gain.setValueAtTime(big ? 0.34 : 0.24, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    o2.connect(g2);
    g2.connect(this.sfxGain);
    o2.start(t);
    o2.stop(t + 0.09);

    // Subtle stick-on-skin attack snap
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 650;
      f.Q.value = 1.4;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.18, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      n.connect(f);
      f.connect(gn);
      gn.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.04);
    }
  }

  playKa(big = false) {
    if (!this.sfxEnabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Crisp wooden rim clack (high woody tone)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(big ? 1140 : 1240, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.055);
    gain.gain.setValueAtTime(big ? 0.44 : 0.34, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);

    // High rim crack transient
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2400;
      f.Q.value = 2.6;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(big ? 0.52 : 0.4, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      n.connect(f);
      f.connect(gn);
      gn.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.05);
    }
  }

  playClearFanfare() {
    if (!this.sfxEnabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((hz, i) => {
      const t = ctx.currentTime + i * 0.08;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.35);
    });
  }

  /* ==================== Exact Hardware-Clock Song Playback ==================== */

  startBuiltInSong(song) {
    this.stopSong();
    this.unlock();
    const ctx = this.ensureCtx();
    if (!ctx) return;

    this.activeSong = song;
    this.songStartTime = ctx.currentTime + 0.06;
    this.nextStepIdx = 0;
    this.isPlaying = true;

    this.schedTimer = setInterval(() => this.scheduleBuiltInAhead(), 35);
    this.scheduleBuiltInAhead();
  }

  startCustomBufferSong(audioBuffer, leadInSec = 2.0) {
    this.stopSong();
    this.unlock();
    const ctx = this.ensureCtx();
    if (!ctx) return;

    this.activeSong = { isCustom: true, leadIn: leadInSec };
    this.songStartTime = ctx.currentTime + 0.06;
    this.isPlaying = true;

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(this.musicGain);
    src.start(this.songStartTime + leadInSec);
    this.customSource = src;
  }

  stopSong() {
    this.isPlaying = false;
    this.activeSong = null;
    if (this.schedTimer) {
      clearInterval(this.schedTimer);
      this.schedTimer = null;
    }
    if (this.customSource) {
      try { this.customSource.stop(); } catch (_) {}
      this.customSource.disconnect();
      this.customSource = null;
    }
  }

  getSongTime() {
    if (!this.ctx || !this.isPlaying) return 0;
    return this.ctx.currentTime - this.songStartTime;
  }

  scheduleBuiltInAhead() {
    if (!this.isPlaying || !this.activeSong || this.activeSong.isCustom || !this.ctx) return;
    const song = this.activeSong;
    const stepSec = (60 / song.bpm) / 2; // 8th-note steps (8 per bar)
    const totalSteps = song.melody.length * 8;
    const lookahead = 0.22;

    while (this.nextStepIdx < totalSteps) {
      const noteTime = this.songStartTime + song.leadIn + this.nextStepIdx * stepSec;
      if (noteTime > this.ctx.currentTime + lookahead) break;
      this.playSongStep(song, this.nextStepIdx, noteTime, stepSec);
      this.nextStepIdx++;
    }
  }

  playMusicTone(freq, t, dur, { type = 'sine', vol = 0.14, attack = 0.01, slideTo = null } = {}) {
    if (!this.ctx || !this.musicGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  playMusicNoise(t, dur, vol, hpFreq) {
    if (!this.ctx || !this.noiseBuf || !this.musicGain) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hpFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  playSongStep(song, stepIdx, t, stepSec) {
    const bar = Math.floor(stepIdx / 8);
    const sub = stepIdx % 8;
    const melMidi = song.melody[bar][sub];
    const bassMidi = song.bass[bar];
    const isGoGo = song.goGoRanges.some(([s, e]) => bar >= s && bar < e);

    // Backing Kick on beats 1 & 3 (sub 0 & 4)
    if (sub === 0 || sub === 4) {
      this.playMusicTone(135, t, 0.13, { type: 'sine', vol: isGoGo ? 0.34 : 0.25, attack: 0.004, slideTo: 42 });
    }
    // Backing Snare/Clap on beats 2 & 4 (sub 2 & 6)
    if (sub === 2 || sub === 6) {
      this.playMusicNoise(t, 0.085, isGoGo ? 0.16 : 0.11, 1800);
    }
    // Hi-hat pulse
    if (sub % 2 === 1 || isGoGo) {
      this.playMusicNoise(t, 0.03, isGoGo ? 0.07 : 0.045, 6500);
    }

    // Bassline
    if (song.style === 'matsuri') {
      if (sub === 0 || sub === 3 || sub === 6) {
        this.playMusicTone(midiToHz(bassMidi), t, stepSec * 1.4, { type: 'triangle', vol: 0.22, attack: 0.01 });
      }
    } else {
      // Driving octave bass for Neon & Oni
      const oct = sub % 2 === 1 ? 12 : 0;
      this.playMusicTone(midiToHz(bassMidi + oct), t, stepSec * 0.9, {
        type: song.style === 'oni' ? 'sawtooth' : 'triangle',
        vol: song.style === 'oni' ? 0.16 : 0.2,
        attack: 0.008
      });
    }

    // Harmony pad on bar downbeat
    if (sub === 0) {
      const chordIntervals = song.style === 'oni' ? [12, 15, 19] : [12, 19, 24];
      for (const iv of chordIntervals) {
        this.playMusicTone(midiToHz(bassMidi + iv), t, stepSec * 7.5, {
          type: 'sine',
          vol: isGoGo ? 0.075 : 0.05,
          attack: 0.08
        });
      }
    }

    // Lead Melody Instrument
    if (melMidi > 0) {
      if (song.style === 'matsuri') {
        // Shamisen pluck + Shinobue flute shimmer
        this.playMusicTone(midiToHz(melMidi), t, stepSec * 1.1, { type: 'triangle', vol: 0.24, attack: 0.006 });
        this.playMusicTone(midiToHz(melMidi), t, stepSec * 1.5, { type: 'sine', vol: isGoGo ? 0.14 : 0.09, attack: 0.03 });
      } else if (song.style === 'neon') {
        this.playMusicTone(midiToHz(melMidi), t, stepSec * 1.2, { type: 'square', vol: 0.11, attack: 0.008 });
        this.playMusicTone(midiToHz(melMidi + 12), t, stepSec * 0.7, { type: 'sine', vol: 0.08, attack: 0.01 });
      } else {
        // Aggressive crimson rock-synth lead
        this.playMusicTone(midiToHz(melMidi), t, stepSec * 1.15, { type: 'sawtooth', vol: 0.13, attack: 0.006 });
        this.playMusicTone(midiToHz(melMidi - 12), t, stepSec * 0.85, { type: 'square', vol: 0.07, attack: 0.006 });
      }
    }
  }

  /* ==================== Custom Local MP3 Decoder & Auto-Chart Beat Detector ==================== */

  async decodeAudioFile(file) {
    this.unlock();
    const ctx = this.ensureCtx();
    if (!ctx) throw new Error('Web Audio 不可用');
    const arrayBuf = await file.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuf);
  }

  generateChartFromBuffer(audioBuffer, diff = 'normal', leadInSec = 2.0) {
    const sr = audioBuffer.sampleRate;
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const winSize = Math.floor(sr * 0.025); // 25ms energy windows
    const numWins = Math.floor(ch0.length / winSize);

    const energies = new Float32Array(numWins);
    const zcr = new Float32Array(numWins); // zero-crossing rate estimates brightness (ka vs don)

    for (let w = 0; w < numWins; w++) {
      let sumSq = 0;
      let crossings = 0;
      let prev = 0;
      const offset = w * winSize;
      for (let i = 0; i < winSize; i++) {
        const idx = offset + i;
        const sample = ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx];
        sumSq += sample * sample;
        if (i > 0 && ((sample >= 0 && prev < 0) || (sample < 0 && prev >= 0))) crossings++;
        prev = sample;
      }
      energies[w] = Math.sqrt(sumSq / winSize);
      zcr[w] = crossings / winSize;
    }

    // Sensitivity & minimum spacing per difficulty
    const cfg = {
      easy:   { minGap: 0.44, ratio: 1.52 },
      normal: { minGap: 0.29, ratio: 1.38 },
      hard:   { minGap: 0.19, ratio: 1.26 },
      oni:    { minGap: 0.13, ratio: 1.18 }
    }[diff] || { minGap: 0.29, ratio: 1.38 };

    // Calculate global mean energy to detect loudest chorus (Go-Go Time)
    let globalSum = 0;
    for (let w = 0; w < numWins; w++) globalSum += energies[w];
    const globalAvg = globalSum / Math.max(1, numWins);

    const notes = [];
    let id = 1;
    let lastNoteTime = -1;
    const halfLocal = 20; // ~0.5s each side

    for (let w = 2; w < numWins - 2; w++) {
      const e = energies[w];
      if (e < globalAvg * 0.45) continue;
      // Local peak check
      if (e < energies[w - 1] || e < energies[w + 1]) continue;

      let localSum = 0;
      let cnt = 0;
      const a = Math.max(0, w - halfLocal);
      const b = Math.min(numWins - 1, w + halfLocal);
      for (let k = a; k <= b; k++) {
        localSum += energies[k];
        cnt++;
      }
      const localAvg = localSum / Math.max(1, cnt);

      const tSec = w * 0.025;
      if (e > localAvg * cfg.ratio && tSec - lastNoteTime >= cfg.minGap) {
        lastNoteTime = tSec;
        const isBright = zcr[w] > 0.11;
        const isHuge = e > localAvg * (cfg.ratio + 0.45) && e > globalAvg * 1.45;
        let type = isBright ? 'ka' : 'don';
        if (isHuge) type = isBright ? 'bigKa' : 'bigDon';

        notes.push({
          id: id++,
          type,
          time: leadInSec + tSec,
          judged: false
        });
      }
    }

    // Find energetic 12-second window for Go-Go Time
    const goGoWindows = [];
    const blockWins = Math.floor(12 / 0.025);
    if (numWins > blockWins * 1.5) {
      let bestStart = 0;
      let bestSum = -1;
      let curSum = 0;
      for (let w = 0; w < numWins; w++) {
        curSum += energies[w];
        if (w >= blockWins) curSum -= energies[w - blockWins];
        if (w >= blockWins && curSum > bestSum) {
          bestSum = curSum;
          bestStart = w - blockWins;
        }
      }
      goGoWindows.push({
        start: leadInSec + bestStart * 0.025,
        end: leadInSec + (bestStart + blockWins) * 0.025
      });
    }

    return {
      notes,
      duration: leadInSec + audioBuffer.duration + 1.5,
      goGoWindows
    };
  }
}

window.TaikoAudio = TaikoAudio;
