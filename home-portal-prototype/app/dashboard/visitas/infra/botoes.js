/* Love Sale · Visitas · catálogo único de ações e botões.
   Uma só fonte para o grid (#/pedidos) e para a tela de visitação (#/visita).
   Cada ação: chave, rótulo, ícone, data-act e chave do balão editável.
   As regras de disponibilidade por perfil/status vivem aqui (sem HTML). */
(() => {
  "use strict";

  // Ações padronizadas (rótulo curto, maiúsculas, como no grid do kit).
  const ACAO = {
    pedido:       { id: "pedido", ico: "📂", nome: "Pedido", act: "fluxo-abrir-visita", balao: "fluxo-abrir-visita" },
    imovel:       { id: "imovel", ico: "🏠", nome: "Imóvel", act: "fluxo-abrir-imovel", balao: "fluxo-abrir-imovel" },
    maps:         { id: "maps", ico: "📍", nome: "Maps", act: "fluxo-abrir-maps", balao: "fluxo-abrir-maps" },
    zap:          { id: "zap", ico: "💬", nome: "Zap", act: "fluxo-modal-zap", balao: "fluxo-modal-zap" },
    confirmar:    { id: "confirmar", ico: "✅", nome: "Confirmar visitação", act: "fluxo-confirmar", balao: "fluxo-confirmar" },
    recusar:      { id: "recusar", ico: "🚫", nome: "Recusar pedido", act: "fluxo-recusar", balao: "fluxo-recusar" },
    cancelar:     { id: "cancelar", ico: "🚫", nome: "Cancelar visita", act: "fluxo-cancelar", balao: "fluxo-cancelar" },
    finalizar:    { id: "finalizar", ico: "🏁", nome: "Finalizar visita", act: "fluxo-finalizar", balao: "fluxo-finalizar" },
    credito:      { id: "credito", ico: "💳", nome: "Análise de crédito", act: "fluxo-credito", balao: "fluxo-credito" },
    chaves:       { id: "chaves", ico: "🔑", nome: "Chaves", act: "fluxo-chaves", balao: "fluxo-chaves" },
    resultado:    { id: "resultado", ico: "📝", nome: "Avaliar visita", act: "fluxo-modal-resultado", balao: "fluxo-modal-resultado" },
    similares:    { id: "similares", ico: "🏘️", nome: "Imóveis similares", act: "fluxo-modal-similares", balao: "fluxo-modal-similares" }
  };

  // Botões que aparecem para TODO perfil, em TODO momento, nessa ordem.
  const PADRAO = [ACAO.pedido, ACAO.imovel, ACAO.maps, ACAO.zap];
  const andamento = r => r.status >= 1 && r.status <= 3;

  // Botões do grid (#/pedidos). Os quatro padrão vêm primeiro; ações
  // específicas depois; Recusar/Cancelar sempre por último.
  function pedidos(perfil, r) {
    const botoes = PADRAO.slice();
    // Análise de crédito e Chaves valem para todos os status do corretor.
    if (perfil === "corretor") botoes.push(ACAO.credito, ACAO.chaves);
    // "Avaliar visita" é do comprador, em todo pedido; some após o envio.
    if (perfil === "comprador" && !r.resultadoCompradorEnviado) botoes.push(ACAO.resultado);
    if (!andamento(r)) return botoes;

    if (perfil === "comprador") {
      botoes.push(ACAO.similares);
      return botoes;
    }
    // No pedido pendente, quem já confirmou não "recusa" mais: desiste da
    // própria confirmação, então o botão passa a dizer Cancelar. Quem ainda
    // não confirmou continua vendo Recusar. A ação real segue o status: no 01
    // ainda é recusa (→ 04), no 02 já é cancelamento (→ 05).
    const desistir = confirmado => confirmado ? ACAO.cancelar : ACAO.recusar;
    if (perfil === "corretor") {
      if (r.status === 1) {
        if (!r.confirmadoCorretor) botoes.push(ACAO.confirmar);
        botoes.push(desistir(r.confirmadoCorretor));
      }
      if (r.status === 2) botoes.push(ACAO.finalizar, ACAO.cancelar);
      return botoes;
    }
    if (perfil === "proprietario") {
      if (r.status === 1) {
        if (!r.confirmadoProprietario) botoes.push(ACAO.confirmar);
        botoes.push(desistir(r.confirmadoProprietario));
      }
      if (r.status === 2) botoes.push(ACAO.cancelar);
      return botoes;
    }
    // ADM e líder: só os quatro padrão (leitura).
    return botoes;
  }

  // Botões da tela de visitação (#/visita): mesmo catálogo do grid, sem
  // "Pedido" (que levaria à própria tela).
  function visita(perfil, r) {
    const doGrid = pedidos(perfil, r);
    return doGrid.filter(b => b.id !== ACAO.pedido.id);
  }

  window.BotoesVisitas = { pedidos, visita };
})();
