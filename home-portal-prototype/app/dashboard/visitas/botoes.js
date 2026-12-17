/* Love Sale · Visitas · catálogo único de ações e botões.
   Uma só fonte para o grid (#/pedidos) e para a tela de visitação (#/visita).
   Cada ação: chave, rótulo, ícone, data-act e chave do balão editável.
   As regras de disponibilidade por perfil/status vivem aqui (sem HTML). */
(() => {
  "use strict";

  // Ações padronizadas (rótulo curto, maiúsculas, como no grid do kit).
  const ACAO = {
    abrirVisita:  { id: "abrirVisita", ico: "📂", nome: "Abrir", act: "fluxo-abrir-visita", balao: "fluxo-abrir-visita" },
    abrirImovel:  { id: "abrirImovel", ico: "🏠", nome: "Abrir imóvel", act: "fluxo-abrir-imovel", balao: "fluxo-abrir-imovel" },
    falar:        { id: "falar", ico: "💬", nome: "Falar", act: "fluxo-modal-falar", balao: "fluxo-modal-falar" },
    confirmar:    { id: "confirmar", ico: "✅", nome: "Confirmar visitação", act: "fluxo-confirmar", balao: "fluxo-confirmar" },
    recusar:      { id: "recusar", ico: "🚫", nome: "Recusar visitação", act: "fluxo-recusar", balao: "fluxo-recusar" },
    finalizar:    { id: "finalizar", ico: "🏁", nome: "Finalizar visita", act: "fluxo-finalizar", balao: "fluxo-finalizar" },
    cancelar:     { id: "cancelar", ico: "🚫", nome: "Cancelar visita", act: "fluxo-cancelar", balao: "fluxo-cancelar" },
    credito:      { id: "credito", ico: "💳", nome: "Análise de crédito", act: "fluxo-credito", balao: "fluxo-credito" },
    maps:         { id: "maps", ico: "📍", nome: "Maps", act: "fluxo-modal-maps", balao: "fluxo-modal-maps" },
    chaves:       { id: "chaves", ico: "🔑", nome: "Chaves", act: "fluxo-chaves", balao: "fluxo-chaves" },
    resultado:    { id: "resultado", ico: "📝", nome: "Resultado da visita", act: "fluxo-modal-resultado", balao: "fluxo-modal-resultado" },
    similares:    { id: "similares", ico: "🏘️", nome: "Imóveis similares", act: "fluxo-modal-similares", balao: "fluxo-modal-similares" }
  };

  // Ações extras que só registram mensagem (não mudam o status).
  const EXTRAS_CORRETOR = ["credito", "maps", "chaves", "resultado", "similares"];
  const LEITURA = [ACAO.abrirVisita, ACAO.abrirImovel]; // ADM, líder e qualquer perfil em modo readonly

  const igual = (r, ...status) => status.includes(r.status);
  const andamento = r => r.status >= 1 && r.status <= 3;

  // Botões do grid (#/pedidos). `somenteLeitura` = statuses 04/05/06.
  function pedidos(perfil, r) {
    if (!andamento(r)) return LEITURA.slice();
    if (perfil === "comprador") {
      const botoes = [ACAO.abrirVisita, ACAO.abrirImovel, ACAO.falar];
      botoes.push(ACAO.cancelar);
      return botoes;
    }
    if (perfil === "corretor") {
      const botoes = [ACAO.abrirVisita, ACAO.abrirImovel];
      if (r.status === 1) botoes.push(ACAO.confirmar, ACAO.recusar);
      if (r.status === 2) botoes.push(ACAO.finalizar, ACAO.cancelar);
      if (r.status === 3) botoes.push(ACAO.finalizar, ACAO.cancelar);
      EXTRAS_CORRETOR.forEach(k => botoes.push(ACAO[k]));
      return botoes;
    }
    if (perfil === "proprietario") {
      const botoes = [ACAO.abrirVisita, ACAO.abrirImovel];
      if (r.status === 2) botoes.push(ACAO.confirmar, ACAO.recusar);
      if (igual(r, 1, 3)) botoes.push(ACAO.cancelar);
      return botoes;
    }
    return LEITURA.slice();
  }

  // Botões da tela de visitação (#/visita): os extras do corretor ficam na C02;
  // os de navegação (Abrir, Abrir imóvel) ficam só no grid, conforme o PDF.
  function visita(perfil, r) {
    const doGrid = pedidos(perfil, r);
    if (perfil === "corretor") return doGrid.filter(b => ![ACAO.abrirVisita.id, ACAO.abrirImovel.id].includes(b.id));
    if (perfil === "proprietario") return doGrid.filter(b => ![ACAO.abrirVisita.id, ACAO.abrirImovel.id, ACAO.falar.id].includes(b.id));
    return []; // comprador, líder e ADM: a C02 é só leitura
  }

  window.BotoesVisitas = { ACAO, pedidos, visita, LEITURA, EXTRAS_CORRETOR };
})();
