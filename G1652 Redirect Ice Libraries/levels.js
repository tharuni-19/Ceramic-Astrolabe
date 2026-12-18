(() => {
  "use strict";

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

  /**
   * Validates a level definition for grid dimensions, spawns, and static BFS reachability.
   * @param {object} level
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateLevel(level) {
    const errors = [];
    if (!level || !Array.isArray(level.layout) || level.layout.length !== ROWS) {
      errors.push(`Level ${level?.number ?? "?"} must have exactly ${ROWS} layout rows.`);
      return { valid: false, errors };
    }

    const records = [];
    for (let r = 0; r < ROWS; r++) {
      const rowStr = level.layout[r];
      if (typeof rowStr !== "string" || rowStr.length !== COLS) {
        errors.push(`Level ${level.number} row ${r} must have length ${COLS}.`);
        continue;
      }
      for (let c = 0; c < COLS; c++) {
        const ch = rowStr[c];
        if (!["#", ".", "M", "S", "R"].includes(ch)) {
          errors.push(`Level ${level.number} has invalid tile '${ch}' at (${r}, ${c}).`);
        }
        if (ch === "R") records.push([r, c]);
      }
    }

    if (records.length === 0) {
      errors.push(`Level ${level.number} has no records ('R').`);
    }
    if (!Array.isArray(level.agentSpawns) || level.agentSpawns.length === 0) {
      errors.push(`Level ${level.number} has no agentSpawns.`);
    }

    const isWalkable = (r, c) =>
      r >= 0 && r < ROWS && c >= 0 && c < COLS && level.layout[r][c] !== "#";

    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue = [];

    for (const sp of level.agentSpawns || []) {
      if (!isWalkable(sp.row, sp.col)) {
        errors.push(`Level ${level.number} agent spawn (${sp.row}, ${sp.col}) is not walkable.`);
      } else if (!visited[sp.row][sp.col]) {
        visited[sp.row][sp.col] = true;
        queue.push([sp.row, sp.col]);
      }
      if (!DIRECTIONS[sp.dir]) {
        errors.push(`Level ${level.number} agent spawn has invalid dir '${sp.dir}'.`);
      }
    }

    for (const bp of level.blockerSpawns || []) {
      if (!isWalkable(bp.row, bp.col)) {
        errors.push(`Level ${level.number} blocker spawn (${bp.row}, ${bp.col}) is not walkable.`);
      }
      if (!DIRECTIONS[bp.dir]) {
        errors.push(`Level ${level.number} blocker spawn has invalid dir '${bp.dir}'.`);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      for (const d of Object.values(DIRECTIONS)) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (isWalkable(nr, nc) && !visited[nr][nc]) {
          visited[nr][nc] = true;
          queue.push([nr, nc]);
        }
      }
    }

    for (const [rr, rc] of records) {
      if (!visited[rr][rc]) {
        errors.push(`Level ${level.number} record at (${rr}, ${rc}) is unreachable from agent spawns.`);
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validates all levels in the campaign.
   * @param {object[]} levels
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateAllLevels(levels = LEVELS) {
    const allErrors = [];
    levels.forEach((lvl) => {
      const res = validateLevel(lvl);
      if (!res.valid) allErrors.push(...res.errors);
    });
    return { valid: allErrors.length === 0, errors: allErrors };
  }

  function calculateStars(level, signsUsed, stabilityPct) {
    const threeStarSigns = Math.ceil(level.maxSigns * 0.65);
    const twoStarSigns = Math.ceil(level.maxSigns * 0.85);
    if (signsUsed <= threeStarSigns && stabilityPct >= 35) return 3;
    if (signsUsed <= twoStarSigns && stabilityPct >= 15) return 2;
    return 1;
  }

  const exported = {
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
    validateLevel,
    validateAllLevels,
    calculateStars,
  };

  globalThis.ICE_GAME_DATA = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})();
