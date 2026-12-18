const test = require("node:test");
const assert = require("node:assert/strict");
const storage = require("../G1652 Redirect Ice Libraries/storage.js");

function createMockLocalStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };
}

test("completed levels save and load with bounds filtering", () => {
  globalThis.localStorage = createMockLocalStorage();
  storage.saveCompletedLevels(new Set([0, 2, 9, 99, -1]));
  const loaded = storage.loadCompletedLevels(10);
  assert.deepEqual(Array.from(loaded).sort((a, b) => a - b), [0, 2, 9]);
  delete globalThis.localStorage;
});

test("recordLevelWin tracks personal best time, fewest signs, and highest stars", () => {
  globalThis.localStorage = createMockLocalStorage();
  const stats = {};

  const first = storage.recordLevelWin(stats, 0, 25, 8, 2);
  assert.equal(first.isNewBest, true);
  assert.deepEqual(first.entry, { bestTime: 25, bestSigns: 8, stars: 2 });

  const worse = storage.recordLevelWin(stats, 0, 30, 9, 1);
  assert.equal(worse.isNewBest, false);
  assert.deepEqual(worse.entry, { bestTime: 25, bestSigns: 8, stars: 2 });

  const betterSigns = storage.recordLevelWin(stats, 0, 28, 6, 3);
  assert.equal(betterSigns.isNewBest, true);
  assert.deepEqual(betterSigns.entry, { bestTime: 25, bestSigns: 6, stars: 3 });
  delete globalThis.localStorage;
});

test("loadPreferences sanitizes invalid speed values and preserves defaults", () => {
  globalThis.localStorage = createMockLocalStorage();
  assert.deepEqual(storage.loadPreferences(), {
    muted: false,
    highContrast: false,
    showPathPreview: true,
    gameSpeed: 1,
  });

  globalThis.localStorage.setItem(
    storage.PREFS_STORAGE_KEY,
    JSON.stringify({ muted: 1, highContrast: true, showPathPreview: false, gameSpeed: 99 })
  );
  assert.deepEqual(storage.loadPreferences(), {
    muted: true,
    highContrast: true,
    showPathPreview: false,
    gameSpeed: 1,
  });
  delete globalThis.localStorage;
});

test("resetAllProgress clears completed levels and stats without wiping preferences", () => {
  globalThis.localStorage = createMockLocalStorage();
  storage.saveCompletedLevels(new Set([0, 1]));
  storage.saveLevelStats({ 0: { bestTime: 12, bestSigns: 4, stars: 3 } });
  storage.savePreferences({ muted: true, highContrast: false, showPathPreview: true, gameSpeed: 2 });

  storage.resetAllProgress();
  assert.equal(storage.loadCompletedLevels(10).size, 0);
  assert.deepEqual(storage.loadLevelStats(10), {});
  assert.equal(storage.loadPreferences().gameSpeed, 2);
  delete globalThis.localStorage;
});
