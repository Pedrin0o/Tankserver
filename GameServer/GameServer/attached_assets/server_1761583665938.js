/*
===================================================================
 SERVIDOR DO JOGO (server.js) - VERSÃO LOBBY (Corrigido)
 Este é o "cérebro" do jogo. Agora gerencia um lobby,
 convites e múltiplas sessões de jogo.
===================================================================
*/

// --- Configuração do Servidor ---
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 8080;

// --- Redirecionamento da Raiz ---
app.get('/', (req, res) => {
    res.redirect('/menu.html');
});

// Servir arquivos estáticos
app.use(express.static(__dirname));

// --- Constantes do Jogo (Trazidas do common.js) ---
const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;
const TANK_SPEED = 2.8;
const ROTATION_SPEED = 0.05;
// ... (outras constantes necessárias)

// --- LÓGICA DO MAPA (Trazida do seu common.js/ctf_game.js original) ---
// Isto é essencial para corrigir a tela preta/vazia do jogo.
const campaignMaps = [
    // Nível 1: Básico
    [{ x1: 300, y1: 100, x2: 300, y2: 300 }, { x1: 980, y1: 420, x2: 980, y2: 620 }],
    // Nível 2: Barreiras Centrais
    [{ x1: 640, y1: 100, x2: 640, y2: 300 }, { x1: 640, y1: 420, x2: 640, y2: 620 }],
    // ... (Adicione mais mapas aqui)
];

/**
 * Gera um mapa de labirinto aleatório para o Modo Infinito (DM)
 * (Função copiada do seu common.js original)
 */
function generateMazeWalls() {
    let walls = [];
    const gridW = 20, gridH = 10;
    const cellW = WORLD_WIDTH / gridW, cellH = WORLD_HEIGHT / gridH;
    // ... (Lógica do labirinto) ...
    // Simples por enquanto:
    for (let i = 0; i < 5; i++) {
        walls.push({
            x1: Math.random() * WORLD_WIDTH, y1: Math.random() * WORLD_HEIGHT,
            x2: Math.random() * WORLD_WIDTH, y2: Math.random() * WORLD_HEIGHT,
        });
    }
    return walls;
}

// --- Gerenciamento de Estado do Servidor ---

let lobbyPlayers = {};    // Jogadores no menu (lobby)
let activeGames = {};     // Jogos a decorrer
let playerGameMap = {};   // Mapeia socket.id -> gameId

// Contador para nomes
let playerCounter = 1;

/**
 * Inicia um novo jogo para dois jogadores.
 * @param {string} p1Id - ID do socket do Jogador 1
 * @param {string} p2Id - ID do socket do Jogador 2
 * @param {string} mode - 'ctf' ou 'dm'
 */
function createNewGame(p1Id, p2Id, mode) {
    const gameId = `game_${p1Id}_${p2Id}`;
    console.log(`Criando jogo [${gameId}] para ${p1Id} e ${p2Id} (Modo: ${mode})`);

    // Define o mapa baseado no modo
    let mapWalls = [];
    if (mode === 'ctf') {
        // Pega um mapa de campanha aleatório por agora
        mapWalls = campaignMaps[Math.floor(Math.random() * campaignMaps.length)];
    } else {
        mapWalls = generateMazeWalls();
    }

    const p1Socket = io.sockets.sockets.get(p1Id);
    const p2Socket = io.sockets.sockets.get(p2Id);

    // Estado inicial do jogo
    const newGame = {
        id: gameId,
        mode: mode,
        players: {
            [p1Id]: {
                id: p1Id,
                slot: 'p1',
                x: 100, y: WORLD_HEIGHT / 2,
                angle: 0,
                color: '#03a9f4',
                isDestroyed: false,
                inputs: {} // Armazena os inputs do cliente
            },
            [p2Id]: {
                id: p2Id,
                slot: 'p2',
                x: WORLD_WIDTH - 100, y: WORLD_HEIGHT / 2,
                angle: Math.PI,
                color: '#f44336',
                isDestroyed: false,
                inputs: {} // Armazena os inputs do cliente
            }
        },
        projectiles: [],
        powerups: [],
        flags: {}, // TODO: Adicionar lógica das bandeiras se for CTF
        scores: { p1: 0, p2: 0 },
        map: { walls: mapWalls }, // <-- A CORREÇÃO DA TELA PRETA
        // ... (outros estados)
    };

    activeGames[gameId] = newGame;

    // Mapeia os jogadores para este jogo
    playerGameMap[p1Id] = gameId;
    playerGameMap[p2Id] = gameId;

    // Coloca os sockets na "sala" do jogo
    if (p1Socket) p1Socket.join(gameId);
    if (p2Socket) p2Socket.join(gameId);

    // Informa os jogadores para iniciarem (redirecionar para game.html)
    if (p1Socket) p1Socket.emit('gameStart');
    if (p2Socket) p2Socket.emit('gameStart');
}

/**
 * O loop principal de um jogo específico.
 * @param {string} gameId - O ID do jogo a atualizar
 */
function runGameLoop(gameId) {
    const game = activeGames[gameId];
    if (!game) return;

    // --- 1. Processar Lógica do Jogo ---
    // (Mover a física dos tanques e projéteis para aqui)

    // Simulação simples (a que tínhamos antes)
    for (const playerId in game.players) {
        const player = game.players[playerId];
        if (player.inputs) {
            if (player.inputs.left) player.angle -= ROTATION_SPEED;
            if (player.inputs.right) player.angle += ROTATION_SPEED;
            if (player.inputs.forward) {
                player.x += Math.cos(player.angle) * TANK_SPEED;
                player.y += Math.sin(player.angle) * TANK_SPEED;
            }
            if (player.inputs.backward) {
                player.x -= Math.cos(player.angle) * TANK_SPEED;
                player.y -= Math.sin(player.angle) * TANK_SPEED;
            }
            if (player.inputs.shoot) {
                console.log(`[${gameId}] Jogador ${player.slot} atirou!`);
                // TODO: Criar projétil
                player.inputs.shoot = false; // Resetar o tiro
            }
        }
    }

    // --- 2. Enviar Estado para os Jogadores ---
    /* * =============================================================
     * AQUI ESTÁ A CORREÇÃO (Linha 174)
     * =============================================================
     * Em vez de io.to(p1Id) e io.to(p2Id), que causavam o erro,
     * emitimos para a "sala" (room) que tem o nome do gameId.
     * Ambos os jogadores estão nesta sala.
     */
    io.to(gameId).emit('gameState', game);
}

// Inicia um loop global que itera sobre todos os jogos ativos
setInterval(() => {
    for (const gameId in activeGames) {
        runGameLoop(gameId);
    }
}, 1000 / 60); // 60 FPS

// --- Lógica de Conexão (Socket.IO) ---
io.on('connection', (socket) => {
    console.log(`Novo jogador conectado: ${socket.id}`);

    // --- 1. O jogador está a entrar num JOGO ou no LOBBY? ---
    const gameId = playerGameMap[socket.id];

    if (gameId && activeGames[gameId]) {
        // --- LÓGICA DO JOGO (game.html) ---
        // Este jogador pertence a um jogo ativo (ex: aceitou convite)
        const game = activeGames[gameId];
        // Verifica se o jogador ainda existe no jogo (pode ter sido desconectado)
        if (!game.players[socket.id]) {
             console.warn(`Jogador ${socket.id} tentou reconectar a um jogo [${gameId}] do qual já foi removido.`);
             // TODO: Mandar de volta ao menu
             return;
        }
        const player = game.players[socket.id];

        console.log(`Jogador ${socket.id} (re)conectou ao jogo [${gameId}] como ${player.slot}`);

        // Coloca o socket na "sala" desse jogo (caso seja uma reconexão)
        socket.join(gameId);

        // Informa ao cliente qual é o seu slot
        socket.emit('assignPlayer', { id: socket.id, slot: player.slot });

        // Envia o estado atual do jogo SÓ para ele
        socket.emit('gameState', game);

        // Ouve por inputs deste jogador
        socket.on('playerInput', (inputData) => {
            const game = activeGames[playerGameMap[socket.id]]; // Pega o jogo atual
            if (game && game.players[socket.id]) {
                game.players[socket.id].inputs = inputData; // Armazena os inputs para o loop
            }
        });

    } else {
        // --- LÓGICA DO LOBBY (menu.html) ---
        // Este é um novo jogador no menu
        const playerName = `Jogador ${playerCounter++}`;
        lobbyPlayers[socket.id] = {
            id: socket.id,
            name: playerName
        };

        // Informa a TODOS no lobby (inclusive o novo) sobre a lista atualizada
        io.emit('updatePlayerList', lobbyPlayers);

        // Ouve por um convite
        socket.on('sendInvite', (data) => {
            // data = { targetId, mode }
            const targetSocket = io.sockets.sockets.get(data.targetId);
            if (targetSocket) {
                console.log(`Retransmitindo convite de ${socket.id} para ${data.targetId} (Modo: ${data.mode})`);
                targetSocket.emit('receiveInvite', {
                    fromId: socket.id,
                    fromName: lobbyPlayers[socket.id].name,
                    mode: data.mode
                });
            } else {
                socket.emit('serverMessage', 'Esse jogador ficou offline.');
            }
        });

        // Ouve pela aceitação de um convite
        socket.on('acceptInvite', (data) => {
            /* * =============================================================
             * AQUI ESTÁ A CORREÇÃO DO BUG #2 (Linha 228)
             * =============================================================
             * Agora, 'data' contém { fromId, mode }
             */
            const inviterId = data.fromId;
            const accepterId = socket.id; // Quem aceitou
            const mode = data.mode; // O modo que o cliente nos enviou

            // Verifica se ambos ainda estão no lobby
            if (lobbyPlayers[inviterId] && lobbyPlayers[accepterId]) {
                const inviterName = lobbyPlayers[inviterId].name;
                const accepterName = lobbyPlayers[accepterId].name;

                // Remove ambos do lobby
                delete lobbyPlayers[inviterId];
                delete lobbyPlayers[accepterId];

                // Atualiza a lista do lobby para todos
                io.emit('updatePlayerList', lobbyPlayers);

                // Cria o jogo
                createNewGame(inviterId, accepterId, mode); // Passa o 'mode' correto

            } else {
                socket.emit('serverMessage', 'O outro jogador já não está disponível.');
            }
        });

        // Ouve pela recusa de um convite
        socket.on('declineInvite', (data) => {
            // data = { fromId }
            const targetSocket = io.sockets.sockets.get(data.fromId);
            if (targetSocket) {
                targetSocket.emit('inviteDeclined', {
                    fromName: lobbyPlayers[socket.id].name
                });
            }
        });
    }

    // --- Lógica de Desconexão (Global) ---
    socket.on('disconnect', () => {
        console.log(`Jogador desconectado: ${socket.id}`);

        if (lobbyPlayers[socket.id]) {
            // Estava no lobby
            delete lobbyPlayers[socket.id];
            io.emit('updatePlayerList', lobbyPlayers); // Atualiza o lobby

        } else if (playerGameMap[socket.id]) {
            // Estava num jogo
            const gameId = playerGameMap[socket.id];
            const game = activeGames[gameId];
            if (!game) return;
            
            // Se o jogador ainda estiver no jogo (não foi removido)
            if (game.players[socket.id]) {
                const playerSlot = game.players[socket.id].slot;
                const otherPlayerId = Object.keys(game.players).find(id => id !== socket.id);
                
                console.log(`Jogador ${playerSlot} desconectou do jogo [${gameId}]`);

                // Informa o outro jogador
                const otherSocket = io.sockets.sockets.get(otherPlayerId);
                if (otherSocket) {
                    otherSocket.emit('serverMessage', 'O seu oponente desconectou-se.');
                    // TODO: Lógica para "Vencer por W.O." e mandar o outro de volta ao menu
                }

                // Limpa o jogo
                delete activeGames[gameId];
                delete playerGameMap[socket.id];
                if (otherPlayerId) delete playerGameMap[otherPlayerId];
            }
        }
    });
});

// --- Inicia o Servidor ---
server.listen(PORT, () => {
    console.log(`Servidor "Programador Pro" rodando em http://localhost:${PORT}`);
    console.log("Abra este endereço em dois navegadores para testar.");
});