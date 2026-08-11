// ============================================================
//  STAGES & STORY
// ============================================================
const Story = {
  flags: {},
  flag(f) { this.flags[f] = true; },
  has(f) { return !!this.flags[f]; }
};

const TACHI_LINES = [
  ['ねえ少佐ぁ。僕たちってカニなんですか？', 'タラバガニはヤドカリの仲間らしいですよ。'],
  ['じゃあ僕の「カニらしさ」って、どこにあるんでしょう？', '脚の本数ですか？　それとも、そう呼ばれてることですか？'],
  ['甲殻が交換可能なら、僕は僕のままなんでしょうか。', '昨日の僕の部品、もう三割くらい入れ替わってるんですけど。'],
  ['少佐の義殻、新型ですよね。', '……前の殻に入ってた少佐と、今の少佐は、同じ人ですか？'],
  ['脱皮した殻って、あれ、死体なんでしょうか。', 'それとも、ただの引っ越し跡なんでしょうか。'],
  ['ヤドカリ捜査官は「この殻が気に入ってる」って言うんです。', '気に入るって、自分の一部に対して使う言葉じゃないですよね。'],
  ['群衆が右に歩いてます。', '誰も命令してないのに、全員が同じ方向に。……これ、僕たちのAIと何が違うんですか？'],
];
let tachiIdx = 0;
function tachikomaMusing() {
  const pair = TACHI_LINES[tachiIdx % TACHI_LINES.length]; tachiIdx++;
  UI.comms('tachikoma', 'タラバコマ', pair[0]);
  setTimeout(() => UI.comms('tachikoma', 'タラバコマ', pair[1]), 4200);
}
const OS_NOTIFS = [
  ['義殻アップデートがあります', 'SHELL OS 11.4.2 — 再起動が必要です。作戦中の再起動は推奨されません。'],
  ['この義殻はサポート期間を終了しました', 'セキュリティ更新は提供されません。新しい殻へ移行してください。'],
  ['再起動要求', '外骨格ドライバの更新を適用するには再起動が必要です。［後で］［後で］'],
  ['ストレージの空き容量が不足しています', '記憶野の一部を外部殻にバックアップしますか？'],
  ['歩行方向の同期が完了しました', '推奨進行方向：右。※この設定は誰も変更していません。'],
];
let notifIdx = 0;

// --- objective marker ---
let markerObj = null;
function setMarker(x, z, label, r) {
  Level.marker = { x, z, r: r || 5.0, label: label || '' };
  if (!markerObj) {
    markerObj = new T.Group();
    const cyl = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 14, 18, 1, true),
      new T.MeshBasicMaterial({ color: 0x2ad4ff, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, toneMapped: false }));
    cyl.position.y = 7; markerObj.add(cyl);
    const ring = new T.Mesh(new T.TorusGeometry(2.4, 0.09, 6, 32), new T.MeshBasicMaterial({ color: 0x9ff4ff, toneMapped: false }));
    ring.rotation.x = PI / 2; ring.position.y = 0.2; markerObj.add(ring);
    const ring2 = ring.clone(); ring2.position.y = 3.2; ring2.scale.setScalar(0.7); markerObj.add(ring2);
    markerObj.add(glowSprite(new T.Color(0x2ad4ff), 7, 0.35));
    markerObj.userData = { ring, ring2 };
    Game.scene.add(markerObj);
  }
  markerObj.visible = true;
  markerObj.position.set(x, 0, z);
}
function clearMarker() { Level.marker = null; if (markerObj) markerObj.visible = false; }
function atMarker() {
  const m = Level.marker; if (!m) return false;
  return Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < m.r;
}

// --- hack terminal prop ---
function makeTerminal(x, z, ry, color) {
  const g = new T.Group();
  const base = slab(1.6, 0.4, 1.2, MAT.hull2, 0, 0.2, 0); g.add(base);
  const post = slab(0.9, 2.0, 0.5, MAT.hull, 0, 1.2, 0); g.add(post);
  const scr = new T.Mesh(new T.PlaneGeometry(1.5, 1.0), new T.MeshBasicMaterial({ color: color || 0x2ad4ff, transparent: true, opacity: 0.75, toneMapped: false }));
  scr.position.set(0, 2.1, 0.3); scr.rotation.x = -0.35; g.add(scr);
  const gl = glowSprite(new T.Color(color || 0x2ad4ff), 4, 0.4); gl.position.set(0, 2.1, 0.3); g.add(gl);
  g.position.set(x, 0, z); g.rotation.y = ry || 0;
  World.add(g);
  World.collide(x, z, 0.9, 0.7, 'prop');
  g.userData.screen = scr;
  return g;
}

// --- shared district dressing ---
function dressCity(opt) {
  const ads = opt.ads || ['義殻専門店', '殻交換 30%OFF', '天然殻 高価買取', '脱皮中につき休業',
    '海底ネット 常時接続', '甲殻ローン 審査なし', '第七区 水質良好', '中古殻 保証付き',
    '正規義殻取扱店', '殻あわせ 24H', 'あなたの殻、まだ使えます'];
  for (let i = 0; i < (opt.count || 14); i++) {
    const a = pick(ads);
    const s = neonSign(a, {
      color: pick(['#33f0ff', '#ff2e6a', '#39ff9e', '#ffb830', '#8b5cff']),
      scale: rnd(0.012, 0.026)
    });
    const ang = rnd(0, TAU), rad = rnd(opt.r0 || 26, opt.r1 || 78);
    s.position.set(Math.cos(ang) * rad, rnd(4, 17), Math.sin(ang) * rad);
    s.rotation.y = -ang + PI / 2 + rnd(-0.6, 0.6);
    World.add(s);
  }
  for (let i = 0; i < (opt.pipes || 10); i++) {
    makePipe(rnd(-70, 70), rnd(-70, 70), rnd(14, 34), rnd(0.25, 0.7), rnd(0, PI), rnd(7, 16));
  }
}

// ============================================================
const Level = {
  id: 0, phase: 0, t: 0, kills: 0, marker: null, respawn: { x: 0, z: 0 },
  camDist: 8.2, crowdSpeed: 1, moltedShell: null, forceMoltHint: false,
  nextTachi: 26, nextNotif: 45, data: null,

  load(id) {
    this.id = id; this.phase = 0; this.t = 0; this.kills = 0;
    this.marker = null; this.moltedShell = null; this.crowdSpeed = 1;
    this.nextTachi = 22; this.nextNotif = 40;
    Enemies.list.length = 0; Shots.list.length = 0; Crowd.list.length = 0;
    Hackables.clear();
    World.clear(Game.scene);
    initMaterials();
    if (markerObj) { Game.scene.remove(markerObj); markerObj = null; }
    STAGES[id].build();
    this.data = STAGES[id];
    STAGES[id].start();
  },
  update(dt) {
    this.t += dt;
    if (markerObj && markerObj.visible) {
      markerObj.userData.ring.rotation.z += dt * 1.2;
      markerObj.userData.ring2.rotation.z -= dt * 1.8;
      markerObj.position.y = Math.sin(this.t * 2) * 0.15;
      // fade the beacon out when the Major is standing in it (don't block the view)
      const d = Math.hypot(P.pos.x - markerObj.position.x, P.pos.z - markerObj.position.z);
      const k = clamp((d - 4) / 8, 0.06, 1);
      markerObj.traverse(o => {
        if (o.material && o.material.opacity !== undefined && o.userData.baseOp === undefined) o.userData.baseOp = o.material.opacity;
        if (o.material && o.userData.baseOp !== undefined) { o.material.transparent = true; o.material.opacity = o.userData.baseOp * k; }
      });
    }
    // ambient chatter
    this.nextTachi -= dt;
    if (this.nextTachi <= 0 && !UI.commsActive && Game.state === 'play') { this.nextTachi = rnd(48, 72); tachikomaMusing(); }
    this.nextNotif -= dt;
    if (this.nextNotif <= 0 && Game.state === 'play') {
      this.nextNotif = rnd(55, 90);
      const n = OS_NOTIFS[notifIdx % OS_NOTIFS.length]; notifIdx++;
      UI.notif(n[0], n[1]);
    }
    if (this.data && this.data.update) this.data.update(dt);
  }
};

// ============================================================
//  STAGE 1 — 海底都市 第七区
// ============================================================
const STAGES = {};
STAGES[1] = {
  name: '海底都市 第七区 / SEABED DISTRICT 07',
  build() {
    World.bounds = { minX: -96, maxX: 96, minZ: -96, maxZ: 96 };
    makeGround(230, 0x080c11);
    // perimeter towers
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + rnd(-0.08, 0.08), r = rnd(52, 88);
      makeBuilding(Math.cos(a) * r, Math.sin(a) * r, rnd(8, 18), rnd(8, 18), rnd(14, 46));
    }
    // plaza props
    for (let i = 0; i < 16; i++) makeContainer(rnd(-42, 42), rnd(-42, 42), rnd(0, PI));
    // ---- 一本道 (the corridor of shame) ----
    for (let i = 0; i < 9; i++) {
      makeWall(-4.6, 22 + i * 5.2, 1.2, 5.0, 6.5, MAT.hull2);
      makeWall(4.6, 22 + i * 5.2, 1.2, 5.0, 6.5, MAT.hull2);
    }
    const sg = neonSign('一 本 道', { color: '#ff2e6a', scale: 0.02 });
    sg.position.set(0, 7.6, 20); World.add(sg);
    const sg2 = neonSign('横歩き禁止区間', { color: '#ffb830', scale: 0.013 });
    sg2.position.set(0, 5.6, 20.4); World.add(sg2);
    dressCity({ count: 16, r0: 24, r1: 80, pipes: 12 });
    makeHolo(0, 12, -34, '水産公安9課', '#2ad4ff', 0.03);
    makeHolo(0, 9.2, -34, '甲 殻 機 動 隊', '#ff2e6a', 0.024);
    // crowd
    spawnCrowd(24, { x0: -85, x1: 85, z0: -40, z1: 12 }, { dir: 1, faceZ: 0 });
    Level.respawn = { x: 0, z: -10 };
  },
  start() {
    P.reset(0, -14, 0);
    Audio2.setMode('calm');
    UI.setObjective('第七区の異常を確認 — <b>横歩きで移動</b>');
    setMarker(52, -6, 'CHECKPOINT');
    setTimeout(() => UI.comms('barnacle', 'フジツボ課長', '少佐、第七区で歩行同期異常。市民が全員、右へ横歩きしている。原因は不明だ。'), 1200);
    setTimeout(() => UI.comms('lobster', '伊勢エビ', '少佐、まず身体を慣らしてください。A/D で横歩き、Shift で高速横歩き。前後は……まあ、カニなんで。'), 7000);
    setTimeout(() => UI.warn('MOVEMENT PROTOCOL', 'A/D 横歩き ・ Shift 高速 ・ W/S 前後（低速）・ Space 回避'), 9000);
  },
  update(dt) {
    const L = Level;
    if (L.phase === 0 && atMarker()) {
      L.phase = 1; clearMarker();
      L.respawn = { x: 40, z: -6 };
      UI.setObjective('歩行同期異常の市民を <b>3体 調査</b> — [E] 長押し');
      UI.comms('major', '草薙モクズ 少佐', '……速いわね、この身体。前に進めないけど。');
      // three "citizens" to scan
      const spots = [[36, -26], [22, 6], [50, 14]];
      spots.forEach((s, i) => {
        const c = makeCrab({ simple: true, scale: 0.8, shell: 0x6a3a26, accent: 0x40708a, eye: 0x101010, rough: 0.95 });
        c.position.set(s[0], 0, s[1]); c.rotation.y = 0; World.add(c);
        c.userData.scanIdle = true;
        Hackables.add({
          pos: new T.Vector3(s[0], 0, s[1]), obj: c, range: 5.5, time: 1.5,
          label: '市民スキャン', sub: 'CIVILIAN NEURAL PROBE',
          onHack: () => {
            L.scans = (L.scans || 0) + 1;
            const msgs = [
              ['神経ログ解析', ['「右に歩くのが普通らしい」', '出典：不明。伝聞。', '本人はそれを、自分の意思だと認識している。']],
              ['神経ログ解析', ['「みんなが右に歩いているから」', '観測：この個体は、他個体の観測結果を根拠にしている。', '他個体も同じ根拠を持っている。']],
              ['神経ログ解析', ['「ニュースで見た」', '該当ニュースの一次情報は、SNSの投稿一件。', '投稿者は現在、右に歩いている。']],
            ];
            const m = msgs[(L.scans - 1) % 3];
            UI.hackReport(m[0], m[1], '#39ff9e');
            UI.setObjective(`歩行同期異常の市民を <b>3体 調査</b> — ${L.scans}/3`);
            if (L.scans >= 3) {
              L.phase = 2;
              setTimeout(() => this.toCombat(), 2200);
            }
          }
        });
      });
    }
    if (L.phase === 3 && L.kills >= 4) {
      L.phase = 4;
      UI.setObjective('通信中継端末をハック — <b>北の一本道の先</b>');
      setMarker(0, 68, 'TERMINAL');
      Audio2.setMode('calm');
      UI.comms('lobster', '伊勢エビ', '端末は北の突き当たりです。……ああ、少佐、そこ一本道ですよ。横歩き、使えません。');
      const term = makeTerminal(0, 70, PI, 0xff2e6a);
      Hackables.add({
        pos: new T.Vector3(0, 0, 68.6), obj: term, range: 6, time: 2.6,
        label: '中継端末ハック', sub: 'RELAY NODE / 第七区 通信塔',
        onHack: () => {
          UI.hackReport('TRACE COMPLETE — 発信源特定', [
            '歩行同期命令の発信源を逆探知。……命令は、存在しない。',
            'あるのは大量の「引用」だけ。全員が、誰かの言葉を引用している。',
            '最古の引用元に、署名。——《笑い蟹》'
          ], '#ff2e6a');
          Story.flag('stage1_done');
          setTimeout(() => Game.stageClear(2), 8000);
        }
      });
    }
  },
  toCombat() {
    Level.phase = 3;
    Audio2.setMode('combat');
    UI.setObjective('暴走個体を排除 — <b>0/4</b>');
    UI.bigText('HOSTILE SHELLS DETECTED', '暴走個体 4体 — 交戦許可', '#ff2e5a');
    UI.comms('barnacle', 'フジツボ課長', '我々の仕事はスタンドプレーから生じるチームワークだ。……つまり、各自勝手に横へ動け。');
    setTimeout(() => UI.warn('CAVITATION CANNON — 水撃砲', '右クリックで遠距離攻撃（着弾点に衝撃波）／左クリックはハサミ'), 1200);
    setTimeout(() => UI.comms('lobster', '伊勢エビ', '少佐、ハサミだけで突っ込まないでください。右クリック、水撃砲です。鋏を鳴らして気泡をぶつけるやつ。'), 9000);
    const spots = [[24, -18], [46, -20], [52, 18], [28, 22]];
    spots.forEach(s => spawnEnemy('soldier', s[0], s[1], {
      aggro: true, onDeath: () => UI.setObjective(`暴走個体を排除 — <b>${Level.kills}/4</b>`)
    }));
    setTimeout(() => UI.comms('major', '草薙モクズ 少佐', '撃たれる前に、横へ。カニに前進はないのよ。'), 3000);
  }
};

// ============================================================
//  STAGE 2 — 義殻商店街（ステルス）
// ============================================================
STAGES[2] = {
  name: '義殻商店街 / PROSTHETIC-SHELL ARCADE',
  build() {
    World.bounds = { minX: -92, maxX: 92, minZ: -34, maxZ: 34 };
    makeGround(220, 0x070a0f);
    // shop rows on both sides of a long east-west street
    const shopNames = ['義殻専門店', '殻交換 30%OFF', '天然殻 高価買取', '脱皮中につき休業',
      '中古殻 買取査定', '甲殻整備工場', '殻内クリーニング', '義肢・鋏 専門',
      'ヤドカリ物件 仲介', '殻ローン相談所', '甲殻ハック対策済', '天然殻の会'];
    for (let i = 0; i < 16; i++) {
      const x = -80 + i * 10.5;
      for (const zs of [-1, 1]) {
        const h = rnd(9, 22);
        makeBuilding(x, zs * 21, 9.4, 12, h, {});
        const s = neonSign(shopNames[(i + (zs > 0 ? 3 : 0)) % shopNames.length], {
          color: pick(['#33f0ff', '#ff2e6a', '#39ff9e', '#ffb830']), scale: 0.017
        });
        s.position.set(x, rnd(5, 9), zs * 14.4);
        s.rotation.y = zs > 0 ? PI : 0;
        World.add(s);
      }
    }
    for (let i = 0; i < 22; i++) makeContainer(rnd(-78, 78), rnd(-9, 9), Math.random() < 0.5 ? 0 : PI / 2);
    for (let i = 0; i < 12; i++) makePipe(rnd(-80, 80), rnd(-30, 30), rnd(16, 30), rnd(0.3, 0.8), rnd(0, PI), rnd(8, 18));
    makeHolo(-40, 12, 0, '第七区 商店街', '#8b5cff', 0.03);
    makeHolo(20, 14, 0, '殻は、次の身体', '#ff2e6a', 0.022);
    Level.respawn = { x: -74, z: 0 };
  },
  start() {
    P.reset(-74, 0, PI / 2);
    P.camoGauge = P.camoMax;
    Audio2.setMode('stealth');
    UI.setObjective('発見されずに商店街を東へ — <b>Q:光学迷彩</b>');
    setMarker(-8, 0, 'ZONE A');
    UI.bigText('STAGE 02', '義殻商店街 — 潜入', '#8b5cff');
    setTimeout(() => UI.comms('hermit', 'ヤドカリ捜査官', '少佐、この先は密漁組合の縄張りです。俺はこの殻が気に入ってるんで、正面からは行きませんよ。'), 1800);
    setTimeout(() => UI.comms('major', '草薙モクズ 少佐', '光学迷彩は Q。ただし——動けば輪郭が出る。止まっていれば、いない。'), 7500);
    setTimeout(() => UI.warn('THERMOPTIC PROTOCOL', '静止中：完全遮蔽 ／ 移動中：輪郭露出'), 9500);
    // patrols
    [[-46, -6], [-30, 8], [-14, -8], [2, 6]].forEach(s =>
      spawnEnemy('guard', s[0], s[1], { detect: 30, fov: 0.35, patrolAxis: 12 }));
  },
  update(dt) {
    const L = Level;
    if (L.phase === 0 && atMarker()) {
      L.phase = 1; clearMarker();
      L.respawn = { x: -8, z: 0 };
      UI.setObjective('<b>ヤドカリ型</b> の殻をハック — [E] 長押し');
      UI.comms('lobster', '伊勢エビ', '前方にヤドカリ型。天然殻です。中身を覗いてみてください、少佐。');
      const h = spawnEnemy('hermit', 26, 4, {
        detect: 26, fov: 0.3, patrolAxis: 9,
        onDeath: () => {   // 撃破してしまった場合も詰まないように
          if (Story.has('hermit_hacked')) return;
          Story.flag('hermit_hacked');
          UI.hackReport('回収：残存殻', [
            '中身は失われた。殻だけが、無傷で残っている。',
            '内壁には、複数世代ぶんの居住痕。',
            'この殻は、まだ使える。——誰かが、また入るだろう。'
          ], '#9dff5a');
        }
      });
      setMarker(26, 4, 'HERMIT');
      spawnEnemy('guard', 34, -8, { detect: 28 });
    }
    if (L.phase === 1 && Story.has('hermit_hacked')) {
      L.phase = 2; clearMarker();
      L.respawn = { x: 26, z: 0 };
      UI.setObjective('中央サーバをハック — <b>東側</b>');
      setMarker(52, 0, 'SERVER');
      const term = makeTerminal(52, 2, PI, 0x39ff9e);
      Hackables.add({
        pos: new T.Vector3(52, 0, 0.5), obj: term, range: 6, time: 3.0,
        label: '流通サーバ侵入', sub: 'ARCADE DISTRIBUTION NODE',
        onHack: () => {
          UI.hackReport('情報経路 復元', [
            '起点：SNS投稿「最近カニって右に歩いてない？」 — 1件。',
            'AIニュースサイトが自動転載。まとめサイトが拡散。テレビが報道。',
            '専門家がコメントし、行政が調査委員会を設置した。',
            'この過程で、新しい事実は一つも追加されていない。'
          ], '#39ff9e');
          Story.flag('truth_1');
          setTimeout(() => this.ambush(), 7000);
        }
      });
    }
    if (L.phase === 3 && Level.ambushKills >= 3) {
      L.phase = 4;
      UI.setObjective('東側 搬出口へ離脱');
      setMarker(80, 0, 'EXIT');
      Audio2.setMode('stealth');
    }
    if (L.phase === 4 && atMarker()) {
      L.phase = 5;
      clearMarker();
      Story.flag('stage2_done');
      Game.stageClear(3);
    }
  },
  ambush() {
    Level.phase = 3; Level.ambushKills = 0;
    Audio2.setMode('combat');
    UI.bigText('AMBUSH', '密漁組合 増援 — 包囲されました', '#ff2e5a');
    UI.setObjective('増援を排除 — <b>0/3</b>');
    P.damage(28);
    P.moltReady = true;
    Level.forceMoltHint = true;
    setTimeout(() => UI.warn('MOLTING AVAILABLE', '[R] 緊急脱皮 — HP全回復／装備を放棄し、殻が柔らかくなります'), 900);
    [[46, -12], [60, 10], [58, -10]].forEach(s => spawnEnemy('guard', s[0], s[1], {
      aggro: true, detect: 40,
      onDeath: () => { Level.ambushKills = (Level.ambushKills || 0) + 1; UI.setObjective(`増援を排除 — <b>${Level.ambushKills}/3</b>`); }
    }));
  }
};

// ============================================================
//  STAGE 3 — 巨大水産市場
// ============================================================
STAGES[3] = {
  name: '巨大水産市場 / GRAND SEAFOOD MARKET',
  build() {
    World.bounds = { minX: -100, maxX: 100, minZ: -70, maxZ: 70 };
    makeGround(240, 0x0a0d10);
    // market stalls in rows — narrow aisles along Z, wide runs along X
    const iceMat = new T.MeshStandardMaterial({ color: 0x53707f, roughness: 0.62, metalness: 0.1 });
    for (let r = -2; r <= 1; r++) {
      for (let i = -5; i <= 5; i++) {
        const x = i * 16, z = r * 26;
        const g = new T.Group();
        g.add(slab(9, 1.1, 5.4, MAT.hull2, 0, 0.55, 0));
        g.add(slab(9.4, 0.14, 5.8, iceMat, 0, 1.16, 0));
        g.add(slab(9.5, 0.09, 0.16, emissiveMat(0x9fe8ff, 0.7), 0, 1.22, 2.9));
        for (const sx of [-4.3, 4.3]) g.add(slab(0.3, 4.2, 0.3, MAT.pipe, sx, 2.1, -2.4));
        g.add(slab(9.6, 0.25, 0.3, MAT.pipe, 0, 4.2, -2.4));
        g.position.set(x, 0, z);
        World.add(g);
        World.collide(x, z, 4.6, 2.8, 'stall');
        // 値札
        const tags = ['ズワイ 一杯 ¥2,980', 'タラバ 時価', '義殻付き ¥8,800', '天然殻 ¥12,000',
          '特売 本日限り', '活〆 ¥3,480', '訳あり殻 ¥980', '水産公安9課 特価'];
        if ((i + r) % 2 === 0) {
          const tg = neonSign(pick(tags), { color: pick(['#ffb830', '#ff2e6a', '#39ff9e']), scale: 0.0055 });
          tg.position.set(x, 2.3, z + 3.0); World.add(tg);
        }
      }
    }
    // big hall structure
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU, rr = rnd(78, 96);
      makeBuilding(Math.cos(a) * rr, Math.sin(a) * rr * 0.7, rnd(10, 20), rnd(10, 20), rnd(20, 52));
    }
    for (let i = 0; i < 18; i++) makePipe(rnd(-90, 90), rnd(-60, 60), rnd(20, 40), rnd(0.4, 1.0), rnd(0, PI), rnd(14, 26));
    makeHolo(0, 20, -62, '大 水 産 市 場', '#ffb830', 0.038);
    makeHolo(0, 15.5, -62, 'GRAND SEAFOOD MARKET / 24H', '#33f0ff', 0.016);
    makeHolo(-52, 10, 40, 'この個体は水産公安9課所属です', '#ff2e6a', 0.014);
    // MASSIVE crowd
    spawnCrowd(40, { x0: -96, x1: 96, z0: -62, z1: 62 }, { dir: 1, faceZ: 0 });
    Level.respawn = { x: -80, z: 0 };
  },
  start() {
    P.reset(-80, 0, PI / 2);
    Level.camDist = 9.2;
    Audio2.setMode('boss');
    UI.bigText('FINAL SECTOR', '巨大水産市場 — 全個体が横歩き中', '#ffb830');
    UI.setObjective('市場中央の中継ノードへ — <b>NODE A</b>');
    setMarker(-20, -26, 'NODE A');
    setTimeout(() => UI.comms('barnacle', 'フジツボ課長', '市場内は全個体が同期歩行中だ。味方も敵も、同じ方向へ歩いている。識別は各自で行え。'), 1500);
    setTimeout(() => UI.comms('lobster', '伊勢エビ', '少佐、敵も光学迷彩を使ってます。……というか、誰が敵なんですか、これ。'), 8000);
    Level.nodeCount = 0;
  },
  update(dt) {
    const L = Level;
    if (L.phase === 0 && atMarker()) {
      L.phase = 1; clearMarker();
      L.respawn = { x: -20, z: -26 };
      UI.setObjective('中継ノード — <b>NODE B</b> へ');
      setMarker(24, 26, 'NODE B');
      UI.bigText('UNIDENTIFIED SHELLS', '識別不能個体 — 光学迷彩使用中', '#8b5cff');
      Audio2.setMode('boss');
      [[-6, -10], [8, 6], [16, -18], [30, 12]].forEach(s => spawnEnemy('ghost', s[0], s[1], { aggro: true, detect: 34 }));
      UI.comms('major', '草薙モクズ 少佐', '見えない相手が、見えない相手を撃っている。……全員、同じ情報を読んだのね。');
    }
    if (L.phase === 1 && atMarker()) {
      L.phase = 2; clearMarker();
      L.respawn = { x: 24, z: 26 };
      UI.setObjective('最終ノードをハック — <b>市場中央</b>');
      const term = makeTerminal(62, 0, PI, 0xff2e6a);
      setMarker(62, -3, 'CORE');
      [[46, -8], [56, 14], [70, -14]].forEach(s => spawnEnemy('ghost', s[0], s[1], { aggro: true, detect: 34 }));
      spawnEnemy('hermit', 62, 14, { aggro: true, detect: 34 });
      Hackables.add({
        pos: new T.Vector3(62, 0, -1.5), obj: term, range: 6.5, time: 3.6,
        label: '最終ノード侵入', sub: 'MARKET CORE / 起点ログ',
        onHack: () => {
          clearMarker();
          Game.climax();
        }
      });
    }
  }
};
