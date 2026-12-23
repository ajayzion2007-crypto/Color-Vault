(() => {
  const mainMenu = document.getElementById("mainMenu");
  const gameScreen = document.getElementById("gameScreen");
  const howToPlayModal = document.getElementById("howToPlayModal");

  const playBtn = document.getElementById("playBtn");
  const howToPlayBtn = document.getElementById("howToPlayBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const backToMenuBtn = document.getElementById("backToMenuBtn");

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const fpsEl = document.getElementById("fps");
  const hudLevelEl = document.getElementById("hudLevel");

  const keys = new Set();
  let isPlaying = false;
  let animationFrameId = null;

  const player = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    size: 28,
    speed: 260,
    dashSpeed: 540,
    color: "#38bdf8",
  };

  let target = spawnTarget();
  let score = 0;
  let currentLevel = 1;
  let lastTime = performance.now();
  let fpsTimer = 0;
  let frameCount = 0;

  function spawnTarget() {
    const margin = 32;
    return {
      x: margin + Math.random() * (canvas.width - margin * 2),
      y: margin + Math.random() * (canvas.height - margin * 2),
      radius: 12,
      color: "#fbbf24",
    };
  }

  function startGame() {
    mainMenu.classList.add("hidden");
    gameScreen.classList.remove("hidden");
    isPlaying = true;
    hudLevelEl.textContent = String(currentLevel);
    lastTime = performance.now();
    if (!animationFrameId) {
      animationFrameId = requestAnimationFrame(loop);
    }
  }

  function returnToMenu() {
    isPlaying = false;
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    gameScreen.classList.add("hidden");
    mainMenu.classList.remove("hidden");
  }

  playBtn.addEventListener("click", startGame);
  backToMenuBtn.addEventListener("click", returnToMenu);

  howToPlayBtn.addEventListener("click", () => {
    howToPlayModal.classList.remove("hidden");
  });

  closeModalBtn.addEventListener("click", () => {
    howToPlayModal.classList.add("hidden");
  });

  howToPlayModal.addEventListener("click", (e) => {
    if (e.target === howToPlayModal) {
      howToPlayModal.classList.add("hidden");
    }
  });

  window.addEventListener("keydown", (e) => {
    if (!isPlaying) return;
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }
    keys.add(key);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
  });

  function update(dt) {
    let dx = 0;
    let dy = 0;

    if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
    if (keys.has("arrowright") || keys.has("d")) dx += 1;
    if (keys.has("arrowup") || keys.has("w")) dy -= 1;
    if (keys.has("arrowdown") || keys.has("s")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
    }

    const currentSpeed = keys.has(" ") ? player.dashSpeed : player.speed;
    player.x += dx * currentSpeed * dt;
    player.y += dy * currentSpeed * dt;

    const half = player.size / 2;
    player.x = Math.max(half, Math.min(canvas.width - half, player.x));
    player.y = Math.max(half, Math.min(canvas.height - half, player.y));

    const dist = Math.hypot(player.x - target.x, player.y - target.y);
    if (dist < half + target.radius) {
      score += 1;
      scoreEl.textContent = String(score);
      target = spawnTarget();
    }
  }

  function drawGrid() {
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x <= canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();

    ctx.fillStyle = target.color;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.fill();

    const half = player.size / 2;
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x - half, player.y - half, player.size, player.size);
  }

  function loop(now) {
    if (!isPlaying) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    frameCount += 1;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      fpsEl.textContent = String(Math.round(frameCount / fpsTimer));
      frameCount = 0;
      fpsTimer = 0;
    }

    update(dt);
    render();
    animationFrameId = requestAnimationFrame(loop);
  }
})();
