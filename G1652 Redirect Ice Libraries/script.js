(() => {
  "use strict";

  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }

  const {
    COLS,
    ROWS,
    TILE_SIZE,
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    GAME_STATES,
    TILE_TYPES,
    DIRECTIONS,
    OPPOSITE_DIR,
    PERPENDICULAR_DIRS,
    LEVELS,
    calculateStars,
  } = globalThis.ICE_GAME_DATA;

  // =========================================================================
  // DOM References
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudLevelName = document.getElementById("hud-level-name");
  const hudLevelIndicator = document.getElementById("hud-level-indicator");
  const hudRecords = document.getElementById("hud-records");
  const hudSigns = document.getElementById("hud-signs");
  const hudTimer = document.getElementById("hud-timer");
  const hudIceTimer = document.getElementById("hud-ice-timer");
  const hudIceBar = document.getElementById("hud-ice-bar");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayLevelSelect = document.getElementById("overlay-level-select");
  const levelSelectGrid = document.getElementById("level-select-grid");
  const levelSelectSummary = document.getElementById("level-select-summary");
  const overlayBriefing = document.getElementById("overlay-briefing");
  const overlayPaused = document.getElementById("overlay-paused");
  const overlayWin = document.getElementById("overlay-win");
  const overlayGameOver = document.getElementById("overlay-gameover");

  const briefingBadge = document.getElementById("briefing-badge");
  const briefingTitle = document.getElementById("briefing-title");
  const briefingSubtitle = document.getElementById("briefing-subtitle");
  const briefingSteps = document.getElementById("briefing-steps");

  const winTitle = document.getElementById("win-title");
  const winMessage = document.getElementById("win-message");
  const winRecords = document.getElementById("win-records");
  const winSigns = document.getElementById("win-signs");
  const winTime = document.getElementById("win-time");
  const winStability = document.getElementById("win-stability");
  const winStarsRow = document.getElementById("win-stars-row");
  const winBestLine = document.getElementById("win-best-line");
  const winStarHint = document.getElementById("win-star-hint");
  const btnNextLevel = document.getElementById("btn-next-level");

  const gameoverReason = document.getElementById("gameover-reason");
  const selectedTileLabel = document.getElementById("selected-tile-label");
  const tileInspector = document.getElementById("tile-inspector");
  const dirCenterPreview = document.getElementById("dir-center-preview");
  const controlFeedback = document.getElementById("control-feedback");
  const legendSignTTL = document.getElementById("legend-sign-ttl");

  const dirButtons = Array.from(document.querySelectorAll(".dir-btn"));
  const btnMute = document.getElementById("btn-mute");
  const btnSpeed = document.getElementById("btn-speed");
  const btnContrast = document.getElementById("btn-contrast");
  const btnUndoSign = document.getElementById("btn-undo-sign");
  const btnTogglePreview = document.getElementById("btn-toggle-preview");
  const btnResetProgress = document.getElementById("btn-reset-progress");

  // =========================================================================
  // Mutable Game State
  // =========================================================================
  const state = {
    gameState: GAME_STATES.MENU,
    activeOverlay: "menu", // menu | levelSelect | briefing | none
    currentLevelIndex: 0,
    completedLevels: new Set(),
    levelStats: {},
    lastWinSummary: null,
    prefs: globalThis.ICE_STORAGE.loadPreferences(),

    grid: [],
    shelfDecor: [],
    records: [],
    agents: [],
    blockers: [],
    signs: [],
    signHistory: [],
    particles: [],
    popups: [],
    snowflakes: [],

    selectedTile: null,
    hoverTile: null,
    selectedDirection: "RIGHT",
    signsRemaining: 0,
    signsUsed: 0,
    elapsedTime: 0,
    globalTime: 0,
    gameOverReason: "",
    feedbackTimer: 0,
    lastWarningStage: 0,
  };

  let lastFrameTime = 0;
  const SPEED_STEPS = [1, 1.5, 2];
  const reducedMotionQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let prefersReducedMotion = Boolean(reducedMotionQuery?.matches);
  if (reducedMotionQuery?.addEventListener) {
    reducedMotionQuery.addEventListener("change", (ev) => {
      prefersReducedMotion = Boolean(ev.matches);
    });
  }

  function cycleGameSpeed() {
    const idx = SPEED_STEPS.indexOf(state.prefs.gameSpeed);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    state.prefs.gameSpeed = next;
    globalThis.ICE_STORAGE.savePreferences(state.prefs);
    globalThis.ICE_AUDIO.playToggle();
    if (typeof syncSpeedUI === "function") syncSpeedUI();
    setFeedback(`Simulation speed set to ${next}x.`, "ok");
  }

  // =========================================================================
  // Initialization & Canvas HiDPI Setup
  // =========================================================================
  function setupCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initSnowflakes() {
    state.snowflakes = [];
    for (let i = 0; i < 42; i++) {
      state.snowflakes.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        r: 1.1 + Math.random() * 2.1,
        vy: 14 + Math.random() * 22,
        vx: -8 + Math.random() * 16,
        alpha: 0.25 + Math.random() * 0.45,
      });
    }
  }

  // =========================================================================
  // Level Loading & Parsing
  // =========================================================================
  function loadLevel(levelIndex, showBriefing = false) {
    const level = LEVELS[levelIndex];
    if (!level) return;

    state.currentLevelIndex = levelIndex;
    state.grid = [];
    state.shelfDecor = [];
    state.records = [];
    state.agents = [];
    state.blockers = [];
    state.signs = [];
    state.signHistory = [];
    state.particles = [];
    state.popups = [];
    state.signsRemaining = level.maxSigns;
    state.signsUsed = 0;
    state.elapsedTime = 0;
    state.gameOverReason = "";
    state.lastWarningStage = 0;

    const bookPalette = ["#38bdf8", "#fbbf24", "#f472b6", "#34d399", "#818cf8", "#fb7185"];

    for (let r = 0; r < ROWS; r++) {
      const rowArr = [];
      const decorRow = [];
      const line = level.layout[r];
      for (let c = 0; c < COLS; c++) {
        const ch = line[c];
        let type = TILE_TYPES.PATH;
        if (ch === "#") {
          type = TILE_TYPES.WALL;
        } else if (ch === "M") {
          type = TILE_TYPES.MELTING;
        } else if (ch === "R") {
          state.records.push({
            id: `rec-${r}-${c}`,
            row: r,
            col: c,
            collected: false,
            bobOffset: Math.random() * Math.PI * 2,
          });
        }

        rowArr.push({
          row: r,
          col: c,
          type,
          meltProgress: 0, // 0 = solid, 1 = melted
          meltDuration: level.meltDuration,
          shimmerOffset: (r * 0.7 + c * 1.1) % (Math.PI * 2),
        });

        // Deterministic bookshelf colors for wall tiles
        const books = [];
        for (let b = 0; b < 5; b++) {
          books.push({
            color: bookPalette[(r * 7 + c * 3 + b * 5) % bookPalette.length],
            height: 11 + ((r + c + b) % 5),
          });
        }
        decorRow.push(books);
      }
      state.grid.push(rowArr);
      state.shelfDecor.push(decorRow);
    }

    // Spawn agents
    level.agentSpawns.forEach((sp, idx) => {
      state.agents.push({
        id: idx,
        row: sp.row,
        col: sp.col,
        targetRow: sp.row,
        targetCol: sp.col,
        progress: 0,
        dir: sp.dir,
        speed: level.agentSpeed,
        color: sp.color,
        cloak: sp.cloak,
        trapped: false,
        waiting: false,
        moving: false,
        bouncedThisStep: false,
        stepPhase: idx * 1.4,
        trail: [],
      });
      // Determine initial next tile
      decideNextAgentStep(state.agents[state.agents.length - 1]);
    });

    // Spawn moving blockers
    level.blockerSpawns.forEach((bp, idx) => {
      const blocker = {
        id: idx,
        row: bp.row,
        col: bp.col,
        targetRow: bp.row,
        targetCol: bp.col,
        progress: 0,
        dir: bp.dir,
        speed: bp.speed,
        pulsePhase: idx * 1.7,
      };
      decideNextBlockerStep(blocker);
      state.blockers.push(blocker);
    });

    // Select a convenient default valid tile near first agent
    const defaultTile = findFirstWalkableTileAhead(state.agents[0]) || findFirstWalkableTile();
    state.selectedTile = defaultTile;
    setSelectedDirection(level.agentSpawns[0].dir === "RIGHT" ? "DOWN" : "RIGHT");

    legendSignTTL.textContent = `${level.signTTL}s`;
    updateHUD();
    updateControlPanel();

    if (showBriefing && level.showBriefingOnStart) {
      populateBriefing(level);
      state.gameState = GAME_STATES.PAUSED;
      state.activeOverlay = "briefing";
      syncOverlays();
      setFeedback("Read the briefing and click Begin Level to start.");
    } else {
      state.gameState = GAME_STATES.PLAYING;
      state.activeOverlay = "none";
      syncOverlays();
      setFeedback("Click an ice tile, choose a direction, and place a sign.", "ok");
    }
  }

  function populateBriefing(level) {
    briefingBadge.textContent = `Level ${level.number} Briefing`;
    briefingTitle.textContent = level.name;
    briefingSubtitle.textContent = level.subtitle;
    briefingSteps.innerHTML = level.briefingSteps.map((s) => `<li>${s}</li>`).join("");
  }

  function findFirstWalkableTileAhead(agent) {
    if (!agent) return null;
    const d = DIRECTIONS[agent.dir];
    for (let step = 1; step <= 4; step++) {
      const r = agent.row + d.dr * step;
      const c = agent.col + d.dc * step;
      if (isTilePlaceable(r, c)) {
        return { row: r, col: c };
      }
    }
    return null;
  }

  function findFirstWalkableTile() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTilePlaceable(r, c)) return { row: r, col: c };
      }
    }
    return null;
  }

  const {
    inBounds,
    getTile: simGetTile,
    isTileWalkable: simIsTileWalkable,
    isBlockerAtOrEntering: simIsBlockerAtOrEntering,
    getSignAt: simGetSignAt,
    computeIceStabilityPct,
    areRemainingRecordsReachable,
    predictAgentPath: simPredictAgentPath,
    formatElapsedTime,
  } = globalThis.ICE_SIMULATION;

  // =========================================================================
  // Tile & Collision Helpers
  // =========================================================================
  function getTile(r, c) {
    return simGetTile(state.grid, r, c);
  }

  function isTileWalkable(r, c) {
    return simIsTileWalkable(state.grid, r, c);
  }

  function isTilePlaceable(r, c) {
    return isTileWalkable(r, c);
  }

  function isBlockerAtOrEntering(r, c) {
    return simIsBlockerAtOrEntering(state.blockers, r, c);
  }

  function getSignAt(r, c) {
    return simGetSignAt(state.signs, r, c);
  }

  // =========================================================================
  // Agent & Blocker Movement Logic
  // =========================================================================
  function decideNextBlockerStep(blocker) {
    const d = DIRECTIONS[blocker.dir];
    const nr = blocker.row + d.dr;
    const nc = blocker.col + d.dc;
    if (isTileWalkable(nr, nc)) {
      blocker.targetRow = nr;
      blocker.targetCol = nc;
      blocker.progress = 0;
      return;
    }

    const opp = OPPOSITE_DIR[blocker.dir];
    const od = DIRECTIONS[opp];
    const or = blocker.row + od.dr;
    const oc = blocker.col + od.dc;
    if (isTileWalkable(or, oc)) {
      blocker.dir = opp;
      blocker.targetRow = or;
      blocker.targetCol = oc;
      blocker.progress = 0;
      return;
    }

    // Fallback perpendicular if blocked by newly melted floor
    for (const pDir of PERPENDICULAR_DIRS[blocker.dir]) {
      const pd = DIRECTIONS[pDir];
      if (isTileWalkable(blocker.row + pd.dr, blocker.col + pd.dc)) {
        blocker.dir = pDir;
        blocker.targetRow = blocker.row + pd.dr;
        blocker.targetCol = blocker.col + pd.dc;
        blocker.progress = 0;
        return;
      }
    }

    blocker.targetRow = blocker.row;
    blocker.targetCol = blocker.col;
    blocker.progress = 0;
  }

  function decideNextAgentStep(agent) {
    if (agent.trapped) {
      agent.moving = false;
      return;
    }

    const currentTile = getTile(agent.row, agent.col);
    if (!currentTile || currentTile.type === TILE_TYPES.MELTED) {
      agent.trapped = true;
      agent.moving = false;
      return;
    }

    // 1. Collect record on current tile
    const rec = state.records.find(
      (recItem) => !recItem.collected && recItem.row === agent.row && recItem.col === agent.col
    );
    if (rec) {
      rec.collected = true;
      globalThis.ICE_AUDIO.playRecordCollect();
      spawnBurst(
        (rec.col + 0.5) * TILE_SIZE,
        (rec.row + 0.5) * TILE_SIZE,
        "#fbbf24",
        18
      );
      spawnPopup(
        (rec.col + 0.5) * TILE_SIZE,
        rec.row * TILE_SIZE + 12,
        "+1 Record",
        "#fde68a"
      );
      updateHUD();
      if (checkWinCondition()) return;
    }

    // 2. Check directional sign on current tile
    const sign = getSignAt(agent.row, agent.col);
    if (sign && sign.dir !== agent.dir) {
      agent.dir = sign.dir;
      sign.usesLeft -= 1;
      globalThis.ICE_AUDIO.playRedirect();
      spawnBurst(
        (sign.col + 0.5) * TILE_SIZE,
        (sign.row + 0.5) * TILE_SIZE,
        "#7dd3fc",
        12
      );
      spawnPopup(
        (sign.col + 0.5) * TILE_SIZE,
        sign.row * TILE_SIZE + 14,
        "Redirect!",
        "#bae6fd"
      );
      if (sign.usesLeft <= 0) {
        state.signs = state.signs.filter((s) => s !== sign);
        state.signHistory = state.signHistory.filter(
          (h) => !(h.row === sign.row && h.col === sign.col)
        );
        updateControlPanel();
      }
    }

    // 3. Evaluate candidate directions: preferred -> reverse -> perpendiculars
    const candidates = [
      agent.dir,
      OPPOSITE_DIR[agent.dir],
      ...PERPENDICULAR_DIRS[agent.dir],
    ];

    let hasStaticEscape = false;
    for (const dirKey of candidates) {
      const d = DIRECTIONS[dirKey];
      const nr = agent.row + d.dr;
      const nc = agent.col + d.dc;
      if (isTileWalkable(nr, nc)) {
        hasStaticEscape = true;
        if (!isBlockerAtOrEntering(nr, nc)) {
          agent.dir = dirKey;
          agent.targetRow = nr;
          agent.targetCol = nc;
          agent.moving = true;
          agent.waiting = false;
          return;
        }
      }
    }

    agent.targetRow = agent.row;
    agent.targetCol = agent.col;
    agent.moving = false;

    if (!hasStaticEscape) {
      agent.trapped = true;
    } else {
      // Only temporarily blocked by a moving sentinel
      agent.waiting = true;
    }
  }

  function updateAgents(dt) {
    for (const agent of state.agents) {
      if (agent.trapped || state.gameState !== GAME_STATES.PLAYING) continue;

      if (!agent.moving) {
        if (agent.waiting) {
          decideNextAgentStep(agent);
        }
        continue;
      }

      // If target tile just melted or a blocker moved head-on into target tile, bounce cleanly once per edge
      const targetMelted = !isTileWalkable(agent.targetRow, agent.targetCol);
      const targetBlockedBySentinel = !agent.bouncedThisStep && isBlockerAtOrEntering(agent.targetRow, agent.targetCol);
      if ((targetMelted || targetBlockedBySentinel) && isTileWalkable(agent.row, agent.col)) {
        const oldTargetR = agent.targetRow;
        const oldTargetC = agent.targetCol;
        agent.targetRow = agent.row;
        agent.targetCol = agent.col;
        agent.row = oldTargetR;
        agent.col = oldTargetC;
        agent.progress = Math.max(0, 1 - agent.progress);
        agent.dir = OPPOSITE_DIR[agent.dir];
        agent.bouncedThisStep = true;
        continue;
      }

      agent.stepPhase += dt * 10;
      agent.progress += agent.speed * dt;

      // Guard against huge dt spikes with bounded iterations
      let guard = 0;
      while (agent.moving && agent.progress >= 1 && guard < 3) {
        guard += 1;
        agent.progress -= 1;
        agent.row = agent.targetRow;
        agent.col = agent.targetCol;
        agent.bouncedThisStep = false;
        decideNextAgentStep(agent);
        if (state.gameState !== GAME_STATES.PLAYING) return;
      }
      if (!agent.moving) {
        agent.progress = 0;
      }
      const gx = agent.col + (agent.targetCol - agent.col) * agent.progress;
      const gy = agent.row + (agent.targetRow - agent.row) * agent.progress;
      const px = (gx + 0.5) * TILE_SIZE;
      const py = (gy + 0.5) * TILE_SIZE + 10;
      const lastPt = agent.trail[agent.trail.length - 1];
      if (!lastPt || Math.hypot(px - lastPt.x, py - lastPt.y) >= 6) {
        agent.trail.push({ x: px, y: py });
        if (agent.trail.length > 14) agent.trail.shift();
      }
    }
  }

  function updateBlockers(dt) {
    for (const blocker of state.blockers) {
      blocker.pulsePhase += dt * 4.5;
      if (blocker.row === blocker.targetRow && blocker.col === blocker.targetCol) {
        decideNextBlockerStep(blocker);
        continue;
      }
      blocker.progress += blocker.speed * dt;
      let guard = 0;
      while (blocker.progress >= 1 && guard < 3) {
        guard += 1;
        blocker.progress -= 1;
        blocker.row = blocker.targetRow;
        blocker.col = blocker.targetCol;
        decideNextBlockerStep(blocker);
      }
    }
  }

  function updateSigns(dt) {
    for (let i = state.signs.length - 1; i >= 0; i--) {
      const sign = state.signs[i];
      sign.timeLeft -= dt;
      if (sign.timeLeft <= 0) {
        spawnBurst(
          (sign.col + 0.5) * TILE_SIZE,
          (sign.row + 0.5) * TILE_SIZE,
          "#93c5fd",
          8
        );
        state.signs.splice(i, 1);
        state.signHistory = state.signHistory.filter(
          (h) => !(h.row === sign.row && h.col === sign.col)
        );
        updateControlPanel();
      }
    }
  }

  function updateMeltingTiles(dt) {
    let tileMeltedThisFrame = false;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = state.grid[r][c];
        if (tile.type !== TILE_TYPES.MELTING) continue;

        tile.meltProgress += dt / tile.meltDuration;
        if (tile.meltProgress >= 1) {
          tile.meltProgress = 1;
          tile.type = TILE_TYPES.MELTED;
          tileMeltedThisFrame = true;

          // Remove any sign on melted tile
          state.signs = state.signs.filter((s) => !(s.row === r && s.col === c));

          // Trap any agent standing still on the melted tile
          for (const agent of state.agents) {
            if (!agent.moving && agent.row === r && agent.col === c) {
              agent.trapped = true;
            }
          }

          spawnBurst((c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, "#bae6fd", 16);
          spawnPopup((c + 0.5) * TILE_SIZE, r * TILE_SIZE + 16, "Shattered!", "#fda4af");
        }
      }
    }

    if (tileMeltedThisFrame) {
      globalThis.ICE_AUDIO.playIceCrack();
      updateControlPanel();
      checkLoseCondition();
    }
  }

  // =========================================================================
  // Win / Lose Detection (with BFS Reachability)
  // =========================================================================
  function checkWinCondition() {
    const remaining = state.records.filter((r) => !r.collected);
    if (remaining.length === 0) {
      triggerWin();
      return true;
    }
    return false;
  }

  function checkLoseCondition() {
    if (state.gameState !== GAME_STATES.PLAYING) return;

    const remainingRecords = state.records.filter((r) => !r.collected);
    if (remainingRecords.length === 0) return;

    const { reachable, activeAgents } = areRemainingRecordsReachable(
      state.grid,
      state.agents,
      state.records
    );
    if (activeAgents === 0) {
      triggerGameOver("All frost scholars became trapped on melted or blocked ice.");
      return;
    }
    if (!reachable) {
      triggerGameOver("Required library records became unreachable as the ice floors melted.");
    }
  }

  function getIceStabilityPct() {
    return computeIceStabilityPct(state.grid);
  }

  function triggerWin() {
    state.gameState = GAME_STATES.LEVEL_COMPLETE;
    state.activeOverlay = "none";
    state.completedLevels.add(state.currentLevelIndex);
    saveCompletedLevels();

    const level = LEVELS[state.currentLevelIndex];
    const stabilityPct = getIceStabilityPct();
    const stars = calculateStars(level, state.signsUsed, stabilityPct);
    const elapsedRounded = Math.max(1, Math.ceil(state.elapsedTime));
    const winResult = globalThis.ICE_STORAGE.recordLevelWin(
      state.levelStats,
      state.currentLevelIndex,
      elapsedRounded,
      state.signsUsed,
      stars
    );
    state.lastWinSummary = { stars, stabilityPct, ...winResult };

    updateLevelSelectBadges();
    const totalRecords = state.records.length;
    const isFinalLevel = state.currentLevelIndex >= LEVELS.length - 1;
    const nextLevel = LEVELS[state.currentLevelIndex + 1];

    winTitle.textContent = isFinalLevel ? "ALL LIBRARIES SAVED!" : "LEVEL COMPLETE";
    winMessage.textContent = isFinalLevel
      ? `Congratulations! You conquered ${level.name} and preserved every frozen archive.`
      : `Congratulations! You recovered all records in ${level.name}. Proceed to ${nextLevel.name}!`;

    winRecords.textContent = `${totalRecords} / ${totalRecords}`;
    winSigns.textContent = String(state.signsUsed);
    winTime.textContent = `${elapsedRounded}s`;
    if (winStability) {
      winStability.textContent = `${stabilityPct}%`;
    }
    if (winStarsRow) {
      winStarsRow.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
      winStarsRow.setAttribute("aria-label", `${stars} out of 3 stars`);
    }
    if (winBestLine) {
      const { entry, isNewBest } = winResult;
      winBestLine.textContent = `${isNewBest ? "New Personal Best! " : ""}Best: ${entry.bestTime}s • ${entry.bestSigns} signs`;
    }
    if (winStarHint) {
      const threeStarSigns = Math.ceil(level.maxSigns * 0.65);
      winStarHint.textContent =
        stars === 3
          ? "Perfect mastery! Maximum 3-star efficiency achieved."
          : `For ★★★: use ≤ ${threeStarSigns} signs with ≥ 35% ice stability.`;
    }

    btnNextLevel.style.display = isFinalLevel ? "none" : "inline-flex";
    globalThis.ICE_AUDIO.playWin();
    syncOverlays();
  }

  function triggerGameOver(reason) {
    state.gameState = GAME_STATES.GAME_OVER;
    state.activeOverlay = "none";
    state.gameOverReason = reason;
    gameoverReason.textContent = reason;
    globalThis.ICE_AUDIO.playGameOver();
    syncOverlays();
  }

  // =========================================================================
  // Player Actions (Sign Placement, Selection, Pause, Restart)
  // =========================================================================
  function setSelectedDirection(dirKey) {
    if (!DIRECTIONS[dirKey]) return;
    state.selectedDirection = dirKey;
    dirCenterPreview.textContent = DIRECTIONS[dirKey].arrow;
    dirButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.dir === dirKey);
    });
  }

  function selectTile(row, col) {
    if (!inBounds(row, col)) return false;
    const tile = getTile(row, col);
    if (!tile || tile.type === TILE_TYPES.WALL) {
      globalThis.ICE_AUDIO.playInvalid();
      setFeedback("Bookshelves cannot hold directional signs. Pick an ice path tile.", "warn");
      return false;
    }
    if (tile.type === TILE_TYPES.MELTED) {
      globalThis.ICE_AUDIO.playInvalid();
      setFeedback("That ice tile has melted! Pick a solid or unmelted tile.", "warn");
      return false;
    }
    state.selectedTile = { row, col };
    globalThis.ICE_AUDIO.playSelect();
    updateControlPanel();
    setFeedback(`Selected tile (${col + 1}, ${row + 1}). Choose direction and place sign.`, "ok");
    return true;
  }

  function moveSelectedTile(dirKey) {
    const d = DIRECTIONS[dirKey];
    if (!d) return false;
    if (!state.selectedTile) {
      const first = findFirstWalkableTile();
      if (first) return selectTile(first.row, first.col);
      return false;
    }
    let r = state.selectedTile.row + d.dr;
    let c = state.selectedTile.col + d.dc;
    while (inBounds(r, c)) {
      if (isTilePlaceable(r, c)) {
        return selectTile(r, c);
      }
      r += d.dr;
      c += d.dc;
    }
    return false;
  }

  function cycleSelectedTile() {
    const placeable = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTilePlaceable(r, c)) placeable.push({ row: r, col: c });
      }
    }
    if (placeable.length === 0) return;

    if (!state.selectedTile) {
      state.selectedTile = placeable[0];
    } else {
      const idx = placeable.findIndex(
        (t) => t.row === state.selectedTile.row && t.col === state.selectedTile.col
      );
      state.selectedTile = placeable[(idx + 1) % placeable.length];
    }
    updateControlPanel();
    setFeedback(`Selected tile (${state.selectedTile.col + 1}, ${state.selectedTile.row + 1}).`);
  }

  function placeSignOnSelectedTile() {
    if (state.gameState !== GAME_STATES.PLAYING) return;

    if (!state.selectedTile) {
      setFeedback("Click an ice path tile on the board first.", "warn");
      return;
    }

    const { row, col } = state.selectedTile;
    if (!isTilePlaceable(row, col)) {
      setFeedback("Cannot place a sign on a wall or melted tile.", "warn");
      return;
    }

    if (state.signsRemaining <= 0) {
      globalThis.ICE_AUDIO.playInvalid();
      setFeedback("No directional signs remaining in this level!", "warn");
      return;
    }

    const level = LEVELS[state.currentLevelIndex];
    const existing = getSignAt(row, col);

    if (existing) {
      if (existing.dir === state.selectedDirection) {
        setFeedback("That tile already has a sign pointing in that direction.", "warn");
        return;
      }
      // Replace direction cleanly (consumes 1 sign placement)
      existing.dir = state.selectedDirection;
      existing.timeLeft = level.signTTL;
      existing.maxTime = level.signTTL;
      existing.usesLeft = level.signMaxUses;
    } else {
      state.signs.push({
        row,
        col,
        dir: state.selectedDirection,
        timeLeft: level.signTTL,
        maxTime: level.signTTL,
        usesLeft: level.signMaxUses,
      });
    }

    state.signsRemaining -= 1;
    state.signsUsed += 1;
    state.signHistory.push({ row, col });

    globalThis.ICE_AUDIO.playPlaceSign();
    spawnBurst((col + 0.5) * TILE_SIZE, (row + 0.5) * TILE_SIZE, "#38bdf8", 12);
    updateHUD();
    updateControlPanel();
    setFeedback(
      `Placed ${state.selectedDirection} sign at (${col + 1}, ${row + 1}).`,
      "ok"
    );
  }

  function removeSignAt(row, col) {
    if (state.gameState !== GAME_STATES.PLAYING) return false;
    const sign = getSignAt(row, col);
    if (!sign) {
      setFeedback("No active sign on that tile to recall.", "warn");
      return false;
    }
    state.signs = state.signs.filter((s) => s !== sign);
    state.signHistory = state.signHistory.filter((h) => !(h.row === row && h.col === col));
    state.signsRemaining += 1;
    state.signsUsed = Math.max(0, state.signsUsed - 1);
    globalThis.ICE_AUDIO.playRemoveSign();
    spawnBurst((col + 0.5) * TILE_SIZE, (row + 0.5) * TILE_SIZE, "#a5f3fc", 10);
    spawnPopup((col + 0.5) * TILE_SIZE, row * TILE_SIZE + 14, "+1 Sign", "#6ee7b7");
    updateHUD();
    updateControlPanel();
    setFeedback(`Recalled sign at (${col + 1}, ${row + 1}). +1 sign refunded.`, "ok");
    return true;
  }

  function undoLastSign() {
    if (state.gameState !== GAME_STATES.PLAYING) return false;
    while (state.signHistory.length > 0) {
      const last = state.signHistory.pop();
      const active = getSignAt(last.row, last.col);
      if (active) {
        return removeSignAt(last.row, last.col);
      }
    }
    setFeedback("No active placed sign available to undo.", "warn");
    return false;
  }

  function togglePause() {
    if (state.activeOverlay === "briefing") return;
    if (state.gameState === GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PAUSED;
      syncOverlays();
    } else if (state.gameState === GAME_STATES.PAUSED) {
      state.gameState = GAME_STATES.PLAYING;
      syncOverlays();
    }
  }

  function restartCurrentLevel() {
    if (state.gameState === GAME_STATES.MENU) return;
    loadLevel(state.currentLevelIndex, false);
  }

  // =========================================================================
  // HUD & Overlay Synchronization
  // =========================================================================
  function setFeedback(message, tone = "") {
    controlFeedback.textContent = message;
    controlFeedback.className = "feedback-line" + (tone ? ` ${tone}` : "");
    state.feedbackTimer = 4.0;
  }

  function hasUndoableSign() {
    return state.signHistory.some((entry) => Boolean(getSignAt(entry.row, entry.col)));
  }

  function updateControlPanel() {
    if (state.selectedTile && isTilePlaceable(state.selectedTile.row, state.selectedTile.col)) {
      selectedTileLabel.textContent = `Col ${state.selectedTile.col + 1}, Row ${state.selectedTile.row + 1}`;
    } else {
      selectedTileLabel.textContent = "Select a path tile";
    }
    if (btnUndoSign) {
      btnUndoSign.disabled = !hasUndoableSign();
    }
    updateTileInspector();
  }

  function describeTileStatus(row, col) {
    if (!inBounds(row, col)) return "";
    const tile = getTile(row, col);
    if (!tile) return "";
    const coord = `(${col + 1}, ${row + 1})`;
    if (tile.type === TILE_TYPES.WALL) return `${coord} • Bookshelf Wall`;
    if (tile.type === TILE_TYPES.MELTED) return `${coord} • Melted Abyss`;
    const parts = [coord];
    if (tile.type === TILE_TYPES.MELTING) {
      const pct = Math.max(0, Math.round((1 - tile.meltProgress) * 100));
      parts.push(`Melting Ice (${pct}%)`);
    } else {
      parts.push("Solid Ice");
    }
    const sign = getSignAt(row, col);
    if (sign) {
      parts.push(`Sign: ${sign.dir} (${Math.ceil(sign.timeLeft)}s)`);
    }
    return parts.join(" • ");
  }

  function updateTileInspector() {
    if (!tileInspector) return;
    const target = state.hoverTile || state.selectedTile;
    if (!target || !inBounds(target.row, target.col)) {
      tileInspector.textContent = "Hover any tile to inspect its status.";
      return;
    }
    tileInspector.textContent = describeTileStatus(target.row, target.col) || "Hover any tile to inspect its status.";
  }

  function updateHUD() {
    const level = LEVELS[state.currentLevelIndex];
    const collected = state.records.filter((r) => r.collected).length;
    const total = state.records.length;

    hudLevelName.textContent = level.name;
    hudLevelIndicator.textContent = `${level.number} / ${LEVELS.length}`;
    hudRecords.textContent = `${collected} / ${total}`;
    hudSigns.textContent = String(state.signsRemaining);
    if (hudTimer) {
      hudTimer.textContent = formatElapsedTime(state.elapsedTime);
    }

    const stabilityPct = getIceStabilityPct();

    hudIceTimer.textContent = `${stabilityPct}%`;
    hudIceBar.style.width = `${stabilityPct}%`;
    const icePill = hudIceBar.closest(".stat-pill");
    if (icePill) {
      icePill.classList.toggle("is-critical", stabilityPct > 0 && stabilityPct <= 30);
    }
    if (state.gameState === GAME_STATES.PLAYING && stabilityPct > 0 && stabilityPct <= 30) {
      const stage = stabilityPct <= 10 ? 3 : stabilityPct <= 20 ? 2 : 1;
      if (stage > state.lastWarningStage) {
        state.lastWarningStage = stage;
        globalThis.ICE_AUDIO.playWarningPulse();
      }
    }
    if (stabilityPct > 50) {
      hudIceBar.style.background = "linear-gradient(90deg, #38bdf8, #7dd3fc)";
    } else if (stabilityPct > 25) {
      hudIceBar.style.background = "linear-gradient(90deg, #f59e0b, #fcd34d)";
    } else {
      hudIceBar.style.background = "linear-gradient(90deg, #e11d48, #fb7185)";
    }
  }

  function loadCompletedLevels() {
    state.completedLevels = globalThis.ICE_STORAGE.loadCompletedLevels(LEVELS.length);
    state.levelStats = globalThis.ICE_STORAGE.loadLevelStats(LEVELS.length);
  }

  function saveCompletedLevels() {
    globalThis.ICE_STORAGE.saveCompletedLevels(state.completedLevels);
  }

  function countRecordsInLayout(layout) {
    return layout.reduce((total, row) => {
      let count = 0;
      for (const ch of row) {
        if (ch === "R") count += 1;
      }
      return total + count;
    }, 0);
  }

  function renderLevelSelectCards() {
    if (!levelSelectGrid) return;
    levelSelectGrid.innerHTML = LEVELS.map((lvl, idx) => {
      const scholarCount = lvl.agentSpawns.length;
      const recordCount = countRecordsInLayout(lvl.layout);
      const sentinelCount = lvl.blockerSpawns.length;
      const tagClass =
        lvl.number >= 8
          ? "level-tag level-tag-master"
          : lvl.number >= 4
            ? "level-tag level-tag-hard"
            : "level-tag";
      const sentinelLabel =
        sentinelCount === 0
          ? `${lvl.meltDuration}s Melt`
          : `${sentinelCount} Sentinel${sentinelCount > 1 ? "s" : ""}`;

      return `
        <article class="level-card" data-level="${idx}">
          <div class="level-card-head">
            <span class="${tagClass}">Level ${lvl.number}</span>
            <span class="level-status" id="status-level-${idx}">Ready</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${scholarCount} Scholar${scholarCount > 1 ? "s" : ""} • ${recordCount} Records • ${sentinelLabel} • ${lvl.maxSigns} Signs</p>
          <div class="level-best-meta" id="best-level-${idx}">No clear record yet</div>
          <button class="btn btn-primary" data-select-level="${idx}" type="button">Play Level ${lvl.number}</button>
        </article>
      `;
    }).join("");
    updateLevelSelectBadges();
  }

  function updateLevelSelectBadges() {
    let totalStars = 0;
    LEVELS.forEach((lvl, idx) => {
      const el = document.getElementById(`status-level-${idx}`);
      const bestEl = document.getElementById(`best-level-${idx}`);
      const stat = state.levelStats[idx];
      if (state.completedLevels.has(idx)) {
        totalStars += stat?.stars || 1;
      }
      if (el) {
        if (state.completedLevels.has(idx)) {
          const stars = stat?.stars || 1;
          el.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
          el.classList.add("completed");
        } else {
          el.textContent = "Ready";
          el.classList.remove("completed");
        }
      }
      if (bestEl) {
        if (stat && stat.bestTime !== null && stat.bestSigns !== null) {
          bestEl.textContent = `Best: ${stat.bestTime}s • ${stat.bestSigns} signs`;
          bestEl.classList.add("has-record");
        } else {
          bestEl.textContent = "No clear record yet";
          bestEl.classList.remove("has-record");
        }
      }
    });
    if (levelSelectSummary) {
      levelSelectSummary.textContent = `Wings Cleared: ${state.completedLevels.size} / ${LEVELS.length} • ★ ${totalStars} / ${LEVELS.length * 3}`;
    }
  }

  function syncOverlays() {
    const backBtn = document.getElementById("btn-back-menu");
    if (backBtn) {
      backBtn.textContent = state.gameState === GAME_STATES.MENU ? "Back to Title" : "Back";
    }

    overlayMenu.classList.toggle(
      "active",
      state.gameState === GAME_STATES.MENU && state.activeOverlay === "menu"
    );
    overlayLevelSelect.classList.toggle(
      "active",
      state.activeOverlay === "levelSelect"
    );
    overlayBriefing.classList.toggle(
      "active",
      state.activeOverlay === "briefing"
    );
    overlayPaused.classList.toggle(
      "active",
      state.gameState === GAME_STATES.PAUSED && state.activeOverlay === "none"
    );
    overlayWin.classList.toggle(
      "active",
      state.gameState === GAME_STATES.LEVEL_COMPLETE && state.activeOverlay === "none"
    );
    overlayGameOver.classList.toggle(
      "active",
      state.gameState === GAME_STATES.GAME_OVER && state.activeOverlay === "none"
    );
  }

  // =========================================================================
  // Particle Effects
  // =========================================================================
  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 35 + Math.random() * 85;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnPopup(x, y, text, color = "#e0f2fe") {
    state.popups.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 26 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    if (!prefersReducedMotion) {
      for (const flake of state.snowflakes) {
        flake.y += flake.vy * dt;
        flake.x += (flake.vx + Math.sin(state.globalTime + flake.y * 0.02) * 8) * dt;
        if (flake.y > LOGICAL_HEIGHT) {
          flake.y = -4;
          flake.x = Math.random() * LOGICAL_WIDTH;
        }
        if (flake.x < 0) flake.x = LOGICAL_WIDTH;
        if (flake.x > LOGICAL_WIDTH) flake.x = 0;
      }
    }
  }

  // =========================================================================
  // Canvas Rendering
  // =========================================================================
  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Library floor dark abyss backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    bgGrad.addColorStop(0, "#071830");
    bgGrad.addColorStop(1, "#040d1d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    drawGridTiles();
    if (state.prefs.showPathPreview) {
      drawPathPreviews();
    }
    drawSelectionAndHover();
    drawSigns();
    drawRecords();
    drawAgentTrails();
    drawBlockers();
    drawAgents();
    drawParticlesAndSnow();
    drawCanvasHoverBadge();
  }

  function drawCanvasHoverBadge() {
    if (state.gameState !== GAME_STATES.PLAYING || !state.hoverTile) return;
    const label = describeTileStatus(state.hoverTile.row, state.hoverTile.col);
    if (!label) return;
    ctx.save();
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    const padX = 10;
    const width = Math.ceil(ctx.measureText(label).width) + padX * 2;
    ctx.fillStyle = "rgba(3, 11, 26, 0.82)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.38)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, width, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0f2fe";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 10 + padX, 22);
    ctx.restore();
  }

  function predictAgentPath(agent, maxSteps = 6) {
    return simPredictAgentPath(state.grid, state.signs, agent, maxSteps);
  }

  function drawPathPreviews() {
    if (state.gameState !== GAME_STATES.PLAYING && state.gameState !== GAME_STATES.PAUSED) {
      return;
    }
    for (const agent of state.agents) {
      if (agent.trapped) continue;
      const pts = predictAgentPath(agent, 6);
      if (pts.length < 2) continue;

      ctx.save();
      ctx.strokeStyle = agent.color;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const px = (pt.col + 0.5) * TILE_SIZE;
        const py = (pt.row + 0.5) * TILE_SIZE;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      ctx.setLineDash([]);
      pts.forEach((pt, idx) => {
        if (idx === 0) return;
        const px = (pt.col + 0.5) * TILE_SIZE;
        const py = (pt.row + 0.5) * TILE_SIZE;
        ctx.fillStyle = agent.color;
        ctx.globalAlpha = Math.max(0.14, 0.45 - idx * 0.05);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  function drawGridTiles() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = state.grid[r]?.[c];
        if (!tile) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (tile.type === TILE_TYPES.WALL) {
          drawBookshelfWall(x, y, r, c);
        } else if (tile.type === TILE_TYPES.MELTED) {
          drawMeltedTile(x, y, tile);
        } else {
          drawIcePathTile(x, y, tile);
        }
      }
    }
  }

  function drawBookshelfWall(x, y, r, c) {
    // Deep frozen mahogany/indigo bookshelf frame
    ctx.fillStyle = "#0a1f3d";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    ctx.fillStyle = "#122f58";
    ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);

    // Two shelves inside the tile
    const books = state.shelfDecor[r][c];
    for (let shelf = 0; shelf < 2; shelf++) {
      const sy = y + 10 + shelf * 25;
      ctx.fillStyle = "#08172e";
      ctx.fillRect(x + 7, sy, TILE_SIZE - 14, 18);

      // Frozen books
      for (let b = 0; b < 5; b++) {
        const book = books[(b + shelf * 2) % books.length];
        const bx = x + 9 + b * 9;
        const bh = book.height;
        ctx.fillStyle = book.color;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(bx, sy + (18 - bh), 7, bh);
        ctx.globalAlpha = 1;
      }

      // Shelf plank with frost highlight
      ctx.fillStyle = "#1e4976";
      ctx.fillRect(x + 6, sy + 18, TILE_SIZE - 12, 3);
    }

    // Icicles along top border
    ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 3);
    ctx.lineTo(x + 11, y + 10);
    ctx.lineTo(x + 16, y + 3);
    ctx.lineTo(x + 28, y + 3);
    ctx.lineTo(x + 32, y + 12);
    ctx.lineTo(x + 36, y + 3);
    ctx.lineTo(x + 50, y + 3);
    ctx.lineTo(x + 54, y + 9);
    ctx.lineTo(x + 58, y + 3);
    ctx.closePath();
    ctx.fill();
  }

  function drawIcePathTile(x, y, tile) {
    const hc = Boolean(state.prefs.highContrast);
    const isMelting = tile.type === TILE_TYPES.MELTING;
    const p = tile.meltProgress;

    const grad = ctx.createLinearGradient(x, y, x + TILE_SIZE, y + TILE_SIZE);
    if (!isMelting) {
      grad.addColorStop(0, hc ? "#1d5fa8" : "#1d4f82");
      grad.addColorStop(1, hc ? "#0c3566" : "#143c67");
    } else if (p < 0.55) {
      grad.addColorStop(0, hc ? "#2974b8" : "#24669c");
      grad.addColorStop(1, hc ? "#15497d" : "#184673");
    } else {
      // Warning amber/crimson tint as ice nears collapse
      const pulse = 0.5 + 0.5 * Math.sin(state.globalTime * 8);
      grad.addColorStop(0, p > 0.75 && pulse > 0.5 ? (hc ? "#9f1239" : "#7c2d58") : "#3a5a8c");
      grad.addColorStop(1, "#1e3a5f");
    }

    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

    // Subtle crystalline sheen
    ctx.strokeStyle = hc ? "rgba(255, 255, 255, 0.68)" : "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = hc ? 1.5 : 1;
    ctx.strokeRect(x + 2.5, y + 2.5, TILE_SIZE - 5, TILE_SIZE - 5);

    ctx.strokeStyle = "rgba(224, 242, 254, 0.14)";
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 18);
    ctx.lineTo(x + 24, y + 10);
    ctx.moveTo(x + 36, y + 50);
    ctx.lineTo(x + 52, y + 38);
    ctx.stroke();

    // Cracking & warning overlay for melting tiles
    if (isMelting) {
      const cracks = Math.max(1, Math.ceil(p * 4));
      ctx.strokeStyle = p > 0.6 ? "rgba(253, 164, 175, 0.85)" : "rgba(186, 230, 253, 0.75)";
      ctx.lineWidth = p > 0.6 ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 32);
      ctx.lineTo(x + 16, y + 14);
      if (cracks >= 2) {
        ctx.moveTo(x + 32, y + 32);
        ctx.lineTo(x + 50, y + 20);
      }
      if (cracks >= 3) {
        ctx.moveTo(x + 32, y + 32);
        ctx.lineTo(x + 18, y + 50);
      }
      if (cracks >= 4) {
        ctx.moveTo(x + 32, y + 32);
        ctx.lineTo(x + 48, y + 52);
      }
      ctx.stroke();

      // Tiny progress bar at bottom of melting tile
      const rem = Math.max(0, 1 - p);
      ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
      ctx.fillRect(x + 10, y + TILE_SIZE - 9, TILE_SIZE - 20, 4);
      ctx.fillStyle = rem > 0.45 ? "#7dd3fc" : rem > 0.25 ? "#fbbf24" : "#fb7185";
      ctx.fillRect(x + 10, y + TILE_SIZE - 9, (TILE_SIZE - 20) * rem, 4);
    }
  }

  function drawMeltedTile(x, y, tile) {
    // Dark freezing abyss water with drifting ice shard
    ctx.fillStyle = "#040d1b";
    ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

    const wave = Math.sin(state.globalTime * 2.5 + tile.shimmerOffset) * 3;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 26 + wave);
    ctx.quadraticCurveTo(x + 32, y + 21 - wave, x + 52, y + 26 + wave);
    ctx.stroke();

    // Small broken ice chunk
    ctx.fillStyle = "rgba(125, 211, 252, 0.28)";
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 40);
    ctx.lineTo(x + 34, y + 37);
    ctx.lineTo(x + 31, y + 47);
    ctx.closePath();
    ctx.fill();
  }

  function drawSelectionAndHover() {
    if (
      state.hoverTile &&
      isTilePlaceable(state.hoverTile.row, state.hoverTile.col) &&
      (!state.selectedTile ||
        state.hoverTile.row !== state.selectedTile.row ||
        state.hoverTile.col !== state.selectedTile.col)
    ) {
      const hx = state.hoverTile.col * TILE_SIZE;
      const hy = state.hoverTile.row * TILE_SIZE;
      ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(hx + 4, hy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    }

    if (state.selectedTile && isTilePlaceable(state.selectedTile.row, state.selectedTile.col)) {
      const sx = state.selectedTile.col * TILE_SIZE;
      const sy = state.selectedTile.row * TILE_SIZE;
      const pulse = 0.65 + 0.35 * Math.sin(state.globalTime * 6);

      ctx.save();
      ctx.strokeStyle = state.prefs.highContrast
        ? `rgba(253, 224, 71, ${Math.max(0.85, pulse)})`
        : `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = state.prefs.highContrast ? 3.5 : 3;
      ctx.strokeRect(sx + 4, sy + 4, TILE_SIZE - 8, TILE_SIZE - 8);

      // Ghost preview arrow of currently selected direction
      if (!getSignAt(state.selectedTile.row, state.selectedTile.col)) {
        ctx.globalAlpha = 0.45;
        drawArrowIcon(
          sx + TILE_SIZE / 2,
          sy + TILE_SIZE / 2,
          DIRECTIONS[state.selectedDirection].angle,
          "#bae6fd",
          13
        );
      }
      ctx.restore();
    }
  }

  function drawSigns() {
    for (const sign of state.signs) {
      const cx = (sign.col + 0.5) * TILE_SIZE;
      const cy = (sign.row + 0.5) * TILE_SIZE;
      const ratio = Math.max(0, sign.timeLeft / sign.maxTime);
      const isExpiring = sign.timeLeft <= 3;
      const pulse = isExpiring ? 0.55 + 0.45 * Math.sin(state.globalTime * 11) : 1;

      ctx.save();
      if (isExpiring) {
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24 + (1 - pulse) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Crystalline circular signpost base
      ctx.fillStyle = "rgba(7, 29, 61, 0.9)";
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();

      // Timer ring
      ctx.strokeStyle = ratio > 0.3 ? "#38bdf8" : "#fb7185";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();

      // Glowing directional arrow
      drawArrowIcon(cx, cy, DIRECTIONS[sign.dir].angle, "#e0f2fe", 13);

      if (sign.usesLeft > 1) {
        ctx.fillStyle = "#0284c7";
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx + 15, cy - 15, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 10px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(sign.usesLeft), cx + 15, cy - 14.5);
      }
      ctx.restore();
    }
  }

  function drawArrowIcon(cx, cy, angle, color, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.65, -size * 0.7);
    ctx.lineTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.65, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRecords() {
    for (const rec of state.records) {
      if (rec.collected) continue;
      const cx = (rec.col + 0.5) * TILE_SIZE;
      const bob = prefersReducedMotion ? 0 : Math.sin(state.globalTime * 3.4 + rec.bobOffset) * 3.5;
      const cy = (rec.row + 0.5) * TILE_SIZE + bob;

      ctx.save();
      // Arcane golden aura
      const aura = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
      aura.addColorStop(0, "rgba(251, 191, 36, 0.65)");
      aura.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();

      // Floating glowing library tome
      ctx.translate(cx, cy);
      ctx.fillStyle = "#f59e0b";
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-11, -13, 22, 26, 4);
      ctx.fill();
      ctx.stroke();

      // Inner rune stripe
      ctx.fillStyle = "#fef9c3";
      ctx.fillRect(-6, -8, 12, 3);
      ctx.fillRect(-6, -1, 12, 2);
      ctx.fillRect(-6, 4, 8, 2);
      ctx.restore();
    }
  }

  function drawBlockers() {
    for (const b of state.blockers) {
      const gx = b.col + (b.targetCol - b.col) * b.progress;
      const gy = b.row + (b.targetRow - b.row) * b.progress;
      const cx = (gx + 0.5) * TILE_SIZE;
      const cy = (gy + 0.5) * TILE_SIZE;
      const pulse = 1 + 0.08 * Math.sin(b.pulsePhase);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      // Crimson-frost aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      aura.addColorStop(0, "rgba(244, 63, 94, 0.5)");
      aura.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Ice Sentinel octagonal armor
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-16, -16, 32, 32, 8);
      ctx.fill();
      ctx.stroke();

      // Glowing eyes
      ctx.fillStyle = "#fda4af";
      ctx.fillRect(-8, -4, 5, 5);
      ctx.fillRect(3, -4, 5, 5);

      // Patrol direction chevron
      const bd = DIRECTIONS[b.dir];
      if (bd) {
        drawArrowIcon(0, 7, bd.angle, "#fecdd3", 6);
      }

      // Frost spikes
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.moveTo(-10, -16);
      ctx.lineTo(-6, -22);
      ctx.lineTo(-2, -16);
      ctx.moveTo(2, -16);
      ctx.lineTo(6, -22);
      ctx.lineTo(10, -16);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawAgentTrails() {
    for (const agent of state.agents) {
      if (!agent.trail || agent.trail.length < 2) continue;
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < agent.trail.length; i++) {
        const p0 = agent.trail[i - 1];
        const p1 = agent.trail[i];
        const ratio = i / agent.trail.length;
        ctx.strokeStyle = agent.color;
        ctx.globalAlpha = ratio * 0.25;
        ctx.lineWidth = 2 + ratio * 4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawAgents() {
    for (const agent of state.agents) {
      const gx = agent.col + (agent.targetCol - agent.col) * agent.progress;
      const gy = agent.row + (agent.targetRow - agent.row) * agent.progress;
      const bob = agent.trapped || prefersReducedMotion ? 0 : Math.abs(Math.sin(agent.stepPhase)) * 3;
      const cx = (gx + 0.5) * TILE_SIZE;
      const cy = (gy + 0.5) * TILE_SIZE - bob;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft ice shadow
      ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
      ctx.beginPath();
      ctx.ellipse(0, 17 + bob, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Frost Scholar cloak
      ctx.fillStyle = agent.trapped ? "#64748b" : agent.cloak;
      ctx.beginPath();
      ctx.moveTo(-13, 15);
      ctx.lineTo(-9, -4);
      ctx.lineTo(9, -4);
      ctx.lineTo(13, 15);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = agent.trapped ? "#cbd5e1" : "#e0f2fe";
      ctx.beginPath();
      ctx.arc(0, -6, 10, 0, Math.PI * 2);
      ctx.fill();

      // Wizard / Scholar hat
      ctx.fillStyle = agent.trapped ? "#475569" : agent.color;
      ctx.beginPath();
      ctx.moveTo(-13, -10);
      ctx.lineTo(0, -24);
      ctx.lineTo(13, -10);
      ctx.closePath();
      ctx.fill();

      // Directional eyes so player sees facing direction clearly
      const d = DIRECTIONS[agent.dir];
      const ex = d.dc * 3;
      const ey = d.dr * 2;
      ctx.fillStyle = "#082f49";
      ctx.beginPath();
      ctx.arc(-3 + ex, -6 + ey, 1.8, 0, Math.PI * 2);
      ctx.arc(3 + ex, -6 + ey, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Tiny glowing lantern in front of scholar
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(d.dc * 12, 3 + d.dr * 8, 3.3, 0, Math.PI * 2);
      ctx.fill();

      if (agent.trapped || agent.waiting) {
        ctx.font = "800 11px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(3, 11, 26, 0.85)";
        ctx.beginPath();
        ctx.roundRect(-10, -37, 20, 14, 5);
        ctx.fill();
        ctx.fillStyle = agent.trapped ? "#fda4af" : "#fde047";
        ctx.fillText(agent.trapped ? "!" : "...", 0, -26);
      }

      ctx.restore();
    }
  }

  function drawParticlesAndSnow() {
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!prefersReducedMotion) {
      for (const flake of state.snowflakes) {
        ctx.fillStyle = `rgba(224, 242, 254, ${flake.alpha})`;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const pop of state.popups) {
      const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "700 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(3, 11, 26, 0.8)";
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  // =========================================================================
  // Main Loop (requestAnimationFrame + Delta Time)
  // =========================================================================
  function gameLoop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const rawDt = (timestamp - lastFrameTime) / 1000;
    lastFrameTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    state.globalTime += dt;
    updateParticles(dt);

    if (state.gameState === GAME_STATES.PLAYING) {
      const simDt = dt * (state.prefs.gameSpeed || 1);
      state.elapsedTime += simDt;
      updateSigns(simDt);
      updateMeltingTiles(simDt);
      if (state.gameState === GAME_STATES.PLAYING) {
        updateBlockers(simDt);
        updateAgents(simDt);
        updateHUD();
        updateTileInspector();
        checkLoseCondition();
      }
    }

    render();
    requestAnimationFrame(gameLoop);
  }

  // =========================================================================
  // Input Handling (Keyboard & Mouse)
  // =========================================================================
  function canvasEventToGrid(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    return {
      row: Math.floor(y / TILE_SIZE),
      col: Math.floor(x / TILE_SIZE),
    };
  }

  let dragAnchor = null;

  canvas.addEventListener("pointerdown", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING || event.button !== 0) return;
    const { row, col } = canvasEventToGrid(event);
    if (!isTilePlaceable(row, col)) return;
    dragAnchor = { row, col, x: event.clientX, y: event.clientY, swiped: false };
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!dragAnchor || dragAnchor.swiped || state.gameState !== GAME_STATES.PLAYING) return;
    const dx = event.clientX - dragAnchor.x;
    const dy = event.clientY - dragAnchor.y;
    if (Math.hypot(dx, dy) < 20) return;
    dragAnchor.swiped = true;
    const dir =
      Math.abs(dx) >= Math.abs(dy)
        ? dx > 0 ? "RIGHT" : "LEFT"
        : dy > 0 ? "DOWN" : "UP";
    if (selectTile(dragAnchor.row, dragAnchor.col)) {
      setSelectedDirection(dir);
      placeSignOnSelectedTile();
    }
  });

  window.addEventListener("pointerup", () => {
    dragAnchor = null;
  });

  canvas.addEventListener("click", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    const { row, col } = canvasEventToGrid(event);
    selectTile(row, col);
  });

  canvas.addEventListener("dblclick", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    const { row, col } = canvasEventToGrid(event);
    if (selectTile(row, col)) {
      placeSignOnSelectedTile();
    }
  });

  canvas.addEventListener("contextmenu", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    event.preventDefault();
    const { row, col } = canvasEventToGrid(event);
    removeSignAt(row, col);
  });

  canvas.addEventListener("mousemove", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.hoverTile = null;
      return;
    }
    state.hoverTile = canvasEventToGrid(event);
    updateTileInspector();
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoverTile = null;
    updateTileInspector();
  });

  dirButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setSelectedDirection(btn.dataset.dir);
    });
  });

  document.getElementById("btn-place-sign").addEventListener("click", () => {
    placeSignOnSelectedTile();
  });

  const btnRecallSign = document.getElementById("btn-recall-sign");
  if (btnRecallSign) {
    btnRecallSign.addEventListener("click", () => {
      if (!state.selectedTile) {
        setFeedback("Select a tile with a sign first.", "warn");
        return;
      }
      removeSignAt(state.selectedTile.row, state.selectedTile.col);
    });
  }

  function beginBriefedLevel() {
    state.activeOverlay = "none";
    state.gameState = GAME_STATES.PLAYING;
    syncOverlays();
    setFeedback("Game started! Click a tile or press Space to place a sign.", "ok");
  }

  function advanceToNextLevel() {
    const nextIdx = Math.min(state.currentLevelIndex + 1, LEVELS.length - 1);
    loadLevel(nextIdx, true);
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key;
    const lower = key.toLowerCase();

    if (key === "Enter" && event.target?.tagName !== "BUTTON") {
      if (state.activeOverlay === "briefing") {
        event.preventDefault();
        beginBriefedLevel();
        return;
      }
      if (state.gameState === GAME_STATES.MENU && state.activeOverlay === "menu") {
        event.preventDefault();
        loadLevel(0, true);
        return;
      }
      if (state.gameState === GAME_STATES.LEVEL_COMPLETE && state.activeOverlay === "none") {
        event.preventDefault();
        if (state.currentLevelIndex < LEVELS.length - 1) advanceToNextLevel();
        else restartCurrentLevel();
        return;
      }
      if (state.gameState === GAME_STATES.GAME_OVER && state.activeOverlay === "none") {
        event.preventDefault();
        restartCurrentLevel();
        return;
      }
    }

    if (key === "Escape") {
      event.preventDefault();
      if (state.activeOverlay === "levelSelect") {
        state.activeOverlay = state.gameState === GAME_STATES.MENU ? "menu" : "none";
        syncOverlays();
      } else if (
        state.gameState === GAME_STATES.PLAYING ||
        state.gameState === GAME_STATES.PAUSED
      ) {
        togglePause();
      }
      return;
    }

    if (lower === "m") {
      event.preventDefault();
      toggleMute();
      return;
    }

    if (lower === "f") {
      event.preventDefault();
      cycleGameSpeed();
      return;
    }

    if (lower === "p") {
      event.preventDefault();
      togglePathPreview();
      return;
    }

    if (lower === "h") {
      event.preventDefault();
      toggleHighContrast();
      return;
    }

    if (lower === "r") {
      if (
        state.gameState === GAME_STATES.PLAYING ||
        state.gameState === GAME_STATES.PAUSED ||
        state.gameState === GAME_STATES.GAME_OVER ||
        state.gameState === GAME_STATES.LEVEL_COMPLETE
      ) {
        event.preventDefault();
        restartCurrentLevel();
      }
      return;
    }

    if (state.gameState !== GAME_STATES.PLAYING) return;

    if (key === "ArrowUp" || lower === "w") {
      event.preventDefault();
      if (event.shiftKey) moveSelectedTile("UP");
      else setSelectedDirection("UP");
    } else if (key === "ArrowDown" || lower === "s") {
      event.preventDefault();
      if (event.shiftKey) moveSelectedTile("DOWN");
      else setSelectedDirection("DOWN");
    } else if (key === "ArrowLeft" || lower === "a") {
      event.preventDefault();
      if (event.shiftKey) moveSelectedTile("LEFT");
      else setSelectedDirection("LEFT");
    } else if (key === "ArrowRight" || lower === "d") {
      event.preventDefault();
      if (event.shiftKey) moveSelectedTile("RIGHT");
      else setSelectedDirection("RIGHT");
    } else if (key === " " || event.code === "Space") {
      event.preventDefault();
      placeSignOnSelectedTile();
    } else if (key === "Tab") {
      event.preventDefault();
      cycleSelectedTile();
    } else if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      if (state.selectedTile) {
        removeSignAt(state.selectedTile.row, state.selectedTile.col);
      }
    } else if (lower === "z") {
      event.preventDefault();
      undoLastSign();
    }
  });

  // =========================================================================
  // UI Button Bindings
  // =========================================================================
  document.getElementById("btn-start-game").addEventListener("click", () => {
    loadLevel(0, true);
  });

  document.getElementById("btn-open-level-select").addEventListener("click", () => {
    state.activeOverlay = "levelSelect";
    syncOverlays();
  });

  document.getElementById("btn-levels").addEventListener("click", () => {
    if (state.gameState === GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PAUSED;
    }
    state.activeOverlay = "levelSelect";
    syncOverlays();
  });

  document.getElementById("btn-back-menu").addEventListener("click", () => {
    if (state.gameState === GAME_STATES.MENU) {
      state.activeOverlay = "menu";
    } else {
      state.activeOverlay = "none";
    }
    syncOverlays();
  });

  if (levelSelectGrid) {
    levelSelectGrid.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-select-level]");
      if (!btn) return;
      const idx = Number(btn.dataset.selectLevel);
      loadLevel(idx, true);
    });
  }

  document.getElementById("btn-begin-level").addEventListener("click", beginBriefedLevel);

  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-restart").addEventListener("click", restartCurrentLevel);
  document.getElementById("btn-pause-restart").addEventListener("click", restartCurrentLevel);
  document.getElementById("btn-gameover-restart").addEventListener("click", restartCurrentLevel);
  document.getElementById("btn-win-replay").addEventListener("click", restartCurrentLevel);

  document.getElementById("btn-pause-levels").addEventListener("click", () => {
    state.activeOverlay = "levelSelect";
    syncOverlays();
  });
  document.getElementById("btn-win-levels").addEventListener("click", () => {
    state.activeOverlay = "levelSelect";
    syncOverlays();
  });
  document.getElementById("btn-gameover-levels").addEventListener("click", () => {
    state.activeOverlay = "levelSelect";
    syncOverlays();
  });

  document.getElementById("btn-next-level").addEventListener("click", advanceToNextLevel);

  function syncMuteUI() {
    globalThis.ICE_AUDIO.setMuted(state.prefs.muted);
    if (!btnMute) return;
    btnMute.textContent = state.prefs.muted ? "Sound: Off" : "Sound: On";
    btnMute.setAttribute("aria-pressed", String(state.prefs.muted));
    btnMute.classList.toggle("is-muted", state.prefs.muted);
  }

  function toggleMute() {
    state.prefs.muted = !state.prefs.muted;
    globalThis.ICE_STORAGE.savePreferences(state.prefs);
    syncMuteUI();
  }

  function syncSpeedUI() {
    if (!btnSpeed) return;
    const spd = state.prefs.gameSpeed || 1;
    btnSpeed.textContent = `Speed: ${spd}x`;
    btnSpeed.classList.toggle("is-active", spd > 1);
  }

  if (btnMute) {
    btnMute.addEventListener("click", toggleMute);
  }

  if (btnSpeed) {
    btnSpeed.addEventListener("click", cycleGameSpeed);
  }

  if (btnContrast) {
    btnContrast.addEventListener("click", toggleHighContrast);
  }

  function syncContrastUI() {
    const enabled = Boolean(state.prefs.highContrast);
    document.body.classList.toggle("high-contrast", enabled);
    if (!btnContrast) return;
    btnContrast.textContent = enabled ? "Contrast: High" : "Contrast: Std";
    btnContrast.setAttribute("aria-pressed", String(enabled));
    btnContrast.classList.toggle("is-active", enabled);
  }

  function toggleHighContrast() {
    state.prefs.highContrast = !state.prefs.highContrast;
    globalThis.ICE_STORAGE.savePreferences(state.prefs);
    syncContrastUI();
    globalThis.ICE_AUDIO.playToggle();
    setFeedback(`High-contrast mode ${state.prefs.highContrast ? "enabled" : "disabled"}.`);
  }

  function syncPreviewUI() {
    if (!btnTogglePreview) return;
    const on = Boolean(state.prefs.showPathPreview);
    btnTogglePreview.innerHTML = `Path Preview: ${on ? "On" : "Off"} <kbd>P</kbd>`;
    btnTogglePreview.setAttribute("aria-pressed", String(on));
    btnTogglePreview.classList.toggle("is-active", on);
  }

  function togglePathPreview() {
    state.prefs.showPathPreview = !state.prefs.showPathPreview;
    globalThis.ICE_STORAGE.savePreferences(state.prefs);
    syncPreviewUI();
    globalThis.ICE_AUDIO.playToggle();
    setFeedback(`Path preview ${state.prefs.showPathPreview ? "enabled" : "hidden"}.`);
  }

  if (btnUndoSign) {
    btnUndoSign.addEventListener("click", undoLastSign);
  }

  if (btnTogglePreview) {
    btnTogglePreview.addEventListener("click", togglePathPreview);
  }

  let resetConfirmTimer = null;
  if (btnResetProgress) {
    btnResetProgress.addEventListener("click", () => {
      if (!btnResetProgress.classList.contains("is-confirming")) {
        btnResetProgress.classList.add("is-confirming");
        btnResetProgress.textContent = "Confirm Reset?";
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          btnResetProgress.classList.remove("is-confirming");
          btnResetProgress.textContent = "Reset Progress";
        }, 4000);
        return;
      }
      clearTimeout(resetConfirmTimer);
      btnResetProgress.classList.remove("is-confirming");
      btnResetProgress.textContent = "Reset Progress";
      globalThis.ICE_STORAGE.resetAllProgress();
      state.completedLevels.clear();
      state.levelStats = {};
      updateLevelSelectBadges();
      globalThis.ICE_AUDIO.playToggle();
      setFeedback("Campaign progress and level records cleared.");
    });
  }

  // =========================================================================
  // Boot
  // =========================================================================
  setupCanvasResolution();
  initSnowflakes();
  loadCompletedLevels();
  syncMuteUI();
  syncSpeedUI();
  syncContrastUI();
  syncPreviewUI();
  renderLevelSelectCards();
  loadLevel(0, false);
  // Return to main menu on initial load with Level 1 preview rendered behind overlay
  state.gameState = GAME_STATES.MENU;
  state.activeOverlay = "menu";
  syncOverlays();
  updateLevelSelectBadges();

  window.addEventListener("resize", setupCanvasResolution);
  requestAnimationFrame(gameLoop);
})();
