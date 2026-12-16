window.NeonRunnerCreateAudio = function (AppState, getGameInstance) {
  const SoundFX = (() => {
    let ctx = null;
    let noiseBuffer = null;
    let bgmTimer = null;
    let stepIndex = 0;
    let isBgmRunning = false;

    const BASS_NOTES = [
      110.0, 220.0, 110.0, 220.0,
      130.81, 261.63, 130.81, 261.63,
      146.83, 293.66, 146.83, 293.66,
      164.81, 196.0, 146.83, 130.81
    ];

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (ctx && !noiseBuffer) {
        const sampleRate = ctx.sampleRate;
        const length = Math.floor(sampleRate * 0.8);
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buffer;
      }
      return ctx;
    }

    function playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.12, delay = 0, filterFreq = null) {
      if (!AppState.soundEnabled) return;
      const audio = ensureContext();
      if (!audio) return;

      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      if (filterFreq) {
        const biquad = audio.createBiquadFilter();
        biquad.type = 'lowpass';
        biquad.frequency.setValueAtTime(filterFreq, now);
        osc.connect(biquad);
        biquad.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playFilteredNoise(duration, filterStart, filterEnd, volume = 0.16, delay = 0, qValue = 2.2) {
      if (!AppState.soundEnabled) return;
      const audio = ensureContext();
      if (!audio || !noiseBuffer) return;

      const now = audio.currentTime + delay;
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(qValue, now);
      filter.frequency.setValueAtTime(filterStart, now);
      if (filterEnd && filterEnd !== filterStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), now + duration);
      }

      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);

      src.start(now);
      src.stop(now + duration + 0.02);
    }

    return {
      unlock() {
        ensureContext();
      },
      jump(isDouble = false) {
        if (isDouble) {
          playTone(170, 95, 0.08, 'sine', 0.14, 0, 500);
          playTone(420, 920, 0.18, 'triangle', 0.15, 0.01, 2800);
          playTone(630, 1280, 0.15, 'sine', 0.11, 0.04, 3400);
          playFilteredNoise(0.09, 1400, 2900, 0.06, 0.01, 1.8);
        } else {
          playTone(145, 72, 0.09, 'sine', 0.16, 0, 420);
          playTone(250, 620, 0.16, 'triangle', 0.14, 0.01, 2200);
          playTone(500, 920, 0.11, 'sine', 0.07, 0.02, 2600);
        }
      },
      slide() {
        playTone(260, 88, 0.2, 'triangle', 0.1, 0, 900);
        playFilteredNoise(0.22, 1800, 420, 0.11, 0, 1.5);
      },
      ramp(direction) {
        if (direction === 'UP') {
          playTone(300, 620, 0.14, 'triangle', 0.12, 0, 2400);
          playTone(450, 880, 0.18, 'sine', 0.11, 0.07, 3000);
        } else {
          playTone(480, 210, 0.15, 'triangle', 0.12, 0, 1800);
          playTone(310, 120, 0.2, 'sine', 0.11, 0.07, 1200);
        }
      },
      levelUp() {
        playTone(440, 554, 0.12, 'triangle', 0.14, 0);
        playTone(554, 659, 0.12, 'triangle', 0.14, 0.09);
        playTone(659, 880, 0.25, 'triangle', 0.16, 0.18);
      },
      coin() {
        playTone(880, 1180, 0.09, 'sine', 0.12, 0);
        playTone(1320, 1560, 0.12, 'sine', 0.1, 0.06);
      },
      powerup() {
        playTone(330, 660, 0.12, 'triangle', 0.14, 0);
        playTone(440, 880, 0.12, 'triangle', 0.14, 0.08);
        playTone(660, 1320, 0.2, 'sine', 0.14, 0.16);
      },
      shieldBreak() {
        playFilteredNoise(0.24, 2600, 380, 0.2, 0, 1.6);
        playTone(640, 150, 0.24, 'sawtooth', 0.14, 0, 1700);
        playTone(320, 85, 0.28, 'triangle', 0.15, 0.03, 900);
      },
      crash() {
        playTone(135, 34, 0.36, 'sine', 0.26, 0, 320);
        playFilteredNoise(0.32, 1600, 160, 0.24, 0, 1.2);
        playTone(210, 48, 0.38, 'sawtooth', 0.16, 0.01, 1100);
        playTone(95, 30, 0.44, 'square', 0.11, 0.04, 480);
      },
      startMusic() {
        if (isBgmRunning) return;
        isBgmRunning = true;
        stepIndex = 0;
        bgmTimer = setInterval(() => {
          if (!AppState.soundEnabled) return;
          const gameInstance = getGameInstance();
          if (!gameInstance) return;
          const runner = gameInstance.scene.getScene('RunnerScene');
          if (!runner || !runner.scene.isActive() || runner.isPaused || runner.isGameOver) return;

          const note = BASS_NOTES[stepIndex % BASS_NOTES.length];
          playTone(note, note * 0.98, 0.14, 'triangle', 0.042);
          stepIndex += 1;
        }, 190);
      },
      stopMusic() {
        isBgmRunning = false;
        if (bgmTimer) {
          clearInterval(bgmTimer);
          bgmTimer = null;
        }
      }
    };
  })();
  return SoundFX;
};
