// ============================================================
//  CRAB RIG  —  procedural cyber-crustacean
//  local axes:  +Z = the direction the crab FACES (eyes/claws)
//               ±X = the direction the crab actually MOVES (fast)
// ============================================================
function makeCrab(opt) {
  opt = opt || {};
  const scale = opt.scale || 1;
  const simple = !!opt.simple;
  const shellColor = opt.shell !== undefined ? opt.shell : 0x1b2028;
  const accent = opt.accent !== undefined ? opt.accent : 0xff2b3c;
  const armorMat = new T.MeshStandardMaterial({ color: shellColor, roughness: opt.rough !== undefined ? opt.rough : 0.55, metalness: 0.62 });
  const armorMat2 = new T.MeshStandardMaterial({ color: new T.Color(shellColor).multiplyScalar(0.6), roughness: 0.8, metalness: 0.4 });
  const glowMat = new T.MeshStandardMaterial({ color: 0x04070a, emissive: accent, emissiveIntensity: 1.25, roughness: 0.35, metalness: 0.2 });
  const eyeMat = new T.MeshStandardMaterial({ color: 0x120004, emissive: opt.eye !== undefined ? opt.eye : 0xff1830, emissiveIntensity: 3.4, roughness: 0.2 });
  const mats = [armorMat, armorMat2, glowMat, eyeMat];

  const root = new T.Group();
  const body = new T.Group(); root.add(body);

  // ---- carapace ----
  const carGeo = new T.SphereGeometry(1, simple ? 10 : 20, simple ? 7 : 14);
  const car = new T.Mesh(carGeo, armorMat);
  car.scale.set(1.72, 0.60, 1.10);
  car.position.y = 0.92;
  body.add(car);
  // flat under-plate
  if (!simple) {
    const belly = new T.Mesh(new T.SphereGeometry(1, 14, 8, 0, TAU, PI * 0.5, PI * 0.5), armorMat2);
    belly.scale.set(1.5, 0.34, 1.06); belly.position.y = 0.9; body.add(belly);
  }
  // front serration — the unmistakable silhouette of something that will pinch you
  if (!simple) {
    for (let i = -3; i <= 3; i++) {
      const sp = new T.Mesh(new T.ConeGeometry(0.10, 0.34, 4), armorMat2);
      const a = i * 0.30;
      sp.position.set(Math.sin(a) * 1.60, 0.92, Math.cos(a) * 1.02);
      sp.rotation.x = PI / 2 - 0.25; sp.rotation.y = a;
      body.add(sp);
    }
  }
  // rim
  if (!simple) {
    const rim = new T.Mesh(new T.TorusGeometry(1.0, 0.075, 6, 26), armorMat2);
    rim.rotation.x = PI / 2; rim.scale.set(1.72, 1.10, 1); rim.position.y = 0.86; body.add(rim);
  }
  // armour plates + glow lines on the back
  if (!simple) {
    for (let i = -1; i <= 1; i++) {
      const pl = new T.Mesh(new T.BoxGeometry(0.34, 0.1, 1.5), armorMat2);
      pl.position.set(i * 0.62, 1.4, -0.02); pl.rotation.x = 0.06 * i; body.add(pl);
      const ln = new T.Mesh(new T.BoxGeometry(0.07, 0.05, 1.34), glowMat);
      ln.position.set(i * 0.62, 1.46, -0.02); body.add(ln);
    }
    // central spine module
    const core = new T.Mesh(new T.BoxGeometry(0.5, 0.22, 0.66), armorMat);
    core.position.set(0, 1.48, -0.28); body.add(core);
    const coreGlow = new T.Mesh(new T.BoxGeometry(0.3, 0.06, 0.36), glowMat);
    coreGlow.position.set(0, 1.60, -0.28); body.add(coreGlow);
    const gl = glowSprite(new T.Color(accent), 2.4, 0.32); gl.position.set(0, 1.5, -0.28); body.add(gl);
    // side vents
    for (let s = -1; s <= 1; s += 2) {
      const v = new T.Mesh(new T.BoxGeometry(0.12, 0.2, 0.7), glowMat);
      v.position.set(s * 1.4, 1.02, -0.1); body.add(v);
    }
    // antenna
    const ant = new T.Mesh(new T.CylinderGeometry(0.025, 0.04, 1.0, 5), armorMat2);
    ant.position.set(-0.5, 1.95, -0.3); ant.rotation.z = 0.35; body.add(ant);
    const tip = new T.Mesh(new T.SphereGeometry(0.07, 6, 5), glowMat);
    tip.position.set(-0.66, 2.4, -0.3); body.add(tip);
  }

  // ---- eyes (stalks) ----
  const eyes = [];
  for (let s = -1; s <= 1; s += 2) {
    const stalk = new T.Group();
    stalk.position.set(s * 0.38, 1.3, 0.72);
    const rod = new T.Mesh(new T.CylinderGeometry(0.075, 0.09, 0.5, 6), armorMat2);
    rod.position.y = 0.25; stalk.add(rod);
    const ball = new T.Mesh(new T.SphereGeometry(0.155, simple ? 6 : 10, simple ? 5 : 8), eyeMat);
    ball.position.y = 0.56; stalk.add(ball);
    if (!simple) {
      const g2 = glowSprite(new T.Color(opt.eye !== undefined ? opt.eye : 0xff1830), 1.1, 0.55);
      g2.position.y = 0.56; stalk.add(g2);
    }
    if (!simple) {
      const visor = new T.Mesh(new T.BoxGeometry(0.30, 0.1, 0.1), armorMat);
      visor.position.set(0, 0.56, 0.1); stalk.add(visor);
    }
    body.add(stalk); eyes.push(stalk);
  }
  // mouth parts
  if (!simple) {
    const mp = new T.Mesh(new T.BoxGeometry(0.5, 0.2, 0.16), armorMat2);
    mp.position.set(0, 0.78, 0.95); body.add(mp);
  }

  // ---- legs: 4 per side ----
  const legs = [];
  const legLen = opt.legLen || 1.0;
  for (let s = -1; s <= 1; s += 2) {
    for (let j = 0; j < 4; j++) {
      const zOff = 0.55 - j * 0.42;
      const rootG = new T.Group();
      rootG.position.set(s * 1.32, 0.86, zOff);
      // femur points outward along +X*s and slightly down
      const femurG = new T.Group(); rootG.add(femurG);
      const fl = 1.15 * legLen;
      const femur = new T.Mesh(new T.CylinderGeometry(0.115, 0.085, fl, simple ? 4 : 7), armorMat);
      femur.rotation.z = -PI / 2 * s; femur.position.x = s * fl / 2;
      femurG.add(femur);
      if (!simple) {
        const kneeArm = new T.Mesh(new T.BoxGeometry(0.1, 0.16, 0.1), glowMat);
        kneeArm.position.set(s * fl * 0.45, 0.06, 0); femurG.add(kneeArm);
      }
      const kneeG = new T.Group(); kneeG.position.x = s * fl; femurG.add(kneeG);
      const tl = 1.25 * legLen;
      const tibia = new T.Mesh(new T.CylinderGeometry(0.085, 0.022, tl, simple ? 4 : 6), armorMat2);
      tibia.rotation.z = -PI / 2 * s; tibia.position.x = s * tl / 2;
      kneeG.add(tibia);
      body.add(rootG);
      legs.push({ root: rootG, femur: femurG, knee: kneeG, side: s, idx: j, phase: (j * 0.25 + (s > 0 ? 0 : 0.5)) % 1 });
    }
  }

  // ---- claws (chelipeds) in front ----
  const claws = [];
  for (let s = -1; s <= 1; s += 2) {
    const shoulder = new T.Group();
    shoulder.position.set(s * 1.05, 0.92, 0.62);
    const upper = new T.Mesh(new T.CylinderGeometry(0.15, 0.13, 0.9, simple ? 5 : 8), armorMat);
    upper.rotation.z = -PI / 2 * s; upper.rotation.y = 0; upper.position.x = s * 0.45;
    shoulder.add(upper);
    const elbow = new T.Group(); elbow.position.x = s * 0.9; shoulder.add(elbow);
    const fore = new T.Mesh(new T.CylinderGeometry(0.14, 0.17, 0.85, simple ? 5 : 8), armorMat);
    fore.rotation.x = PI / 2; fore.position.z = 0.42; elbow.add(fore);
    const handG = new T.Group(); handG.position.z = 0.85; elbow.add(handG);
    // palm
    const palm = new T.Mesh(new T.BoxGeometry(0.42, 0.36, 0.72), armorMat);
    palm.position.z = 0.3; handG.add(palm);
    if (!simple) {
      const pg = new T.Mesh(new T.BoxGeometry(0.12, 0.06, 0.5), glowMat);
      pg.position.set(0, 0.2, 0.3); handG.add(pg);
    }
    // fixed finger
    if (!simple) {
      const fixed = new T.Mesh(new T.ConeGeometry(0.13, 0.72, 6), armorMat2);
      fixed.rotation.x = PI / 2; fixed.position.set(0, -0.11, 0.92); handG.add(fixed);
    }
    // movable pincer
    const pinG = new T.Group(); pinG.position.set(0, 0.1, 0.62); handG.add(pinG);
    const pin = new T.Mesh(new T.ConeGeometry(0.12, simple ? 1.0 : 0.68, simple ? 4 : 6), armorMat2);
    pin.rotation.x = PI / 2; pin.position.z = 0.34; pinG.add(pin);
    body.add(shoulder);
    claws.push({ shoulder, elbow, hand: handG, pincer: pinG, side: s });
  }

  root.scale.setScalar(scale);
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  root.userData = {
    body, legs, claws, eyes, mats, accent, cycle: Math.random() * 10,
    bodyBase: body.position.y, attackT: -1, attackSide: 1
  };
  updateCrabAnim(root, 0.016, { speed: 0, sideSpeed: 0, forwardSpeed: 0 });  // rest pose
  return root;
}

// dt, s = { vx, vz, speed, sideSpeed, grounded, attack:0..1, dead, camo }
function updateCrabAnim(crab, dt, s) {
  const u = crab.userData;
  const sideAbs = Math.abs(s.sideSpeed || 0);
  const spd = s.speed || 0;
  // cycle rate follows actual speed → the faster the scuttle, the more insane the legs
  const rate = clamp(spd * 0.52, 0.0, 9.5);
  u.cycle += dt * (rate + (spd > 0.15 ? 0.6 : 0.25));
  const c = u.cycle;
  const moving = spd > 0.12;
  const amp = clamp(spd * 0.10, 0.0, 0.62) + (moving ? 0.10 : 0.0);
  const dir = Math.sign(s.sideSpeed || 0.0001);

  for (let i = 0; i < u.legs.length; i++) {
    const L = u.legs[i];
    const ph = (c + L.phase) * TAU;
    // trailing legs push, leading legs pull → offset phase by movement direction
    const p = ph * (dir >= 0 ? 1 : -1);
    const lift = Math.max(0, Math.sin(p)) * amp * 1.25;
    const reach = Math.cos(p) * amp * (moving ? 1.0 : 0.25);
    L.femur.rotation.z = L.side * (0.30 + lift);
    L.knee.rotation.z = -L.side * (0.95 - reach * 0.9 - lift * 0.5);
    L.root.rotation.y = reach * 0.22 * L.side;
    if (s.dead) { L.femur.rotation.z = L.side * 1.25; L.knee.rotation.z = -L.side * 0.2; }
  }
  // body bob / lean / sway
  const bob = Math.sin(c * TAU * 2) * 0.035 * clamp(spd * 0.25, 0, 1.4);
  u.body.position.y = u.bodyBase + bob + (s.dead ? -0.45 : 0);
  u.body.rotation.z = damp(u.body.rotation.z, clamp(-(s.sideSpeed || 0) * 0.016, -0.21, 0.21) + (s.dead ? 0.9 : 0), 8, dt);
  u.body.rotation.x = damp(u.body.rotation.x, clamp(-(s.forwardSpeed || 0) * 0.03, -0.2, 0.2), 8, dt);
  u.body.rotation.y = Math.sin(c * TAU) * 0.03 * clamp(spd * 0.2, 0, 1);

  // eyes track
  u.eyes.forEach((e, i) => {
    e.rotation.z = damp(e.rotation.z, clamp(-(s.sideSpeed || 0) * 0.02, -0.4, 0.4), 6, dt);
    e.rotation.x = Math.sin(c * 1.7 + i * 2) * 0.06;
  });

  // claws
  const atk = s.attack || 0;
  u.claws.forEach((cl, i) => {
    const isAtk = atk > 0 && (i === (u.attackSide > 0 ? 1 : 0));
    const sw = isAtk ? Math.sin(clamp(atk, 0, 1) * PI) : 0;
    const idleY = Math.sin(c * TAU * 0.5 + i * 2.1) * 0.06;
    cl.shoulder.rotation.y = damp(cl.shoulder.rotation.y, -cl.side * (0.35 - sw * 1.5) + idleY, 16, dt);
    cl.shoulder.rotation.z = damp(cl.shoulder.rotation.z, cl.side * (0.22 - sw * 0.5), 14, dt);
    cl.elbow.rotation.y = damp(cl.elbow.rotation.y, cl.side * (0.65 - sw * 1.1), 16, dt);
    const open = isAtk ? (0.10 + sw * 0.85) : (0.12 + Math.sin(c * 2.2 + i) * 0.08);
    cl.pincer.rotation.x = damp(cl.pincer.rotation.x, -open, 22, dt);
    if (s.dead) { cl.shoulder.rotation.z = cl.side * 1.2; }
  });
}

function setCrabOpacity(crab, o) {
  const mats = crab.userData.mats;
  const tr = o < 0.99;
  for (const m of mats) {
    // three.js bakes an OPAQUE define into the shader: flipping `transparent`
    // needs a recompile or the alpha is silently forced to 1.0
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = o;
    m.depthWrite = o > 0.6;
    // fade the glowing bits too, otherwise a "cloaked" crab is a floating light show
    if (m.emissiveIntensity !== undefined) {
      if (m.userData.baseEI === undefined) m.userData.baseEI = m.emissiveIntensity;
      m.emissiveIntensity = m.userData.baseEI * (o < 0.99 ? o * o : 1);
    }
  }
  crab.traverse(n => {
    if (n.isSprite) n.material.opacity = 0.5 * o * o;
    if (n.isPointLight && n.userData.baseInt !== undefined) n.intensity = n.userData.baseInt * o;
  });
}
