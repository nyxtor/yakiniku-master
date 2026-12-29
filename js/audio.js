// Web Audio API 寫實炭火烤肉 ASMR 音效引擎
// 包含：備長炭低鳴＋劈啪聲、多層次動態肉片滋滋聲、下網爆響、鐵夾翻面、刷醬蒸氣嘶聲、撒粉沙沙聲、柔和日式氛圍音樂

export class BBQAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.bgmGain = null;
    this.noiseBuffer = null;
    this.pinkNoiseBuffer = null;

    this.initialized = false;
    this.sfxEnabled = true;
    this.bgmEnabled = true;
    this.grillActive = false;

    // Continuous nodes
    this.charcoalGain = null;
    this.sizzleHighGain = null;
    this.sizzleMidGain = null;
    this.sizzleFilter = null;

    // Dynamic state updated from game loop
    this.targetSizzle = 0;
    this.currentSizzle = 0;
    this.fatRatio = 0.5;
    this.crackleTimer = 0;
    this.sputterTimer = 0;
    this.bgmTimer = 0;
    this.bgmStep = 0;
  }

  unlock() {
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1.0 : 0.0;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? 0.22 : 0.0;
      this.bgmGain.connect(this.masterGain);

      this._createNoiseBuffers();
      this._setupContinuousGrillLayers();
      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 1.0 : 0.0, this.ctx.currentTime, 0.08);
    }
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = enabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(enabled ? 0.22 : 0.0, this.ctx.currentTime, 0.15);
    }
  }

  setGrillActive(active) {
    this.grillActive = active;
    if (this.charcoalGain && this.ctx) {
      this.charcoalGain.gain.setTargetAtTime(active ? 0.16 : 0.0, this.ctx.currentTime, 0.35);
    }
    if (!active && this.sizzleHighGain && this.ctx) {
      this.targetSizzle = 0;
      this.sizzleHighGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      this.sizzleMidGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
  }

  _createNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const length = sr * 3;

    // White noise buffer
    const white = this.ctx.createBuffer(1, length, sr);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Pink noise buffer (warmer, realistic fire & steam base)
    const pink = this.ctx.createBuffer(1, length, sr);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.pinkNoiseBuffer = pink;
  }

  _setupContinuousGrillLayers() {
    // 1. Warm Binchotan charcoal low rumble
    const charcoalSrc = this.ctx.createBufferSource();
    charcoalSrc.buffer = this.pinkNoiseBuffer;
    charcoalSrc.loop = true;

    const charcoalLP = this.ctx.createBiquadFilter();
    charcoalLP.type = 'lowpass';
    charcoalLP.frequency.value = 185;
    charcoalLP.Q.value = 0.7;

    this.charcoalGain = this.ctx.createGain();
    this.charcoalGain.gain.value = 0.0;

    charcoalSrc.connect(charcoalLP);
    charcoalLP.connect(this.charcoalGain);
    this.charcoalGain.connect(this.sfxGain);
    charcoalSrc.start();

    // 2. Continuous fine high-frequency sizzle hiss (meat cooking on iron grate)
    const sizzleHiSrc = this.ctx.createBufferSource();
    sizzleHiSrc.buffer = this.noiseBuffer;
    sizzleHiSrc.loop = true;

    const sizzleHP = this.ctx.createBiquadFilter();
    sizzleHP.type = 'bandpass';
    sizzleHP.frequency.value = 5400;
    sizzleHP.Q.value = 0.65;
    this.sizzleFilter = sizzleHP;

    this.sizzleHighGain = this.ctx.createGain();
    this.sizzleHighGain.gain.value = 0.0;

    sizzleHiSrc.connect(sizzleHP);
    sizzleHP.connect(this.sizzleHighGain);
    this.sizzleHighGain.connect(this.sfxGain);
    sizzleHiSrc.start();

    // 3. Mid-high juicy frying body layer
    const sizzleMidSrc = this.ctx.createBufferSource();
    sizzleMidSrc.buffer = this.pinkNoiseBuffer;
    sizzleMidSrc.loop = true;

    const sizzleMidBP = this.ctx.createBiquadFilter();
    sizzleMidBP.type = 'bandpass';
    sizzleMidBP.frequency.value = 2400;
    sizzleMidBP.Q.value = 0.9;

    this.sizzleMidGain = this.ctx.createGain();
    this.sizzleMidGain.gain.value = 0.0;

    sizzleMidSrc.connect(sizzleMidBP);
    sizzleMidBP.connect(this.sizzleMidGain);
    this.sizzleMidGain.connect(this.sfxGain);
    sizzleMidSrc.start();
  }

  // Called every frame from game loop
  update(dt, grillStats) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    const { sizzleIntensity = 0, fatRatio = 0.5, hottestItem = 0 } = grillStats;
    this.targetSizzle = this.grillActive ? Math.min(1, sizzleIntensity) : 0;
    this.fatRatio = fatRatio;

    // Smooth sizzle envelope with subtle organic shimmer
    const shimmer = 0.92 + Math.sin(performance.now() * 0.011) * 0.06 + Math.sin(performance.now() * 0.029) * 0.04;
    this.currentSizzle += (this.targetSizzle - this.currentSizzle) * Math.min(1, dt * 6);

    if (this.sizzleHighGain && this.sizzleMidGain) {
      const now = this.ctx.currentTime;
      const hiVol = this.currentSizzle * 0.14 * shimmer;
      const midVol = this.currentSizzle * (0.09 + fatRatio * 0.07) * shimmer;
      this.sizzleHighGain.gain.setTargetAtTime(hiVol, now, 0.06);
      this.sizzleMidGain.gain.setTargetAtTime(midVol, now, 0.06);
      if (this.sizzleFilter) {
        const freq = 4600 + fatRatio * 1400 + Math.min(1, hottestItem / 110) * 900;
        this.sizzleFilter.frequency.setTargetAtTime(freq, now, 0.12);
      }
    }

    if (this.grillActive && this.sfxEnabled) {
      // Stochastic charcoal ember crackles
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this._spawnCharcoalPop();
        this.crackleTimer = 0.35 + Math.random() * 1.45;
      }

      // Stochastic realistic micro oil sputters (the secret sauce of authentic sizzle!)
      if (this.currentSizzle > 0.04) {
        this.sputterTimer -= dt * (0.6 + this.currentSizzle * 3.8 + this.fatRatio * 1.6);
        if (this.sputterTimer <= 0) {
          this._spawnOilSputter(this.currentSizzle, this.fatRatio);
          // Occasional oil drip flare onto charcoal
          if (Math.random() < 0.045 * this.fatRatio) {
            this._spawnOilDripFlare();
          }
          this.sputterTimer = 0.045 + Math.random() * 0.13;
        }
      }
    }

    // Gentle cozy Japanese izakaya ambient BGM (pentatonic warm plucks)
    if (this.bgmEnabled && this.grillActive) {
      this.bgmTimer -= dt;
      if (this.bgmTimer <= 0) {
        this._playBgmNote();
        this.bgmTimer = 1.15 + Math.random() * 1.35;
      }
    }
  }

  _spawnCharcoalPop() {
    const now = this.ctx.currentTime;
    const dur = 0.012 + Math.random() * 0.022;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 2.2;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100 + Math.random() * 2600;
    bp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    const peak = 0.045 + Math.random() * 0.075;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, offset, dur + 0.01);
  }

  _spawnOilSputter(intensity, fatRatio) {
    const now = this.ctx.currentTime;
    const dur = 0.006 + Math.random() * 0.016;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 2.4;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3800 + Math.random() * 5800;
    hp.Q.value = 1.8 + Math.random() * 2.2;

    const gain = this.ctx.createGain();
    const peak = (0.04 + Math.random() * 0.085) * (0.4 + intensity * 0.8) * (0.65 + fatRatio * 0.5);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, offset, dur + 0.01);
  }

  _spawnOilDripFlare() {
    const now = this.ctx.currentTime;
    const dur = 0.24 + Math.random() * 0.16;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + dur);
    bp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.8, dur + 0.02);
  }

  // Meat hits the hot grate or flips onto raw side! ("唰——滋滋滋!")
  playDropSizzle(fatLevel = 0.8, strength = 1.0) {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.42 + fatLevel * 0.26;

    // Main juicy contact hiss
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4600 + fatLevel * 1200, now);
    bp.frequency.exponentialRampToValueAtTime(2600, now + dur);
    bp.Q.value = 0.7;

    const gain = this.ctx.createGain();
    const peak = (0.22 + fatLevel * 0.14) * strength;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5, dur + 0.03);

    // Rapid cluster of crisp sizzling pops right after landing
    const pops = 5 + Math.floor(fatLevel * 5);
    for (let i = 0; i < pops; i++) {
      const delay = 0.015 + Math.random() * 0.26;
      const pDur = 0.008 + Math.random() * 0.014;
      const pSrc = this.ctx.createBufferSource();
      pSrc.buffer = this.noiseBuffer;
      const pBp = this.ctx.createBiquadFilter();
      pBp.type = 'bandpass';
      pBp.frequency.value = 4200 + Math.random() * 5000;
      pBp.Q.value = 2.5;
      const pGain = this.ctx.createGain();
      pGain.gain.setValueAtTime(0.0001, now + delay);
      pGain.gain.linearRampToValueAtTime((0.08 + Math.random() * 0.08) * strength, now + delay + 0.002);
      pGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + pDur);
      pSrc.connect(pBp);
      pBp.connect(pGain);
      pGain.connect(this.sfxGain);
      pSrc.start(now + delay, Math.random() * 2, pDur + 0.01);
    }
  }

  // Stainless steel yakiniku tongs click
  playTongsClick() {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const freqs = [2450, 3890];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f + Math.random() * 140, now + idx * 0.012);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + idx * 0.012 + 0.045);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.012);
      g.gain.linearRampToValueAtTime(0.075, now + idx * 0.012 + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.012 + 0.055);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.012);
      osc.stop(now + idx * 0.012 + 0.06);
    });
  }

  // Wet sauce brush stroke + caramelizing hiss when on hot grill
  playBrushSauce(onGrill = true) {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;

    // Soft wet brush swish
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, now);
    bp.frequency.linearRampToValueAtTime(1650, now + 0.09);
    bp.frequency.linearRampToValueAtTime(800, now + 0.19);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5, 0.23);

    // Subtle sauce steam sizzle on hot meat
    if (onGrill) {
      const sSrc = this.ctx.createBufferSource();
      sSrc.buffer = this.noiseBuffer;
      const sBp = this.ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.frequency.value = 4800;
      sBp.Q.value = 0.9;
      const sG = this.ctx.createGain();
      sG.gain.setValueAtTime(0.0001, now + 0.04);
      sG.gain.linearRampToValueAtTime(0.11, now + 0.08);
      sG.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      sSrc.connect(sBp);
      sBp.connect(sG);
      sG.connect(this.sfxGain);
      sSrc.start(now + 0.04, Math.random() * 1.5, 0.33);
    }
  }

  // Salt / Shichimi spice shaker rattle
  playShakeSpice() {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const pulses = [0, 0.06, 0.12];
    pulses.forEach((t) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5400 + Math.random() * 1600;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.linearRampToValueAtTime(0.12, now + t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.048);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxGain);
      src.start(now + t, Math.random() * 2, 0.055);
    });
  }

  // Fresh lemon juice spritz
  playLemonSqueeze() {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6200, now);
    bp.frequency.exponentialRampToValueAtTime(3600, now + 0.16);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5, 0.2);

    // Bright juicy drop sparkle
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.11);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, now + 0.04);
    og.gain.linearRampToValueAtTime(0.06, now + 0.055);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now + 0.04);
    osc.stop(now + 0.13);
  }

  // Ceramic dish clink
  playPlateClink() {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    [1380, 2760].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.1 : 0.045, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  // Customer arrival warm wooden izakaya bell
  playCustomerArrive() {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  // Serve dish result chord
  playServeResult(score) {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    let notes;
    if (score >= 88) {
      notes = [523.25, 659.25, 783.99, 1046.5]; // Bright celebratory pentatonic/major
    } else if (score >= 65) {
      notes = [440, 587.33, 783.99];
    } else {
      notes = [311.13, 277.18]; // Gentle disappointed tone
    }

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = score >= 65 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + idx * 0.075;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  // Trash / snack eat sound
  playTrashOrEat(isEat = false) {
    this.unlock();
    if (!this.initialized || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    if (isEat) {
      // Cozy crunch/munch
      [0, 0.1].forEach((d) => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 + d * 3000;
        bp.Q.value = 1.8;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + d);
        g.gain.linearRampToValueAtTime(0.14, now + d + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.08);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain);
        src.start(now + d, Math.random() * 2, 0.09);
      });
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }

  // Soft warm Japanese Yo-scale / Pentatonic koto-style chill background plucks
  _playBgmNote() {
    if (!this.ctx || !this.bgmGain) return;
    // D major / Japanese Yo pentatonic (D, E, G, A, B) across warm mid octaves
    const scale = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
    const pattern = [0, 2, 3, 5, 4, 2, 1, 3, 5, 6, 4, 2];
    const idx = pattern[this.bgmStep % pattern.length];
    this.bgmStep++;

    const freq = scale[idx] * (Math.random() < 0.2 ? 0.5 : 1);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 1.4);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    osc.start(now);
    osc.stop(now + 1.65);
  }
}
