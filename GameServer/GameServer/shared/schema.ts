import { z } from "zod";

// ==========================================
// GAME CONSTANTS
// ==========================================
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const TANK_WIDTH = 40;
export const TANK_HEIGHT = 30;
export const CANNON_LENGTH = 35;
export const BULLET_SPEED = 7;
export const BULLET_RADIUS = 5;
export const TANK_SPEED = 2.8;
export const ROTATION_SPEED = 0.05;
export const RESPAWN_TIME = 3000;
export const POWERUP_SIZE = 30;
export const MAX_POWERUPS = 4;
export const POWERUP_SPAWN_INTERVAL = 5000;

// ==========================================
// POWER-UP TYPES
// ==========================================
export const PowerUpType = z.enum([
  'shield',
  'rapid_fire',
  'laser',
  'bouncing_bullet',
  'homing_missile'
]);
export type PowerUpType = z.infer<typeof PowerUpType>;

// ==========================================
// GAME MODES
// ==========================================
export const GameMode = z.enum(['ctf', 'dm']);
export type GameMode = z.infer<typeof GameMode>;

// ==========================================
// PLAYER / TANK
// ==========================================
export const PlayerSchema = z.object({
  id: z.string(),
  slot: z.enum(['p1', 'p2']),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  angle: z.number(),
  color: z.string(),
  isDestroyed: z.boolean(),
  respawnTime: z.number().nullable(),
  isShielded: z.boolean(),
  activePowerUp: PowerUpType.nullable(),
  powerUpExpiry: z.number().nullable(),
  hasFlag: z.boolean().optional(),
  lastShot: z.number().optional(),
});
export type Player = z.infer<typeof PlayerSchema>;

// ==========================================
// PROJECTILE
// ==========================================
export const ProjectileSchema = z.object({
  id: z.string(),
  type: z.enum(['bullet', 'laser', 'bouncing_bullet', 'homing_missile']),
  x: z.number(),
  y: z.number(),
  angle: z.number(),
  ownerId: z.string(),
  ownerSlot: z.enum(['p1', 'p2']),
  color: z.string(),
  createdAt: z.number(),
  bounces: z.number().optional(),
  targetId: z.string().optional(),
});
export type Projectile = z.infer<typeof ProjectileSchema>;

// ==========================================
// POWER-UP
// ==========================================
export const PowerUpSchema = z.object({
  id: z.string(),
  type: PowerUpType,
  x: z.number(),
  y: z.number(),
  createdAt: z.number(),
});
export type PowerUp = z.infer<typeof PowerUpSchema>;

// ==========================================
// FLAG (CTF Mode)
// ==========================================
export const FlagSchema = z.object({
  id: z.string(),
  team: z.enum(['p1', 'p2']),
  x: z.number(),
  y: z.number(),
  baseX: z.number(),
  baseY: z.number(),
  carrierId: z.string().nullable(),
  color: z.string(),
});
export type Flag = z.infer<typeof FlagSchema>;

// ==========================================
// WALL
// ==========================================
export const WallSchema = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
});
export type Wall = z.infer<typeof WallSchema>;

// ==========================================
// GAME STATE
// ==========================================
export const GameStateSchema = z.object({
  id: z.string(),
  mode: GameMode,
  players: z.record(z.string(), PlayerSchema),
  projectiles: z.array(ProjectileSchema),
  powerups: z.array(PowerUpSchema),
  flags: z.record(z.string(), FlagSchema).optional(),
  scores: z.object({
    p1: z.number(),
    p2: z.number(),
  }),
  map: z.object({
    walls: z.array(WallSchema),
  }),
  countdown: z.number().optional(),
  gameOver: z.boolean().optional(),
  winner: z.string().optional(),
});
export type GameState = z.infer<typeof GameStateSchema>;

// ==========================================
// LOBBY PLAYER
// ==========================================
export const LobbyPlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type LobbyPlayer = z.infer<typeof LobbyPlayerSchema>;

// ==========================================
// INPUT STATE
// ==========================================
export const InputStateSchema = z.object({
  forward: z.boolean(),
  backward: z.boolean(),
  left: z.boolean(),
  right: z.boolean(),
  shoot: z.boolean(),
});
export type InputState = z.infer<typeof InputStateSchema>;

// ==========================================
// WEBSOCKET MESSAGES
// ==========================================
export const WSMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('lobby:join'), name: z.string() }),
  z.object({ type: z.literal('lobby:playerList'), players: z.record(z.string(), LobbyPlayerSchema) }),
  z.object({ type: z.literal('invite:send'), targetId: z.string(), mode: GameMode }),
  z.object({ type: z.literal('invite:receive'), fromId: z.string(), fromName: z.string(), mode: GameMode }),
  z.object({ type: z.literal('invite:accept'), fromId: z.string(), mode: GameMode }),
  z.object({ type: z.literal('invite:decline'), fromId: z.string() }),
  z.object({ type: z.literal('invite:declined'), fromName: z.string() }),
  z.object({ type: z.literal('game:start'), gameId: z.string(), playerId: z.string() }),
  z.object({ type: z.literal('game:state'), state: GameStateSchema }),
  z.object({ type: z.literal('game:input'), input: InputStateSchema }),
  z.object({ type: z.literal('game:over'), winner: z.string(), winnerName: z.string() }),
  z.object({ type: z.literal('effect:create'), effectType: z.string(), x: z.number(), y: z.number() }),
  z.object({ type: z.literal('sound:play'), soundName: z.string() }),
]);
export type WSMessage = z.infer<typeof WSMessageSchema>;
