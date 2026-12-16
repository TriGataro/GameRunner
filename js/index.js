/**
 * ============================================================================
 * NEON RUNNER — ENDLESS RUNNER EN PHASER 4
 * Autor: Trigataro (https://trigataro.github.io/GameRunner/)
 * Características:
 *  - Motor Phaser 4 con escalado fluido y rotación libre en celulares y tablets.
 *  - Botones táctiles externos (Saltar y Deslizar) sin superponer la pantalla.
 *  - Sonidos sintetizados mejorados con capas armónicas, sub-bajo y ruido filtrado.
 *  - Dos alturas de recorrido: Calle y Nivel Superior (elevado).
 *  - Rampas ascendentes para subir al nivel superior.
 *  - Cambio dinámico de fondo y paleta visual cada vez que sube de nivel.
 * ============================================================================
 */

(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTES DE CONFIGURACIÓN, NIVELES Y ALMACENAMIENTO
  // ==========================================================================
  const {
    STORAGE_KEYS,
    LANE_Y,
    GAME_CONFIG,
    SPAWN_SPACING,
    CYBER_CITY_THEME,
    AppState,
    DOM
  } = window.NeonRunnerConfig;

  let gameInstance = null;
  let toastTimeout = null;
  const SoundFX = window.NeonRunnerCreateAudio(AppState, () => gameInstance);
  // ==========================================================================
  // 3. UTILIDADES DE INTERFAZ, ALMACENAMIENTO Y SEGURIDAD
  // ==========================================================================
  function showToast(text, duration = 2300) {
    if (!DOM.toastMessage) return;
    DOM.toastMessage.textContent = text;
    DOM.toastMessage.title = text;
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
    if (DOM.livesDisplay) {
      DOM.livesDisplay.textContent = `❤️ ×${AppState.lives}`;
      DOM.livesDisplay.setAttribute('aria-label', `Vidas restantes: ${AppState.lives}`);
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
      'Space',
      'KeyW',
      'KeyS'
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
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        AppState.keyboardInput.down = false;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        AppState.keyboardInput.up = false;
      }
    });

    window.addEventListener('blur', () => {
      AppState.keyboardInput.up = false;
      AppState.keyboardInput.down = false;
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
        url: 'https://trigataro.github.io/GameRunner/'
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
        showToast('¡Enlace copiado!');
      } catch (_) {
        showToast('Enlace listo para compartir.');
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
      showToast('Mando conectado.');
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

    const isActivelyPlaying = () => {
      if (!gameInstance || !gameInstance.scene) return false;
      const runner = gameInstance.scene.getScene('RunnerScene');
      return Boolean(runner && runner.scene.isActive() && !runner.isPaused && !runner.isGameOver);
    };

    const syncRotationLayout = () => {
      AppState.virtualInput.down = false;
      if (isActivelyPlaying()) {
        return;
      }
      if (gameInstance && gameInstance.scale) {
        window.requestAnimationFrame(() => {
          if (gameInstance && gameInstance.scale && !isActivelyPlaying()) {
            gameInstance.scale.refresh();
          }
        });
      }
    };

    window.addEventListener('orientationchange', () => {
      setTimeout(syncRotationLayout, 120);
    });

    window.addEventListener('resize', () => {
      syncRotationLayout();
    });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncRotationLayout);
    }
  }

  // ==========================================================================
  // 5. ESCENAS DE PHASER 4 (MENÚ Y JUEGO MULTINIVEL CON RAMPAS)
  // ==========================================================================
  // ==========================================================================
  // 6. CONEXIÓN DE BOTONES DE NAVEGACIÓN E INICIO DE PHASER 4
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
          autoCenter: Phaser.Scale.CENTER_BOTH,
          width: GAME_CONFIG.WIDTH,
          height: GAME_CONFIG.HEIGHT
        },
        scene: window.NeonRunnerCreateScenes({
          AppState,
          DOM,
          STORAGE_KEYS,
          LANE_Y,
          GAME_CONFIG,
          SPAWN_SPACING,
          CYBER_CITY_THEME,
          SoundFX,
          showToast,
          updateHudDisplays,
          focusGameStage,
          safeStorageSet
        })
      });
      window.requestAnimationFrame(() => {
        if (gameInstance && gameInstance.scale) {
          gameInstance.scale.refresh();
        }
      });
      focusGameStage();
      return true;
    } catch (err) {
      showEngineErrorFallback(err && err.message ? err.message : 'Error al inicializar Phaser 4.');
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
    if (AppState.soundEnabled) {
      SoundFX.unlock();
      SoundFX.startMusic();
    }
    setupGamepadDetection();
    setupMobileVirtualControls();
    setupNavigationButtons();

    if (!startPhaserGame()) {
      let attempts = 0;
      const retryTimer = setInterval(() => {
        attempts += 1;
        if (startPhaserGame()) {
          clearInterval(retryTimer);
        } else if (attempts >= 25) {
          clearInterval(retryTimer);
          showEngineErrorFallback('No se pudo cargar Phaser 4 desde el CDN. Verifica tu conexión o recarga la página.');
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
