/*
===================================================================
 ARQUIVO COMUM (common.js) - VERSÃO CLIENTE-SERVIDOR
 Este arquivo agora é o "Cliente" do jogo.
 ------------------------------------------------------------------
 Responsabilidades:
 1. Conectar-se ao servidor (server.js) via Socket.IO.
 2. Capturar os inputs (teclado) do jogador e enviá-los ao servidor.
 3. Receber o "Estado do Jogo" (gameState) do servidor 60x por segundo.
 4. Desenhar tudo o que o servidor mandar (tanques, tiros, powerups).
 5. Gerenciar efeitos visuais (como explosões e fumaça), que são puramente 
    cosméticos e podem rodar 100% no cliente.
 
 Lógica de Jogo (física, colisões, pontuação) foi MOVIDA para o server.js
 para garantir um jogo seguro e à prova de trapaças.
===================================================================
*/

// --- Elementos Comuns do DOM e Constantes ---
// (Isso permanece igual ao seu arquivo original)
let canvas, ctx, uiLayer, countdownDisplay, levelSelectionContainer, levelSelection,
    victoryMessage, victoryTitle, nextLevelButton, p1ScoreElem, p2ScoreElem,
    p1PowerupElem, p2PowerupElem, backButton;

const TANK_WIDTH = 40, TANK_HEIGHT = 30, CANNON_WIDTH = 5, CANNON_LENGTH = 35;
const COLLISION_PADDING = 3;
const TANK_SPEED = 2.8, ROTATION_SPEED = 0.05;
const BULLET_SPEED = 7, BULLET_RADIUS = 5;
const POWERUP_SIZE = 30;
const POWERUP_ICON_SIZE = 24;
const WORLD_WIDTH = 1280, WORLD_HEIGHT = 720;
let scale = 1, offsetX = 0, offsetY = 0;

const NEW_POWERUP_INTERVAL = 5000;
const MAX_POWERUPS_ON_MAP = 4;
const POWERUP_LIFETIME = 40000;
const PROJECTILE_IMMUNITY_DURATION = 100;
const SELF_IMMUNITY_DURATION = 300;
const PROJECTILE_LIFETIME = 7000;
const TOTAL_CAMPAIGN_LEVELS = 25;
const RESPAWN_TIME = 3000;
const SPAWN_SHIELD_DURATION = 2000;
const SHIELD_POWERUP_DURATION = 10000;
const RAPID_FIRE_DURATION = 10000;
const RAPID_FIRE_COOLDOWN = 100;
const LASER_FIRE_COOLDOWN = 1000;
const HOMING_MISSILE_FIRE_COOLDOWN = 1500;
const HOMING_MISSILE_TURN_RATE = 0.04;
const HOMING_MISSILE_SPEED = 4.5;

const POWERUP_TYPES = {
    SHIELD: 'shield',
    RAPID_FIRE: 'rapid_fire',
    LASER: 'laser',
    BOUNCING_BULLET: 'bouncing_bullet',
    HOMING_MISSILE: 'homing_missile'
};
const powerupIcons = {};

let keysPressed = {};
let animationFrameId = null;
let lastTime = 0;
let controlsLocked = true;
let gameRunning = false;

// --- NOVO: Variáveis de Rede e Estado Local ---
let socket; // A conexão com o servidor
let myPlayerId = null; // Nosso ID de socket
let myPlayerSlot = null; // Nosso "slot" (p1 ou p2)

// Cópia local do estado do jogo, recebida do servidor
let localGameState = {
    players: {},
    projectiles: [],
    powerups: [],
    flags: {},
    scores: { p1: 0, p2: 0 },
    // ...outros estados que o servidor enviar (ex: countdown)
};

// Estado dos inputs que enviaremos ao servidor
let inputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    shoot: false
};

// Efeitos visuais (explosões, fumaça) são gerenciados SÓ pelo cliente
let localEffects = [];

// --- Efeitos Sonoros ---
// (Isso permanece igual ao seu arquivo original)
const sounds = {
    shoot: new Audio('./assets/sounds/shoot.wav'),
    explosion: new Audio('./assets/sounds/explosion.wav'),
    powerup: new Audio('./assets/sounds/powerup.wav'),
    shield_hit: new Audio('./assets/sounds/shield_hit.wav'),
    flag_pickup: new Audio('./assets/sounds/flag_pickup.wav'),
    flag_capture: new Audio('./assets/sounds/flag_capture.wav')
};
// (Configurações de volume, etc.)
sounds.shoot.volume = 0.3;
sounds.explosion.volume = 0.4;
sounds.powerup.volume = 0.5;
sounds.shield_hit.volume = 0.6;

/**
 * Toca um efeito sonoro de forma segura.
 * @param {string} soundName - O nome do som (ex: 'shoot', 'explosion')
 */
function playSound(soundName) {
    if (sounds[soundName]) {
        sounds[soundName].currentTime = 0;
        sounds[soundName].play().catch(e => console.warn("Erro ao tocar som:", e));
    }
}

// --- Funções Utilitárias do Cliente ---
// (Funções que não são de LÓGICA de jogo, mas de DESENHO ou de utilidade geral)

/**
 * Pré-carrega os ícones de power-up (do seu common.js original).
 */
function preloadPowerupIcons() {
    Object.values(POWERUP_TYPES).forEach(type => {
        const img = new Image();
        img.src = `./assets/icons/${type}.png`;
        powerupIcons[type] = img;
    });
    console.log("Ícones de power-up pré-carregados.");
}

/**
 * Interpolação linear (pode ser útil para suavizar movimento no futuro).
 * @param {number} a - Valor inicial
 * @param {number} b - Valor final
 * @param {number} t - Fator de interpolação (0 a 1)
 * @returns {number}
 */
function lerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * Mantém um ângulo entre -PI e PI (do seu common.js original).
 * @param {number} angle - O ângulo em radianos
 * @returns {number}
 */
function wrapAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
}

/**
 * Gera uma cor aleatória (do seu common.js original).
 * @returns {string}
 */
function getRandomColor() {
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
        color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
}

// --- CLASSES "BURRAS" (APENAS DESENHO) ---
// Estas classes são recriadas a cada frame (ou sincronizadas)
// com os dados vindos do servidor. Elas não têm método 'update()' de física.

class Tank {
    /**
     * Cria uma instância de Tanque baseada nos dados do servidor.
     * @param {object} data - O objeto de dados do jogador vindo do 'localGameState.players'
     */
    constructor(data) {
        // Copia todas as propriedades do servidor para este objeto
        Object.assign(this, data);
    }

    /**
     * Desenha o tanque no canvas.
     * (Este é o seu método 'draw' original, sem nenhuma alteração)
     */
    draw() {
        if (this.isDestroyed || !ctx) return;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Corpo do tanque
        ctx.fillStyle = this.color;
        ctx.fillRect(-TANK_WIDTH / 2, -TANK_HEIGHT / 2, TANK_WIDTH, TANK_HEIGHT);

        // Canhão
        ctx.fillStyle = '#666';
        ctx.fillRect(0, -CANNON_WIDTH / 2, CANNON_LENGTH, CANNON_WIDTH);

        // Detalhe (cabine)
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, TANK_HEIGHT / 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Desenha o escudo se estiver ativo
        if (this.isShielded) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.fillStyle = 'rgba(3, 169, 244, 0.3)'; // Azul-claro semi-transparente
            ctx.strokeStyle = 'rgba(3, 169, 244, 0.8)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, TANK_WIDTH / 2 + 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }
}

class Flag {
    /**
     * Cria uma instância de Bandeira baseada nos dados do servidor.
     * @param {object} data - O objeto de dados da bandeira vindo do 'localGameState.flags'
     */
    constructor(data) {
        Object.assign(this, data);
        this.radius = 15; // (Definido no seu original)
    }

    /**
     * Desenha a bandeira.
     * (Este é o seu método 'draw' original, adaptado para usar 'this.color')
     */
    draw() {
        if (!ctx) return;

        // Se a bandeira não estiver sendo carregada, desenha na sua posição (ou base)
        if (!this.carrierId) {
            ctx.save();
            ctx.translate(this.x, this.y);

            // Desenha a base
            ctx.fillStyle = '#555';
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#444';
            ctx.beginPath();
            ctx.arc(0, 0, this.radius - 2, 0, Math.PI * 2);
            ctx.fill();

            // Mastro
            ctx.fillStyle = '#ccc';
            ctx.fillRect(-2, -this.radius * 2, 4, this.radius * 2);

            // Bandeira
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(2, -this.radius * 2);
            ctx.lineTo(this.radius * 1.5, -this.radius * 1.5);
            ctx.lineTo(2, -this.radius);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }
        // Se estiver sendo carregada, ela é desenhada sobre o tanque (pelo 'draw' do Tanque ou aqui)
        // O servidor já atualiza o 'x' e 'y' da bandeira para a posição do tanque,
        // então o código acima funciona para ambos os casos se o servidor fizer isso.
        // Se o servidor *não* atualizar x/y, precisamos encontrar o tanque:
        else if (localGameState.players[this.carrierId]) {
            const carrier = localGameState.players[this.carrierId];
            ctx.save();
            ctx.translate(carrier.x, carrier.y);
            // Desenha a bandeira sobre o tanque
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(0, -TANK_HEIGHT / 2 - 5);
            ctx.lineTo(15, -TANK_HEIGHT / 2 - 10);
            ctx.lineTo(0, -TANK_HEIGHT / 2 - 15);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }
}

class PowerUp {
    /**
     * Cria uma instância de PowerUp baseada nos dados do servidor.
     * @param {object} data - O objeto de dados do powerup vindo do 'localGameState.powerups'
     */
    constructor(data) {
        Object.assign(this, data);
        this.bobAngle = Math.random() * Math.PI * 2; // Estado visual local
        this.bobSpeed = 2.0; // Estado visual local
    }

    /**
     * Atualiza o estado VISUAL (bobbing) do powerup.
     * @param {number} deltaTime - Tempo desde o último frame
     */
    update(deltaTime) {
        this.bobAngle += this.bobSpeed * deltaTime;
        if (this.bobAngle > Math.PI * 2) {
            this.bobAngle -= Math.PI * 2;
        }
    }

    /**
     * Desenha o powerup.
     * (Este é o seu método 'draw' original)
     */
    draw() {
        if (!ctx || !this.type) return;

        const bobY = Math.sin(this.bobAngle) * 4; // Amplitude do "bob"

        ctx.save();
        ctx.translate(this.x, this.y + bobY);

        // Sombra
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 2, POWERUP_SIZE / 2, POWERUP_SIZE / 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Caixa
        ctx.fillStyle = '#ffc107'; // Amarelo
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, POWERUP_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ícone
        const icon = powerupIcons[this.type];
        if (icon && icon.complete) {
            ctx.drawImage(icon, -POWERUP_ICON_SIZE / 2, -POWERUP_ICON_SIZE / 2, POWERUP_ICON_SIZE, POWERUP_ICON_SIZE);
        } else {
            // Fallback se o ícone não carregar
            ctx.fillStyle = '#000';
            ctx.font = 'bold 16px Courier New';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', 0, 0);
        }
        ctx.restore();
    }
}

// --- CLASSES DE PROJÉTEIS (APENAS DESENHO) ---

class Projectile {
    /**
     * Cria uma instância de Projétil baseada nos dados do servidor.
     * @param {object} data - O objeto de dados vindo do 'localGameState.projectiles'
     */
    constructor(data) {
        Object.assign(this, data);
    }
    // 'draw' será implementado pelas classes filhas
    draw() {}
}

class Bullet extends Projectile {
    draw() {
        if (!ctx) return;
        ctx.fillStyle = this.color || '#FFF';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius || BULLET_RADIUS, 0, Math.PI * 2);
        ctx.fill();
    }
}

class Laser extends Projectile {
    draw() {
        if (!ctx) return;
        ctx.strokeStyle = this.color || '#ff0000';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        // O servidor deve nos dar 'startX' e 'startY' para o laser
        const endX = this.x;
        const endY = this.y;
        const startX = endX - Math.cos(this.angle) * (this.laserLength || 1500);
        const startY = endY - Math.sin(this.angle) * (this.laserLength || 1500);

        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
    }
}

class BouncingBullet extends Projectile {
    draw() {
        if (!ctx) return;
        ctx.fillStyle = this.color || '#00ff00'; // Verde
        ctx.beginPath();
        ctx.arc(this.x, this.y, (this.radius || BULLET_RADIUS) + 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

class HomingMissile extends Projectile {
    draw() {
        if (!ctx) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle); // O servidor nos dá o ângulo atualizado

        // Corpo do míssil
        ctx.fillStyle = this.color || '#f0a000'; // Laranja
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-8, -5);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-8, 5);
        ctx.closePath();
        ctx.fill();
        
        // Fogo (efeito visual simples)
        ctx.fillStyle = '#ff0000';
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-10 - Math.random() * 5, Math.random() * 4 - 2);
        ctx.lineTo(-6, 0);
        ctx.fill();

        ctx.restore();
    }
}

/**
 * Mapeia um tipo de projétil (string) para sua classe de desenho.
 * @param {string} type - O tipo (ex: 'bullet', 'laser')
 * @returns {class} A classe correspondente (ex: Bullet, Laser)
 */
function getProjectileClass(type) {
    switch (type) {
        case 'laser': return Laser;
        case 'bouncing_bullet': return BouncingBullet;
        case 'homing_missile': return HomingMissile;
        case 'bullet':
        default:
            return Bullet;
    }
}

// --- CLASSES DE EFEITOS (100% CLIENT-SIDE) ---
// (Isso permanece igual ao seu arquivo original, pois são puramente visuais)

class Effect {
    constructor(x, y) {
        this.x = x; this.y = y;
        this.isAlive = true; this.lifetime = 1; this.age = 0;
    }
    update(deltaTime) { this.age += deltaTime; if (this.age >= this.lifetime) this.isAlive = false; }
    draw() {}
}

class Explosion extends Effect {
    constructor(x, y, size = 1) {
        super(x, y);
        this.size = size; this.lifetime = 0.5;
        this.particles = [];
        for (let i = 0; i < 20 * size; i++) {
            this.particles.push({
                x: 0, y: 0,
                vx: (Math.random() - 0.5) * 150 * size,
                vy: (Math.random() - 0.5) * 150 * size,
                life: Math.random() * 0.5,
                color: ['#ffc107', '#f44336', '#fff'][Math.floor(Math.random() * 3)]
            });
        }
    }
    update(deltaTime) {
        super.update(deltaTime);
        this.particles.forEach(p => { p.x += p.vx * deltaTime; p.y += p.vy * deltaTime; p.life -= deltaTime; });
    }
    draw() {
        if (!ctx) return;
        const progress = this.age / this.lifetime;
        this.particles.forEach(p => {
            if (p.life > 0) {
                ctx.fillStyle = p.color;
                ctx.globalAlpha = (p.life / 0.5) * (1 - progress);
                ctx.beginPath();
                ctx.arc(this.x + p.x, this.y + p.y, Math.max(0, (1 - progress) * 5 * this.size), 0, Math.PI * 2);
                ctx.fill();
            }
        });
        ctx.globalAlpha = 1.0;
    }
}

class Smoke extends Effect {
    constructor(x, y, angle) {
        super(x, y);
        this.angle = angle; this.lifetime = 0.8;
        this.vx = Math.cos(angle) * -20; this.vy = Math.sin(angle) * -20;
        this.size = 5; this.maxSize = 15;
    }
    update(deltaTime) {
        super.update(deltaTime);
        this.x += this.vx * deltaTime; this.y += this.vy * deltaTime;
        this.size = lerp(5, this.maxSize, this.age / this.lifetime);
    }
    draw() {
        if (!ctx) return;
        ctx.fillStyle = 'rgba(100, 100, 100, 0.5)';
        ctx.globalAlpha = Math.max(0, (1 - (this.age / this.lifetime)) * 0.5);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

class ShieldEffect extends Effect {
    constructor(x, y) {
        super(x, y); this.lifetime = 0.4; this.maxRadius = TANK_WIDTH;
    }
    update(deltaTime) { super.update(deltaTime); }
    draw() {
        if (!ctx) return;
        const progress = this.age / this.lifetime;
        const radius = lerp(this.maxRadius / 2, this.maxRadius, progress);
        const alpha = 1.0 - progress;
        ctx.strokeStyle = `rgba(3, 169, 244, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
        ctx.stroke();
    }
}

// --- LÓGICA DE REDE (NOVO) ---

/**
 * Inicia a conexão com o servidor.
 */
function connectToServer() {
    socket = io(); // 'io' é fornecido por '/socket.io/socket.io.js'
    console.log("Tentando conectar ao servidor...");

    /**
     * Ouve pela mensagem 'assignPlayer' do servidor.
     * Isso nos diz quem somos (P1 ou P2) e desbloqueia nossos controles.
     */
    socket.on('assignPlayer', (data) => {
        myPlayerId = data.id;
        myPlayerSlot = data.slot;
        controlsLocked = false; // Desbloqueia os controles
        gameRunning = true;
        
        console.log(`Conectado! Eu sou ${myPlayerSlot} (ID: ${myPlayerId})`);

        // Inicia o loop de desenho
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        lastTime = 0;
        animationFrameId = requestAnimationFrame(clientDrawLoop);
    });

    /**
     * Ouve pela mensagem 'gameState' (60x por segundo).
     * Este é o "coração" da rede. Recebemos o estado de tudo.
     */
    socket.on('gameState', (serverState) => {
        localGameState = serverState; // Simplesmente armazena o estado mais recente
    });

    /**
     * Ouve pela mensagem 'createEffect' do servidor.
     * O servidor nos diz quando criar um efeito visual (ex: explosão).
     */
    socket.on('createEffect', (data) => {
        if (data.type === 'explosion') {
            localEffects.push(new Explosion(data.x, data.y, data.size));
            playSound('explosion'); // Toca o som da explosão
        }
        else if (data.type === 'smoke') {
            localEffects.push(new Smoke(data.x, data.y, data.angle));
        }
        else if (data.type === 'shield_hit') {
            localEffects.push(new ShieldEffect(data.x, data.y));
            playSound('shield_hit');
        }
    });

    /**
     * Ouve por mensagens genéricas do servidor (ex: "Jogo cheio").
     */
    socket.on('serverMessage', (message) => {
        console.log("Mensagem do Servidor:", message);
        showNotification(message, 3000);
    });
    
    /**
     * Ouve por sons que o servidor quer que toquemos.
     */
    socket.on('playSound', (soundName) => {
        playSound(soundName);
    });
}

/**
 * Envia o estado atual das nossas teclas para o servidor.
 */
function sendInputToServer() {
    if (controlsLocked || !socket) return;
    
    // Padroniza os controles para o modo online:
    // WASD ou Setas controlam o tanque.
    inputState.forward = keysPressed['KeyW'] || keysPressed['ArrowUp'];
    inputState.backward = keysPressed['KeyS'] || keysPressed['ArrowDown'];
    inputState.left = keysPressed['KeyA'] || keysPressed['ArrowLeft'];
    inputState.right = keysPressed['KeyD'] || keysPressed['ArrowRight'];
    
    // Tecla de tiro (Espaço, E, ou L)
    const shootPressed = keysPressed['Space'] || keysPressed['KeyE'] || keysPressed['KeyL'];
    
    // Lógica para atirar apenas UMA VEZ por toque
    if (shootPressed && !inputState.shoot) {
        inputState.shoot = true;
    }
    
    // Envia o estado do input para o servidor
    socket.emit('playerInput', inputState);
    
    // Reseta o "tiro" após enviar, para que não seja contínuo
    if (inputState.shoot) {
        inputState.shoot = false;
    }
    
    // Se a tecla de tiro for solta, reseta o estado
    if (!shootPressed) {
        inputState.shoot = false;
    }
}

// --- LOOP DE JOGO DO CLIENTE (APENAS DESENHO) ---

/**
 * O novo "Game Loop" do cliente. Roda com requestAnimationFrame.
 * Não calcula física, apenas DESENHA o 'localGameState'.
 * @param {number} timestamp - O tempo atual fornecido pelo browser
 */
function clientDrawLoop(timestamp) {
    if (!gameRunning || !ctx) {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        return;
    }

    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    // 1. Envia nosso input para o servidor
    sendInputToServer();

    // 2. Limpa a Tela
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 3. Desenha o Mapa (do seu common.js original)
    drawMap(); 

    // 4. Desenha as Bandeiras (se existirem)
    for (const flagId in localGameState.flags) {
        const flagData = localGameState.flags[flagId];
        // Instancia a classe de desenho e desenha
        new Flag(flagData).draw();
    }

    // 5. Desenha os Powerups
    // (Mantemos uma lista local para a animação de "bobbing")
    // TODO: Sincronizar esta lista em vez de recriar a cada frame
    localGameState.powerups.forEach(powerupData => {
        // Por enquanto, vamos instanciar e desenhar
        const p = new PowerUp(powerupData);
        p.update(deltaTime); // Atualiza o "bobbing" (puramente visual)
        p.draw();
    });

    // 6. Desenha os Projéteis
    localGameState.projectiles.forEach(projData => {
        const ProjClass = getProjectileClass(projData.type);
        new ProjClass(projData).draw();
    });

    // 7. Desenha os Tanques
    for (const playerId in localGameState.players) {
        const playerData = localGameState.players[playerId];
        // Instancia a classe de desenho e desenha
        new Tank(playerData).draw();
    }
    
    // 8. Desenha Efeitos Visuais (Explosões, etc.)
    updateAndDrawLocalEffects(deltaTime);

    ctx.restore();

    // 9. Desenha UI (Notificações, etc.)
    drawNotification();
    
    // 10. Atualiza UI (Pontos, etc.)
    updateScores(localGameState.scores);
    updatePowerupUI(localGameState.players[myPlayerId]);
    updateCountdownDisplay(localGameState.countdownTimer);

    // Continua o loop
    animationFrameId = requestAnimationFrame(clientDrawLoop);
}

/**
 * Atualiza e desenha todos os efeitos visuais locais (explosões, fumaça).
 * @param {number} deltaTime - Tempo desde o último frame
 */
function updateAndDrawLocalEffects(deltaTime) {
    for (let i = localEffects.length - 1; i >= 0; i--) {
        const effect = localEffects[i];
        effect.update(deltaTime);
        effect.draw();
        if (!effect.isAlive) {
            localEffects.splice(i, 1);
        }
    }
}

// --- Funções de Desenho e UI (Originais, com leves modificações) ---

/**
 * Desenha o mapa (paredes) baseado no 'localGameState'.
 */
function drawMap() {
    if (!ctx || !localGameState.map || !localGameState.map.walls) return;
    
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 4;
    localGameState.map.walls.forEach(wall => {
        ctx.beginPath();
        ctx.moveTo(wall.x1, wall.y1);
        ctx.lineTo(wall.x2, wall.y2);
        ctx.stroke();
    });
}

/**
 * Atualiza o placar na tela.
 * @param {object} scores - Objeto com { p1: X, p2: Y } vindo do servidor
 */
function updateScores(scores) {
    if (p1ScoreElem && scores) {
        p1ScoreElem.textContent = `Player 1: ${scores.p1}`;
    }
    if (p2ScoreElem && scores) {
        p2ScoreElem.textContent = `Player 2: ${scores.p2}`;
    }
}

/**
 * Atualiza o ícone de power-up do jogador.
 * @param {object} myPlayerData - O objeto do *nosso* jogador
 */
function updatePowerupUI(myPlayerData) {
    // Atualiza P1 (que agora somos "nós")
    if (p1PowerupElem) {
        if (myPlayerData && myPlayerData.powerup) {
            const icon = powerupIcons[myPlayerData.powerup];
            p1PowerupElem.innerHTML = `Powerup: <img src="${icon.src}" alt="${myPlayerData.powerup}">`;
            p1PowerupElem.style.display = 'flex';
        } else {
            p1PowerupElem.innerHTML = '';
            p1PowerupElem.style.display = 'none';
        }
    }
    // Esconde o P2, pois não controlamos ele
    if (p2PowerupElem) {
        p2PowerupElem.style.display = 'none';
    }
}

let notification = { text: '', duration: 0, startTime: 0, isVisible: false };
/**
 * Mostra uma notificação na tela.
 */
function showNotification(text, duration = 3000) {
    notification.text = text;
    notification.duration = duration;
    notification.startTime = Date.now();
    notification.isVisible = true;
}

/**
 * Desenha a notificação na tela (se estiver visível).
 */
function drawNotification() {
    if (!notification.isVisible || !ctx) return;
    
    const elapsed = Date.now() - notification.startTime;
    if (elapsed > notification.duration) {
        notification.isVisible = false;
        return;
    }
    
    const alpha = (elapsed < 500) ? lerp(0, 1, elapsed / 500) : 
                  (elapsed > notification.duration - 500) ? lerp(1, 0, (elapsed - (notification.duration - 500)) / 500) : 1;
                  
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.font = 'bold 32px Courier New';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const textWidth = ctx.measureText(notification.text).width;
    ctx.fillRect((canvas.width / 2) - (textWidth / 2) - 20, (canvas.height / 2) - 80, textWidth + 40, 60);
    
    ctx.fillStyle = '#FFF';
    ctx.fillText(notification.text, canvas.width / 2, (canvas.height / 2) - 50);
    ctx.restore();
}

let lastCountdownValue = -1;
/**
 * Atualiza o display de contagem regressiva.
 * @param {number} serverTime - O tempo vindo do servidor
 */
function updateCountdownDisplay(serverTime) {
    if (!countdownDisplay) return;
    
    if (serverTime > 0) {
        const newTimerValue = Math.ceil(serverTime / 1000);
        if (newTimerValue !== lastCountdownValue) {
            lastCountdownValue = newTimerValue;
            countdownDisplay.textContent = newTimerValue;
            countdownDisplay.classList.add('visible');
            // Efeito de "pulso"
            countdownDisplay.style.transform = 'scale(1.5)';
            setTimeout(() => {
                if(countdownDisplay) countdownDisplay.style.transform = 'scale(1)';
            }, 100);
        }
    } else if (serverTime <= 0 && lastCountdownValue > 0) {
        // O timer acabou
        lastCountdownValue = 0;
        countdownDisplay.classList.remove('visible');
    }
}

/**
 * Redimensiona o canvas para caber na janela, mantendo a proporção.
 */
function resizeGame() {
    if (!canvas) return;
    
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const ratio = WORLD_WIDTH / WORLD_HEIGHT;
    
    if (viewportWidth / viewportHeight > ratio) {
        scale = viewportHeight / WORLD_HEIGHT;
        offsetX = (viewportWidth - (WORLD_WIDTH * scale)) / 2;
        offsetY = 0;
    } else {
        scale = viewportWidth / WORLD_WIDTH;
        offsetX = 0;
        offsetY = (viewportHeight - (WORLD_HEIGHT * scale)) / 2;
    }
    
    canvas.width = viewportWidth;
    canvas.height = viewportHeight;
    
    // As UIs (score, etc.) não são escaladas, elas são fixas
}

// --- PONTO DE ENTRADA DO CLIENTE ---

/**
 * Função principal que roda quando a página carrega.
 * Configura o cliente e inicia a conexão.
 */
function initializeGameClient() {
    // 1. Pega todos os elementos do DOM
    canvas = document.getElementById('game-canvas');
    ctx = canvas ? canvas.getContext('2d') : null;
    uiLayer = document.getElementById('ui-layer');
    countdownDisplay = document.getElementById('countdown-display');
    levelSelectionContainer = document.getElementById('level-selection-container');
    levelSelection = document.getElementById('level-selection');
    victoryMessage = document.getElementById('victory-message');
    victoryTitle = document.getElementById('victory-title');
    nextLevelButton = document.getElementById('next-level-button');
    p1ScoreElem = document.getElementById('player1-score');
    p2ScoreElem = document.getElementById('player2-score');
    p1PowerupElem = document.getElementById('player1-powerup');
    p2PowerupElem = document.getElementById('player2-powerup');
    backButton = document.getElementById('back-to-menu-button');

    if (!canvas) {
        console.error("Canvas não encontrado! Abortando inicialização.");
        return;
    }

    // 2. Mostra o canvas e esconde a UI do menu
    canvas.style.display = 'block';
    if (uiLayer) uiLayer.classList.add('hidden');
    if (p1ScoreElem) p1ScoreElem.parentElement.style.display = 'flex';
    if (p1PowerupElem) p1PowerupElem.parentElement.style.display = 'flex';
    
    // 3. Redimensiona o jogo
    resizeGame();
    
    // 4. Preload de ícones
    preloadPowerupIcons();

    // 5. Configura Listeners de Teclado
    window.addEventListener('keydown', (e) => { 
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyL'].includes(e.code)) { 
            e.preventDefault(); 
        } 
        keysPressed[e.code] = true; 
    });
    window.addEventListener('keyup', (e) => { 
        keysPressed[e.code] = false; 
    });
    
    // 6. NOVO: Conecta ao servidor
    connectToServer();
}

// Garante que só rode no navegador
if (typeof window !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initializeGameClient);
    window.addEventListener('resize', resizeGame);
}