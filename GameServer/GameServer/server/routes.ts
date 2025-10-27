import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "crypto";
import type { GameState, Player, Projectile, PowerUp, Flag, LobbyPlayer, InputState, GameMode, Wall, PowerUpType } from "@shared/schema";
import { WORLD_WIDTH, WORLD_HEIGHT, TANK_SPEED, ROTATION_SPEED, BULLET_SPEED, RESPAWN_TIME, POWERUP_SPAWN_INTERVAL, MAX_POWERUPS, TANK_WIDTH, TANK_HEIGHT } from "@shared/schema";

// ==========================================
// SERVER STATE
// ==========================================
interface ExtendedWebSocket extends WebSocket {
  playerId?: string;
  playerName?: string;
  gameId?: string;
}

const lobbyPlayers = new Map<string, LobbyPlayer>();
const activeGames = new Map<string, GameState>();
const playerGameMap = new Map<string, string>();
const playerSockets = new Map<string, ExtendedWebSocket>();
const gamePowerupTimers = new Map<string, NodeJS.Timeout>();
let playerCounter = 1;

// ==========================================
// GAME MAPS
// ==========================================
const campaignMaps: Wall[][] = [
  [
    { x1: 300, y1: 100, x2: 300, y2: 300 },
    { x1: 980, y1: 420, x2: 980, y2: 620 }
  ],
  [
    { x1: 640, y1: 100, x2: 640, y2: 300 },
    { x1: 640, y1: 420, x2: 640, y2: 620 }
  ],
  [
    { x1: 640, y1: 0, x2: 640, y2: 720 },
    { x1: 0, y1: 360, x2: 1280, y2: 360 }
  ]
];

function generateMazeWalls(): Wall[] {
  const walls: Wall[] = [];
  for (let i = 0; i < 8; i++) {
    const x1 = Math.random() * (WORLD_WIDTH - 200) + 100;
    const y1 = Math.random() * (WORLD_HEIGHT - 200) + 100;
    const horizontal = Math.random() > 0.5;
    const length = 100 + Math.random() * 150;
    
    walls.push({
      x1,
      y1,
      x2: horizontal ? x1 + length : x1,
      y2: horizontal ? y1 : y1 + length
    });
  }
  return walls;
}

// ==========================================
// COLLISION DETECTION
// ==========================================
function checkWallCollision(x: number, y: number, walls: Wall[]): boolean {
  const padding = TANK_WIDTH / 2 + 5;
  
  for (const wall of walls) {
    const dist = pointToLineDistance(x, y, wall.x1, wall.y1, wall.x2, wall.y2);
    if (dist < padding) {
      return true;
    }
  }
  return false;
}

function pointToLineDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;

  if (lenSq !== 0) param = dot / lenSq;

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = px - xx;
  const dy = py - yy;
  return Math.sqrt(dx * dx + dy * dy);
}

function checkCircleCollision(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): boolean {
  const dx = x1 - x2;
  const dy = y1 - y2;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < (r1 + r2);
}

// ==========================================
// GAME CREATION
// ==========================================
function createNewGame(p1Id: string, p2Id: string, mode: GameMode): string {
  const gameId = randomUUID();
  const p1Socket = playerSockets.get(p1Id);
  const p2Socket = playerSockets.get(p2Id);

  const p1Name = p1Socket?.playerName || 'Player 1';
  const p2Name = p2Socket?.playerName || 'Player 2';

  const mapWalls = mode === 'ctf' 
    ? campaignMaps[Math.floor(Math.random() * campaignMaps.length)]
    : generateMazeWalls();

  const gameState: GameState = {
    id: gameId,
    mode,
    players: {
      [p1Id]: {
        id: p1Id,
        slot: 'p1',
        name: p1Name,
        x: 150,
        y: WORLD_HEIGHT / 2,
        angle: 0,
        color: '#03a9f4',
        isDestroyed: false,
        respawnTime: null,
        isShielded: false,
        activePowerUp: null,
        powerUpExpiry: null,
        hasFlag: false,
        lastShot: 0
      },
      [p2Id]: {
        id: p2Id,
        slot: 'p2',
        name: p2Name,
        x: WORLD_WIDTH - 150,
        y: WORLD_HEIGHT / 2,
        angle: Math.PI,
        color: '#f44336',
        isDestroyed: false,
        respawnTime: null,
        isShielded: false,
        activePowerUp: null,
        powerUpExpiry: null,
        hasFlag: false,
        lastShot: 0
      }
    },
    projectiles: [],
    powerups: [],
    scores: { p1: 0, p2: 0 },
    map: { walls: mapWalls },
    gameOver: false
  };

  if (mode === 'ctf') {
    gameState.flags = {
      flag_p1: {
        id: 'flag_p1',
        team: 'p1',
        x: 150,
        y: WORLD_HEIGHT / 2,
        baseX: 150,
        baseY: WORLD_HEIGHT / 2,
        carrierId: null,
        color: '#03a9f4'
      },
      flag_p2: {
        id: 'flag_p2',
        team: 'p2',
        x: WORLD_WIDTH - 150,
        y: WORLD_HEIGHT / 2,
        baseX: WORLD_WIDTH - 150,
        baseY: WORLD_HEIGHT / 2,
        carrierId: null,
        color: '#f44336'
      }
    };
  }

  activeGames.set(gameId, gameState);
  playerGameMap.set(p1Id, gameId);
  playerGameMap.set(p2Id, gameId);

  if (p1Socket) {
    p1Socket.gameId = gameId;
    p1Socket.send(JSON.stringify({ type: 'game:start', gameId, playerId: p1Id }));
  }
  if (p2Socket) {
    p2Socket.gameId = gameId;
    p2Socket.send(JSON.stringify({ type: 'game:start', gameId, playerId: p2Id }));
  }

  // Start power-up spawning
  const powerupTimer = setInterval(() => spawnPowerUp(gameId), POWERUP_SPAWN_INTERVAL);
  gamePowerupTimers.set(gameId, powerupTimer);

  console.log(`[Game Created] ${gameId} - Mode: ${mode}`);

  return gameId;
}

// ==========================================
// POWER-UP SYSTEM
// ==========================================
function spawnPowerUp(gameId: string) {
  const game = activeGames.get(gameId);
  if (!game || game.gameOver || game.powerups.length >= MAX_POWERUPS) return;

  const types: PowerUpType[] = ['shield', 'rapid_fire', 'laser', 'bouncing_bullet', 'homing_missile'];
  const type = types[Math.floor(Math.random() * types.length)];

  const powerup: PowerUp = {
    id: randomUUID(),
    type,
    x: Math.random() * (WORLD_WIDTH - 200) + 100,
    y: Math.random() * (WORLD_HEIGHT - 200) + 100,
    createdAt: Date.now()
  };

  game.powerups.push(powerup);
}

function checkPowerUpCollection(game: GameState) {
  for (const playerId in game.players) {
    const player = game.players[playerId];
    if (player.isDestroyed) continue;

    for (let i = game.powerups.length - 1; i >= 0; i--) {
      const powerup = game.powerups[i];
      if (checkCircleCollision(player.x, player.y, TANK_WIDTH / 2, powerup.x, powerup.y, 20)) {
        // Collect power-up
        player.activePowerUp = powerup.type;
        
        if (powerup.type === 'shield') {
          player.isShielded = true;
          player.powerUpExpiry = Date.now() + 10000;
        } else if (powerup.type === 'rapid_fire') {
          player.powerUpExpiry = Date.now() + 10000;
        } else if (powerup.type === 'laser') {
          player.powerUpExpiry = Date.now() + 10000;
        } else if (powerup.type === 'bouncing_bullet') {
          player.powerUpExpiry = Date.now() + 10000;
        } else if (powerup.type === 'homing_missile') {
          player.powerUpExpiry = Date.now() + 10000;
        }

        game.powerups.splice(i, 1);
        broadcast(game.id, { type: 'sound:play', soundName: 'powerup' });
        break;
      }
    }
  }
}

// ==========================================
// GAME LOOP
// ==========================================
function runGameLoop(gameId: string) {
  const game = activeGames.get(gameId);
  if (!game || game.gameOver) return;

  const now = Date.now();

  // Update projectiles
  for (let i = game.projectiles.length - 1; i >= 0; i--) {
    const proj = game.projectiles[i];
    
    // Move projectile
    proj.x += Math.cos(proj.angle) * BULLET_SPEED;
    proj.y += Math.sin(proj.angle) * BULLET_SPEED;

    // Check wall collisions for bouncing bullets
    if (proj.type === 'bouncing_bullet' && (!proj.bounces || proj.bounces < 3)) {
      // Simple bounce logic - if hits wall, reverse direction
      if (proj.x < 0 || proj.x > WORLD_WIDTH) {
        proj.angle = Math.PI - proj.angle;
        proj.bounces = (proj.bounces || 0) + 1;
      }
      if (proj.y < 0 || proj.y > WORLD_HEIGHT) {
        proj.angle = -proj.angle;
        proj.bounces = (proj.bounces || 0) + 1;
      }
    } else {
      // Remove if out of bounds
      if (proj.x < 0 || proj.x > WORLD_WIDTH || proj.y < 0 || proj.y > WORLD_HEIGHT) {
        game.projectiles.splice(i, 1);
        continue;
      }
    }

    // Remove if too old
    if (now - proj.createdAt > 7000) {
      game.projectiles.splice(i, 1);
      continue;
    }

    // Check collisions with players
    for (const playerId in game.players) {
      const player = game.players[playerId];
      if (player.id === proj.ownerId || player.isDestroyed) continue;

      if (checkCircleCollision(proj.x, proj.y, 5, player.x, player.y, TANK_WIDTH / 2)) {
        // Hit!
        if (!player.isShielded) {
          player.isDestroyed = true;
          player.respawnTime = now + RESPAWN_TIME;

          // Update score for DM mode
          if (game.mode === 'dm') {
            game.scores[proj.ownerSlot]++;
            
            // Check for winner (5 kills)
            if (game.scores[proj.ownerSlot] >= 5) {
              endGame(game, proj.ownerSlot);
            }
          }

          // Drop flag if carrying
          if (game.flags && player.hasFlag) {
            for (const flagId in game.flags) {
              if (game.flags[flagId].carrierId === player.id) {
                game.flags[flagId].carrierId = null;
                game.flags[flagId].x = player.x;
                game.flags[flagId].y = player.y;
                player.hasFlag = false;
              }
            }
          }

          broadcast(gameId, { type: 'effect:create', effectType: 'explosion', x: player.x, y: player.y });
          broadcast(gameId, { type: 'sound:play', soundName: 'explosion' });
        } else {
          broadcast(gameId, { type: 'sound:play', soundName: 'shield_hit' });
        }

        game.projectiles.splice(i, 1);
        break;
      }
    }
  }

  // Update power-ups
  checkPowerUpCollection(game);

  // Update power-up expiry
  for (const playerId in game.players) {
    const player = game.players[playerId];
    if (player.powerUpExpiry && now > player.powerUpExpiry) {
      player.activePowerUp = null;
      player.powerUpExpiry = null;
      player.isShielded = false;
    }
  }

  // CTF flag logic
  if (game.mode === 'ctf' && game.flags) {
    for (const flagId in game.flags) {
      const flag = game.flags[flagId];
      
      // Check if player picks up enemy flag
      for (const playerId in game.players) {
        const player = game.players[playerId];
        if (player.isDestroyed) continue;

        // Can only pick up enemy flag
        if (flag.team !== player.slot && !flag.carrierId) {
          if (checkCircleCollision(player.x, player.y, TANK_WIDTH / 2, flag.x, flag.y, 20)) {
            flag.carrierId = player.id;
            player.hasFlag = true;
            broadcast(gameId, { type: 'sound:play', soundName: 'flag_pickup' });
          }
        }

        // Update flag position if being carried
        if (flag.carrierId === player.id) {
          flag.x = player.x;
          flag.y = player.y;

          // Check if at own base for capture
          const ownFlag = Object.values(game.flags).find(f => f.team === player.slot);
          if (ownFlag && checkCircleCollision(player.x, player.y, TANK_WIDTH / 2, ownFlag.baseX, ownFlag.baseY, 30)) {
            // Captured!
            game.scores[player.slot]++;
            flag.carrierId = null;
            flag.x = flag.baseX;
            flag.y = flag.baseY;
            player.hasFlag = false;
            
            broadcast(gameId, { type: 'sound:play', soundName: 'flag_capture' });

            // CTF: first capture wins
            endGame(game, player.slot);
          }
        }
      }
    }
  }

  // Respawn check
  for (const playerId in game.players) {
    const player = game.players[playerId];
    if (player.isDestroyed && player.respawnTime && now >= player.respawnTime) {
      if (player.slot === 'p1') {
        player.x = 150;
        player.y = WORLD_HEIGHT / 2;
        player.angle = 0;
      } else {
        player.x = WORLD_WIDTH - 150;
        player.y = WORLD_HEIGHT / 2;
        player.angle = Math.PI;
      }
      player.isDestroyed = false;
      player.respawnTime = null;
      player.isShielded = true;
      player.powerUpExpiry = now + 2000;
    }
  }

  // Broadcast game state
  broadcast(gameId, { type: 'game:state', state: game });
}

function endGame(game: GameState, winnerSlot: 'p1' | 'p2') {
  game.gameOver = true;
  const winner = Object.values(game.players).find(p => p.slot === winnerSlot);
  
  if (winner) {
    broadcast(game.id, {
      type: 'game:over',
      winner: winnerSlot,
      winnerName: winner.name
    });
  }

  // Clean up
  const timer = gamePowerupTimers.get(game.id);
  if (timer) {
    clearInterval(timer);
    gamePowerupTimers.delete(game.id);
  }
}

setInterval(() => {
  activeGames.forEach((game, gameId) => {
    runGameLoop(gameId);
  });
}, 1000 / 60);

// ==========================================
// HELPER FUNCTIONS
// ==========================================
function broadcast(gameId: string, message: any) {
  const game = activeGames.get(gameId);
  if (!game) return;

  Object.keys(game.players).forEach(playerId => {
    const socket = playerSockets.get(playerId);
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  });
}

function broadcastLobby() {
  const playersObj: Record<string, LobbyPlayer> = {};
  lobbyPlayers.forEach((player, id) => {
    playersObj[id] = player;
  });

  lobbyPlayers.forEach((_, playerId) => {
    const socket = playerSockets.get(playerId);
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({
        type: 'lobby:playerList',
        players: playersObj
      }));
    }
  });
}

// ==========================================
// WEBSOCKET SERVER
// ==========================================
export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: ExtendedWebSocket) => {
    const playerId = randomUUID();
    ws.playerId = playerId;
    playerSockets.set(playerId, ws);

    console.log(`[Connection] Player ${playerId} connected`);

    ws.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());

        switch (message.type) {
          case 'lobby:join':
            handleLobbyJoin(ws, playerId, message.name);
            break;

          case 'invite:send':
            handleInviteSend(playerId, message.targetId, message.mode);
            break;

          case 'invite:accept':
            handleInviteAccept(playerId, message.fromId, message.mode);
            break;

          case 'invite:decline':
            handleInviteDecline(playerId, message.fromId);
            break;

          case 'game:input':
            handleGameInput(playerId, message.input);
            break;
        }
      } catch (error) {
        console.error('[WebSocket Error]', error);
      }
    });

    ws.on('close', () => {
      handleDisconnect(playerId);
    });
  });

  return httpServer;
}

function handleLobbyJoin(ws: ExtendedWebSocket, playerId: string, name?: string) {
  const playerName = name || `Player${playerCounter++}`;
  ws.playerName = playerName;
  
  lobbyPlayers.set(playerId, { id: playerId, name: playerName });
  broadcastLobby();
  
  console.log(`[Lobby] ${playerName} joined`);
}

function handleInviteSend(fromId: string, targetId: string, mode: GameMode) {
  const fromPlayer = lobbyPlayers.get(fromId);
  const targetSocket = playerSockets.get(targetId);

  if (!fromPlayer || !targetSocket) return;

  targetSocket.send(JSON.stringify({
    type: 'invite:receive',
    fromId,
    fromName: fromPlayer.name,
    mode
  }));

  console.log(`[Invite] ${fromPlayer.name} invited to ${mode}`);
}

function handleInviteAccept(accepterId: string, inviterId: string, mode: GameMode) {
  lobbyPlayers.delete(accepterId);
  lobbyPlayers.delete(inviterId);
  broadcastLobby();

  createNewGame(inviterId, accepterId, mode);
}

function handleInviteDecline(declinerId: string, inviterId: string) {
  const declinerName = lobbyPlayers.get(declinerId)?.name || 'Player';
  const inviterSocket = playerSockets.get(inviterId);

  if (inviterSocket) {
    inviterSocket.send(JSON.stringify({
      type: 'invite:declined',
      fromName: declinerName
    }));
  }
}

function handleGameInput(playerId: string, input: InputState) {
  const gameId = playerGameMap.get(playerId);
  if (!gameId) return;

  const game = activeGames.get(gameId);
  if (!game || game.gameOver) return;

  const player = game.players[playerId];
  if (!player || player.isDestroyed) return;

  const now = Date.now();

  // Save current position for collision rollback
  const oldX = player.x;
  const oldY = player.y;

  // Apply rotation
  if (input.left) player.angle -= ROTATION_SPEED;
  if (input.right) player.angle += ROTATION_SPEED;

  // Apply movement
  if (input.forward) {
    player.x += Math.cos(player.angle) * TANK_SPEED;
    player.y += Math.sin(player.angle) * TANK_SPEED;
  }
  if (input.backward) {
    player.x -= Math.cos(player.angle) * TANK_SPEED;
    player.y -= Math.sin(player.angle) * TANK_SPEED;
  }

  // Check wall collision
  if (checkWallCollision(player.x, player.y, game.map.walls)) {
    player.x = oldX;
    player.y = oldY;
  }

  // Clamp to world bounds
  player.x = Math.max(TANK_WIDTH, Math.min(WORLD_WIDTH - TANK_WIDTH, player.x));
  player.y = Math.max(TANK_HEIGHT, Math.min(WORLD_HEIGHT - TANK_HEIGHT, player.y));

  // Handle shooting
  const shootCooldown = player.activePowerUp === 'rapid_fire' ? 100 : 500;
  
  if (input.shoot && (!player.lastShot || now - player.lastShot > shootCooldown)) {
    let projectileType: Projectile['type'] = 'bullet';
    
    if (player.activePowerUp === 'laser') projectileType = 'laser';
    else if (player.activePowerUp === 'bouncing_bullet') projectileType = 'bouncing_bullet';
    else if (player.activePowerUp === 'homing_missile') projectileType = 'homing_missile';

    const projectile: Projectile = {
      id: randomUUID(),
      type: projectileType,
      x: player.x + Math.cos(player.angle) * 40,
      y: player.y + Math.sin(player.angle) * 40,
      angle: player.angle,
      ownerId: playerId,
      ownerSlot: player.slot,
      color: player.color,
      createdAt: now,
      bounces: 0
    };

    game.projectiles.push(projectile);
    player.lastShot = now;

    broadcast(gameId, { type: 'sound:play', soundName: 'shoot' });
  }
}

function handleDisconnect(playerId: string) {
  console.log(`[Disconnect] Player ${playerId}`);

  if (lobbyPlayers.has(playerId)) {
    lobbyPlayers.delete(playerId);
    broadcastLobby();
  }

  const gameId = playerGameMap.get(playerId);
  if (gameId) {
    const game = activeGames.get(gameId);
    if (game) {
      game.gameOver = true;
      
      const otherPlayerId = Object.keys(game.players).find(id => id !== playerId);
      if (otherPlayerId) {
        const otherSocket = playerSockets.get(otherPlayerId);
        if (otherSocket) {
          otherSocket.send(JSON.stringify({
            type: 'game:over',
            winner: game.players[otherPlayerId].slot,
            winnerName: game.players[otherPlayerId].name
          }));
        }

        playerGameMap.delete(otherPlayerId);
        lobbyPlayers.set(otherPlayerId, {
          id: otherPlayerId,
          name: game.players[otherPlayerId].name
        });
      }

      const timer = gamePowerupTimers.get(gameId);
      if (timer) {
        clearInterval(timer);
        gamePowerupTimers.delete(gameId);
      }

      activeGames.delete(gameId);
      playerGameMap.delete(playerId);
      broadcastLobby();
    }
  }

  playerSockets.delete(playerId);
}
