// ============================================================
//  HUD / COMMS / CINEMATIC UI
// ============================================================
const $ = (id) => document.getElementById(id);
const PORTRAITS = {
  major: { c: '#2ad4ff', svg: '<ellipse cx="32" cy="34" rx="20" ry="13"/><rect x="10" y="20" width="8" height="3"/><rect x="46" y="20" width="8" height="3"/><circle cx="25" cy="22" r="4" class="e"/><circle cx="39" cy="22" r="4" class="e"/><path d="M6 34 L18 30 M58 34 L46 30 M8 42 L20 37 M56 42 L44 37"/><rect x="24" y="30" width="16" height="3" class="e"/>' },
  lobster: { c: '#ff5a3c', svg: '<ellipse cx="32" cy="36" rx="13" ry="18"/><path d="M12 26 L22 32 M52 26 L42 32"/><ellipse cx="10" cy="22" rx="7" ry="5"/><ellipse cx="54" cy="22" rx="7" ry="5"/><circle cx="28" cy="24" r="3" class="e"/><circle cx="36" cy="24" r="3" class="e"/><path d="M32 14 L26 4 M32 14 L38 4"/>' },
  hermit: { c: '#9dff5a', svg: '<circle cx="38" cy="32" r="17"/><circle cx="38" cy="32" r="11"/><circle cx="38" cy="32" r="5"/><ellipse cx="18" cy="40" rx="10" ry="7"/><circle cx="14" cy="36" r="2.5" class="e"/><circle cx="21" cy="36" r="2.5" class="e"/><path d="M8 46 L16 44 M10 52 L18 47"/>' },
  barnacle: { c: '#ffb020', svg: '<path d="M14 52 L32 12 L50 52 Z"/><path d="M20 44 L32 24 L44 44"/><rect x="26" y="46" width="12" height="3" class="e"/><path d="M6 54 H58"/>' },
  tachikoma: { c: '#7dffcf', svg: '<ellipse cx="32" cy="28" rx="18" ry="13"/><circle cx="25" cy="26" r="5" class="e"/><circle cx="39" cy="26" r="5" class="e"/><path d="M14 36 L4 54 M50 36 L60 54 M22 40 L16 56 M42 40 L48 56"/><path d="M20 16 L14 6 M44 16 L50 6"/>' },
  sys: { c: '#8b5cff', svg: '<rect x="12" y="16" width="40" height="32" rx="3"/><path d="M18 26 H46 M18 34 H40 M18 42 H34"/>' },
};
function portraitSVG(key) {
  const p = PORTRAITS[key] || PORTRAITS.sys;
  return `<svg viewBox="0 0 64 64" style="--pc:${p.c}"><g class="pg">${p.svg}</g></svg>`;
}

// ============================================================
//  TACTICAL RADAR
//  Sideways travel at 26 CRAB/s makes spatial awareness impossible
//  without one. Up = the direction the Major is facing.
// ============================================================
const Radar = {
  cv: null, ctx: null, R: 60, sweep: 0, t: 0, dpr: 1,
  init() {
    this.cv = $('radar');
    if (!this.cv) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = 184 * this.dpr; this.cv.height = 184 * this.dpr;
    this.ctx = this.cv.getContext('2d');
    this.size = 184;
  },
  // world delta -> radar pixel (screen-right of the camera is world -rightVec)
  proj(dx, dz, yaw, s) {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const lr = dx * c - dz * sn;      // component along the crab's right
    const lf = dx * sn + dz * c;      // component along facing
    return [-lr * s, -lf * s];
  },
  draw(dt) {
    if (!this.ctx) return;
    const g = this.ctx, S = this.size, dpr = this.dpr;
    const cx = S / 2, cy = S / 2, rad = S / 2 - 3;
    const scale = rad / this.R;
    const yaw = P.yaw;
    this.t += dt; this.sweep = (this.sweep + dt * 1.15) % TAU;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, S, S);

    // --- housing ---
    g.save();
    g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.clip();
    g.fillStyle = 'rgba(3,12,20,0.82)'; g.fillRect(0, 0, S, S);

    // --- static geometry (walls, crates, stalls, buildings) ---
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    g.setTransform(-scale * c * dpr, -scale * sn * dpr, scale * sn * dpr, -scale * c * dpr, cx * dpr, cy * dpr);
    g.fillStyle = 'rgba(64,150,190,0.30)';
    g.strokeStyle = 'rgba(120,215,255,0.42)';
    g.lineWidth = 0.35;
    const R2 = (this.R + 14) * (this.R + 14);
    const cols = World.colliders;
    for (let i = 0; i < cols.length; i++) {
      const o = cols[i];
      const dx = o.x - P.pos.x, dz = o.z - P.pos.z;
      if (dx * dx + dz * dz > R2) continue;
      g.fillRect(dx - o.hx, dz - o.hz, o.hx * 2, o.hz * 2);
      g.strokeRect(dx - o.hx, dz - o.hz, o.hx * 2, o.hz * 2);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // --- range rings ---
    g.strokeStyle = 'rgba(42,212,255,0.20)'; g.lineWidth = 1;
    for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(cx, cy, rad * i / 3, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(cx, cy - rad); g.lineTo(cx, cy + rad);
    g.moveTo(cx - rad, cy); g.lineTo(cx + rad, cy); g.stroke();

    // --- sweep ---
    const sg = g.createConicGradient ? g.createConicGradient(this.sweep - PI / 2, cx, cy) : null;
    if (sg) {
      sg.addColorStop(0, 'rgba(42,212,255,0.28)');
      sg.addColorStop(0.14, 'rgba(42,212,255,0.0)');
      sg.addColorStop(1, 'rgba(42,212,255,0.0)');
      g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.fill();
    }

    const dot = (wx, wz, r, fill, stroke) => {
      const [x, y] = this.proj(wx - P.pos.x, wz - P.pos.z, yaw, scale);
      const d2 = x * x + y * y;
      if (d2 > rad * rad) return false;
      g.beginPath(); g.arc(cx + x, cy + y, r, 0, TAU);
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.2; g.stroke(); }
      return true;
    };

    // --- the citizenry, all walking right ---
    g.globalAlpha = 0.55;
    for (const cr of Crowd.list) dot(cr.pos.x, cr.pos.z, 1.5, 'rgba(190,150,110,0.9)');
    g.globalAlpha = 1;

    // --- neutral hack targets ---
    for (const h of Hackables.list) {
      if (h.enemy || h.done) continue;
      const [x, y] = this.proj(h.pos.x - P.pos.x, h.pos.z - P.pos.z, yaw, scale);
      if (x * x + y * y > rad * rad) continue;
      g.save(); g.translate(cx + x, cy + y); g.rotate(this.t * 1.6);
      g.strokeStyle = '#39ff9e'; g.lineWidth = 1.4; g.strokeRect(-3, -3, 6, 6); g.restore();
    }

    // --- hostiles ---
    for (const e of Enemies.list) {
      if (e.dead) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
      const dist = Math.hypot(dx, dz);
      if (e.ghost && dist > 26) continue;
      if (e.ghost && Math.sin(this.t * 9 + e.home.x) < -0.35) continue;   // unstable contact
      const hot = e.state === 'combat' || e.state === 'alert';
      const col = e.stun > 0 ? '#2ad4ff' : (e.ghost ? '#b08bff' : (hot ? '#ff3050' : '#c04a58'));
      const [x, y] = this.proj(dx, dz, yaw, scale);
      if (x * x + y * y > rad * rad) continue;
      if (hot) {
        g.beginPath(); g.arc(cx + x, cy + y, 4 + Math.sin(this.t * 6) * 2.2, 0, TAU);
        g.strokeStyle = 'rgba(255,48,80,0.55)'; g.lineWidth = 1; g.stroke();
      }
      // little wedge showing which way it is looking
      g.save(); g.translate(cx + x, cy + y); g.rotate(-(e.yaw - yaw));
      g.beginPath(); g.moveTo(0, -4.6); g.lineTo(3.4, 3.2); g.lineTo(-3.4, 3.2); g.closePath();
      g.fillStyle = col; g.fill(); g.restore();
    }

    // --- molted shell (小ネタ: it stays on the radar, still tagged as you) ---
    if (Level.moltedShell) {
      const sh = Level.moltedShell;
      const [x, y] = this.proj(sh.position.x - P.pos.x, sh.position.z - P.pos.z, yaw, scale);
      if (x * x + y * y <= rad * rad) {
        g.strokeStyle = 'rgba(255,184,48,0.75)'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(cx + x, cy + y, 3.6, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(cx + x - 5, cy + y - 5); g.lineTo(cx + x + 5, cy + y + 5); g.stroke();
      }
    }

    // --- objective: always shown, pinned to the rim when out of range ---
    const m = Level.marker;
    if (m) {
      let [x, y] = this.proj(m.x - P.pos.x, m.z - P.pos.z, yaw, scale);
      const d = Math.hypot(x, y);
      const off = d > rad - 8;
      if (off) { const k = (rad - 8) / d; x *= k; y *= k; }
      g.save(); g.translate(cx + x, cy + y); g.rotate(PI / 4);
      g.fillStyle = off ? '#7fe4ff' : '#2ad4ff';
      g.fillRect(-4, -4, 8, 8);
      g.restore();
      g.strokeStyle = 'rgba(42,212,255,0.8)'; g.lineWidth = 1;
      g.beginPath(); g.arc(cx + x, cy + y, 7 + (Math.sin(this.t * 4) + 1) * 2, 0, TAU); g.stroke();
    }
    g.restore();

    // --- the Major, always centred, always pointing up ---
    g.save(); g.translate(cx, cy);
    // velocity vector — the sideways rocket sled
    const sv = P.side, fv2 = P.fwd;
    if (Math.abs(sv) + Math.abs(fv2) > 0.6) {
      const vx = -sv * 1.05, vy = -fv2 * 2.4;
      g.strokeStyle = 'rgba(255,184,48,0.9)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(clamp(vx, -rad + 6, rad - 6), clamp(vy, -rad + 6, rad - 6)); g.stroke();
    }
    g.beginPath(); g.moveTo(0, -6.5); g.lineTo(5, 5); g.lineTo(0, 2.4); g.lineTo(-5, 5); g.closePath();
    g.fillStyle = P.camo ? 'rgba(190,240,255,0.45)' : '#eafcff'; g.fill();
    g.restore();

    // --- housing ring ---
    g.strokeStyle = 'rgba(42,212,255,0.55)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(95,208,238,0.9)'; g.font = '8px ui-monospace,monospace'; g.textAlign = 'center';
    g.fillText('FWD', cx, 11);
  }
};

const UI = {
  commsQueue: [], commsActive: null, typeT: 0,
  subT: 0, warnT: 0, bigT: 0, killT: 0, hitT: 0, detT: 0, notifT: 0,
  init() {
    this.hud = $('hud'); this.hp = $('hpFill'); this.shell = $('shellFill'); this.camo = $('camoFill');
    this.velNum = $('velNum'); this.velBar = $('velBar'); this.obj = $('objText');
    this.pres = $('presFill');
    this.comEl = $('comms'); this.comName = $('comName'); this.comText = $('comText'); this.comPort = $('comPort');
    this.subEl = $('subs'); this.warnEl = $('warn'); this.bigEl = $('bigtext');
    this.flashEl = $('flash'); this.hackEl = $('hackring'); this.hackFill = $('hackFill');
    this.hackLabel = $('hackLabel'); this.killEl = $('killfeed'); this.hitEl = $('hitmark');
    this.fadeEl = $('fade'); this.reportEl = $('report'); this.moltEl = $('moltReady');
    this.detEl = $('detected'); this.notifEl = $('notif'); this.cineEl = $('cine');
    this.statEl = $('statusList');
    Radar.init();
  },
  setObjective(t) { this.obj.innerHTML = t; this.obj.parentElement.classList.remove('pulse'); void this.obj.offsetWidth; this.obj.parentElement.classList.add('pulse'); Audio2.sfx('ui'); },
  comms(who, name, text, opt) {
    this.commsQueue.push({ who, name, text, opt: opt || {} });
  },
  subtitle(name, text, dur) {
    this.subEl.innerHTML = (name ? `<b>${name}</b>　` : '') + text;
    this.subEl.classList.add('on'); this.subT = dur || (2.6 + text.length * 0.055);
  },
  warn(title, sub) {
    this.warnEl.innerHTML = `<div class="wt">${title}</div><div class="ws">${sub || ''}</div>`;
    this.warnEl.classList.add('on'); this.warnT = 3.0; Audio2.sfx('ui');
  },
  bigText(main, sub, color) {
    this.bigEl.innerHTML = `<div class="bt" style="color:${color || '#e8fbff'};text-shadow:0 0 30px ${color || '#2ad4ff'}">${main}</div><div class="bs">${sub || ''}</div>`;
    this.bigEl.classList.remove('on'); void this.bigEl.offsetWidth; this.bigEl.classList.add('on'); this.bigT = 3.2;
  },
  flash(color, a) {
    this.flashEl.style.background = color; this.flashEl.style.opacity = a;
    setTimeout(() => { this.flashEl.style.opacity = 0; }, 60);
  },
  ping() { },
  hitMark() { this.hitEl.classList.remove('on'); void this.hitEl.offsetWidth; this.hitEl.classList.add('on'); this.hitT = 0.25; },
  detected() { this.detEl.classList.add('on'); this.detT = 1.6; },
  killTick(name) {
    const d = document.createElement('div'); d.className = 'kf';
    d.innerHTML = `<span class="x">✕</span> ${name} <span class="dim">NEUTRALIZED</span>`;
    this.killEl.appendChild(d);
    setTimeout(() => d.classList.add('out'), 2600);
    setTimeout(() => d.remove(), 3400);
  },
  hackReport(title, lines, color) {
    const el = this.reportEl;
    el.style.setProperty('--rc', color || '#2ad4ff');
    el.innerHTML = `<div class="rh">${title}</div>` + lines.map((l, i) => `<div class="rl" style="animation-delay:${i * 0.35 + 0.2}s">▸ ${l}</div>`).join('');
    el.classList.add('on');
    clearTimeout(this._rt);
    this._rt = setTimeout(() => el.classList.remove('on'), 2200 + lines.length * 2100);
  },
  notif(title, body) {
    this.notifEl.innerHTML = `<div class="nh">${title}</div><div class="nb">${body}</div>`;
    this.notifEl.classList.add('on'); this.notifT = 6.5; Audio2.blip(880, 0.08, 'sine', 0.1); setTimeout(() => Audio2.blip(1170, 0.12, 'sine', 0.1), 110);
  },
  cine(on) { this.cineEl.classList.toggle('on', !!on); },
  fade(to, dur) {
    return new Promise(res => {
      this.fadeEl.style.transition = `opacity ${dur}s linear`;
      this.fadeEl.style.opacity = to;
      setTimeout(res, dur * 1000);
    });
  },
  show(v) { this.hud.classList.toggle('on', !!v); },

  update(dt) {
    Radar.draw(dt);
    // bars
    this.hp.style.width = (P.hp / P.hpMax * 100) + '%';
    this.shell.style.width = (P.shell / P.shellMax * 100) + '%';
    this.camo.style.width = (P.camoGauge / P.camoMax * 100) + '%';
    this.pres.style.width = (P.pressure / P.pressureMax * 100) + '%';
    this.pres.parentElement.classList.toggle('low', P.pressure < 18);
    this.hp.parentElement.classList.toggle('low', P.hp < 35);
    // sideways velocity readout — the most over-engineered number in the game
    const sv = Math.abs(P.side);
    this.velNum.textContent = sv.toFixed(1);
    this.velBar.style.width = clamp(sv / 26 * 100, 0, 100) + '%';
    this.velBar.parentElement.classList.toggle('max', sv > 24);
    $('velTag').textContent = sv > 24 ? 'OVERDRIVE' : (sv > 12 ? 'NOMINAL' : (sv > 1 ? 'LOW' : 'IDLE'));
    // status
    let st = '';
    if (P.camo) st += `<div class="s on">THERMOPTIC ${P.visible < 0.12 ? 'FULL' : 'PARTIAL'}</div>`;
    if (P.soft > 0) st += `<div class="s bad">SOFT SHELL ${P.soft.toFixed(0)}s</div>`;
    if (P.pressure < 18) st += `<div class="s bad">PRESSURE LOW</div>`;
    if (P.noHitT > 4.5 && (P.shell < P.shellMax || P.hp < P.hpMax)) st += `<div class="s on">SHELL REPAIR</div>`;
    if (P.hacking) st += `<div class="s on">SHELL INTRUSION</div>`;
    if (Game.combatTimer > 0) st += `<div class="s bad">COMBAT</div>`;
    this.statEl.innerHTML = st;
    this.moltEl.classList.toggle('on', P.moltReady && !P.molted);

    // hack ring
    const ht = P.hackTarget;
    if (ht && !P.dead) {
      this.hackEl.classList.add('on');
      this.hackFill.style.strokeDashoffset = (1 - P.hackT) * 163;
      this.hackLabel.innerHTML = `<b>${ht.label || '甲殻ハック'}</b><br><span>${ht.sub || ''}</span><br><em>[E] HOLD</em>`;
    } else this.hackEl.classList.remove('on');

    // comms typewriter
    if (!this.commsActive && this.commsQueue.length) {
      const c = this.commsQueue.shift();
      this.commsActive = c; this.typeT = 0; this.typed = 0;
      this.comPort.innerHTML = portraitSVG(c.who);
      this.comEl.style.setProperty('--cc', (PORTRAITS[c.who] || PORTRAITS.sys).c);
      this.comName.textContent = c.name;
      this.comText.textContent = '';
      this.comEl.classList.add('on');
    }
    if (this.commsActive) {
      const c = this.commsActive;
      this.typeT += dt;
      const n = Math.floor(this.typeT / 0.028);
      if (n > this.typed && this.typed < c.text.length) {
        this.typed = Math.min(n, c.text.length);
        this.comText.textContent = c.text.slice(0, this.typed);
        if (Math.random() < 0.5) Audio2.blip(1500 + Math.random() * 600, 0.012, 'square', 0.022);
      }
      if (this.typed >= c.text.length && this.typeT > c.text.length * 0.028 + 2.4 + c.text.length * 0.045) {
        this.comEl.classList.remove('on'); this.commsActive = null;
      }
    }
    // timers
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.subEl.classList.remove('on'); }
    if (this.warnT > 0) { this.warnT -= dt; if (this.warnT <= 0) this.warnEl.classList.remove('on'); }
    if (this.bigT > 0) { this.bigT -= dt; if (this.bigT <= 0) this.bigEl.classList.remove('on'); }
    if (this.detT > 0) { this.detT -= dt; if (this.detT <= 0) this.detEl.classList.remove('on'); }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) this.hitEl.classList.remove('on'); }
    if (this.notifT > 0) { this.notifT -= dt; if (this.notifT <= 0) this.notifEl.classList.remove('on'); }
    // damage vignette
    document.body.style.setProperty('--dmg', clamp(P.hitFlash, 0, 1) * 0.85 + (P.hp < 35 ? 0.25 + Math.sin(performance.now() * 0.005) * 0.1 : 0));
    document.body.classList.toggle('camo', P.camo);
  }
};
