// ============================================================
//  WORLD BUILDING HELPERS
// ============================================================
const MAT = {};
function initMaterials() {
  MAT.hull = new T.MeshStandardMaterial({ color: 0x232b36, roughness: 0.72, metalness: 0.45 });
  MAT.hull2 = new T.MeshStandardMaterial({ color: 0x161c24, roughness: 0.85, metalness: 0.3 });
  MAT.concrete = new T.MeshStandardMaterial({ color: 0x252c35, roughness: 0.95, metalness: 0.05 });
  MAT.rust = new T.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9, metalness: 0.25 });
  MAT.pipe = new T.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.88, metalness: 0.32 });
  MAT.glassNeon = new T.MeshStandardMaterial({ color: 0x061018, roughness: 0.25, metalness: 0.6, transparent: true, opacity: 0.85 });
  MAT.groundMat = null;
}
function emissiveMat(color, intensity) {
  return new T.MeshStandardMaterial({ color: 0x05070a, emissive: color, emissiveIntensity: intensity || 1.6, roughness: 0.4, metalness: 0.1 });
}

let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  _glowTex = new T.CanvasTexture(c);
  return _glowTex;
}
function glowSprite(color, size, opacity) {
  const m = new T.SpriteMaterial({ map: glowTexture(), color: color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: opacity === undefined ? 0.8 : opacity });
  const s = new T.Sprite(m); s.scale.set(size, size, 1);
  return s;
}

// --- canvas text texture (vertical or horizontal neon sign) ---
function signTexture(text, opt) {
  opt = opt || {};
  const vertical = !!opt.vertical;
  const fs = opt.fontSize || 84;
  const pad = 26;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `700 ${fs}px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif`;
  if (vertical) {
    c.width = fs + pad * 2; c.height = text.length * fs * 1.06 + pad * 2;
  } else {
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + pad * 2; c.height = fs * 1.5 + pad * 2;
  }
  g.font = font;
  g.fillStyle = opt.bg || 'rgba(4,7,12,0.92)';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = opt.color || '#33f0ff'; g.lineWidth = 3;
  g.strokeRect(6, 6, c.width - 12, c.height - 12);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = opt.color || '#33f0ff'; g.shadowBlur = 26;
  g.fillStyle = opt.textColor || '#eafcff';
  if (vertical) {
    for (let i = 0; i < text.length; i++) g.fillText(text[i], c.width / 2, pad + fs * 0.55 + i * fs * 1.06);
  } else {
    g.fillText(text, c.width / 2, c.height / 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.userData = { w: c.width, h: c.height };
  return tex;
}
// double-sided sign that reads correctly from BOTH sides (no mirrored kanji)
function neonSign(text, opt) {
  opt = opt || {};
  const tex = signTexture(text, opt);
  const scale = opt.scale || 0.016;
  const w = tex.userData.w * scale, h = tex.userData.h * scale;
  const g = new T.Group();
  const geo = new T.PlaneGeometry(w, h);
  const mats = [];
  for (let i = 0; i < 2; i++) {
    const m = new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.FrontSide, toneMapped: false });
    const mesh = new T.Mesh(geo, m);
    mesh.rotation.y = i * PI;
    mesh.position.z = i ? -0.06 : 0.06;
    g.add(mesh); mats.push(m);
  }
  const back = new T.Mesh(new T.PlaneGeometry(w * 1.02, h * 1.02), new T.MeshBasicMaterial({ color: 0x04070c, toneMapped: false }));
  g.add(back);
  const gl = glowSprite(new T.Color(opt.color || '#33f0ff'), Math.max(w, h) * 1.5, 0.20);
  g.add(gl);
  g.userData.flicker = Math.random() < 0.28;
  g.userData.seed = Math.random() * 10;
  g.userData.mats = mats;
  SIGNS.push(g);
  return g;
}
const SIGNS = [];

// --- generic world container ---
const World = {
  root: null, colliders: [], props: [], bounds: { minX: -120, maxX: 120, minZ: -120, maxZ: 120 },
  clear(scene) {
    if (this.root) { scene.remove(this.root); disposeTree(this.root); }
    this.root = new T.Group(); scene.add(this.root);
    this.colliders = []; this.props = []; SIGNS.length = 0;
  },
  add(o) { this.root.add(o); return o; },
  // box collider (world axis aligned)
  collide(x, z, hx, hz, tag) { this.colliders.push({ x, z, hx, hz, tag: tag || '' }); },
};
function disposeTree(o) {
  o.traverse(n => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) {
      const ms = Array.isArray(n.material) ? n.material : [n.material];
      ms.forEach(m => { if (m.map && m.map.dispose && m.map !== glowTexture()) m.map.dispose(); m.dispose(); });
    }
  });
}

// --- building blocks ---
function slab(w, h, d, mat, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat || MAT.concrete);
  m.position.set(x, y, z);
  return m;
}
function makeBuilding(x, z, w, d, h, opt) {
  opt = opt || {};
  const g = new T.Group();
  const body = slab(w, h, d, MAT.hull, 0, h / 2, 0);
  g.add(body);
  // window strips / neon lines
  const nCols = Math.max(2, Math.floor(h / 8));
  const col = opt.color || pick([0x2ad4ff, 0xff2e6a, 0x39ff9e, 0xffb830, 0x8b5cff]);
  for (let i = 0; i < nCols; i++) {
    const y = 2.2 + i * (h - 3) / nCols;
    const stripe = new T.Mesh(new T.BoxGeometry(w * 1.005, 0.13, d * 1.005), emissiveMat(col, rnd(1.0, 2.6)));
    stripe.position.y = y; g.add(stripe);
  }
  // vertical accent
  const va = new T.Mesh(new T.BoxGeometry(0.22, h * 0.8, 0.22), emissiveMat(col, 2.4));
  va.position.set(w / 2 * 0.9, h * 0.45, d / 2 * 0.9); g.add(va);
  const gl = glowSprite(new T.Color(col), Math.max(w, d) * 1.4, 0.10);
  gl.position.y = h * 0.5; g.add(gl);
  g.position.set(x, 0, z);
  World.add(g);
  World.collide(x, z, w / 2, d / 2, 'building');
  return g;
}
function makeContainer(x, z, ry, col) {
  const g = new T.Group();
  const w = 5.2, h = 2.6, d = 2.4;
  const mat = new T.MeshStandardMaterial({ color: col || pick([0x25404f, 0x4a2b28, 0x2c4030, 0x3a3340]), roughness: 0.88, metalness: 0.3 });
  g.add(slab(w, h, d, mat, 0, h / 2, 0));
  for (let i = -2; i <= 2; i++) {
    const rib = slab(0.12, h * 0.94, d * 1.02, MAT.hull2, i * 1.0, h / 2, 0); g.add(rib);
  }
  const st = new T.Mesh(new T.BoxGeometry(w * 0.4, 0.06, 0.06), emissiveMat(0x39ff9e, 1.4));
  st.position.set(0, h * 0.8, d / 2 + 0.02); g.add(st);
  g.position.set(x, 0, z); g.rotation.y = ry || 0;
  World.add(g);
  const c = Math.abs(Math.cos(ry || 0)), s = Math.abs(Math.sin(ry || 0));
  World.collide(x, z, (w / 2) * c + (d / 2) * s, (w / 2) * s + (d / 2) * c, 'crate');
  return g;
}
function makePipe(x, z, len, r, ry, y) {
  const geo = new T.CylinderGeometry(r, r, len, 10, 1, true);
  const m = new T.Mesh(geo, MAT.pipe);
  m.rotation.z = PI / 2; m.rotation.y = 0;
  const g = new T.Group(); g.add(m);
  g.position.set(x, y === undefined ? 6 : y, z); g.rotation.y = ry || 0;
  // glowing joint
  for (let i = -1; i <= 1; i += 2) {
    const j = new T.Mesh(new T.TorusGeometry(r * 1.15, r * 0.16, 6, 12), emissiveMat(0x2ad4ff, 1.2));
    j.rotation.y = PI / 2; j.position.x = i * len * 0.36; g.add(j);
  }
  World.add(g);
  return g;
}
function makeHolo(x, y, z, text, color, scale) {
  const s = neonSign(text, { color: color || '#33f0ff', scale: scale || 0.02, vertical: text.length > 7 ? false : false });
  s.position.set(x, y, z);
  s.userData.holo = true;
  World.add(s);
  return s;
}
function makeGround(size, color) {
  const geo = new T.PlaneGeometry(size, size, 1, 1);
  const mat = new T.MeshStandardMaterial({ color: color || 0x090d12, roughness: 0.94, metalness: 0.15 });
  const m = new T.Mesh(geo, mat); m.rotation.x = -PI / 2; m.receiveShadow = false;
  World.add(m);
  // grid lines
  const grid = new T.GridHelper(size, Math.floor(size / 6), 0x1a4a5a, 0x0e2630);
  grid.position.y = 0.02;
  grid.material.transparent = true; grid.material.opacity = 0.5;
  World.add(grid);
  // wet reflective puddles
  for (let i = 0; i < 26; i++) {
    const r = rnd(1.5, 5);
    const p = new T.Mesh(new T.CircleGeometry(r, 12), new T.MeshStandardMaterial({ color: 0x0a1a22, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.55 }));
    p.rotation.x = -PI / 2; p.position.set(rnd(-size / 2, size / 2), 0.03, rnd(-size / 2, size / 2));
    World.add(p);
  }
  return m;
}
function makeWall(x, z, w, d, h, mat) {
  const m = slab(w, h, d, mat || MAT.concrete, x, h / 2, z);
  World.add(m);
  World.collide(x, z, w / 2, d / 2, 'wall');
  // neon trim
  const trim = slab(w * 1.01, 0.08, d * 1.01, emissiveMat(0xff2e6a, 1.2), x, h - 0.3, z);
  World.add(trim);
  return m;
}

// --- underwater particulate ---
function makeParticles(scene, count, area, height) {
  const g = new T.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const spd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = rnd(-area, area); pos[i * 3 + 1] = rnd(0, height); pos[i * 3 + 2] = rnd(-area, area);
    spd[i] = rnd(0.25, 1.4);
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ color: 0x9fe8ff, size: 0.14, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending, map: glowTexture() });
  const p = new T.Points(g, mat);
  p.userData = { spd, area, height };
  p.frustumCulled = false;
  scene.add(p);
  return p;
}
function updateParticles(p, dt, center) {
  const pos = p.geometry.attributes.position.array;
  const { spd, area, height } = p.userData;
  for (let i = 0; i < spd.length; i++) {
    pos[i * 3 + 1] += spd[i] * dt;
    pos[i * 3] += Math.sin(performance.now() * 0.0004 + i) * dt * 0.3;
    if (pos[i * 3 + 1] > height) {
      pos[i * 3 + 1] = 0;
      pos[i * 3] = center.x + rnd(-area, area);
      pos[i * 3 + 2] = center.z + rnd(-area, area);
    }
  }
  p.geometry.attributes.position.needsUpdate = true;
}

// --- collision resolution: circle vs AABBs ---
function resolveCollision(pos, radius) {
  let hit = false;
  for (let i = 0; i < World.colliders.length; i++) {
    const c = World.colliders[i];
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const px = c.hx + radius - Math.abs(dx);
    const pz = c.hz + radius - Math.abs(dz);
    if (px > 0 && pz > 0) {
      hit = true;
      if (px < pz) pos.x += (dx >= 0 ? px : -px);
      else pos.z += (dz >= 0 ? pz : -pz);
    }
  }
  const b = World.bounds;
  pos.x = clamp(pos.x, b.minX, b.maxX); pos.z = clamp(pos.z, b.minZ, b.maxZ);
  return hit;
}
function inNarrowSpace(pos) {
  // detect corridor: colliders on both x sides within 3.2
  let left = false, right = false;
  for (let i = 0; i < World.colliders.length; i++) {
    const c = World.colliders[i];
    if (c.tag !== 'wall') continue;          // only hand-placed corridors count
    if (Math.abs(pos.z - c.z) > c.hz + 1.4) continue;
    const dx = pos.x - c.x;
    if (dx > 0 && dx - c.hx < 5.0) right = true;
    if (dx < 0 && -dx - c.hx < 5.0) left = true;
  }
  return left && right;
}
