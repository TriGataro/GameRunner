(() => {
  'use strict';

  const STORAGE_KEYS = {
    HIGH_SCORE: 'trigataro_neon_runner_highscore_p4',
    THEME: 'trigataro_neon_runner_theme_p4',
    SOUND: 'trigataro_neon_runner_sound_p4'
  };

  // Coordenadas verticales de los dos planos de juego
  const LANE_Y = {
    UPPER: 318,        // Plataforma flotante accesible con salto / doble salto / trampolín
    STREET: 490        // Pista principal de calle
  };

  const GAME_CONFIG = {
    WIDTH: 1120,
    HEIGHT: 720,
    GRAVITY: 2300,
    JUMP_FORCE_PRIMARY: -810,
    JUMP_FORCE_DOUBLE: -700,
    TRAMPOLINE_FORCE: -1020, // Impulso alto controlado para no sobrepasar el techo (y >= 46)
    BASE_SPEED: 440,
    MAX_SPEED: 980,
    POINTS_PER_LEVEL: 900,
    STARTING_LIVES: 3
  };

  const SPAWN_SPACING = {
    OBSTACLE_GAP: 225,
    OBSTACLE_WIDTH: 78,
    TRAMPOLINE_CLEARANCE: 130,
    COLLECTIBLE_CLEARANCE: 175
  };

  const CYBER_CITY_THEME = {
    name: 'Retrowave Neon',
    skyTop: 0x090218,
    skyMid: 0x1e0836,
    skyBottom: 0x4c1059,
    sunTop: 0xffd166,
    sunMid: 0xff4d6d,
    sunBottom: 0xb5179e,
    farBuilding: 0x120726,
    nearBuilding: 0x1b0b3b,
    accent: 0x00f5ff,
    secondary: 0xff2a85,
    tertiary: 0xfbbf24,
    streetFill: 0x090414
  };

  const AppState = {
    score: 0,
    coins: 0,
    lives: GAME_CONFIG.STARTING_LIVES,
    highScore: 0,
    level: 1,
    currentZone: 'CALLE',
    soundEnabled: true,
    sessionOnlyStorage: false,
    storagePromptAsked: false,
    gamepadConnected: false,
    gamepadName: '',
    keyboardInput: {
      up: false,
      down: false,
      jumpPressed: false
    },
    virtualInput: {
      down: false,
      jumpPressed: false
    }
  };

  const DOM = {
    phaserContainer: document.getElementById('phaser-game'),
    levelDisplay: document.getElementById('levelDisplay'),
    scoreDisplay: document.getElementById('scoreDisplay'),
    coinsDisplay: document.getElementById('coinsDisplay'),
    livesDisplay: document.getElementById('livesDisplay'),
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
    vBtnJump: document.getElementById('vBtnJump'),
    vBtnSlide: document.getElementById('vBtnSlide')
  };

  window.NeonRunnerConfig = {
    STORAGE_KEYS,
    LANE_Y,
    GAME_CONFIG,
    SPAWN_SPACING,
    CYBER_CITY_THEME,
    AppState,
    DOM
  };
})();
