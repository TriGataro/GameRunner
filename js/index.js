/**
 * ============================================================================
 * NEON RUNNER — ENDLESS RUNNER EN PHASER 3
 * Autor: Trigataro (https://trigataro.github.io/PersonalProyects/)
 * ============================================================================
 */

(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTES DE CONFIGURACIÓN Y ALMACENAMIENTO
  // ==========================================================================
  const STORAGE_KEYS = {
    HIGH_SCORE: 'trigataro_neon_runner_highscore_v1',
    THEME: 'trigataro_neon_runner_theme_v1',
    SOUND: 'trigataro_neon_runner_sound_v1'
  };

  const GAME_CONFIG = {
    WIDTH: 960,
    HEIGHT: 540,
    GROUND_Y: 465,
    GRAVITY: 2250,
    JUMP_FORCE_PRIMARY: -790,
    JUMP_FORCE_DOUBLE: -690,
    BASE_SPEED: 430,
    MAX_SPEED: 940
  };

  const AppState = {
    score: 0,
    coins: 0,
    highScore: 0,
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
    joystickBase: document.getElementById('virtualJoystickBase'),
    joystickStick: document.getElementById('virtualJoystickStick'),
    vBtnJump: document.getElementById('vBtnJump'),
    vBtnSlide: document.getElementById('vBtnSlide')
  };

  let gameInstance = null;
  let toastTimeout = null;

  // ==========================================================================
  // 2. MOTOR DE AUDIO ARCADE (WEB AUDIO API SIN ARCHIVOS EXTERNOS)
  // ==========================================================================
  const SoundFX = (() => {
    let ctx = null;
    let bgmTimer = null;
    let stepIndex = 0;
    let isBgmRunning = false;

    // Línea de bajo synthwave en La menor (A1 - A2 - C2 - D2 - E2 - G2)
    const BASS_NOTES = [
      110.0, 220.0, 110.0, 220.0,
      130.81, 261.63, 130.81, 261.63,
      146.83, 293.66, 164.81, 329.63,
      196.0, 164.81, 146.83, 130.81
    ];

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          ctx = new AudioCtx();
        }
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.12, delay = 0) {
      if (!AppState.soundEnabled) return;
      const audio = ensureContext();
      if (!audio) return;

      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(audio.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      unlock() {
        ensureContext();
      },
      jump(isDouble = false) {
        if (isDouble) {
          playTone(380, 760, 0.16, 'triangle', 0.14);
          playTone(580, 980, 0.14, 'sine', 0.10, 0.05);
        } else {
          playTone(230, 540, 0.15, 'square', 0.09);
        }
      },
      slide() {
        playTone(300, 110, 0.16, 'sawtooth', 0.08);
      },
      coin() {
        playTone(987.77, 987.77, 0.07, 'sine', 0.13, 0);
        playTone(1318.51, 1318.51, 0.18, 'sine', 0.14, 0.065);
      },
      powerup(kind) {
        if (kind === 'SHIELD') {
          playTone(330, 440, 0.12, 'triangle', 0.14, 0);
          playTone(440, 660, 0.14, 'triangle', 0.14, 0.09);
          playTone(660, 880, 0.22, 'sine', 0.15, 0.18);
        } else if (kind === 'DOUBLE_SCORE') {
          playTone(523.25, 659.25, 0.10, 'square', 0.10, 0);
          playTone(659.25, 783.99, 0.10, 'square', 0.10, 0.08);
          playTone(783.99, 1046.5, 0.24, 'square', 0.11, 0.16);
        } else {
          playTone(420, 840, 0.15, 'sine', 0.14, 0);
          playTone(620, 1240, 0.18, 'triangle', 0.12, 0.09);
        }
      },
      shieldBreak() {
        playTone(520, 140, 0.28, 'sawtooth', 0.15);
        playTone(280, 90, 0.25, 'square', 0.11, 0.04);
      },
      crash() {
        playTone(180, 42, 0.42, 'sawtooth', 0.18, 0);
        playTone(120, 35, 0.48, 'square', 0.14, 0.05);
      },
      startMusic() {
        if (isBgmRunning) return;
        isBgmRunning = true;
        stepIndex = 0;

        bgmTimer = window.setInterval(() => {
          if (!AppState.soundEnabled || !gameInstance) return;
          const runner = gameInstance.scene.getScene('RunnerScene');
          if (!runner || !runner.scene.isActive() || runner.isPaused || runner.isGameOver) {
            return;
          }
          const freq = BASS_NOTES[stepIndex % BASS_NOTES.length];
          playTone(freq, freq * 0.98, 0.14, 'triangle', 0.045);
          if (stepIndex % 4 === 0) {
            playTone(75, 36, 0.09, 'sine', 0.07);
          }
          stepIndex += 1;
        }, 175);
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
  // 3. UTILIDADES DE INTERFAZ, SEGURIDAD Y LOCALSTORAGE
  // ==========================================================================

  function showToast(text, duration = 2400) {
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
      const value = window.localStorage.getItem(key);
      return value !== null ? value : fallback;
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
        const keepInMemory = window.confirm(
          'No se pudo guardar en el almacenamiento local del navegador (localStorage).\n\n' +
          '¿Deseas continuar jugando guardando el récord temporalmente en esta sesión? ' +
          '(Pulsa "Cancelar" para reintentar guardar más tarde).'
        );
        if (keepInMemory) {
          AppState.sessionOnlyStorage = true;
          showToast('Modo sesión activado: el récord se mantendrá mientras no cierres la pestaña.');
        } else {
          AppState.storagePromptAsked = false;
        }
      }
      return false;
    }
  }

  function updateHudDisplays(stateLabel) {
    if (DOM.scoreDisplay) {
      DOM.scoreDisplay.textContent = String(Math.floor(AppState.score)).padStart(5, '0');
    }
    if (DOM.coinsDisplay) {
      DOM.coinsDisplay.textContent = String(Math.floor(AppState.coins)).padStart(3, '0');
    }
    if (DOM.highScoreDisplay) {
      DOM.highScoreDisplay.textContent = String(Math.floor(AppState.highScore)).padStart(5, '0');
    }
    if (stateLabel && DOM.playerStateDisplay) {
      DOM.playerStateDisplay.textContent = stateLabel;
    }
  }

  function focusGameStage() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    if (DOM.phaserContainer) {
      DOM.phaserContainer.focus({ preventScroll: true });
    }
  }

  function toggleSoundState() {
    AppState.soundEnabled = !AppState.soundEnabled;
    safeStorageSet(STORAGE_KEYS.SOUND, AppState.soundEnabled ? '1' : '0');
    if (DOM.soundToggleBtn) {
      DOM.soundToggleBtn.textContent = AppState.soundEnabled ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
    }
    if (AppState.soundEnabled) {
      SoundFX.unlock();
      SoundFX.coin();
      showToast('Sonido activado');
    } else {
      showToast('Sonido silenciado');
    }
    focusGameStage();
  }

  function setupProtectionAndGlobalKeyboard() {
    ['selectstart', 'copy', 'cut', 'paste', 'contextmenu'].forEach((evtName) => {
      document.addEventListener(evtName, (e) => {
        e.preventDefault();
      });
    });

    window.addEventListener(
      'keydown',
      (e) => {
        SoundFX.unlock();

        if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'a'].includes(e.key.toLowerCase())) {
          e.preventDefault();
          return;
        }

        const code = e.code;
        const key = (e.key || '').toLowerCase();

        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
          e.preventDefault();
        }

        const isUp = code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'arrowup';
        const isDown = code === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'arrowdown';
        const isLeft = code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'arrowleft';
        const isRight = code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'arrowright';
        const isSpace = code === 'Space' || key === ' ';
        const isEnter = code === 'Enter' || key === 'enter';
        const isPause = code === 'KeyP' || key === 'p';
        const isHitbox = code === 'KeyH' || key === 'h';
        const isMute = code === 'KeyM' || key === 'm';

        if (isLeft) AppState.keyboardInput.left = true;
        if (isRight) AppState.keyboardInput.right = true;
        if (isDown) AppState.keyboardInput.down = true;

        if ((isUp || isSpace) && !e.repeat) {
          AppState.keyboardInput.up = true;
          AppState.keyboardInput.jumpPressed = true;

          if (gameInstance && gameInstance.scene.isActive('MenuScene')) {
            gameInstance.scene.start('RunnerScene');
            return;
          }

          if (gameInstance && gameInstance.scene.isActive('RunnerScene')) {
            const runner = gameInstance.scene.getScene('RunnerScene');
            if (runner && runner.isGameOver) {
              runner.scene.restart();
              return;
            }
          }
        }

        if (isEnter && !e.repeat && gameInstance) {
          if (gameInstance.scene.isActive('MenuScene')) {
            gameInstance.scene.start('RunnerScene');
            return;
          }
          const runner = gameInstance.scene.getScene('RunnerScene');
          if (runner && runner.isGameOver) {
            runner.scene.restart();
            return;
          }
        }

        if (isPause && !e.repeat && gameInstance) {
          const runner = gameInstance.scene.getScene('RunnerScene');
          if (runner && runner.scene.isActive()) {
            runner.togglePause();
          }
        }

        if (isHitbox && !e.repeat && gameInstance) {
          const runner = gameInstance.scene.getScene('RunnerScene');
          if (runner && runner.scene.isActive()) {
            runner.toggleDebugHitboxes();
          }
        }

        if (isMute && !e.repeat) {
          toggleSoundState();
        }
      },
      { passive: false }
    );

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      const key = (e.key || '').toLowerCase();

      if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'arrowleft') {
        AppState.keyboardInput.left = false;
      }
      if (code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'arrowright') {
        AppState.keyboardInput.right = false;
      }
      if (code === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'arrowdown') {
        AppState.keyboardInput.down = false;
      }
      if (
        code === 'ArrowUp' ||
        code === 'KeyW' ||
        code === 'Space' ||
        key === 'w' ||
        key === 'arrowup' ||
        key === ' '
      ) {
        AppState.keyboardInput.up = false;
      }
    });

    window.addEventListener('blur', () => {
      AppState.keyboardInput.left = false;
      AppState.keyboardInput.right = false;
      AppState.keyboardInput.up = false;
      AppState.keyboardInput.down = false;
      AppState.keyboardInput.jumpPressed = false;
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
        showToast(`Tema aplicado: ${e.target.options[e.target.selectedIndex].text}`);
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
      focusGameStage();
      const shareData = {
        title: 'Neon Runner — Endless Runner por Trigataro',
        text: `¡Llevo ${Math.floor(AppState.highScore)} puntos y ${AppState.coins} monedas en Neon Runner! ¿Puedes superar mi récord?`,
        url: window.location.href
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (_) {
          return;
        }
      }

      const fallbackText = `${shareData.text} ${shareData.url}`;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(fallbackText);
          showToast('¡Enlace y récord copiados al portapapeles!');
        } else {
          showToast(`Comparte tu récord: ${Math.floor(AppState.highScore)} pts`);
        }
      } catch (_) {
        showToast(`Tu récord actual es de ${Math.floor(AppState.highScore)} puntos.`);
      }
    });
  }

  // ==========================================================================
  // 4. DETECCIÓN DE MANDO FÍSICO (GAMEPAD) Y CONTROLES VIRTUALES MÓVILES
  // ==========================================================================

  function updateGamepadStatus(connected, name = '') {
    AppState.gamepadConnected = connected;
    AppState.gamepadName = name;
    if (!DOM.gamepadBadge) return;

    if (connected) {
      const shortName = name.length > 22 ? `${name.slice(0, 22)}...` : name || 'Mando USB/BT';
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

  function setupMobileVirtualControls() {
    if (DOM.joystickBase && DOM.joystickStick) {
      let activeTouchId = null;
      const maxRadius = 28;

      const resetJoystick = () => {
        activeTouchId = null;
        DOM.joystickStick.style.transform = 'translate(0px, 0px)';
        AppState.virtualInput.left = false;
        AppState.virtualInput.right = false;
        AppState.virtualInput.up = false;
        AppState.virtualInput.down = false;
      };

      const handleJoystickMove = (clientX, clientY) => {
        const rect = DOM.joystickBase.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const dist = Math.hypot(dx, dy);

        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }

        DOM.joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;

        AppState.virtualInput.left = dx < -10;
        AppState.virtualInput.right = dx > 10;
        AppState.virtualInput.down = dy > 12;

        if (dy < -14 && !AppState.virtualInput.up) {
          AppState.virtualInput.up = true;
          AppState.virtualInput.jumpPressed = true;
        } else if (dy >= -14) {
          AppState.virtualInput.up = false;
        }
      };

      DOM.joystickBase.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          SoundFX.unlock();
          const touch = e.changedTouches[0];
          activeTouchId = touch.identifier;
          handleJoystickMove(touch.clientX, touch.clientY);
        },
        { passive: false }
      );

      DOM.joystickBase.addEventListener(
        'touchmove',
        (e) => {
          e.preventDefault();
          for (const touch of e.changedTouches) {
            if (touch.identifier === activeTouchId) {
              handleJoystickMove(touch.clientX, touch.clientY);
              break;
            }
          }
        },
        { passive: false }
      );

      DOM.joystickBase.addEventListener('touchend', (e) => {
        for (const touch of e.changedTouches) {
          if (touch.identifier === activeTouchId) {
            resetJoystick();
            break;
          }
        }
      });

      DOM.joystickBase.addEventListener('touchcancel', resetJoystick);
    }

    if (DOM.vBtnJump) {
      const triggerJump = (e) => {
        e.preventDefault();
        SoundFX.unlock();
        AppState.virtualInput.jumpPressed = true;
      };
      DOM.vBtnJump.addEventListener('touchstart', triggerJump, { passive: false });
      DOM.vBtnJump.addEventListener('mousedown', triggerJump);
    }

    if (DOM.vBtnSlide) {
      const startSlide = (e) => {
        e.preventDefault();
        SoundFX.unlock();
        AppState.virtualInput.down = true;
      };
      const endSlide = (e) => {
        e.preventDefault();
        AppState.virtualInput.down = false;
      };

      DOM.vBtnSlide.addEventListener('touchstart', startSlide, { passive: false });
      DOM.vBtnSlide.addEventListener('touchend', endSlide, { passive: false });
      DOM.vBtnSlide.addEventListener('touchcancel', endSlide);
      DOM.vBtnSlide.addEventListener('mousedown', startSlide);
      DOM.vBtnSlide.addEventListener('mouseup', endSlide);
      DOM.vBtnSlide.addEventListener('mouseleave', endSlide);
    }
  }

  // ==========================================================================
  // 5. ESCENAS DE PHASER 3 (FONDO PARALLAX, OBSTÁCULOS VARIADOS, MONEDAS Y PREMIOS)
  // ==========================================================================

  class MenuScene extends Phaser.Scene {
    constructor() {
      super({ key: 'MenuScene' });
    }

    create() {
      const { width, height } = this.scale;
      updateHudDisplays('MENÚ');
      focusGameStage();

      const bg = this.add.graphics();
      bg.fillGradientStyle(0x050816, 0x090d26, 0x160d33, 0x0b1d3a, 1);
      bg.fillRect(0, 0, width, height);

      // Luna synthwave decorativa
      bg.fillStyle(0xff2a85, 0.22);
      bg.fillCircle(width / 2, 235, 130);
      bg.fillStyle(0xfbbf24, 0.25);
      bg.fillCircle(width / 2, 235, 95);

      // Silueta de ciudad en menú
      bg.fillStyle(0x0b132b, 0.9);
      const buildings = [
        [20, 270, 75, 195],
        [105, 220, 65, 245],
        [185, 290, 90, 175],
        [680, 240, 80, 225],
        [775, 200, 70, 265],
        [860, 265, 85, 200]
      ];
      buildings.forEach(([bx, by, bw, bh]) => {
        bg.fillRect(bx, by, bw, bh);
      });

      bg.lineStyle(3, 0x00e5ff, 0.7);
      bg.lineBetween(0, GAME_CONFIG.GROUND_Y, width, GAME_CONFIG.GROUND_Y);

      this.add
        .text(width / 2, 105, 'NEON RUNNER', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '56px',
          fontStyle: 'bold',
          color: '#00e5ff'
        })
        .setOrigin(0.5);

      this.add
        .text(
          width / 2,
          168,
          'Esquiva láseres y sierras, recoge monedas y activa súper premios',
          {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: '19px',
            color: '#e2e8f0'
          }
        )
        .setOrigin(0.5);

      this.add
        .text(
          width / 2,
          216,
          `Récord actual: ${Math.floor(AppState.highScore)} puntos`,
          {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fbbf24'
          }
        )
        .setOrigin(0.5);

      const btnBg = this.add
        .rectangle(width / 2, 320, 290, 64, 0x00e5ff, 1)
        .setInteractive({ useHandCursor: true });

      const btnText = this.add
        .text(width / 2, 320, 'JUGAR AHORA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#06101d'
        })
        .setOrigin(0.5);

      btnBg.on('pointerover', () => btnBg.setFillStyle(0x38bdf8));
      btnBg.on('pointerout', () => btnBg.setFillStyle(0x00e5ff));
      btnBg.on('pointerdown', () => {
        SoundFX.unlock();
        focusGameStage();
        this.scene.start('RunnerScene');
      });

      this.tweens.add({
        targets: [btnBg, btnText],
        scaleX: 1.04,
        scaleY: 1.04,
        duration: 700,
        yoyo: true,
        repeat: -1
      });
    }
  }

  class RunnerScene extends Phaser.Scene {
    constructor() {
      super({ key: 'RunnerScene' });
    }

    init() {
      AppState.score = 0;
      AppState.coins = 0;
      AppState.keyboardInput.jumpPressed = false;
      AppState.virtualInput.jumpPressed = false;

      this.worldSpeed = GAME_CONFIG.BASE_SPEED;
      this.isPaused = false;
      this.isGameOver = false;
      this.spawnTimer = 0.85;
      this.collectibleTimer = 0.55;
      this.gridOffset = 0;
      this.animTime = 0;
      this.gamepadJumpLock = false;
      this.debugHitboxes = false;

      // Poderes / Premios activos
      this.hasShield = false;
      this.doubleScoreTimer = 0;
      this.magnetTimer = 0;
      this.invulnFlashTimer = 0;
      this.wasSlidingLastFrame = false;
    }

    create() {
      const { width, height } = this.scale;
      focusGameStage();
      SoundFX.unlock();
      SoundFX.startMusic();

      this.bgGraphics = this.add.graphics();
      this.entityGraphics = this.add.graphics();
      this.debugGraphics = this.add.graphics();

      // Inicializar estrellas, nubes neon y edificios parallax
      this.stars = Array.from({ length: 42 }, () => ({
        x: Math.random() * width,
        y: 25 + Math.random() * 230,
        size: 1.2 + Math.random() * 2.2,
        speedFactor: 0.06 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2
      }));

      this.farBuildings = this.generateSkyline(16, 130, 240, 0x0d1833, 0x1e293b);
      this.nearBuildings = this.generateSkyline(12, 85, 175, 0x132244, 0x00e5ff);

      this.player = {
        x: 150,
        y: GAME_CONFIG.GROUND_Y - 64,
        baseX: 150,
        minX: 80,
        maxX: 350,
        vy: 0,
        jumpsUsed: 0,
        maxJumps: 2,
        state: 'RUNNING',
        hitbox: new Phaser.Geom.Rectangle(158, GAME_CONFIG.GROUND_Y - 60, 30, 58)
      };

      this.obstacles = [];
      this.collectibles = [];
      this.particles = [];
      this.floatingTexts = [];

      this.input.on('pointerdown', () => {
        SoundFX.unlock();
        focusGameStage();
      });

      this.overlayContainer = this.add.container(width / 2, height / 2).setVisible(false);
      const overlayBg = this.add.rectangle(0, 0, 500, 260, 0x090f1d, 0.93);
      overlayBg.setStrokeStyle(2, 0x00e5ff);

      this.overlayTitle = this.add
        .text(0, -72, 'JUEGO EN PAUSA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '32px',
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
        .rectangle(-95, 65, 170, 48, 0x00e5ff)
        .setInteractive({ useHandCursor: true });
      this.resumeBtnText = this.add
        .text(-95, 65, 'REANUDAR', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#06101d'
        })
        .setOrigin(0.5);

      const restartCanvasBtnBg = this.add
        .rectangle(95, 65, 170, 48, 0xff2a85)
        .setInteractive({ useHandCursor: true });
      const restartCanvasBtnText = this.add
        .text(95, 65, 'REINICIAR', {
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

    generateSkyline(count, minH, maxH, bodyColor, windowColor) {
      const list = [];
      let cursorX = 0;
      for (let i = 0; i < count; i++) {
        const w = 65 + Math.floor(Math.random() * 65);
        const h = minH + Math.floor(Math.random() * (maxH - minH));
        list.push({
          x: cursorX,
          w,
          h,
          bodyColor,
          windowColor,
          hasAntenna: Math.random() > 0.55,
          windowRows: Math.max(2, Math.floor(h / 28)),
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

    syncPlayerHitbox() {
      const p = this.player;
      if (p.state === 'SLIDING') {
        p.hitbox.setTo(p.x + 4, GAME_CONFIG.GROUND_Y - 30, 46, 28);
      } else if (p.state === 'JUMPING') {
        p.hitbox.setTo(p.x + 8, p.y + 8, 30, 46);
      } else {
        p.hitbox.setTo(p.x + 8, p.y + 4, 30, 58);
      }
    }

    /**
     * Genera obstáculos con múltiples formas, tamaños y colores vibrantes:
     * 1. BARRIER (Barrera ámbar vertical)
     * 2. HIGH_DRONE (Dron magenta con hélices para pasar agachado)
     * 3. SPIKE_TRIO (Triángulos de pinchos carmesí en el suelo)
     * 4. SAW_BLADE (Sierra circular giratoria naranja neón)
     * 5. LASER_GATE (Portal láser púrpura/cian elevado)
     * 6. DOUBLE_BLOCK (Bloque pesado azul eléctrico)
     */
    spawnObstacle() {
      const spawnX = GAME_CONFIG.WIDTH + 60;
      const types = [
        'BARRIER',
        'HIGH_DRONE',
        'SPIKE_TRIO',
        'SAW_BLADE',
        'LASER_GATE',
        'DOUBLE_BLOCK'
      ];
      const kind = types[Math.floor(Math.random() * types.length)];

      if (kind === 'BARRIER') {
        const w = 34;
        const h = 56;
        const y = GAME_CONFIG.GROUND_Y - h;
        this.obstacles.push({
          kind,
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
        const h = 34;
        const y = GAME_CONFIG.GROUND_Y - 78;
        this.obstacles.push({
          kind,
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
        const w = 72;
        const h = 38;
        const y = GAME_CONFIG.GROUND_Y - h;
        this.obstacles.push({
          kind,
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
        const size = 52;
        const y = GAME_CONFIG.GROUND_Y - size;
        this.obstacles.push({
          kind,
          x: spawnX,
          y,
          w: size,
          h: size,
          color: 0xf97316,
          accent: 0xfde047,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 9, y + 9, size - 18, size - 18)
        });
      } else if (kind === 'LASER_GATE') {
        const w = 32;
        const h = 92;
        const y = GAME_CONFIG.GROUND_Y - 134;
        this.obstacles.push({
          kind,
          x: spawnX,
          y,
          w,
          h,
          color: 0xa855f7,
          accent: 0xe879f9,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, y + 4, w - 12, h - 8)
        });
      } else {
        const w = 66;
        const h = 44;
        const y = GAME_CONFIG.GROUND_Y - h;
        this.obstacles.push({
          kind: 'DOUBLE_BLOCK',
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

    /**
     * Genera filas de monedas doradas o premios especiales (Escudo, X2 Puntos, Imán).
     */
    spawnCollectibles() {
      const spawnX = GAME_CONFIG.WIDTH + 50;
      const roll = Math.random();

      if (roll < 0.74) {
        // Fila o arco de 3 a 5 monedas
        const count = 3 + Math.floor(Math.random() * 3);
        const arcHeight = Math.random() > 0.45 ? 115 : 42;
        for (let i = 0; i < count; i++) {
          const cx = spawnX + i * 38;
          const arcOffset = arcHeight > 60 ? Math.sin((i / (count - 1)) * Math.PI) * 55 : 0;
          const cy = GAME_CONFIG.GROUND_Y - arcHeight - arcOffset;
          this.collectibles.push({
            kind: 'COIN',
            x: cx,
            y: cy,
            radius: 12,
            color: 0xfacc15,
            hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
          });
        }
      } else {
        // Premio especial (Power-up)
        const prizeTypes = ['SHIELD', 'DOUBLE_SCORE', 'MAGNET'];
        const prize = prizeTypes[Math.floor(Math.random() * prizeTypes.length)];
        const colors = {
          SHIELD: 0x22c55e,
          DOUBLE_SCORE: 0xe879f9,
          MAGNET: 0x00e5ff
        };
        const cy = GAME_CONFIG.GROUND_Y - (Math.random() > 0.5 ? 125 : 52);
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

      // 1. Colisión con monedas y premios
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
            SoundFX.powerup('SHIELD');
            this.spawnBurstParticles(item.x, item.y, 0x22c55e, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡ESCUDO ACTIVO!', '#4ade80');
            showToast('¡Premio: Escudo de energía activado!');
          } else if (item.kind === 'DOUBLE_SCORE') {
            this.doubleScoreTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup('DOUBLE_SCORE');
            this.spawnBurstParticles(item.x, item.y, 0xe879f9, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡PUNTOS X2 (10s)!', '#f0abfc');
            showToast('¡Premio: Puntuación Doble durante 10 segundos!');
          } else if (item.kind === 'MAGNET') {
            this.magnetTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup('MAGNET');
            this.spawnBurstParticles(item.x, item.y, 0x00e5ff, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡IMÁN DE MONEDAS!', '#38bdf8');
            showToast('¡Premio: Imán de monedas activado por 10s!');
          }

          this.collectibles.splice(i, 1);
        }
      }

      // 2. Colisión con obstáculos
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
          ? `¡Nuevo récord: ${finalScore} pts · Monedas: ${AppState.coins}!`
          : `Puntos: ${finalScore} · Monedas: ${AppState.coins} · Récord: ${Math.floor(AppState.highScore)}`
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

      const { moveLeft, moveRight, wantSlide } = this.readCombinedInputs();

      this.worldSpeed = Math.min(GAME_CONFIG.MAX_SPEED, this.worldSpeed + dt * 11.5);
      const scoreMult = this.doubleScoreTimer > 0 ? 2 : 1;
      AppState.score += dt * (this.worldSpeed * 0.04) * scoreMult;
      this.gridOffset = (this.gridOffset + this.worldSpeed * dt) % 48;

      // Actualizar edificios parallax
      this.updateSkyline(this.farBuildings, this.worldSpeed * 0.16 * dt, 18);
      this.updateSkyline(this.nearBuildings, this.worldSpeed * 0.36 * dt, 14);

      const p = this.player;
      if (moveLeft) {
        p.x = Math.max(p.minX, p.x - 270 * dt);
      } else if (moveRight) {
        p.x = Math.min(p.maxX, p.x + 270 * dt);
      } else {
        p.x += (p.baseX - p.x) * Math.min(1, dt * 4);
      }

      if (wantSlide && p.y < GAME_CONFIG.GROUND_Y - 64) {
        p.vy += GAME_CONFIG.GRAVITY * 1.45 * dt;
      } else {
        p.vy += GAME_CONFIG.GRAVITY * dt;
      }

      p.y += p.vy * dt;

      if (p.y >= GAME_CONFIG.GROUND_Y - 64) {
        p.y = GAME_CONFIG.GROUND_Y - 64;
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

      // Generación de obstáculos
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnObstacle();
        const interval = Math.max(0.68, 1.52 - this.worldSpeed / 940);
        this.spawnTimer = interval + Math.random() * 0.45;
      }

      // Generación de monedas y premios
      this.collectibleTimer -= dt;
      if (this.collectibleTimer <= 0) {
        this.spawnCollectibles();
        this.collectibleTimer = 1.15 + Math.random() * 0.85;
      }

      // Mover obstáculos
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.x -= this.worldSpeed * dt;
        obs.hitbox.x = obs.x + (obs.w - obs.hitbox.width) / 2;

        if (obs.x + obs.w < -50) {
          this.obstacles.splice(i, 1);
        }
      }

      // Mover monedas y premios (con atracción magnética si el imán está activo)
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const item = this.collectibles[i];
        item.x -= this.worldSpeed * dt;

        if (this.magnetTimer > 0 && item.kind === 'COIN') {
          const targetX = p.x + 24;
          const targetY = p.y + 32;
          const dx = targetX - item.x;
          const dy = targetY - item.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 320 && dist > 1) {
            item.x += (dx / dist) * 520 * dt;
            item.y += (dy / dist) * 520 * dt;
          }
        }

        item.hitbox.x = item.x - item.radius;
        item.hitbox.y = item.y - item.radius;

        if (item.x + item.radius < -40) {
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

      // Estado del HUD con indicadores de premios activos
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
      const eg = this.entityGraphics;
      const dg = this.debugGraphics;

      g.clear();
      eg.clear();
      dg.clear();

      // 1. Cielo degradado synthwave
      g.fillGradientStyle(0x050816, 0x080c24, 0x180f38, 0x0b1c3d, 1);
      g.fillRect(0, 0, width, height);

      // 2. Estrellas parpadeantes
      for (const st of this.stars) {
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.animTime * 2.2 + st.phase));
        g.fillStyle(0xe0f2fe, alpha);
        g.fillCircle(st.x, st.y, st.size);
      }

      // 3. Sol retro neón en el horizonte
      const sunX = width * 0.72;
      const sunY = 230;
      g.fillStyle(0xff2a85, 0.25);
      g.fillCircle(sunX, sunY, 108);
      g.fillStyle(0xfbbf24, 0.32);
      g.fillCircle(sunX, sunY, 82);
      // Franjas horizontales estilo años 80 sobre el sol
      g.fillStyle(0x0e112b, 0.75);
      for (let sy = sunY + 10; sy < sunY + 82; sy += 14) {
        g.fillRect(sunX - 85, sy, 170, 4);
      }

      // 4. Edificios lejanos y cercanos (Parallax)
      this.drawSkylineLayer(g, this.farBuildings, false);
      this.drawSkylineLayer(g, this.nearBuildings, true);

      // 5. Pista de suelo con perspectiva
      g.fillStyle(0x0b1326, 1);
      g.fillRect(0, GAME_CONFIG.GROUND_Y, width, height - GAME_CONFIG.GROUND_Y);

      g.lineStyle(3, this.doubleScoreTimer > 0 ? 0xe879f9 : 0x00e5ff, 1);
      g.lineBetween(0, GAME_CONFIG.GROUND_Y, width, GAME_CONFIG.GROUND_Y);

      g.lineStyle(1, 0x00e5ff, 0.26);
      for (let x = -this.gridOffset; x < width; x += 48) {
        g.lineBetween(x, GAME_CONFIG.GROUND_Y, x - 34, height);
      }
      g.lineBetween(0, GAME_CONFIG.GROUND_Y + 26, width, GAME_CONFIG.GROUND_Y + 26);
      g.lineBetween(0, GAME_CONFIG.GROUND_Y + 52, width, GAME_CONFIG.GROUND_Y + 52);

      // 6. Dibujar monedas y premios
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
          // Rombo / Cristal X2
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

      // 7. Dibujar obstáculos con distintas formas y colores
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
          // Hélices animadas arriba
          const rotorW = 14 + Math.sin(this.animTime * 28) * 6;
          eg.fillStyle(0x38bdf8, 1);
          eg.fillRect(obs.x + 14 - rotorW / 2, obs.y, rotorW, 4);
          eg.fillRect(obs.x + obs.w - 14 - rotorW / 2, obs.y, rotorW, 4);
          // Ojo visor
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
          // Dientes giratorios
          eg.fillStyle(obs.accent, 1);
          for (let t = 0; t < 6; t++) {
            const ang = this.animTime * 9 + (t * Math.PI) / 3;
            eg.fillCircle(cx + Math.cos(ang) * (r - 3), cy + Math.sin(ang) * (r - 3), 5);
          }
          eg.fillStyle(0x090d16, 1);
          eg.fillCircle(cx, cy, 8);
        } else if (obs.kind === 'LASER_GATE') {
          // Emisor superior e inferior + haz láser pulsante
          eg.fillStyle(0x334155, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, 14, 4);
          eg.fillRoundedRect(obs.x, obs.y + obs.h - 14, obs.w, 14, 4);
          const beamAlpha = 0.65 + 0.35 * Math.sin(this.animTime * 18);
          eg.fillStyle(obs.color, beamAlpha);
          eg.fillRect(obs.x + 8, obs.y + 12, obs.w - 16, obs.h - 24);
          eg.fillStyle(0xffffff, 0.85);
          eg.fillRect(obs.x + 13, obs.y + 12, 6, obs.h - 24);
        } else {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.lineStyle(2, 0xe0f2fe, 0.8);
          eg.strokeRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
        }
      }

      // 8. Dibujar jugador (con parpadeo si acaba de usar escudo)
      const p = this.player;
      const showPlayer =
        this.invulnFlashTimer <= 0 || Math.floor(this.invulnFlashTimer * 18) % 2 === 0;

      if (showPlayer) {
        const bodyColor = this.doubleScoreTimer > 0 ? 0xe879f9 : 0x00e5ff;
        if (p.state === 'SLIDING') {
          eg.fillStyle(bodyColor, 1);
          eg.fillRoundedRect(p.x, GAME_CONFIG.GROUND_Y - 32, 54, 32, 8);
          eg.fillStyle(0xfbbf24, 1);
          eg.fillRect(p.x + 36, GAME_CONFIG.GROUND_Y - 24, 14, 7);
        } else {
          eg.fillStyle(bodyColor, 1);
          eg.fillRoundedRect(p.x, p.y, 46, 64, 10);
          eg.fillStyle(0x091326, 1);
          eg.fillRoundedRect(p.x + 6, p.y + 6, 34, 52, 6);
          eg.fillStyle(0xfbbf24, 1);
          eg.fillRect(p.x + 26, p.y + 14, 14, 8);
        }

        // Aura de escudo activo
        if (this.hasShield) {
          eg.lineStyle(3, 0x22c55e, 0.85);
          if (p.state === 'SLIDING') {
            eg.strokeRoundedRect(p.x - 5, GAME_CONFIG.GROUND_Y - 37, 64, 40, 12);
          } else {
            eg.strokeRoundedRect(p.x - 6, p.y - 6, 58, 76, 14);
          }
        }
      }

      // 9. Dibujar partículas de chispas/monedas
      for (const pt of this.particles) {
        eg.fillStyle(pt.color, Math.max(0, pt.life / pt.maxLife));
        eg.fillCircle(pt.x, pt.y, pt.size);
      }

      // 10. Hitboxes de depuración (Tecla H)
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

    drawSkylineLayer(g, buildings, drawNeonEdges) {
      for (const b of buildings) {
        const topY = GAME_CONFIG.GROUND_Y - b.h;
        g.fillStyle(b.bodyColor, 0.92);
        g.fillRect(b.x, topY, b.w, b.h);

        if (drawNeonEdges) {
          g.lineStyle(1, b.windowColor, 0.35);
          g.strokeRect(b.x, topY, b.w, b.h);
          if (b.hasAntenna) {
            g.lineBetween(b.x + b.w / 2, topY, b.x + b.w / 2, topY - 22);
            g.fillStyle(0xff2a85, 0.85);
            g.fillCircle(b.x + b.w / 2, topY - 24, 3);
          }
        }

        // Ventanas iluminadas
        g.fillStyle(b.windowColor, drawNeonEdges ? 0.3 : 0.16);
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
    if (DOM.phaserContainer) {
      DOM.phaserContainer.innerHTML =
        `<div style="padding:24px;text-align:center;color:#f8fafc;">` +
        `<h2 style="color:#ff2a85;margin-bottom:8px;">No se pudo cargar el motor Phaser 3</h2>` +
        `<p style="color:#cbd5e1;font-size:15px;">${reason}</p>` +
        `</div>`;
    }
  }

  function initApp() {
    AppState.highScore = Number(safeStorageGet(STORAGE_KEYS.HIGH_SCORE, 0)) || 0;
    const savedSound = safeStorageGet(STORAGE_KEYS.SOUND, '1');
    AppState.soundEnabled = savedSound !== '0';
    if (DOM.soundToggleBtn) {
      DOM.soundToggleBtn.textContent = AppState.soundEnabled ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
    }

    updateHudDisplays('MENÚ');

    setupProtectionAndGlobalKeyboard();
    setupThemeSelector();
    setupLogoAnimation();
    setupShareButton();
    setupGamepadDetection();
    setupMobileVirtualControls();
    setupNavigationButtons();

    if (typeof window.Phaser === 'undefined') {
      showEngineErrorFallback(
        'Verifica tu conexión a internet para descargar Phaser 3 desde el CDN y recarga la página.'
      );
      return;
    }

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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
