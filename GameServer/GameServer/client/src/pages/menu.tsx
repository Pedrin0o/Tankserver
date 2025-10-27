import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { useWebSocket } from '@/lib/websocket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GameMode, type LobbyPlayer } from '@shared/schema';
import { Users, Swords, Flag } from 'lucide-react';

export default function Menu() {
  const [, setLocation] = useLocation();
  const { send, addEventListener, removeEventListener, isConnected } = useWebSocket();
  const [playerName, setPlayerName] = useState('');
  const [myId, setMyId] = useState<string>('');
  const [lobbyPlayers, setLobbyPlayers] = useState<Record<string, LobbyPlayer>>({});
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState('');
  const [showInvitePopup, setShowInvitePopup] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<{fromId: string; fromName: string; mode: GameMode} | null>(null);
  const hasJoinedRef = useRef(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'lobby:playerList':
          setLobbyPlayers(message.players);
          const currentMyId = Object.keys(message.players).find(id => 
            message.players[id].name === playerName
          );
          if (currentMyId) setMyId(currentMyId);
          break;
        
        case 'invite:receive':
          setPendingInvite({
            fromId: message.fromId,
            fromName: message.fromName,
            mode: message.mode
          });
          setShowInvitePopup(true);
          break;
        
        case 'invite:declined':
          setInviteStatus(`${message.fromName} declined your invite.`);
          setTimeout(() => setInviteStatus(''), 3000);
          break;
        
        case 'game:start':
          setLocation('/game');
          break;
      }
    };

    addEventListener('message', handleMessage);

    // Join lobby when connected
    if (isConnected && !hasJoinedRef.current) {
      const name = playerName || `Player${Math.floor(Math.random() * 1000)}`;
      setPlayerName(name);
      send({ type: 'lobby:join', name });
      hasJoinedRef.current = true;
    }

    return () => {
      removeEventListener('message', handleMessage);
    };
  }, [addEventListener, removeEventListener, isConnected, send, playerName, setLocation]);

  const sendInvite = (mode: GameMode) => {
    if (!selectedPlayerId) {
      setInviteStatus('Please select a player first!');
      setTimeout(() => setInviteStatus(''), 3000);
      return;
    }

    send({
      type: 'invite:send',
      targetId: selectedPlayerId,
      mode
    });
    setInviteStatus('Invite sent. Waiting for response...');
  };

  const handleAcceptInvite = () => {
    if (pendingInvite) {
      send({
        type: 'invite:accept',
        fromId: pendingInvite.fromId,
        mode: pendingInvite.mode
      });
      setShowInvitePopup(false);
      setPendingInvite(null);
    }
  };

  const handleDeclineInvite = () => {
    if (pendingInvite) {
      send({
        type: 'invite:decline',
        fromId: pendingInvite.fromId
      });
      setShowInvitePopup(false);
      setPendingInvite(null);
    }
  };

  const otherPlayers = Object.entries(lobbyPlayers).filter(([id]) => id !== myId);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl p-8 border-2 border-primary/20 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-6xl font-bold text-primary mb-2 tracking-wider animate-fade-in" style={{textShadow: '0 0 20px hsl(var(--primary) / 0.5)'}}>
            TANK BATTLE ARENA
          </h1>
          <p className="text-muted-foreground text-lg tracking-wide">Multiplayer Combat Game</p>
        </div>

        <div className="mb-8">
          <label htmlFor="player-name" className="block text-sm font-bold mb-2 text-foreground tracking-wide">
            YOUR CALLSIGN
          </label>
          <Input
            id="player-name"
            data-testid="input-player-name"
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Enter your name..."
            className="text-lg font-mono h-12 border-2 border-primary/30 focus:border-primary bg-card"
            maxLength={20}
            disabled={hasJoinedRef.current}
          />
        </div>

        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4 text-foreground tracking-wide uppercase">Choose Game Mode</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button
              data-testid="button-mode-ctf"
              onClick={() => sendInvite('ctf')}
              className="h-24 text-xl font-bold uppercase tracking-wider bg-player1 hover:bg-player1/90 text-background border-2 border-player1"
              disabled={!selectedPlayerId || !isConnected}
            >
              <Flag className="mr-3 h-8 w-8" />
              Capture The Flag
            </Button>
            <Button
              data-testid="button-mode-dm"
              onClick={() => sendInvite('dm')}
              className="h-24 text-xl font-bold uppercase tracking-wider bg-player2 hover:bg-player2/90 text-background border-2 border-player2"
              disabled={!selectedPlayerId || !isConnected}
            >
              <Swords className="mr-3 h-8 w-8" />
              Deathmatch
            </Button>
          </div>
          {inviteStatus && (
            <p data-testid="text-invite-status" className="text-center mt-4 text-primary font-bold tracking-wide">
              {inviteStatus}
            </p>
          )}
        </div>

        <div className="border-t-2 border-primary/20 pt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-foreground tracking-wide uppercase flex items-center gap-2">
              <Users className="h-6 w-6" />
              Online Players
            </h2>
            <Badge variant="outline" className="text-lg px-4 py-1">
              {isConnected ? 'Connected' : 'Connecting...'}
            </Badge>
          </div>

          {otherPlayers.length === 0 ? (
            <div className="bg-card border-2 border-muted rounded-lg p-8 text-center">
              <p className="text-muted-foreground text-lg tracking-wide">Waiting for other players to join...</p>
            </div>
          ) : (
            <div className="bg-card border-2 border-muted rounded-lg overflow-hidden">
              {otherPlayers.map(([id, player]) => (
                <button
                  key={id}
                  data-testid={`player-item-${id}`}
                  onClick={() => setSelectedPlayerId(id)}
                  className={`
                    w-full p-4 text-left font-mono text-lg transition-all border-b border-muted last:border-b-0
                    hover-elevate active-elevate-2
                    ${selectedPlayerId === id ? 'bg-primary/20 border-l-4 border-l-primary' : 'hover:bg-muted/50'}
                  `}
                >
                  <span className={selectedPlayerId === id ? 'text-primary font-bold' : 'text-foreground'}>
                    {player.name}
                  </span>
                  {selectedPlayerId === id && (
                    <Badge className="ml-2 bg-primary text-background">Selected</Badge>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {showInvitePopup && pendingInvite && (
        <div className="fixed inset-0 bg-background/90 flex items-center justify-center z-50 p-4 animate-fade-in">
          <Card className="w-full max-w-md p-8 border-2 border-primary shadow-2xl animate-scale-in">
            <h3 className="text-3xl font-bold text-primary mb-4 tracking-wide uppercase text-center">
              Game Invite!
            </h3>
            <p className="text-center text-foreground text-xl mb-6 font-mono">
              <span className="text-primary font-bold">{pendingInvite.fromName}</span>
              <br />
              invites you to play:
              <br />
              <span className="text-primary font-bold uppercase">
                {pendingInvite.mode === 'ctf' ? 'Capture The Flag' : 'Deathmatch'}
              </span>
            </p>
            <div className="flex gap-4">
              <Button
                data-testid="button-accept-invite"
                onClick={handleAcceptInvite}
                className="flex-1 h-14 text-lg font-bold uppercase tracking-wide bg-green-600 hover:bg-green-700"
              >
                Accept
              </Button>
              <Button
                data-testid="button-decline-invite"
                onClick={handleDeclineInvite}
                variant="destructive"
                className="flex-1 h-14 text-lg font-bold uppercase tracking-wide"
              >
                Decline
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
