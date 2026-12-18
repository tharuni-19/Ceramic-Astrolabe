(() => {
  "use strict";

  const gameData =
    globalThis.ICE_GAME_DATA ||
    (typeof require === "function" ? require("./levels.js") : null);

  const {
    COLS,
    ROWS,
    TILE_TYPES,
    DIRECTIONS,
    OPPOSITE_DIR,
    PERPENDICULAR_DIRS,
  } = gameData;

  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function getTile(grid, r, c) {
    if (!inBounds(r, c) || !Array.isArray(grid) || !grid[r]) return null;
    return grid[r][c] || null;
  }

  function isTileWalkable(grid, r, c) {
    const tile = getTile(grid, r, c);
    return tile !== null && tile.type !== TILE_TYPES.WALL && tile.type !== TILE_TYPES.MELTED;
  }

  function isBlockerAtOrEntering(blockers, r, c) {
    return blockers.some(
      (b) => (b.row === r && b.col === c) || (b.targetRow === r && b.targetCol === c)
    );
  }

  function getSignAt(signs, r, c) {
    return signs.find((s) => s.row === r && s.col === c) || null;
  }

  function computeIceStabilityPct(grid) {
    const meltingTiles = [];
    let meltedCount = 0;
    let totalMeltable = 0;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = grid[r]?.[c];
        if (!tile) continue;
        if (tile.type === TILE_TYPES.MELTING) {
          meltingTiles.push(1 - tile.meltProgress);
          totalMeltable += 1;
        } else if (tile.type === TILE_TYPES.MELTED) {
          meltedCount += 1;
          totalMeltable += 1;
        }
      }
    }

    if (meltingTiles.length > 0) {
      return Math.max(0, Math.round(Math.min(...meltingTiles) * 100));
    }
    if (totalMeltable > 0 && meltedCount === totalMeltable) {
      return 0;
    }
    return 100;
  }

  function areRemainingRecordsReachable(grid, agents, records) {
    const remainingRecords = records.filter((rec) => !rec.collected);
    if (remainingRecords.length === 0) {
      return { reachable: true, activeAgents: agents.filter((a) => !a.trapped).length };
    }

    const activeAgents = agents.filter((a) => !a.trapped);
    if (activeAgents.length === 0) {
      return { reachable: false, activeAgents: 0 };
    }

    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue = [];

    for (const agent of activeAgents) {
      if (isTileWalkable(grid, agent.row, agent.col) && !visited[agent.row][agent.col]) {
        visited[agent.row][agent.col] = true;
        queue.push([agent.row, agent.col]);
      }
      if (
        isTileWalkable(grid, agent.targetRow, agent.targetCol) &&
        !visited[agent.targetRow][agent.targetCol]
      ) {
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
        if (isTileWalkable(grid, nr, nc) && !visited[nr][nc]) {
          visited[nr][nc] = true;
          queue.push([nr, nc]);
        }
      }
    }

    const unreachable = remainingRecords.some((rec) => !visited[rec.row][rec.col]);
    return { reachable: !unreachable, activeAgents: activeAgents.length };
  }

  function predictAgentPath(grid, signs, agent, maxSteps = 6) {
    const points = [];
    let r = agent.moving ? agent.targetRow : agent.row;
    let c = agent.moving ? agent.targetCol : agent.col;
    let dir = agent.dir;
    const consumedSigns = new Set();

    for (let step = 0; step < maxSteps; step++) {
      if (!isTileWalkable(grid, r, c)) break;
      points.push({ row: r, col: c });

      const sign = getSignAt(signs, r, c);
      const signKey = `${r},${c}`;
      if (sign && !consumedSigns.has(signKey) && sign.dir !== dir) {
        dir = sign.dir;
        consumedSigns.add(signKey);
      }

      const candidates = [dir, OPPOSITE_DIR[dir], ...PERPENDICULAR_DIRS[dir]];
      let moved = false;
      for (const cand of candidates) {
        const d = DIRECTIONS[cand];
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (isTileWalkable(grid, nr, nc)) {
          dir = cand;
          r = nr;
          c = nc;
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }

    return points;
  }

  function formatElapsedTime(seconds) {
    const totalSec = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  const exported = {
    inBounds,
    getTile,
    isTileWalkable,
    isBlockerAtOrEntering,
    getSignAt,
    computeIceStabilityPct,
    areRemainingRecordsReachable,
    predictAgentPath,
    formatElapsedTime,
  };

  globalThis.ICE_SIMULATION = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})();
