(function () {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreEl");
  const bestEl = document.getElementById("bestEl");
  const speedEl = document.getElementById("speedEl");

  const overlay = document.getElementById("overlay");
  const overlayText = document.getElementById("overlayText");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  const dirButtons = Array.from(document.querySelectorAll("[data-dir]"));

  // 网格大小（越大越细致，但也越难）
  const cols = 20;
  const rows = 20;
  const cell = Math.floor(canvas.width / cols);

  // 游戏节奏：吃到食物后加速（tick 间隔递减）
  const baseTickMs = 140;
  const minTickMs = 65;
  const speedStepMs = 6;

  let tickMs = baseTickMs;
  let timer = null;
  let running = false;
  let paused = false;

  // 方向：{dx, dy}
  let dir = { dx: 1, dy: 0 };
  let nextDir = { dx: 1, dy: 0 }; // 玩家下次按键会设置它（只在每次 tick 变更）

  let snake = [];
  let food = { x: 10, y: 10 };
  let score = 0;
  let best = Number(localStorage.getItem("snake_best_v1") ?? "0");
  if (!Number.isFinite(best)) best = 0;
  bestEl.textContent = String(best);

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function samePos(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function isOpposite(a, b) {
    return a.dx === -b.dx && a.dy === -b.dy;
  }

  function resetGame() {
    tickMs = baseTickMs;
    running = true;
    paused = false;

    score = 0;
    scoreEl.textContent = "0";
    speedEl.textContent = `${Math.round((baseTickMs / tickMs) * 100)}%`;

    dir = { dx: 1, dy: 0 };
    nextDir = { dx: 1, dy: 0 };

    // 初始蛇：长度 3
    const startX = 6;
    const startY = 10;
    snake = [
      { x: startX + 2, y: startY },
      { x: startX + 1, y: startY },
      { x: startX, y: startY },
    ];

    placeFood();

    overlayText.textContent = "游戏进行中";
    overlay.hidden = true;
    restartBtn.hidden = true;
    pauseBtn.textContent = "暂停";

    startLoop();
  }

  function startLoop() {
    stopLoop();
    timer = window.setInterval(() => {
      if (!running || paused) return;
      step();
    }, tickMs);
  }

  function stopLoop() {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function placeFood() {
    // 找到一个不在蛇身上的格子
    while (true) {
      const x = randInt(0, cols - 1);
      const y = randInt(0, rows - 1);
      if (!snake.some((s) => s.x === x && s.y === y)) {
        food = { x, y };
        return;
      }
    }
  }

  function step() {
    // 在每次 tick 只允许变更一次方向，避免玩家连点导致瞬移
    if (!isOpposite(nextDir, dir)) {
      dir = nextDir;
    }

    const head = snake[0];
    const newHead = { x: head.x + dir.dx, y: head.y + dir.dy };

    // 撞墙
    if (newHead.x < 0 || newHead.x >= cols || newHead.y < 0 || newHead.y >= rows) {
      return gameOver();
    }

    // 撞到自己
    if (snake.some((s) => s.x === newHead.x && s.y === newHead.y)) {
      return gameOver();
    }

    snake.unshift(newHead);

    // 吃到食物：不移除尾巴（蛇变长）+ 加速
    if (samePos(newHead, food)) {
      score += 1;
      scoreEl.textContent = String(score);

      tickMs = Math.max(minTickMs, tickMs - speedStepMs);
      speedEl.textContent = `${Math.round((baseTickMs / tickMs) * 100)}%`;

      // tickMs 变化需要重置定时器
      startLoop();

      placeFood();
    } else {
      // 正常移动：移除尾巴
      snake.pop();
    }

    draw();
  }

  function gameOver() {
    running = false;
    stopLoop();
    overlay.hidden = false;
    overlayText.textContent = `游戏结束！分数：${score}`;
    restartBtn.hidden = false;
    pauseBtn.textContent = "暂停";

    if (score > best) {
      best = score;
      localStorage.setItem("snake_best_v1", String(best));
      bestEl.textContent = String(best);
    }
    draw(); // 确保最后一帧显示
  }

  function draw() {
    // 背景
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(0,0,0,.10)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 网格（弱化）
    ctx.strokeStyle = "rgba(255,255,255,.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cell, 0);
      ctx.lineTo(x * cell, rows * cell);
      ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * cell);
      ctx.lineTo(cols * cell, y * cell);
      ctx.stroke();
    }

    // 食物
    const fx = food.x * cell;
    const fy = food.y * cell;
    ctx.fillStyle = "rgba(255,90,107,.95)";
    ctx.fillRect(fx + 6, fy + 6, cell - 12, cell - 12);

    // 蛇
    for (let i = 0; i < snake.length; i++) {
      const s = snake[i];
      const sx = s.x * cell;
      const sy = s.y * cell;

      const t = i / Math.max(1, snake.length - 1);
      const alpha = 0.85 - t * 0.35;
      ctx.fillStyle = `rgba(56,211,159,${alpha})`;
      ctx.fillRect(sx + 4, sy + 4, cell - 8, cell - 8);

      // 头部描边
      if (i === 0) {
        ctx.strokeStyle = "rgba(90,167,255,.75)";
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 3, sy + 3, cell - 6, cell - 6);
      }
    }
  }

  function setDirFromButton(dirName) {
    const map = {
      up: { dx: 0, dy: -1 },
      down: { dx: 0, dy: 1 },
      left: { dx: -1, dy: 0 },
      right: { dx: 1, dy: 0 },
    };
    const nd = map[dirName];
    if (!nd) return;
    // 不能直接反向
    if (isOpposite(nd, dir)) return;
    nextDir = nd;
  }

  function showStart() {
    running = false;
    paused = false;
    stopLoop();
    overlay.hidden = false;
    overlayText.textContent = "点击「开始」玩";
    restartBtn.hidden = true;
    pauseBtn.textContent = "暂停";
    draw();
  }

  // 绑定按钮事件（不依赖键盘）
  dirButtons.forEach((btn) => {
    btn.addEventListener("click", () => setDirFromButton(btn.getAttribute("data-dir")));
    btn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      setDirFromButton(btn.getAttribute("data-dir"));
    }, { passive: false });
  });

  function onKeyDown(e) {
    const code = e.code;
    const key = e.key;

    // 兼容：Arrow / WASD
    // - ArrowUp/Down/Left/Right
    // - KeyW/KeyA/KeyS/KeyD
    let dirName = null;
    if (code === "ArrowUp" || key === "w" || key === "W") dirName = "up";
    else if (code === "ArrowDown" || key === "s" || key === "S") dirName = "down";
    else if (code === "ArrowLeft" || key === "a" || key === "A") dirName = "left";
    else if (code === "ArrowRight" || key === "d" || key === "D") dirName = "right";

    if (!dirName) return;

    // 避免方向键滚动页面
    if (code && code.startsWith("Arrow")) e.preventDefault();

    if (!running) {
      // 若还没开始，按方向键/WASD则直接开始（更顺手）
      resetGame();
      return;
    }
    if (paused) return;

    setDirFromButton(dirName);
  }

  document.addEventListener("keydown", onKeyDown);

  startBtn.addEventListener("click", resetGame);
  restartBtn.addEventListener("click", resetGame);
  pauseBtn.addEventListener("click", () => {
    if (!running) return;
    paused = !paused;
    pauseBtn.textContent = paused ? "继续" : "暂停";
    overlayText.textContent = paused ? "已暂停" : "游戏进行中";
  });

  // 初始渲染
  draw();
  showStart();
})();

