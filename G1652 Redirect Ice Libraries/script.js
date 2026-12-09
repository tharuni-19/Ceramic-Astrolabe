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

  // =========================================================================
  // Constants & Enums
  // =========================================================================
  const COLS = 12;
  const ROWS = 8;
  const TILE_SIZE = 64;
  const LOGICAL_WIDTH = COLS * TILE_SIZE; // 768
  const LOGICAL_HEIGHT = ROWS * TILE_SIZE; // 512

  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER",
  });

  const TILE_TYPES = Object.freeze({
    WALL: "WALL",
    PATH: "PATH",
    MELTING: "MELTING",
    MELTED: "MELTED",
  });

  const DIRECTIONS = Object.freeze({
    UP: { key: "UP", dr: -1, dc: 0, angle: -Math.PI / 2, arrow: "▲" },
    DOWN: { key: "DOWN", dr: 1, dc: 0, angle: Math.PI / 2, arrow: "▼" },
    LEFT: { key: "LEFT", dr: 0, dc: -1, angle: Math.PI, arrow: "◀" },
    RIGHT: { key: "RIGHT", dr: 0, dc: 1, angle: 0, arrow: "▶" },
  });

  const OPPOSITE_DIR = Object.freeze({
    UP: "DOWN",
    DOWN: "UP",
    LEFT: "RIGHT",
    RIGHT: "LEFT",
  });

  const PERPENDICULAR_DIRS = Object.freeze({
    UP: ["LEFT", "RIGHT"],
    DOWN: ["RIGHT", "LEFT"],
    LEFT: ["DOWN", "UP"],
    RIGHT: ["UP", "DOWN"],
  });

  // =========================================================================
  // Level Definitions
  // =========================================================================
  const LEVELS = [
    {
      id: 0,
      number: 1,
      name: "Frozen Library",
      subtitle: "Learn temporary directional signs and cross the melting bridges in time.",
      maxSigns: 15,
      signTTL: 15,
      signMaxUses: 1,
      meltDuration: 42,
      agentSpeed: 2.15,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>1. Select a Path Tile:</strong> Click any walkable ice tile on the board (or press <kbd>Tab</kbd> to cycle tiles).",
        "<strong>2. Choose Direction:</strong> Press <kbd>W A S D</kbd> / <kbd>Arrow Keys</kbd> or click a direction button.",
        "<strong>3. Place Sign:</strong> Press <kbd>Space</kbd> or click <em>Place Sign</em>. Signs vanish after 1 redirect or 15 seconds.",
        "<strong>4. Watch Cracked Ice:</strong> Glowing cracked bridges slowly melt. Reach all 3 records before they shatter!",
      ],
      layout: [
        "############",
        "#S...#R....#",
        "#.##.#.###.#",
        "#....M.....#",
        "#.##.###.#.#",
        "#..R.M....R#",
        "#.######.#.#",
        "############",
      ],
      agentSpawns: [{ row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" }],
      blockerSpawns: [],
    },
    {
      id: 1,
      number: 2,
      name: "Melting Library",
      subtitle: "Coordinate two scholars, dodge patrolling Ice Sentinels, and conserve limited signs.",
      maxSigns: 10,
      signTTL: 12,
      signMaxUses: 1,
      meltDuration: 30,
      agentSpeed: 2.35,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Two Scholars:</strong> Guide both scholars simultaneously to collect all 5 glowing records.",
        "<strong>Ice Sentinels:</strong> Red-eyed sentinels patrol the aisles—scholars bounce off them if they collide.",
        "<strong>Faster Melt &amp; Limited Signs:</strong> Only 10 signs are available and ice bridges melt in 30 seconds!",
        "<strong>Strategic Timing:</strong> Plan ahead so neither scholar gets cut off from remaining records.",
      ],
      layout: [
        "############",
        "#S..#..R..R#",
        "#.#.#.##.#.#",
        "#R..M......#",
        "#.##M##.#M##",
        "#S......M.R#",
        "#.#..R.#...#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 5, col: 1, dir: "RIGHT", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [
        { row: 3, col: 7, dir: "RIGHT", speed: 1.45 },
        { row: 5, col: 7, dir: "UP", speed: 1.35 },
      ],
    },
    {
      id: 2,
      number: 3,
      name: "Frostbridge Archive",
      subtitle: "Cross fragile central spans before they shatter into the abyss.",
      maxSigns: 11,
      signTTL: 12,
      signMaxUses: 1,
      meltDuration: 27,
      agentSpeed: 2.4,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Fragile Spans:</strong> Three central bridges connect the west and east wings.",
        "<strong>Divide &amp; Conquer:</strong> Keep the upper scholar sweeping the top wing while the lower scholar loops west.",
        "<strong>Sentinel Watch:</strong> One Ice Sentinel guards the middle corridor—time your turns behind it.",
      ],
      layout: [
        "############",
        "#S...M.R..R#",
        "#.##.#.##.##",
        "#R...M.....#",
        "###.##.#.###",
        "#S..M..R...#",
        "#.#.##.###R#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 5, col: 1, dir: "RIGHT", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [{ row: 3, col: 7, dir: "RIGHT", speed: 1.4 }],
    },
    {
      id: 3,
      number: 4,
      name: "Sentinel Corridor",
      subtitle: "Three Ice Sentinels patrol parallel reading aisles with staggered melt timers.",
      maxSigns: 10,
      signTTL: 11,
      signMaxUses: 1,
      meltDuration: 28,
      agentSpeed: 2.45,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Triple Patrol:</strong> Each main aisle is patrolled by an Ice Sentinel.",
        "<strong>Side Alcoves:</strong> Use vertical connectors to slip around sentinels and grab corner records.",
        "<strong>Budget:</strong> You have 10 signs and 28 seconds before bridges collapse.",
      ],
      layout: [
        "############",
        "#S....R..MR#",
        "#.##.###.#.#",
        "#R....M..R.#",
        "#.##.#.###.#",
        "#S...M....R#",
        "#.R..#.##.##",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 5, col: 1, dir: "RIGHT", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [
        { row: 1, col: 7, dir: "RIGHT", speed: 1.5 },
        { row: 3, col: 4, dir: "RIGHT", speed: 1.45 },
        { row: 5, col: 6, dir: "RIGHT", speed: 1.55 },
      ],
    },
    {
      id: 4,
      number: 5,
      name: "Twin Stacks",
      subtitle: "Opposing scholars must cross melting mezzanine bridges between upper and lower stacks.",
      maxSigns: 9,
      signTTL: 11,
      signMaxUses: 1,
      meltDuration: 25,
      agentSpeed: 2.5,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Opposing Starts:</strong> Scholars begin at opposite corners of the library.",
        "<strong>Mezzanine Bridges:</strong> Watch both horizontal and vertical melting tiles along the outer lanes.",
        "<strong>Tighter Budget:</strong> Only 9 signs—let natural wall bounces do part of the steering!",
      ],
      layout: [
        "############",
        "#R..#..R..S#",
        "#.#.#.##.#.#",
        "#.R.M....M.#",
        "###M#.##.#M#",
        "#S....R....#",
        "#.#R##.#.#R#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 10, dir: "LEFT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 5, col: 1, dir: "RIGHT", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [
        { row: 3, col: 6, dir: "RIGHT", speed: 1.5 },
        { row: 5, col: 8, dir: "LEFT", speed: 1.45 },
      ],
    },
    {
      id: 5,
      number: 6,
      name: "Crystal Rotunda",
      subtitle: "Loop around an open central hall while three sentinels guard the inner ring.",
      maxSigns: 9,
      signTTL: 10,
      signMaxUses: 1,
      meltDuration: 24,
      agentSpeed: 2.55,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>The Rotunda:</strong> A central pillar creates looping inner walkways with intersecting patrols.",
        "<strong>Corner Vaults:</strong> Send one scholar through the upper wing and the other along the southern vaults.",
        "<strong>10-Second Signs:</strong> Place signs just ahead of scholars so they do not expire unused.",
      ],
      layout: [
        "############",
        "#S..R..R...#",
        "#.##.##.##.#",
        "#..M....M..#",
        "#.#..##..#.#",
        "#R.M....M.R#",
        "#..#R..R#S.#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 6, col: 9, dir: "RIGHT", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [
        { row: 3, col: 5, dir: "RIGHT", speed: 1.55 },
        { row: 4, col: 3, dir: "DOWN", speed: 1.4 },
        { row: 4, col: 8, dir: "UP", speed: 1.4 },
      ],
    },
    {
      id: 6,
      number: 7,
      name: "Tri-Scholar Vault",
      subtitle: "Command three frost scholars simultaneously across three wings to recover 7 records.",
      maxSigns: 11,
      signTTL: 10,
      signMaxUses: 1,
      meltDuration: 25,
      agentSpeed: 2.55,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Three Scholars:</strong> Cyan, Violet, and Emerald scholars start in three separate corners.",
        "<strong>7 Arcane Records:</strong> Assign each scholar to the nearest cluster of glowing tomes.",
        "<strong>Two Sentinels:</strong> Keep an eye on the middle tiers as your scholars converge.",
      ],
      layout: [
        "############",
        "#S..M..R..S#",
        "#.#.#.##.#.#",
        "#R...M....R#",
        "#.##.#.#.#.#",
        "#..R.M.R...#",
        "#S.#.R.#R..#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 1, col: 10, dir: "LEFT", color: "#a78bfa", cloak: "#6d28d9" },
        { row: 6, col: 1, dir: "UP", color: "#34d399", cloak: "#059669" },
      ],
      blockerSpawns: [
        { row: 3, col: 7, dir: "RIGHT", speed: 1.5 },
        { row: 5, col: 2, dir: "RIGHT", speed: 1.4 },
      ],
    },
    {
      id: 7,
      number: 8,
      name: "Shattering Mezzanine",
      subtitle: "Double-wide melting ice causeways threaten to sever the library in just 21 seconds.",
      maxSigns: 8,
      signTTL: 9,
      signMaxUses: 1,
      meltDuration: 21,
      agentSpeed: 2.65,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Rapid Collapse:</strong> Cracked ice spans shatter in 21 seconds—move swiftly across central bridges!",
        "<strong>8 Signs Only:</strong> Every redirect must count. Use corner rebounds whenever possible.",
        "<strong>Fast Pace:</strong> Scholars move faster here, helping you cross melting walkways in time.",
      ],
      layout: [
        "############",
        "#S.MM.R.MMR#",
        "#.#..##..#.#",
        "#.M..MM..R.#",
        "#.##....##.#",
        "#R..MM.MM..#",
        "#.##R..R##S#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 6, col: 10, dir: "UP", color: "#a78bfa", cloak: "#6d28d9" },
      ],
      blockerSpawns: [
        { row: 4, col: 4, dir: "RIGHT", speed: 1.55 },
        { row: 3, col: 3, dir: "DOWN", speed: 1.4 },
        { row: 5, col: 2, dir: "RIGHT", speed: 1.45 },
      ],
    },
    {
      id: 8,
      number: 9,
      name: "Warden's Gauntlet",
      subtitle: "Four Ice Sentinels guard 8 records across a three-scholar labyrinth.",
      maxSigns: 10,
      signTTL: 9,
      signMaxUses: 1,
      meltDuration: 22,
      agentSpeed: 2.7,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Four Wardens:</strong> Sentinels patrol every major tier plus the southeastern vault.",
        "<strong>3 Scholars, 8 Records:</strong> Route your northern scholars cleanly before crossing the central cracks.",
        "<strong>Quick Decisions:</strong> Signs last 9 seconds and cracked tiles melt in 22 seconds.",
      ],
      layout: [
        "############",
        "#S.R.M..R.S#",
        "#.#.#.##.#.#",
        "#R..M...M.R#",
        "#.#.#.##.#.#",
        "#..R.M..R..#",
        "#S.#R..R#..#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 1, col: 10, dir: "LEFT", color: "#a78bfa", cloak: "#6d28d9" },
        { row: 6, col: 1, dir: "UP", color: "#34d399", cloak: "#059669" },
      ],
      blockerSpawns: [
        { row: 1, col: 6, dir: "RIGHT", speed: 1.5 },
        { row: 3, col: 5, dir: "RIGHT", speed: 1.6 },
        { row: 5, col: 6, dir: "RIGHT", speed: 1.5 },
        { row: 6, col: 9, dir: "UP", speed: 1.45 },
      ],
    },
    {
      id: 9,
      number: 10,
      name: "Heart of the Glacier",
      subtitle: "The final archive: 3 scholars, 9 records, 4 sentinels, and a 20-second thaw.",
      maxSigns: 9,
      signTTL: 9,
      signMaxUses: 1,
      meltDuration: 20,
      agentSpeed: 2.8,
      showBriefingOnStart: true,
      briefingSteps: [
        "<strong>Final Wing:</strong> Recover all 9 Arcane Records before the Heart of the Glacier collapses.",
        "<strong>Precision Routing:</strong> Only 9 directional signs and a 20-second ice melt timer!",
        "<strong>Mastery Test:</strong> Coordinate all three scholars and slip past four relentless Ice Sentinels.",
      ],
      layout: [
        "############",
        "#S.RM..MR.S#",
        "#.#.#..#.#.#",
        "#R..M..M..R#",
        "#.##.##.##.#",
        "#..R.MM.R..#",
        "#R.#R..R#.S#",
        "############",
      ],
      agentSpawns: [
        { row: 1, col: 1, dir: "RIGHT", color: "#38bdf8", cloak: "#0284c7" },
        { row: 1, col: 10, dir: "LEFT", color: "#a78bfa", cloak: "#6d28d9" },
        { row: 6, col: 10, dir: "UP", color: "#34d399", cloak: "#059669" },
      ],
      blockerSpawns: [
        { row: 2, col: 5, dir: "RIGHT", speed: 1.6 },
        { row: 3, col: 2, dir: "RIGHT", speed: 1.55 },
        { row: 5, col: 2, dir: "RIGHT", speed: 1.6 },
        { row: 3, col: 9, dir: "LEFT", speed: 1.55 },
      ],
    },
  ];

  // =========================================================================
  // DOM References
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudLevelName = document.getElementById("hud-level-name");
  const hudLevelIndicator = document.getElementById("hud-level-indicator");
  const hudRecords = document.getElementById("hud-records");
  const hudSigns = document.getElementById("hud-signs");
  const hudIceTimer = document.getElementById("hud-ice-timer");
  const hudIceBar = document.getElementById("hud-ice-bar");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayLevelSelect = document.getElementById("overlay-level-select");
  const levelSelectGrid = document.getElementById("level-select-grid");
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
  const btnNextLevel = document.getElementById("btn-next-level");

  const gameoverReason = document.getElementById("gameover-reason");
  const selectedTileLabel = document.getElementById("selected-tile-label");
  const dirCenterPreview = document.getElementById("dir-center-preview");
  const controlFeedback = document.getElementById("control-feedback");
  const legendSignTTL = document.getElementById("legend-sign-ttl");

  const dirButtons = Array.from(document.querySelectorAll(".dir-btn"));

  // =========================================================================
  // Mutable Game State
  // =========================================================================
  const state = {
    gameState: GAME_STATES.MENU,
    activeOverlay: "menu", // menu | levelSelect | briefing | none
    currentLevelIndex: 0,
    completedLevels: new Set(),

    grid: [],
    shelfDecor: [],
    records: [],
    agents: [],
    blockers: [],
    signs: [],
    particles: [],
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
  };

  let lastFrameTime = 0;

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
    state.particles = [];
    state.signsRemaining = level.maxSigns;
    state.signsUsed = 0;
    state.elapsedTime = 0;
    state.gameOverReason = "";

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

  // =========================================================================
  // Tile & Collision Helpers
  // =========================================================================
  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function getTile(r, c) {
    if (!inBounds(r, c)) return null;
    return state.grid[r][c];
  }

  function isTileWalkable(r, c) {
    const tile = getTile(r, c);
    return tile !== null && tile.type !== TILE_TYPES.WALL && tile.type !== TILE_TYPES.MELTED;
  }

  function isTilePlaceable(r, c) {
    return isTileWalkable(r, c);
  }

  function isBlockerAtOrEntering(r, c) {
    return state.blockers.some(
      (b) => (b.row === r && b.col === c) || (b.targetRow === r && b.targetCol === c)
    );
  }

  function getSignAt(r, c) {
    return state.signs.find((s) => s.row === r && s.col === c) || null;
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
      spawnBurst(
        (rec.col + 0.5) * TILE_SIZE,
        (rec.row + 0.5) * TILE_SIZE,
        "#fbbf24",
        18
      );
      updateHUD();
      if (checkWinCondition()) return;
    }

    // 2. Check directional sign on current tile
    const sign = getSignAt(agent.row, agent.col);
    if (sign && sign.dir !== agent.dir) {
      agent.dir = sign.dir;
      sign.usesLeft -= 1;
      spawnBurst(
        (sign.col + 0.5) * TILE_SIZE,
        (sign.row + 0.5) * TILE_SIZE,
        "#7dd3fc",
        12
      );
      if (sign.usesLeft <= 0) {
        state.signs = state.signs.filter((s) => s !== sign);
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
        }
      }
    }

    if (tileMeltedThisFrame) {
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

    const activeAgents = state.agents.filter((a) => !a.trapped);
    if (activeAgents.length === 0) {
      triggerGameOver("All frost scholars became trapped on melted or blocked ice.");
      return;
    }

    // BFS over statically walkable tiles (PATH + unmelted MELTING) from all active agents
    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue = [];

    for (const agent of activeAgents) {
      if (isTileWalkable(agent.row, agent.col) && !visited[agent.row][agent.col]) {
        visited[agent.row][agent.col] = true;
        queue.push([agent.row, agent.col]);
      }
      if (isTileWalkable(agent.targetRow, agent.targetCol) && !visited[agent.targetRow][agent.targetCol]) {
        visited[agent.targetRow][agent.targetCol] = true;
        queue.push([agent.targetRow, agent.targetCol]);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      for (const dir of Object.values(DIRECTIONS)) {
        const nr = r + dir.dr;
        const nc = c + dir.dc;
        if (isTileWalkable(nr, nc) && !visited[nr][nc]) {
          visited[nr][nc] = true;
          queue.push([nr, nc]);
        }
      }
    }

    const unreachable = remainingRecords.some((rec) => !visited[rec.row][rec.col]);
    if (unreachable) {
      triggerGameOver("Required library records became unreachable as the ice floors melted.");
    }
  }

  function triggerWin() {
    state.gameState = GAME_STATES.LEVEL_COMPLETE;
    state.activeOverlay = "none";
    state.completedLevels.add(state.currentLevelIndex);
    saveCompletedLevels();
    updateLevelSelectBadges();

    const level = LEVELS[state.currentLevelIndex];
    const totalRecords = state.records.length;
    const isFinalLevel = state.currentLevelIndex >= LEVELS.length - 1;
    const nextLevel = LEVELS[state.currentLevelIndex + 1];

    winTitle.textContent = isFinalLevel ? "ALL LIBRARIES SAVED!" : "LEVEL COMPLETE";
    winMessage.textContent = isFinalLevel
      ? `Congratulations! You conquered ${level.name} and preserved every frozen archive.`
      : `Congratulations! You recovered all records in ${level.name}. Proceed to ${nextLevel.name}!`;

    winRecords.textContent = `${totalRecords} / ${totalRecords}`;
    winSigns.textContent = String(state.signsUsed);
    winTime.textContent = `${Math.ceil(state.elapsedTime)}s`;

    btnNextLevel.style.display = isFinalLevel ? "none" : "inline-flex";
    syncOverlays();
  }

  function triggerGameOver(reason) {
    state.gameState = GAME_STATES.GAME_OVER;
    state.activeOverlay = "none";
    state.gameOverReason = reason;
    gameoverReason.textContent = reason;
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
      setFeedback("Bookshelves cannot hold directional signs. Pick an ice path tile.", "warn");
      return false;
    }
    if (tile.type === TILE_TYPES.MELTED) {
      setFeedback("That ice tile has melted! Pick a solid or unmelted tile.", "warn");
      return false;
    }
    state.selectedTile = { row, col };
    updateControlPanel();
    setFeedback(`Selected tile (${col + 1}, ${row + 1}). Choose direction and place sign.`, "ok");
    return true;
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

    spawnBurst((col + 0.5) * TILE_SIZE, (row + 0.5) * TILE_SIZE, "#38bdf8", 12);
    updateHUD();
    setFeedback(
      `Placed ${state.selectedDirection} sign at (${col + 1}, ${row + 1}).`,
      "ok"
    );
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

  function updateControlPanel() {
    if (state.selectedTile && isTilePlaceable(state.selectedTile.row, state.selectedTile.col)) {
      selectedTileLabel.textContent = `Col ${state.selectedTile.col + 1}, Row ${state.selectedTile.row + 1}`;
    } else {
      selectedTileLabel.textContent = "Select a path tile";
    }
  }

  function updateHUD() {
    const level = LEVELS[state.currentLevelIndex];
    const collected = state.records.filter((r) => r.collected).length;
    const total = state.records.length;

    hudLevelName.textContent = level.name;
    hudLevelIndicator.textContent = `${level.number} / ${LEVELS.length}`;
    hudRecords.textContent = `${collected} / ${total}`;
    hudSigns.textContent = String(state.signsRemaining);

    // Ice stability indicator: track the lowest remaining stability of melting tiles
    const meltingTiles = [];
    let meltedCount = 0;
    let totalMeltable = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = state.grid[r]?.[c];
        if (!t) continue;
        if (t.type === TILE_TYPES.MELTING) {
          meltingTiles.push(1 - t.meltProgress);
          totalMeltable += 1;
        } else if (t.type === TILE_TYPES.MELTED) {
          meltedCount += 1;
          totalMeltable += 1;
        }
      }
    }

    let stabilityPct = 100;
    if (meltingTiles.length > 0) {
      stabilityPct = Math.max(0, Math.round(Math.min(...meltingTiles) * 100));
    } else if (totalMeltable > 0 && meltedCount === totalMeltable) {
      stabilityPct = 0;
    }

    hudIceTimer.textContent = `${stabilityPct}%`;
    hudIceBar.style.width = `${stabilityPct}%`;
    if (stabilityPct > 50) {
      hudIceBar.style.background = "linear-gradient(90deg, #38bdf8, #7dd3fc)";
    } else if (stabilityPct > 25) {
      hudIceBar.style.background = "linear-gradient(90deg, #f59e0b, #fcd34d)";
    } else {
      hudIceBar.style.background = "linear-gradient(90deg, #e11d48, #fb7185)";
    }
  }

  const COMPLETED_STORAGE_KEY = "redirect_ice_libraries_completed";

  function loadCompletedLevels() {
    try {
      const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((idx) => {
          if (Number.isInteger(idx) && idx >= 0 && idx < LEVELS.length) {
            state.completedLevels.add(idx);
          }
        });
      }
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
  }

  function saveCompletedLevels() {
    try {
      localStorage.setItem(
        COMPLETED_STORAGE_KEY,
        JSON.stringify(Array.from(state.completedLevels))
      );
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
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
          <button class="btn btn-primary" data-select-level="${idx}" type="button">Play Level ${lvl.number}</button>
        </article>
      `;
    }).join("");
    updateLevelSelectBadges();
  }

  function updateLevelSelectBadges() {
    LEVELS.forEach((lvl, idx) => {
      const el = document.getElementById(`status-level-${idx}`);
      if (!el) return;
      if (state.completedLevels.has(idx)) {
        el.textContent = "Completed ★";
        el.classList.add("completed");
      } else {
        el.textContent = "Ready";
        el.classList.remove("completed");
      }
    });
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
    drawSelectionAndHover();
    drawSigns();
    drawRecords();
    drawBlockers();
    drawAgents();
    drawParticlesAndSnow();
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
    const isMelting = tile.type === TILE_TYPES.MELTING;
    const p = tile.meltProgress;

    const grad = ctx.createLinearGradient(x, y, x + TILE_SIZE, y + TILE_SIZE);
    if (!isMelting) {
      grad.addColorStop(0, "#1d4f82");
      grad.addColorStop(1, "#143c67");
    } else if (p < 0.55) {
      grad.addColorStop(0, "#24669c");
      grad.addColorStop(1, "#184673");
    } else {
      // Warning amber/crimson tint as ice nears collapse
      const pulse = 0.5 + 0.5 * Math.sin(state.globalTime * 8);
      grad.addColorStop(0, p > 0.75 && pulse > 0.5 ? "#7c2d58" : "#3a5a8c");
      grad.addColorStop(1, "#1e3a5f");
    }

    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

    // Subtle crystalline sheen
    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 1;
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
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 3;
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

      ctx.save();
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
      const bob = Math.sin(state.globalTime * 3.4 + rec.bobOffset) * 3.5;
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

  function drawAgents() {
    for (const agent of state.agents) {
      const gx = agent.col + (agent.targetCol - agent.col) * agent.progress;
      const gy = agent.row + (agent.targetRow - agent.row) * agent.progress;
      const bob = agent.trapped ? 0 : Math.abs(Math.sin(agent.stepPhase)) * 3;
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

    for (const flake of state.snowflakes) {
      ctx.fillStyle = `rgba(224, 242, 254, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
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
      state.elapsedTime += dt;
      updateSigns(dt);
      updateMeltingTiles(dt);
      if (state.gameState === GAME_STATES.PLAYING) {
        updateBlockers(dt);
        updateAgents(dt);
        updateHUD();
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

  canvas.addEventListener("click", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    const { row, col } = canvasEventToGrid(event);
    selectTile(row, col);
  });

  canvas.addEventListener("mousemove", (event) => {
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.hoverTile = null;
      return;
    }
    state.hoverTile = canvasEventToGrid(event);
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoverTile = null;
  });

  dirButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setSelectedDirection(btn.dataset.dir);
    });
  });

  document.getElementById("btn-place-sign").addEventListener("click", () => {
    placeSignOnSelectedTile();
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key;
    const lower = key.toLowerCase();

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
      setSelectedDirection("UP");
    } else if (key === "ArrowDown" || lower === "s") {
      event.preventDefault();
      setSelectedDirection("DOWN");
    } else if (key === "ArrowLeft" || lower === "a") {
      event.preventDefault();
      setSelectedDirection("LEFT");
    } else if (key === "ArrowRight" || lower === "d") {
      event.preventDefault();
      setSelectedDirection("RIGHT");
    } else if (key === " " || event.code === "Space") {
      event.preventDefault();
      placeSignOnSelectedTile();
    } else if (key === "Tab") {
      event.preventDefault();
      cycleSelectedTile();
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

  document.getElementById("btn-begin-level").addEventListener("click", () => {
    state.activeOverlay = "none";
    state.gameState = GAME_STATES.PLAYING;
    syncOverlays();
    setFeedback("Game started! Click a tile or press Space to place a sign.", "ok");
  });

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

  document.getElementById("btn-next-level").addEventListener("click", () => {
    const nextIdx = Math.min(state.currentLevelIndex + 1, LEVELS.length - 1);
    loadLevel(nextIdx, true);
  });

  // =========================================================================
  // Boot
  // =========================================================================
  setupCanvasResolution();
  initSnowflakes();
  loadCompletedLevels();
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
