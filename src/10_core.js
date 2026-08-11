// ============================================================
//  甲殻機動隊 STAND ALONE CRAB
//  水産公安9課 / SHELL-BORNE TACTICAL DIVISION
// ============================================================
'use strict';
const T = THREE;
const PI = Math.PI, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };

// ------------------------------------------------------------
//  INPUT
// ------------------------------------------------------------
const Input = {
  keys: Object.create(null),
  pressed: Object.create(null),
  mouseDX: 0, mouseDY: 0,
  mouseDown: false, mouseClicked: false,
  mouseRDown: false, mouseRClicked: false,
  locked: false,
  anyKey: false,
  down(code) { return !!this.keys[code]; },
  hit(code) { return !!this.pressed[code]; },
  endFrame() { this.pressed = Object.create(null); this.mouseDX = 0; this.mouseDY = 0; this.mouseClicked = false; this.mouseRClicked = false; this.anyKey = false; },
  init(canvas) {
    addEventListener('keydown', e => {
      if (e.repeat) { this.keys[e.code] = true; return; }
      this.keys[e.code] = true; this.pressed[e.code] = true; this.anyKey = true;
      if (['Space', 'KeyE', 'KeyQ', 'KeyR', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = Object.create(null); this.mouseDown = false; this.mouseRDown = false; });
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) { this.mouseDown = true; this.mouseClicked = true; }
      if (e.button === 2) { this.mouseRDown = true; this.mouseRClicked = true; e.preventDefault(); }
    });
    addEventListener('mouseup', e => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.mouseRDown = false;
    });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (this.locked) { this.mouseDX += e.movementX || 0; this.mouseDY += e.movementY || 0; }
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      document.body.classList.toggle('locked', this.locked);
    });
    this.canvas = canvas;
  },
  requestLock() { if (!this.locked && this.canvas && this.canvas.requestPointerLock) { try { this.canvas.requestPointerLock(); } catch (e) { } } },
  exitLock() { if (this.locked && document.exitPointerLock) document.exitPointerLock(); }
};

// ------------------------------------------------------------
//  AUDIO  (fully procedural — no external assets)
// ------------------------------------------------------------
const Audio2 = {
  ctx: null, master: null, musicGain: null, sfxGain: null,
  started: false, mode: 'none', nextStep: 0, step: 0, bpm: 84,
  intensity: 0, targetIntensity: 0, muted: false,
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.0; this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.55; this.sfxGain.connect(this.master);
    // noise buffer
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // drone
    this.droneGain = this.ctx.createGain(); this.droneGain.gain.value = 0; this.droneGain.connect(this.musicGain);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 3;
    lp.connect(this.droneGain); this.droneFilter = lp;
    [55, 55.4, 82.5, 110].forEach((f, i) => {
      const o = this.ctx.createOscillator(); o.type = i === 3 ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      const g = this.ctx.createGain(); g.gain.value = i === 3 ? 0.10 : 0.16;
      o.connect(g); g.connect(lp); o.start();
    });
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lg = this.ctx.createGain(); lg.gain.value = 160;
    lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.started = true;
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  setMode(m) {
    this.mode = m;
    const t = { none: 0, calm: 0.30, stealth: 0.34, combat: 0.55, boss: 0.62, climax: 0.42, credits: 0.35 }[m] ?? 0.3;
    this.targetIntensity = t;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(m === 'none' ? 0 : 0.5, this.ctx.currentTime, 1.2);
    if (this.droneGain) this.droneGain.gain.setTargetAtTime(m === 'none' ? 0 : (m === 'climax' ? 0.5 : 0.34), this.ctx.currentTime, 1.5);
  },
  blip(freq, dur, type, vol, slide) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, f0, f1, vol, q) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q || 1.2;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(this.sfxGain); s.start(t); s.stop(t + dur + 0.02);
  },
  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'swipe': this.noise(0.16, 2600, 420, 0.30, 0.8); break;
      case 'hit': this.noise(0.14, 900, 120, 0.42, 1.4); this.blip(150, 0.12, 'square', 0.22, 60); break;
      case 'shot': this.blip(880, 0.09, 'sawtooth', 0.12, 220); break;
      case 'hurt': this.noise(0.30, 500, 90, 0.40, 0.7); this.blip(90, 0.28, 'sine', 0.28, 45); break;
      case 'camo': this.blip(300, 0.5, 'sine', 0.16, 1800); this.noise(0.5, 400, 4000, 0.10, 2); break;
      case 'camoff': this.blip(1800, 0.4, 'sine', 0.14, 260); break;
      case 'hackstart': this.blip(420, 0.07, 'square', 0.12); break;
      case 'hacktick': this.blip(1200 + Math.random() * 400, 0.03, 'square', 0.07); break;
      case 'hackdone': [523, 659, 880].forEach((f, i) => setTimeout(() => this.blip(f, 0.14, 'triangle', 0.18), i * 70)); break;
      case 'molt': this.noise(1.4, 3000, 60, 0.5, 0.6); this.blip(220, 1.2, 'sawtooth', 0.3, 30); break;
      case 'dodge': this.noise(0.22, 1600, 300, 0.18, 1.0); break;
      case 'cav': this.noise(0.09, 5200, 900, 0.30, 1.6); this.blip(520, 0.16, 'sine', 0.24, 90); break;
      case 'cavhit': this.noise(0.26, 1800, 160, 0.34, 0.9); this.blip(180, 0.2, 'sine', 0.22, 55); break;
      case 'dry': this.blip(190, 0.07, 'square', 0.07, 120); break;
      case 'ui': this.blip(1400, 0.025, 'square', 0.05); break;
      case 'alert': [660, 0, 660].forEach((f, i) => f && setTimeout(() => this.blip(f, 0.12, 'square', 0.16), i * 130)); break;
      case 'die': this.noise(1.0, 1200, 50, 0.5, 0.6); this.blip(110, 1.0, 'sawtooth', 0.3, 28); break;
      case 'big': this.noise(2.0, 200, 40, 0.5, 0.5); this.blip(55, 2.0, 'sine', 0.4, 40); break;
    }
  },
  // sequencer
  tick() {
    if (!this.ctx || this.mode === 'none' || this.muted) return;
    const t = this.ctx.currentTime;
    if (this.nextStep === 0) this.nextStep = t + 0.2;
    const spb = 60 / this.bpm / 2;
    while (this.nextStep < t + 0.25) {
      this.schedule(this.step, this.nextStep);
      this.step = (this.step + 1) % 32;
      this.nextStep += spb;
    }
  },
  schedule(s, when) {
    const M = this.mode;
    const root = M === 'climax' ? 41.2 : 55;
    const scale = [0, 3, 5, 7, 10];
    const g = this.musicGain;
    const kickOn = (M === 'combat' || M === 'boss') ? (s % 4 === 0) : (s % 8 === 0);
    if (kickOn) {
      const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(110, when); o.frequency.exponentialRampToValueAtTime(38, when + 0.16);
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.0001, when); gg.gain.exponentialRampToValueAtTime(M === 'boss' ? 0.7 : 0.5, when + 0.006);
      gg.gain.exponentialRampToValueAtTime(0.0001, when + 0.28);
      o.connect(gg); gg.connect(g); o.start(when); o.stop(when + 0.3);
    }
    if ((M === 'combat' || M === 'boss') && (s % 8 === 4 || s % 16 === 14)) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
      const gg = this.ctx.createGain(); gg.gain.setValueAtTime(0.18, when); gg.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      src.connect(hp); hp.connect(gg); gg.connect(g); src.start(when); src.stop(when + 0.14);
    }
    // bass pulse
    if (M !== 'climax' && s % 2 === 0) {
      const n = scale[(Math.floor(s / 4) % 5)];
      const f = root * Math.pow(2, n / 12);
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(M === 'combat' || M === 'boss' ? 900 : 400, when);
      lp.frequency.exponentialRampToValueAtTime(180, when + 0.22);
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.0001, when); gg.gain.exponentialRampToValueAtTime(M === 'stealth' ? 0.10 : 0.19, when + 0.01);
      gg.gain.exponentialRampToValueAtTime(0.0001, when + 0.26);
      o.connect(lp); lp.connect(gg); gg.connect(g); o.start(when); o.stop(when + 0.3);
    }
    // choir-ish pad chord every bar
    if (s % 16 === 0) {
      const chord = M === 'climax' ? [0, 7, 12, 15] : (M === 'boss' ? [0, 3, 7, 14] : [0, 3, 7, 10]);
      chord.forEach((n, i) => {
        const o = this.ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine';
        o.frequency.value = root * 4 * Math.pow(2, n / 12);
        const gg = this.ctx.createGain();
        gg.gain.setValueAtTime(0.0001, when); gg.gain.linearRampToValueAtTime(0.05, when + 0.6);
        gg.gain.linearRampToValueAtTime(0.0001, when + 3.2);
        const dl = this.ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 1400;
        o.connect(dl); dl.connect(gg); gg.connect(g); o.start(when); o.stop(when + 3.3);
      });
    }
    // lonely melody for climax / calm
    if ((M === 'climax' || M === 'calm' || M === 'credits') && s % 8 === 2) {
      const seq = [12, 15, 19, 15, 22, 19, 15, 12];
      const n = seq[Math.floor(s / 8) % 8];
      const o = this.ctx.createOscillator(); o.type = 'triangle';
      o.frequency.value = root * 2 * Math.pow(2, n / 12);
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.0001, when); gg.gain.exponentialRampToValueAtTime(0.12, when + 0.03);
      gg.gain.exponentialRampToValueAtTime(0.0001, when + 1.2);
      o.connect(gg); gg.connect(g); o.start(when); o.stop(when + 1.3);
    }
  }
};
