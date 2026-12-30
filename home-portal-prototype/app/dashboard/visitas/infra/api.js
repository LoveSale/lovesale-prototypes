/* Love Sale · Módulo de Visita ao Imóvel · regras e dados (padrão lib/api/<modulo>.js).
   Toda mudança de status passa por API.acoes e grava histórico (quem, quando, de qual para qual).
   Mensagens padrão ficam em mensagens_padrao via LS.criarApi (B.registrarMensagem). */
(() => {
  "use strict";

  const LS = window.LS;
  const FD = window.FluxoDados;
  const B = LS.criarApi({ ns: "ls-visitas-v1", prefixo: "V", semente: () => FD.SEED });

  const achar = (id) => B.obter(id);
  const R = window.RegrasVisitas;

  // Conjunto completo de estados dos 3 botões, para a UI pintar cada um.
  function estadoConfirmacoes(id) {
    const r = achar(id);
    if (!r) return null;
    const feitas = FD.confirmacoes(r);
    return FD.CONFIRMACOES.map(c => ({
      id: c.id, perfil: c.perfil, nome: c.nome, rotulo: c.rotulo,
      confirmado: feitas[c.id], podeUsar: FD.podeConfirmar(r, c.perfil)
    }));
  }

  // Confirmação individual: aparece para todos, só o perfil dono da chave usa.
  // Cada botão pinta apenas a sua própria chave, sem sobrescrever as demais.
  // Mantém os campos legados confirmadoCorretor/confirmadoProprietario em
  // sincronia para compatibilidade com o fluxo de produção.
  function confirmarPerfil(id, chave, perfil, perfilChamador) {
    const cfg = FD.CONFIRMACOES.find(c => c.id === chave);
    if (!cfg) return { erro: "Confirmação não encontrada." };
    if (perfilChamador && cfg.perfil !== perfilChamador)
      return { erro: "Somente " + cfg.perfil.charAt(0).toUpperCase() + cfg.perfil.slice(1) + " usa este botão." };
    const r = achar(id);
    if (!r) return { erro: "Visita não encontrada." };
    if (r.status >= 4) return { erro: "Não é possível confirmar uma visita cancelada." };
    if (FD.confirmacoes(r)[chave]) return { erro: "Esta confirmação já foi registrada." };
    const legado = chave === "captador" ? "confirmadoCorretor"
      : chave === "proprietario" ? "confirmadoProprietario" : null;
    B.atualizar(id, x => {
      x.confirmacoes = Object.assign({}, FD.confirmacoes(x), { [chave]: true });
      if (legado) x[legado] = true;
    });
    registrarHistorico(id, cfg.rotulo, cfg.nome + " registrada");
    return confirmacaoTodos(id);
  }

  // Nova regra: o pedido só vira VISITA CONFIRMADA (02) quando os três
  // perfis restantes confirmaram (comprador, captador e proprietário).
  function confirmacaoTodos(id) {
    const atual = achar(id);
    if (atual.status !== 1) return { ok: true, confirmada: false, aviso: "Confirmação registrada." };
    const feitas = FD.confirmacoes(atual);
    const faltando = FD.CONFIRMACOES.filter(c => !feitas[c.id]);
    if (faltando.length)
      return { ok: true, confirmada: false, aviso: "Confirmação registrada. Aguardando: " +
        faltando.map(c => c.perfil.charAt(0).toUpperCase() + c.perfil.slice(1)).join(", ") + "." };
    mudar(id, 2, "Todos os perfis", "Visita confirmada por todos → status 02");
    registrar("V08", id); // ao corretor
    registrar("confirmada-comprador", id);
    registrar("V09", id); // confirmação a todos
    return { ok: true, confirmada: true, aviso: "Visita confirmada por todos os envolvidos." };
  }

  // atualiza registro + histórico de uma vez (quem, quando, de qual para qual)
  function mudar(id, n, quem, texto) {
    B.atualizar(id, r => {
      const de = r.status;
      r.status = n;
      r.historico = r.historico || [];
      r.historico.push([LS.agora(), quem + " · status " + de + " → status " + n + " · " + texto.replace(/ → status \d+$/, "")]);
    });
  }

  // registra um passo no histórico sem mudar o status (reenvio de mensagem)
  function registrarHistorico(id, quem, texto) {
    B.atualizar(id, r => {
      r.historico = r.historico || [];
      r.historico.push([LS.agora(), quem + " · " + texto]);
    });
  }

  function registrar(codigo, id, extras) {
    const r = id ? achar(id) : null;
    const m = FD.mensagem(codigo, r ? FT_dados(r) : Object.assign(FD.dadosPadrao(), extras || {}));
    if (!m) return null;
    B.registrarMensagem({
      cod: codigo, tag: "VISITA", titulo: m.titulo, para: m.para, texto: m.texto,
      reg: id || "", visita: id || ""
    });
  }

  function FT_dados(r) {
    return {
      imovel: r.imovel, dia: r.dia, hora: Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora, comprador: r.comprador,
      corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
      link: "https://exemplo.invalid/analise-rapida-credito",
      motivo: r.cancelamentoMotivo || "", quem: r.canceladoPor || "",
      lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade,
      bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
      quartos: FD.IMOVEL.quartos, "dormitórios": FD.IMOVEL.quartos,
      compra: r.credito && r.credito.startsWith("Estou") ? "à vista" : "financiado"
    };
  }

  // Cada ação devolve { ok: true, mensagens: [...], aviso } ou { erro: 'motivo' }.
  const acoes = {
    pedido(d) {
      const hora = R.normalizarHorarios(d);
      if (!LS.valido.data(d.dia || "") || (hora && !hora.length) || !d.pessoas)
        return { erro: "Preencha data (dd/mm/aaaa), horário e número de pessoas." };
      if (hora === null) return { erro: "Informe o outro horário desejado." };
      // Aceita hoje e datas futuras; horários de hoje não podem ser passados.
      {
        const erro = window.ValidacaoVisitas.erroData(d.dia);
        if (erro) return { erro };
        const erroHora = window.ValidacaoVisitas.erroHoras(d.dia, hora, { hora });
        if (erroHora) return { erro: erroHora };
      }
      // Cada envio do C01 cria um pedido novo (status 01). Pedidos anteriores
      // do mesmo comprador não impedem nem são reaproveitados.
      const comprador = window.PerfilVisitas.nome();
      const r = {
        id: B.proximoCodigo(), imovel: FD.IMOVEL.codigo,
        comprador, captador: FD.nomeCaptador({ captador: d.captador }),
        dia: d.dia, hora, pessoas: Number(d.pessoas),
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "", credito: d.credito || "",
        maps: d.maps === true || d.maps === "Sim", observacao: d.observacao || "",
        status: 1, confirmadoCorretor: false, confirmadoProprietario: false, confirmacoes: {},
        historico: [[LS.agora(), "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
      };
      const l = B.lista();
      l.unshift(r);
      B.gravarLista(l);
      registrar("V02", r.id); // ao corretor
      registrar("pedido-proprietario", r.id);
      return { ok: true, id: r.id, aviso: "Pedido enviado ao corretor e ao proprietário." };
    },

    // Compatibilidade: a ação antiga "confirmar" vira a confirmação do
    // perfil correspondente, cada uma pintando só a sua própria chave.
    confirmar(id, quem = "Corretor captador", perfilChamador) {
      if (perfilChamador === "comprador" || quem === "Comprador" || quem === "Usuário")
        return acoes.confirmarUsuario(id, perfilChamador);
      if (perfilChamador === "proprietario" || quem === "Proprietário")
        return acoes.confirmarProprietario(id, perfilChamador);
      return acoes.confirmarCaptador(id, perfilChamador);
    },

    confirmarUsuario(id, perfilChamador) { return confirmarPerfil(id, "usuario", "comprador", perfilChamador); },
    confirmarCaptador(id, perfilChamador) { return confirmarPerfil(id, "captador", "corretor", perfilChamador); },
    confirmarProprietario(id, perfilChamador) { return confirmarPerfil(id, "proprietario", "proprietario", perfilChamador); },

    credito(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      // Válido em qualquer status de pedido, inclusive recusado/cancelado:
      // o comprador ainda pode precisar da análise para a próxima visita.
      if (r.analiseCredito) {
        registrar("V05", id);
        registrarHistorico(id, "Corretor captador", "Lembrete V05 enviado (análise ainda não feita)");
        return { ok: true, aviso: "Grid 3 · Lembrete V05 enviado (análise ainda não feita)." };
      }
      B.atualizar(id, x => { x.analiseCredito = true; });
      registrar("V04", id);
      return { ok: true, aviso: "Grid 3 · Link de análise rápida enviado (V04)." };
    },

    // Cancelamento no pedido pendente (01): qualquer uma das partes cancela → 04.
    cancelarPedido(id, motivo, quem = "Corretor captador") {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![1, 4].includes(r.status)) return { erro: "Só é possível cancelar um pedido pendente." };
      if (!motivo) return { erro: "Informe o motivo do cancelamento." };
      B.atualizar(id, x => { x.cancelamentoMotivo = motivo; x.canceladoPor = quem; });
      if (r.status === 1) mudar(id, 4, quem, "Pedido cancelado pelo " + quem + " → status 04");
      registrar("pedido-cancelado", id);
      return { ok: true, aviso: r.status === 4 ? "Cancelamento atualizado. Motivo e responsável registrados." : "Pedido cancelado. Motivo e responsável registrados." };
    },

    // Cancelamento depois de confirmada (02): qualquer uma das partes cancela → 05.
    cancelar(id, motivo, quem = "Corretor captador") {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![2, 5].includes(r.status)) return { erro: "Só é possível cancelar uma visita confirmada." };
      if (!motivo) return { erro: "Informe o motivo do cancelamento." };
      B.atualizar(id, x => { x.cancelamentoMotivo = motivo; x.canceladoPor = quem; });
      if (r.status === 2) mudar(id, 5, quem, "Visita cancelada pelo " + quem + " → status 05");
      registrar("visita-cancelada", id);
      return { ok: true, aviso: r.status === 5 ? "Cancelamento atualizado. Motivo e responsável registrados." : "Visita cancelada. Motivo e responsável registrados." };
    },

    // Finalizar visita (botão da C02): 2 → 3, envia V09.
    realizar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status !== 2) return { erro: "Só é possível finalizar uma visita confirmada." };
      mudar(id, 3, "Corretor captador", "Visita realizada → status 03");
      registrar("V09", id);
      return { ok: true, aviso: "Visita realizada. V09 enviada a todos." };
    },

    // #/avaliar: relatório do corretor, só depois de confirmada e realizada
    // (status 3) e da data/hora da visita. Não altera o status.
    relatorio(id, dados) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      const erro = window.RegrasVisitas.visitaAindaNaoAconteceu(r);
      if (erro) return { erro };
      // Reenvio só quando houve alteração nas respostas (comparação normalizada
      // para ignorar campos de texto/chips vazios omitidos).
      const normalizar = d => JSON.stringify({
        nota: Number(d.nota) || 0, limpeza: Number(d.limpeza) || 0,
        gostou: d.gostou || [], naoGostou: d.naoGostou || [],
        interesse: d.interesse || "", preco: d.preco || "",
        sugestaoPreco: d.sugestaoPreco || "", decisor: d.decisor || "",
        objeto: d.objeto || ""
      });
      const iguais = r.resultadoCorretorEnviado &&
        normalizar(r.relatorioCorretor || {}) === normalizar(dados);
      if (iguais) return { erro: "A avaliação já foi enviada e nada foi alterado." };
      const reenvio = !!r.resultadoCorretorEnviado;
      B.atualizar(id, x => { x.relatorioCorretor = dados; x.resultadoCorretorEnviado = true; });
      registrarHistorico(id, "Corretor captador",
        reenvio ? "Avaliação da visita atualizada e reenviada" : "Avaliação da visita enviada");
      registrar("V12", id);
      return {
        ok: true, reenvio,
        aviso: reenvio
          ? "Avaliação atualizada e reenviada ao líder, vendedor e ADM."
          : "Avaliação enviada ao líder, vendedor e ADM."
      };
    },

    // "Enviar para o Corretor": o corretor conferiu/alterou a C02 e envia o
    // parecer ao comprador; abre conversa no módulo de mensagens e aguarda a
    // confirmação dele antes de seguir o fluxo.
    "enviar-comprador"(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status >= 4) return { erro: "Não é possível enviar parecer de uma visita encerrada." };
      B.atualizar(id, x => { x.parecerEnviadoAoComprador = true; });
      registrar("parecer-comprador", id);
      registrarHistorico(id, "Corretor captador", "Parecer enviado ao comprador; aguardando confirmação");
      return { ok: true, aviso: "Mensagem enviada ao comprador. Aguarde a confirmação dele.", conversa: "Comprador" };
    },

    // Correções feitas na C02 (campos 1 a 9, que o corretor pode corrigir).
    salvarCampos(id, d) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!d) return { erro: "Não há alterações para salvar." };
      const chaves = ["dia", "hora", "pessoas", "acompanhantes", "motivo", "credito", "maps", "observacao"];
      const antes = JSON.stringify(chaves.map(k => r[k]));
      const hora = (d.hora !== undefined || d.horaOutros !== undefined) ? R.normalizarHorarios(d) : null;
      if (hora === null) return { erro: "Informe o outro horário desejado." };
      const novos = {
        dia: d.dia || r.dia, hora: hora && hora.length ? hora : r.hora,
        pessoas: Number(d.pessoas) || r.pessoas,
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "",
        credito: d.credito || "",
        maps: d.maps === "Sim" || d.maps === true, observacao: d.observacao || ""
      };
      B.atualizar(id, x => Object.assign(x, novos));
      if (JSON.stringify(chaves.map(k => achar(id)[k])) !== antes)
        registrarHistorico(id, "Corretor captador", "Dados do pedido corrigidos na tela C02");
      return { ok: true, aviso: "Dados da visita atualizados." };
    },

    maps(id, destinatarios) {
      if (!destinatarios || !destinatarios.length) return { erro: "Marque pelo menos um destinatário." };
      const r = achar(id);
      if (r) {
        if (r.status >= 3) return { erro: "A visita já foi encerrada." };
        B.atualizar(id, x => { x.maps = true; });
        registrarHistorico(id, "Corretor captador", "Localização enviada aos marcados");
      }
      registrar("V03", id || "");
      return { ok: true, aviso: "Grid 4 · Localização enviada aos marcados." };
    },

    similares(id) {
      registrar("V13", id);
      return { ok: true, aviso: "Imóveis similares enviados ao comprador." };
    }
  };

  window.ApiVisitas = Object.assign({}, B, {
    acoes, achar, dados: FT_dados, estadoConfirmacoes,
    confirmacoes: FD.confirmacoes, podeConfirmar: FD.podeConfirmar, nomeCaptador: FD.nomeCaptador
  });
})();
