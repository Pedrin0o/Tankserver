/*
===================================================================
 MODO DE JOGO: DEATHMATCH (dm_game.js) - VERSÃO CLIENTE-SERVIDOR
 ------------------------------------------------------------------
 NOTA IMPORTANTE:
 
 Na nossa nova arquitetura online, este ficheiro está intencionalmente
 quase vazio.
 
 PORQUÊ?
 
 1. LÓGICA MOVIDA: Toda a lógica do jogo (contagem de mortes,
    respawn, colisões, geração de powerups) foi MOVIDA
    para o `server.js` para garantir segurança contra batotas.
 
 2. DESENHO MOVIDO: A lógica de desenho principal (desenhar tanques,
    projéteis, powerups, mapa) já é tratada pelo `clientDrawLoop`
    no arquivo `common.js`.
 
 3. UI MOVIDA: A função `setupEndlessGame` foi removida. A inicialização
    agora é feita 100% pelo `initializeGameClient` em `common.js`.
 
 Este ficheiro é mantido para o caso de querermos adicionar funções
 de DESENHO ou EFEITOS VISUAIS que são *exclusivos* do modo DM
 (por exemplo, um placar de "Killstreak").
===================================================================
*/

/**
 * Função de exemplo que poderia ser chamada pelo `clientDrawLoop`
 * em `common.js` para desenhar elementos de UI específicos do DM.
 *
 * @param {CanvasRenderingContext2D} ctx - O contexto do canvas
 * @param {object} gameState - O estado do jogo (localGameState)
 */
function drawDMSpecifics(ctx, gameState) {
    // Exemplo:
    // Poderíamos desenhar aqui um placar de "Kills" / "Deaths"
    // ou um temporizador de partida.
}

// Todas as funções antigas como `setupEndlessGame`, `initEndless`,
// `gameLoopEndless` e `checkCollisionsEndless` foram REMOVIDAS
// daqui e suas lógicas recriadas no `server.js`.