// ===== 基本セットアップ =====
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
let cw, ch;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  cw = canvas.width;
  ch = canvas.height;
}
window.addEventListener("resize", resize);
resize();

// ===== 画像読み込み =====
function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

const images = {
  player:        loadImage("自分.gif"),
  playerDead:    loadImage("自分の負けアニメーション.gif"),
  enemy1:        loadImage("敵1.png"),
  enemy2:        loadImage("敵2.png"),
  enemy3:        loadImage("敵3.png"),
  enemy4:        loadImage("敵4.png"),
  enemy5:        loadImage("敵5.png"),
  bulletEnemy:   loadImage("攻撃.png"),
  bulletPlayer:  loadImage("攻撃2.png"),
  enemyDeath:    loadImage("攻撃アニメーション.gif"),
  itemHeal:      loadImage("回復.png"),
  itemSpeed:     loadImage("移動速度.png"),
};

// ===== 入力 =====
const keys = {};
window.addEventListener("keydown", e => {
  keys[e.code] = true;

  // 設定メニュー開閉
  if (e.code === "Escape") {
    if (!isSettingsOpen) {
      isSettingsOpen = true;
      pausedStateBeforeSettings = state;
      bgmGame.pause();
      bgmTitle.pause();
    } else {
      isSettingsOpen = false;
      if (pausedStateBeforeSettings === STATE.PLAYING ||
          pausedStateBeforeSettings === STATE.BOSS_INTRO ||
          pausedStateBeforeSettings === STATE.STAGE_TRANS) {
        playBGM(bgmGame);
      } else if (pausedStateBeforeSettings === STATE.TITLE ||
                 pausedStateBeforeSettings === STATE.DIFFICULTY) {
        playBGM(bgmTitle);
      }
    }
  }

  // Pキー：フルスクリーン
  if (e.code === "KeyP") {
    toggleFullscreen();
  }
});
window.addEventListener("keyup", e => {
  keys[e.code] = false;
});

const mouse = { x: 0, y: 0 };
const mouseState = { down: false }; // 左クリック射撃用

canvas.addEventListener("mousemove", e => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});
canvas.addEventListener("mousedown", () => mouseState.down = true);
canvas.addEventListener("mouseup",   () => mouseState.down = false);
canvas.addEventListener("mouseleave",()=> mouseState.down = false);

// クリック（ボタン・設定画面）
canvas.addEventListener("click", handleClick);

// ===== スマホ用タッチUI =====
const dpadBtns = [...document.querySelectorAll(".dpad-btn")];
const shootBtn = document.getElementById("shootBtn");

const touchMove = { up:false, down:false, left:false, right:false };
const touchShoot = { down:false };

function setDpad(dir, on) {
  if (!(dir in touchMove)) return;
  touchMove[dir] = on;
  dpadBtns.forEach(b=>{
    if (b.dataset.dir === dir) b.classList.toggle("active", on);
  });
}

dpadBtns.forEach(btn=>{
  const dir = btn.dataset.dir;
  const start = ev => { ev.preventDefault(); setDpad(dir, true); };
  const end   = ev => { ev.preventDefault(); setDpad(dir, false); };
  btn.addEventListener("touchstart", start);
  btn.addEventListener("touchend",   end);
  btn.addEventListener("touchcancel",end);
  btn.addEventListener("mousedown",  start);
  btn.addEventListener("mouseup",    end);
  btn.addEventListener("mouseleave", end);
});

const shootStart = ev => {
  ev.preventDefault();
  touchShoot.down = true;
  if (shootBtn) shootBtn.classList.add("active");
};
const shootEnd = ev => {
  ev.preventDefault();
  touchShoot.down = false;
  if (shootBtn) shootBtn.classList.remove("active");
};
if (shootBtn) {
  shootBtn.addEventListener("touchstart", shootStart);
  shootBtn.addEventListener("touchend",   shootEnd);
  shootBtn.addEventListener("touchcancel",shootEnd);
  shootBtn.addEventListener("mousedown",  shootStart);
  shootBtn.addEventListener("mouseup",    shootEnd);
  shootBtn.addEventListener("mouseleave", shootEnd);
}

// ===== サウンド =====
const seShoot      = document.getElementById("seShoot");
const seHit        = document.getElementById("seHit");
const seHitPlayer  = document.getElementById("seHitPlayer");
const bgmGame      = document.getElementById("bgmGame");
const bgmTitle     = document.getElementById("bgmTitle");
const seClick      = document.getElementById("seClick");
const seStage      = document.getElementById("seStage");
const seGameover   = document.getElementById("seGameover");
const seClear      = document.getElementById("seClear");
const seHeal       = document.getElementById("seHeal");
const seSpeed      = document.getElementById("seSpeed");

[seHit,seShoot,seHitPlayer,seClick,seStage,seGameover,seClear,seHeal,seSpeed].forEach(a=>{
  if (!a) return;
  if (a === seHit) a.volume = 0.3;
  else a.volume = 0.7;
});

function playSE(a) {
  if (!a) return;
  a.currentTime = 0;
  a.play().catch(()=>{});
}

function playBGM(bgm) {
  bgmTitle.pause();
  bgmGame.pause();
  if (!bgm) return;
  bgm.currentTime = 0;
  bgm.play().catch(()=>{});
}

// ===== 設定メニュー関連 =====
let isSettingsOpen = false;
let bgmVolume = 0.7;
let seVolume  = 0.7;
let fixedFire = false;  // 発射固定
let pausedStateBeforeSettings = null;

const settingsUI = {
  bgmSlider:       { x:0, y:0, w:0, h:8 },
  seSlider:        { x:0, y:0, w:0, h:8 },
  fixedFireToggle: { x:0, y:0, w:40, h:20 },
  backButton:      { x:0, y:0, w:160, h:40 },
  titleButton:     { x:0, y:0, w:160, h:40 },
};

// レイアウト計算（リサイズ時に呼ぶ）
function updateSettingsLayout() {
  settingsUI.bgmSlider.x = cw*0.3;
  settingsUI.bgmSlider.y = ch*0.4;
  settingsUI.bgmSlider.w = cw*0.4;

  settingsUI.seSlider.x  = cw*0.3;
  settingsUI.seSlider.y  = ch*0.5;
  settingsUI.seSlider.w  = cw*0.4;

  settingsUI.fixedFireToggle.x = cw*0.3;
  settingsUI.fixedFireToggle.y = ch*0.6;

  settingsUI.backButton.x  = cw*0.3;
  settingsUI.backButton.y  = ch*0.7;
  settingsUI.titleButton.x = cw*0.5;
  settingsUI.titleButton.y = ch*0.7;
}
updateSettingsLayout();
window.addEventListener("resize", updateSettingsLayout);

// フルスクリーン
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    canvas.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

// ===== ゲーム状態 =====
const STATE = {
  TITLE: "title",
  DIFFICULTY: "difficulty",
  COUNTDOWN: "countdown",
  STAGE_LABEL: "stage_label",
  PLAYING: "playing",
  STAGE_TRANS: "stage_trans",
  BOSS_INTRO: "boss_intro",
  GAMEOVER: "gameover",
  CLEAR: "clear",
  MAINT: "maintenance"
};

let state = STATE.TITLE;
let mode = "";
let difficulty = "normal";
let stage = 1;
let score = 0;
let timeStart = 0;
let countdown = 3;
let stageLabelTime = 0;

let player = {
  x: 0, y: 0, w: 64, h: 64,
  vx: 0, vy: 0,
  hp: 1000,
  maxHp: 1000,
  atk: 100,
  shootTimer: 0,
  dead: false,
  angle: -Math.PI/2,
  visualAngle: -Math.PI/2
};

let bullets = [];
let enemies = [];
let enemyBullets = [];
let items = [];

let shake = 0;
let warpTime = 0;

let enemiesTotal = 0;
let enemiesLeft  = 0;
let enemyCountJumpTimer = 0;

let boss = null;
let bossHealTimer = 0;
let bossHealCountdown = 0;

const stars = [];
for (let i=0;i<100;i++) {
  stars.push({
    x: Math.random(),
    y: Math.random(),
    s: Math.random()*2 + 0.5,
    spd: Math.random()*0.3 + 0.1
  });
}

const enemyDeathAnims = [];
let playerDeathAnim = null;

let itemTimer = 0;
let speedItemTimer = 0;
let shootIntervalBase   = 0.6;
let shootIntervalCurrent= shootIntervalBase;

let enemiesKilledThisStage = 0;
let bigEnemiesKilled       = 0;

// ===== 初期化 =====
function resetGame() {
  stage = 1;
  score = 0;
  player.hp = player.maxHp = 1000;
  player.x = cw*0.2;
  player.y = ch*0.5;
  player.vx = player.vy = 0;
  player.dead = false;
  player.angle = player.visualAngle = -Math.PI/2;
  bullets = [];
  enemies = [];
  enemyBullets = [];
  items = [];
  boss = null;
  bossHealTimer = 0;
  bossHealCountdown = 0;
  shake = 0;
  warpTime = 0;
  enemyDeathAnims.length = 0;
  playerDeathAnim = null;
  shootIntervalCurrent = shootIntervalBase;
  speedItemTimer = 0;
  enemiesKilledThisStage = 0;
  bigEnemiesKilled = 0;
  setStageEnemies();
}

function setStageEnemies() {
  if (stage === 1) enemiesTotal = enemiesLeft = 100;
  else if (stage === 2) enemiesTotal = enemiesLeft = 50;
  else if (stage === 3) enemiesTotal = enemiesLeft = 25;
  else if (stage === 4) enemiesTotal = enemiesLeft = 5;
  else if (stage === 5) {
    enemiesTotal = Infinity;
    enemiesLeft  = Infinity;
  }
}

// ===== クリック処理 =====
function handleClick(e) {
  const x = e.offsetX;
  const y = e.offsetY;

  if (isSettingsOpen) {
    handleSettingsClick(x,y);
    return;
  }

  if (state === STATE.TITLE) {
    const bw = 300, bh = 50;
    const bx = cw*0.5 - bw/2;
    const by1 = ch*0.5 - 40;
    const by2 = ch*0.5 + 20;
    if (x>=bx && x<=bx+bw && y>=by1 && y<=by1+bh) {
      playSE(seClick);
      mode = "normal";
      state = STATE.DIFFICULTY;
    } else if (x>=bx && x<=bx+bw && y>=by2 && y<=by2+bh) {
      playSE(seClick);
      state = STATE.MAINT;
      setTimeout(()=> state = STATE.TITLE, 2000);
    }
  } else if (state === STATE.DIFFICULTY) {
    const bw = 120, bh = 40;
    const baseX = cw*0.5 - (bw*5 + 20*4)/2;
    const by = ch*0.5;
    const labelsIndexNormal = 1;
    for (let i=0;i<5;i++) {
      const x1 = baseX + i*(bw+20);
      if (x>=x1 && x<=x1+bw && y>=by && y<=by+bh) {
        if (i === labelsIndexNormal) {
          playSE(seClick);
          difficulty = "normal";
          resetGame();
          countdown = 3;
          state = STATE.COUNTDOWN;
          playBGM(bgmGame);
          timeStart = performance.now();
        } else {
          playSE(seClick);
          state = STATE.MAINT;
          setTimeout(()=> state = STATE.TITLE, 2000);
        }
      }
    }
  } else if (state === STATE.GAMEOVER || state === STATE.CLEAR) {
    const bw = 180, bh = 50;
    const ry = ch*0.6;
    const rx1 = cw*0.5 - bw - 20;
    const ry1 = ry;
    const tx1 = cw*0.5 + 20;
    const ty1 = ry;
    const dx1 = cw*0.5 - bw*0.5;
    const dy1 = ry + 70;

    // リトライ
    if (x>=rx1 && x<=rx1+bw && y>=ry1 && y<=ry1+bh) {
      playSE(seClick);
      resetGame();
      countdown = 3;
      state = STATE.COUNTDOWN;
      playBGM(bgmGame);
      timeStart = performance.now();
    }
    // タイトル
    if (x>=tx1 && x<=tx1+bw && y>=ty1 && y<=ty1+bh) {
      playSE(seClick);
      state = STATE.TITLE;
      playBGM(bgmTitle);
    }
    // 難易度選択（CLEARのみ）
    if (state === STATE.CLEAR && x>=dx1 && x<=dx1+bw && y>=dy1 && y<=dy1+bh) {
      playSE(seClick);
      state = STATE.DIFFICULTY;
    }
  }
}

// 設定クリック処理
function handleSettingsClick(x,y) {
  // BGMスライダー
  const s1 = settingsUI.bgmSlider;
  if (y>=s1.y-10 && y<=s1.y+s1.h+10 && x>=s1.x && x<=s1.x+s1.w) {
    bgmVolume = (x - s1.x) / s1.w;
    bgmVolume = Math.max(0, Math.min(1, bgmVolume));
    if (bgmGame)  bgmGame.volume  = bgmVolume;
    if (bgmTitle) bgmTitle.volume = bgmVolume;
  }
  // SEスライダー
  const s2 = settingsUI.seSlider;
  if (y>=s2.y-10 && y<=s2.y+s2.h+10 && x>=s2.x && x<=s2.x+s2.w) {
    seVolume = (x - s2.x) / s2.w;
    seVolume = Math.max(0, Math.min(1, seVolume));
    [seShoot,seHit,seHitPlayer,seClick,seStage,seGameover,seClear,seHeal,seSpeed].forEach(a=>{
      if (a) a.volume = seVolume;
    });
  }

  // 発射固定トグル
  const ft = settingsUI.fixedFireToggle;
  if (x>=ft.x && x<=ft.x+ft.w && y>=ft.y && y<=ft.y+ft.h) {
    fixedFire = !fixedFire;
  }

  // 戻る（プレイ中のみ）
  const b = settingsUI.backButton;
  if (pausedStateBeforeSettings &&
      pausedStateBeforeSettings !== STATE.TITLE &&
      pausedStateBeforeSettings !== STATE.DIFFICULTY &&
      x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h) {
    let backCountdown = 3;
    const timerId = setInterval(()=>{
      backCountdown--;
      if (backCountdown <= 0) {
        clearInterval(timerId);
        isSettingsOpen = false;
        state = pausedStateBeforeSettings;
        playBGM(bgmGame);
      }
    },1000);
  }

  // タイトルへ
  const t = settingsUI.titleButton;
  if (x>=t.x && x<=t.x+t.w && y>=t.y && y<=t.y+t.h) {
    isSettingsOpen = false;
    state = STATE.TITLE;
    playBGM(bgmTitle);
  }
}

// ===== ループ =====
let lastTime = 0;
function loop(ts) {
  const dt = (ts - lastTime) / 1000;
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
// ===== UPDATE =====
function update(dt) {
  stars.forEach(s=>{
    s.x -= s.spd * dt;
    if (s.x < 0) { s.x = 1; s.y = Math.random(); }
  });

  if (isSettingsOpen) return;

  if (state === STATE.TITLE || state === STATE.MAINT ||
      state === STATE.DIFFICULTY || state === STATE.GAMEOVER ||
      state === STATE.CLEAR) return;

  if (state === STATE.COUNTDOWN) {
    countdown -= dt;
    if (countdown <= 0) {
      state = STATE.STAGE_LABEL;
      stageLabelTime = 2;
    }
    return;
  }

  if (state === STATE.STAGE_LABEL) {
    stageLabelTime -= dt;
    if (stageLabelTime <= 0) {
      state = STATE.PLAYING;
      spawnStageEnemiesInit();
    }
    return;
  }

  if (state === STATE.STAGE_TRANS) {
    warpTime += dt;
    player.x += (cw/2 - player.x)*0.1;
    player.y += (ch/2 - player.y)*0.1;
    if (warpTime < 4) {
      shake = 20;
    } else if (warpTime < 6) {
      shake = 0;
    } else {
      stage++;
      if (stage > 5) stage = 5;
      setStageEnemies();
      if (stage === 5) {
        state = STATE.BOSS_INTRO;
        warpTime = 0;
      } else {
        spawnStageEnemiesInit();
        state = STATE.PLAYING;
      }
    }
    if (shake > 0) shake -= dt*10;
    return;
  }

  if (state === STATE.BOSS_INTRO) {
    warpTime += dt;
    shake = 10;
    if (!boss) initBoss();
    boss.x += (cw*0.4 - boss.x)*0.02;
    if (warpTime > 3) {
      warpTime = 0;
      shake = 0;
      state = STATE.PLAYING;
    }
    return;
  }

  // ===== PLAYING =====
  updatePlayer(dt);
  updateBullets(dt);
  updateEnemies(dt);
  updateEnemyBullets(dt);
  updateItems(dt);
  updateDeathAnimations(dt);
  if (stage === 5 && boss) updateBoss(dt);
  checkCollisions();

  if (shake > 0) shake -= dt*20;
  if (speedItemTimer > 0) {
    speedItemTimer -= dt;
    if (speedItemTimer <= 0) shootIntervalCurrent = shootIntervalBase;
  }

  if (stage === 1 && enemiesKilledThisStage >= 100 && state === STATE.PLAYING) {
    startStageTransition();
  } else if (stage === 2 && enemiesKilledThisStage >= 50 && state === STATE.PLAYING) {
    startStageTransition();
  } else if (stage === 3 && enemiesKilledThisStage >= 25 && state === STATE.PLAYING) {
    startStageTransition();
  } else if (stage === 4 && bigEnemiesKilled >= 5 && state === STATE.PLAYING) {
    startStageTransition();
  }
}

// ステージ遷移開始
function startStageTransition() {
  state = STATE.STAGE_TRANS;
  warpTime = 0;
  shake = 25;
  enemies.forEach(e=>{
    enemyDeathAnims.push({ x:e.x, y:e.y, time:0.4 });
  });
  enemies.length = 0;
  enemyBullets.length = 0;
  enemiesKilledThisStage = 0;
  bigEnemiesKilled = 0;
}

// ===== プレイヤー（スマホ入力＋向き回転＋矢印方向射撃） =====
function updatePlayer(dt) {
  if (player.dead) return;
  const accel = 0.15 * 3.0;
  const friction = 0.86;

  if (keys["KeyW"] || keys["ArrowUp"]    || touchMove.up)    player.vy -= accel;
  if (keys["KeyS"] || keys["ArrowDown"]  || touchMove.down)  player.vy += accel;
  if (keys["KeyA"] || keys["ArrowLeft"]  || touchMove.left)  player.vx -= accel;
  if (keys["KeyD"] || keys["ArrowRight"] || touchMove.right) player.vx += accel;

  player.vx *= friction;
  player.vy *= friction;

  player.x += player.vx;
  player.y += player.vy;

  const margin = 40;
  if (player.x < margin) player.x = margin;
  if (player.y < margin) player.y = margin;
  if (player.x > cw - margin) player.x = cw - margin;
  if (player.y > ch - margin) player.y = ch - margin;

  // 向き更新
  if (!fixedFire) {
    const dx = mouse.x - player.x;
    const dy = mouse.y - player.y;
    const targetAngle = Math.atan2(dy, dx);
    player.angle = targetAngle + Math.PI/2;
  } else {
    player.angle = -Math.PI/2;
  }
  const diff = ((player.angle - player.visualAngle + Math.PI*3) % (Math.PI*2)) - Math.PI;
  player.visualAngle += diff * Math.min(10*dt,1);

  // 射撃
  player.shootTimer += dt;
  const trigger = keys["Space"] || mouseState.down || touchShoot.down;
  if (player.shootTimer > shootIntervalCurrent && trigger) {
    let vx, vy;
    if (fixedFire) {
      vx = 700; vy = 0;
    } else {
      const dir = player.visualAngle - Math.PI/2;
      const speed = 700;
      vx = Math.cos(dir)*speed;
      vy = Math.sin(dir)*speed;
    }
    bullets.push({ x: player.x, y: player.y, vx, vy, w:16, h:16 });
    player.shootTimer = 0;
    playSE(seShoot);
  }
}

// ===== 敵 =====
function spawnStageEnemiesInit() {
  enemies = [];
  enemiesKilledThisStage = 0;
  bigEnemiesKilled = 0;
  if (stage === 1) {
    for (let i=0;i<5;i++) spawnEnemy();
  } else if (stage === 2) {
    for (let i=0;i<3;i++) spawnEnemy();
  } else if (stage === 3) {
    for (let i=0;i<3;i++) spawnEnemy();
  } else if (stage === 4) {
    spawnBigEnemy();
  } else if (stage === 5) {
    // ボス戦中の雑魚はupdateBossで生成
  }
}

function getEnemyImageForStage() {
  if (stage === 1) return images.enemy1;
  if (stage === 2) return images.enemy2;
  if (stage === 3) return images.enemy3;
  if (stage === 4) return images.enemy4;
  return images.enemy5;
}

function spawnEnemy() {
  let hp = 100;
  if (stage === 2) hp = 200;
  else if (stage === 3) hp = 500;
  const baseSpeed = 120;
  const speed = (baseSpeed/3)*2;
  const angle = Math.random()*Math.PI*2;
  enemies.push({
    x: cw + 50,
    y: 80 + Math.random()*(ch-160),
    vx: -Math.abs(Math.cos(angle)*speed),
    vy: Math.sin(angle)*speed,
    w:40, h:40,
    hp, maxHp:hp,
    shootTimer:0,
    rot: angle,
    rotSpeed:(Math.random()-0.5)*2.0,
    big:false
  });
}

function spawnBigEnemy() {
  const baseSpeed = 80;
  const speed = (baseSpeed/3)*2;
  const angle = Math.random()*Math.PI*2;
  enemies.push({
    x: cw + 80,
    y: ch*0.3,
    vx: -Math.abs(Math.cos(angle)*speed),
    vy: Math.sin(angle)*speed,
    w:120, h:120,
    hp:500,
    maxHp:500,
    shootTimer:0,
    rot:angle,
    rotSpeed:1.0,
    big:true
  });
}

let enemySpawnTimer = 0;
function updateEnemies(dt) {
  enemySpawnTimer += dt;
  const baseSpawnInterval = 1.5;

  if (stage <= 3 && enemySpawnTimer > baseSpawnInterval) {
    spawnEnemy();
    enemySpawnTimer = 0;
  }
  if (stage === 4 && enemySpawnTimer > baseSpawnInterval) {
    if (bigEnemiesKilled + countBigEnemies() < 5 && countBigEnemies()===0) {
      spawnBigEnemy();
    }
    if (Math.random() < 0.5) spawnEnemy();
    enemySpawnTimer = 0;
  }
  if (stage < 5) {
    while (enemies.length < 5 && enemiesKilledThisStage < enemiesTotal) {
      spawnEnemy();
    }
  }

  enemies.forEach(e=>{
    e.vx += (Math.random()-0.5)*50*dt;
    e.vy += (Math.random()-0.5)*50*dt;
    const maxV = 200;
    const spd  = Math.hypot(e.vx, e.vy);
    if (spd > maxV) {
      e.vx = e.vx/spd*maxV;
      e.vy = e.vy/spd*maxV;
    }

    e.x += e.vx*dt;
    e.y += e.vy*dt;

    if (e.x < 20) e.x = 20;
    if (e.x > cw-60) e.x = cw-60;
    if (e.y < 40) e.y = 40;
    if (e.y > ch-80) e.y = ch-80;

    e.rot += e.rotSpeed*dt;

    e.shootTimer += dt;
    let interval = 1.0;
    if (stage === 2 || stage === 3) interval = 0.5;
    if (e.shootTimer > interval) {
      const a = Math.random()*Math.PI*2;
      const spdB = 250;
      enemyBullets.push({
        x: e.x + e.w/2,
        y: e.y + e.h/2,
        vx: Math.cos(a)*spdB*dt,
        vy: Math.sin(a)*spdB*dt,
        r:10
      });
      e.shootTimer = 0;
      e.rotSpeed += (Math.random()-0.5)*0.5;
    }
  });

  enemies = enemies.filter(e=> e.x>-150 && e.y>-150 && e.y<ch+150);
}

function countBigEnemies() {
  return enemies.filter(e=>e.big).length;
}

// ===== アイテム =====
function spawnItem() {
  const isHeal = Math.random() < 0.5;
  const type   = isHeal ? "heal" : "speed";
  items.push({
    x: cw*(0.2 + Math.random()*0.6),
    y: 80 + Math.random()*(ch-160),
    vx:(Math.random()-0.5)*80,
    vy:(Math.random()-0.5)*80,
    type,
    r:16
  });
}

function updateItems(dt) {
  itemTimer += dt;
  if (itemTimer > 5) {
    spawnItem();
    itemTimer = 0;
  }
  items.forEach(i=>{
    i.vx += (Math.random()-0.5)*20*dt;
    i.vy += (Math.random()-0.5)*20*dt;
    const maxV = 120;
    const spd  = Math.hypot(i.vx, i.vy);
    if (spd > maxV) {
      i.vx = i.vx/spd*maxV;
      i.vy = i.vy/spd*maxV;
    }
    i.x += i.vx*dt;
    i.y += i.vy*dt;
    if (i.x < 20) i.x = 20;
    if (i.x > cw-20) i.x = cw-20;
    if (i.y < 60) i.y = 60;
    if (i.y > ch-60) i.y = ch-60;
  });
}

// ===== 弾 =====
function updateBullets(dt) {
  bullets.forEach(b=>{
    b.x += b.vx*dt;
    b.y += b.vy*dt;
  });
  bullets = bullets.filter(b=> b.x>-50 && b.x<cw+50 && b.y>-50 && b.y<ch+50);
}

function updateEnemyBullets(dt) {
  enemyBullets.forEach(b=>{
    b.x += b.vx;
    b.y += b.vy;
  });
  enemyBullets = enemyBullets.filter(b=> b.x>-50 && b.x<cw+50 && b.y>-50 && b.y<ch+50);
}

// ===== ボス =====
function initBoss() {
  boss = {
    x: cw + 200,
    y: ch*0.5 - 80,
    w: 160,
    h: 160,
    hp:7000,
    maxHp:7000,
    shootTimer:0,
    angle:0
  };
  bossHealTimer = 0;
  bossHealCountdown = 0;
}

let bossSpawnTimer = 0;
function updateBoss(dt) {
  if (!boss) return;
  boss.shootTimer += dt;
  bossHealTimer  += dt;
  bossSpawnTimer += dt;

  if (boss.x > cw*0.4) {
    boss.x -= 200*dt;
  }
  boss.y += Math.sin(performance.now()/500)*40*dt;

  if (boss.shootTimer > 5/3) {
    boss.angle += Math.PI/2;
    for (let i=0;i<12;i++) {
      const a = boss.angle + i*(Math.PI/6);
      const spdB = 300;
      enemyBullets.push({
        x: boss.x + boss.w/2,
        y: boss.y + boss.h/2,
        vx: Math.cos(a)*spdB*dt*3,
        vy: Math.sin(a)*spdB*dt*3,
        r:10
      });
    }
    boss.shootTimer = 0;
  }

  if (bossSpawnTimer > 1) {
    spawnEnemy();
    bossSpawnTimer = 0;
  }

  const period = 40;
  const t = bossHealTimer % period;
  bossHealCountdown = (t > period-10) ? Math.ceil(period - t) : 0;
  if (bossHealTimer > period) {
    boss.hp = boss.maxHp;
    bossHealTimer = 0;
  }
}

// ===== デスアニメ =====
function updateDeathAnimations(dt) {
  for (let i=enemyDeathAnims.length-1;i>=0;i--) {
    enemyDeathAnims[i].time -= dt;
    if (enemyDeathAnims[i].time <= 0) enemyDeathAnims.splice(i,1);
  }
  if (playerDeathAnim) {
    playerDeathAnim.time -= dt;
    if (playerDeathAnim.time <= 0) playerDeathAnim = null;
  }
}

// ===== 衝突 =====
function rectHit(ax,ay,aw,ah,bx,by,bw,bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function circleHit(ax,ay,ar,bx,by,br) {
  const dx = ax-bx, dy = ay-by;
  return dx*dx + dy*dy < (ar+br)*(ar+br);
}

function checkCollisions() {
  bullets.forEach((b,bi)=>{
    enemies.forEach((e,ei)=>{
      if (rectHit(b.x,b.y,b.w,b.h,e.x,e.y,e.w,e.h)) {
        e.hp -= player.atk;
        playSE(seHit);
        bullets.splice(bi,1);
        if (e.hp <= 0) {
          enemyDeathAnims.push({ x:e.x, y:e.y, time:0.3 });
          enemies.splice(ei,1);
          enemiesKilledThisStage++;
          if (e.big) bigEnemiesKilled++;
          score += 100*stage;
          player.hp = Math.min(player.maxHp, player.hp+50);
          playSE(seHeal);
        }
      }
    });
    if (boss && rectHit(b.x,b.y,b.w,b.h,boss.x,boss.y,boss.w,boss.h)) {
      boss.hp -= player.atk;
      playSE(seHit);
      bullets.splice(bi,1);
      if (boss.hp <= 0) {
        state = STATE.CLEAR;
        playSE(seClear);
      }
    }
  });

  enemyBullets.forEach((b,bi)=>{
    if (!player.dead && circleHit(b.x,b.y,b.r, player.x,player.y,20)) {
      player.hp -= (stage===5 ? 300 : 100);
      playSE(seHitPlayer);
      enemyBullets.splice(bi,1);
      if (player.hp <= 0) {
        player.dead = true;
        playerDeathAnim = { x:player.x-40, y:player.y-40, time:0.5 };
        state = STATE.GAMEOVER;
        playSE(seGameover);
      }
    }
  });

  items.forEach((it,ii)=>{
    if (circleHit(it.x,it.y,it.r, player.x,player.y,20)) {
      if (it.type === "heal") {
        player.hp = Math.min(player.maxHp, player.hp+200);
        playSE(seHeal);
      } else {
        shootIntervalCurrent = shootIntervalBase/3;
        speedItemTimer = 8;
        playSE(seSpeed);
      }
      items.splice(ii,1);
    }
  });
}

// ===== DRAW =====
function draw() {
  ctx.save();
  if (shake > 0) {
    const dx = (Math.random()-0.5)*shake;
    const dy = (Math.random()-0.5)*shake;
    ctx.translate(dx,dy);
  }

  ctx.fillStyle = "#000010";
  ctx.fillRect(0,0,cw,ch);
  ctx.fillStyle = "#ffffff";
  stars.forEach(s=>{
    ctx.fillRect(s.x*cw, s.y*ch, s.s, s.s);
  });

  if (state === STATE.TITLE) drawTitle();
  else if (state === STATE.MAINT) drawMaintenance();
  else if (state === STATE.DIFFICULTY) drawDifficulty();
  else if (state === STATE.COUNTDOWN) {
    drawPlayingBase();
    ctx.fillStyle = "#ffff00";
    ctx.font = `${Math.floor(ch*0.2)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(Math.ceil(countdown), cw/2, ch/2);
  } else if (state === STATE.STAGE_LABEL) {
    drawPlayingBase();
    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.floor(ch*0.08)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`STAGE ${stage}`, cw/2, ch/2);
  } else if (state === STATE.PLAYING || state === STATE.STAGE_TRANS || state === STATE.BOSS_INTRO) {
    drawPlayingBase();
    if (state === STATE.BOSS_INTRO) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `${Math.floor(ch*0.08)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("STAGE 5 FINAL", cw/2, ch/2);
    }
    if (state === STATE.STAGE_TRANS && warpTime >= 4 && warpTime < 6) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `${Math.floor(ch*0.08)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`STAGE ${stage+1}`, cw/2, ch/2);
    }
  } else if (state === STATE.GAMEOVER) {
    drawPlayingBase();
    ctx.fillStyle = "#ff0000";
    ctx.font = `${Math.floor(ch*0.08)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GAME OVER", cw/2, ch*0.3);
    drawEndButtons(false);
  } else if (state === STATE.CLEAR) {
    drawPlayingBase();
    ctx.fillStyle = "#00ff00";
    ctx.font = `${Math.floor(ch*0.08)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CLEAR!", cw/2, ch*0.25);
    const elapsed = ((performance.now()-timeStart)/1000).toFixed(1);
    ctx.font = `${Math.floor(ch*0.04)}px monospace`;
    ctx.fillText(`SCORE: ${score}`, cw/2, ch*0.35);
    ctx.fillText(`TIME : ${elapsed}s`, cw/2, ch*0.42);
    drawEndButtons(true);
  }

  if (isSettingsOpen) drawSettingsOverlay();

  ctx.restore();
}

function drawTitle() {
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.floor(ch*0.08)}px monospace`;
  ctx.fillText("RETRO SHOOTING", cw/2, ch*0.25);
  ctx.font = `${Math.floor(ch*0.04)}px monospace`;
  ctx.fillText("クリックで選択", cw/2, ch*0.4);

  const bw = 300, bh = 50;
  ctx.fillStyle = "#222244";
  ctx.fillRect(cw*0.5-bw/2, ch*0.5-40, bw, bh);
  ctx.strokeStyle = "#00ffff";
  ctx.strokeRect(cw*0.5-bw/2, ch*0.5-40, bw, bh);
  ctx.fillStyle = "#00ffff";
  ctx.fillText("通常戦", cw/2, ch*0.5-15);

  ctx.fillStyle = "#442222";
  ctx.fillRect(cw*0.5-bw/2, ch*0.5+20, bw, bh);
  ctx.strokeStyle = "#ff0000";
  ctx.strokeRect(cw*0.5-bw/2, ch*0.5+20, bw, bh);
  ctx.fillStyle = "#ff4444";
  ctx.fillText("ボス戦", cw/2, ch*0.5+45);
}

function drawMaintenance() {
  ctx.fillStyle = "#ff4444";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.floor(ch*0.06)}px monospace`;
  ctx.fillText("メンテナンス中", cw/2, ch/2);
}

function drawDifficulty() {
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.floor(ch*0.06)}px monospace`;
  ctx.fillText("難易度選択", cw/2, ch*0.3);
  const bw = 120, bh = 40;
  const baseX = cw*0.5 - (bw*5 + 20*4)/2;
  const by = ch*0.5;
  const labels = ["簡単","普通","難しい","鬼","プロ"];
  for (let i=0;i<5;i++) {
    const x = baseX + i*(bw+20);
    ctx.fillStyle = (i===1) ? "#224422" : "#222222";
    ctx.fillRect(x,by,bw,bh);
    ctx.strokeStyle = (i===1) ? "#00ff00" : "#888888";
    ctx.strokeRect(x,by,bw,bh);
    ctx.fillStyle = (i===1) ? "#00ff00" : "#aaaaaa";
    ctx.font = `${Math.floor(ch*0.03)}px monospace`;
    ctx.fillText(labels[i], x+bw/2, by+bh/2+2);
  }
}

function drawPlayingBase() {
  // プレイヤー
  if (!player.dead) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.visualAngle);
    ctx.drawImage(images.player, -player.w/2, -player.h/2, player.w, player.h);
    ctx.restore();
  } else if (playerDeathAnim) {
    ctx.drawImage(images.playerDead, playerDeathAnim.x, playerDeathAnim.y, 80, 80);
  }

  // 敵
  const enemyImg = getEnemyImageForStage();
  enemies.forEach(e=>{
    ctx.save();
    ctx.translate(e.x + e.w/2, e.y + e.h/2);
    ctx.rotate(e.rot || 0);
    ctx.drawImage(enemyImg, -e.w/2, -e.h/2, e.w, e.h);
    ctx.restore();
    const ratio = e.hp / e.maxHp;
    const bw = e.w;
    ctx.fillStyle = "#000000";
    ctx.fillRect(e.x, e.y+e.h+4, bw, 6);
    ctx.fillStyle = ratio>0.5 ? "#00ff00" : (ratio>0.2 ? "#ffff00" : "#ff0000");
    ctx.fillRect(e.x, e.y+e.h+4, bw*ratio, 6);
  });

  // ボス
  if (boss) {
    ctx.drawImage(images.enemy5, boss.x, boss.y, boss.w, boss.h);
    const ratio = boss.hp / boss.maxHp;
    const bw = cw*0.6;
    ctx.fillStyle = "#000000";
    ctx.fillRect(cw*0.2, 40, bw, 10);
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(cw*0.2, 40, bw*ratio, 10);
    if (bossHealCountdown > 0) {
      ctx.fillStyle = "#ff0000";
      ctx.font = "24px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bossHealCountdown, boss.x + boss.w/2, boss.y + boss.h/2);
    }
  }

  // 自弾
  bullets.forEach(b=>{
    ctx.drawImage(images.bulletPlayer, b.x-8, b.y-8, 16, 16);
  });

  // 敵弾
  enemyBullets.forEach(b=>{
    ctx.drawImage(images.bulletEnemy, b.x-8, b.y-8, 16, 16);
  });

  // アイテム
  items.forEach(i=>{
    if (i.type === "heal") {
      ctx.drawImage(images.itemHeal, i.x-16, i.y-16, 32, 32);
    } else {
      ctx.drawImage(images.itemSpeed, i.x-16, i.y-16, 32, 32);
    }
  });

  enemyDeathAnims.forEach(a=>{
    ctx.drawImage(images.enemyDeath, a.x, a.y, 64, 64);
  });

  drawUI();
}

function drawUI() {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.font = "20px monospace";
  ctx.fillText(`SCORE: ${score}`, 20, 20);

  ctx.textAlign = "right";
  const rest = (enemiesTotal === Infinity) ? 0 : Math.max(0, enemiesTotal - enemiesKilledThisStage);
  const totalText = (enemiesTotal === Infinity) ? "∞" : enemiesTotal;
  let size = 24;
  if (enemyCountJumpTimer > 0) {
    const t = enemyCountJumpTimer / 0.3;
    const step = (t < 0.3) ? 1.2 : (t < 0.6 ? 0.9 : 1.0);
    size = 24 * step;
    enemyCountJumpTimer -= 1/60;
    if (enemyCountJumpTimer < 0) enemyCountJumpTimer = 0;
  }
  ctx.font = `${size}px monospace`;
  ctx.fillStyle = "#ffcc00";
  ctx.fillText(`${rest} / ${totalText}`, cw-20, 20);

  const gw = cw*0.3, gh = 18;
  const gx = (cw-gw)/2, gy = ch-40;
  const ratio = player.hp / player.maxHp;
  ctx.fillStyle = "#000000";
  ctx.fillRect(gx,gy,gw,gh);
  ctx.fillStyle = ratio>0.5 ? "#00ff00" : (ratio>0.2 ? "#ffff00" : "#ff0000");
  ctx.fillRect(gx,gy,gw*ratio,gh);
  ctx.strokeStyle = "#ffffff";
  ctx.strokeRect(gx,gy,gw,gh);
  ctx.fillStyle = "#ffffff";
  ctx.font = "16px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`HP ${Math.max(0,Math.floor(player.hp))}`, gx+gw/2, gy+gh/2);
}

function drawEndButtons(withDiff) {
  const bw = 180, bh = 50;
  const ry = ch*0.6;
  ctx.font = "20px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#222244";
  ctx.fillRect(cw*0.5-bw-20, ry, bw, bh);
  ctx.strokeStyle = "#00ffff";
  ctx.strokeRect(cw*0.5-bw-20, ry, bw, bh);
  ctx.fillStyle = "#00ffff";
  ctx.fillText("リトライ", cw*0.5-bw/2-20, ry+bh/2);

  ctx.fillStyle = "#442222";
  ctx.fillRect(cw*0.5+20, ry, bw, bh);
  ctx.strokeStyle = "#ff0000";
  ctx.strokeRect(cw*0.5+20, ry, bw, bh);
  ctx.fillStyle = "#ff4444";
  ctx.fillText("タイトル", cw*0.5+bw/2+20, ry+bh/2);

  if (withDiff) {
    const dx = cw*0.5 - bw/2;
    const dy = ry + 70;
    ctx.fillStyle = "#224422";
    ctx.fillRect(dx,dy,bw,bh);
    ctx.strokeStyle = "#00ff00";
    ctx.strokeRect(dx,dy,bw,bh);
    ctx.fillStyle = "#00ff00";
    ctx.fillText("難易度設定", dx + bw/2, dy+bh/2);
  }
}

// 設定オーバーレイ
function drawSettingsOverlay() {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0,0,cw,ch);

  ctx.fillStyle = "#ffffff";
  ctx.font = "28px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("設定", cw/2, ch*0.25);

  drawSlider(settingsUI.bgmSlider, bgmVolume, "BGM");
  drawSlider(settingsUI.seSlider,  seVolume,  "SE");

  ctx.textAlign = "left";
  ctx.font = "18px monospace";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("発射固定", settingsUI.fixedFireToggle.x, settingsUI.fixedFireToggle.y - 24);
  ctx.strokeStyle = "#ffffff";
  ctx.strokeRect(settingsUI.fixedFireToggle.x, settingsUI.fixedFireToggle.y,
                 settingsUI.fixedFireToggle.w, settingsUI.fixedFireToggle.h);
  if (fixedFire) {
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(settingsUI.fixedFireToggle.x, settingsUI.fixedFireToggle.y,
                 settingsUI.fixedFireToggle.w, settingsUI.fixedFireToggle.h);
  }

  if (pausedStateBeforeSettings &&
      pausedStateBeforeSettings !== STATE.TITLE &&
      pausedStateBeforeSettings !== STATE.DIFFICULTY) {
    drawButton(settingsUI.backButton, "戻る");
  }
  drawButton(settingsUI.titleButton, "タイトルへ");

  ctx.restore();
}

function drawSlider(slider, value, label) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.font = "18px monospace";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, slider.x, slider.y - 24);

  ctx.fillStyle = "#444444";
  ctx.fillRect(slider.x, slider.y, slider.w, slider.h);

  const knobX = slider.x + slider.w*value;
  ctx.fillStyle = "#00ffff";
  ctx.fillRect(slider.x, slider.y, slider.w*value, slider.h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(knobX-6, slider.y-4, 12, slider.h+8);
  ctx.restore();
}

function drawButton(btn, text) {
  ctx.save();
  ctx.fillStyle = "#222244";
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  ctx.strokeStyle = "#00ffff";
  ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
  ctx.fillStyle = "#00ffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "18px monospace";
  ctx.fillText(text, btn.x + btn.w/2, btn.y + btn.h/2);
  ctx.restore();
}

// 初期BGM＆ループ開始
playBGM(bgmTitle);
requestAnimationFrame(loop);
