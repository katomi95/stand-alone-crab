// ============================================================
//  MAIN / STATE MACHINE
// ============================================================
const Settings = { sens: 1 };
const wait = (ms) => new Promise(r => setTimeout(r, ms));

const Game = {
  state: 'boot', scene: null, cam: null, renderer: null, clock: null,
  particles: null, combatTimer: 0, maxSide: 0, startTime: 0, stage: 1,

  init() {
    const canvas = $('gl');
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.scene = new T.Scene();
    this.scene.fog = new T.FogExp2(0x0a1a26, 0.0135);
    this.scene.background = new T.Color(0x06101a);
    this.cam = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 600);
    this.cam.position.set(0, 6, -14);

    const hemi = new T.HemisphereLight(0x4b9ec0, 0x0b1620, 1.35); this.scene.add(hemi);
    const dir = new T.DirectionalLight(0x8fd8f0, 1.15); dir.position.set(20, 60, 10); this.scene.add(dir);
    this.dir = dir;
    const key = new T.PointLight(0x2ad4ff, 150, 46, 2); this.scene.add(key); this.key = key;
    const fill = new T.PointLight(0xff5a3c, 70, 34, 2); this.scene.add(fill); this.fill = fill;
    const rim = new T.PointLight(0xbde8ff, 90, 30, 2); this.scene.add(rim); this.rim = rim;

    initMaterials();
    UI.init();
    Input.init(canvas);
    P.init(this.scene);
    this.particles = makeParticles(this.scene, 900, 60, 30);
    this.clock = new T.Clock();

    addEventListener('resize', () => {
      this.renderer.setSize(innerWidth, innerHeight);
      this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix();
    });
    canvas.addEventListener('click', () => {
      if (this.state === 'play') { Audio2.resume(); Input.requestLock(); }
    });
    document.addEventListener('pointerlockchange', () => {
      if (Input.locked) { this.lockEver = true; this.paused = false; $('pause').classList.remove('on'); }
      else if (this.state === 'play' && this.lockEver) { this.paused = true; $('pause').classList.add('on'); }
    });
    $('startBtn').addEventListener('click', () => this.begin());
    $('resumeBtn').addEventListener('click', () => { this.paused = false; $('pause').classList.remove('on'); Input.requestLock(); Audio2.resume(); });
    $('restartBtn').addEventListener('click', () => location.reload());
    $('skipBtn').addEventListener('click', () => { this.skipIntro = true; });

    this.state = 'title';
    this.buildTitleScene();
    this.loop();
  },

  buildTitleScene() {
    // a quiet, drowned skyline for the menu / opening
    World.clear(this.scene);
    World.bounds = { minX: -96, maxX: 96, minZ: -96, maxZ: 96 };
    makeGround(230, 0x121a22);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU, r = rnd(42, 92);
      makeBuilding(Math.cos(a) * r, Math.sin(a) * r, rnd(8, 18), rnd(8, 18), rnd(16, 54));
    }
    dressCity({ count: 20, r0: 34, r1: 86, pipes: 14 });
    makeHolo(0, 16, -40, '水 産 公 安 9 課', '#2ad4ff', 0.03);
    makeHolo(0, 11, -40, '磯は広大だわ', '#ff2e6a', 0.02);
    spawnCrowd(20, { x0: -80, x1: 80, z0: -50, z1: -10 }, { dir: 1, faceZ: 0 });
    this.titleT = 0;
    P.obj.visible = false;
  },

  async begin() {
    Audio2.init(); Audio2.resume();
    $('title').classList.add('gone');
    this.state = 'opening';
    Audio2.setMode('calm');
    UI.cine(true);
    $('skipBtn').classList.add('on');
    const lines = [
      ['西暦 20XX 年。', ''],
      ['海洋汚染、違法漁業、外来種、海洋ネットワーク犯罪。', ''],
      ['高度化する海の治安問題に対処するため、水産庁は特殊部隊を設立した。', ''],
      ['水産公安9課', '——— 通称『甲殻機動隊』'],
      ['隊員は全員、甲殻類である。', ''],
      ['全身を義殻化したカニ型捜査官、草薙モクズ少佐。', ''],
      ['彼女の身体に、生まれたときの部品は、もう一つも残っていない。', ''],
    ];
    for (const l of lines) {
      if (this.skipIntro) break;
      $('narr').innerHTML = `<div class="n1">${l[0]}</div><div class="n2">${l[1]}</div>`;
      $('narr').classList.add('on');
      await wait(3400);
      $('narr').classList.remove('on');
      await wait(450);
    }
    if (!this.skipIntro) {
      UI.bigText('磯は広大だわ', 'THE SHORE IS VAST', '#9ff4ff');
      Audio2.sfx('big');
      await wait(4200);
    }
    $('skipBtn').classList.remove('on');
    await UI.fade(1, 0.9); await wait(300);
    UI.cine(false);
    this.startTime = performance.now();
    this.stage = 1;
    Level.load(1);
    P.obj.visible = true;
    UI.show(true);
    this.state = 'play';
    this.ensureLock();
    await UI.fade(0, 1.0);
  },

  ensureLock() {
    Input.requestLock();
    setTimeout(() => {
      if (this.state === 'play' && !Input.locked && !this.lockEver) {
        $('pause').querySelector('.p1').textContent = 'CLICK TO ENGAGE';
        $('pause').classList.add('on');
      }
    }, 500);
  },

  async stageClear(next) {
    if (this.state !== 'play') return;
    this.state = 'cine';
    P.frozen = true;
    UI.cine(true);
    UI.bigText('SECTOR CLEAR', '区画制圧 — 転送中', '#39ff9e');
    Audio2.setMode('calm');
    await wait(3200);
    await UI.fade(1, 1.0);
    await wait(400);
    UI.cine(false);
    this.stage = next;
    Level.load(next);
    P.frozen = false;
    this.state = 'play';
    await UI.fade(0, 1.0);
  },

  async climax() {
    this.state = 'cine';
    P.frozen = true;
    Input.exitLock();
    UI.cine(true); UI.show(false);
    Audio2.setMode('climax');
    // clear the field
    Enemies.list.forEach(e => { if (!e.dead) killEnemy(e); });
    Shots.list.forEach(s => World.root.remove(s.obj)); Shots.list.length = 0;
    Level.crowdSpeed = 0.15;

    const say = async (who, name, text, dur) => {
      $('cinetext').innerHTML = `<div class="cn" style="--cc:${(PORTRAITS[who] || PORTRAITS.sys).c}">${name}</div><div class="ct">${text}</div>`;
      $('cinetext').classList.add('on');
      Audio2.blip(700, 0.05, 'sine', 0.06);
      await wait(dur || (1600 + text.length * 95));
    };
    const narr = async (text, dur) => {
      $('cinetext').innerHTML = `<div class="ct nar">${text}</div>`;
      $('cinetext').classList.add('on');
      await wait(dur || (1800 + text.length * 85));
    };

    await wait(900);
    await narr('起点ログ、復元完了。');
    await narr('最初の投稿：「最近カニって右に歩いてない？」');
    await narr('投稿者は、特に何も考えていなかった。');
    await narr('AIニュースサイトが転載し、まとめサイトが拡散し、テレビが報道した。');
    await narr('専門家がコメントし、行政が調査委員会を設置した。');
    await narr('そしてカニたち自身が——「どうやら右に歩くのが普通らしい」と思い込み、');
    await narr('本当に、右へ歩き始めた。');
    await wait(600);
    await narr('《笑い蟹》は、実在しなかった。');
    await narr('黒幕はいない。情報が、そのまま現実になっただけだ。', 4200);
    $('cinetext').classList.remove('on');
    await wait(1200);

    await say('tachikoma', 'タラバコマ', '少佐');
    await say('tachikoma', 'タラバコマ', 'ゴーストって何なんでしょうね');
    await say('major', '草薙モクズ 少佐', '知らないわ');
    await say('tachikoma', 'タラバコマ', 'じゃあ甲殻って？');
    await say('major', '草薙モクズ 少佐', 'それはあるでしょ');
    await say('tachikoma', 'タラバコマ', 'でも……脱皮したら？');
    $('cinetext').classList.remove('on');
    await wait(3400);   // 沈黙

    // 脱皮
    Audio2.sfx('molt');
    UI.flash('#ffffff', 0.9);
    dropShell(P.pos, P.obj.rotation.y);
    P.camShake = 1.4;
    let o = 1;
    const fadeOut = setInterval(() => { o -= 0.03; setCrabOpacity(P.obj, Math.max(0, o)); if (o <= 0) { clearInterval(fadeOut); P.obj.visible = false; } }, 30);
    await wait(2600);
    Audio2.setMode('none');
    await UI.fade(1, 2.2);
    await wait(900);
    this.ending();
  },

  ending() {
    this.state = 'ending';
    UI.cine(false);
    $('cinetext').classList.remove('on');
    const t = Math.floor((performance.now() - this.startTime) / 1000);
    $('endTitle').textContent = 'GHOST OUT OF THE SHELL';
    $('endStats').innerHTML = `
      <div>作戦時間 <b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b></div>
      <div>最高横歩き速度 <b>${Game.maxSide.toFixed(1)} CRAB/s</b></div>
      <div>甲殻損壊 <b>${P.deaths}</b> 回</div>
      <div>脱皮 <b>${P.molted ? 2 : 1}</b> 回</div>`;
    $('end').classList.add('on');
    setTimeout(() => { $('endCredits').classList.add('on'); $('endStats').classList.add('on'); Audio2.init(); Audio2.setMode('credits'); }, 3000);
    $('fade').style.opacity = 0;
  },

  loop() {
    requestAnimationFrame(() => this.loop());
    let dt = Math.min(this.clock.getDelta(), 0.05);
    Audio2.tick();

    if (this.state === 'title') {
      this.titleT += dt;
      const a = this.titleT * 0.06;
      this.cam.position.set(Math.cos(a) * 25, 11 + Math.sin(this.titleT * 0.2) * 1.5, Math.sin(a) * 25);
      this.cam.lookAt(0, 8, 0);
      updateCrowd(dt);
    } else if (this.state === 'opening') {
      this.titleT += dt;
      const k = clamp(this.titleT * 0.026, 0, 1);
      this.cam.position.set(lerp(-22, 22, k), 7.5 + Math.sin(this.titleT * 0.25) * 0.7, lerp(-6, -20, k));
      this.cam.lookAt(0, 12, -40);
      updateCrowd(dt);
    } else if (this.state === 'play' && !this.paused) {
      if (this.combatTimer > 0) {
        this.combatTimer -= dt;
        if (this.combatTimer <= 0 && Audio2.mode === 'combat') Audio2.setMode(this.stage === 3 ? 'boss' : 'stealth');
      }
      P.update(dt, this.cam);
      updateEnemies(dt);
      updateShots(dt);
      updateCrowd(dt);
      Level.update(dt);
      UI.update(dt);
      this.maxSide = Math.max(this.maxSide, Math.abs(P.side));
      this.updateWaypoint();
    } else if (this.state === 'cine') {
      // slow orbit around the Major
      this.titleT += dt;
      const a = this.titleT * 0.22;
      const cx = P.pos.x + Math.cos(a) * 7.5, cz = P.pos.z + Math.sin(a) * 7.5;
      this.cam.position.lerp(new T.Vector3(cx, 3.0 + Math.sin(this.titleT * 0.4) * 0.5, cz), 1 - Math.exp(-3 * dt));
      this.cam.lookAt(P.pos.x, 1.35, P.pos.z);
      this.cam.fov = damp(this.cam.fov, 42, 2, dt); this.cam.updateProjectionMatrix();
      updateCrowd(dt); updateEnemies(dt); updateShots(dt);
      updateCrabAnim(P.obj, dt, { speed: 0, sideSpeed: 0 });
      UI.update(dt);
    }

    // lights follow the action
    const lx = this.state === 'play' ? P.pos.x : this.cam.position.x;
    const lz = this.state === 'play' ? P.pos.z : this.cam.position.z;
    this.key.position.set(lx + 4, 7, lz + 3);
    this.fill.position.set(lx - 5, 3.4, lz - 4);
    this.rim.position.set(lx, 5.5, lz + 6);
    this.dir.intensity = 1.05 + Math.sin(performance.now() * 0.0007) * 0.18;
    updateParticles(this.particles, dt, this.cam.position);
    // neon flicker
    for (const s of SIGNS) {
      if (!s.userData.flicker || !s.userData.mats) continue;
      const n = Math.sin(performance.now() * 0.013 + s.userData.seed);
      const o = n > 0.86 ? 0.25 : 1;
      s.userData.mats[0].opacity = o; s.userData.mats[1].opacity = o;
    }
    this.renderer.render(this.scene, this.cam);
    Input.endFrame();
  },

  updateWaypoint() {
    const wp = $('waypoint');
    const m = Level.marker;
    if (!m) { wp.classList.remove('on'); return; }
    const v = new T.Vector3(m.x, 2.5, m.z).project(this.cam);
    const dist = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
    let x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    const behind = v.z > 1;
    if (behind) { x = innerWidth - x; y = innerHeight - 60; }
    x = clamp(x, 40, innerWidth - 40); y = clamp(y, 60, innerHeight - 90);
    wp.style.transform = `translate(${x}px,${y}px)`;
    wp.innerHTML = `<div class="wpd">◆</div><div class="wpt">${m.label}<br>${dist.toFixed(0)}m</div>`;
    wp.classList.add('on');
    wp.classList.toggle('behind', behind);
  }
};

// debug hooks (also handy for anyone poking at the console)
window.__G = Game; window.__P = P; window.__L = Level; window.__E = Enemies;
window.__H = Hackables; window.__kill = killEnemy; window.__C = Crowd; window.__S = Shots; window.__W = World;

addEventListener('load', () => {
  try { Game.init(); }
  catch (err) {
    document.body.innerHTML = '<pre style="color:#f66;padding:24px;font:13px monospace">起動失敗 / BOOT FAILURE\n' + (err && err.stack || err) + '</pre>';
  }
});
