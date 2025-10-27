import { useEffect, useRef } from 'react';
import type { GameState, Player, Projectile, PowerUp, Flag } from '@shared/schema';
import { WORLD_WIDTH, WORLD_HEIGHT, TANK_WIDTH, TANK_HEIGHT, CANNON_LENGTH, BULLET_RADIUS, POWERUP_SIZE } from '@shared/schema';

interface GameCanvasProps {
  gameState: GameState;
  myPlayerId: string;
}

export function GameCanvas({ gameState, myPlayerId }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const animationRef = useRef<number | null>(null);

  // Update game state ref when prop changes
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Single persistent animation loop
    const animate = () => {
      const state = gameStateRef.current;
      if (!ctx || !state) {
        animationRef.current = requestAnimationFrame(animate);
        return;
      }

      // Clear canvas
      ctx.fillStyle = '#1a1f2e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Calculate scale and offset
      const scaleX = canvas.width / WORLD_WIDTH;
      const scaleY = canvas.height / WORLD_HEIGHT;
      const scale = Math.min(scaleX, scaleY) * 0.95;

      const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
      const offsetY = (canvas.height - WORLD_HEIGHT * scale) / 2;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Draw world border
      ctx.strokeStyle = 'hsl(47, 92%, 45%)';
      ctx.lineWidth = 3 / scale;
      ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      // Draw walls
      ctx.strokeStyle = 'hsl(0, 0%, 40%)';
      ctx.lineWidth = 5 / scale;
      state.map.walls.forEach(wall => {
        ctx.beginPath();
        ctx.moveTo(wall.x1, wall.y1);
        ctx.lineTo(wall.x2, wall.y2);
        ctx.stroke();
      });

      // Draw flags (CTF mode)
      if (state.flags) {
        Object.values(state.flags).forEach(flag => {
          drawFlag(ctx, flag, state);
        });
      }

      // Draw power-ups
      state.powerups.forEach(powerup => {
        drawPowerUp(ctx, powerup);
      });

      // Draw projectiles
      state.projectiles.forEach(projectile => {
        drawProjectile(ctx, projectile);
      });

      // Draw players/tanks
      Object.values(state.players).forEach(player => {
        if (!player.isDestroyed) {
          drawTank(ctx, player);
        }
      });

      ctx.restore();

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []); // Empty deps - run once on mount

  const drawTank = (ctx: CanvasRenderingContext2D, player: Player) => {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    // Tank body
    ctx.fillStyle = player.color;
    ctx.fillRect(-TANK_WIDTH / 2, -TANK_HEIGHT / 2, TANK_WIDTH, TANK_HEIGHT);

    // Cannon
    ctx.fillStyle = '#666';
    ctx.fillRect(0, -3, CANNON_LENGTH, 6);

    // Cabin
    ctx.fillStyle = player.color;
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, TANK_HEIGHT / 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Shield effect
    if (player.isShielded) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.strokeStyle = 'rgba(3, 169, 244, 0.8)';
      ctx.fillStyle = 'rgba(3, 169, 244, 0.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, TANK_WIDTH / 2 + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawProjectile = (ctx: CanvasRenderingContext2D, projectile: Projectile) => {
    ctx.fillStyle = projectile.color;
    
    if (projectile.type === 'laser') {
      ctx.save();
      ctx.translate(projectile.x, projectile.y);
      ctx.rotate(projectile.angle);
      ctx.strokeStyle = projectile.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(50, 0);
      ctx.stroke();
      ctx.restore();
    } else if (projectile.type === 'homing_missile') {
      ctx.save();
      ctx.translate(projectile.x, projectile.y);
      ctx.rotate(projectile.angle);
      ctx.fillStyle = projectile.color;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, BULLET_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawPowerUp = (ctx: CanvasRenderingContext2D, powerup: PowerUp) => {
    const bobY = Math.sin(Date.now() / 500) * 4;

    ctx.save();
    ctx.translate(powerup.x, powerup.y + bobY);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 2, POWERUP_SIZE / 2, POWERUP_SIZE / 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Power-up box
    ctx.fillStyle = 'hsl(47, 100%, 50%)';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, POWERUP_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Icon text
    ctx.fillStyle = '#000';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const iconText = powerup.type.charAt(0).toUpperCase();
    ctx.fillText(iconText, 0, 0);

    ctx.restore();
  };

  const drawFlag = (ctx: CanvasRenderingContext2D, flag: Flag, gameState: GameState) => {
    if (flag.carrierId) {
      const carrier = gameState.players[flag.carrierId];
      if (carrier && !carrier.isDestroyed) {
        ctx.save();
        ctx.translate(carrier.x, carrier.y);
        ctx.fillStyle = flag.color;
        ctx.beginPath();
        ctx.moveTo(0, -TANK_HEIGHT / 2 - 5);
        ctx.lineTo(15, -TANK_HEIGHT / 2 - 10);
        ctx.lineTo(0, -TANK_HEIGHT / 2 - 20);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }
    }

    ctx.save();
    ctx.translate(flag.x, flag.y);

    // Base
    ctx.fillStyle = '#555';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    // Pole
    ctx.fillStyle = '#ccc';
    ctx.fillRect(-2, -30, 4, 30);

    // Flag
    ctx.fillStyle = flag.color;
    ctx.beginPath();
    ctx.moveTo(2, -30);
    ctx.lineTo(20, -22);
    ctx.lineTo(2, -15);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      className="absolute inset-0 w-full h-full"
    />
  );
}
