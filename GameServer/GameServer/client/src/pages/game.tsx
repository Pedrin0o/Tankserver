import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useWebSocket } from '@/lib/websocket';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { GameState, InputState } from '@shared/schema';
import { GameCanvas } from '@/components/game-canvas';

export default function Game() {
  const [, setLocation] = useLocation();
  const { send, addEventListener, removeEventListener } = useWebSocket();
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string>('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [showGameOver, setShowGameOver] = useState(false);
  const [gameOverData, setGameOverData] = useState<{winner: string; winnerName: string} | null>(null);
  const inputStateRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    shoot: false
  });

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'game:start':
          console.log('[Game] Received game:start with playerId:', message.playerId);
          setMyPlayerId(message.playerId);
          break;

        case 'game:state':
          setGameState(message.state);
          if (message.state.countdown) {
            setCountdown(message.state.countdown);
          }
          break;
        
        case 'game:over':
          setGameOverData({
            winner: message.winner,
            winnerName: message.winnerName
          });
          setShowGameOver(true);
          setTimeout(() => {
            setLocation('/');
          }, 5000);
          break;
      }
    };

    addEventListener('message', handleMessage);

    return () => {
      removeEventListener('message', handleMessage);
    };
  }, [addEventListener, removeEventListener, setLocation]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      let updated = false;

      switch (key) {
        case 'w':
        case 'arrowup':
          if (!inputStateRef.current.forward) {
            inputStateRef.current.forward = true;
            updated = true;
          }
          break;
        case 's':
        case 'arrowdown':
          if (!inputStateRef.current.backward) {
            inputStateRef.current.backward = true;
            updated = true;
          }
          break;
        case 'a':
        case 'arrowleft':
          if (!inputStateRef.current.left) {
            inputStateRef.current.left = true;
            updated = true;
          }
          break;
        case 'd':
        case 'arrowright':
          if (!inputStateRef.current.right) {
            inputStateRef.current.right = true;
            updated = true;
          }
          break;
        case ' ':
          e.preventDefault();
          if (!inputStateRef.current.shoot) {
            inputStateRef.current.shoot = true;
            updated = true;
          }
          break;
      }

      if (updated) {
        send({ type: 'game:input', input: inputStateRef.current });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      let updated = false;

      switch (key) {
        case 'w':
        case 'arrowup':
          if (inputStateRef.current.forward) {
            inputStateRef.current.forward = false;
            updated = true;
          }
          break;
        case 's':
        case 'arrowdown':
          if (inputStateRef.current.backward) {
            inputStateRef.current.backward = false;
            updated = true;
          }
          break;
        case 'a':
        case 'arrowleft':
          if (inputStateRef.current.left) {
            inputStateRef.current.left = false;
            updated = true;
          }
          break;
        case 'd':
        case 'arrowright':
          if (inputStateRef.current.right) {
            inputStateRef.current.right = false;
            updated = true;
          }
          break;
        case ' ':
          e.preventDefault();
          if (inputStateRef.current.shoot) {
            inputStateRef.current.shoot = false;
            updated = true;
          }
          break;
      }

      if (updated) {
        send({ type: 'game:input', input: inputStateRef.current });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [send]);

  if (!gameState) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 border-2 border-primary/20">
          <p className="text-2xl font-bold text-primary tracking-wide animate-pulse-glow">
            LOADING ARENA...
          </p>
        </Card>
      </div>
    );
  }

  const myPlayer = gameState.players[myPlayerId];

  return (
    <div className="relative w-screen h-screen bg-background overflow-hidden">
      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-10">
        <h1 className="text-4xl font-bold text-primary tracking-wider" style={{textShadow: '0 0 20px hsl(var(--primary) / 0.5)'}}>
          TANK BATTLE ARENA
        </h1>
      </div>

      <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-2">
        <Badge 
          data-testid="score-p1"
          className="text-lg px-4 py-2 bg-player1/20 border-2 border-player1 text-player1 font-bold"
        >
          P1: {gameState.scores.p1}
        </Badge>
        <Badge 
          data-testid="score-p2"
          className="text-lg px-4 py-2 bg-player2/20 border-2 border-player2 text-player2 font-bold"
        >
          P2: {gameState.scores.p2}
        </Badge>
      </div>

      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-2 items-end">
        {myPlayer?.activePowerUp && (
          <Badge 
            data-testid="powerup-current"
            className="text-lg px-4 py-2 bg-powerup/20 border-2 border-powerup text-powerup font-bold uppercase"
          >
            {myPlayer.activePowerUp.replace('_', ' ')}
          </Badge>
        )}
        {myPlayer?.isShielded && (
          <Badge 
            data-testid="shield-active"
            className="text-lg px-4 py-2 bg-blue-500/20 border-2 border-blue-500 text-blue-500 font-bold"
          >
            SHIELD ACTIVE
          </Badge>
        )}
      </div>

      {countdown !== null && countdown > 0 && (
        <div 
          data-testid="countdown-display"
          className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
        >
          <div 
            className="text-[15rem] font-bold text-primary animate-scale-in"
            style={{textShadow: '0 0 40px hsl(var(--primary) / 0.8)'}}
          >
            {countdown}
          </div>
        </div>
      )}

      <GameCanvas gameState={gameState} myPlayerId={myPlayerId} />

      {showGameOver && gameOverData && (
        <div className="absolute inset-0 bg-background/90 flex items-center justify-center z-50 animate-fade-in">
          <Card className="p-12 border-4 border-primary shadow-2xl text-center">
            <h2 className="text-6xl font-bold text-primary mb-4 tracking-wider uppercase">
              GAME OVER
            </h2>
            <p className="text-3xl font-bold mb-6">
              <span className={gameOverData.winner === 'p1' ? 'text-player1' : 'text-player2'}>
                {gameOverData.winnerName}
              </span>
              <br />
              <span className="text-foreground">WINS!</span>
            </p>
            <p className="text-xl text-muted-foreground">Returning to lobby...</p>
          </Card>
        </div>
      )}

      <div className="absolute top-20 right-4 z-10">
        <Card className="p-4 bg-card/80 border-primary/20">
          <p className="text-sm font-bold text-foreground mb-2 uppercase">Controls:</p>
          <div className="text-xs text-muted-foreground space-y-1">
            <p><span className="text-primary font-bold">W/↑</span> - Forward</p>
            <p><span className="text-primary font-bold">S/↓</span> - Backward</p>
            <p><span className="text-primary font-bold">A/←</span> - Turn Left</p>
            <p><span className="text-primary font-bold">D/→</span> - Turn Right</p>
            <p><span className="text-primary font-bold">SPACE</span> - Shoot</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
