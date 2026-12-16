/**
 * Motor 2D con generación procedural de rampas hacia arriba y hacia abajo.
 * Restricción de elevación: [-2, +2] respecto al nivel principal (0).
 * El fondo cambia dinámicamente según el nivel de elevación actual.
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const elevationDisplay = document.getElementById('elevation-display');
const scoreDisplay = document.getElementById('score-display');
const restartBtn = document.getElementById('restart-btn');

// Configuración del mundo y reglas de niveles
const CONFIG = {
    gravity: 0.65,
    jumpForce: -12.5,
    speed: 5.5,
    baseGroundY: 260,      // Altura Y en pantalla del Nivel Principal (0)
    levelStepY: 65,        // Diferencia vertical en píxeles por cada nivel (+1 / -1)
    maxUpLevels: 2,        // Máximo +2 niveles sobre el principal
    maxDownLevels: -2,     // Máximo -2 niveles bajo el principal
    segmentWidth: 220,     // Ancho de tramo plano
    rampWidth: 160         // Ancho de rampa inclinada
};

// Paletas de fondo según el nivel de elevación (-2 a +2)
const LEVEL_THEMES = {
    2: {
        name: 'Nivel +2 (Cielo Alto)',
        cssClass: 'level-pos-2',
        skyTop: '#0c4a6e',
        skyBottom: '#0284c7',
        gridColor: 'rgba(186, 230, 253, 0.16)',
        groundFill: '#0369a1',
        groundStroke: '#38bdf8'
    },
    1: {
        name: 'Nivel +1 (Elevado)',
        cssClass: 'level-pos-1',
        skyTop: '#064e3b',
        skyBottom: '#059669',
        gridColor: 'rgba(167, 243, 208, 0.14)',
        groundFill: '#047857',
        groundStroke: '#34d399'
    },
    0: {
        name: 'Nivel 0 (Principal)',
        cssClass: 'level-0',
        skyTop: '#0f172a',
        skyBottom: '#1e293b',
        gridColor: 'rgba(148, 163, 184, 0.12)',
        groundFill: '#1e293b',
        groundStroke: '#facc15'
    },
    '-1': {
        name: 'Nivel -1 (Subterráneo)',
        cssClass: 'level-neg-1',
        skyTop: '#431407',
        skyBottom: '#7c2d12',
        gridColor: 'rgba(253, 186, 116, 0.12)',
        groundFill: '#5c1d0c',
        groundStroke: '#fb923c'
    },
    '-2': {
        name: 'Nivel -2 (Abismo Profundo)',
        cssClass: 'level-neg-2',
        skyTop: '#2e0219',
        skyBottom: '#4c0519',
        gridColor: 'rgba(253, 164, 175, 0.12)',
        groundFill: '#3b0414',
        groundStroke: '#f43f5e'
    }
};

// Estado del juego
let segments = [];
let lastGeneratedLevel = 0;
let distance = 0;
let currentElevation = 0;

// Interpolación suave de color para transiciones de fondo
let currentBgTop = { r: 15, g: 23, b: 42 };
let currentBgBottom = { r: 30, g: 41, b: 59 };

// Jugador
const player = {
    x: 150,
    y: 200,
    width: 32,
    height: 32,
    vy: 0,
    grounded: false
};

function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return {
        r: parseInt(clean.substring(0, 2), 16),
        g: parseInt(clean.substring(2, 4), 16),
        b: parseInt(clean.substring(4, 6), 16)
    };
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function levelToScreenY(level) {
    // Subir de nivel disminuye Y en canvas; bajar aumenta Y
    return CONFIG.baseGroundY - (level * CONFIG.levelStepY);
}

function screenYToNearestLevel(y) {
    const rawLevel = Math.round((CONFIG.baseGroundY - y) / CONFIG.levelStepY);
    return Math.max(CONFIG.maxDownLevels, Math.min(CONFIG.maxUpLevels, rawLevel));
}

/**
 * Genera el siguiente segmento del terreno respetando los límites [-2, +2].
 */
function addNextSegment() {
    const startX = segments.length === 0 ? 0 : segments[segments.length - 1].endX;
    const startLevel = lastGeneratedLevel;

    // Decidir si el próximo tramo es plano, rampa arriba o rampa abajo
    const options = ['flat'];
    if (startLevel < CONFIG.maxUpLevels) {
        options.push('ramp_up');
    }
    if (startLevel > CONFIG.maxDownLevels) {
        options.push('ramp_down');
    }

    // Evitar dos rampas seguidas sin tramo plano intermedio para mejor jugabilidad
    const prevType = segments.length > 0 ? segments[segments.length - 1].type : 'flat';
    let chosenType = 'flat';
    if (prevType === 'flat' && options.length > 1) {
        const rampOptions = options.filter(o => o !== 'flat');
        chosenType = rampOptions[Math.floor(Math.random() * rampOptions.length)];
    }

    let endLevel = startLevel;
    let width = CONFIG.segmentWidth;

    if (chosenType === 'ramp_up') {
        endLevel = startLevel + 1;
        width = CONFIG.rampWidth;
    } else if (chosenType === 'ramp_down') {
        endLevel = startLevel - 1;
        width = CONFIG.rampWidth;
    }

    segments.push({
        type: chosenType,
        startX: startX,
        endX: startX + width,
        startLevel: startLevel,
        endLevel: endLevel,
        startY: levelToScreenY(startLevel),
        endY: levelToScreenY(endLevel)
    });

    lastGeneratedLevel = endLevel;
}

function initGame() {
    segments = [];
    lastGeneratedLevel = 0;
    distance = 0;
    currentElevation = 0;

    // Primeros tramos planos en el nivel principal (0)
    segments.push({
        type: 'flat',
        startX: 0,
        endX: 450,
        startLevel: 0,
        endLevel: 0,
        startY: levelToScreenY(0),
        endY: levelToScreenY(0)
    });

    while (segments[segments.length - 1].endX < canvas.width + 600) {
        addNextSegment();
    }

    player.y = levelToScreenY(0) - player.height;
    player.vy = 0;
    player.grounded = true;
    updateHUD(0);
}

function updateHUD(level) {
    const theme = LEVEL_THEMES[level] || LEVEL_THEMES[0];
    elevationDisplay.textContent = theme.name;
    elevationDisplay.className = `value ${theme.cssClass}`;
}

function getGroundYAt(x) {
    for (const seg of segments) {
        if (x >= seg.startX && x <= seg.endX) {
            const t = (x - seg.startX) / (seg.endX - seg.startX);
            return seg.startY + t * (seg.endY - seg.startY);
        }
    }
    return CONFIG.baseGroundY;
}

function update() {
    distance += CONFIG.speed;
    scoreDisplay.textContent = `${Math.floor(distance / 25)} m`;

    // Desplazar segmentos hacia la izquierda
    for (const seg of segments) {
        seg.startX -= CONFIG.speed;
        seg.endX -= CONFIG.speed;
    }

    // Eliminar segmentos fuera de pantalla y generar nuevos
    if (segments.length > 0 && segments[0].endX < -100) {
        segments.shift();
    }
    while (segments[segments.length - 1].endX < canvas.width + 500) {
        addNextSegment();
    }

    // Física vertical del jugador
    player.vy += CONFIG.gravity;
    player.y += player.vy;

    // Detección de suelo y rampas en el centro horizontal del jugador
    const playerCenterX = player.x + player.width / 2;
    const groundY = getGroundYAt(playerCenterX);

    if (player.y + player.height >= groundY) {
        player.y = groundY - player.height;
        player.vy = 0;
        player.grounded = true;
    } else {
        player.grounded = false;
    }

    // Calcular nivel de elevación actual basado en la altura del terreno bajo el jugador
    const detectedLevel = screenYToNearestLevel(groundY);
    if (detectedLevel !== currentElevation) {
        currentElevation = detectedLevel;
        updateHUD(currentElevation);
    }

    // Transición suave de color de fondo según el nivel
    const targetTheme = LEVEL_THEMES[currentElevation] || LEVEL_THEMES[0];
    const targetTop = hexToRgb(targetTheme.skyTop);
    const targetBottom = hexToRgb(targetTheme.skyBottom);

    currentBgTop.r = lerp(currentBgTop.r, targetTop.r, 0.06);
    currentBgTop.g = lerp(currentBgTop.g, targetTop.g, 0.06);
    currentBgTop.b = lerp(currentBgTop.b, targetTop.b, 0.06);

    currentBgBottom.r = lerp(currentBgBottom.r, targetBottom.r, 0.06);
    currentBgBottom.g = lerp(currentBgBottom.g, targetBottom.g, 0.06);
    currentBgBottom.b = lerp(currentBgBottom.b, targetBottom.b, 0.06);
}

function draw() {
    const theme = LEVEL_THEMES[currentElevation] || LEVEL_THEMES[0];

    // 1. Fondo degradado dinámico
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, `rgb(${Math.round(currentBgTop.r)}, ${Math.round(currentBgTop.g)}, ${Math.round(currentBgTop.b)})`);
    bgGrad.addColorStop(1, `rgb(${Math.round(currentBgBottom.r)}, ${Math.round(currentBgBottom.g)}, ${Math.round(currentBgBottom.b)})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Cuadrícula con efecto parallax
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1;
    const gridSize = 45;
    const offsetX = -(distance * 0.4) % gridSize;
    for (let x = offsetX; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // 3. Línea de referencia del Nivel Principal (Nivel 0)
    const refY = levelToScreenY(0);
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, refY);
    ctx.lineTo(canvas.width, refY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('REFERENCIA NIVEL PRINCIPAL (0)', 14, refY - 6);
    ctx.restore();

    // 4. Dibujar terreno y rampas
    for (const seg of segments) {
        // Relleno bajo la superficie
        ctx.fillStyle = theme.groundFill;
        ctx.beginPath();
        ctx.moveTo(seg.startX, seg.startY);
        ctx.lineTo(seg.endX, seg.endY);
        ctx.lineTo(seg.endX, canvas.height);
        ctx.lineTo(seg.startX, canvas.height);
        ctx.closePath();
        ctx.fill();

        // Línea superior brillante
        ctx.strokeStyle = theme.groundStroke;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(seg.startX, seg.startY);
        ctx.lineTo(seg.endX, seg.endY);
        ctx.stroke();

        // Indicador visual en rampas
        if (seg.type !== 'flat') {
            const midX = (seg.startX + seg.endX) / 2;
            const midY = (seg.startY + seg.endY) / 2;
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px monospace';
            const arrow = seg.type === 'ramp_up' ? '▲ SUBE' : '▼ BAJA';
            ctx.fillText(arrow, midX - 24, midY - 10);
        }
    }

    // 5. Dibujar jugador
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = theme.groundStroke;
    ctx.shadowBlur = 12;
    ctx.fillRect(player.x, player.y, player.width, player.height);
    ctx.shadowBlur = 0;

    // Visor del jugador
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(player.x + 18, player.y + 7, 10, 7);
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

function jump() {
    if (player.grounded) {
        player.vy = CONFIG.jumpForce;
        player.grounded = false;
    }
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
    }
});

canvas.addEventListener('pointerdown', () => {
    jump();
});

restartBtn.addEventListener('click', initGame);

initGame();
loop();
