(() => {
  'use strict';

  const STORAGE_KEYS = {
    HIGH_SCORE: 'trigataro_neon_runner_highscore_p4',
    THEME: 'trigataro_neon_runner_theme_p4',
    SOUND: 'trigataro_neon_runner_sound_p4'
  };

  // Coordenadas verticales de los 3 planos de juego
  const LANE_Y = {
    UPPER: 205,        // Plataforma superior elevada
    STREET: 425,       // Pista principal de calle
    UNDERGROUND: 680   // Pista subterránea
  };

  const GAME_CONFIG = {
    WIDTH: 1120,
    HEIGHT: 720,
    GRAVITY: 2300,
    JUMP_FORCE_PRIMARY: -810,
    JUMP_FORCE_DOUBLE: -700,
    BASE_SPEED: 440,
    MAX_SPEED: 980,
    POINTS_PER_LEVEL: 900
  };

  const SPAWN_SPACING = {
    OBSTACLE_GAP: 420,
    OBSTACLE_WIDTH: 70,
    RAMP_CLEARANCE: 180,
    COLLECTIBLE_CLEARANCE: 300
  };

  const CYBER_CITY_THEME = {
    name: 'Ciudad Cibernética',
    skyTop: 0x02050a,
    skyMid: 0x101722,
    skyBottom: 0x250915,
    sunOuter: 0xff294f,
    sunInner: 0x32e6ff,
    farBuilding: 0x080d16,
    nearBuilding: 0x111a26,
    accent: 0x32e6ff,
    secondary: 0xff294f,
    streetFill: 0x080c12,
    subFill: 0x03060b
  };

  const AppState = {
    score: 0,
    coins: 0,
    lives: 5,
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
