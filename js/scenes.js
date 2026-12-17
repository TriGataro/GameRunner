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

  class MenuScene extends Phaser.Scene {
    constructor() {
      super({ key: 'MenuScene' });
    }

    create() {
      const { width, height } = this.scale;
      updateHudDisplays('MENÚ');
      const displayScale = (DOM.phaserContainer.clientWidth || width) / width;
      const menuCopyFontSize = Phaser.Math.Clamp(Math.round(16 / displayScale), 18, 50);
      const menuSubtitleFontSize = Phaser.Math.Clamp(Math.round(16 / displayScale), 20, 48);

      const g = this.add.graphics();
      g.fillGradientStyle(
        CYBER_CITY_THEME.skyTop,
        CYBER_CITY_THEME.skyMid,
        CYBER_CITY_THEME.skyBottom,
        CYBER_CITY_THEME.skyMid,
        1
      );
      g.fillRect(0, 0, width, height);

      // Luna más baja y de tono suave parcialmente cubierta por la ciudad
      const moonX = width * 0.58;
      const moonY = LANE_Y.STREET - 102;
      const moonR = 166;
      g.fillStyle(0xfde68a, 0.1);
      g.fillCircle(moonX, moonY, moonR + 30);
      g.fillStyle(0xf5d0fe, 0.12);
      g.fillCircle(moonX, moonY, moonR + 12);
      g.fillStyle(0xfef3c7, 0.78);
      g.fillCircle(moonX, moonY, moonR);
      g.fillStyle(0xfde68a, 0.56);
      g.fillCircle(moonX + 26, moonY + 18, moonR * 0.84);
      g.fillStyle(0xe9d5ff, 0.24);
      g.fillCircle(moonX - 42, moonY - 36, 28);
      g.fillCircle(moonX + 34, moonY - 52, 20);
      g.fillCircle(moonX - 18, moonY + 26, 34);
      g.fillCircle(moonX + 56, moonY - 8, 16);

      // Vista previa de las rutas (Plataformas flotantes y Calle)
      g.lineStyle(2, CYBER_CITY_THEME.accent, 0.4);
      g.lineBetween(0, LANE_Y.UPPER, width, LANE_Y.UPPER);
      g.lineStyle(3, CYBER_CITY_THEME.secondary, 0.55);
      g.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);

      this.add
        .text(width / 2, 114, 'NEON RUNNER', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '58px',
          fontStyle: 'bold',
          color: '#00f5ff',
          stroke: '#120424',
          strokeThickness: 7
        })
        .setOrigin(0.5);

      this.add
        .text(width / 2, 174, 'SALTA · TRAMPOLINES · RETROWAVE', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: `${menuSubtitleFontSize}px`,
          fontStyle: 'bold',
          color: '#fbbf24'
        })
        .setOrigin(0.5);

      const rulesBox = this.add.graphics();
      rulesBox.fillStyle(0x110726, 0.9);
      rulesBox.fillRoundedRect(width / 2 - 460, 206, 920, 210, 16);
      rulesBox.lineStyle(2, 0xff2a85, 0.75);
      rulesBox.strokeRoundedRect(width / 2 - 460, 206, 920, 210, 16);

      this.add
        .text(
          width / 2,
          311,
          '▲ SALTA · TRAMPOLINES para subir\n' +
          '▼ DESLÍZATE para esquivar obstáculos\n' +
          `Recoge monedas y gana vidas (empiezas con ${GAME_CONFIG.STARTING_LIVES})`,
          {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: `${menuCopyFontSize}px`,
            color: '#f8fafc',
            align: 'center',
            lineSpacing: 8,
            wordWrap: { width: 840 }
          }
        )
        .setOrigin(0.5);

      const startButtonWidth = Math.min(width * 0.82, Math.max(300, 240 / displayScale));
      const startButtonHeight = Math.min(180, Math.max(68, 50 / displayScale));
      const startButtonY = 434 + startButtonHeight / 2;
      const startBtn = this.add
        .rectangle(width / 2, startButtonY, startButtonWidth, startButtonHeight, 0x00f5ff)
        .setInteractive({ useHandCursor: true });

      const startLabel = this.add
        .text(width / 2, startButtonY, 'INICIAR CARRERA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: `${Phaser.Math.Clamp(Math.round(18 / displayScale), 24, 58)}px`,
          fontStyle: 'bold',
          color: '#090218'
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
      this.platformTimer = 1.8;
      this.trampolineTimer = 2.4;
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

      this.stars = Array.from({ length: 56 }, () => ({
        x: Math.random() * width,
        y: 18 + Math.random() * 200,
        size: 1.2 + Math.random() * 2.2,
        speedFactor: 0.04 + Math.random() * 0.1,
        phase: Math.random() * Math.PI * 2
      }));

      this.farBuildings = this.generateSkyline(18, 130, 250, true);
      this.nearBuildings = this.generateSkyline(14, 80, 175, false);

      this.player = {
        x: 170,
        y: LANE_Y.STREET - 66,
        vy: 0,
        lane: 'STREET',
        jumpsUsed: 0,
        maxJumps: 2,
        state: 'RUNNING',
        hitbox: new Phaser.Geom.Rectangle(178, LANE_Y.STREET - 62, 30, 60)
      };

      this.floatingPlatforms = [];
      this.trampolines = [];
      this.obstacles = [];
      this.collectibles = [];
      this.particles = [];
      this.floatingTexts = [];

      // Plataforma flotante inicial + trampolín previo para mostrar la mecánica
      this.spawnTrampolineAt(GAME_CONFIG.WIDTH - 40);
      this.spawnFloatingPlatform(GAME_CONFIG.WIDTH + 130, 920);

      this.input.on('pointerdown', () => {
        SoundFX.unlock();
        focusGameStage();
      });

      this.overlayContainer = this.add.container(width / 2, height / 2).setVisible(false).setDepth(50);
      const overlayBg = this.add.rectangle(0, 0, 540, 280, 0x110726, 0.95);
      overlayBg.setStrokeStyle(2, 0x00f5ff);

      this.overlayTitle = this.add
        .text(0, -78, 'JUEGO EN PAUSA', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '34px',
          fontStyle: 'bold',
          color: '#00f5ff'
        })
        .setOrigin(0.5);

      this.overlaySubtitle = this.add
        .text(0, -14, 'Pulsa Reanudar o Reiniciar para continuar.', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          color: '#f1f5f9',
          align: 'center'
        })
        .setOrigin(0.5);

      const resumeBtnBg = this.add
        .rectangle(-105, 72, 185, 52, 0x00f5ff)
        .setInteractive({ useHandCursor: true });
      this.resumeBtnText = this.add
        .text(-105, 72, 'REANUDAR', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#090218'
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

    generateSkyline(count, minH, maxH, isFar) {
      const list = [];
      let cursorX = 0;
      for (let i = 0; i < count; i++) {
        const w = 64 + Math.floor(Math.random() * 72);
        const h = minH + Math.floor(Math.random() * (maxH - minH));
        list.push({
          x: cursorX,
          w,
          h,
          hasAntenna: Math.random() > 0.45,
          hasNeonSign: !isFar && Math.random() > 0.52,
          signColor: Math.random() > 0.5 ? 0xff2a85 : 0x00f5ff,
          roofType: i % 3,
          windowRows: Math.max(2, Math.floor(h / 24)),
          windowCols: Math.max(2, Math.floor(w / 20))
        });
        cursorX += w + 8 + Math.floor(Math.random() * 16);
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
          stroke: '#090218',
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
      if (this.isPaused || this.isGameOver) return false;

      const canCoyoteJump = this.player.jumpsUsed === 0 && this.coyoteTimer > 0;
      if (canCoyoteJump) {
        this.player.vy = GAME_CONFIG.JUMP_FORCE_PRIMARY;
        this.player.jumpsUsed = 1;
        this.player.state = 'JUMPING';
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.syncPlayerHitbox();
        SoundFX.jump(false);
        this.spawnBurstParticles(this.player.x + 22, this.player.y + 60, 0x00f5ff, 8);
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
          this.player.y + 60,
          isDouble ? 0xff2a85 : 0x00f5ff,
          isDouble ? 13 : 8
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

    syncPlayerHitbox() {
      const p = this.player;
      const floorY = p.lane === 'UPPER' ? LANE_Y.UPPER : LANE_Y.STREET;
      if (p.state === 'SLIDING') {
        p.hitbox.setTo(p.x + 4, floorY - 30, 48, 28);
      } else if (p.state === 'JUMPING') {
        p.hitbox.setTo(p.x + 8, p.y + 8, 30, 48);
      } else {
        p.hitbox.setTo(p.x + 8, p.y + 4, 30, 60);
      }
    }

    spawnFloatingPlatform(startX, deckWidth) {
      const platformY = LANE_Y.UPPER + (Math.random() > 0.5 ? 8 : -10);
      this.floatingPlatforms.push({
        x: startX,
        y: platformY,
        w: deckWidth,
        h: 18,
        bobPhase: Math.random() * Math.PI * 2
      });

      const coinCount = Math.max(2, Math.floor(deckWidth / 340));
      for (let i = 0; i < coinCount; i++) {
        const cx = startX + 90 + i * 280;
        const cy = platformY - 34;
        this.collectibles.push({
          kind: 'COIN',
          x: cx,
          y: cy,
          radius: 12,
          hitbox: new Phaser.Geom.Rectangle(cx - 12, cy - 12, 24, 24)
        });
      }
    }

    spawnFloatingPlatformEvent() {
      const spawnX = GAME_CONFIG.WIDTH + 90;
      const deckW = 680 + Math.floor(Math.random() * 520);
      const blockedByPlatform = this.floatingPlatforms.some(
        (pl) => pl.x < spawnX + deckW + 220 && pl.x + pl.w > spawnX - 220
      );
      if (blockedByPlatform) return false;

      if (Math.random() > 0.35) {
        this.spawnTrampolineAt(spawnX - 140);
      }
      this.spawnFloatingPlatform(spawnX, deckW);
      return true;
    }

    spawnTrampolineAt(xPos) {
      const w = 64;
      const h = 22;
      const y = LANE_Y.STREET - h;
      const blockedByObstacle = this.obstacles.some(
        (obs) => obs.lane === 'STREET' && xPos < obs.x + obs.w + 130 && xPos + w > obs.x - 130
      );
      const blockedByTrampoline = this.trampolines.some(
        (tr) => Math.abs(tr.x - xPos) < 280
      );
      if (blockedByObstacle || blockedByTrampoline) return false;

      this.trampolines.push({
        x: xPos,
        y,
        w,
        h,
        bounceAnim: 0,
        hitbox: new Phaser.Geom.Rectangle(xPos + 4, y - 4, w - 8, h + 4)
      });
      return true;
    }

    spawnTrampolineEvent() {
      const spawnX = GAME_CONFIG.WIDTH + 80;
      return this.spawnTrampolineAt(spawnX);
    }

    spawnObstacle() {
      const spawnX = GAME_CONFIG.WIDTH + 70;
      const maxObstacleWidth = SPAWN_SPACING.OBSTACLE_WIDTH;
      const trampolineClearance = SPAWN_SPACING.TRAMPOLINE_CLEARANCE;
      const minObstacleGap = SPAWN_SPACING.OBSTACLE_GAP;
      const collectibleClearance = SPAWN_SPACING.COLLECTIBLE_CLEARANCE;

      const lanes = ['STREET'];
      const overlappingPlatform = this.floatingPlatforms.find(
        (pl) => pl.x < spawnX - 50 && pl.x + pl.w > spawnX + maxObstacleWidth + 50
      );
      let targetLane = 'STREET';
      if (overlappingPlatform) {
        // Dar mayor peso a las plataformas flotantes cuando hay una disponible
        targetLane = Math.random() < 0.68 ? 'UPPER' : 'STREET';
      }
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
      const tooCloseToTrampoline =
        targetLane === 'STREET' &&
        this.trampolines.some(
          (tr) =>
            spawnX < tr.x + tr.w + trampolineClearance &&
            spawnX + maxObstacleWidth > tr.x - trampolineClearance
        );

      if (tooCloseToObstacle || tooCloseToCollectible || tooCloseToTrampoline) return false;

      const baseFloorY =
        targetLane === 'UPPER' && overlappingPlatform ? overlappingPlatform.y : LANE_Y[targetLane];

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

      // Si hay plataforma flotante activa y elegimos calle, intentar colocar también un obstáculo en la plataforma
      if (targetLane === 'STREET' && overlappingPlatform && Math.random() < 0.6) {
        const platFloorY = overlappingPlatform.y;
        const upperFree = !this.obstacles.some(
          (obs) => obs.lane === 'UPPER' && obs.x + obs.w + 210 > spawnX && obs.x - 210 < spawnX + 50
        );
        if (upperFree) {
          const uKind = Math.random() < 0.5 ? 'BARRIER' : 'SPIKE_TRIO';
          const uw = uKind === 'BARRIER' ? 34 : 66;
          const uh = uKind === 'BARRIER' ? 50 : 34;
          const uy = platFloorY - uh;
          this.obstacles.push({
            kind: uKind,
            lane: 'UPPER',
            x: spawnX + 35,
            y: uy,
            w: uw,
            h: uh,
            color: uKind === 'BARRIER' ? 0xfbbf24 : 0xef4444,
            accent: uKind === 'BARRIER' ? 0xf59e0b : 0xfca5a5,
            hasCollided: false,
            hitbox: new Phaser.Geom.Rectangle(spawnX + 39, uy + 4, uw - 8, uh - 4)
          });
        }
      }

      return true;
    }

    spawnCollectibles() {
      const spawnX = GAME_CONFIG.WIDTH + 500;
      const collectibleClearance = SPAWN_SPACING.COLLECTIBLE_CLEARANCE;
      const roll = Math.random();

      if (roll < 0.25) {
        const count = 2 + Math.floor(Math.random() * 2);
        const arcHeight = Math.random() > 0.45 ? 115 : 42;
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
          MAGNET: 0x00f5ff,
          EXTRA_LIFE: 0xff2a85
        };
        const cy = LANE_Y.STREET - (Math.random() > 0.5 ? 125 : 48);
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
              SoundFX.extraLife();
              this.spawnBurstParticles(item.x, item.y, 0xff2a85, 22);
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
            this.spawnBurstParticles(item.x, item.y, 0x00f5ff, 18);
            this.spawnFloatingPopup(item.x, item.y - 16, '¡IMÁN DE MONEDAS!', '#38bdf8');
            showToast('¡Imán de monedas por 10 s!');
          } else if (item.kind === 'EXTRA_LIFE') {
            AppState.lives += 1;
            SoundFX.extraLife();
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
        SoundFX.levelUp();
      }

      this.updateSkyline(this.farBuildings, this.worldSpeed * 0.16 * dt, 18);
      this.updateSkyline(this.nearBuildings, this.worldSpeed * 0.36 * dt, 14);

      const p = this.player;
      const prevBottom = p.y + 66;

      // Actualizar plataformas flotantes
      for (let i = this.floatingPlatforms.length - 1; i >= 0; i--) {
        const pl = this.floatingPlatforms[i];
        pl.x -= this.worldSpeed * dt;
        if (pl.x + pl.w < -100) {
          this.floatingPlatforms.splice(i, 1);
        }
      }

      // Actualizar trampolines y comprobar rebote en el suelo
      for (let i = this.trampolines.length - 1; i >= 0; i--) {
        const tr = this.trampolines[i];
        tr.x -= this.worldSpeed * dt;
        tr.hitbox.x = tr.x + 4;
        if (tr.bounceAnim > 0) {
          tr.bounceAnim = Math.max(0, tr.bounceAnim - dt * 3.5);
        }

        if (p.vy >= -120 && Phaser.Geom.Intersects.RectangleToRectangle(p.hitbox, tr.hitbox)) {
          // Calcular velocidad de impulso segura para no sobrepasar la parte superior (y >= 46)
          const minSafeY = 46;
          const availableRise = Math.max(80, p.y - minSafeY);
          const maxSafeVy = -Math.sqrt(2 * GAME_CONFIG.GRAVITY * availableRise);
          p.vy = Math.max(GAME_CONFIG.TRAMPOLINE_FORCE, maxSafeVy);
          p.jumpsUsed = 1;
          p.state = 'JUMPING';
          tr.bounceAnim = 1;
          SoundFX.trampoline();
          this.spawnBurstParticles(tr.x + tr.w / 2, tr.y, 0xff2a85, 16);
          this.spawnFloatingPopup(tr.x + tr.w / 2, tr.y - 18, '▲ IMPULSO', '#00f5ff');
        }

        if (tr.x + tr.w < -80) {
          this.trampolines.splice(i, 1);
        }
      }

      // Aplicar gravedad
      if (wantSlide && p.vy > -200) {
        p.vy += GAME_CONFIG.GRAVITY * 1.55 * dt;
      } else {
        p.vy += GAME_CONFIG.GRAVITY * dt;
      }
      p.y += p.vy * dt;

      // Tope superior para que el robot nunca salga de la pantalla
      if (p.y < 32) {
        p.y = 32;
        if (p.vy < 0) p.vy = 0;
      }

      const newBottom = p.y + 66;
      const footLeft = p.x + 12;
      const footRight = p.x + 36;

      // Comprobar aterrizaje sobre alguna plataforma flotante
      let landedPlatform = null;
      if (p.vy >= 0 && !wantSlide) {
        for (const pl of this.floatingPlatforms) {
          const withinX = footRight >= pl.x + 4 && footLeft <= pl.x + pl.w - 4;
          if (withinX && prevBottom <= pl.y + 14 && newBottom >= pl.y) {
            landedPlatform = pl;
            break;
          }
        }
      }

      if (landedPlatform) {
        p.y = landedPlatform.y - 66;
        p.vy = 0;
        p.jumpsUsed = 0;
        p.lane = 'UPPER';
        AppState.currentZone = 'FLOTANTE';
        this.coyoteTimer = 0.12;
        p.state = wantSlide ? 'SLIDING' : 'RUNNING';
        if (this.jumpBufferTimer > 0) {
          this.attemptJump(true);
        }
      } else if (p.y >= LANE_Y.STREET - 66) {
        p.y = LANE_Y.STREET - 66;
        p.vy = 0;
        p.jumpsUsed = 0;
        p.lane = 'STREET';
        AppState.currentZone = 'CALLE';
        this.coyoteTimer = 0.12;
        p.state = wantSlide ? 'SLIDING' : 'RUNNING';
        if (wantSlide && !this.wasSlidingLastFrame) {
          SoundFX.slide();
        }
        if (this.jumpBufferTimer > 0) {
          this.attemptJump(true);
        }
      } else {
        p.state = 'JUMPING';
        if (p.y < LANE_Y.UPPER - 10) {
          p.lane = 'UPPER';
          AppState.currentZone = 'FLOTANTE';
        } else {
          p.lane = 'STREET';
          AppState.currentZone = 'CALLE';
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
          0.52 - this.worldSpeed / 2400
        );
        this.spawnTimer = spawned ? interval + Math.random() * 0.05 : 0.12;
      }

      this.platformTimer -= dt;
      if (this.platformTimer <= 0) {
        this.platformTimer = this.spawnFloatingPlatformEvent()
          ? 3.2 + Math.random() * 1.8
          : 0.7;
      }

      this.trampolineTimer -= dt;
      if (this.trampolineTimer <= 0) {
        this.trampolineTimer = this.spawnTrampolineEvent()
          ? 3.8 + Math.random() * 2.2
          : 0.9;
      }

      this.collectibleTimer -= dt;
      if (this.collectibleTimer <= 0) {
        this.spawnCollectibles();
        this.collectibleTimer = 2.4 + Math.random() * 1.3;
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
          if (dist < 480 && dist > 1) {
            const step = Math.min(dist, Math.max(1600, this.worldSpeed + 900) * dt);
            item.x += (dx / dist) * step;
            item.y += (dy / dist) * step;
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

      // 1. Cielo degradado Retrowave
      g.fillGradientStyle(theme.skyTop, theme.skyMid, theme.skyBottom, theme.skyMid, 1);
      g.fillRect(0, 0, width, LANE_Y.STREET);

      // 2. Estrellas titilantes en la zona superior
      for (const st of this.stars) {
        const alpha = 0.35 + 0.6 * Math.abs(Math.sin(this.animTime * 2.2 + st.phase));
        g.fillStyle(0xf8fafc, alpha);
        g.fillCircle(st.x, st.y, st.size);
      }

      // 3. Luna más baja y de color suave parcialmente cubierta por la ciudad
      const moonX = width * 0.62;
      const moonY = LANE_Y.STREET - 108;
      const moonR = 178;

      // Resplandor lunar suave
      g.fillStyle(0xfde68a, 0.09);
      g.fillCircle(moonX, moonY, moonR + 34);
      g.fillStyle(0xf5d0fe, 0.12);
      g.fillCircle(moonX, moonY, moonR + 14);

      // Disco lunar y cráteres suaves (parcialmente cubiertos por cordilleras y edificios)
      g.fillStyle(0xfef3c7, 0.78);
      g.fillCircle(moonX, moonY, moonR);
      g.fillStyle(0xfde68a, 0.56);
      g.fillCircle(moonX + 28, moonY + 20, moonR * 0.84);
      g.fillStyle(0xe9d5ff, 0.24);
      g.fillCircle(moonX - 48, moonY - 44, 32);
      g.fillCircle(moonX + 36, moonY - 60, 22);
      g.fillCircle(moonX - 24, moonY + 28, 38);
      g.fillCircle(moonX + 64, moonY - 12, 18);

      // 4. Cordilleras vectoriales neon detrás de la ciudad
      g.fillStyle(0x160730, 0.9);
      g.fillTriangle(0, LANE_Y.STREET, 160, LANE_Y.STREET - 135, 340, LANE_Y.STREET);
      g.fillTriangle(260, LANE_Y.STREET, 460, LANE_Y.STREET - 165, 680, LANE_Y.STREET);
      g.fillTriangle(620, LANE_Y.STREET, 840, LANE_Y.STREET - 145, 1080, LANE_Y.STREET);
      g.fillTriangle(940, LANE_Y.STREET, 1100, LANE_Y.STREET - 120, width + 80, LANE_Y.STREET);

      g.lineStyle(2, theme.secondary, 0.55);
      g.strokeTriangle(0, LANE_Y.STREET, 160, LANE_Y.STREET - 135, 340, LANE_Y.STREET);
      g.strokeTriangle(260, LANE_Y.STREET, 460, LANE_Y.STREET - 165, 680, LANE_Y.STREET);
      g.strokeTriangle(620, LANE_Y.STREET, 840, LANE_Y.STREET - 145, 1080, LANE_Y.STREET);

      // 5. Horizonte de rascacielos futuristas en dos planos
      this.drawSkylineLayer(g, this.farBuildings, theme.farBuilding, theme.secondary, false);
      this.drawSkylineLayer(g, this.nearBuildings, theme.nearBuilding, theme.accent, true);

      // 6. Suelo Retrowave con rejilla en perspectiva
      wg.fillStyle(theme.streetFill, 1);
      wg.fillRect(0, LANE_Y.STREET, width, height - LANE_Y.STREET);

      wg.lineStyle(4, this.doubleScoreTimer > 0 ? 0xe879f9 : theme.secondary, 1);
      wg.lineBetween(0, LANE_Y.STREET, width, LANE_Y.STREET);
      wg.lineStyle(2, theme.accent, 0.75);
      wg.lineBetween(0, LANE_Y.STREET + 4, width, LANE_Y.STREET + 4);

      const rowOffsets = [18, 42, 74, 115, 166, 224];
      for (let i = 0; i < rowOffsets.length; i++) {
        const ry = LANE_Y.STREET + rowOffsets[i];
        if (ry < height) {
          wg.lineStyle(1.5, theme.secondary, 0.35 + i * 0.06);
          wg.lineBetween(0, ry, width, ry);
        }
      }

      wg.lineStyle(1.5, theme.accent, 0.32);
      for (let i = -4; i <= 16; i++) {
        const topX = (width / 12) * i - this.gridOffset * 0.5;
        const bottomX = width / 2 + (topX - width / 2) * 2.15;
        wg.lineBetween(topX, LANE_Y.STREET, bottomX, height);
      }

      // 7. Plataformas flotantes de energía
      for (const pl of this.floatingPlatforms) {
        const hoverGlow = 0.75 + 0.25 * Math.sin(this.animTime * 7 + pl.bobPhase);
        wg.fillStyle(0x13092b, 0.96);
        wg.fillRoundedRect(pl.x, pl.y, pl.w, pl.h, 8);
        wg.lineStyle(3, theme.accent, hoverGlow);
        wg.strokeRoundedRect(pl.x, pl.y, pl.w, pl.h, 8);

        wg.fillStyle(theme.secondary, 0.7);
        wg.fillRect(pl.x + 12, pl.y + 7, pl.w - 24, 4);

        for (let tx = pl.x + 36; tx < pl.x + pl.w - 28; tx += 120) {
          wg.fillStyle(theme.accent, 0.35);
          wg.fillTriangle(tx - 10, pl.y + pl.h, tx + 10, pl.y + pl.h, tx, pl.y + pl.h + 14);
        }
      }

      // 8. Trampolines en el suelo
      for (const tr of this.trampolines) {
        const compress = tr.bounceAnim * 6;
        const topY = tr.y + compress;

        wg.fillStyle(0x1e1b4b, 1);
        wg.fillRoundedRect(tr.x + 4, tr.y + tr.h - 7, tr.w - 8, 7, 3);

        wg.lineStyle(2.5, theme.accent, 1);
        wg.lineBetween(tr.x + 14, tr.y + tr.h - 7, tr.x + 10, topY + 6);
        wg.lineBetween(tr.x + tr.w - 14, tr.y + tr.h - 7, tr.x + tr.w - 10, topY + 6);

        wg.fillStyle(theme.secondary, 1);
        wg.fillRoundedRect(tr.x, topY, tr.w, 8, 4);
        wg.lineStyle(2, 0xffffff, 0.9);
        wg.strokeRoundedRect(tr.x, topY, tr.w, 8, 4);

        const arrowOffset = (this.animTime * 22) % 10;
        wg.lineStyle(2, theme.accent, 0.85);
        wg.lineBetween(tr.x + tr.w / 2 - 8, topY - 5 - arrowOffset, tr.x + tr.w / 2, topY - 12 - arrowOffset);
        wg.lineBetween(tr.x + tr.w / 2 + 8, topY - 5 - arrowOffset, tr.x + tr.w / 2, topY - 12 - arrowOffset);
      }

      // 9. Monedas y potenciadores con acabado metálico y neón detallado
      for (const item of this.collectibles) {
        const pulse = Math.sin(this.animTime * 6 + item.x * 0.03) * 2.5;
        if (item.kind === 'COIN') {
          const spinWidth = Math.max(4, Math.abs(Math.cos(this.animTime * 5 + item.x * 0.04)) * item.radius);
          eg.fillStyle(0xf59e0b, 0.25);
          eg.fillCircle(item.x, item.y, item.radius + 3 + pulse * 0.4);
          eg.fillStyle(0xf59e0b, 1);
          eg.fillEllipse(item.x + 1.2, item.y + 1.2, spinWidth * 2, item.radius * 2);
          eg.fillStyle(0xfacc15, 1);
          eg.fillEllipse(item.x, item.y, spinWidth * 2, item.radius * 2);
          eg.lineStyle(2, 0xfef08a, 1);
          eg.strokeEllipse(item.x, item.y, spinWidth * 2, item.radius * 2);
          if (spinWidth > 6) {
            eg.lineStyle(1.5, 0xd97706, 0.85);
            eg.strokeEllipse(item.x, item.y, Math.max(2, spinWidth * 1.35), Math.max(4, item.radius * 1.35));
            eg.fillStyle(0xffffff, 0.85);
            eg.fillCircle(item.x - spinWidth * 0.3, item.y - 3, 2);
          }
        } else if (item.kind === 'SHIELD') {
          eg.fillStyle(0x22c55e, 0.26);
          eg.fillCircle(item.x, item.y, item.radius + 6 + pulse);
          eg.fillStyle(0x064e3b, 0.95);
          eg.fillCircle(item.x, item.y, item.radius + 1);
          eg.fillStyle(0x22c55e, 1);
          eg.fillTriangle(
            item.x - 9, item.y - 8,
            item.x + 9, item.y - 8,
            item.x, item.y + 11
          );
          eg.fillStyle(0x052e16, 1);
          eg.fillTriangle(
            item.x - 6, item.y - 5,
            item.x + 6, item.y - 5,
            item.x, item.y + 7
          );
          eg.lineStyle(2, 0x86efac, 0.95);
          eg.strokeCircle(item.x, item.y, item.radius);
        } else if (item.kind === 'DOUBLE_SCORE') {
          const r = item.radius + pulse * 0.6;
          eg.fillStyle(0xe879f9, 0.24);
          eg.fillCircle(item.x, item.y, r + 5);
          eg.fillStyle(0x701a75, 0.96);
          eg.fillCircle(item.x, item.y, r);
          eg.fillStyle(0xf0abfc, 1);
          eg.fillTriangle(item.x, item.y - r + 2, item.x + r - 2, item.y, item.x, item.y + r - 2);
          eg.fillTriangle(item.x, item.y - r + 2, item.x - r + 2, item.y, item.x, item.y + r - 2);
          eg.lineStyle(2, 0xffffff, 0.92);
          eg.strokeCircle(item.x, item.y, r + 2);
        } else if (item.kind === 'MAGNET') {
          eg.fillStyle(0x00f5ff, 0.26);
          eg.fillCircle(item.x, item.y, item.radius + 6 + pulse);
          eg.fillStyle(0x0f172a, 0.96);
          eg.fillRoundedRect(item.x - 13, item.y - 13, 26, 26, 7);
          eg.fillStyle(0x00f5ff, 1);
          eg.fillRoundedRect(item.x - 10, item.y - 10, 7, 20, 3);
          eg.fillRoundedRect(item.x + 3, item.y - 10, 7, 20, 3);
          eg.fillStyle(0xff2a85, 1);
          eg.fillRect(item.x - 10, item.y - 10, 7, 6);
          eg.fillRect(item.x + 3, item.y - 10, 7, 6);
          eg.lineStyle(2, 0xa5f3fc, 0.95);
          eg.strokeRoundedRect(item.x - 13, item.y - 13, 26, 26, 7);
        } else if (item.kind === 'EXTRA_LIFE') {
          eg.fillStyle(0xff2a85, 0.3);
          eg.fillCircle(item.x, item.y, item.radius + 7 + pulse);
          eg.fillStyle(0x881337, 0.96);
          eg.fillCircle(item.x, item.y, item.radius + 1);
          eg.fillStyle(0xff2a85, 1);
          eg.fillCircle(item.x - 5, item.y - 4, 7.5);
          eg.fillCircle(item.x + 5, item.y - 4, 7.5);
          eg.fillTriangle(item.x - 11.5, item.y - 1, item.x + 11.5, item.y - 1, item.x, item.y + 13);
          eg.fillStyle(0xffc2dc, 0.9);
          eg.fillCircle(item.x - 5, item.y - 6, 2.5);
          eg.lineStyle(2, 0xffc2dc, 0.95);
          eg.strokeCircle(item.x, item.y, item.radius);
        }
      }

      // 10. Obstáculos y enemigos con mayor detalle visual
      for (const obs of this.obstacles) {
        if (obs.kind === 'BARRIER') {
          eg.fillStyle(0x090d16, 0.45);
          eg.fillRoundedRect(obs.x + 3, obs.y + 4, obs.w, obs.h, 6);
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.lineStyle(2, 0xfef08a, 0.85);
          eg.strokeRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.fillStyle(0x090d16, 0.85);
          eg.fillRect(obs.x + 5, obs.y + 9, obs.w - 10, 9);
          eg.fillRect(obs.x + 5, obs.y + 27, obs.w - 10, 9);
          eg.fillStyle(0xff2a85, 0.9);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + 44, 3);
        } else if (obs.kind === 'HIGH_DRONE') {
          eg.fillStyle(0xff2a85, 0.24);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w * 0.52);
          eg.fillStyle(0x1e1b4b, 1);
          eg.fillRoundedRect(obs.x + 8, obs.y + 7, obs.w - 16, obs.h - 9, 10);
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 10, obs.y + 8, obs.w - 20, obs.h - 12, 8);
          const rotorW = 16 + Math.sin(this.animTime * 28) * 6;
          eg.lineStyle(2, 0x94a3b8, 0.9);
          eg.lineBetween(obs.x + 14, obs.y + 4, obs.x + 14, obs.y + 9);
          eg.lineBetween(obs.x + obs.w - 14, obs.y + 4, obs.x + obs.w - 14, obs.y + 9);
          eg.fillStyle(0x38bdf8, 1);
          eg.fillRect(obs.x + 14 - rotorW / 2, obs.y + 1, rotorW, 4);
          eg.fillRect(obs.x + obs.w - 14 - rotorW / 2, obs.y + 1, rotorW, 4);
          eg.fillStyle(0x090d16, 1);
          eg.fillRoundedRect(obs.x + 12, obs.y + 13, 18, 8, 4);
          eg.fillStyle(0xfef08a, 1);
          eg.fillCircle(obs.x + 18, obs.y + 17, 3.5);
        } else if (obs.kind === 'SPIKE_TRIO') {
          const spikeW = obs.w / 3;
          eg.fillStyle(0x1e293b, 1);
          eg.fillRoundedRect(obs.x, obs.y + obs.h - 6, obs.w, 6, 2);
          for (let s = 0; s < 3; s++) {
            const sx = obs.x + s * spikeW;
            eg.fillStyle(0x7f1d1d, 1);
            eg.fillTriangle(sx + 2, obs.y + obs.h - 5, sx + spikeW / 2, obs.y, sx + spikeW - 2, obs.y + obs.h - 5);
            eg.fillStyle(obs.color, 1);
            eg.fillTriangle(sx + 3, obs.y + obs.h - 5, sx + spikeW / 2, obs.y + 2, sx + spikeW / 2 + 2, obs.y + obs.h - 5);
            eg.fillStyle(obs.accent, 0.85);
            eg.fillTriangle(sx + 6, obs.y + obs.h - 6, sx + spikeW / 2, obs.y + 8, sx + spikeW / 2, obs.y + obs.h - 6);
          }
        } else if (obs.kind === 'SAW_BLADE') {
          const cx = obs.x + obs.w / 2;
          const cy = obs.y + obs.h / 2;
          const r = obs.w / 2;
          eg.fillStyle(obs.color, 0.22);
          eg.fillCircle(cx, cy, r + 4);
          eg.fillStyle(obs.accent, 1);
          for (let t = 0; t < 8; t++) {
            const ang = this.animTime * 10 + (t * Math.PI) / 4;
            const tx = cx + Math.cos(ang) * (r - 1);
            const ty = cy + Math.sin(ang) * (r - 1);
            eg.fillTriangle(
              tx + Math.cos(ang + 1.4) * 5, ty + Math.sin(ang + 1.4) * 5,
              tx + Math.cos(ang - 1.4) * 5, ty + Math.sin(ang - 1.4) * 5,
              cx + Math.cos(ang) * (r + 3), cy + Math.sin(ang) * (r + 3)
            );
          }
          eg.fillStyle(0x334155, 1);
          eg.fillCircle(cx, cy, r - 5);
          eg.lineStyle(2, obs.color, 1);
          eg.strokeCircle(cx, cy, r - 5);
          eg.fillStyle(0x090d16, 1);
          eg.fillCircle(cx, cy, 8);
          eg.fillStyle(obs.accent, 1);
          eg.fillCircle(cx, cy, 3.5);
        } else if (obs.kind === 'LASER_GATE') {
          eg.fillStyle(0x0f172a, 1);
          eg.fillRoundedRect(obs.x, obs.y, 13, obs.h, 4);
          eg.fillRoundedRect(obs.x + obs.w - 13, obs.y, 13, obs.h, 4);
          eg.lineStyle(1.5, obs.color, 0.95);
          eg.strokeRoundedRect(obs.x, obs.y, 13, obs.h, 4);
          eg.strokeRoundedRect(obs.x + obs.w - 13, obs.y, 13, obs.h, 4);
          const pulseAlpha = 0.65 + 0.35 * Math.sin(this.animTime * 22);
          eg.fillStyle(obs.color, pulseAlpha * 0.45);
          eg.fillRect(obs.x + 11, obs.y + 6, obs.w - 22, 10);
          eg.fillRect(obs.x + 11, obs.y + 19, obs.w - 22, 10);
          eg.fillStyle(obs.color, pulseAlpha);
          eg.fillRect(obs.x + 11, obs.y + 8, obs.w - 22, 6);
          eg.fillRect(obs.x + 11, obs.y + 21, obs.w - 22, 6);
          eg.fillStyle(obs.accent, 1);
          eg.fillRect(obs.x + 11, obs.y + 10, obs.w - 22, 2);
          eg.fillRect(obs.x + 11, obs.y + 23, obs.w - 22, 2);
        } else if (obs.kind === 'SHOCK_PYLON') {
          eg.fillStyle(0x06b6d4, 0.2);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + 10, 14);
          eg.fillStyle(0x0f172a, 1);
          eg.fillRoundedRect(obs.x + 5, obs.y + 6, obs.w - 10, obs.h - 6, 6);
          eg.lineStyle(2, obs.color, 1);
          eg.strokeRoundedRect(obs.x + 5, obs.y + 6, obs.w - 10, obs.h - 6, 6);
          const sparkY = obs.y + 16 + ((this.animTime * 95) % Math.max(12, obs.h - 28));
          eg.fillStyle(obs.accent, 1);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + 9, 6.5);
          eg.fillStyle(0xffffff, 0.9);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + 9, 3);
          eg.fillRect(obs.x + 8, sparkY, obs.w - 16, 4);
        } else if (obs.kind === 'SKITTER_BOT') {
          eg.fillStyle(0x1e1b4b, 1);
          eg.fillRoundedRect(obs.x + 4, obs.y + 4, obs.w - 8, obs.h - 10, 8);
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 6, obs.y + 5, obs.w - 12, obs.h - 13, 7);
          eg.lineStyle(1.5, obs.accent, 0.85);
          eg.strokeRoundedRect(obs.x + 6, obs.y + 5, obs.w - 12, obs.h - 13, 7);
          eg.fillStyle(0x090d16, 1);
          eg.fillRoundedRect(obs.x + 7, obs.y + 9, 17, 9, 4);
          eg.fillStyle(obs.accent, 1);
          eg.fillCircle(obs.x + 12, obs.y + 13.5, 3.2);
          eg.fillCircle(obs.x + 19, obs.y + 13.5, 2);
          const legOffset = Math.sin(this.animTime * 26) * 4.5;
          eg.lineStyle(3, obs.accent, 1);
          eg.lineBetween(obs.x + 12, obs.y + obs.h - 6, obs.x + 7 + legOffset, obs.y + obs.h);
          eg.lineBetween(obs.x + obs.w / 2, obs.y + obs.h - 6, obs.x + obs.w / 2 - legOffset * 0.6, obs.y + obs.h);
          eg.lineBetween(obs.x + obs.w - 12, obs.y + obs.h - 6, obs.x + obs.w - 7 - legOffset, obs.y + obs.h);
        } else if (obs.kind === 'WAVE_DRONE') {
          eg.fillStyle(0x10b981, 0.22);
          eg.fillCircle(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w * 0.5);
          eg.fillStyle(0x064e3b, 1);
          eg.fillRoundedRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 8, 9);
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 8, obs.y + 7, obs.w - 16, obs.h - 11, 8);
          const rotorW = 16 + Math.cos(this.animTime * 30) * 6;
          eg.fillStyle(obs.accent, 1);
          eg.fillRect(obs.x + obs.w / 2 - rotorW / 2, obs.y + 1, rotorW, 4);
          eg.fillStyle(0x022c22, 1);
          eg.fillCircle(obs.x + 17, obs.y + 16, 5.5);
          eg.fillStyle(0xfef08a, 1);
          eg.fillCircle(obs.x + 16, obs.y + 16, 2.8);
          eg.fillStyle(0x34d399, 0.9);
          eg.fillCircle(obs.x + 34, obs.y + 16, 2.5);
        } else if (obs.kind === 'JUMPER_MECH') {
          const isPreparingJump = obs.telegraphTimer > 0;
          const crouchOffset = isPreparingJump ? 6 : 0;
          eg.fillStyle(0x1e293b, 1);
          eg.fillRoundedRect(
            obs.x + 4,
            obs.y + 3 + crouchOffset,
            obs.w - 8,
            obs.h - 11 - crouchOffset,
            8
          );
          eg.fillStyle(isPreparingJump ? 0xffffff : obs.color, 1);
          eg.fillRoundedRect(
            obs.x + 6,
            obs.y + 5 + crouchOffset,
            obs.w - 12,
            obs.h - 14 - crouchOffset,
            7
          );
          eg.fillStyle(0x090d16, 1);
          eg.fillRoundedRect(obs.x + 8, obs.y + 10 + crouchOffset, 18, 9, 4);
          eg.fillStyle(isPreparingJump ? 0x38bdf8 : obs.accent, 1);
          eg.fillCircle(obs.x + 14, obs.y + 14.5 + crouchOffset, isPreparingJump ? 5 : 3.5);
          eg.fillStyle(0x94a3b8, 1);
          eg.fillRoundedRect(obs.x + 9, obs.y + obs.h - 9, 9, 9, 2);
          eg.fillRoundedRect(obs.x + obs.w - 18, obs.y + obs.h - 9, 9, 9, 2);
          eg.fillStyle(obs.accent, 0.9);
          eg.fillRect(obs.x + 10, obs.y + obs.h - 3, 7, 2);
          eg.fillRect(obs.x + obs.w - 17, obs.y + obs.h - 3, 7, 2);
        } else {
          eg.fillStyle(0x0f172a, 1);
          eg.fillRoundedRect(obs.x, obs.y, obs.w, obs.h, 6);
          eg.fillStyle(obs.color, 1);
          eg.fillRoundedRect(obs.x + 2, obs.y + 2, obs.w - 4, obs.h - 4, 5);
          eg.lineStyle(2, 0xe0f2fe, 0.9);
          eg.strokeRect(obs.x + 7, obs.y + 7, obs.w - 14, obs.h - 14);
          eg.fillStyle(0x090d16, 0.75);
          eg.fillRect(obs.x + 12, obs.y + 12, obs.w - 24, obs.h - 24);
        }
      }

      // 11. Robot jugador con aspecto cibernético mejorado
      const p = this.player;
      const floorY = p.lane === 'UPPER' ? LANE_Y.UPPER : LANE_Y.STREET;
      const showPlayer =
        this.invulnFlashTimer <= 0 || Math.floor(this.invulnFlashTimer * 18) % 2 === 0;

      if (showPlayer) {
        const neonCore = this.doubleScoreTimer > 0 ? 0xe879f9 : theme.accent;
        const neonTrim = theme.secondary;

        if (p.state === 'SLIDING') {
          const slideY = floorY - 30;
          eg.fillStyle(neonTrim, 0.45);
          eg.fillTriangle(p.x - 16, slideY + 14, p.x + 4, slideY + 8, p.x + 4, slideY + 22);

          eg.fillStyle(0x1e293b, 1);
          eg.fillRoundedRect(p.x + 2, slideY + 4, 52, 23, 8);
          eg.lineStyle(2, neonCore, 1);
          eg.strokeRoundedRect(p.x + 2, slideY + 4, 52, 23, 8);

          eg.fillStyle(0x090218, 1);
          eg.fillRoundedRect(p.x + 29, slideY + 7, 21, 11, 5);
          eg.fillStyle(neonCore, 1);
          eg.fillRoundedRect(p.x + 34, slideY + 10, 14, 5, 2);

          eg.fillStyle(neonTrim, 1);
          eg.fillRoundedRect(p.x + 6, slideY + 25, 16, 4, 2);
          eg.fillRoundedRect(p.x + 34, slideY + 25, 16, 4, 2);
        } else {
          const stride = p.state === 'JUMPING' ? 3.5 : Math.sin(this.animTime * 16) * 4;
          const isDoubleJumpJetActive = p.state === 'JUMPING' && p.jumpsUsed >= 2;
          const jetFlameLen = isDoubleJumpJetActive
            ? 18 + Math.sin(this.animTime * 42) * 7
            : 0;

          // Mochila Jet Pack en la espalda del robot
          eg.fillStyle(isDoubleJumpJetActive ? 0x1e1b4b : 0x334155, 1);
          eg.fillRoundedRect(p.x - 1, p.y + 22, 11, 23, 4);
          eg.lineStyle(2, isDoubleJumpJetActive ? neonCore : 0x64748b, 0.95);
          eg.strokeRoundedRect(p.x - 1, p.y + 22, 11, 23, 4);
          eg.fillStyle(isDoubleJumpJetActive ? neonCore : 0x475569, 1);
          eg.fillRect(p.x + 1, p.y + 27, 7, 4);
          eg.fillStyle(0x0f172a, 1);
          eg.fillRect(p.x + 1, p.y + 44, 7, 3);

          // Llama potente del jet pack solo cuando está activo el doble salto
          if (isDoubleJumpJetActive) {
            eg.fillStyle(neonTrim, 0.45);
            eg.fillCircle(p.x + 4.5, p.y + 52, 10 + Math.sin(this.animTime * 36) * 2.5);
            eg.fillStyle(neonTrim, 0.95);
            eg.fillTriangle(
              p.x - 2,
              p.y + 47,
              p.x + 11,
              p.y + 47,
              p.x + 4.5,
              p.y + 47 + jetFlameLen
            );
            eg.fillStyle(0xfef08a, 1);
            eg.fillTriangle(
              p.x + 1.5,
              p.y + 47,
              p.x + 7.5,
              p.y + 47,
              p.x + 4.5,
              p.y + 47 + jetFlameLen * 0.65
            );
          }

          eg.fillStyle(0x334155, 1);
          eg.fillRoundedRect(p.x + 12, p.y + 47, 9, 13 + Math.max(0, stride), 3);
          eg.fillRoundedRect(p.x + 27, p.y + 47, 9, 13 + Math.max(0, -stride), 3);

          eg.fillStyle(0x0f172a, 1);
          eg.fillRoundedRect(p.x + 9, p.y + 56 + Math.max(0, stride), 15, 7, 3);
          eg.fillRoundedRect(p.x + 25, p.y + 56 + Math.max(0, -stride), 15, 7, 3);
          eg.fillStyle(neonCore, 1);
          eg.fillRect(p.x + 10, p.y + 61 + Math.max(0, stride), 13, 2);
          eg.fillRect(p.x + 26, p.y + 61 + Math.max(0, -stride), 13, 2);

          eg.fillStyle(0x475569, 1);
          eg.fillRoundedRect(p.x + 5, p.y + 25, 8, 20, 4);

          eg.fillStyle(0x1e293b, 1);
          eg.fillRoundedRect(p.x + 9, p.y + 23, 30, 27, 7);
          eg.lineStyle(2, neonCore, 0.95);
          eg.strokeRoundedRect(p.x + 9, p.y + 23, 30, 27, 7);

          eg.fillStyle(0x090218, 1);
          eg.fillRoundedRect(p.x + 15, p.y + 28, 18, 14, 4);
          eg.fillStyle(neonTrim, 1);
          eg.fillCircle(p.x + 24, p.y + 35, 4);
          eg.fillStyle(neonCore, 1);
          eg.fillCircle(p.x + 24, p.y + 35, 2);

          eg.fillStyle(0x64748b, 1);
          eg.fillRoundedRect(p.x + 33, p.y + 24, 9, 21, 4);
          eg.fillStyle(neonTrim, 1);
          eg.fillRoundedRect(p.x + 33, p.y + 23, 9, 5, 2);

          eg.fillStyle(0xf1f5f9, 1);
          eg.fillRoundedRect(p.x + 8, p.y + 4, 32, 22, 9);
          eg.lineStyle(2, neonCore, 1);
          eg.strokeRoundedRect(p.x + 8, p.y + 4, 32, 22, 9);

          eg.fillStyle(0x090218, 1);
          eg.fillRoundedRect(p.x + 13, p.y + 9, 25, 11, 5);
          eg.fillStyle(neonCore, 1);
          eg.fillRoundedRect(p.x + 16, p.y + 12, 19, 4, 2);

          eg.fillStyle(neonTrim, 1);
          eg.fillRoundedRect(p.x + 10, p.y + 11, 4, 8, 2);
        }

        if (p.state === 'JUMPING' && p.jumpsUsed < p.maxJumps) {
          eg.lineStyle(2, 0xfbbf24, 0.9);
          eg.lineBetween(p.x + 10, p.y + 70, p.x + 38, p.y + 70);
        }

        if (this.hasShield) {
          eg.lineStyle(3, 0x22c55e, 0.85);
          if (p.state === 'SLIDING') {
            eg.strokeRoundedRect(p.x - 5, floorY - 37, 64, 40, 12);
          } else {
            eg.strokeRoundedRect(p.x - 6, p.y - 8, 58, 78, 14);
          }
        }
      }

      let barY = 18;
      if (this.doubleScoreTimer > 0) {
        const ratio = Phaser.Math.Clamp(this.doubleScoreTimer / 10, 0, 1);
        eg.fillStyle(0x110726, 0.85);
        eg.fillRoundedRect(18, barY, 150, 12, 6);
        eg.fillStyle(0xe879f9, 0.95);
        eg.fillRoundedRect(20, barY + 2, 146 * ratio, 8, 4);
        barY += 18;
      }
      if (this.magnetTimer > 0) {
        const ratio = Phaser.Math.Clamp(this.magnetTimer / 10, 0, 1);
        eg.fillStyle(0x110726, 0.85);
        eg.fillRoundedRect(18, barY, 150, 12, 6);
        eg.fillStyle(0x00f5ff, 0.95);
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
        g.fillStyle(bodyColor, 1);
        g.fillRect(b.x, topY, b.w, b.h);

        if (b.roofType === 1) {
          g.fillRect(b.x + 12, topY - 14, b.w - 24, 14);
        } else if (b.roofType === 2) {
          g.fillTriangle(b.x, topY, b.x + b.w, topY, b.x + b.w / 2, topY - 18);
        }

        if (drawNeonEdges) {
          g.lineStyle(1.5, windowColor, 0.45);
          g.strokeRect(b.x, topY, b.w, b.h);
          if (b.hasAntenna) {
            g.lineBetween(b.x + b.w / 2, topY, b.x + b.w / 2, topY - 26);
            g.fillStyle(0xff2a85, 0.95);
            g.fillCircle(b.x + b.w / 2, topY - 28, 3.5);
          }
          if (b.hasNeonSign) {
            g.fillStyle(b.signColor, 0.85);
            g.fillRoundedRect(b.x + 8, topY + 18, b.w - 16, 7, 2);
          }
        }

        g.fillStyle(windowColor, drawNeonEdges ? 0.34 : 0.18);
        for (let r = 0; r < b.windowRows; r++) {
          for (let c = 0; c < b.windowCols; c++) {
            if ((r + c + Math.floor(b.w)) % 3 === 0) {
              g.fillRect(b.x + 10 + c * 17, topY + 30 + r * 22, 8, 11);
            }
          }
        }
      }
    }
  }

  return [MenuScene, RunnerScene];
};
