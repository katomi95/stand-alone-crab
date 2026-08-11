// ============================================================
//  HOSTILES / CROWD / PROJECTILES / HACK TARGETS
// ============================================================
const Enemies = { list: [], scene: null };
const Shots = { list: [] };
const Crowd = { list: [] };
const Hackables = {
  list: [],
  clear() { this.list.length = 0; },
  add(h) { this.list.push(h); return h; }
};

const ENEMY_TYPES = {
  soldier: { hp: 100, shell: 0x2a1418, accent: 0xff2e3c, eye: 0xff6a10, scale: 0.9, speed: 15, shootCd: [2.2, 3.4], dmg: 8, name: '暴走個体 / RUNAWAY UNIT' },
  guard: { hp: 130, shell: 0x1d222c, accent: 0xffb020, eye: 0xffc030, scale: 0.98, speed: 13, shootCd: [2.0, 3.0], dmg: 10, name: '密漁組合 警備殻 / POACHER SEC-SHELL' },
  hermit: { hp: 190, shell: 0x3a2c1c, accent: 0x9dff5a, eye: 0xd8ff70, scale: 1.22, speed: 9, shootCd: [2.8, 4.2], dmg: 13, name: 'ヤドカリ型 / HERMIT-CLASS' },
  ghost: { hp: 90, shell: 0x141820, accent: 0x8b5cff, eye: 0xb08bff, scale: 0.9, speed: 19, shootCd: [2.0, 3.0], dmg: 9, name: '不明個体 / UNIDENTIFIED' },
};

function spawnEnemy(kind, x, z, opt) {
  opt = opt || {};
  const D = ENEMY_TYPES[kind];
  const obj = makeCrab({ scale: D.scale, shell: D.shell, accent: D.accent, eye: D.eye });
  obj.position.set(x, 0, z);
  World.add(obj);
  // hermit crabs wear a scavenged natural shell
  if (kind === 'hermit') {
    const shellG = new T.Group();
    const spiral = new T.Mesh(new T.SphereGeometry(1.15, 12, 10), new T.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.85, metalness: 0.12 }));
    spiral.scale.set(1.0, 0.85, 1.25); shellG.add(spiral);
    for (let i = 0; i < 4; i++) {
      const r = new T.Mesh(new T.TorusGeometry(0.95 - i * 0.16, 0.11, 5, 14), new T.MeshStandardMaterial({ color: 0x7d6242, roughness: 0.9 }));
      r.rotation.x = PI / 2; r.position.y = 0.25 + i * 0.16; r.scale.set(1, 1.2, 1); shellG.add(r);
    }
    shellG.position.set(0, 1.5, -1.0); shellG.rotation.x = -0.25;
    obj.userData.body.add(shellG);
  }
  const e = {
    kind, obj, D,
    pos: new T.Vector3(x, 0, z), home: new T.Vector3(x, 0, z),
    hp: D.hp * (opt.hpMul || 1), maxHp: D.hp * (opt.hpMul || 1),
    yaw: opt.yaw || rnd(0, TAU), state: 'idle', alertT: 0, stun: 0,
    side: 0, fwd: 0, strafeDir: Math.random() < 0.5 ? 1 : -1, strafeT: rnd(0.4, 1.2),
    shootCd: rnd(1.0, 2.4), meleeCd: 0, hitFlash: 0, dead: false, deadT: 0,
    patrolAxis: opt.patrolAxis || rnd(4, 12), hacked: false, ghost: kind === 'ghost',
    detect: opt.detect || 26, fov: opt.fov || 0.25, spd: D.speed * (opt.spdMul || 1),
    tag: opt.tag || '', onDeath: opt.onDeath || null, aggro: !!opt.aggro
  };
  Enemies.list.push(e);
  // every hostile shell is hackable
  Hackables.add({
    pos: e.pos, enemy: e, range: 6.0, time: kind === 'hermit' ? 2.4 : 1.7,
    label: '甲殻ハック', sub: D.name,
    onHack: (h) => hackEnemy(h.enemy)
  });
  return e;
}

function hackEnemy(e) {
  if (!e || e.dead) return;
  e.stun = 11; e.state = 'stunned'; e.hacked = true;
  e.obj.userData.mats.forEach(m => { m.emissive && m.emissive.setHex(0x2ad4ff); });
  UI.flash('#2ad4ff', 0.25);
  if (e.kind === 'hermit') {
    UI.hackReport('SHELL BREACH — 侵入成功', [
      'この殻……誰かに使われた形跡がある。',
      '前の居住者の神経パターンが、内壁に焼き付いたまま残留。',
      '個体識別番号は消去済み。持ち主だけが、何度も入れ替わっている。'
    ], '#9dff5a');
    Story.flag('hermit_hacked');
  } else if (e.kind === 'ghost') {
    UI.hackReport('SHELL BREACH — 識別不能', [
      '所属コード：水産公安9課。……味方だ。',
      'いや、待って。この個体も、同じログを読んで、同じ結論に達している。',
      '全員が「敵はこの中にいる」と信じている。'
    ], '#8b5cff');
  } else {
    UI.hackReport('SHELL BREACH — 甲殻制圧', [
      '運動野を掌握。行動を停止させた。',
      '思考ログ：「右に歩け」「右に歩け」「右に歩け」——命令ではない。',
      'これは……ただの、伝聞だ。'
    ], '#2ad4ff');
    Story.flag('soldier_hacked');
  }
}

function damageEnemy(e, dmg, knock) {
  if (e.dead) return;
  e.hp -= dmg; e.hitFlash = 1;
  Audio2.sfx('hit');
  if (knock) { e.pos.addScaledVector(knock, 0.9); }
  if (e.state === 'idle') { e.state = 'combat'; e.alertT = 0; Audio2.sfx('alert'); }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; e.state = 'dead';
  Audio2.sfx('hit'); Audio2.noise(0.5, 700, 80, 0.3, 0.9);
  Level.kills = (Level.kills || 0) + 1;
  if (e.onDeath) e.onDeath(e);
  UI.killTick(e.D.name);
}

function clawStrike(pos, yaw, range, arcDot, dmg) {
  const f = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  let any = false;
  for (const e of Enemies.list) {
    if (e.dead) continue;
    const d = new T.Vector3(e.pos.x - pos.x, 0, e.pos.z - pos.z);
    const dist = d.length();
    if (dist > range) continue;
    d.normalize();
    if (d.dot(f) < 0.30) continue;
    damageEnemy(e, dmg, d.multiplyScalar(1.1));
    any = true;
  }
  if (any) { P.camShake = 0.35; UI.hitMark(); }
  // also smack crowd crabs out of the way (小ネタ)
  for (const c of Crowd.list) {
    const dx = c.pos.x - pos.x, dz = c.pos.z - pos.z;
    if (dx * dx + dz * dz < range * range) { c.bump = 1.0; c.vx += dx * 2.5; }
  }
  return any;
}

function spawnShot(from, dir, dmg, color) {
  const m = new T.Mesh(new T.SphereGeometry(0.16, 6, 5), new T.MeshBasicMaterial({ color: color || 0xff4a2a, toneMapped: false }));
  const g = glowSprite(new T.Color(color || 0xff4a2a), 1.5, 0.85); m.add(g);
  m.position.copy(from);
  World.add(m);
  Shots.list.push({ obj: m, pos: m.position, vel: dir.clone().multiplyScalar(18.5), life: 3.0, dmg });
  Audio2.sfx('shot');
}

// 水撃砲 — the Major's claw snaps a cavitation bubble downrange
function spawnCavitation(from, dir, track) {
  const m = new T.Mesh(new T.SphereGeometry(0.24, 10, 8),
    new T.MeshBasicMaterial({ color: 0xdffaff, transparent: true, opacity: 0.92, toneMapped: false }));
  m.add(glowSprite(new T.Color(0x8fe8ff), 2.6, 0.9));
  m.position.copy(from);
  World.add(m);
  Shots.list.push({ obj: m, pos: m.position, vel: dir.clone().multiplyScalar(60), life: 1.5, dmg: 34, friendly: true, aoe: 3.2, track: track || null });
  const flash = glowSprite(new T.Color(0xbdf6ff), 3.4, 0.85);
  flash.position.copy(from); World.add(flash);
  let k = 1; const iv = setInterval(() => {
    k -= 0.18; flash.material.opacity = Math.max(0, k * 0.85); flash.scale.setScalar(3.4 * (1 + (1 - k) * 1.6));
    if (k <= 0) { clearInterval(iv); if (flash.parent) flash.parent.remove(flash); }
  }, 16);
  Audio2.sfx('cav');
}
function cavitationBurst(pos, dmg, aoe, direct) {
  let any = false;
  for (const e of Enemies.list) {
    if (e.dead) continue;
    const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
    if (e === direct) { damageEnemy(e, dmg); any = true; continue; }
    if (d < aoe) { damageEnemy(e, dmg * 0.45); any = true; }
  }
  const ring = new T.Mesh(new T.TorusGeometry(0.6, 0.09, 6, 20),
    new T.MeshBasicMaterial({ color: 0xbdf6ff, transparent: true, opacity: 0.9, toneMapped: false }));
  ring.rotation.x = PI / 2; ring.position.set(pos.x, 1.0, pos.z); World.add(ring);
  let k = 0; const iv = setInterval(() => {
    k += 0.12; ring.scale.setScalar(1 + k * aoe * 1.6); ring.material.opacity = Math.max(0, 0.9 - k);
    if (k >= 1) { clearInterval(iv); if (ring.parent) ring.parent.remove(ring); }
  }, 16);
  Audio2.sfx('cavhit');
  if (any) { UI.hitMark(); P.camShake = Math.max(P.camShake, 0.22); }
}

// squared distance from point to the segment a->b (projectiles move far per frame)
function segDist2(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const len2 = vx * vx + vz * vz;
  let t = len2 > 0 ? (wx * vx + wz * vz) / len2 : 0;
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const dx = px - (ax + vx * t), dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

function updateShots(dt) {
  for (let i = Shots.list.length - 1; i >= 0; i--) {
    const s = Shots.list[i];
    // the bubble curves a little toward its mark — crabs sidestep at 19 CRAB/s
    if (s.track && !s.track.dead && s.life > 1.05) {
      const dx = s.track.pos.x - s.pos.x, dz = s.track.pos.z - s.pos.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 0.5) {
        const sp = Math.hypot(s.vel.x, s.vel.z);
        const cur = Math.atan2(s.vel.x, s.vel.z);
        const want = Math.atan2(dx / dl, dz / dl);
        const turn = clamp(angDiff(cur, want), -4.5 * dt, 4.5 * dt);
        const na = cur + turn;
        s.vel.x = Math.sin(na) * sp; s.vel.z = Math.cos(na) * sp;
      }
    }
    const ax = s.pos.x, az = s.pos.z;
    s.pos.addScaledVector(s.vel, dt);
    const bx = s.pos.x, bz = s.pos.z;
    s.life -= dt;
    let hitWorld = false;
    for (const c of World.colliders) {
      if (s.pos.y > 8) break;
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      if ((Math.abs(bx - c.x) < c.hx && Math.abs(bz - c.z) < c.hz) ||
          (Math.abs(mx - c.x) < c.hx && Math.abs(mz - c.z) < c.hz)) { hitWorld = true; break; }
    }
    if (s.friendly) {
      let hitE = null, bestT = 1e9;
      for (const e of Enemies.list) {
        if (e.dead) continue;
        const d2 = segDist2(e.pos.x, e.pos.z, ax, az, bx, bz);
        if (d2 < 5.4 && d2 < bestT) { bestT = d2; hitE = e; }
      }
      if (hitE || hitWorld) {
        cavitationBurst(s.pos, s.dmg, s.aoe, hitE);
        s.life = -1;
      }
    } else {
      const d2 = segDist2(P.pos.x, P.pos.z, ax, az, bx, bz);
      const dy = s.pos.y - 1.1;
      if (!P.dead && d2 + dy * dy < 1.7) {
        P.damage(s.dmg, s.pos); s.life = -1;
      }
    }
    if (s.life <= 0 || hitWorld) {
      World.root.remove(s.obj); s.obj.geometry.dispose(); s.obj.material.dispose();
      Shots.list.splice(i, 1);
    }
  }
}

function updateEnemies(dt) {
  const pv = new T.Vector3();
  for (let i = Enemies.list.length - 1; i >= 0; i--) {
    const e = Enemies.list[i];
    if (e.hitFlash > 0) e.hitFlash -= dt * 3;
    if (e.dead) {
      e.deadT += dt;
      e.obj.position.y = -e.deadT * 0.5;
      e.obj.rotation.z = damp(e.obj.rotation.z, 1.5, 4, dt);
      updateCrabAnim(e.obj, dt, { speed: 0, sideSpeed: 0, dead: true });
      if (e.deadT > 3.2) {
        World.root.remove(e.obj); disposeTree(e.obj);
        Enemies.list.splice(i, 1);
        const hi = Hackables.list.findIndex(h => h.enemy === e);
        if (hi >= 0) Hackables.list.splice(hi, 1);
      }
      continue;
    }
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    const toP = new T.Vector3(dx / dist, 0, dz / dist);

    if (e.stun > 0) {
      e.stun -= dt;
      e.side = damp(e.side, 0, 8, dt); e.fwd = 0;
      if (e.stun <= 0) { e.state = 'combat'; e.obj.userData.mats.forEach(m => { m.emissive && m.emissive.setHex(e.D.accent); }); }
      // sparks
      if (Math.random() < dt * 6) Audio2.blip(2000 + Math.random() * 1500, 0.03, 'square', 0.04);
      updateCrabAnim(e.obj, dt, { speed: 0.2, sideSpeed: Math.sin(performance.now() * 0.02) * 2, attack: 0 });
      e.obj.position.set(e.pos.x, 0, e.pos.z);
      e.obj.rotation.y = damp(e.obj.rotation.y, e.yaw, 8, dt);
      continue;
    }

    // ---- perception ----
    let seen = false;
    if (dist < e.detect) {
      const f = new T.Vector3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
      const facing = f.dot(toP);
      const vis = P.camo ? P.visible : 1;
      const effRange = e.detect * clamp(vis * 1.15, 0.06, 1);
      if (dist < effRange && (facing > e.fov || dist < 5.5 * vis + 1.2)) seen = true;
      if (P.camo && P.visible < 0.12 && dist > 2.6) seen = false;
    }
    if (e.aggro) seen = seen || dist < e.detect;

    if (seen) {
      if (e.state === 'idle') { e.state = 'alert'; e.alertT = 0; Audio2.sfx('alert'); UI.detected(); }
      e.lastSeen = 6;
    } else if (e.lastSeen > 0) e.lastSeen -= dt;

    if (e.state === 'alert') {
      e.alertT += dt;
      e.yaw = damp(e.yaw, Math.atan2(toP.x, toP.z), 7, dt);
      if (e.alertT > 0.55) { e.state = 'combat'; Combat.notify(); }
    } else if (e.state === 'combat') {
      if (e.lastSeen <= 0 && dist > 12) { e.state = 'idle'; }
      e.yaw = damp(e.yaw, Math.atan2(toP.x, toP.z), 6, dt);
      // ---- THE CRAB DUEL: strafe like a maniac, approach reluctantly ----
      e.strafeT -= dt;
      if (e.strafeT <= 0) { e.strafeDir *= -1; e.strafeT = rnd(0.5, 1.5); }
      const ideal = e.kind === 'hermit' ? 6.5 : 10.5;
      e.fwd = damp(e.fwd, clamp((dist - ideal) * 0.5, -2.4, 2.4), 4, dt);
      e.side = damp(e.side, e.strafeDir * e.spd * (dist < 6 ? 0.34 : 1), 8, dt);
      // shoot
      e.shootCd -= dt;
      const now = performance.now();
      if (e.shootCd <= 0 && dist < 30 && now - Combat.lastShot > 620) {
        Combat.lastShot = now;
        e.shootCd = rnd(e.D.shootCd[0], e.D.shootCd[1]);
        const from = new T.Vector3(e.pos.x, 1.25, e.pos.z);
        const lead = new T.Vector3(P.pos.x - e.pos.x, 1.05 - 1.25, P.pos.z - e.pos.z);
        // deliberately bad leading: sidestepping WILL save you
        lead.x += P.vel.x * 0.13 + rnd(-2.4, 2.4);
        lead.z += P.vel.z * 0.13 + rnd(-2.4, 2.4);
        lead.normalize();
        spawnShot(from, lead, e.D.dmg, e.D.accent);
      }
      // melee
      e.meleeCd -= dt;
      if (dist < 3.4 && e.meleeCd <= 0) {
        e.meleeCd = 1.5; e.atkT = 0;
        Audio2.sfx('swipe');
        setTimeout(() => { if (!e.dead && Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < 4.2) P.damage(e.D.dmg * 1.4); }, 250);
      }
    } else {
      // idle patrol — crabs patrol sideways, obviously
      e.strafeT -= dt;
      if (e.strafeT <= 0) { e.strafeDir *= -1; e.strafeT = rnd(1.4, 3.0); }
      const off = new T.Vector3(e.pos.x - e.home.x, 0, e.pos.z - e.home.z);
      if (off.length() > e.patrolAxis) e.strafeDir = -Math.sign(off.dot(new T.Vector3(Math.cos(e.yaw), 0, -Math.sin(e.yaw)))) || e.strafeDir;
      e.side = damp(e.side, e.strafeDir * e.spd * 0.30, 3, dt);
      e.fwd = damp(e.fwd, 0, 3, dt);
      e.yaw += Math.sin(performance.now() * 0.0004 + e.home.x) * dt * 0.35;
    }
    if (e.atkT >= 0 && e.atkT !== undefined) { e.atkT += dt / 0.45; if (e.atkT > 1) e.atkT = -1; }

    // integrate
    const rv = new T.Vector3(Math.cos(e.yaw), 0, -Math.sin(e.yaw));
    const fv = new T.Vector3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
    const mv = new T.Vector3().addScaledVector(rv, e.side).addScaledVector(fv, e.fwd);
    e.pos.addScaledVector(mv, dt);
    resolveCollision(e.pos, 1.0);
    // separation
    for (const o of Enemies.list) {
      if (o === e || o.dead) continue;
      const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z;
      const d2 = ox * ox + oz * oz;
      if (d2 < 6.0 && d2 > 0.0001) { const d = Math.sqrt(d2); e.pos.x += ox / d * dt * 3; e.pos.z += oz / d * dt * 3; }
    }
    e.obj.position.set(e.pos.x, 0, e.pos.z);
    e.obj.rotation.y = damp(e.obj.rotation.y, e.yaw, 10, dt);
    const spd = Math.hypot(mv.x, mv.z);
    updateCrabAnim(e.obj, dt, { speed: spd, sideSpeed: e.side, forwardSpeed: e.fwd, attack: e.atkT > 0 ? e.atkT : 0 });
    // ghost shimmer
    if (e.ghost) {
      const vis = clamp(0.028 + Math.abs(e.side) * 0.008 + (dist < 10 ? 0.085 : 0), 0.02, 0.30);
      setCrabOpacity(e.obj, vis);
    } else if (e.hitFlash > 0) {
      e.obj.userData.mats[0].emissive.setHex(0xffffff);
      e.obj.userData.mats[0].emissiveIntensity = e.hitFlash * 1.4;
    } else {
      e.obj.userData.mats[0].emissiveIntensity = 0;
      e.obj.userData.mats[0].emissive.setHex(0x000000);
    }
  }
}

// ------------------------------------------------------------
//  CROWD — the citizens of the seabed, all walking right.
// ------------------------------------------------------------
function spawnCrowd(count, area, opt) {
  opt = opt || {};
  for (let i = 0; i < count; i++) {
    const obj = makeCrab({
      simple: true, scale: rnd(0.55, 0.95),
      shell: pick([0x6a2f22, 0x7a4030, 0x53321f, 0x8a4a30, 0x3f2a22]),
      accent: 0x40708a, eye: 0x101010, rough: 0.92
    });
    const x = rnd(area.x0, area.x1), z = rnd(area.z0, area.z1);
    obj.position.set(x, 0, z);
    obj.rotation.y = opt.faceZ !== undefined ? opt.faceZ : 0;
    World.add(obj);
    Crowd.list.push({
      obj, pos: new T.Vector3(x, 0, z), vx: 0, dirSign: opt.dir || 1,
      spd: rnd(5.5, 11.5), bump: 0, area, wobble: rnd(0, 10), face: obj.rotation.y
    });
  }
}
function updateCrowd(dt) {
  for (const c of Crowd.list) {
    if (c.bump > 0) c.bump -= dt * 2;
    const base = c.spd * c.dirSign * (Level.crowdSpeed !== undefined ? Level.crowdSpeed : 1);
    c.vx = damp(c.vx, base, 3, dt);
    // everyone marches along the world +X axis. sideways. because that's normal.
    c.pos.x += c.vx * dt;
    c.pos.z += Math.sin(performance.now() * 0.0006 + c.wobble) * dt * 0.6;
    if (c.pos.x > c.area.x1) c.pos.x = c.area.x0;
    if (c.pos.x < c.area.x0) c.pos.x = c.area.x1;
    // 正面衝突 with the Major
    const dx = c.pos.x - P.pos.x, dz = c.pos.z - P.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 2.4 && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      c.pos.x += dx / d * dt * 6; c.pos.z += dz / d * dt * 6;
      P.pos.x -= dx / d * dt * 3; P.pos.z -= dz / d * dt * 3;
      if (c.bump <= 0) { c.bump = 1; Collide.report(); }
    }
    c.obj.position.set(c.pos.x, 0, c.pos.z);
    c.obj.rotation.y = c.face;
    updateCrabAnim(c.obj, dt, { speed: Math.abs(c.vx), sideSpeed: c.vx, forwardSpeed: 0 });
  }
}
const Collide = {
  last: 0, lines: [
    '通行人と正面衝突。……いや、正面ではない。側面だ。',
    '「すみません」「いえ」——横歩き同士のすれ違いは、常に難しい。',
    '市民が右へ歩いていく。誰も、なぜとは聞かない。',
    '衝突。相手はこちらを見もしない。歩行の同期に、集中している。'
  ],
  report() {
    const t = performance.now();
    if (t - this.last < 7000) return;
    this.last = t;
    UI.subtitle('', pick(this.lines));
  }
};
const Combat = {
  last: 0, lastShot: 0,
  notify() {
    const t = performance.now();
    if (t - this.last < 4000) return;
    this.last = t;
    Audio2.setMode('combat');
    Game.combatTimer = 8;
  }
};
