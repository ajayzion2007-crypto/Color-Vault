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

  const WALL_THICKNESS = 24;
  const TARGET_GOAL = 10;

  const player = {
    x: 100,
    y: canvas.height / 2,
    size: 26,
    speed: 250,
    dashSpeed: 500,
    color: "#38bdf8",
  };

  // Vault Environment Layout
  const walls = [
    // Outer perimeter walls
    { x: 0, y: 0, w: canvas.width, h: WALL_THICKNESS },
    { x: 0, y: canvas.height - WALL_THICKNESS, w: canvas.width, h: WALL_THICKNESS },
    { x: 0, y: 0, w: WALL_THICKNESS, h: canvas.height },
    { x: canvas.width - WALL_THICKNESS, y: 0, w: WALL_THICKNESS, h: canvas.height },
    // Interior vault partitions
    { x: 220, y: 24, w: 22, h: 190 },
    { x: 220, y: 386, w: 22, h: 190 },
    { x: 520, y: 150, w: 22, h: 300 },
  ];

  // Raised platforms / walkways
  const platforms = [
    { x: 60, y: 220, w: 120, h: 160, label: "ENTRY PAD" },
    { x: 310, y: 240, w: 140, h: 120, label: "CORE" },
    { x: 600, y: 110, w: 140, h: 90, label: "NORTH" },
    { x: 600, y: 400, w: 140, h: 90, label: "SOUTH" },
  ];

  // Decorative vault objects (pillars & consoles)
  const decorations = [
    { type: "pillar", x: 140, y: 90, r: 16 },
    { type: "pillar", x: 140, y: 510, r: 16 },
    { type: "pillar", x: 380, y: 90, r: 16 },
    { type: "pillar", x: 380, y: 510, r: 16 },
    { type: "console", x: 260, y: 42, w: 48, h: 20 },
    { type: "console", x: 260, y: 538, w: 48, h: 20 },
  ];

  // Interactive Vault Door
  const vaultDoor = {
    x: canvas.width - WALL_THICKNESS - 8,
    y: canvas.height / 2 - 48,
    w: 16,
    h: 96,
    unlocked: false,
  };

  let target = spawnTarget();
  let score = 0;
  let currentLevel = 1;
  let lastTime = performance.now();
  let fpsTimer = 0;
  let frameCount = 0;
  let elapsedTime = 0;

  function rectOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function isPositionBlocked(x, y, radius) {
    const box = { x: x - radius, y: y - radius, w: radius * 2, h: radius * 2 };
    for (const w of walls) {
      if (rectOverlap(box, w)) return true;
    }
    for (const d of decorations) {
      if (d.type === "pillar") {
        if (Math.hypot(x - d.x, y - d.y) < radius + d.r + 4) return true;
      } else if (rectOverlap(box, d)) {
        return true;
      }
    }
    return false;
  }

  function spawnTarget() {
    const margin = WALL_THICKNESS + 28;
    for (let i = 0; i < 40; i++) {
      const x = margin + Math.random() * (canvas.width - margin * 2);
      const y = margin + Math.random() * (canvas.height - margin * 2);
      if (!isPositionBlocked(x, y, 16)) {
        return { x, y, radius: 12, color: "#fbbf24" };
      }
    }
    return { x: 380, y: 300, radius: 12, color: "#fbbf24" };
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

  function movePlayer(dx, dy) {
    const half = player.size / 2;

    player.x += dx;
    let box = { x: player.x - half, y: player.y - half, w: player.size, h: player.size };
    for (const w of walls) {
      if (rectOverlap(box, w)) {
        player.x -= dx;
        break;
      }
    }

    player.y += dy;
    box = { x: player.x - half, y: player.y - half, w: player.size, h: player.size };
    for (const w of walls) {
      if (rectOverlap(box, w)) {
        player.y -= dy;
        break;
      }
    }
  }

  function update(dt) {
    elapsedTime += dt;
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
    movePlayer(dx * currentSpeed * dt, dy * currentSpeed * dt);

    const half = player.size / 2;
    const dist = Math.hypot(player.x - target.x, player.y - target.y);
    if (dist < half + target.radius) {
      score += 1;
      scoreEl.textContent = String(score);
      if (score >= TARGET_GOAL) {
        vaultDoor.unlocked = true;
      }
      target = spawnTarget();
    }
  }

  function drawVaultFloor() {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Tiled floor grid
    ctx.strokeStyle = "#162033";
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

    // Glowing floor conduit line
    ctx.strokeStyle = vaultDoor.unlocked ? "rgba(52, 211, 153, 0.25)" : "rgba(56, 189, 248, 0.18)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(120, canvas.height / 2);
    ctx.lineTo(vaultDoor.x, canvas.height / 2);
    ctx.stroke();
  }

  function drawPlatforms() {
    for (const p of platforms) {
      ctx.fillStyle = "#172554";
      ctx.fillRect(p.x, p.y, p.w, p.h);

      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);

      ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2 + 4);
    }
  }

  function drawWalls() {
    for (const w of walls) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(w.x, w.y, w.w, w.h);

      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
    }
  }

  function drawDecorations() {
    for (const d of decorations) {
      if (d.type === "pillar") {
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.type === "console") {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(d.x, d.y, d.w, d.h);

        // Blinking status LED
        const blink = Math.sin(elapsedTime * 4) > 0;
        ctx.fillStyle = blink ? "#22c55e" : "#15803d";
        ctx.fillRect(d.x + 8, d.y + 6, 8, 8);
      }
    }
  }

  function drawVaultDoor() {
    ctx.fillStyle = vaultDoor.unlocked ? "#10b981" : "#ef4444";
    ctx.fillRect(vaultDoor.x, vaultDoor.y, vaultDoor.w, vaultDoor.h);

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.strokeRect(vaultDoor.x, vaultDoor.y, vaultDoor.w, vaultDoor.h);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      vaultDoor.unlocked ? "EXIT OPEN" : "LOCKED",
      vaultDoor.x - 8,
      vaultDoor.y + vaultDoor.h / 2 + 4
    );
  }

  function drawInteractiveOrb() {
    const pulse = 1 + Math.sin(elapsedTime * 5) * 0.15;
    ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius * 1.6 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = target.color;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawPlayer() {
    const half = player.size / 2;
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x - half, player.y - half, player.size, player.size);

    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x - half, player.y - half, player.size, player.size);
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawVaultFloor();
    drawPlatforms();
    drawWalls();
    drawDecorations();
    drawVaultDoor();
    drawInteractiveOrb();
    drawPlayer();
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
