const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreSpan = document.getElementById("score");
const timeSpan = document.getElementById("time");
const bossHPBar = document.getElementById("bossHPBar");
const bossHPFill = document.getElementById("bossHPFill");
const stageClearText = document.getElementById("stageClear");
const infoBtn = document.getElementById("infoBtn");
const infoText = document.getElementById("infoText");

let score = 0;
let remainingTime = 180;
let gameRunning = false;
let gameStarted = false;
let stageEnded = false;
let bossActive = false;
let bossHP = 100;
let boss = null;
let flashEffect = 0;
let heartParticles = [];
let bossPhase = 1;
let timerInterval = null;

const colors = ["crimson", "goldenrod", "mediumseagreen", "dodgerblue", "slategray", "purple", "hotpink", "orange"];
const directions = ["up", "down", "left", "right"];

let Circle = createCircle();

// 🎨 원 생성
function getRandomColor() {
  return colors[Math.floor(Math.random() * colors.length)];
}

function createCircle() {
  const dir = directions[Math.floor(Math.random() * directions.length)];
  let x, y;
  if (dir === "down") { x = Math.random() * (canvas.width - 50) + 25; y = -30; }
  else if (dir === "up") { x = Math.random() * (canvas.width - 50) + 25; y = canvas.height + 30; }
  else if (dir === "left") { x = canvas.width + 30; y = Math.random() * (canvas.height - 50) + 25; }
  else { x = -30; y = Math.random() * (canvas.height - 50) + 25; }

  return { x, y, radius: 25, speed: 2 + Math.random() * 2, color: getRandomColor(), dir };
}

// 💖 하트 파편
function spawnHearts(x, y) {
  for (let i = 0; i < 10; i++) {
    heartParticles.push({
      x, y,
      size: Math.random() * 6 + 4,
      alpha: 1,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 1.5) * 3
    });
  }
}

function drawHearts() {
  heartParticles.forEach((p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.size / 10, p.size / 10);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(0, -3, -5, -10, -10, -3);
    ctx.bezierCurveTo(-15, 5, 0, 12, 0, 20);
    ctx.bezierCurveTo(0, 12, 15, 5, 10, -3);
    ctx.bezierCurveTo(5, -10, 0, -3, 0, 0);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,80,120,${p.alpha})`;
    ctx.fill();
    ctx.restore();
  });

  heartParticles = heartParticles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.alpha -= 0.03;
    return p.alpha > 0;
  });
}

// 💀 보스 생성
function createBoss() {
  bossActive = true;
  bossPhase = 1;
  bossHP = 100;
  boss = {
    x: 230,
    y: 180,
    width: 140,
    height: 140,
    color: "#007bff", // 💙
    vx: 2.5,
    vy: 2,
    attackTimer: 0,
    teleportTimer: 0,
  };
  bossHPBar.style.display = "block";
}

// 💀 보스 이동 + 2페이즈
function moveBoss() {
  boss.x += boss.vx;
  boss.y += boss.vy;

  if (boss.x <= 0 || boss.x + boss.width >= canvas.width) boss.vx *= -1;
  if (boss.y <= 0 || boss.y + boss.height >= canvas.height - 50) boss.vy *= -1;

  // 2페이즈 진입
  if (bossHP <= 50 && bossPhase === 1) {
    bossPhase = 2;
    boss.width *= 1.3;
    boss.height *= 1.3;
    boss.color = "#ff3333"; // ❤️
    boss.vx *= 1.3;
    boss.vy *= 1.3;
  }

  // 돌진
  boss.attackTimer++;
  const attackLimit = bossPhase === 2 ? 120 : 180;
  if (boss.attackTimer > attackLimit) {
    const angle = Math.random() * Math.PI * 2;
    const speedMultiplier = bossPhase === 2 ? 8 : 6;
    boss.vx = Math.cos(angle) * speedMultiplier;
    boss.vy = Math.sin(angle) * speedMultiplier;
    setTimeout(() => {
      boss.vx /= 2;
      boss.vy /= 2;
    }, 600);
    boss.attackTimer = 0;
  }

  // 순간이동
  boss.teleportTimer++;
  const teleportLimit = bossPhase === 2 ? 240 : 360;
  if (boss.teleportTimer > teleportLimit) {
    boss.x = Math.random() * (canvas.width - boss.width);
    boss.y = Math.random() * (canvas.height - boss.height - 50);
    spawnHearts(boss.x + boss.width / 2, boss.y + boss.height / 2);
    boss.teleportTimer = 0;
  }
}

// 💥 보스 피격
function hitBoss() {
  bossHP--;
  bossHPFill.style.width = `${bossHP}%`;
  flashEffect = 10;
  spawnHearts(boss.x + boss.width / 2, boss.y + boss.height / 2);

  if (bossHP <= 0 && !stageEnded) {
    bossHP = 0;
    bossActive = false;
    bossHPBar.style.display = "none";
    showStageClear();
  }
}

// 🎯 일반 원 이동
function moveCircle() {
  if (Circle.dir === "down") Circle.y += Circle.speed;
  if (Circle.dir === "up") Circle.y -= Circle.speed;
  if (Circle.dir === "left") Circle.x -= Circle.speed;
  if (Circle.dir === "right") Circle.x += Circle.speed;

  if (Circle.x < -50 || Circle.x > canvas.width + 50 ||
      Circle.y < -50 || Circle.y > canvas.height + 50) {
    Circle = createCircle();
  }
}

// 🖱️ 클릭 판정
canvas.addEventListener("click", (e) => {
  if (!gameRunning) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  if (bossActive) {
    if (mx > boss.x && mx < boss.x + boss.width && my > boss.y && my < boss.y + boss.height) hitBoss();
  } else {
    const dx = mx - Circle.x;
    const dy = my - Circle.y;
    if (Math.sqrt(dx * dx + dy * dy) < Circle.radius) {
      score++;
      scoreSpan.textContent = score;
      Circle = createCircle();
    }
  }
});

// ⏰ 타이머
function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!gameRunning || stageEnded) return;
    remainingTime--;
    timeSpan.textContent = remainingTime;

    if (remainingTime === 150 && !bossActive) createBoss();
    if (remainingTime <= 0) {
      clearInterval(timerInterval);
      gameRunning = false;
      showGameOver();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

// ⏸️ 일시정지
function togglePause() {
  if (!gameStarted || stageEnded) return;
  gameRunning = !gameRunning;

  const pauseText = document.getElementById("pauseText");
  if (gameRunning) {
    pauseText.style.display = "none";
    startTimer();
    update();
  } else {
    pauseText.style.display = "block";
    stopTimer();
  }
}

// ⌨️ 키보드 제어
document.addEventListener("keydown", (e) => {
  if (e.key === "p" || e.key === "P") togglePause();
});

// 🎮 게임 시작
function startGame() {
  document.getElementById("startScreen").style.display = "none";
  gameStarted = true;
  gameRunning = true;
  stageEnded = false;
  bossActive = false;
  bossHPBar.style.display = "none";
  boss = null;
  remainingTime = 180;
  score = 0;
  scoreSpan.textContent = 0;
  timeSpan.textContent = remainingTime;
  stageClearText.style.opacity = 0;

  startTimer();
  update();
}

document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("infoBtn").addEventListener("click", () => {
  infoText.classList.toggle("show");
});

// 🎬 스테이지 클리어
function showStageClear() {
  stageEnded = true;
  gameRunning = false;
  stopTimer();
  const timeBonus = Math.floor(remainingTime * 5);
  const totalScore = score + timeBonus;
  stageClearText.innerHTML = `STAGE CLEAR!<br><small>최종 점수: ${totalScore} (보너스 ${timeBonus})</small>`;
  stageClearText.style.opacity = 1;
}

// 🎬 게임 오버
function showGameOver() {
  stageEnded = true;
  gameRunning = false;
  stopTimer();
  stageClearText.textContent = "TIME OVER";
  stageClearText.style.color = "#ff5555";
  stageClearText.style.opacity = 1;
}

// 🔁 루프
function update() {
  if (!gameRunning) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (bossActive) {
    moveBoss();
    drawBoss();
  } else {
    moveCircle();
    drawCircle();
  }

  drawHearts();
  requestAnimationFrame(update);
}

// 🎨 보스 & 원 그리기
function drawCircle() {
  ctx.beginPath();
  ctx.arc(Circle.x, Circle.y, Circle.radius, 0, Math.PI * 2);
  ctx.fillStyle = Circle.color;
  ctx.fill();
}

function drawBoss() {
  let color = flashEffect > 0 ? "#cccccc" : boss.color;
  flashEffect = Math.max(0, flashEffect - 1);
  ctx.fillStyle = color;
  ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
}
