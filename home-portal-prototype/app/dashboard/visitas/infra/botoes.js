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
    zap:          { id: "zap", ico: "💬", nome: "Contato", act: "fluxo-modal-zap", balao: "fluxo-modal-zap" },
    confirmar:    { id: "confirmar", ico: "✅", nome: "Confirmar visitação", act: "fluxo-confirmar", balao: "fluxo-confirmar" },
    recusar:      { id: "recusar", ico: "🚫", nome: "Recusar pedido", act: "fluxo-recusar", balao: "fluxo-recusar" },
    finalizar:    { id: "finalizar", ico: "🏁", nome: "Finalizar visita", act: "fluxo-finalizar", balao: "fluxo-finalizar" },
    credito:      { id: "credito", ico: "💳", nome: "Análise de crédito", act: "fluxo-credito", balao: "fluxo-credito" },
    chaves:       { id: "chaves", ico: "🔑", nome: "Chaves", act: "fluxo-chaves", balao: "fluxo-chaves" },
    resultado:    { id: "resultado", ico: "📝", nome: "Avaliar visita", act: "fluxo-modal-resultado", balao: "fluxo-modal-resultado" },
    similares:    { id: "similares", ico: "🏘️", nome: "Imóveis similares", act: "fluxo-modal-similares", balao: "fluxo-modal-similares" }
  };

  // Navegação: aparece para todo perfil, em todo momento.
  const NAVEGACAO = [ACAO.pedido, ACAO.imovel, ACAO.maps, ACAO.zap];
  // Ações de estado/ação única: ficam SEMPRE presentes (com marca "feito"
  // depois de executadas). Crédito, chaves e maps são ações não únicas.
  const marcar = (acao, feito) => feito ? { ...acao, feito: true } : acao;
  // No pedido pendente é Recusar; depois de confirmado passa a Cancelar Pedido.
  const recusa = r => r.status >= 2
    ? { ...ACAO.recusar, nome: "Cancelar Pedido" }
    : ACAO.recusar;

  function pedidos(perfil, r) {
    const oportuno = r.status >= 1 && r.status <= 3;
    const botoes = [ACAO.pedido, ACAO.imovel];

    // Confirmar e Recusar/Cancelar: SEMPRE presentes para corretor e
    // proprietário, em qualquer status. A marca "feito" mostra o que já foi
    // executado; se a ação não for possível, o clique abre a carta com o motivo.
    if (perfil === "corretor" || perfil === "proprietario") {
      const confirmado = perfil === "corretor" ? r.confirmadoCorretor : r.confirmadoProprietario;
      botoes.push(marcar(ACAO.confirmar, !!confirmado));
      botoes.push(marcar(recusa(r), !!(r.recusaMotivo || r.cancelamentoMotivo)));
    }

    // Navegação restante.
    botoes.push(ACAO.maps, ACAO.zap);

    // Ações não únicas (corretor): crédito e chaves podem ser repetidas.
    if (perfil === "corretor") botoes.push(ACAO.credito, ACAO.chaves);
    // Finalizar: sempre presente para o corretor (feito após a visita realizada).
    if (perfil === "corretor") botoes.push(marcar(ACAO.finalizar, r.status === 3));
    // Avaliar visita: do comprador, sempre presente (feito após envio).
    if (perfil === "comprador")
      botoes.push(marcar(ACAO.resultado, !!r.resultadoCompradorEnviado));
    if (perfil === "comprador" && oportuno) botoes.push(ACAO.similares);
    return botoes;
  }

  window.BotoesVisitas = { pedidos };
})();
