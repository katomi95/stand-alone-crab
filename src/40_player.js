// ============================================================
//  草薙モクズ 少佐  /  MAJOR MOKUZU KUSANAGI
// ============================================================
const P = {
  obj: null, pos: new T.Vector3(), vel: new T.Vector3(),
  yaw: 0, pitch: -0.12,
  side: 0, fwd: 0,           // current local velocities
  hp: 100, hpMax: 100, shell: 100, shellMax: 100,
  camo: false, camoGauge: 100, camoMax: 100,
  visible: 1,                 // 0..1 how visible to enemies
  attackT: -1, atkCool: 0, comboSide: 1,
  pressure: 100, pressureMax: 100, fireCool: 0, fireAnim: 0, noHitT: 0,
  dodgeT: -1, dodgeCool: 0, dodgeDir: new T.Vector3(),
  invuln: 0,
  hackT: 0, hackTarget: null, hacking: false,
  molted: false, soft: 0, moltReady: false,
  dead: false, deaths: 0,
  hitFlash: 0, scuttleAcc: 0, camShakeT: 0, camShake: 0,
  radius: 1.05,
  frozen: false,
  lastNarrow: 0,

  init(scene) {
    this.obj = makeCrab({ scale: 0.92, shell: 0x2b3440, accent: 0x2ad4ff, eye: 0xff1830, rough: 0.42 });
    // personal illumination so the Major is always readable against the dark
    const selfLight = new T.PointLight(0x9fe0ff, 26, 9, 2); selfLight.position.set(0, 2.6, 1.2);
    selfLight.userData.baseInt = 26;
    this.obj.add(selfLight);
    scene.add(this.obj);
    this.camTarget = new T.Vector3();
    this.camPos = new T.Vector3();
  },
  reset(x, z, yaw) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    this.yaw = yaw || 0; this.side = 0; this.fwd = 0;
    this.hp = this.hpMax; this.shell = this.shellMax;
    this.camo = false; this.camoGauge = this.camoMax;
    this.pressure = this.pressureMax; this.fireCool = 0; this.noHitT = 0;
    this.dead = false; this.attackT = -1; this.dodgeT = -1; this.invuln = 0.6;
    this.camTarget.copy(this.pos); this.obj.position.copy(this.pos);
  },
  forwardVec(out) { out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); return out; },
  rightVec(out) { out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); return out; },

  damage(amount, srcPos) {
    if (this.invuln > 0 || this.dead || Game.state !== 'play') return;
    let dmg = amount * (this.soft > 0 ? 2.2 : 1);
    if (this.shell > 0) {
      const toShell = Math.min(this.shell, dmg * 0.7);
      this.shell -= toShell; dmg -= toShell * 0.55;
    }
    this.hp -= dmg;
    this.hitFlash = 1; this.camShake = 0.55; this.invuln = 0.35; this.noHitT = 0;
    Audio2.sfx('hurt');
    if (this.hp <= 0) { this.hp = 0; this.die(); }
    else if (!this.molted && this.hp < 45) { this.moltReady = true; }
  },
  die() {
    this.dead = true; this.deaths++;
    Audio2.sfx('die');
    UI.bigText('SHELL DESTROYED', '甲殻損壊 — 再構成中', '#ff2e5a');
    setTimeout(() => {
      if (Game.state !== 'play') return;
      this.hp = this.hpMax; this.shell = this.shellMax * 0.8; this.dead = false; this.invuln = 1.4;
      const sp = Level.respawn || { x: 0, z: 0 };
      this.pos.set(sp.x, 0, sp.z); this.vel.set(0, 0, 0);
      this.camTarget.copy(this.pos);
      UI.comms('barnacle', 'フジツボ課長', '義殻は消耗品だ。ゴーストは違う。続けろ、少佐。');
    }, 2200);
  },
  molt() {
    if (this.molted || this.dead) return;
    this.molted = true; this.moltReady = false;
    this.hp = this.hpMax; this.shell = 22; this.soft = 26;
    Audio2.sfx('molt');
    UI.bigText('EMERGENCY MOLTING', '緊急脱皮 — 装備を放棄', '#ff9c1a');
    UI.flash('#ffd9a0', 0.55);
    dropShell(this.pos, this.yaw);
    this.camShake = 1.2;
    setTimeout(() => UI.comms('lobster', '伊勢エビ', '少佐ぁ！ また脱皮したのか！ 装備はどうするんです、装備は！'), 1400);
    setTimeout(() => UI.comms('tachikoma', 'タラバコマ', 'あっ、少佐の甲殻が落ちてます。……あれ、じゃあ今そこにいる少佐って、誰なんですか？'), 5200);
  },

  update(dt, cam) {
    const u = this.obj.userData;
    if (this.hitFlash > 0) this.hitFlash -= dt * 2.2;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.soft > 0) this.soft -= dt;
    if (this.atkCool > 0) this.atkCool -= dt;
    if (this.dodgeCool > 0) this.dodgeCool -= dt;
    if (this.fireCool > 0) this.fireCool -= dt;
    if (this.fireAnim > 0) this.fireAnim -= dt / 0.30;
    this.pressure = Math.min(this.pressureMax, this.pressure + dt * 21);
    // out of combat the義殻 patches itself up — no more death by attrition
    if (!this.dead && Game.state === 'play') {
      this.noHitT += dt;
      if (this.noHitT > 4.5) this.shell = Math.min(this.shellMax, this.shell + dt * 9);
      if (this.noHitT > 8.5) this.hp = Math.min(this.hpMax, this.hp + dt * 3.2);
    }
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 1.6);

    // ---------- look ----------
    if (!this.frozen && Game.state === 'play') {
      const sens = 0.0022 * (Settings.sens || 1);
      this.yaw -= Input.mouseDX * sens;
      this.pitch = clamp(this.pitch - Input.mouseDY * sens * 0.8, -0.55, 0.42);
      if (Input.down('ArrowLeft')) this.yaw += dt * 2.2;
      if (Input.down('ArrowRight')) this.yaw -= dt * 2.2;
    }

    // ---------- movement (THE CRAB RULE) ----------
    let inSide = 0, inFwd = 0;
    if (!this.frozen && !this.dead && Game.state === 'play') {
      if (Input.down('KeyA')) inSide += 1;
      if (Input.down('KeyD')) inSide -= 1;
      if (Input.down('KeyW')) inFwd += 1;
      if (Input.down('KeyS')) inFwd -= 1;
    }
    const sprint = Input.down('ShiftLeft') || Input.down('ShiftRight');
    const narrow = inNarrowSpace(this.pos);
    // sideways: absurdly fast.  forward/back: pathetic.
    let sideMax = (sprint ? 26.0 : 14.5) * (this.soft > 0 ? 0.82 : 1) * (this.camo ? 0.8 : 1);
    if (narrow) sideMax *= 0.30;      // 一本道では横歩きが封じられる
    const fwdMax = 2.7 * (this.camo ? 0.8 : 1);
    const sideAcc = 78, fwdAcc = 9;
    this.side = damp(this.side, inSide * sideMax, inSide ? sideAcc / Math.max(4, sideMax) : 9, dt);
    this.fwd = damp(this.fwd, inFwd * fwdMax, inFwd ? fwdAcc / 3 : 7, dt);
    if (Math.abs(this.side) < 0.02) this.side = 0;
    if (Math.abs(this.fwd) < 0.02) this.fwd = 0;

    // ---------- dodge ----------
    if (Input.hit('Space') && this.dodgeCool <= 0 && !this.dead && !this.frozen && Game.state === 'play') {
      this.dodgeT = 0; this.dodgeCool = 0.68; this.invuln = Math.max(this.invuln, 0.42);
      const r = this.rightVec(new T.Vector3()), f = this.forwardVec(new T.Vector3());
      const d = new T.Vector3();
      d.addScaledVector(r, inSide || (Math.random() < 0.5 ? -1 : 1));
      d.addScaledVector(f, inFwd * 0.25);
      d.normalize(); this.dodgeDir.copy(d);
      Audio2.sfx('dodge');
      UI.ping();
    }
    const move = new T.Vector3();
    const rv = this.rightVec(new T.Vector3()), fv = this.forwardVec(new T.Vector3());
    move.addScaledVector(rv, this.side).addScaledVector(fv, this.fwd);
    if (this.dodgeT >= 0) {
      this.dodgeT += dt;
      const k = Math.max(0, 1 - this.dodgeT / 0.34);
      move.addScaledVector(this.dodgeDir, 30 * k * k);
      if (this.dodgeT > 0.34) this.dodgeT = -1;
    }
    this.vel.copy(move);
    this.pos.addScaledVector(move, dt);
    resolveCollision(this.pos, this.radius);

    // scuttle SFX — the sound of a thousand tiny legs
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (spd > 1.2 && !this.dead) {
      this.scuttleAcc += dt * clamp(spd * 0.9, 1, 16);
      if (this.scuttleAcc > 1) {
        this.scuttleAcc = 0;
        if (!this.camo) Audio2.noise(0.035, 2600 + Math.random() * 1600, 900, 0.045, 2.2);
      }
    }
    if (narrow && spd > 0.2 && performance.now() - this.lastNarrow > 6000) {
      this.lastNarrow = performance.now();
      UI.warn('NARROW PASSAGE — 横歩き制限', '通路幅が甲殻に対して不足しています');
    }

    // ---------- attack ----------
    if ((Input.mouseClicked || Input.hit('KeyF')) && this.atkCool <= 0 && !this.dead && !this.frozen && Game.state === 'play') {
      this.attackT = 0; this.atkCool = 0.44;
      this.comboSide *= -1; u.attackSide = this.comboSide;
      Audio2.sfx('swipe');
      this.attackHit = false;
    }
    if (this.attackT >= 0) {
      this.attackT += dt / 0.42;
      if (!this.attackHit && this.attackT > 0.28) {
        this.attackHit = true;
        clawStrike(this.pos, this.yaw, 4.6, 1.15, 40);
      }
      if (this.attackT > 1) this.attackT = -1;
    }

    // ---------- 水撃砲 / CAVITATION CANNON (right mouse) ----------
    const wantFire = (Input.mouseRDown || Input.down('KeyC')) && !this.dead && !this.frozen && Game.state === 'play';
    if (wantFire && this.fireCool <= 0) {
      if (this.pressure >= 18) {
        this.pressure -= 18; this.fireCool = 0.36; this.fireAnim = 1;
        this.comboSide *= -1; u.attackSide = this.comboSide;
        const fv2 = this.forwardVec(new T.Vector3());
        const rv2 = this.rightVec(new T.Vector3());
        const from = new T.Vector3(
          this.pos.x + fv2.x * 1.5 + rv2.x * 0.75 * this.comboSide, 1.18,
          this.pos.z + fv2.z * 1.5 + rv2.z * 0.75 * this.comboSide);
        // aim assist — you are travelling sideways at 26 CRAB/s, some help is fair
        let best = null, bestDot = 0.55;
        for (const e of Enemies.list) {
          if (e.dead) continue;
          const d = new T.Vector3(e.pos.x - from.x, 0, e.pos.z - from.z);
          const dist = d.length();
          if (dist > 46) continue;
          d.normalize();
          const dot = d.dot(fv2);
          if (dot > bestDot) { bestDot = dot; best = e; }
        }
        const dir = fv2.clone();
        if (best) {
          const t = Math.hypot(best.pos.x - from.x, best.pos.z - from.z) / 52;
          const evx = Math.cos(best.yaw) * best.side + Math.sin(best.yaw) * best.fwd;
          const evz = -Math.sin(best.yaw) * best.side + Math.cos(best.yaw) * best.fwd;
          dir.set(best.pos.x + evx * t - from.x, 1.15 - from.y, best.pos.z + evz * t - from.z).normalize();
        }
        spawnCavitation(from, dir, best);
        this.camShake = Math.max(this.camShake, 0.18);
        if (this.camo) { this.camo = false; Audio2.sfx('camoff'); UI.warn('CAMO BROKEN', '発砲により光学迷彩が解除されました'); }
      } else if (Input.mouseRClicked || Input.hit('KeyC')) {
        Audio2.sfx('dry'); UI.warn('PRESSURE LOW', '甲殻内圧が不足 — 回復を待ってください');
      }
    }

    // ---------- optical camo ----------
    if (Input.hit('KeyQ') && !this.dead && Game.state === 'play') {
      if (!this.camo && this.camoGauge > 12) { this.camo = true; Audio2.sfx('camo'); UI.warn('THERMOPTIC CAMOUFLAGE', '光学迷彩 起動 — 静止時のみ完全遮蔽'); }
      else if (this.camo) { this.camo = false; Audio2.sfx('camoff'); }
    }
    if (this.camo) {
      const still = spd < 0.7;
      this.camoGauge -= dt * (still ? 5.5 : 13);
      if (this.camoGauge <= 0) { this.camoGauge = 0; this.camo = false; Audio2.sfx('camoff'); UI.warn('CAMO OFFLINE', '迷彩容量が尽きました'); }
    } else {
      this.camoGauge = Math.min(this.camoMax, this.camoGauge + dt * 9);
    }
    // visibility: still = ghost, moving = shimmering outline
    let targetVis = 1;
    if (this.camo) targetVis = clamp((spd - 0.5) / 12, 0.03, 0.62);
    this.visible = damp(this.visible, targetVis, 9, dt);
    // many overlapping shells stack their alpha, so the per-layer value must go very low
    setCrabOpacity(this.obj, this.camo ? clamp(this.visible * 0.40 + 0.012, 0.032, 0.72) : 1);

    // ---------- molt ----------
    if (!this.molted && (this.hp < 55 || Level.forceMoltHint)) this.moltReady = true;
    if (Input.hit('KeyR') && this.moltReady && !this.dead && Game.state === 'play') this.molt();

    // ---------- hack ----------
    this.updateHack(dt);

    // ---------- transform ----------
    this.obj.position.set(this.pos.x, 0, this.pos.z);
    this.obj.rotation.y = damp(this.obj.rotation.y, this.yaw, 22, dt);
    updateCrabAnim(this.obj, dt, {
      speed: spd, sideSpeed: this.side + (this.dodgeT >= 0 ? 12 * Math.sign(this.side || 1) : 0),
      forwardSpeed: this.fwd,
      attack: this.attackT >= 0 ? this.attackT : (this.fireAnim > 0 ? 1 - this.fireAnim : 0),
      dead: this.dead
    });

    this.updateCamera(dt, cam, spd);
  },

  updateHack(dt) {
    const holding = Input.down('KeyE') && !this.dead && Game.state === 'play' && !this.frozen;
    let best = null, bestD = 1e9;
    const fv = this.forwardVec(new T.Vector3());
    for (const h of Hackables.list) {
      if (h.done && !h.repeatable) continue;
      if (h.obj && h.obj.parent === null) continue;
      const d = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z);
      if (d > (h.range || 6.5)) continue;
      const dir = new T.Vector3(h.pos.x - this.pos.x, 0, h.pos.z - this.pos.z).normalize();
      if (dir.dot(fv) < 0.25 && d > 3.2) continue;
      if (d < bestD) { bestD = d; best = h; }
    }
    this.hackTarget = best;
    if (holding && best) {
      if (!this.hacking) { this.hacking = true; this.hackT = 0; Audio2.sfx('hackstart'); }
      this.hackT += dt / (best.time || 1.7);
      if (Math.random() < dt * 14) Audio2.sfx('hacktick');
      if (this.hackT >= 1) {
        this.hackT = 0; this.hacking = false;
        best.done = true;
        Audio2.sfx('hackdone');
        if (best.onHack) best.onHack(best);
      }
    } else {
      this.hacking = false;
      this.hackT = Math.max(0, this.hackT - dt * 1.4);
    }
  },

  updateCamera(dt, cam, spd) {
    // the camera deliberately LAGS on the strafe axis so the Major visibly
    // rockets sideways across the frame like a hard-boiled hovercraft.
    const lag = 5.2;
    this.camTarget.x = damp(this.camTarget.x, this.pos.x, lag, dt);
    this.camTarget.z = damp(this.camTarget.z, this.pos.z, lag, dt);
    const off = new T.Vector3(this.pos.x - this.camTarget.x, 0, this.pos.z - this.camTarget.z);
    if (off.length() > 4.2) { off.setLength(off.length() - 4.2); this.camTarget.add(off); }

    const dist = Level.camDist || 8.2;
    const height = 3.5;
    const f = new T.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const desired = new T.Vector3(
      this.camTarget.x - f.x * dist * Math.cos(this.pitch),
      height - Math.sin(this.pitch) * dist * 1.4,
      this.camTarget.z - f.z * dist * Math.cos(this.pitch)
    );
    cam.position.lerp(desired, 1 - Math.exp(-14 * dt));
    const look = new T.Vector3(this.camTarget.x + f.x * 5.5, 1.5 + this.pitch * 5, this.camTarget.z + f.z * 5.5);
    cam.lookAt(look);
    // roll & fov juice
    cam.rotation.z += clamp(-this.side * 0.0022, -0.09, 0.09);
    const targetFov = 62 + clamp(Math.abs(this.side) * 0.55, 0, 16);
    cam.fov = damp(cam.fov, targetFov, 5, dt);
    if (this.camShake > 0) {
      const k = this.camShake * 0.25;
      cam.position.x += rnd(-k, k); cam.position.y += rnd(-k, k); cam.position.z += rnd(-k, k);
      cam.rotation.z += rnd(-k, k) * 0.1;
    }
    cam.updateProjectionMatrix();
  }
};

// molted shell left behind
function dropShell(pos, yaw) {
  const sh = makeCrab({ scale: 0.92, shell: 0x3a3128, accent: 0x2a1c10, eye: 0x2a1010, rough: 0.95, simple: true });
  sh.position.set(pos.x, 0, pos.z);
  sh.rotation.y = yaw; sh.rotation.z = 0.5;
  updateCrabAnim(sh, 0.016, { speed: 0, sideSpeed: 0, dead: true });
  sh.userData.mats.forEach(m => { m.emissiveIntensity = 0; });
  World.add(sh);
  Level.moltedShell = sh;
  // an enemy will eventually come and pick it up (小ネタ)
  Hackables.add({
    pos: new T.Vector3(pos.x, 0, pos.z), obj: sh, range: 4.5, time: 1.2,
    label: '放棄された甲殻', sub: 'MOLTED EXOSKELETON / 所有者不明',
    onHack: () => UI.subtitle('少佐', 'さっきまで私だったもの。今はただの、中古の殻。'),
  });
}
