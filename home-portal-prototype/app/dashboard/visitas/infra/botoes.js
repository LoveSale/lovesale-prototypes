/* Love Sale · Visitas · catálogo único de ações e botões.
   Uma só fonte para o grid (#/pedidos) e para a tela de visitação (#/visita).
   Cada ação: chave, rótulo, ícone, data-act e chave do balão editável.
   As regras de disponibilidade por perfil e situação vivem aqui (sem HTML). */
(() => {
  "use strict";
  const FD = window.FluxoDados;
  const esc = window.LS.esc;

  const ACAO = {
    pedido:       { id: "pedido", ico: "📂", nome: "Abrir", act: "fluxo-abrir-visita", balao: "fluxo-abrir-visita" },
    imovel:       { id: "imovel", ico: "🏠", nome: "Abrir imóvel", act: "fluxo-abrir-imovel", balao: "fluxo-abrir-imovel" },
    maps:         { id: "maps", ico: "📍", nome: "Maps", act: "fluxo-abrir-maps", balao: "fluxo-abrir-maps" },
    mensagem:     { id: "mensagem", ico: "💬", nome: "Mensagem", act: "fluxo-mensagem", balao: "fluxo-mensagem" },
    cancelarPedido: { id: "cancelarPedido", ico: "🚫", nome: "Cancelar Pedido", act: "fluxo-cancelar", balao: "fluxo-cancelar" },
    credito:      { id: "credito", ico: "💳", nome: "Análise de crédito", act: "fluxo-credito", balao: "fluxo-credito" },
    resultado:    { id: "resultado", ico: "📝", nome: "Avaliar visita", act: "fluxo-avaliar-visita", balao: "fluxo-avaliar-visita", somenteAdm: true },
    similares:    { id: "similares", ico: "🏘️", nome: "Imóveis similares", act: "fluxo-modal-similares", balao: "fluxo-modal-similares" },
    enviarComprador: { id: "enviarComprador", ico: "📨", nome: "Enviar para o Comprador", act: "fluxo-enviar-comprador", balao: "fluxo-enviar-comprador" }
  };

  // Confirmações de estado: aparecem para todos, mas só o perfil dono
  // consegue acionar; cada uma pinta a sua própria chave em r.confirmacoes.
  const CONFIRMACAO = Object.fromEntries(FD.CONFIRMACOES.map(c => [c.id, {
    id: "confirmar-" + c.id, ico: "✅", nome: c.nome, rotulo: c.rotulo,
    act: "fluxo-confirmar-" + c.id, balao: "fluxo-confirmar-" + c.id,
    perfil: c.perfil, chave: c.id
  }]));

  // Renderizador único em infra/componentes-acoes.js, reusado aqui, no grid e
  // na coluna esquerda da C02 (compatibilidade do nome exportado).
  const botaoAcao = (a, id, opts = {}) =>
    window.ComponentesAcoesVisitas.botaoAcao(a, Object.assign({}, opts, { id }));

  // Rótulo amigável do perfil para mensagens de bloqueio (nunca o nome cru do cargo).
  const rotuloPerfil = chave => {
    const mapa = { comprador: "Comprador", corretor: "Corretor", proprietario: "Proprietário", vendedor: "Vendedor", lider: "Líder", adm: "ADM" };
    return mapa[chave] || chave;
  };

  // Fonte única das confirmações: aparecem para todos, com rótulo do perfil
  // dono na mensagem de bloqueio. A confirmação do cargo atual vem sempre
  // primeiro; as demais mantêm a ordem do catálogo. Pedidos encerrados
  // (cancelados ou realizados) ficam somente leitura.
  function confirmacoesVisita(perfil, r) {
    const conf = FD.confirmacoes(r);
    const encerrado = r && (r.cancelamentoMotivo || r.resultadoCorretorEnviado);
    const ordem = [...FD.CONFIRMACOES].sort((a, b) =>
      (b.perfil === perfil ? 1 : 0) - (a.perfil === perfil ? 1 : 0));
    return ordem.map(c => {
      const a = CONFIRMACAO[c.id];
      const bloqueio = encerrado
        ? "Pedido encerrado: não é possível confirmar."
        : perfil !== c.perfil
          ? "Somente " + rotuloPerfil(c.perfil) + " usa esta confirmação."
          : "";
      return { ...a, confirmado: conf[c.id], bloqueio };
    });
  }

  function pedidos(perfil, r) {
    const encerrado = r && (r.cancelamentoMotivo || r.resultadoCorretorEnviado);
    const botoes = confirmacoesVisita(perfil, r);
    const podeCancelar = !encerrado && (perfil === "corretor" || perfil === "proprietario");
    const bloqueioCancelar = encerrado
      ? "Pedido encerrado: não é possível cancelar."
      : podeCancelar ? "" : "Somente Corretor e Proprietário cancelam.";
    botoes.push(
      ACAO.mensagem,
      ACAO.maps,
      ...(perfil === "corretor" ? [ACAO.credito] : []),
      { ...ACAO.cancelarPedido, bloqueio: bloqueioCancelar }
    );
    // "Avaliar visita" saiu dos grids e de #/visita/<id>: agora é ação só da
    // ADM, no módulo de mensagens (e na ADM em Visitas).
    if (perfil === "comprador" && !encerrado) botoes.push(ACAO.similares);
    return botoes;
  }

  // Ações na coluna esquerda de #/visita/<id> (sem Abrir, sem Finalizar, sem
  // Chaves): "Abrir imóvel" separado no topo, depois as 4 confirmações e as
  // demais ações. "Enviar para o Comprador" fica em enviarComprador(), abaixo
  // do formulário, pois envia as respostas/parecer da C02.
  function visita(perfil, r) {
    return pedidos(perfil, r);
  }

  // Botão de envio das respostas do formulário, renderizado abaixo do form na
  // C02 (perfil corretor), com o mesmo catálogo e estado .feito do kit.
  function enviarComprador(perfil, r) {
    if (perfil !== "corretor") return null;
    const encerrado = r && (r.cancelamentoMotivo || r.resultadoCorretorEnviado);
    return { ...ACAO.enviarComprador,
      feito: Boolean(r && r.parecerEnviadoAoComprador),
      rotulo: "Parecer enviado ao comprador",
      bloqueio: encerrado ? "Visita encerrada: não é possível enviar parecer." : "" };
  }

  function destinatarios(r) {
    return FD.destinatarios(r);
  }

  window.BotoesVisitas = { ACAO, CONFIRMACAO, confirmacoesVisita, destinatarios, botaoAcao, pedidos, visita, enviarComprador };
})();
