window.NeonRunnerCreateScenes = function (dependencies) {
  const {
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
  } = dependencies;

  // ==========================================================================
  // 5. ESCENAS DE PHASER 4 (MENÚ Y JUEGO MULTINIVEL CON RAMPAS)
  // ==========================================================================
  class MenuScene extends Phaser.Scene {
    constructor() {
      super({ key: 'MenuScene' });
    }

    create() {
      const { width, height } = this.scale;
      updateHudDisplays('MENÚ');
      const displayScale = (DOM.phaserContainer.clientWidth || width) / width;
      const menuCopyFontSize = Phaser.Math.Clamp(Math.round(15 / displayScale), 18, 44);
      const menuSubtitleFontSize = Phaser.Math.Clamp(Math.round(13 / displayScale), 20, 38);

      const g = this.add.graphics();
      g.fillGradientStyle(
        CYBER_CITY_THEME.skyTop,
        CYBER_CITY_THEME.skyMid,
        CYBER_CITY_THEME.skyBottom,
        CYBER_CITY_THEME.skyMid,
        1
      );
      g.fillRect(0, 0, width, height);

      // Vista previa decorativa de los 3 niveles (Superior, Calle y Subterráneo)
      g.lineStyle(2, CYBER_CITY_THEME.accent, 0.35);
      g.lineBetween(0, LANE_Y.UPPER, width, LANE_Y.UPPER);
      g.lineStyle(2, CYBER_CITY_THEME.accent, 0.45);
      g.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);
      g.lineStyle(2, CYBER_CITY_THEME.secondary, 0.35);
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
          fontSize: `${menuSubtitleFontSize}px`,
          fontStyle: 'bold',
          color: '#fbbf24'
        })
        .setOrigin(0.5);

      const rulesBox = this.add.graphics();
      rulesBox.fillStyle(0x0f172a, 0.88);
      rulesBox.fillRoundedRect(width / 2 - 460, 206, 920, 210, 16);
      rulesBox.lineStyle(2, 0x00e5ff, 0.55);
      rulesBox.strokeRoundedRect(width / 2 - 460, 206, 920, 210, 16);

      this.add
        .text(
          width / 2,
          311,
          '▲ SALTA para subir · ▼ BAJA al túnel\n' +
          `Empiezas con ${GAME_CONFIG.STARTING_LIVES} vidas\n` +
          'Gana 1 vida cada 100 monedas\n' +
          'Recoge vidas extra y esquiva obstáculos',
          {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: `${menuCopyFontSize}px`,
            color: '#f1f5f9',
            align: 'center',
            lineSpacing: 5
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
      AppState.lives = GAME_CONFIG.STARTING_LIVES;
      AppState.level = 1;
      AppState.currentZone = 'CALLE';
      AppState.keyboardInput.jumpPressed = false;
      AppState.virtualInput.jumpPressed = false;

      this.worldSpeed = GAME_CONFIG.BASE_SPEED;
      this.isPaused = false;
      this.isGameOver = false;
      this.spawnTimer = 1.15;
      this.rampTimer = 2.6;
      this.collectibleTimer = 1.9;
      this.gridOffset = 0;
      this.animTime = 0;
      this.gamepadJumpLock = false;
      this.debugHitboxes = false;

      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.hitStopTimer = 0;

      this.hasShield = false;
      this.doubleScoreTimer = 0;
      this.magnetTimer = 0;
      this.invulnFlashTimer = 0;
      this.levelFlashAlpha = 0;
      this.wasSlidingLastFrame = false;
      this.rampTransition = null;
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

      this.stars = Array.from({ length: 48 }, () => ({
        x: Math.random() * width,
        y: 20 + Math.random() * 210,
        size: 1.3 + Math.random() * 2.2,
        speedFactor: 0.05 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2
      }));

      this.farBuildings = this.generateSkyline(18, 110, 210);
      this.nearBuildings = this.generateSkyline(14, 70, 150);

      this.player = {
        x: 170,
        y: LANE_Y.STREET - 64,
        vy: 0,
        lane: 'STREET',
        jumpsUsed: 0,
        maxJumps: 2,
        state: 'RUNNING',
        hitbox: new Phaser.Geom.Rectangle(178, LANE_Y.STREET - 60, 30, 58)
      };

      this.upperPlatforms = [];
      this.ramps = [];
      this.obstacles = [];
      this.collectibles = [];
      this.particles = [];
      this.floatingTexts = [];

      this.spawnUpperDeck(GAME_CONFIG.WIDTH + 120, 1600, true);

      this.input.on('pointerdown', () => {
        SoundFX.unlock();
        focusGameStage();
      });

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
      return CYBER_CITY_THEME;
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
          fontSize: '14px',
          fontStyle: 'bold',
          color,
          stroke: '#050811',
          strokeThickness: 3
        })
        .setOrigin(0.5);

      this.floatingTexts.push({
        obj: txt,
        vy: -38,
        life: 0.85
      });
    }

    attemptJump(fromBuffer = false) {
      if (this.isPaused || this.isGameOver || this.rampTransition) return false;

      if (this.player.lane === 'UNDERGROUND' && this.player.jumpsUsed === 0) {
        this.player.lane = 'STREET';
        AppState.currentZone = 'CALLE';
        this.player.vy = GAME_CONFIG.JUMP_FORCE_PRIMARY * 0.82;
        this.player.jumpsUsed = 1;
        this.player.state = 'JUMPING';
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        SoundFX.ramp('UP');
        this.spawnFloatingPopup(this.player.x + 24, this.player.y - 10, '▲ SALIDA A CALLE', '#38bdf8');
        this.syncPlayerHitbox();
        return true;
      }

      const canCoyoteJump = this.player.jumpsUsed === 0 && this.coyoteTimer > 0;
      if (canCoyoteJump) {
        this.player.vy = GAME_CONFIG.JUMP_FORCE_PRIMARY;
        this.player.jumpsUsed = 1;
        this.player.state = 'JUMPING';
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.syncPlayerHitbox();
        SoundFX.jump(false);
        this.spawnBurstParticles(this.player.x + 22, this.player.y + 58, 0x00e5ff, 7);
        return true;
      }

      if (this.player.jumpsUsed < this.player.maxJumps) {
        const isDouble = this.player.jumpsUsed === 1;
        this.player.vy = isDouble
          ? GAME_CONFIG.JUMP_FORCE_DOUBLE
          : GAME_CONFIG.JUMP_FORCE_PRIMARY;
        this.player.jumpsUsed += 1;
        this.player.state = 'JUMPING';
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.syncPlayerHitbox();

        SoundFX.jump(isDouble);
        this.spawnBurstParticles(
          this.player.x + 22,
          this.player.y + 58,
          isDouble ? 0xfbbf24 : 0x00e5ff,
          isDouble ? 12 : 7
        );
        return true;
      }

      if (!fromBuffer) {
        this.jumpBufferTimer = 0.13;
      }
      return false;
    }

    readCombinedInputs() {
      const wantSlide = AppState.keyboardInput.down || AppState.virtualInput.down;

      if (AppState.keyboardInput.jumpPressed || AppState.virtualInput.jumpPressed) {
        AppState.keyboardInput.jumpPressed = false;
        AppState.virtualInput.jumpPressed = false;
        this.attemptJump();
      }

      if (navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (const pad of pads) {
          if (!pad || !pad.connected) continue;
          const axisY = pad.axes[1] || 0;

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

      return { wantSlide };
    }

    getCurrentFloorY() {
      if (this.player.lane === 'UPPER') return LANE_Y.UPPER;
      if (this.player.lane === 'UNDERGROUND') return LANE_Y.UNDERGROUND;
      return LANE_Y.STREET;
    }

    syncPlayerHitbox() {
      const p = this.player;
      const floorY = this.getCurrentFloorY();
      if (p.state === 'RAMPING') {
        p.hitbox.setTo(p.x + 8, p.y + 8, 30, 46);
      } else if (p.state === 'SLIDING') {
        p.hitbox.setTo(p.x + 4, floorY - 30, 46, 28);
      } else if (p.state === 'JUMPING') {
        p.hitbox.setTo(p.x + 8, p.y + 8, 30, 46);
      } else {
        p.hitbox.setTo(p.x + 8, p.y + 4, 30, 58);
      }
    }

    spawnUpperDeck(startX, deckWidth, withRamp = true) {
      const rampW = 260;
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

      const coinCount = Math.max(2, Math.floor(deckWidth / 460));
      for (let i = 0; i < coinCount; i++) {
        const cx = platformX + 120 + i * 380;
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

    spawnRampEvent() {
      const spawnX = GAME_CONFIG.WIDTH + 80;
      const rampWidth = 260;
      const clearance = 180;
      const rampZoneStart = spawnX - clearance;
      const rampZoneEnd = spawnX + rampWidth + clearance;
      const blockedByObstacle = this.obstacles.some(
        (obs) => obs.x < rampZoneEnd && obs.x + obs.w > rampZoneStart
      );
      const blockedByPlatform = this.upperPlatforms.some(
        (platform) => platform.x < rampZoneEnd && platform.x + platform.w > rampZoneStart
      );
      if (blockedByObstacle || blockedByPlatform) return false;

      const createUpRamp = Math.random() > 0.45;

      if (createUpRamp) {
        const deckW = 1400 + Math.floor(Math.random() * 700);
        this.spawnUpperDeck(spawnX, deckW, true);
        return true;
      }

      const rampW = rampWidth;
      const tunnelLen = 1100 + Math.floor(Math.random() * 700);

      this.ramps.push({
        kind: 'RAMP_DOWN',
        x: spawnX,
        w: rampW,
        fromY: LANE_Y.STREET,
        toY: LANE_Y.UNDERGROUND,
        used: false
      });

      const tunnelCoinCount = Math.max(2, Math.floor(tunnelLen / 520));
      for (let i = 0; i < tunnelCoinCount; i++) {
        const cx = spawnX + rampW + 130 + i * 400;
        const cy = LANE_Y.UNDERGROUND - 34;
        this.collectibles.push({
          kind: 'COIN',
          x: cx,
          y: cy,
          radius: 12,
          hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
        });
      }

      this.ramps.push({
        kind: 'RAMP_SUB_EXIT',
        x: spawnX + rampW + tunnelLen,
        w: rampW,
        fromY: LANE_Y.UNDERGROUND,
        toY: LANE_Y.STREET,
        used: false
      });
      return true;
    }

    spawnObstacle() {
      const spawnX = GAME_CONFIG.WIDTH + 70;
      const maxObstacleWidth = SPAWN_SPACING.OBSTACLE_WIDTH;
      const rampClearance = SPAWN_SPACING.RAMP_CLEARANCE;
      const minObstacleGap = SPAWN_SPACING.OBSTACLE_GAP;
      const collectibleClearance = SPAWN_SPACING.COLLECTIBLE_CLEARANCE;
      const lanes = ['STREET'];
      const hasUpperPlatform = this.upperPlatforms.some(
        (pl) => pl.x < spawnX + maxObstacleWidth && pl.x + pl.w > spawnX - 60
      );
      if (hasUpperPlatform) {
        lanes.push('UPPER', 'UPPER');
      }
      lanes.push('UNDERGROUND', 'UNDERGROUND');

      const targetLane = lanes[Math.floor(Math.random() * lanes.length)];
      const tooCloseToObstacle = this.obstacles.some(
        (obs) =>
          obs.lane === targetLane &&
          obs.x + obs.w + minObstacleGap > spawnX
      );
      const tooCloseToCollectible = this.collectibles.some(
        (item) =>
          spawnX < item.x + item.radius + collectibleClearance &&
          spawnX + maxObstacleWidth > item.x - item.radius - collectibleClearance
      );
      const tooCloseToRamp = this.ramps.some(
        (ramp) =>
          spawnX < ramp.x + ramp.w + rampClearance &&
          spawnX + maxObstacleWidth > ramp.x - rampClearance
      );
      if (
        tooCloseToObstacle ||
        tooCloseToCollectible ||
        tooCloseToRamp
      ) return false;

      const baseFloorY = LANE_Y[targetLane];

      const types = [
        'BARRIER',
        'HIGH_DRONE',
        'HIGH_DRONE',
        'SPIKE_TRIO',
        'SAW_BLADE',
        'DOUBLE_BLOCK',
        'SKITTER_BOT'
      ];
      if (AppState.level >= 2) {
        types.push('LASER_GATE', 'SHOCK_PYLON', 'WAVE_DRONE', 'SKITTER_BOT');
      }
      if (AppState.level >= 3) {
        types.push('JUMPER_MECH', 'JUMPER_MECH', 'WAVE_DRONE');
      }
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
      } else if (kind === 'LASER_GATE') {
        // Obstáculo alto con haz horizontal inferior que obliga a saltar con precisión
        const w = 74;
        const h = 34;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0xa855f7,
          accent: 0xf0abfc,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, y + 6, w - 12, h - 8)
        });
      } else if (kind === 'SHOCK_PYLON') {
        // Obstáculo vertical doble con arco eléctrico central
        const w = 40;
        const h = 68;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          color: 0x06b6d4,
          accent: 0x67e8f9,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, y + 6, w - 12, h - 6)
        });
      } else if (kind === 'SKITTER_BOT') {
        // Enemigo terrestre rápido que avanza hacia el jugador
        const w = 46;
        const h = 36;
        const y = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y,
          w,
          h,
          speedMult: 1.32,
          color: 0xf43f5e,
          accent: 0xfef08a,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, y + 6, w - 12, h - 6)
        });
      } else if (kind === 'WAVE_DRONE') {
        // Enemigo aéreo con oscilación vertical sinusoidal
        const w = 54;
        const h = 30;
        const baseY = baseFloorY - 68;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y: baseY,
          baseY,
          w,
          h,
          speedMult: 1.15,
          waveAmp: 26,
          waveFreq: 5.2,
          phase: Math.random() * Math.PI * 2,
          color: 0x10b981,
          accent: 0xa7f3d0,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, baseY + 5, w - 12, h - 10)
        });
      } else if (kind === 'JUMPER_MECH') {
        // Enemigo mecánico con telegrafía visual previa al salto
        const w = 44;
        const h = 48;
        const groundY = baseFloorY - h;
        this.obstacles.push({
          kind,
          lane: targetLane,
          x: spawnX,
          y: groundY,
          groundY,
          vy: 0,
          jumpCooldown: 0.45 + Math.random() * 0.45,
          telegraphTimer: 0,
          w,
          h,
          speedMult: 1.1,
          color: 0xeab308,
          accent: 0xef4444,
          hasCollided: false,
          hitbox: new Phaser.Geom.Rectangle(spawnX + 6, groundY + 6, w - 12, h - 6)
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
      return true;
    }

    spawnCollectibles() {
      const spawnX = GAME_CONFIG.WIDTH + 500;
      const collectibleClearance = SPAWN_SPACING.COLLECTIBLE_CLEARANCE;
      const roll = Math.random();

      if (roll < 0.14) {
        const count = 1 + Math.floor(Math.random() * 2);
        const arcHeight = Math.random() > 0.45 ? 110 : 40;
        const coinPositions = Array.from({ length: count }, (_, i) => {
          const arcOffset = arcHeight > 60 ? Math.sin((i / (count - 1)) * Math.PI) * 50 : 0;
          return {
            x: spawnX + i * 38,
            y: LANE_Y.STREET - arcHeight - arcOffset
          };
        });
        const overlapsObstacle = coinPositions.some(({ x }) =>
          this.obstacles.some(
            (obs) =>
              x - 12 < obs.x + obs.w + collectibleClearance &&
              x + 12 > obs.x - collectibleClearance
          )
        );
        if (overlapsObstacle) return;

        for (let i = 0; i < count; i++) {
          const { x: cx, y: cy } = coinPositions[i];
          this.collectibles.push({
            kind: 'COIN',
            x: cx,
            y: cy,
            radius: 12,
            hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
          });
        }
      } else {
        if (
          this.obstacles.some(
            (obs) =>
              spawnX - 16 < obs.x + obs.w + collectibleClearance &&
              spawnX + 16 > obs.x - collectibleClearance
          )
        ) return;

        const prizeTypes = ['SHIELD', 'DOUBLE_SCORE', 'MAGNET'];
        const prize = Math.random() < 0.03
          ? 'EXTRA_LIFE'
          : prizeTypes[Math.floor(Math.random() * prizeTypes.length)];
        const colors = {
          SHIELD: 0x22c55e,
          DOUBLE_SCORE: 0xe879f9,
          MAGNET: 0x00e5ff,
          EXTRA_LIFE: 0xff2a85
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
            if (AppState.coins % 100 === 0) {
              AppState.lives += 1;
              SoundFX.powerup();
              this.spawnFloatingPopup(item.x, item.y - 26, '❤️ +1 VIDA', '#fb7185');
              showToast('¡100 monedas: +1 vida!');
            }
          } else if (item.kind === 'SHIELD') {
            this.hasShield = true;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0x22c55e, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡ESCUDO ACTIVO!', '#4ade80');
            showToast('¡Escudo activado!');
          } else if (item.kind === 'DOUBLE_SCORE') {
            this.doubleScoreTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0xe879f9, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡PUNTOS X2 (10s)!', '#f0abfc');
            showToast('¡Puntos dobles por 10 s!');
          } else if (item.kind === 'MAGNET') {
            this.magnetTimer = 10;
            AppState.score += 100 * mult;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0x00e5ff, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡IMÁN DE MONEDAS!', '#38bdf8');
            showToast('¡Imán de monedas por 10 s!');
          } else if (item.kind === 'EXTRA_LIFE') {
            AppState.lives += 1;
            SoundFX.powerup();
            this.spawnBurstParticles(item.x, item.y, 0xff2a85, 22);
            this.spawnFloatingPopup(item.x, item.y - 16, '❤️ +1 VIDA', '#fb7185');
            showToast('¡Vida extra!');
          }

          this.collectibles.splice(i, 1);
        }
      }

      if (this.invulnFlashTimer > 0) return;

      for (const obs of this.obstacles) {
        if (obs.hasCollided) continue;

        if (Phaser.Geom.Intersects.RectangleToRectangle(playerBox, obs.hitbox)) {
          obs.hasCollided = true;

          if (this.hasShield) {
            this.hasShield = false;
            this.invulnFlashTimer = 1.1;
            this.hitStopTimer = 0.045;
            if (this.cameras && this.cameras.main) {
              this.cameras.main.shake(140, 0.006);
            }
            SoundFX.shieldBreak();
            this.spawnBurstParticles(this.player.x + 25, this.player.y + 30, 0x22c55e, 24);
            this.spawnFloatingPopup(this.player.x + 25, this.player.y - 15, '¡ESCUDO ROTO!', '#4ade80');
            showToast('¡Escudo absorbió el golpe!');
            break;
          } else {
            SoundFX.crash();
            this.hitStopTimer = 0.065;
            if (this.cameras && this.cameras.main) {
              this.cameras.main.shake(210, 0.011);
            }
            AppState.lives = Math.max(0, AppState.lives - 1);
            this.spawnBurstParticles(this.player.x + 25, this.player.y + 30, 0xff2a85, 28);
            if (AppState.lives === 0) {
              this.handleGameOver();
            } else {
              this.invulnFlashTimer = 1.4;
              this.spawnFloatingPopup(
                this.player.x + 25,
                this.player.y - 15,
                `❤️ ${AppState.lives} VIDAS`,
                '#fb7185'
              );
              showToast(`¡Cuidado! Quedan ${AppState.lives} vidas.`);
            }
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

      this.overlayTitle.setText('¡SIN VIDAS!');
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
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        this.renderWorld();
        return;
      }

      this.animTime += dt;
      if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      if (this.doubleScoreTimer > 0) this.doubleScoreTimer = Math.max(0, this.doubleScoreTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.invulnFlashTimer > 0) this.invulnFlashTimer = Math.max(0, this.invulnFlashTimer - dt);
      if (this.levelFlashAlpha > 0) this.levelFlashAlpha = Math.max(0, this.levelFlashAlpha - dt * 1.4);

      const { wantSlide } = this.readCombinedInputs();

      this.worldSpeed = Math.min(GAME_CONFIG.MAX_SPEED, this.worldSpeed + dt * 10.5);
      const scoreMult = this.doubleScoreTimer > 0 ? 2 : 1;
      AppState.score += dt * (this.worldSpeed * 0.042) * scoreMult;
      this.gridOffset = (this.gridOffset + this.worldSpeed * dt) % 48;

      const computedLevel = Math.floor(AppState.score / GAME_CONFIG.POINTS_PER_LEVEL) + 1;
      if (computedLevel > AppState.level) {
        AppState.level = computedLevel;
        this.levelFlashAlpha = 0.55;
        SoundFX.levelUp();
        this.spawnFloatingPopup(
          GAME_CONFIG.WIDTH / 2,
          150,
          `¡NIVEL ${AppState.level}!`,
          '#34d399'
        );
        showToast(`¡Nivel ${AppState.level}!`);
      }

      this.updateSkyline(this.farBuildings, this.worldSpeed * 0.16 * dt, 18);
      this.updateSkyline(this.nearBuildings, this.worldSpeed * 0.36 * dt, 14);

      const p = this.player;

      for (let i = this.upperPlatforms.length - 1; i >= 0; i--) {
        const pl = this.upperPlatforms[i];
        pl.x -= this.worldSpeed * dt;
        if (pl.x + pl.w < -80) {
          this.upperPlatforms.splice(i, 1);
        }
      }

      const playerFootX = p.x + 24;
      for (let i = this.ramps.length - 1; i >= 0; i--) {
        const r = this.ramps[i];
        r.x -= this.worldSpeed * dt;

        if (
          !this.rampTransition &&
          !r.used &&
          playerFootX >= r.x &&
          playerFootX <= r.x + r.w &&
          p.state !== 'JUMPING'
        ) {
          const targetLane = r.kind === 'RAMP_UP'
            ? 'UPPER'
            : r.kind === 'RAMP_DOWN'
              ? 'UNDERGROUND'
              : 'STREET';
          const validRamp =
            (r.kind === 'RAMP_UP' && p.lane === 'STREET' && !wantSlide) ||
            (r.kind === 'RAMP_DOWN' && p.lane === 'STREET') ||
            (r.kind === 'RAMP_SUB_EXIT' && p.lane === 'UNDERGROUND');

          if (validRamp) {
            r.used = true;
            const goingDown = targetLane === 'UNDERGROUND';
            const fromY = p.y;
            const toY = LANE_Y[targetLane] - 64;
            this.rampTransition = {
              elapsed: 0,
              duration: Phaser.Math.Clamp(r.w / this.worldSpeed, 0.38, 0.68),
              fromY,
              toY,
              targetLane
            };
            p.vy = 0;
            p.state = 'RAMPING';
            SoundFX.ramp(goingDown ? 'DOWN' : 'UP');
            this.spawnBurstParticles(
              p.x + 24,
              p.y + 58,
              goingDown ? 0xff2a85 : 0x00e5ff,
              12
            );
            this.spawnFloatingPopup(
              p.x + 30,
              p.y - 16,
              goingDown ? '▼ BAJANDO' : targetLane === 'UPPER' ? '▲ SUBIENDO' : '▲ A CALLE',
              goingDown ? '#fb7185' : '#38bdf8'
            );
          }
        }

        if (r.x + r.w < -80) {
          this.ramps.splice(i, 1);
        }
      }

      if (this.rampTransition) {
        const transition = this.rampTransition;
        transition.elapsed = Math.min(transition.duration, transition.elapsed + dt);
        const progress = transition.elapsed / transition.duration;
        const easedProgress = progress * progress * (3 - 2 * progress);
        p.y = transition.fromY + (transition.toY - transition.fromY) * easedProgress;
        p.vy = 0;
        p.state = 'RAMPING';
        if (progress >= 1) {
          p.lane = transition.targetLane;
          p.jumpsUsed = 0;
          p.state = 'RUNNING';
          AppState.currentZone = transition.targetLane === 'UPPER'
            ? 'SUPERIOR'
            : transition.targetLane === 'UNDERGROUND'
              ? 'SUBTERRÁNEO'
              : 'CALLE';
          this.rampTransition = null;
        }
      } else if (p.lane === 'UPPER') {
        const onDeck = this.upperPlatforms.some(
          (pl) => playerFootX >= pl.x - 16 && playerFootX <= pl.x + pl.w + 16
        );
        if (!onDeck) {
          p.lane = 'STREET';
          AppState.currentZone = 'CALLE';
          this.coyoteTimer = 0.12;
          this.spawnFloatingPopup(p.x + 20, p.y, 'DESCENSO A CALLE', '#94a3b8');
        }
      }

      if (!this.rampTransition) {
        const floorY = this.getCurrentFloorY();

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
          this.coyoteTimer = 0.11;
          p.state = wantSlide ? 'SLIDING' : 'RUNNING';
          if (wantSlide && !this.wasSlidingLastFrame) {
            SoundFX.slide();
          }
          if (this.jumpBufferTimer > 0) {
            this.attemptJump(true);
          }
        } else {
          p.state = 'JUMPING';
        }
      }
      this.wasSlidingLastFrame = p.state === 'SLIDING';

      this.syncPlayerHitbox();

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawned = this.spawnObstacle();
        const minSpacingInterval =
          (SPAWN_SPACING.OBSTACLE_GAP + SPAWN_SPACING.OBSTACLE_WIDTH) / this.worldSpeed;
        const interval = Math.max(
          minSpacingInterval,
          0.62 - this.worldSpeed / 2200
        );
        this.spawnTimer = spawned ? interval + Math.random() * 0.05 : 0.12;
      }

      this.rampTimer -= dt;
      if (this.rampTimer <= 0) {
        this.rampTimer = this.spawnRampEvent()
          ? 4.6 + Math.random() * 2.2
          : 0.8;
      }

      this.collectibleTimer -= dt;
      if (this.collectibleTimer <= 0) {
        this.spawnCollectibles();
        this.collectibleTimer = 2.6 + Math.random() * 1.4;
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        const moveMult = obs.speedMult || 1;
        obs.x -= this.worldSpeed * moveMult * dt;

        if (obs.kind === 'WAVE_DRONE') {
          obs.y = obs.baseY + Math.sin(this.animTime * obs.waveFreq + obs.phase) * obs.waveAmp;
        } else if (obs.kind === 'JUMPER_MECH') {
          if (obs.telegraphTimer > 0) {
            obs.telegraphTimer = Math.max(0, obs.telegraphTimer - dt);
            if (obs.telegraphTimer === 0) {
              obs.vy = -490;
              obs.jumpCooldown = 1.15 + Math.random() * 0.45;
            }
          } else {
            obs.jumpCooldown -= dt;
            if (obs.y >= obs.groundY && obs.jumpCooldown <= 0) {
              obs.telegraphTimer = 0.26;
            }
          }
          obs.vy += GAME_CONFIG.GRAVITY * 0.72 * dt;
          obs.y += obs.vy * dt;
          if (obs.y >= obs.groundY) {
            obs.y = obs.groundY;
            obs.vy = 0;
          }
        }

        obs.hitbox.x = obs.x + (obs.w - obs.hitbox.width) / 2;
        obs.hitbox.y = obs.y + (obs.h - obs.hitbox.height) / 2;

        if (obs.x + obs.w < -60) {
          this.obstacles.splice(i, 1);
        }
      }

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
      const baseLabel = this.isGameOver
        ? 'FIN DE PARTIDA'
        : stateNames[p.state] || 'CORRIENDO';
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

      g.fillGradientStyle(theme.skyTop, theme.skyMid, theme.skyBottom, theme.skyMid, 1);
      g.fillRect(0, 0, width, LANE_Y.STREET);

      for (const st of this.stars) {
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.animTime * 2.2 + st.phase));
        g.fillStyle(0xe0f2fe, alpha);
        g.fillCircle(st.x, st.y, st.size);
      }

      for (let i = 0; i < 5; i++) {
        const traceX = width * (0.12 + i * 0.18);
        const traceY = 54 + (i % 2) * 28;
        const branchX = traceX + (i % 2 === 0 ? 34 : -34);
        g.lineStyle(2, i % 2 === 0 ? theme.accent : theme.secondary, 0.34);
        g.lineBetween(traceX, traceY, traceX, traceY + 42);
        g.lineBetween(traceX, traceY + 42, branchX, traceY + 42);
        g.lineBetween(branchX, traceY + 42, branchX, traceY + 62);
      }

      this.drawSkylineLayer(g, this.farBuildings, theme.farBuilding, theme.accent, false);
      this.drawSkylineLayer(g, this.nearBuildings, theme.nearBuilding, theme.accent, true);

      wg.fillStyle(theme.streetFill, 1);
      wg.fillRect(0, LANE_Y.STREET, width, LANE_Y.UNDERGROUND - LANE_Y.STREET);

      wg.fillStyle(theme.subFill, 1);
      wg.fillRect(0, LANE_Y.UNDERGROUND - 92, width, height - (LANE_Y.UNDERGROUND - 92));

      wg.lineStyle(3, this.doubleScoreTimer > 0 ? 0xe879f9 : theme.accent, 1);
      wg.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);

      wg.lineStyle(3, theme.secondary, 0.9);
      wg.lineBetween(0, LANE_Y.UNDERGROUND, width, LANE_Y.UNDERGROUND);

      wg.lineStyle(1, theme.accent, 0.2);
      for (let i = 0; i <= 12; i++) {
        const bottomX = (width / 12) * i - this.gridOffset;
        wg.lineBetween(width / 2, LANE_Y.STREET, bottomX, LANE_Y.UNDERGROUND);
      }
      for (let row = 1; row <= 5; row++) {
        const y = LANE_Y.STREET + ((LANE_Y.UNDERGROUND - LANE_Y.STREET) * row) / 5;
        wg.lineStyle(1, theme.secondary, 0.08 + row * 0.025);
        wg.lineBetween(0, y, width, y);
      }

      wg.lineStyle(1, theme.accent, 0.18);
      for (let x = -this.gridOffset; x < width; x += 48) {
        wg.lineBetween(x, LANE_Y.UNDERGROUND, x - 26, height);
      }

      for (const pl of this.upperPlatforms) {
        wg.fillStyle(0x0f172a, 0.95);
        wg.fillRoundedRect(pl.x, pl.y, pl.w, pl.h, 6);
        wg.lineStyle(3, theme.accent, 1);
        wg.lineBetween(pl.x, pl.y, pl.x + pl.w, pl.y);

        wg.lineStyle(2, theme.accent, 0.22);
        for (let sx = pl.x + 30; sx < pl.x + pl.w - 20; sx += 110) {
          wg.lineBetween(sx, pl.y + pl.h, sx, LANE_Y.STREET);
        }
      }

      for (const r of this.ramps) {
        if (r.kind === 'RAMP_UP') {
          wg.fillStyle(theme.accent, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x + r.w, r.fromY);
          wg.lineStyle(4, theme.accent, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        } else if (r.kind === 'RAMP_DOWN') {
          wg.fillStyle(theme.secondary, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x, r.toY);
          wg.lineStyle(4, theme.secondary, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        } else {
          wg.fillStyle(0x38bdf8, 0.28);
          wg.fillTriangle(r.x, r.fromY, r.x + r.w, r.toY, r.x + r.w, r.fromY);
          wg.lineStyle(4, 0x38bdf8, 1);
          wg.lineBetween(r.x, r.fromY, r.x + r.w, r.toY);
        }
      }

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
        } else if (item.kind === 'EXTRA_LIFE') {
          eg.fillStyle(0xff2a85, 0.28);
          eg.fillCircle(item.x, item.y, item.radius + 6 + pulse);
          eg.fillStyle(0xff2a85, 1);
          eg.fillCircle(item.x - 5, item.y - 4, 8);
          eg.fillCircle(item.x + 5, item.y - 4, 8);
          eg.fillTriangle(item.x - 12, item.y, item.x + 12, item.y, item.x, item.y + 14);
          eg.lineStyle(2, 0xffc2dc, 0.95);
          eg.strokeCircle(item.x, item.y, item.radius);
        }
      }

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
        } else if (obs.kind === 'LASER_GATE') {
          eg.fillStyle(0x1e1b4b, 1);
          eg.fillRoundedRect(obs.x, obs.y, 12, obs.h, 4);
          eg.fillRoundedRect(obs.x + obs.w - 12, obs.y, 12, obs.h, 4);
          const pulseAlpha = 0.65 + 0.35 * Math.sin(this.animTime * 22);
          eg.fillStyle(obs.color, pulseAlpha);
          eg.fillRect(obs.x + 10, obs.y + 8, obs.w - 20, 7);
          eg.fillRect(obs.x + 10, obs.y + 21, obs.w - 20, 7);
          eg.fillStyle(obs.accent, 1);
          eg.fillRect(obs.x + 10, obs.y + 10, obs.w - 20, 2);
        } else if (obs.kind === 'SHOCK_PYLON') {
          eg.fillStyle(0x0f172a, 1);
          eg.fillRoundedRect(obs.x + 4, obs.y, obs.w - 8, obs.h, 6);
          eg.lineStyle(2, obs.color, 1);
          eg.strokeRoundedRect(obs.x + 4, obs.y, obs.w - 8, obs.h, 6);
          const sparkY = obs.y + 14 + ((this.animTime * 90) % (obs.h - 24));
          eg.fillStyle(obs.accent, 1);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + 10, 6);
          eg.fillRect(obs.x + 8, sparkY, obs.w - 16, 4);
        } else if (obs.kind === 'SKITTER_BOT') {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 4, obs.y + 4, obs.w - 8, obs.h - 10, 8);
          eg.fillStyle(0x090d16, 1);
          eg.fillRect(obs.x + 8, obs.y + 11, 14, 7);
          eg.fillStyle(obs.accent, 1);
          eg.fillCircle(obs.x + 13, obs.y + 14, 3);
          const legOffset = Math.sin(this.animTime * 26) * 4;
          eg.lineStyle(3, obs.accent, 1);
          eg.lineBetween(obs.x + 12, obs.y + obs.h - 6, obs.x + 8 + legOffset, obs.y + obs.h);
          eg.lineBetween(obs.x + obs.w - 12, obs.y + obs.h - 6, obs.x + obs.w - 8 - legOffset, obs.y + obs.h);
        } else if (obs.kind === 'WAVE_DRONE') {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 8, 9);
          const rotorW = 16 + Math.cos(this.animTime * 30) * 6;
          eg.fillStyle(obs.accent, 1);
          eg.fillRect(obs.x + obs.w / 2 - rotorW / 2, obs.y, rotorW, 4);
          eg.fillStyle(0x064e3b, 1);
          eg.fillCircle(obs.x + 16, obs.y + 17, 5);
          eg.fillStyle(0xfef08a, 1);
          eg.fillCircle(obs.x + 15, obs.y + 17, 2.5);
        } else if (obs.kind === 'JUMPER_MECH') {
          const isPreparingJump = obs.telegraphTimer > 0;
          const crouchOffset = isPreparingJump ? 6 : 0;
          eg.fillStyle(isPreparingJump ? 0xffffff : obs.color, 1);
          eg.fillRoundedRect(
            obs.x + 5,
            obs.y + 4 + crouchOffset,
            obs.w - 10,
            obs.h - 12 - crouchOffset,
            8
          );
          eg.fillStyle(0x090d16, 1);
          eg.fillRect(obs.x + 9, obs.y + 12 + crouchOffset, 16, 8);
          eg.fillStyle(isPreparingJump ? 0x38bdf8 : obs.accent, 1);
          eg.fillCircle(obs.x + 14, obs.y + 16 + crouchOffset, isPreparingJump ? 5 : 3.5);
          eg.fillStyle(0x94a3b8, 1);
          eg.fillRect(obs.x + 10, obs.y + obs.h - 8, 8, 8);
          eg.fillRect(obs.x + obs.w - 18, obs.y + obs.h - 8, 8, 8);
        } else {
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.lineStyle(2, 0xe0f2fe, 0.8);
          eg.strokeRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
        }
      }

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

        // Indicador visual de doble salto disponible cuando está en el aire
        if (p.state === 'JUMPING' && p.jumpsUsed < p.maxJumps) {
          eg.lineStyle(2, 0xfbbf24, 0.85);
          eg.lineBetween(p.x + 8, p.y + 68, p.x + 38, p.y + 68);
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

      // Barras visuales de potenciadores temporales activos en la esquina superior izquierda
      let barY = 18;
      if (this.doubleScoreTimer > 0) {
        const ratio = Phaser.Math.Clamp(this.doubleScoreTimer / 10, 0, 1);
        eg.fillStyle(0x0f172a, 0.8);
        eg.fillRoundedRect(18, barY, 150, 12, 6);
        eg.fillStyle(0xe879f9, 0.95);
        eg.fillRoundedRect(20, barY + 2, 146 * ratio, 8, 4);
        barY += 18;
      }
      if (this.magnetTimer > 0) {
        const ratio = Phaser.Math.Clamp(this.magnetTimer / 10, 0, 1);
        eg.fillStyle(0x0f172a, 0.8);
        eg.fillRoundedRect(18, barY, 150, 12, 6);
        eg.fillStyle(0x00e5ff, 0.95);
        eg.fillRoundedRect(20, barY + 2, 146 * ratio, 8, 4);
      }

      for (const pt of this.particles) {
        eg.fillStyle(pt.color, Math.max(0, pt.life / pt.maxLife));
        eg.fillCircle(pt.x, pt.y, pt.size);
      }

      if (this.levelFlashAlpha > 0) {
        eg.fillStyle(0xffffff, this.levelFlashAlpha * 0.35);
        eg.fillRect(0, 0, width, height);
      }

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

  return [MenuScene, RunnerScene];
};
