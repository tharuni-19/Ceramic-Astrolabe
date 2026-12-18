const test = require("node:test");
const assert = require("node:assert/strict");
const gameData = require("../G1652 Redirect Ice Libraries/levels.js");

test("campaign contains 10 valid levels with reachable records", () => {
  assert.equal(gameData.LEVELS.length, 10);
  const res = gameData.validateAllLevels();
  assert.equal(res.valid, true, `Validation errors: ${res.errors.join("; ")}`);
});

test("validateLevel rejects malformed layouts and unreachable records", () => {
  const broken = {
    number: 99,
    layout: [
      "############",
      "#S.#.......#",
      "##.#.......#",
      "#..#....R..#",
      "#..#.......#",
      "#..#.......#",
      "#..#.......#",
      "############",
    ],
    agentSpawns: [{ row: 1, col: 1, dir: "RIGHT" }],
    blockerSpawns: [],
  };
  const res = gameData.validateLevel(broken);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("unreachable")));
});

test("calculateStars awards 3, 2, or 1 stars based on signs used and ice stability", () => {
  const level = { maxSigns: 10 };
  assert.equal(gameData.calculateStars(level, 6, 50), 3);
  assert.equal(gameData.calculateStars(level, 7, 35), 3);
  assert.equal(gameData.calculateStars(level, 8, 30), 2);
  assert.equal(gameData.calculateStars(level, 7, 20), 2);
  assert.equal(gameData.calculateStars(level, 10, 5), 1);
  assert.equal(gameData.calculateStars(level, 5, 10), 1);
});
