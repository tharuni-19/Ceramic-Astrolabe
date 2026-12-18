(() => {
  "use strict";

  const COMPLETED_STORAGE_KEY = "redirect_ice_libraries_completed";
  const PREFS_STORAGE_KEY = "redirect_ice_libraries_prefs";

  function safeGetItem(key) {
    try {
      if (typeof localStorage === "undefined") return null;
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetItem(key, value) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
  }

  function safeRemoveItem(key) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.removeItem(key);
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
  }

  function loadCompletedLevels(maxLevels) {
    const completed = new Set();
    const raw = safeGetItem(COMPLETED_STORAGE_KEY);
    if (!raw) return completed;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((idx) => {
          if (Number.isInteger(idx) && idx >= 0 && idx < maxLevels) {
            completed.add(idx);
          }
        });
      }
    } catch (_) {
      // Ignore corrupt storage data
    }
    return completed;
  }

  function saveCompletedLevels(completedSet) {
    safeSetItem(
      COMPLETED_STORAGE_KEY,
      JSON.stringify(Array.from(completedSet))
    );
  }

  function loadPreferences() {
    const defaults = {
      muted: false,
      highContrast: false,
      showPathPreview: true,
      gameSpeed: 1,
    };
    const raw = safeGetItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw);
      return {
        muted: Boolean(parsed?.muted),
        highContrast: Boolean(parsed?.highContrast),
        showPathPreview: parsed?.showPathPreview !== undefined ? Boolean(parsed.showPathPreview) : true,
        gameSpeed: [1, 1.5, 2].includes(parsed?.gameSpeed) ? parsed.gameSpeed : 1,
      };
    } catch (_) {
      return defaults;
    }
  }

  function savePreferences(prefs) {
    safeSetItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  }

  function resetAllProgress() {
    safeRemoveItem(COMPLETED_STORAGE_KEY);
  }

  const exported = {
    COMPLETED_STORAGE_KEY,
    PREFS_STORAGE_KEY,
    safeGetItem,
    safeSetItem,
    safeRemoveItem,
    loadCompletedLevels,
    saveCompletedLevels,
    loadPreferences,
    savePreferences,
    resetAllProgress,
  };

  globalThis.ICE_STORAGE = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})();
