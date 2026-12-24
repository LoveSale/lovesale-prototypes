/* Love Sale · Módulo de Visita ao Imóvel · regras e dados (padrão lib/api/<modulo>.js).
   Toda mudança de status passa por API.acoes e grava histórico (quem, quando, de qual para qual).
   Mensagens padrão ficam em mensagens_padrao via LS.criarApi (B.registrarMensagem). */
(() => {
  "use strict";

  const LS = window.LS;
  const FD = window.FluxoDados;
  const B = LS.criarApi({ ns: "ls-visitas-v1", prefixo: "V", semente: () => FD.SEED });

  const achar = (id) => B.obter(id);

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
    // Extras de uma ação específica substituem o texto ou o destinatário padrão.
    if (extras && extras.texto) m.texto = extras.texto;
    if (extras && extras.para) m.para = extras.para;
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
      motivo: r.cancelamentoMotivo || "",
      lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade,
      bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
      quartos: FD.IMOVEL.quartos, "dormitórios": FD.IMOVEL.quartos,
      compra: r.credito && r.credito.startsWith("Estou") ? "à vista" : "financiado"
    };
  }

  // Cada ação devolve { ok: true, mensagens: [...], aviso } ou { erro: 'motivo' }.
  const acoes = {
    pedido(d) {
      if (!LS.valido.data(d.dia || "") || !d.hora || (Array.isArray(d.hora) && !d.hora.length) || !d.pessoas)
        return { erro: "Preencha data (dd/mm/aaaa), horário e número de pessoas." };
      // Aceita hoje e datas futuras; horários de hoje não podem ser passados.
      {
        const erro = window.ValidacaoVisitas.erroData(d.dia);
        if (erro) return { erro };
        const erroHora = window.ValidacaoVisitas.erroHoras(d.dia, d.hora);
        if (erroHora) return { erro: erroHora };
      }
      // Cada envio do C01 cria um pedido novo (status 01). Pedidos anteriores
      // do mesmo comprador não impedem nem são reaproveitados.
      const comprador = window.PerfilVisitas.nome();
      const r = {
        id: B.proximoCodigo(), imovel: FD.IMOVEL.codigo,
        comprador, dia: d.dia, hora: Array.isArray(d.hora) ? d.hora.slice() : [d.hora].filter(Boolean), pessoas: Number(d.pessoas),
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "", credito: d.credito || "",
        maps: d.maps === true || d.maps === "Sim", observacao: d.observacao || "",
        status: 1, confirmadoCorretor: false, confirmadoProprietario: false,
      historico: [[LS.agora(), "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
      };
      const l = B.lista();
      l.unshift(r);
      B.gravarLista(l);
      registrar("V02", r.id); // ao corretor
      registrar("V02", r.id, { para: "Proprietário", texto: "Você recebeu um novo pedido de visita ao seu imóvel.\nImóvel: " + r.imovel + " · Dia: " + r.dia + " · Hora: " + (Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora) + "\nConfirme ou cancele a visita." });
      return { ok: true, id: r.id, aviso: "Pedido enviado ao corretor e ao proprietário." };
    },

    // Confirmação: corretor e proprietário confirmam no pedido pendente (01).
    // Só quando os dois confirmarem a visita passa a confirmada (02).
    confirmar(id, quem = "Corretor captador") {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status !== 1) return { erro: "Só é possível confirmar um pedido pendente." };
      const chave = quem === "Proprietário" ? "confirmadoProprietario" : "confirmadoCorretor";
      if (r[chave]) return { erro: quem + " já confirmou este pedido." };
      B.atualizar(id, x => { x[chave] = true; });
      registrarHistorico(id, quem, "Confirmou o pedido de visita");
      const atual = achar(id);
      if (atual.confirmadoCorretor && atual.confirmadoProprietario) {
        mudar(id, 2, "Corretor e proprietário", "Visita confirmada pelos dois → status 02");
        registrar("V08", id); // ao corretor
        registrar("V08", id, {
          para: "Comprador",
          texto: "Sua visita está confirmada.\nImóvel: " + r.imovel + " · Dia: " + r.dia + " · Hora: " + (Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora) + "\nAté logo!"
        });
        registrar("V09", id); // confirmação a todos
        return { ok: true, confirmada: true, aviso: "Visita confirmada pelo corretor e pelo proprietário." };
      }
      return { ok: true, confirmada: false, aviso: quem + " confirmou. Aguardando a confirmação da outra parte." };
    },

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
      registrar("V07", id, { texto: "Pedido cancelado por " + quem + ".\nMotivo: " + motivo });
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
      registrar("V11", id, { texto: "Visita cancelada por " + quem + ".\nMotivo: " + motivo });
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

    "enviar-comprador"(id) {
      if (!achar(id)) return { erro: "Visita não encontrada." };
      registrar("V01", id, { texto: "Dados da visita enviados ao comprador pelo corretor." });
      return { ok: true, aviso: "Dados da visita enviados ao comprador." };
    },

    // Correções feitas na C02 (campos 1 a 9, que o corretor pode corrigir).
    salvarCampos(id, d) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!d) return { erro: "Não há alterações para salvar." };
      const chaves = ["dia", "hora", "pessoas", "acompanhantes", "motivo", "credito", "maps", "observacao"];
      const antes = JSON.stringify(chaves.map(k => r[k]));
      const novos = {
        dia: d.dia || r.dia, hora: Array.isArray(d.hora) ? d.hora.slice() : (d.hora ? [d.hora] : r.hora),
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

  window.ApiVisitas = Object.assign({}, B, { acoes, achar, dados: FT_dados });
})();
