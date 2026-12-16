/**
 * ============================================================================
 * NEON RUNNER — ENDLESS RUNNER EN PHASER 3
 * Autor: Trigataro (https://trigataro.github.io/PersonalProyects/)
 * Características:
 *  - Escenario ampliado y responsive con rotación libre en celulares y tablets.
 *  - Botones táctiles externos sin superponer la pantalla del juego (sin joystick).
 *  - Sonidos sintetizados mejorados con capas armónicas, sub-bajo y ruido filtrado.
 *  - Tres alturas de recorrido: Nivel Superior (elevado), Calle y Subterráneo.
 *  - Rampas ascendentes para subir al nivel superior y rampas descendentes
 *    para bajar al subterráneo.
 *  - Cambio dinámico de fondo y paleta visual cada vez que sube de nivel.
 * ============================================================================
 */

(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTES DE CONFIGURACIÓN, NIVELES Y ALMACENAMIENTO
  // ==========================================================================
  const STORAGE_KEYS = {
    HIGH_SCORE: 'trigataro_neon_runner_highscore_v2',
    THEME: 'trigataro_neon_runner_theme_v2',
    SOUND: 'trigataro_neon_runner_sound_v2'
  };

  // Coordenadas verticales de los 3 planos de juego
  const LANE_Y = {
    UPPER: 255,        // Plataforma superior elevada
    STREET: 425,       // Pista principal de calle
    UNDERGROUND: 565   // Pista subterránea
  };

  const GAME_CONFIG = {
    WIDTH: 1120,
    HEIGHT: 630,
    GRAVITY: 2300,
    JUMP_FORCE_PRIMARY: -810,
    JUMP_FORCE_DOUBLE: -700,
    BASE_SPEED: 440,
    MAX_SPEED: 980,
    POINTS_PER_LEVEL: 900
  };

  // Temas visuales del escenario que rotan al subir de nivel
  const LEVEL_THEMES = [
    {
      name: 'Ciberciudad Neón',
      skyTop: 0x050816,
      skyMid: 0x0c1433,
      skyBottom: 0x1a1040,
      sunOuter: 0xff2a85,
      sunInner: 0xfbbf24,
      farBuilding: 0x0d1833,
      nearBuilding: 0x13264d,
      accent: 0x00e5ff,
      secondary: 0xff2a85,
      streetFill: 0x0b1326,
      subFill: 0x060913
    },
    {
      name: 'Atardecer Synthwave',
      skyTop: 0x1f0924,
      skyMid: 0x4c1238,
      skyBottom: 0x832136,
      sunOuter: 0xf97316,
      sunInner: 0xfef08a,
      farBuilding: 0x260d2b,
      nearBuilding: 0x3b1338,
      accent: 0xfbbf24,
      secondary: 0xf43f5e,
      streetFill: 0x1b0b1e,
      subFill: 0x0f0512
    },
    {
      name: 'Metrópoli Esmeralda',
      skyTop: 0x031817,
      skyMid: 0x06322f,
      skyBottom: 0x0d4f48,
      sunOuter: 0x10b981,
      sunInner: 0xa7f3d0,
      farBuilding: 0x072623,
      nearBuilding: 0x0b3b36,
      accent: 0x34d399,
      secondary: 0x38bdf8,
      streetFill: 0x061f1d,
      subFill: 0x031110
    },
    {
      name: 'Tormenta Carmesí',
      skyTop: 0x19060c,
      skyMid: 0x380b18,
      skyBottom: 0x5c1125,
      sunOuter: 0xef4444,
      sunInner: 0xfdba74,
      farBuilding: 0x240811,
      nearBuilding: 0x3d0d1c,
      accent: 0xfb7185,
      secondary: 0xfacc15,
      streetFill: 0x1a060c,
      subFill: 0x0d0306
    },
    {
      name: 'Horizonte Ártico',
      skyTop: 0x07192c,
      skyMid: 0x0e3356,
      skyBottom: 0x1b5280,
      sunOuter: 0x38bdf8,
      sunInner: 0xe0f2fe,
      farBuilding: 0x0a223b,
      nearBuilding: 0x113659,
      accent: 0x7dd3fc,
      secondary: 0xc084fc,
      streetFill: 0x081a2e,
      subFill: 0x040d18
    }
  ];

  const AppState = {
    score: 0,
    coins: 0,
    highScore: 0,
    level: 1,
    currentZone: 'CALLE',
    soundEnabled: true,
    sessionOnlyStorage: false,
    storagePromptAsked: false,
    gamepadConnected: false,
    gamepadName: '',
    keyboardInput: {
      left: false,
      right: false,
      up: false,
      down: false,
      jumpPressed: false
    },
    virtualInput: {
      left: false,
      right: false,
      up: false,
      down: false,
      jumpPressed: false
    }
  };

  const DOM = {
    phaserContainer: document.getElementById('phaser-game'),
    levelDisplay: document.getElementById('levelDisplay'),
    scoreDisplay: document.getElementById('scoreDisplay'),
    coinsDisplay: document.getElementById('coinsDisplay'),
    highScoreDisplay: document.getElementById('highScoreDisplay'),
    playerStateDisplay: document.getElementById('playerStateDisplay'),
    gamepadBadge: document.getElementById('gamepadBadge'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    themeSelect: document.getElementById('themeSelect'),
    shareBtn: document.getElementById('shareBtn'),
    menuBtn: document.getElementById('menuBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    restartBtn: document.getElementById('restartBtn'),
    brandLogoLink: document.getElementById('brandLogoLink'),
    toastMessage: document.getElementById('toastMessage'),
    vBtnLeft: document.getElementById('vBtnLeft'),
    vBtnRight: document.getElementById('vBtnRight'),
    vBtnJump: document.getElementById('vBtnJump'),
    vBtnSlide: document.getElementById('vBtnSlide')
  };

  let gameInstance = null;
  let toastTimeout = null;

  // ==========================================================================
  // 2. MOTOR DE AUDIO SINTETIZADO MEJORADO (WEB AUDIO API)
  // ==========================================================================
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
      // Impulso de salto nítido con golpe grave inicial + barrido armónico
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
      // Ruptura de escudo con chasquido metálico y descarga
      shieldBreak() {
        playFilteredNoise(0.24, 2600, 380, 0.2, 0, 1.6);
        playTone(640, 150, 0.24, 'sawtooth', 0.14, 0, 1700);
        playTone(320, 85, 0.28, 'triangle', 0.15, 0.03, 900);
      },
      // Colisión contundente con golpe sub-grave, crujido y caída armónica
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
          if (!AppState.soundEnabled || !gameInstance) return;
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

  // ==========================================================================
  // 3. UTILIDADES DE INTERFAZ, ALMACENAMIENTO Y SEGURIDAD
  // ==========================================================================
  function showToast(text, duration = 2300) {
    if (!DOM.toastMessage) return;
    DOM.toastMessage.textContent = text;
    DOM.toastMessage.classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      DOM.toastMessage.classList.remove('visible');
    }, duration);
  }

  function safeStorageGet(key, fallback = null) {
    if (AppState.sessionOnlyStorage) return fallback;
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    if (AppState.sessionOnlyStorage) return false;
    try {
      window.localStorage.setItem(key, String(value));
      return true;
    } catch (_) {
      if (!AppState.storagePromptAsked) {
        AppState.storagePromptAsked = true;
        const keepSession = window.confirm(
          'No se pudo guardar en localStorage (puede estar bloqueado por privacidad). ' +
          '¿Deseas continuar guardando el progreso solo durante esta sesión?'
        );
        if (keepSession) {
          AppState.sessionOnlyStorage = true;
          showToast('Modo sesión activado.');
        }
      }
      return false;
    }
  }

  function updateHudDisplays(stateLabel) {
    if (DOM.levelDisplay) {
      const lvlStr = String(AppState.level).padStart(2, '0');
      DOM.levelDisplay.textContent = `${lvlStr} · ${AppState.currentZone}`;
    }
    if (DOM.scoreDisplay) {
      DOM.scoreDisplay.textContent = String(Math.floor(AppState.score)).padStart(5, '0');
    }
    if (DOM.coinsDisplay) {
      DOM.coinsDisplay.textContent = String(AppState.coins).padStart(3, '0');
    }
    if (DOM.highScoreDisplay) {
      DOM.highScoreDisplay.textContent = String(Math.floor(AppState.highScore)).padStart(5, '0');
    }
    if (DOM.playerStateDisplay && stateLabel) {
      DOM.playerStateDisplay.textContent = stateLabel;
    }
  }

  function focusGameStage() {
    if (DOM.phaserContainer) {
      DOM.phaserContainer.focus({ preventScroll: true });
    }
  }

  function toggleSoundState() {
    AppState.soundEnabled = !AppState.soundEnabled;
    if (AppState.soundEnabled) {
      SoundFX.unlock();
      SoundFX.coin();
    }
    if (DOM.soundToggleBtn) {
      const label = DOM.soundToggleBtn.querySelector('.btn-label');
      if (label) {
        label.textContent = AppState.soundEnabled ? 'Sonido: ON' : 'Sonido: OFF';
      } else {
        DOM.soundToggleBtn.textContent = AppState.soundEnabled ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
      }
    }
    safeStorageSet(STORAGE_KEYS.SOUND, AppState.soundEnabled ? '1' : '0');
    showToast(AppState.soundEnabled ? 'Sonido activado' : 'Sonido silenciado');
    focusGameStage();
  }

  function setupProtectionAndGlobalKeyboard() {
    ['copy', 'cut', 'paste', 'selectstart', 'contextmenu', 'dragstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
      });
    });

    let lastTouchEnd = 0;
    document.addEventListener(
      'touchend',
      (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      },
      { passive: false }
    );

    const gameControlCodes = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD'
    ]);

    window.addEventListener(
      'keydown',
      (e) => {
        if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'a', 's', 'u'].includes(e.key.toLowerCase())) {
          e.preventDefault();
          return;
        }

        if (gameControlCodes.has(e.code)) {
          e.preventDefault();
        }

        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          AppState.keyboardInput.left = true;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          AppState.keyboardInput.right = true;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          AppState.keyboardInput.down = true;
        }
        if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          if (!AppState.keyboardInput.up) {
            AppState.keyboardInput.jumpPressed = true;
          }
          AppState.keyboardInput.up = true;
        }

        if (e.code === 'KeyP' || e.code === 'Escape') {
          if (gameInstance) {
            const runner = gameInstance.scene.getScene('RunnerScene');
            if (runner && runner.scene.isActive()) {
              runner.togglePause();
            }
          }
        }

        if (e.code === 'KeyM') {
          toggleSoundState();
        }

        if (e.code === 'KeyH') {
          if (gameInstance) {
            const runner = gameInstance.scene.getScene('RunnerScene');
            if (runner && runner.scene.isActive()) {
              runner.toggleDebugHitboxes();
            }
          }
        }
      },
      { passive: false }
    );

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        AppState.keyboardInput.left = false;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        AppState.keyboardInput.right = false;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        AppState.keyboardInput.down = false;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        AppState.keyboardInput.up = false;
      }
    });

    window.addEventListener('blur', () => {
      AppState.keyboardInput.left = false;
      AppState.keyboardInput.right = false;
      AppState.keyboardInput.up = false;
      AppState.keyboardInput.down = false;
      AppState.virtualInput.left = false;
      AppState.virtualInput.right = false;
      AppState.virtualInput.down = false;
    });
  }

  function setupThemeSelector() {
    const savedTheme = safeStorageGet(STORAGE_KEYS.THEME, 'cyber');
    document.documentElement.setAttribute('data-theme', savedTheme);
    if (DOM.themeSelect) {
      DOM.themeSelect.value = savedTheme;
      DOM.themeSelect.addEventListener('change', (e) => {
        const chosen = e.target.value;
        document.documentElement.setAttribute('data-theme', chosen);
        safeStorageSet(STORAGE_KEYS.THEME, chosen);
        focusGameStage();
      });
    }
  }

  function setupLogoAnimation() {
    if (!DOM.brandLogoLink) return;
    DOM.brandLogoLink.addEventListener('click', () => {
      DOM.brandLogoLink.classList.remove('logo-clicked');
      void DOM.brandLogoLink.offsetWidth;
      DOM.brandLogoLink.classList.add('logo-clicked');
    });
  }

  function setupShareButton() {
    if (!DOM.shareBtn) return;
    DOM.shareBtn.addEventListener('click', async () => {
      const shareData = {
        title: 'Neon Runner — Trigataro',
        text: `¡Superé el nivel ${AppState.level} con ${Math.floor(AppState.score)} pts en Neon Runner!`,
        url: window.location.href
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      const fallbackText = `${shareData.text} ${shareData.url}`;
      try {
        await navigator.clipboard.writeText(fallbackText);
        showToast('Enlace y puntuación copiados al portapapeles.');
      } catch (_) {
        showToast(`Comparte este enlace: ${window.location.href}`);
      }
    });
  }

  // ==========================================================================
  // 4. DETECCIÓN DE JOYSTICK FÍSICO Y BOTONES TÁCTILES EXTERNOS
  // ==========================================================================
  function updateGamepadStatus(connected, name = '') {
    AppState.gamepadConnected = connected;
    AppState.gamepadName = name;
    if (!DOM.gamepadBadge) return;

    if (connected) {
      const shortName = name.length > 20 ? `${name.slice(0, 20)}...` : name || 'Mando USB/BT';
      DOM.gamepadBadge.textContent = `🎮 ${shortName}`;
      DOM.gamepadBadge.classList.add('connected');
    } else {
      DOM.gamepadBadge.textContent = '🎮 Sin mando';
      DOM.gamepadBadge.classList.remove('connected');
    }
  }

  function setupGamepadDetection() {
    window.addEventListener('gamepadconnected', (e) => {
      updateGamepadStatus(true, e.gamepad.id);
      showToast(`Mando conectado: ${e.gamepad.id}`);
    });

    window.addEventListener('gamepaddisconnected', () => {
      updateGamepadStatus(false);
      showToast('Mando desconectado.');
    });

    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (pad && pad.connected) {
          updateGamepadStatus(true, pad.id);
          break;
        }
      }
    }
  }

  function bindHoldButton(btn, inputKey) {
    if (!btn) return;

    const press = (e) => {
      e.preventDefault();
      SoundFX.unlock();
      AppState.virtualInput[inputKey] = true;
      btn.classList.add('is-pressed');
    };

    const release = (e) => {
      if (e) e.preventDefault();
      AppState.virtualInput[inputKey] = false;
      btn.classList.remove('is-pressed');
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  }

  function setupMobileVirtualControls() {
    bindHoldButton(DOM.vBtnLeft, 'left');
    bindHoldButton(DOM.vBtnRight, 'right');
    bindHoldButton(DOM.vBtnSlide, 'down');

    if (DOM.vBtnJump) {
      const triggerJump = (e) => {
        e.preventDefault();
        SoundFX.unlock();
        AppState.virtualInput.jumpPressed = true;
        DOM.vBtnJump.classList.add('is-pressed');
        setTimeout(() => DOM.vBtnJump.classList.remove('is-pressed'), 120);
      };
      DOM.vBtnJump.addEventListener('pointerdown', triggerJump);
    }

    const handleOrientationChange = () => {
      AppState.virtualInput.left = false;
      AppState.virtualInput.right = false;
      AppState.virtualInput.down = false;
      if (gameInstance && gameInstance.scale) {
        gameInstance.scale.refresh();
      }
    };

    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('resize', () => {
      if (gameInstance && gameInstance.scale) {
        gameInstance.scale.refresh();
      }
    });
  }

  // ==========================================================================
  // 5. ESCENAS DE PHASER 3 (MENÚ Y JUEGO MULTINIVEL CON RAMPAS)
  // ==========================================================================
  class MenuScene extends Phaser.Scene {
    constructor() {
      super({ key: 'MenuScene' });
    }

    create() {
      const { width, height } = this.scale;
      updateHudDisplays('MENÚ');

      const g = this.add.graphics();
      g.fillGradientStyle(0x060b19, 0x0b1736, 0x131d47, 0x081126, 1);
      g.fillRect(0, 0, width, height);

      // Vista previa decorativa de los 3 niveles (Superior, Calle y Subterráneo)
      g.lineStyle(2, 0x34d399, 0.35);
      g.lineBetween(0, LANE_Y.UPPER, width, LANE_Y.UPPER);
      g.lineStyle(2, 0x00e5ff, 0.45);
      g.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);
      g.lineStyle(2, 0xff2a85, 0.35);
      g.lineBetween(0, LANE_Y.UNDERGROUND, width, LANE_Y.UNDERGROUND);

      this.add
        .text(width / 2, 118, 'NEON RUNNER', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '58px',
          fontStyle: 'bold',
          color: '#00e5ff',
          stroke: '#030712',
          strokeThickness: 6
        })
        .setOrigin(0.5);

      this.add
        .text(width / 2, 178, 'NIVEL SUPERIOR · CALLE · SUBTERRÁNEO', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#fbbf24'
        })
        .setOrigin(0.5);

      const rulesBox = this.add.graphics();
      rulesBox.fillStyle(0x0f172a, 0.88);
      rulesBox.fillRoundedRect(width / 2 - 330, 222, 660, 168, 16);
      rulesBox.lineStyle(2, 0x00e5ff, 0.55);
      rulesBox.strokeRoundedRect(width / 2 - 330, 222, 660, 168, 16);

      this.add
        .text(
          width / 2,
          306,
          '▲ Toma las RAMPAS ASCENDENTES para subir a pasarelas aéreas.
' +
          '▼ Toma las RAMPAS DESCENDENTES para entrar al túnel subterráneo.
' +
          '🌍 Cada nivel cambia el escenario, colores y velocidad.
' +
          '🛡️ Recoge Monedas, Escudos, Imanes y Cristales X2.',
          {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: '18px',
            color: '#f1f5f9',
            align: 'center',
            lineSpacing: 9
          }
        )
        .setOrigin(0.5);

      const startBtn = this.add
        .rectangle(width / 2, 465, 290, 68, 0x00e5ff)
        .setInteractive({ useHandCursor: true });

      const startLabel = this.add
        .text(width / 2, 465, 'INICIAR CARRERA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#06101d'
        })
        .setOrigin(0.5);

      this.tweens.add({
        targets: [startBtn, startLabel],
        scaleX: 1.04,
        scaleY: 1.04,
        duration: 750,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });

      const launchGame = () => {
        SoundFX.unlock();
        focusGameStage();
        this.scene.start('RunnerScene');
      };

      startBtn.on('pointerdown', launchGame);
      if (this.input && this.input.keyboard) {
        this.input.keyboard.once('keydown-SPACE', launchGame);
        this.input.keyboard.once('keydown-ENTER', launchGame);
      }
    }
  }

  class RunnerScene extends Phaser.Scene {
    constructor() {
      super({ key: 'RunnerScene' });
    }

    init() {
      AppState.score = 0;
      AppState.coins = 0;
      AppState.level = 1;
      AppState.currentZone = 'CALLE';
      AppState.keyboardInput.jumpPressed = false;
      AppState.virtualInput.jumpPressed = false;

      this.worldSpeed = GAME_CONFIG.BASE_SPEED;
      this.isPaused = false;
      this.isGameOver = false;
      this.spawnTimer = 0.8;
      this.rampTimer = 2.6;
      this.collectibleTimer = 0.55;
      this.gridOffset = 0;
      this.animTime = 0;
      this.gamepadJumpLock = false;
      this.debugHitboxes = false;

      // Poderes y efectos
      this.hasShield = false;
      this.doubleScoreTimer = 0;
      this.magnetTimer = 0;
      this.invulnFlashTimer = 0;
      this.levelFlashAlpha = 0;
      this.wasSlidingLastFrame = false;
    }

    create() {
      const { width, height } = this.scale;
      focusGameStage();
      SoundFX.unlock();
      SoundFX.startMusic();

      this.bgGraphics = this.add.graphics();
      this.worldGraphics = this.add.graphics();
      this.entityGraphics = this.add.graphics();
      this.debugGraphics = this.add.graphics();

      // Estrellas de fondo
      this.stars = Array.from({ length: 48 }, () => ({
        x: Math.random() * width,
        y: 20 + Math.random() * 210,
        size: 1.3 + Math.random() * 2.2,
        speedFactor: 0.05 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2
      }));

      this.farBuildings = this.generateSkyline(18, 110, 210);
      this.nearBuildings = this.generateSkyline(14, 70, 150);

      // Jugador con soporte de 3 niveles de altura (UPPER, STREET, UNDERGROUND)
      this.player = {
        x: 170,
        y: LANE_Y.STREET - 64,
        baseX: 170,
        minX: 90,
        maxX: 390,
        vy: 0,
        lane: 'STREET',
        jumpsUsed: 0,
        maxJumps: 2,
        state: 'RUNNING',
        hitbox: new Phaser.Geom.Rectangle(178, LANE_Y.STREET - 60, 30, 58)
      };

      // Estructuras activas del mundo
      this.upperPlatforms = [];
      this.ramps = [];
      this.obstacles = [];
      this.collectibles = [];
      this.particles = [];
      this.floatingTexts = [];

      // Crear pasarela superior inicial opcional más adelante
      this.spawnUpperDeck(GAME_CONFIG.WIDTH + 120, 460, true);

      this.input.on('pointerdown', () => {
        SoundFX.unlock();
        focusGameStage();
      });

      // Overlay de Pausa / Fin de Partida
      this.overlayContainer = this.add.container(width / 2, height / 2).setVisible(false).setDepth(50);
      const overlayBg = this.add.rectangle(0, 0, 540, 280, 0x090f1d, 0.94);
      overlayBg.setStrokeStyle(2, 0x00e5ff);

      this.overlayTitle = this.add
        .text(0, -78, 'JUEGO EN PAUSA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '34px',
          fontStyle: 'bold',
          color: '#00e5ff'
        })
        .setOrigin(0.5);

      this.overlaySubtitle = this.add
        .text(0, -14, 'Pulsa Reanudar o Reiniciar para continuar.', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          color: '#e2e8f0',
          align: 'center'
        })
        .setOrigin(0.5);

      const resumeBtnBg = this.add
        .rectangle(-105, 72, 185, 52, 0x00e5ff)
        .setInteractive({ useHandCursor: true });
      this.resumeBtnText = this.add
        .text(-105, 72, 'REANUDAR', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#06101d'
        })
        .setOrigin(0.5);

      const restartCanvasBtnBg = this.add
        .rectangle(105, 72, 185, 52, 0xff2a85)
        .setInteractive({ useHandCursor: true });
      const restartCanvasBtnText = this.add
        .text(105, 72, 'REINICIAR', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff'
        })
        .setOrigin(0.5);

      resumeBtnBg.on('pointerdown', () => {
        focusGameStage();
        if (this.isGameOver) {
          this.scene.restart();
        } else {
          this.togglePause();
        }
      });

      restartCanvasBtnBg.on('pointerdown', () => {
        focusGameStage();
        this.scene.restart();
      });

      this.overlayContainer.add([
        overlayBg,
        this.overlayTitle,
        this.overlaySubtitle,
        resumeBtnBg,
        this.resumeBtnText,
        restartCanvasBtnBg,
        restartCanvasBtnText
      ]);

      this.runHitboxSelfCheck();
      updateHudDisplays('CORRIENDO');
    }

    getCurrentLevelTheme() {
      const idx = (AppState.level - 1) % LEVEL_THEMES.length;
      return LEVEL_THEMES[idx];
    }

    generateSkyline(count, minH, maxH) {
      const list = [];
      let cursorX = 0;
      for (let i = 0; i < count; i++) {
        const w = 65 + Math.floor(Math.random() * 68);
        const h = minH + Math.floor(Math.random() * (maxH - minH));
        list.push({
          x: cursorX,
          w,
          h,
          hasAntenna: Math.random() > 0.55,
          windowRows: Math.max(2, Math.floor(h / 26)),
          windowCols: Math.max(2, Math.floor(w / 22))
        });
        cursorX += w + 10 + Math.floor(Math.random() * 18);
      }
      return list;
    }

    runHitboxSelfCheck() {
      ['RUNNING', 'JUMPING', 'SLIDING'].forEach((st) => {
        this.player.state = st;
        this.syncPlayerHitbox();
      });
      this.player.state = 'RUNNING';
      this.syncPlayerHitbox();
    }

    toggleDebugHitboxes() {
      this.debugHitboxes = !this.debugHitboxes;
      showToast(
        this.debugHitboxes
          ? 'Modo prueba de hitboxes ACTIVADO'
          : 'Modo prueba de hitboxes DESACTIVADO'
      );
      if (this.isPaused || this.isGameOver) {
        this.renderWorld();
      }
    }

    togglePause() {
      if (this.isGameOver) return;
      this.isPaused = !this.isPaused;

      if (this.isPaused) {
        this.overlayTitle.setText('JUEGO EN PAUSA');
        this.overlaySubtitle.setText('Presiona P o Reanudar para volver a la pista.');
        this.resumeBtnText.setText('REANUDAR');
        this.overlayContainer.setVisible(true);
        updateHudDisplays('PAUSADO');
        if (DOM.pauseBtn) DOM.pauseBtn.textContent = 'Reanudar';
      } else {
        this.overlayContainer.setVisible(false);
        updateHudDisplays('CORRIENDO');
        if (DOM.pauseBtn) DOM.pauseBtn.textContent = 'Pausar';
        focusGameStage();
      }
    }

    spawnBurstParticles(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 210;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 4,
          color
        });
      }
    }

    spawnFloatingPopup(x, y, label, color = '#fbbf24') {
      const txt = this.add
        .text(x, y, label, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color,
          stroke: '#050811',
          strokeThickness: 3
        })
        .setOrigin(0.5);

      this.floatingTexts.push({
        obj: txt,
        vy: -55,
        life: 0.85
      });
    }

    attemptJump() {
      if (this.isPaused || this.isGameOver) return;

      // Si está en el subterráneo, saltar primero lo devuelve a la calle
      if (this.player.lane === 'UNDERGROUND' && this.player.jumpsUsed === 0) {
        this.player.lane = 'STREET';
        AppState.currentZone = 'CALLE';
        this.player.vy = GAME_CONFIG.JUMP_FORCE_PRIMARY * 0.82;
        this.player.jumpsUsed = 1;
        this.player.state = 'JUMPING';
        SoundFX.ramp('UP');
        this.spawnFloatingPopup(this.player.x + 24, this.player.y - 10, '▲ SALIDA A CALLE', '#38bdf8');
        this.syncPlayerHitbox();
        return;
      }

      if (this.player.jumpsUsed < this.player.maxJumps) {
        const isDouble = this.player.jumpsUsed === 1;
        this.player.vy = isDouble
          ? GAME_CONFIG.JUMP_FORCE_DOUBLE
          : GAME_CONFIG.JUMP_FORCE_PRIMARY;
        this.player.jumpsUsed += 1;
        this.player.state = 'JUMPING';
        this.syncPlayerHitbox();

        SoundFX.jump(isDouble);
        this.spawnBurstParticles(
          this.player.x + 22,
          this.player.y + 58,
          isDouble ? 0xfbbf24 : 0x00e5ff,
          isDouble ? 12 : 7
        );
      }
    }

    readCombinedInputs() {
      let moveLeft = AppState.keyboardInput.left || AppState.virtualInput.left;
      let moveRight = AppState.keyboardInput.right || AppState.virtualInput.right;
      let wantSlide = AppState.keyboardInput.down || AppState.virtualInput.down;

      if (AppState.keyboardInput.jumpPressed || AppState.virtualInput.jumpPressed) {
        AppState.keyboardInput.jumpPressed = false;
        AppState.virtualInput.jumpPressed = false;
        this.attemptJump();
      }

      if (navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (const pad of pads) {
          if (!pad || !pad.connected) continue;
          const axisX = pad.axes[0] || 0;
          const axisY = pad.axes[1] || 0;

          if (axisX < -0.3 || (pad.buttons[14] && pad.buttons[14].pressed)) {
            moveLeft = true;
          }
          if (axisX > 0.3 || (pad.buttons[15] && pad.buttons[15].pressed)) {
            moveRight = true;
          }
          if (axisY > 0.4 || (pad.buttons[13] && pad.buttons[13].pressed)) {
            wantSlide = true;
          }

          const padJump =
            (pad.buttons[0] && pad.buttons[0].pressed) ||
            (pad.buttons[12] && pad.buttons[12].pressed) ||
            axisY < -0.55;

          if (padJump && !this.gamepadJumpLock) {
            this.gamepadJumpLock = true;
            this.attemptJump();
          } else if (!padJump) {
            this.gamepadJumpLock = false;
          }
          break;
        }
      }

      return { moveLeft, moveRight, wantSlide };
    }

    getCurrentFloorY() {
      if (this.player.lane === 'UPPER') return LANE_Y.UPPER;
      if (this.player.lane === 'UNDERGROUND') return LANE_Y.UNDERGROUND;
      return LANE_Y.STREET;
    }

    syncPlayerHitbox() {
      const p = this.player;
      const floorY = this.getCurrentFloorY();
      if (p.state === 'SLIDING') {
        p.hitbox.setTo(p.x + 4, floorY - 30, 46, 28);
      } else if (p.state === 'JUMPING') {
        p.hitbox.setTo(p.x + 8, p.y + 8, 30, 46);
      } else {
        p.hitbox.setTo(p.x + 8, p.y + 4, 30, 58);
      }
    }

    /**
     * Genera pasarela superior + rampa ascendente de entrada
     */
    spawnUpperDeck(startX, deckWidth, withRamp = true) {
      const rampW = 135;
      if (withRamp) {
        this.ramps.push({
          kind: 'RAMP_UP',
          x: startX,
          w: rampW,
          fromY: LANE_Y.STREET,
          toY: LANE_Y.UPPER,
          used: false
        });
      }

      const platformX = withRamp ? startX + rampW : startX;
      this.upperPlatforms.push({
        x: platformX,
        y: LANE_Y.UPPER,
        w: deckWidth,
        h: 16
      });

      // Colocar monedas en la pasarela superior como recompensa
      const coinCount = Math.max(3, Math.floor(deckWidth / 90));
      for (let i = 0; i < coinCount; i++) {
        const cx = platformX + 45 + i * 75;
        const cy = LANE_Y.UPPER - 34;
        this.collectibles.push({
          kind: 'COIN',
          x: cx,
          y: cy,
          radius: 12,
          hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
        });
      }
    }

    /**
     * Genera rampas para subir a nivel superior o descender a subterráneo
     */
    spawnRampEvent() {
      const spawnX = GAME_CONFIG.WIDTH + 80;
      const createUpRamp = Math.random() > 0.45;

      if (createUpRamp) {
        const deckW = 360 + Math.floor(Math.random() * 240);
        this.spawnUpperDeck(spawnX, deckW, true);
      } else {
        // Rampa descendente hacia el subterráneo y rampa de salida más adelante
        const rampW = 135;
        const tunnelLen = 420 + Math.floor(Math.random() * 220);

        this.ramps.push({
          kind: 'RAMP_DOWN',
          x: spawnX,
          w: rampW,
          fromY: LANE_Y.STREET,
          toY: LANE_Y.UNDERGROUND,
          used: false
        });

        // Monedas dentro del subterráneo
        for (let i = 0; i < 4; i++) {
          const cx = spawnX + rampW + 55 + i * 80;
          const cy = LANE_Y.UNDERGROUND - 34;
          this.collectibles.push({
            kind: 'COIN',
            x: cx,
            y: cy,
            radius: 12,
            hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
          });
        }

        // Rampa de ascenso desde el subterráneo de vuelta a la calle
        this.ramps.push({
          kind: 'RAMP_SUB_EXIT',
          x: spawnX + rampW + tunnelLen,
          w: rampW,
          fromY: LANE_Y.UNDERGROUND,
          toY: LANE_Y.STREET,
          used: false
        });
      }
    }

    /**
     * Genera obstáculos adaptados al plano de altura (UPPER, STREET o UNDERGROUND)
     */
    spawnObstacle() {
      const spawnX = GAME_CONFIG.WIDTH + 70;
      const lanes = ['STREET'];
      if (this.upperPlatforms.some((pl) => pl.x + pl.w > spawnX - 60)) {
        lanes.push('UPPER');
      }
      if (Math.random() > 0.45) {
        lanes.push('UNDERGROUND');
      }

      const targetLane = lanes[Math.floor(Math.random() * lanes.length)];
      const baseFloorY = LANE_Y[targetLane];

      const types = ['BARRIER', 'HIGH_DRONE', 'SPIKE_TRIO', 'SAW_BLADE', 'DOUBLE_BLOCK'];
      const kind = types[Math.floor(Math.random() * types.length)];

      if (kind === 'BARRIER') {
        const w = 34;
        const h = 54;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0xfbbf24,
          accent: 0xf59e0b,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 4, y + 4, w - 8, h - 4)
        });
      } else if (kind === 'HIGH_DRONE') {
        const w = 62;
        const h = 32;
        const y = baseFloorY - 76;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0xff2a85,
          accent: 0xf43f5e,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, y + 5, w - 12, h - 10)
        });
      } else if (kind === 'SPIKE_TRIO') {
        const w = 70;
        const h = 36;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0xef4444,
          accent: 0xfca5a5,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 8, y + 10, w - 16, h - 10)
        });
      } else if (kind === 'SAW_BLADE') {
        const size = 48;
        const y = baseFloorY - size;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w: size,
          h: size,
          color: 0xf97316,
          accent: 0xfde047,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 9, y + 9, size - 18, size - 18)
        });
      } else {
        const w = 62;
        const h = 42;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind: 'DOUBLE_BLOCK',
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0x38bdf8,
          accent: 0x0284c7,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 5, y + 4, w - 10, h - 4)
        });
      }
    }

    spawnCollectibles() {
      const spawnX = GAME_CONFIG.WIDTH + 50;
      const roll = Math.random();

      if (roll < 0.75) {
        const count = 3 + Math.floor(Math.random() * 3);
        const arcHeight = Math.random() > 0.45 ? 110 : 40;
        for (let i = 0; i < count; i++) {
          const cx = spawnX + i * 38;
          const arcOffset = arcHeight > 60 ? Math.sin((i / (count - 1)) * Math.PI) * 50 : 0;
          const cy = LANE_Y.STREET - arcHeight - arcOffset;
          this.collectibles.push({
            kind: 'COIN',
            x: cx,
            y: cy,
            radius: 12,
            hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
          });
        }
      } else {
        const prizeTypes = ['SHIELD', 'DOUBLE_SCORE', 'MAGNET'];
        const prize = prizeTypes[Math.floor(Math.random() * prizeTypes.length)];
        const colors = {
          SHIELD: 0x22c55e,
          DOUBLE_SCORE: 0xe879f9,
          MAGNET: 0x00e5ff
        };
        const cy = LANE_Y.STREET - (Math.random() > 0.5 ? 120 : 48);
        this.collectibles.push({
          kind: prize,
          x: spawnX,
          y: cy,
          radius: 16,
          color: colors[prize],
          hitbox: new Phaser.Geom.Rectangle(spawnX - 16, cy - 16, 32, 32)
        });
      }
    }

    checkCollisions() {
      const playerBox = this.player.hitbox;

      // 1. Monedas y premios
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const item = this.collectibles[i];
        if (Phaser.Geom.Intersects.RectangleToRectangle(playerBox, item.hitbox)) {
          const mult = this.doubleScoreTimer > 0 ? 2 : 1;

          if (item.kind === 'COIN') {
            AppState.coins += 1;
            const gained = 50 * mult;
            AppState.score += gained;
            SoundFX.coin();
            this.spawnBurstParticles(item.x, item.y, 0xfacc15, 10);
            this.spawnFloatingPopup(item.x, item.y - 12, `+${gained}`, '#facc15');
          } else if (item.kind === 'SHIELD') {
            this.hasShield = true;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0x22c55e, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡ESCUDO ACTIVO!', '#4ade80');
            showToast('¡Premio: Escudo de energía activado!');
          } else if (item.kind === 'DOUBLE_SCORE') {
            this.doubleScoreTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0xe879f9, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡PUNTOS X2 (10s)!', '#f0abfc');
            showToast('¡Premio: Puntuación Doble durante 10 segundos!');
          } else if (item.kind === 'MAGNET') {
            this.magnetTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0x00e5ff, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡IMÁN DE MONEDAS!', '#38bdf8');
            showToast('¡Premio: Imán de monedas activado por 10s!');
          }

          this.collectibles.splice(i, 1);
        }
      }

      // 2. Obstáculos (solo colisionan si están en el mismo plano de altura)
      if (this.invulnFlashTimer > 0) return;

      for (const obs of this.obstacles) {
        if (obs.hasCollided) continue;

        if (Phaser.Geom.Intersects.RectangleToRectangle(playerBox, obs.hitbox)) {
          obs.hasCollided = true;

          if (this.hasShield) {
            this.hasShield = false;
            this.invulnFlashTimer = 1.1;
            SoundFX.shieldBreak();
            this.spawnBurstParticles(this.player.x + 25, this.player.y + 30, 0x22c55e, 24);
            this.spawnFloatingPopup(this.player.x + 25, this.player.y - 15, '¡ESCUDO ROTO!', '#4ade80');
            showToast('¡Tu escudo absorbió el impacto!');
            break;
          } else {
            SoundFX.crash();
            this.spawnBurstParticles(this.player.x + 25, this.player.y + 30, 0xff2a85, 28);
            this.handleGameOver();
            break;
          }
        }
      }
    }

    handleGameOver() {
      this.isGameOver = true;
      const finalScore = Math.floor(AppState.score);
      let isNewRecord = false;

      if (finalScore > AppState.highScore) {
        AppState.highScore = finalScore;
        isNewRecord = true;
        safeStorageSet(STORAGE_KEYS.HIGH_SCORE, AppState.highScore);
      }

      updateHudDisplays('FIN DE PARTIDA');

      this.overlayTitle.setText('¡COLISIÓN DETECTADA!');
      this.overlaySubtitle.setText(
        isNewRecord
          ? `¡Nuevo récord: ${finalScore} pts · Nivel ${AppState.level}!`
          : `Puntos: ${finalScore} · Nivel ${AppState.level} · Récord: ${Math.floor(AppState.highScore)}`
      );
      this.resumeBtnText.setText('JUGAR DE NUEVO');
      this.overlayContainer.setVisible(true);
    }

    update(_, deltaMs) {
      if (this.isPaused || this.isGameOver) return;

      const dt = Math.min(0.05, deltaMs / 1000);
      this.animTime += dt;

      if (this.doubleScoreTimer > 0) this.doubleScoreTimer = Math.max(0, this.doubleScoreTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.invulnFlashTimer > 0) this.invulnFlashTimer = Math.max(0, this.invulnFlashTimer - dt);
      if (this.levelFlashAlpha > 0) this.levelFlashAlpha = Math.max(0, this.levelFlashAlpha - dt * 1.4);

      const { moveLeft, moveRight, wantSlide } = this.readCombinedInputs();

      this.worldSpeed = Math.min(GAME_CONFIG.MAX_SPEED, this.worldSpeed + dt * 10.5);
      const scoreMult = this.doubleScoreTimer > 0 ? 2 : 1;
      AppState.score += dt * (this.worldSpeed * 0.042) * scoreMult;
      this.gridOffset = (this.gridOffset + this.worldSpeed * dt) % 48;

      // Comprobar cambio de nivel y transformación de fondo
      const computedLevel = Math.floor(AppState.score / GAME_CONFIG.POINTS_PER_LEVEL) + 1;
      if (computedLevel > AppState.level) {
        AppState.level = computedLevel;
        const theme = this.getCurrentLevelTheme();
        this.levelFlashAlpha = 0.55;
        SoundFX.levelUp();
        this.spawnFloatingPopup(
          GAME_CONFIG.WIDTH / 2,
          150,
          `¡NIVEL ${AppState.level}: ${theme.name.toUpperCase()}!`,
          '#34d399'
        );
        showToast(`Nivel ${AppState.level} — Escenario: ${theme.name}`);
      }

      // Actualizar edificios parallax
      this.updateSkyline(this.farBuildings, this.worldSpeed * 0.16 * dt, 18);
      this.updateSkyline(this.nearBuildings, this.worldSpeed * 0.36 * dt, 14);

      const p = this.player;
      if (moveLeft) {
        p.x = Math.max(p.minX, p.x - 280 * dt);
      } else if (moveRight) {
        p.x = Math.min(p.maxX, p.x + 280 * dt);
      } else {
        p.x += (p.baseX - p.x) * Math.min(1, dt * 4);
      }

      // Mover pasarelas superiores
      for (let i = this.upperPlatforms.length - 1; i >= 0; i--) {
        const pl = this.upperPlatforms[i];
        pl.x -= this.worldSpeed * dt;
        if (pl.x + pl.w < -80) {
          this.upperPlatforms.splice(i, 1);
        }
      }

      // Mover y evaluar interacción con rampas ascendentes y descendentes
      const playerFootX = p.x + 24;
      for (let i = this.ramps.length - 1; i >= 0; i--) {
        const r = this.ramps[i];
        r.x -= this.worldSpeed * dt;

        if (!r.used && playerFootX >= r.x && playerFootX <= r.x + r.w) {
          if (r.kind === 'RAMP_UP' && p.lane === 'STREET' && !wantSlide) {
            r.used = true;
            p.lane = 'UPPER';
            p.y = LANE_Y.UPPER - 64;
            p.vy = 0;
            p.jumpsUsed = 0;
            AppState.currentZone = 'SUPERIOR';
            SoundFX.ramp('UP');
            this.spawnBurstParticles(p.x + 24, p.y + 58, 0x34d399, 16);
            this.spawnFloatingPopup(p.x + 30, p.y - 16, '▲ NIVEL SUPERIOR', '#34d399');
          } else if (r.kind === 'RAMP_DOWN' && p.lane === 'STREET') {
            r.used = true;
            p.lane = 'UNDERGROUND';
            p.y = LANE_Y.UNDERGROUND - 64;
            p.vy = 0;
            p.jumpsUsed = 0;
            AppState.currentZone = 'SUBTERRÁNEO';
            SoundFX.ramp('DOWN');
            this.spawnBurstParticles(p.x + 24, p.y + 58, 0xff2a85, 16);
            this.spawnFloatingPopup(p.x + 30, p.y - 16, '▼ SUBTERRÁNEO', '#fb7185');
          } else if (r.kind === 'RAMP_SUB_EXIT' && p.lane === 'UNDERGROUND') {
            r.used = true;
            p.lane = 'STREET';
            p.y = LANE_Y.STREET - 64;
            p.vy = 0;
            p.jumpsUsed = 0;
            AppState.currentZone = 'CALLE';
            SoundFX.ramp('UP');
            this.spawnBurstParticles(p.x + 24, p.y + 58, 0x00e5ff, 16);
            this.spawnFloatingPopup(p.x + 30, p.y - 16, '▲ REGRESO A CALLE', '#38bdf8');
          }
        }

        if (r.x + r.w < -80) {
          this.ramps.splice(i, 1);
        }
      }

      // Verificar si el jugador sigue sobre una pasarela superior o si se terminó
      if (p.lane === 'UPPER') {
        const onDeck = this.upperPlatforms.some(
          (pl) => playerFootX >= pl.x - 16 && playerFootX <= pl.x + pl.w + 16
        );
        if (!onDeck) {
          p.lane = 'STREET';
          AppState.currentZone = 'CALLE';
          this.spawnFloatingPopup(p.x + 20, p.y, 'DESCENSO A CALLE', '#94a3b8');
        }
      }

      const floorY = this.getCurrentFloorY();

      // Gravedad y caída rápida
      if (wantSlide && p.y < floorY - 64) {
        p.vy += GAME_CONFIG.GRAVITY * 1.55 * dt;
      } else {
        p.vy += GAME_CONFIG.GRAVITY * dt;
      }

      p.y += p.vy * dt;

      if (p.y >= floorY - 64) {
        p.y = floorY - 64;
        p.vy = 0;
        p.jumpsUsed = 0;
        p.state = wantSlide ? 'SLIDING' : 'RUNNING';
        if (wantSlide && !this.wasSlidingLastFrame) {
          SoundFX.slide();
        }
      } else {
        p.state = 'JUMPING';
      }
      this.wasSlidingLastFrame = p.state === 'SLIDING';

      this.syncPlayerHitbox();

      // Temporizadores de generación
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnObstacle();
        const interval = Math.max(0.72, 1.55 - this.worldSpeed / 960);
        this.spawnTimer = interval + Math.random() * 0.45;
      }

      this.rampTimer -= dt;
      if (this.rampTimer <= 0) {
        this.spawnRampEvent();
        this.rampTimer = 4.6 + Math.random() * 2.2;
      }

      this.collectibleTimer -= dt;
      if (this.collectibleTimer <= 0) {
        this.spawnCollectibles();
        this.collectibleTimer = 1.2 + Math.random() * 0.85;
      }

      // Mover obstáculos
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.x -= this.worldSpeed * dt;
        obs.hitbox.x = obs.x + (obs.w - obs.hitbox.width) / 2;

        if (obs.x + obs.w < -60) {
          this.obstacles.splice(i, 1);
        }
      }

      // Mover monedas y premios
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const item = this.collectibles[i];
        item.x -= this.worldSpeed * dt;

        if (this.magnetTimer > 0 && item.kind === 'COIN') {
          const targetX = p.x + 24;
          const targetY = p.y + 32;
          const dx = targetX - item.x;
          const dy = targetY - item.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 340 && dist > 1) {
            item.x += (dx / dist) * 540 * dt;
            item.y += (dy / dist) * 540 * dt;
          }
        }

        item.hitbox.x = item.x - item.radius;
        item.hitbox.y = item.y - item.radius;

        if (item.x + item.radius < -50) {
          this.collectibles.splice(i, 1);
        }
      }

      // Actualizar partículas
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      // Actualizar textos flotantes
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.obj.y += ft.vy * dt;
        ft.life -= dt;
        ft.obj.setAlpha(Math.max(0, ft.life / 0.85));
        if (ft.life <= 0) {
          ft.obj.destroy();
          this.floatingTexts.splice(i, 1);
        }
      }

      this.checkCollisions();

      const activeBuffs = [];
      if (this.hasShield) activeBuffs.push('🛡️');
      if (this.doubleScoreTimer > 0) activeBuffs.push(`⚡X2(${Math.ceil(this.doubleScoreTimer)}s)`);
      if (this.magnetTimer > 0) activeBuffs.push(`🧲(${Math.ceil(this.magnetTimer)}s)`);

      const stateNames = {
        RUNNING: 'CORRIENDO',
        JUMPING: 'SALTANDO',
        SLIDING: 'DESLIZANDO'
      };
      const baseLabel = stateNames[p.state] || 'CORRIENDO';
      updateHudDisplays(activeBuffs.length ? `${baseLabel} ${activeBuffs.join(' ')}` : baseLabel);

      this.renderWorld();
    }

    updateSkyline(list, movePx, gapMax) {
      let maxRight = 0;
      for (const b of list) {
        b.x -= movePx;
        if (b.x + b.w > maxRight) maxRight = b.x + b.w;
      }
      for (const b of list) {
        if (b.x + b.w < -20) {
          b.x = Math.max(GAME_CONFIG.WIDTH + 10, maxRight + 10 + Math.random() * gapMax);
          maxRight = b.x + b.w;
        }
      }
    }

    renderWorld() {
      const { width, height } = this.scale;
      const g = this.bgGraphics;
      const wg = this.worldGraphics;
      const eg = this.entityGraphics;
      const dg = this.debugGraphics;
      const theme = this.getCurrentLevelTheme();

      g.clear();
      wg.clear();
      eg.clear();
      dg.clear();

      // 1. Cielo degradado según el nivel actual
      g.fillGradientStyle(theme.skyTop, theme.skyMid, theme.skyBottom, theme.skyMid, 1);
      g.fillRect(0, 0, width, LANE_Y.STREET);

      // 2. Estrellas
      for (const st of this.stars) {
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.animTime * 2.2 + st.phase));
        g.fillStyle(0xe0f2fe, alpha);
        g.fillCircle(st.x, st.y, st.size);
      }

      // 3. Astro / Sol retro dinámico
      const sunX = width * 0.74;
      const sunY = 175;
      g.fillStyle(theme.sunOuter, 0.24);
      g.fillCircle(sunX, sunY, 96);
      g.fillStyle(theme.sunInner, 0.32);
      g.fillCircle(sunX, sunY, 72);
      g.fillStyle(theme.skyMid, 0.72);
      for (let sy = sunY + 8; sy < sunY + 72; sy += 13) {
        g.fillRect(sunX - 75, sy, 150, 4);
      }

      // 4. Edificios parallax con colores del nivel
      this.drawSkylineLayer(g, this.farBuildings, theme.farBuilding, theme.accent, false);
      this.drawSkylineLayer(g, this.nearBuildings, theme.nearBuilding, theme.accent, true);

      // 5. Franja de Calle y Túnel Subterráneo inferior
      wg.fillStyle(theme.streetFill, 1);
      wg.fillRect(0, LANE_Y.STREET, width, LANE_Y.UNDERGROUND - LANE_Y.STREET);

      wg.fillStyle(theme.subFill, 1);
      wg.fillRect(0, LANE_Y.UNDERGROUND - 92, width, height - (LANE_Y.UNDERGROUND - 92));

      // Líneas de horizonte de Calle y Subterráneo
      wg.lineStyle(3, this.doubleScoreTimer > 0 ? 0xe879f9 : theme.accent, 1);
      wg.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);

      wg.lineStyle(3, theme.secondary, 0.9);
      wg.lineBetween(0, LANE_Y.UNDERGROUND, width, LANE_Y.UNDERGROUND);

      // Rejilla en movimiento en ambos suelos
      wg.lineStyle(1, theme.accent, 0.22);
      for (let x = -this.gridOffset; x < width; x += 48) {
        wg.lineBetween(x, LANE_Y.STREET, x - 22, LANE_Y.STREET + 38);
        wg.lineBetween(x, LANE_Y.UNDERGROUND, x - 26, height);
      }

      // 6. Dibujar Pasarelas Superiores
      for (const pl of this.upperPlatforms) {
        wg.fillStyle(0x0f172a, 0.95);
        wg.fillRoundedRect(pl.x, pl.y, pl.w, pl.h, 6);
        wg.lineStyle(3, 0x34d399, 1);
        wg.lineBetween(pl.x, pl.y, pl.x + pl.w, pl.y);

        // Pilares de soporte translúcidos
        wg.lineStyle(2, 0x34d399, 0.22);
        for (let sx = pl.x + 30; sx < pl.x + pl.w - 20; sx += 110) {
          wg.lineBetween(sx, pl.y + pl.h, sx, LANE_Y.STREET);
        }
      }

      // 7. Dibujar Rampas Ascendentes y Descendentes
      for (const r of this.ramps) {
        if (r.kind === 'RAMP_UP') {
          wg.fillStyle(0x34d399, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x + r.w, r.fromY);
          wg.lineStyle(4, 0x34d399, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        } else if (r.kind === 'RAMP_DOWN') {
          wg.fillStyle(0xff2a85, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x, r.toY);
          wg.lineStyle(4, 0xff2a85, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        } else {
          wg.fillStyle(0x38bdf8, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x + r.w, r.fromY);
          wg.lineStyle(4, 0x38bdf8, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        }
      }

      // 8. Monedas y premios
      for (const item of this.collectibles) {
        const pulse = Math.sin(this.animTime * 6 + item.x * 0.03) * 2.5;
        if (item.kind === 'COIN') {
          const spinWidth = Math.max(4, Math.abs(Math.cos(this.animTime * 5 + item.x * 0.04)) * item.radius);
          eg.fillStyle(0xfacc15, 1);
          eg.fillEllipse(item.x, item.y, spinWidth * 2, item.radius * 2);
          eg.lineStyle(2, 0xfef08a, 1);
          eg.strokeEllipse(item.x, item.y, spinWidth * 2, item.radius * 2);
        } else if (item.kind === 'SHIELD') {
          eg.fillStyle(0x22c55e, 0.3);
          eg.fillCircle(item.x, item.y, item.radius + 5 + pulse);
          eg.fillStyle(0x22c55e, 1);
          eg.fillCircle(item.x, item.y, item.radius);
          eg.lineStyle(2, 0xffffff, 0.9);
          eg.strokeCircle(item.x, item.y, item.radius - 4);
        } else if (item.kind === 'DOUBLE_SCORE') {
          const r = item.radius + pulse * 0.6;
          eg.fillStyle(0xe879f9, 1);
          eg.fillTriangle(item.x, item.y - r, item.x + r, item.y, item.x, item.y + r);
          eg.fillTriangle(item.x, item.y - r, item.x - r, item.y, item.x, item.y + r);
          eg.lineStyle(2, 0xffffff, 0.9);
          eg.strokeCircle(item.x, item.y, r + 3);
        } else if (item.kind === 'MAGNET') {
          eg.fillStyle(0x00e5ff, 0.3);
          eg.fillCircle(item.x, item.y, item.radius + 5 + pulse);
          eg.fillStyle(0x00e5ff, 1);
          eg.fillRoundedRect(item.x - 12, item.y - 12, 24, 24, 6);
          eg.fillStyle(0xff2a85, 1);
          eg.fillRect(item.x - 12, item.y - 12, 24, 7);
        }
      }

      // 9. Obstáculos
      for (const obs of this.obstacles) {
        if (obs.kind === 'BARRIER') {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.fillStyle(0x090d16, 0.75);
          eg.fillRect(obs.x + 6, obs.y + 10, obs.w - 12, 10);
          eg.fillRect(obs.x + 6, obs.y + 28, obs.w - 12, 10);
        } else if (obs.kind === 'HIGH_DRONE') {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 8, 10);
          const rotorW = 14 + Math.sin(this.animTime * 28) * 6;
          eg.fillStyle(0x38bdf8, 1);
          eg.fillRect(obs.x + 14 - rotorW / 2, obs.y, rotorW, 4);
          eg.fillRect(obs.x + obs.w - 14 - rotorW / 2, obs.y, rotorW, 4);
          eg.fillStyle(0xfef08a, 1);
          eg.fillCircle(obs.x + 18, obs.y + 19, 5);
        } else if (obs.kind === 'SPIKE_TRIO') {
          const spikeW = obs.w / 3;
          for (let s = 0; s < 3; s++) {
            const sx = obs.x + s * spikeW;
            eg.fillStyle(obs.color, 1);
            eg.fillTriangle(sx, obs.y + obs.h, sx + spikeW / 2, obs.y, sx + spikeW, obs.y + obs.h);
            eg.fillStyle(obs.accent, 0.75);
            eg.fillTriangle(sx + 5, obs.y + obs.h, sx + spikeW / 2, obs.y + 8, sx + spikeW / 2, obs.y + obs.h);
          }
        } else if (obs.kind === 'SAW_BLADE') {
          const cx = obs.x + obs.w / 2;
          const cy = obs.y + obs.h / 2;
          const r = obs.w / 2;
          eg.fillStyle(obs.color, 1);
          eg.fillCircle(cx, cy, r - 4);
          eg.fillStyle(obs.accent, 1);
          for (let t = 0; t < 6; t++) {
            const ang = this.animTime * 9 + (t * Math.PI) / 3;
            eg.fillCircle(cx + Math.cos(ang) * (r - 3), cy + Math.sin(ang) * (r - 3), 5);
          }
          eg.fillStyle(0x090d16, 1);
          eg.fillCircle(cx, cy, 8);
        } else {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.lineStyle(2, 0xe0f2fe, 0.8);
          eg.strokeRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
        }
      }

      // 10. Jugador
      const p = this.player;
      const floorY = this.getCurrentFloorY();
      const showPlayer =
        this.invulnFlashTimer <= 0 || Math.floor(this.invulnFlashTimer * 18) % 2 === 0;

      if (showPlayer) {
        const bodyColor = this.doubleScoreTimer > 0 ? 0xe879f9 : theme.accent;
        if (p.state === 'SLIDING') {
          eg.fillStyle(bodyColor, 1);
          eg.fillRoundedRect(p.x, floorY - 32, 54, 32, 8);
          eg.fillStyle(0xfbbf24, 1);
          eg.fillRect(p.x + 36, floorY - 24, 14, 7);
        } else {
          eg.fillStyle(bodyColor, 1);
          eg.fillRoundedRect(p.x, p.y, 46, 64, 10);
          eg.fillStyle(0x091326, 1);
          eg.fillRoundedRect(p.x + 6, p.y + 6, 34, 52, 6);
          eg.fillStyle(0xfbbf24, 1);
          eg.fillRect(p.x + 26, p.y + 14, 14, 8);
        }

        if (this.hasShield) {
          eg.lineStyle(3, 0x22c55e, 0.85);
          if (p.state === 'SLIDING') {
            eg.strokeRoundedRect(p.x - 5, floorY - 37, 64, 40, 12);
          } else {
            eg.strokeRoundedRect(p.x - 6, p.y - 6, 58, 76, 14);
          }
        }
      }

      // 11. Partículas
      for (const pt of this.particles) {
        eg.fillStyle(pt.color, Math.max(0, pt.life / pt.maxLife));
        eg.fillCircle(pt.x, pt.y, pt.size);
      }

      // 12. Destello al subir de nivel
      if (this.levelFlashAlpha > 0) {
        eg.fillStyle(0xffffff, this.levelFlashAlpha * 0.35);
        eg.fillRect(0, 0, width, height);
      }

      // 13. Hitboxes de depuración (Tecla H)
      if (this.debugHitboxes) {
        dg.lineStyle(2, 0x22c55e, 1);
        dg.strokeRectShape(p.hitbox);

        dg.lineStyle(2, 0xef4444, 1);
        for (const obs of this.obstacles) {
          dg.strokeRectShape(obs.hitbox);
        }

        dg.lineStyle(2, 0xfacc15, 1);
        for (const item of this.collectibles) {
          dg.strokeRectShape(item.hitbox);
        }
      }
    }

    drawSkylineLayer(g, buildings, bodyColor, windowColor, drawNeonEdges) {
      for (const b of buildings) {
        const topY = LANE_Y.STREET - b.h;
        g.fillStyle(bodyColor, 0.92);
        g.fillRect(b.x, topY, b.w, b.h);

        if (drawNeonEdges) {
          g.lineStyle(1, windowColor, 0.35);
          g.strokeRect(b.x, topY, b.w, b.h);
          if (b.hasAntenna) {
            g.lineBetween(b.x + b.w / 2, topY, b.x + b.w / 2, topY - 22);
            g.fillStyle(0xff2a85, 0.85);
            g.fillCircle(b.x + b.w / 2, topY - 24, 3);
          }
        }

        g.fillStyle(windowColor, drawNeonEdges ? 0.3 : 0.16);
        for (let r = 0; r < b.windowRows; r++) {
          for (let c = 0; c < b.windowCols; c++) {
            if ((r + c + Math.floor(b.w)) % 3 === 0) {
              g.fillRect(b.x + 10 + c * 18, topY + 12 + r * 24, 8, 12);
            }
          }
        }
      }
    }
  }

  // ==========================================================================
  // 6. CONEXIÓN DE BOTONES DE NAVEGACIÓN E INICIO DE PHASER 3
  // ==========================================================================
  function setupNavigationButtons() {
    if (DOM.soundToggleBtn) {
      DOM.soundToggleBtn.addEventListener('click', toggleSoundState);
    }

    if (DOM.menuBtn) {
      DOM.menuBtn.addEventListener('click', () => {
        focusGameStage();
        if (!gameInstance) return;
        if (DOM.pauseBtn) DOM.pauseBtn.textContent = 'Pausar';
        gameInstance.scene.stop('RunnerScene');
        gameInstance.scene.start('MenuScene');
      });
    }

    if (DOM.pauseBtn) {
      DOM.pauseBtn.addEventListener('click', () => {
        focusGameStage();
        if (!gameInstance) return;
        const runner = gameInstance.scene.getScene('RunnerScene');
        if (runner && runner.scene.isActive()) {
          runner.togglePause();
        } else {
          showToast('Inicia la partida primero para poder pausar.');
        }
      });
    }

    if (DOM.restartBtn) {
      DOM.restartBtn.addEventListener('click', () => {
        SoundFX.unlock();
        focusGameStage();
        if (!gameInstance) return;
        if (DOM.pauseBtn) DOM.pauseBtn.textContent = 'Pausar';
        gameInstance.scene.stop('MenuScene');
        gameInstance.scene.start('RunnerScene');
      });
    }
  }

  function showEngineErrorFallback(reason) {
    updateHudDisplays('ERROR');
    if (DOM.phaserContainer && !DOM.phaserContainer.querySelector('.fallback-banner')) {
      const box = document.createElement('div');
      box.className = 'fallback-banner';
      box.textContent = `No se pudo iniciar el juego: ${reason}`;
      DOM.phaserContainer.appendChild(box);
    }
  }

  function startPhaserGame() {
    if (gameInstance) return true;
    if (typeof window.Phaser === 'undefined') {
      return false;
    }

    try {
      gameInstance = new Phaser.Game({
        type: Phaser.AUTO,
        parent: 'phaser-game',
        width: GAME_CONFIG.WIDTH,
        height: GAME_CONFIG.HEIGHT,
        backgroundColor: '#060b16',
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH
        },
        scene: [MenuScene, RunnerScene]
      });
      focusGameStage();
      return true;
    } catch (err) {
      showEngineErrorFallback(err && err.message ? err.message : 'Error al inicializar Phaser 3.');
      return true;
    }
  }

  function initApp() {
    AppState.highScore = Number(safeStorageGet(STORAGE_KEYS.HIGH_SCORE, 0)) || 0;
    const savedSound = safeStorageGet(STORAGE_KEYS.SOUND, '1');
    AppState.soundEnabled = savedSound !== '0';
    if (DOM.soundToggleBtn) {
      const label = DOM.soundToggleBtn.querySelector('.btn-label');
      if (label) {
        label.textContent = AppState.soundEnabled ? 'Sonido: ON' : 'Sonido: OFF';
      } else {
        DOM.soundToggleBtn.textContent = AppState.soundEnabled ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
      }
    }

    updateHudDisplays('MENÚ');

    setupProtectionAndGlobalKeyboard();
    setupThemeSelector();
    setupLogoAnimation();
    setupShareButton();
    setupGamepadDetection();
    setupMobileVirtualControls();
    setupNavigationButtons();

    if (!startPhaserGame()) {
      let attempts = 0;
      const retryTimer = setInterval(() => {
        attempts += 1;
        if (startPhaserGame()) {
          clearInterval(retryTimer);
        } else if (attempts >= 20) {
          clearInterval(retryTimer);
          showEngineErrorFallback('No se pudo cargar Phaser 3 desde el CDN. Verifica tu conexión o recarga la página.');
        }
      }, 150);
    }
  }

  window.addEventListener('error', (event) => {
    if (!gameInstance && DOM.phaserContainer) {
      showEngineErrorFallback(event && event.message ? event.message : 'Error de ejecución en la página.');
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
