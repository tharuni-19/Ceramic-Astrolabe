const test = require("node:test");
const assert = require("node:assert/strict");
const gameData = require("../G1652 Redirect Ice Libraries/levels.js");
const sim = require("../G1652 Redirect Ice Libraries/simulation.js");

function buildGridFromLayout(layout) {
  return layout.map((line, r) =>
    Array.from(line).map((ch, c) => ({
      row: r,
      col: c,
      type:
        ch === "#"
          ? gameData.TILE_TYPES.WALL
          : ch === "M"
            ? gameData.TILE_TYPES.MELTING
            : gameData.TILE_TYPES.PATH,
      meltProgress: 0,
    }))
  );
}

test("computeIceStabilityPct tracks lowest melting tile percentage and full collapse", () => {
  const grid = buildGridFromLayout(gameData.LEVELS[0].layout);
  assert.equal(sim.computeIceStabilityPct(grid), 100);

  grid[3][5].meltProgress = 0.65;
  assert.equal(sim.computeIceStabilityPct(grid), 35);

  for (const row of grid) {
    for (const tile of row) {
      if (tile.type === gameData.TILE_TYPES.MELTING) {
        tile.type = gameData.TILE_TYPES.MELTED;
        tile.meltProgress = 1;
      }
    }
  }
  assert.equal(sim.computeIceStabilityPct(grid), 0);
});

test("areRemainingRecordsReachable detects severed bridges", () => {
  const layout = [
    "############",
    "#S..M..R...#",
    "############",
    "############",
    "############",
    "############",
    "############",
    "############",
  ];
  const grid = buildGridFromLayout(layout);
  const agents = [{ row: 1, col: 1, targetRow: 1, targetCol: 2, trapped: false }];
  const records = [{ row: 1, col: 7, collected: false }];

  assert.equal(sim.areRemainingRecordsReachable(grid, agents, records).reachable, true);

  grid[1][4].type = gameData.TILE_TYPES.MELTED;
  assert.equal(sim.areRemainingRecordsReachable(grid, agents, records).reachable, false);
});

test("predictAgentPath follows placed signs and rebounds off walls", () => {
  const layout = [
    "############",
    "#..........#",
    "#..........#",
    "############",
    "############",
    "############",
    "############",
    "############",
  ];
  const grid = buildGridFromLayout(layout);
  const agent = { row: 1, col: 1, targetRow: 1, targetCol: 1, moving: false, dir: "RIGHT" };
  const signs = [{ row: 1, col: 3, dir: "DOWN" }];

  const pts = sim.predictAgentPath(grid, signs, agent, 5);
  assert.deepEqual(pts, [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
    { row: 1, col: 3 },
    { row: 2, col: 3 },
    { row: 1, col: 3 },
  ]);
});

test("formatElapsedTime formats seconds as m:ss", () => {
  assert.equal(sim.formatElapsedTime(0), "0:00");
  assert.equal(sim.formatElapsedTime(9.8), "0:09");
  assert.equal(sim.formatElapsedTime(65), "1:05");
});
