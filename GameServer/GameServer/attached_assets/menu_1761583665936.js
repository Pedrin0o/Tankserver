/*
===================================================================
 LÓGICA DO MENU (menu.js) - (Corrigido)
 ------------------------------------------------------------------
 Gerencia a conexão com o lobby, a lista de jogadores e o
 sistema de convites (enviar e receber).
===================================================================
*/

// --- Ponto de Entrada ---
document.addEventListener('DOMContentLoaded', () => {
    
    // --- Elementos do DOM ---
    const statusMessage = document.getElementById('status-message');
    const playerList = document.getElementById('player-list');
    const campaignButton = document.getElementById('campaign-button');
    const endlessButton = document.getElementById('endless-button');
    const inviteStatus = document.getElementById('invite-status');
    
    // Elementos do Popup
    const invitePopup = document.getElementById('invite-popup');
    const inviteMessage = document.getElementById('invite-message');
    const acceptInviteButton = document.getElementById('accept-invite-button');
    const declineInviteButton = document.getElementById('decline-invite-button');

    // --- Variáveis de Estado ---
    let socket;
    let myId = null;
    let selectedPlayerId = null;
    
    /* * =============================================================
     * CORREÇÃO DO BUG #2 (Linha 42)
     * =============================================================
     * Em vez de guardar apenas o ID, guardamos o objeto
     * do convite inteiro (que inclui o 'mode').
     */
    let pendingInvite = null; // Guarda o objeto { fromId, fromName, mode }

    /**
     * Inicia a conexão com o servidor
     */
    function connect() {
        socket = io();

        // Ouve pelo evento 'connect' (conexão bem-sucedida)
        socket.on('connect', () => {
            myId = socket.id;
            statusMessage.textContent = 'Você está online!';
            console.log('Conectado ao servidor com ID:', myId);
        });

        // Ouve pela lista de jogadores atualizada
        socket.on('updatePlayerList', (players) => {
            renderPlayerList(players);
        });

        // Ouve por um convite de outro jogador
        socket.on('receiveInvite', (data) => {
            // data = { fromId, fromName, mode: 'ctf' | 'dm' }
            const modeName = data.mode === 'ctf' ? 'Modo Campanha' : 'Modo Infinito';
            inviteMessage.textContent = `${data.fromName} convidou você para: ${modeName}`;
            
            // Guarda o objeto do convite completo
            pendingInvite = data; 
            invitePopup.classList.remove('hidden');
        });

        // Ouve por uma resposta ao *nosso* convite
        socket.on('inviteDeclined', (data) => {
            inviteStatus.textContent = `${data.fromName} recusou seu convite.`;
            clearInviteStatus();
        });

        // Ouve pela mensagem de "iniciar o jogo"
        socket.on('gameStart', () => {
            console.log('Servidor mandou iniciar o jogo! Redirecionando...');
            // O servidor nos alocou, agora vamos para a tela do jogo
            window.location.href = 'game.html';
        });

        // Ouve por mensagens gerais do servidor
        socket.on('serverMessage', (message) => {
            inviteStatus.textContent = message;
            clearInviteStatus();
        });
    }

    /**
     * Renderiza a lista de jogadores no lobby.
     * @param {object} players - Objeto de jogadores (ex: { id1: { name: 'P1' }, ... })
     */
    function renderPlayerList(players) {
        playerList.innerHTML = ''; // Limpa a lista
        
        if (Object.keys(players).length <= 1) {
            const li = document.createElement('li');
            li.textContent = 'Aguardando outros jogadores...';
            li.classList.add('empty');
            playerList.appendChild(li);
            return;
        }

        for (const id in players) {
            // Não nos mostramos na lista
            if (id === myId) continue; 

            const player = players[id];
            const li = document.createElement('li');
            li.textContent = player.name;
            li.dataset.id = id; // Guarda o ID no elemento
            
            // Marca como selecionado
            if (id === selectedPlayerId) {
                li.classList.add('selected');
            }

            // Adiciona evento de clique para selecionar
            li.addEventListener('click', () => {
                selectedPlayerId = id;
                // Desmarca todos os outros
                document.querySelectorAll('#player-list li').forEach(item => item.classList.remove('selected'));
                li.classList.add('selected');
                inviteStatus.textContent = `Convidar ${player.name} para:`;
            });
            
            playerList.appendChild(li);
        }
    }

    /**
     * Envia um convite para o jogador selecionado.
     * @param {string} mode - 'ctf' (Campanha) ou 'dm' (Infinito)
     */
    function sendInvite(mode) {
        if (!selectedPlayerId) {
            inviteStatus.textContent = 'Por favor, selecione um jogador da lista primeiro.';
            clearInviteStatus();
            return;
        }
        
        console.log(`Enviando convite (Modo: ${mode}) para ${selectedPlayerId}`);
        socket.emit('sendInvite', {
            targetId: selectedPlayerId,
            mode: mode
        });
        
        inviteStatus.textContent = 'Convite enviado. Aguardando resposta...';
    }

    /**
     * Limpa a mensagem de status após alguns segundos.
     */
    function clearInviteStatus() {
        setTimeout(() => {
            if (selectedPlayerId && document.querySelector(`#player-list li[data-id="${selectedPlayerId}"]`)) {
                 inviteStatus.textContent = `Convidar ${document.querySelector(`#player-list li[data-id="${selectedPlayerId}"]`).textContent} para:`;
            } else {
                inviteStatus.textContent = '';
            }
        }, 3000);
    }

    // --- Configuração dos Eventos ---

    // Botões de Convite
    campaignButton.addEventListener('click', () => sendInvite('ctf'));
    endlessButton.addEventListener('click', () => sendInvite('dm'));

    // Botões do Popup
    acceptInviteButton.addEventListener('click', () => {
        if (pendingInvite) {
            console.log("Aceitando convite de", pendingInvite.fromId);
            /* * =============================================================
             * CORREÇÃO DO BUG #2 (Linha 200)
             * =============================================================
             * Enviamos de volta o 'fromId' E o 'mode' do convite.
             */
            socket.emit('acceptInvite', { 
                fromId: pendingInvite.fromId,
                mode: pendingInvite.mode 
            });
            invitePopup.classList.add('hidden');
            pendingInvite = null;
        }
    });
    
    declineInviteButton.addEventListener('click', () => {
        if (pendingInvite) {
            console.log("Recusando convite de", pendingInvite.fromId);
            socket.emit('declineInvite', { fromId: pendingInvite.fromId });
            invitePopup.classList.add('hidden');
            pendingInvite = null;
        }
    });

    // --- Inicia a Conexão ---
    connect();
});