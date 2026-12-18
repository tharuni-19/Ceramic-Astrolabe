const test = require("node:test");
const assert = require("node:assert/strict");
const gameData = require("../G1652 Redirect Ice Libraries/levels.js");
const sim = require("../G1652 Redirect Ice Libraries/simulation.js");

function createLevelState(level) {
  const records = [];
  const grid = level.layout.map((line, r) =>
    Array.from(line).map((ch, c) => {
      if (ch === "R") records.push({ row: r, col: c, collected: false });
      return {
        row: r,
        col: c,
        type:
          ch === "#"
            ? gameData.TILE_TYPES.WALL
            : ch === "M"
              ? gameData.TILE_TYPES.MELTING
              : gameData.TILE_TYPES.PATH,
        meltProgress: 0,
      };
    })
  );
  const agents = level.agentSpawns.map((sp) => ({
    row: sp.row,
    col: sp.col,
    targetRow: sp.row,
    targetCol: sp.col,
    moving: false,
    dir: sp.dir,
    trapped: false,
  }));
  return { grid, records, agents };
}

test("all 10 levels initialize with 100% ice stability, reachable records, and valid path predictions", () => {
  for (const level of gameData.LEVELS) {
    const { grid, records, agents } = createLevelState(level);
    assert.ok(records.length >= 3, `Level ${level.number} should have >= 3 records`);
    assert.equal(sim.computeIceStabilityPct(grid), 100);

    const reach = sim.areRemainingRecordsReachable(grid, agents, records);
    assert.equal(reach.reachable, true, `Level ${level.number} records must be reachable`);
    assert.equal(reach.activeAgents, level.agentSpawns.length);

    for (const agent of agents) {
      const path = sim.predictAgentPath(grid, [], agent, 6);
      assert.ok(path.length >= 1, `Level ${level.number} agent should have valid initial path`);
      for (const pt of path) {
        assert.equal(sim.isTileWalkable(grid, pt.row, pt.col), true);
      }
    }
  }
});
