const test = require("node:test");
const assert = require("node:assert/strict");
const audio = require("../G1652 Redirect Ice Libraries/audio.js");

test("audio mute state toggles cleanly", () => {
  audio.setMuted(false);
  assert.equal(audio.isMuted(), false);
  audio.setMuted(true);
  assert.equal(audio.isMuted(), true);
  audio.setMuted(false);
});

test("audio sound methods safely no-op without Web Audio context", () => {
  audio.setMuted(false);
  assert.doesNotThrow(() => {
    audio.playSelect();
    audio.playToggle();
    audio.playInvalid();
    audio.playPlaceSign();
    audio.playRemoveSign();
    audio.playRedirect();
    audio.playRecordCollect();
    audio.playIceCrack();
    audio.playWarningPulse();
    audio.playWin();
    audio.playGameOver();
  });
});
