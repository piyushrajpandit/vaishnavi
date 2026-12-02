/**
 * Background audio controller:
 * - Plays /audio/dilruba-dilnasheen.m4a (pre-trimmed from 0:27, 773KB for instant load)
 * - Unlocks immediately on any user gesture if browser blocks unmuted autoplay
 * - Falls back to Web Audio API ambient soundtrack only if the audio fails to load
 */
export function createAudioController(bgAudioEl) {
  let ctx = null;
  let masterGain = null;
  let synthRunning = false;
  let synthTimer = null;
  let audioFailed = Boolean(bgAudioEl.error);

  bgAudioEl.volume = 0.85;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.35;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playNote(freq, duration, type = 'sine', gainPeak = 0.12) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function startSynth() {
    if (synthRunning) return;
    ensureContext();
    synthRunning = true;

    const chords = [
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [261.63, 329.63, 392.0, 523.25],
      [196.0, 246.94, 293.66, 392.0],
    ];
    let step = 0;

    const tick = () => {
      if (!synthRunning) return;
      const chord = chords[step % chords.length];
      chord.forEach((f, idx) => {
        setTimeout(() => {
          playNote(f, 3.8, idx === 0 ? 'triangle' : 'sine', idx === 0 ? 0.10 : 0.06);
        }, idx * 140);
      });
      step++;
    };

    tick();
    synthTimer = setInterval(tick, 3800);
  }

  function stopSynth() {
    synthRunning = false;
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function tryPlayAudio() {
    if (audioFailed) return;
    const p = bgAudioEl.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        stopSynth();
      }).catch(() => {});
    }
  }

  bgAudioEl.addEventListener('canplay', () => {
    audioFailed = false;
    tryPlayAudio();
  });

  bgAudioEl.addEventListener('playing', () => {
    stopSynth();
  });

  bgAudioEl.addEventListener('error', () => {
    audioFailed = true;
    startSynth();
  });

  const onGesture = () => {
    if (audioFailed) {
      ensureContext();
      startSynth();
    } else if (bgAudioEl.paused) {
      tryPlayAudio();
    }
  };

  window.addEventListener('touchstart', onGesture, { passive: true });
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('click', onGesture);
  window.addEventListener('keydown', onGesture);

  if (bgAudioEl.readyState >= 2) {
    tryPlayAudio();
  }
}
