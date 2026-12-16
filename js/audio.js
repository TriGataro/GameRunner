window.NeonRunnerCreateAudio = function (AppState, getGameInstance) {
  const SoundFX = (() => {
    let ctx = null;
    let masterGain = null;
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
        if (AudioCtx) {
          ctx = new AudioCtx();
          ctx.onstatechange = () => {
            if (
              AppState.soundEnabled &&
              ctx &&
              ctx.state !== 'running' &&
              ctx.state !== 'closed'
            ) {
              ctx.resume().catch(() => {});
            }
          };
        }
      }
      if (ctx) {
        if (ctx.state === 'closed') {
          ctx = null;
          masterGain = null;
          return ensureContext();
        }
        if (!masterGain) {
          masterGain = ctx.createGain();
          masterGain.gain.value = 1.0;
          masterGain.connect(ctx.destination);
        }
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          ctx.resume().catch(() => {});
        }
        if (!noiseBuffer) {
          const sampleRate = ctx.sampleRate;
          const length = Math.floor(sampleRate * 0.8);
          const buffer = ctx.createBuffer(1, length, sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          noiseBuffer = buffer;
        }
      }
      return ctx;
    }

    function playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.2, delay = 0, filterFreq = null) {
      if (!AppState.soundEnabled) return;
      const audio = ensureContext();
      if (!audio || !masterGain) return;

      const triggerTone = () => {
        if (!AppState.soundEnabled || !ctx || !masterGain) return;
        const now = ctx.currentTime + Math.max(0, delay);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd && freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }

        const safeVol = Math.min(0.65, Math.max(0.01, volume));
        gain.gain.setValueAtTime(0.002, now);
        gain.gain.linearRampToValueAtTime(safeVol, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        if (filterFreq) {
          const biquad = ctx.createBiquadFilter();
          biquad.type = 'lowpass';
          biquad.frequency.setValueAtTime(filterFreq, now);
          osc.connect(biquad);
          biquad.connect(gain);
        } else {
          osc.connect(gain);
        }

        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + duration + 0.025);
      };

      if (audio.state !== 'running') {
        audio.resume().catch(() => {}); triggerTone();
      } else {
        triggerTone();
      }
    }

    function playFilteredNoise(duration, filterStart, filterEnd, volume = 0.24, delay = 0, qValue = 2.0) {
      if (!AppState.soundEnabled) return;
      const audio = ensureContext();
      if (!audio || !masterGain || !noiseBuffer) return;

      const triggerNoise = () => {
        if (!AppState.soundEnabled || !ctx || !masterGain || !noiseBuffer) return;
        const now = ctx.currentTime + Math.max(0, delay);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(qValue, now);
        filter.frequency.setValueAtTime(filterStart, now);
        if (filterEnd && filterEnd !== filterStart) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), now + duration);
        }

        const gain = ctx.createGain();
        const safeVol = Math.min(0.65, Math.max(0.01, volume));
        gain.gain.setValueAtTime(0.002, now);
        gain.gain.linearRampToValueAtTime(safeVol, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        src.start(now);
        src.stop(now + duration + 0.025);
      };

      if (audio.state !== 'running') {
        audio.resume().catch(() => {}); triggerNoise();
      } else {
        triggerNoise();
      }
    }

    return {
      unlock() {
        const audio = ensureContext();
        if (audio && audio.state !== 'running') {
          audio.resume().catch(() => {});
        }
      },
      jump(isDouble = false) {
        if (isDouble) {
          playTone(185, 95, 0.1, 'sine', 0.24, 0, 700);
          playTone(440, 980, 0.2, 'triangle', 0.26, 0.01, 3200);
          playTone(660, 1340, 0.16, 'sine', 0.18, 0.04, 3800);
          playFilteredNoise(0.11, 1400, 3100, 0.12, 0.01, 1.6);
        } else {
          playTone(155, 78, 0.1, 'sine', 0.25, 0, 600);
          playTone(260, 660, 0.17, 'triangle', 0.24, 0.01, 2600);
          playTone(520, 960, 0.12, 'sine', 0.14, 0.02, 3000);
        }
      },
      trampoline() {
        playTone(200, 780, 0.24, 'triangle', 0.28, 0, 3000);
        playTone(360, 1240, 0.26, 'sine', 0.22, 0.03, 3600);
        playFilteredNoise(0.15, 1200, 3400, 0.14, 0.01, 1.8);
      },
      slide() {
        playTone(280, 90, 0.22, 'triangle', 0.18, 0, 1200);
        playFilteredNoise(0.24, 1800, 440, 0.18, 0, 1.4);
      },
      levelUp() {
        playTone(440, 554, 0.13, 'triangle', 0.24, 0);
        playTone(554, 659, 0.13, 'triangle', 0.24, 0.09);
        playTone(659, 880, 0.26, 'triangle', 0.26, 0.18);
      },
      coin() {
        playTone(880, 1180, 0.1, 'sine', 0.22, 0);
        playTone(1320, 1560, 0.13, 'sine', 0.18, 0.06);
      },
      powerup() {
        playTone(330, 660, 0.13, 'triangle', 0.24, 0);
        playTone(440, 880, 0.13, 'triangle', 0.24, 0.08);
        playTone(660, 1320, 0.22, 'sine', 0.22, 0.16);
      },
      extraLife() {
        playTone(523.25, 659.25, 0.12, 'triangle', 0.26, 0, 2800);
        playTone(659.25, 783.99, 0.12, 'triangle', 0.26, 0.08, 3000);
        playTone(783.99, 1046.5, 0.14, 'sine', 0.28, 0.16, 3600);
        playTone(1046.5, 1318.5, 0.26, 'triangle', 0.24, 0.24, 4000);
      },
      shieldBreak() {
        playFilteredNoise(0.26, 2600, 380, 0.3, 0, 1.5);
        playTone(640, 150, 0.26, 'sawtooth', 0.24, 0, 2200);
        playTone(320, 85, 0.3, 'triangle', 0.24, 0.03, 1200);
      },
      crash() {
        playTone(145, 36, 0.38, 'sine', 0.38, 0, 500);
        playFilteredNoise(0.34, 1600, 160, 0.34, 0, 1.2);
        playTone(220, 48, 0.4, 'sawtooth', 0.26, 0.01, 1600);
        playTone(105, 30, 0.45, 'square', 0.18, 0.04, 700);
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
          playTone(note, note * 0.98, 0.14, 'triangle', 0.065);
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

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const resumeOnGesture = () => {
      if (!AppState.soundEnabled) return;
      SoundFX.unlock();
      SoundFX.startMusic();
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((evtName) => {
      window.addEventListener(evtName, resumeOnGesture, { passive: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && AppState.soundEnabled) {
        SoundFX.unlock();
      }
    });
  }

  return SoundFX;
};
