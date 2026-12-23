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
    vx: 0,
    vy: 0,
    size: 26,
    accel: 1800,
    friction: 1400,
    maxSpeed: 240,
    dashSpeed: 480,
    facingX: 1,
    facingY: 0,
    walkCycle: 0,
    isMoving: false,
    isDashing: false,
    trail: [],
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

  const KEY_PALETTE = {
    red: { fill: "#ef4444", glow: "rgba(239, 68, 68, 0.3)", label: "RED" },
    blue: { fill: "#3b82f6", glow: "rgba(59, 130, 246, 0.3)", label: "BLUE" },
    green: { fill: "#22c55e", glow: "rgba(34, 197, 94, 0.3)", label: "GREEN" },
    yellow: { fill: "#eab308", glow: "rgba(234, 179, 8, 0.3)", label: "YELLOW" },
  };

  const collectedKeys = new Set();

  const colorKeys = [
    { id: "red", x: 100, y: 120, r: 12, collected: false },
    { id: "blue", x: 100, y: 480, r: 12, collected: false },
    { id: "green", x: 380, y: 150, r: 12, collected: false },
    { id: "yellow", x: 380, y: 450, r: 12, collected: false },
  ];

  const colorDoors = [
    { id: "red", x: 220, y: 214, w: 22, h: 86, locked: true },
    { id: "blue", x: 220, y: 300, w: 22, h: 86, locked: true },
    { id: "green", x: 520, y: 24, w: 22, h: 126, locked: true },
    { id: "yellow", x: 520, y: 450, w: 22, h: 126, locked: true },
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

    for (const door of colorDoors) {
      if (door.locked && rectOverlap(box, door)) {
        if (collectedKeys.has(door.id)) {
          door.locked = false;
        } else {
          return true;
        }
      }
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

  function isPlayerColliding(x, y) {
    const half = player.size / 2;
    const box = { x: x - half, y: y - half, w: player.size, h: player.size };

    for (const w of walls) {
      if (rectOverlap(box, w)) return true;
    }

    for (const door of colorDoors) {
      if (door.locked && rectOverlap(box, door)) {
        if (collectedKeys.has(door.id)) {
          door.locked = false;
        } else {
          return true;
        }
      }
    }

    for (const d of decorations) {
      if (d.type === "pillar") {
        if (Math.hypot(x - d.x, y - d.y) < half + d.r) return true;
      } else if (rectOverlap(box, d)) {
        return true;
      }
    }

    return false;
  }

  function movePlayer(dx, dy) {
    if (dx !== 0) {
      if (!isPlayerColliding(player.x + dx, player.y)) {
        player.x += dx;
      } else {
        player.vx = 0;
      }
    }

    if (dy !== 0) {
      if (!isPlayerColliding(player.x, player.y + dy)) {
        player.y += dy;
      } else {
        player.vy = 0;
      }
    }
  }

  function update(dt) {
    elapsedTime += dt;
    let ix = 0;
    let iy = 0;

    if (keys.has("arrowleft") || keys.has("a")) ix -= 1;
    if (keys.has("arrowright") || keys.has("d")) ix += 1;
    if (keys.has("arrowup") || keys.has("w")) iy -= 1;
    if (keys.has("arrowdown") || keys.has("s")) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const length = Math.hypot(ix, iy);
      ix /= length;
      iy /= length;
      player.facingX = ix;
      player.facingY = iy;
      player.isMoving = true;
    } else {
      player.isMoving = false;
    }

    player.isDashing = keys.has(" ") && player.isMoving;
    const targetMaxSpeed = player.isDashing ? player.dashSpeed : player.maxSpeed;

    if (player.isMoving) {
      player.vx += ix * player.accel * dt;
      player.vy += iy * player.accel * dt;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > targetMaxSpeed) {
        player.vx = (player.vx / speed) * targetMaxSpeed;
        player.vy = (player.vy / speed) * targetMaxSpeed;
      }
    } else {
      const speed = Math.hypot(player.vx, player.vy);
      const drop = player.friction * dt;
      if (speed <= drop) {
        player.vx = 0;
        player.vy = 0;
      } else {
        player.vx -= (player.vx / speed) * drop;
        player.vy -= (player.vy / speed) * drop;
      }
    }

    movePlayer(player.vx * dt, player.vy * dt);

    // Update walk animation & dash trail
    const currentSpeed = Math.hypot(player.vx, player.vy);
    if (currentSpeed > 15) {
      player.walkCycle += dt * (player.isDashing ? 18 : 11);
    } else {
      player.walkCycle = 0;
    }

    if (player.isDashing) {
      player.trail.push({ x: player.x, y: player.y, alpha: 0.55 });
    }
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].alpha -= dt * 3.2;
      if (player.trail[i].alpha <= 0) {
        player.trail.splice(i, 1);
      }
    }

    const half = player.size / 2;
    // Check color key collection
    for (const k of colorKeys) {
      if (!k.collected && Math.hypot(player.x - k.x, player.y - k.y) < half + k.r) {
        k.collected = true;
        collectedKeys.add(k.id);
        const badge = document.querySelector(`.key-badge[data-key="${k.id}"]`);
        if (badge) badge.classList.add("collected");
      }
    }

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

    // Dash trail afterimages
    for (const t of player.trail) {
      ctx.fillStyle = `rgba(56, 189, 248, ${t.alpha * 0.6})`;
      ctx.fillRect(t.x - half, t.y - half, player.size, player.size);
    }

    // Idle breathing / walk bobbing animation
    const bobOffset = player.isMoving
      ? Math.sin(player.walkCycle) * 2.5
      : Math.sin(elapsedTime * 3) * 1.2;

    ctx.save();
    ctx.translate(player.x, player.y + bobOffset);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, half + 2 - bobOffset, half * 0.85, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = player.isDashing ? "#7dd3fc" : player.color;
    ctx.fillRect(-half, -half, player.size, player.size);

    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(-half, -half, player.size, player.size);

    // Directional visor / eyes
    const eyeOffsetX = player.facingX * 4;
    const eyeOffsetY = player.facingY * 4;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-6 + eyeOffsetX, -4 + eyeOffsetY, 4, 6);
    ctx.fillRect(2 + eyeOffsetX, -4 + eyeOffsetY, 4, 6);

    ctx.restore();
  }

  function drawColorDoors() {
    for (const door of colorDoors) {
      const palette = KEY_PALETTE[door.id];
      if (!door.locked) {
        ctx.strokeStyle = palette.fill;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(door.x, door.y, door.w, door.h);
        ctx.setLineDash([]);
        continue;
      }

      ctx.fillStyle = palette.fill;
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.strokeRect(door.x, door.y, door.w, door.h);
    }
  }

  function drawColorKeys() {
    for (const k of colorKeys) {
      if (k.collected) continue;
      const palette = KEY_PALETTE[k.id];
      const pulse = 1 + Math.sin(elapsedTime * 5) * 0.14;

      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.arc(k.x, k.y, k.r * 1.7 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.fill;
      ctx.beginPath();
      ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(palette.label, k.x, k.y - k.r - 6);
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawVaultFloor();
    drawPlatforms();
    drawWalls();
    drawColorDoors();
    drawDecorations();
    drawVaultDoor();
    drawColorKeys();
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
