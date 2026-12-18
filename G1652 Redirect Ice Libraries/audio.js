(() => {
  "use strict";

  let audioCtx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioCtx();
      } catch (_) {
        return null;
      }
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone({
    freq = 440,
    endFreq = null,
    type = "sine",
    duration = 0.12,
    gain = 0.08,
    delay = 0,
  }) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.3));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  const audio = {
    setMuted(flag) {
      muted = Boolean(flag);
    },
    isMuted() {
      return muted;
    },
    playSelect() {
      playTone({ freq: 520, endFreq: 660, type: "triangle", duration: 0.06, gain: 0.045 });
    },
    playToggle() {
      playTone({ freq: 620, endFreq: 780, type: "sine", duration: 0.07, gain: 0.045 });
    },
    playInvalid() {
      playTone({ freq: 210, endFreq: 140, type: "sawtooth", duration: 0.09, gain: 0.045 });
    },
    playPlaceSign() {
      playTone({ freq: 587.33, endFreq: 880, type: "sine", duration: 0.11, gain: 0.07 });
      playTone({ freq: 1174.66, type: "triangle", duration: 0.09, gain: 0.035, delay: 0.04 });
    },
    playRemoveSign() {
      playTone({ freq: 620, endFreq: 340, type: "triangle", duration: 0.1, gain: 0.06 });
    },
    playRedirect() {
      playTone({ freq: 440, endFreq: 740, type: "sine", duration: 0.1, gain: 0.055 });
    },
    playRecordCollect() {
      playTone({ freq: 659.25, type: "sine", duration: 0.12, gain: 0.075, delay: 0 });
      playTone({ freq: 880, type: "sine", duration: 0.16, gain: 0.075, delay: 0.06 });
      playTone({ freq: 1318.5, type: "triangle", duration: 0.22, gain: 0.05, delay: 0.12 });
    },
    playIceCrack() {
      playTone({ freq: 240, endFreq: 75, type: "sawtooth", duration: 0.22, gain: 0.07 });
      playTone({ freq: 140, endFreq: 55, type: "square", duration: 0.18, gain: 0.04, delay: 0.03 });
    },
    playWarningPulse() {
      playTone({ freq: 493.88, endFreq: 440, type: "triangle", duration: 0.12, gain: 0.04 });
    },
    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        playTone({ freq: f, type: "triangle", duration: 0.22, gain: 0.08, delay: idx * 0.09 });
      });
    },
    playGameOver() {
      const notes = [392, 349.23, 293.66, 220];
      notes.forEach((f, idx) => {
        playTone({ freq: f, type: "sawtooth", duration: 0.2, gain: 0.055, delay: idx * 0.11 });
      });
    },
  };

  globalThis.ICE_AUDIO = audio;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = audio;
  }
})();
