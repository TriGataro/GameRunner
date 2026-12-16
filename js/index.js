/**
 * NEON RUNNER - Edición Rampas & Niveles de Elevación
 * Arquitectura: Phaser 3 + Web Audio API + localStorage
 * Reglas de terreno:
 * - Nivel Principal (0) como eje de referencia constante.
 * - Rampas ascendentes y descendentes entre tramos planos.
 * - Límite estricto: máximo +2 niveles hacia arriba y -2 hacia abajo.
 * - Cambio dinámico de fondo y paleta visual según la elevación actual.
 */

const STORAGE_KEY = 'neon_runner_high_score_v2';

// Sintetizador Web Audio API sin dependencias externas
class CyberSynth {
    constructor() {
        this.enabled = true;
        this.ctx = null;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playTone(freqStart, freqEnd, duration, type = 'sawtooth', gainVal = 0.12) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), this.ctx.currentTime + duration);

        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    jump() { this.playTone(190, 520, 0.16, 'square', 0.1); }
    shoot() { this.playTone(780, 180, 0.12, 'sawtooth', 0.09); }
    hit() { this.playTone(140, 45, 0.25, 'sawtooth', 0.16); }
    levelShift(up) {
        if (up) this.playTone(320, 640, 0.14, 'triangle', 0.08);
        else this.playTone(440, 220, 0.14, 'triangle', 0.08);
    }
}

const synth = new CyberSynth();

// Temas de color por cada nivel de elevación (-2 a +2 respecto al Nivel Principal 0)
const ELEVATION_THEMES = {
    2: {
        label: '+2 // ESTRATOSFERA NEÓN',
        badgeClass: 'lvl-2',
        bgTop: 0x062846,
        bgBottom: 0x0284c7,
        grid: 0x38bdf8,
        groundFill: 0x075985,
        groundLine: 0x7dd3fc
    },
    1: {
        label: '+1 // TERRAZA ALTA',
        badgeClass: 'lvl-1',
        bgTop: 0x052e2b,
        bgBottom: 0x047857,
        grid: 0x10b981,
        groundFill: 0x065f46,
        groundLine: 0x34d399
    },
    0: {
        label: '0 // NIVEL PRINCIPAL',
        badgeClass: 'lvl-0',
        bgTop: 0x090d16,
        bgBottom: 0x162032,
        grid: 0x00f0ff,
        groundFill: 0x111827,
        groundLine: 0xfacc15
    },
    '-1': {
        label: '-1 // SUBSUELO INDUSTRIAL',
        badgeClass: 'lvl--1',
        bgTop: 0x2c1006,
        bgBottom: 0x7c2d12,
        grid: 0xfb923c,
        groundFill: 0x431407,
        groundLine: 0xfdba74
    },
    '-2': {
        label: '-2 // NÚCLEO ABISMAL',
        badgeClass: 'lvl--2',
        bgTop: 0x240414,
        bgBottom: 0x500724,
        grid: 0xff0055,
        groundFill: 0x3b071c,
        groundLine: 0xff4d88
    }
};

class NeonRunnerScene extends Phaser.Scene {
    constructor() {
        super('NeonRunnerScene');
    }

    init() {
        this.baseGroundY = 260;     // Altura Y del Nivel Principal (0)
        this.levelStepY = 62;       // Desplazamiento vertical por nivel (+1 / -1)
        this.maxUp = 2;             // Límite superior (+2)
        this.maxDown = -2;          // Límite inferior (-2)

        this.scrollSpeed = 340;
        this.gravity = 1650;
        this.jumpVelocity = -620;

        this.segments = [];
        this.lastGeneratedLevel = 0;
        this.currentLevel = 0;

        this.score = 0;
        this.highScore = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
        this.isGameOver = false;
        this.gridOffset = 0;

        // Colores interpolados para transición suave del fondo
        this.curTopColor = Phaser.Display.Color.ValueToColor(ELEVATION_THEMES[0].bgTop);
        this.curBotColor = Phaser.Display.Color.ValueToColor(ELEVATION_THEMES[0].bgBottom);
    }

    create() {
        const { width, height } = this.scale;

        // Capas gráficas
        this.bgGraphics = this.add.graphics();
        this.terrainGraphics = this.add.graphics();

        // Grupos de entidades (proyectiles y drones enemigos)
        this.bullets = [];
        this.enemies = [];

        // Inicializar terreno desde Nivel Principal (0)
        this.segments.push({
            type: 'flat',
            startX: 0,
            endX: 520,
            startLevel: 0,
            endLevel: 0,
            startY: this.levelToY(0),
            endY: this.levelToY(0)
        });
        while (this.getLastSegmentEndX() < width + 600) {
            this.spawnNextSegment();
        }

        // Jugador (Runner Cyberpunk)
        this.player = {
            x: 150,
            y: this.levelToY(0) - 34,
            w: 30,
            h: 34,
            vy: 0,
            grounded: true
        };
        this.playerGraphics = this.add.graphics();

        // Banner de Game Over dentro del canvas
        this.gameOverText = this.add.text(width / 2, height / 2 - 20, 'SISTEMA CAÍDO\n[ESPACIO O CLICK PARA REINICIAR]', {
            fontFamily: 'Courier New, monospace',
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#ff0055',
            align: 'center',
            backgroundColor: 'rgba(7, 9, 14, 0.85)',
            padding: { x: 20, y: 14 }
        }).setOrigin(0.5).setVisible(false);

        // Temporizador de aparición de drones enemigos
        this.enemyTimer = this.time.addEvent({
            delay: 1900,
            callback: this.spawnEnemy,
            callbackScope: this,
            loop: true
        });

        // Controles de teclado y puntero
        this.input.keyboard.on('keydown-SPACE', () => this.handlePrimaryAction());
        this.input.keyboard.on('keydown-UP', () => this.handlePrimaryAction());
        this.input.keyboard.on('keydown-Z', () => this.firePulse());
        this.input.on('pointerdown', (pointer) => {
            if (pointer.rightButtonDown()) {
                this.firePulse();
            } else {
                this.handlePrimaryAction();
            }
        });

        this.updateHUD();
    }

    levelToY(level) {
        return this.baseGroundY - (level * this.levelStepY);
    }

    yToClampedLevel(y) {
        const raw = Math.round((this.baseGroundY - y) / this.levelStepY);
        return Phaser.Math.Clamp(raw, this.maxDown, this.maxUp);
    }

    getLastSegmentEndX() {
        return this.segments.length ? this.segments[this.segments.length - 1].endX : 0;
    }

    /**
     * Genera el siguiente tramo respetando estrictamente el rango [-2, +2]
     * respecto al nivel principal (0).
     */
    spawnNextSegment() {
        const startX = this.getLastSegmentEndX();
        const startLevel = this.lastGeneratedLevel;
        const prevSeg = this.segments[this.segments.length - 1];

        // Alternar tramos planos con rampas para legibilidad y ritmo arcade
        let type = 'flat';
        if (prevSeg && prevSeg.type === 'flat') {
            const candidates = [];
            if (startLevel < this.maxUp) candidates.push('ramp_up');
            if (startLevel > this.maxDown) candidates.push('ramp_down');
            if (candidates.length > 0 && Math.random() < 0.78) {
                type = Phaser.Utils.Array.GetRandom(candidates);
            }
        }

        let endLevel = startLevel;
        let segLength = Phaser.Math.Between(210, 310);

        if (type === 'ramp_up') {
            endLevel = startLevel + 1;
            segLength = 175;
        } else if (type === 'ramp_down') {
            endLevel = startLevel - 1;
            segLength = 175;
        }

        this.segments.push({
            type,
            startX,
            endX: startX + segLength,
            startLevel,
            endLevel,
            startY: this.levelToY(startLevel),
            endY: this.levelToY(endLevel)
        });

        this.lastGeneratedLevel = endLevel;
    }

    getGroundYAt(x) {
        for (const seg of this.segments) {
            if (x >= seg.startX && x <= seg.endX) {
                const t = (x - seg.startX) / (seg.endX - seg.startX);
                return seg.startY + t * (seg.endY - seg.startY);
            }
        }
        return this.baseGroundY;
    }

    handlePrimaryAction() {
        if (this.isGameOver) {
            this.scene.restart();
            return;
        }
        if (this.player.grounded) {
            this.player.vy = this.jumpVelocity;
            this.player.grounded = false;
            synth.jump();
        }
    }

    firePulse() {
        if (this.isGameOver) return;
        synth.shoot();
        this.bullets.push({
            x: this.player.x + this.player.w + 4,
            y: this.player.y + this.player.h * 0.45,
            w: 16,
            h: 5,
            speed: 720
        });
    }

    spawnEnemy() {
        if (this.isGameOver) return;
        const spawnX = this.scale.width + 40;
        const groundY = this.getGroundYAt(spawnX);
        const flying = Math.random() < 0.45;
        this.enemies.push({
            x: spawnX,
            y: flying ? groundY - 68 : groundY - 28,
            w: 28,
            h: 28,
            speed: this.scrollSpeed + (flying ? 95 : 20),
            flying
        });
    }

    update(time, delta) {
        const dt = Math.min(delta / 1000, 0.05);
        if (this.isGameOver) return;

        // Incrementar velocidad y puntaje progresivamente
        this.scrollSpeed = Math.min(560, this.scrollSpeed + dt * 4.5);
        this.score += dt * 25;
        const intScore = Math.floor(this.score);
        if (intScore > this.highScore) {
            this.highScore = intScore;
            localStorage.setItem(STORAGE_KEY, String(this.highScore));
        }

        // Desplazar terreno
        const dx = this.scrollSpeed * dt;
        this.gridOffset = (this.gridOffset + dx * 0.45) % 45;

        for (const seg of this.segments) {
            seg.startX -= dx;
            seg.endX -= dx;
        }
        while (this.segments.length && this.segments[0].endX < -120) {
            this.segments.shift();
        }
        while (this.getLastSegmentEndX() < this.scale.width + 500) {
            this.spawnNextSegment();
        }

        // Física del jugador sobre planos y rampas
        this.player.vy += this.gravity * dt;
        this.player.y += this.player.vy * dt;

        const centerX = this.player.x + this.player.w / 2;
        const groundY = this.getGroundYAt(centerX);

        if (this.player.y + this.player.h >= groundY) {
            this.player.y = groundY - this.player.h;
            this.player.vy = 0;
            this.player.grounded = true;
        } else {
            this.player.grounded = false;
        }

        // Detectar cambio de nivel respecto al Nivel Principal (0)
        const detectedLevel = this.yToClampedLevel(groundY);
        if (detectedLevel !== this.currentLevel) {
            const wentUp = detectedLevel > this.currentLevel;
            this.currentLevel = detectedLevel;
            synth.levelShift(wentUp);
        }

        // Actualizar proyectiles
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.x += b.speed * dt;
            if (b.x > this.scale.width + 50) {
                this.bullets.splice(i, 1);
            }
        }

        // Actualizar enemigos y colisiones
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            e.x -= e.speed * dt;

            if (!e.flying) {
                e.y = this.getGroundYAt(e.x + e.w / 2) - e.h;
            }

            // Impacto de bala
            let destroyed = false;
            for (let j = this.bullets.length - 1; j >= 0; j--) {
                const b = this.bullets[j];
                if (this.checkAABB(b, e)) {
                    this.bullets.splice(j, 1);
                    this.enemies.splice(i, 1);
                    this.score += 50;
                    synth.hit();
                    destroyed = true;
                    break;
                }
            }
            if (destroyed) continue;

            // Colisión con jugador (hitbox ajustada)
            const hitboxPlayer = {
                x: this.player.x + 5,
                y: this.player.y + 4,
                w: this.player.w - 10,
                h: this.player.h - 8
            };
            if (this.checkAABB(hitboxPlayer, e)) {
                this.triggerGameOver();
                return;
            }

            if (e.x < -60) {
                this.enemies.splice(i, 1);
            }
        }

        this.updateHUD();
        this.renderScene();
    }

    checkAABB(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    triggerGameOver() {
        this.isGameOver = true;
        synth.hit();
        this.gameOverText.setVisible(true);
        this.renderScene();
    }

    updateHUD() {
        const theme = ELEVATION_THEMES[this.currentLevel] || ELEVATION_THEMES[0];
        const lvlEl = document.getElementById('hud-level');
        const scoreEl = document.getElementById('hud-score');
        const highEl = document.getElementById('hud-high');

        if (lvlEl) {
            lvlEl.textContent = theme.label;
            lvlEl.className = `hud-badge ${theme.badgeClass}`;
        }
        if (scoreEl) scoreEl.textContent = String(Math.floor(this.score)).padStart(5, '0');
        if (highEl) highEl.textContent = String(this.highScore).padStart(5, '0');
    }

    renderScene() {
        const { width, height } = this.scale;
        const theme = ELEVATION_THEMES[this.currentLevel] || ELEVATION_THEMES[0];

        // 1. Transición dinámica de fondo según el nivel
        const targetTop = Phaser.Display.Color.ValueToColor(theme.bgTop);
        const targetBot = Phaser.Display.Color.ValueToColor(theme.bgBottom);

        this.curTopColor = Phaser.Display.Color.Interpolate.ColorWithColor(this.curTopColor, targetTop, 100, 8);
        this.curBotColor = Phaser.Display.Color.Interpolate.ColorWithColor(this.curBotColor, targetBot, 100, 8);

        const topInt = Phaser.Display.Color.GetColor(this.curTopColor.r, this.curTopColor.g, this.curTopColor.b);
        const botInt = Phaser.Display.Color.GetColor(this.curBotColor.r, this.curBotColor.g, this.curBotColor.b);

        this.bgGraphics.clear();
        this.bgGraphics.fillGradientStyle(topInt, topInt, botInt, botInt, 1);
        this.bgGraphics.fillRect(0, 0, width, height);

        // Cuadrícula cyberpunk parallax
        this.bgGraphics.lineStyle(1, theme.grid, 0.14);
        for (let x = -this.gridOffset; x < width; x += 45) {
            this.bgGraphics.beginPath();
            this.bgGraphics.moveTo(x, 0);
            this.bgGraphics.lineTo(x, height);
            this.bgGraphics.strokePath();
        }
        for (let y = 0; y < height; y += 45) {
            this.bgGraphics.beginPath();
            this.bgGraphics.moveTo(0, y);
            this.bgGraphics.lineTo(width, y);
            this.bgGraphics.strokePath();
        }

        // 2. Línea guía del Nivel Principal (Nivel 0) como referencia permanente
        const refY = this.levelToY(0);
        this.bgGraphics.lineStyle(2, 0xfacc15, 0.35);
        for (let x = 0; x < width; x += 20) {
            this.bgGraphics.beginPath();
            this.bgGraphics.moveTo(x, refY);
            this.bgGraphics.lineTo(x + 10, refY);
            this.bgGraphics.strokePath();
        }

        // 3. Terreno con rampas hacia arriba y hacia abajo
        this.terrainGraphics.clear();
        for (const seg of this.segments) {
            this.terrainGraphics.fillStyle(theme.groundFill, 0.92);
            this.terrainGraphics.beginPath();
            this.terrainGraphics.moveTo(seg.startX, seg.startY);
            this.terrainGraphics.lineTo(seg.endX, seg.endY);
            this.terrainGraphics.lineTo(seg.endX, height);
            this.terrainGraphics.lineTo(seg.startX, height);
            this.terrainGraphics.closePath();
            this.terrainGraphics.fillPath();

            // Borde neón superior
            const strokeColor = seg.type === 'ramp_up' ? 0x38bdf8 : (seg.type === 'ramp_down' ? 0xff0055 : theme.groundLine);
            this.terrainGraphics.lineStyle(4, strokeColor, 1);
            this.terrainGraphics.beginPath();
            this.terrainGraphics.moveTo(seg.startX, seg.startY);
            this.terrainGraphics.lineTo(seg.endX, seg.endY);
            this.terrainGraphics.strokePath();
        }

        // 4. Jugador, proyectiles y enemigos
        this.playerGraphics.clear();

        // Jugador
        this.playerGraphics.fillStyle(0x00f0ff, 1);
        this.playerGraphics.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);
        this.playerGraphics.fillStyle(0x090d16, 1);
        this.playerGraphics.fillRect(this.player.x + 16, this.player.y + 7, 10, 6);

        // Balas
        this.playerGraphics.fillStyle(0xfacc15, 1);
        for (const b of this.bullets) {
            this.playerGraphics.fillRect(b.x, b.y, b.w, b.h);
        }

        // Enemigos
        this.playerGraphics.fillStyle(0xff0055, 1);
        for (const e of this.enemies) {
            this.playerGraphics.fillRect(e.x, e.y, e.w, e.h);
            this.playerGraphics.fillStyle(0xffffff, 0.9);
            this.playerGraphics.fillRect(e.x + 5, e.y + 8, 6, 5);
            this.playerGraphics.fillStyle(0xff0055, 1);
        }
    }
}

// Inicialización de Phaser 3
const gameConfig = {
    type: Phaser.AUTO,
    width: 900,
    height: 450,
    parent: 'game-mount',
    backgroundColor: '#090d16',
    scene: [NeonRunnerScene]
};

const game = new Phaser.Game(gameConfig);

// Botones UI externos
document.getElementById('btn-audio').addEventListener('click', (e) => {
    synth.enabled = !synth.enabled;
    e.target.textContent = `SFX: ${synth.enabled ? 'ON' : 'OFF'}`;
});

document.getElementById('btn-share').addEventListener('click', async () => {
    const high = localStorage.getItem(STORAGE_KEY) || '0';
    const shareData = {
        title: 'Neon Runner',
        text: `¡Alcancé ${high} puntos en Neon Runner navegando entre niveles -2 y +2!`
    };
    if (navigator.share) {
        try { await navigator.share(shareData); } catch (_) {}
    } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareData.text);
        alert('Récord copiado al portapapeles: ' + shareData.text);
    }
});

document.getElementById('touch-jump').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const scene = game.scene.getScene('NeonRunnerScene');
    if (scene) scene.handlePrimaryAction();
});

document.getElementById('touch-fire').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const scene = game.scene.getScene('NeonRunnerScene');
    if (scene) scene.firePulse();
});
