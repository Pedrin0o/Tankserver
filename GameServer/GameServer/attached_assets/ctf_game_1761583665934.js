/*
===================================================================
 MODO DE JOGO: CAPTURA DE BANDEIRA (ctf_game.js) - VERSÃO CLIENTE-SERVIDOR
 ------------------------------------------------------------------
 NOTA IMPORTANTE:
 
 Na nossa nova arquitetura online, este ficheiro está intencionalmente
 quase vazio.
 
 PORQUÊ?
 
 1. LÓGICA MOVIDA: Toda a lógica do jogo (quem captura a bandeira,
    colisões, pontuação, condições de vitória, carregamento de mapas)
    foi MOVIDA para o `server.js`. Isso impede qualquer tipo de
    batota (hacking) por parte do cliente.
 
 2. DESENHO MOVIDO: A lógica de desenho principal (desenhar os tanques,
    projéteis, e até mesmo as bandeiras) já é tratada pelo
    `clientDrawLoop` no arquivo `common.js`. Ele simplesmente desenha
    tudo o que está no `localGameState` enviado pelo servidor.

 3. UI MOVIDA: A lógica de seleção de níveis (`setupCampaignUI`)
    foi removida, pois o servidor é quem decide o mapa e o modo.
    O cliente apenas se conecta.
 
 Este ficheiro é mantido para o caso de querermos adicionar funções
 de DESENHO ou EFEITOS VISUAIS que são *exclusivos* do modo CTF
 (por exemplo, uma animação especial de captura).
===================================================================
*/

/**
 * Função de exemplo que poderia ser chamada pelo `clientDrawLoop`
 * em `common.js` para desenhar elementos de UI específicos do CTF.
 *
 * @param {CanvasRenderingContext2D} ctx - O contexto do canvas
 * @param {object} gameState - O estado do jogo (localGameState)
 */
function drawCTFSpecifics(ctx, gameState) {
    // Exemplo:
    // Se quiséssemos mostrar um ícone especial ao lado do nome de
    // quem está com a bandeira, poderíamos fazer isso aqui.
    //
    // const p1 = gameState.players[myPlayerId];
    // if (p1 && p1.hasFlag) {
    //     ctx.fillStyle = 'white';
    //     ctx.fillText('COM A BANDEIRA!', p1.x, p1.y - 30);
    // }
}

// Todas as funções antigas como `startGameCampaign`, `gameLoopCampaign`,
// `checkCollisionsCTF`, `checkFlagCollisionsCTF` e `loadCampaignLevel`
// foram REMOVIDAS daqui e suas lógicas recriadas no `server.js`.