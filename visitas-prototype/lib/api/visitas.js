/* Love Sale · Módulo de Visita ao Imóvel · regras e dados (padrão lib/api/<modulo>.js).
   Toda mudança de status passa por API.acoes e grava histórico (quem, quando, de qual para qual).
   Mensagens V01 a V15 ficam em mensagens_padrao via LS.criarApi (B.registrarMensagem). */
(() => {
  "use strict";

  const LS = window.LS;
  const FD = window.FluxoDados;
  const B = LS.criarApi({ ns: "ls-visitas-v1", prefixo: "V", semente: () => FD.SEED });

  const achar = (id) => B.obter(id);

  // atualiza registro + histórico de uma vez
  function mudar(id, n, quem, texto) {
    return B.atualizar(id, r => {
      r.status = n;
      r.historico = r.historico || [];
      r.historico.push([LS.agora(), quem + " · " + texto]);
    });
  }

  function registrar(codigo, id, extras) {
    const r = id ? achar(id) : null;
    const m = FD.mensagem(codigo, r ? FT_dados(r) : Object.assign({
      imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—", corretor: FD.IMOVEL.corretor,
      maps: FD.IMOVEL.maps, cidade: FD.IMOVEL.cidade, bairros: FD.IMOVEL.bairro,
      quartos: FD.IMOVEL.quartos, tipo: "Apartamento", valor: "R$ 900.000", compra: "financiado"
    }, extras || {}));
    if (!m) return null;
    return B.registrarMensagem({
      cod: codigo, tag: "VISITA", titulo: m.titulo, para: m.para, texto: m.texto,
      reg: id || "", visita: id || ""
    });
  }

  function FT_dados(r) {
    return {
      imovel: r.imovel, dia: r.dia, hora: r.hora, comprador: r.comprador,
      corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
      link: "https://exemplo.invalid/analise-rapida-credito",
      recusa: r.recusaMotivo || "", motivo: r.cancelamentoMotivo || "",
      lista: "IM-0346 · IM-0347 · IM-0351", cidade: FD.IMOVEL.cidade,
      bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
      quartos: FD.IMOVEL.quartos, compra: r.credito && r.credito.startsWith("Estou") ? "à vista" : "financiado"
    };
  }

  // Cada ação devolve { ok: true, mensagens: [...], aviso } ou { erro: 'motivo' }.
  const acoes = {
    pedido(d) {
      if (!LS.valido.data(d.dia || "") || !d.hora || !d.pessoas)
        return { erro: "Preencha data (dd/mm/aaaa), horário e número de pessoas." };
      const r = {
        id: B.proximoCodigo(), imovel: FD.IMOVEL.codigo,
        comprador: LS.auth?.atual?.()?.nome || "Visitante Love Sale",
        dia: d.dia, hora: d.hora, pessoas: Number(d.pessoas),
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "", credito: d.credito || "",
        venderAntes: d.venderAntes || "Não", maps: d.maps === "Sim", observacao: d.observacao || "",
        status: 1, historico: [[LS.agora(), "Sistema · Pedido enviado → status 01"]]
      };
      const l = B.lista();
      l.unshift(r);
      B.gravarLista(l);
      registrar("V02", r.id);
      if (r.venderAntes === "Sim") registrar("V02", r.id, { texto: "Precisa vender antes → ADM · NOVOS IMÓVEIS (grid P2-B)." });
      return { ok: true, id: r.id, aviso: "Pedido enviado. Aguarde a confirmação do corretor." };
    },

    confirmar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status !== 1) return { erro: "Só é possível confirmar um pedido enviado." };
      mudar(id, 2, "Corretor captador", "Dia e hora confirmados → status 02");
      registrar("V06", id); // automático ao vendedor
      registrar("V02", id); // grid 1
      return { ok: true, aviso: "Grid 1 · V06 enviado automaticamente ao vendedor." };
    },

    autorizar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      mudar(id, 4, "Corretor captador", "Autorizado o proprietário → status 04");
      registrar("V06", id);
      return { ok: true, aviso: "Grid 2 · V06 reenviado ao proprietário." };
    },

    credito(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.analiseCredito) {
        registrar("V05", id);
        return { ok: true, aviso: "Grid 3 · Lembrete V05 enviado (análise ainda não feita)." };
      }
      B.atualizar(id, x => { x.analiseCredito = true; });
      mudar(id, 3, "Corretor captador", "Análise de crédito enviada → status 03");
      registrar("V04", id);
      return { ok: true, aviso: "Grid 3 · Link de análise rápida enviado (V04)." };
    },

    confirmado(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![5, 7, 8].includes(r.status)) return { erro: "Aguarde a aprovação do proprietário antes de confirmar." };
      mudar(id, 8, "Corretor captador", "Visita confirmada → status 08");
      registrar("V09", id);
      registrar("V10", id);
      return { ok: true, aviso: "Grid 6 · V09 a todos; lembretes V10 agendados para 2 h e 30 min antes." };
    },

    sim(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![2, 4].includes(r.status)) return { erro: "O proprietário só recebe o pedido após a autorização do captador." };
      mudar(id, 5, "Proprietário", "Visita aprovada pelo proprietário → status 05");
      registrar("V08", id);
      return { ok: true, aviso: "Grid 2-S · V08 enviada ao corretor. Aperte CONFIRMADO na área de serviço." };
    },

    nao(id, motivo) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!motivo) return { erro: "Explique o motivo da recusa." };
      B.atualizar(id, x => { x.recusaMotivo = motivo; });
      mudar(id, 6, "Proprietário", "Visita recusada pelo proprietário → status 06");
      registrar("V07", id);
      return { ok: true, aviso: "Grid 2-N · Recusa registrada com motivo." };
    },

    cancelamento(id, motivo) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!motivo) return { erro: "Informe o motivo do cancelamento." };
      B.atualizar(id, x => { x.cancelamentoMotivo = motivo; });
      mudar(id, 9, "Corretor captador", "Visita cancelada → status 09");
      registrar("V11", id);
      return { ok: true, aviso: "Grid 7 · Cancelamento enviado ao líder, comprador, proprietário e ADM." };
    },

    relatorio(id, dados) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status < 8 && r.status !== 10 && r.status !== 11) return { erro: "O relatório é liberado depois da visita." };
      B.atualizar(id, x => { x.relatorio = dados; });
      const proposta = dados.interesse === "fazer proposta";
      mudar(id, proposta ? 11 : 10, "Corretor captador", proposta ? "Proposta solicitada → status 11" : "Relatório enviado → status 10");
      registrar("V12", id);
      if (proposta) registrar("V14", id);
      return { ok: true, aviso: proposta ? "Grid 10-P · V14 enviada; fluxo segue para o Módulo de Proposta." : "Grid 10 · Relatório enviado ao líder, vendedor e ADM." };
    },

    "enviar-comprador"(id) {
      if (!achar(id)) return { erro: "Visita não encontrada." };
      registrar("V01", id, { texto: "Dados da visita enviados ao comprador pelo corretor." });
      return { ok: true, aviso: "Dados da visita enviados ao comprador." };
    },

    maps(id, destinatarios) {
      if (!destinatarios || !destinatarios.length) return { erro: "Marque pelo menos um destinatário." };
      const r = achar(id);
      if (r) {
        B.atualizar(id, x => { x.maps = true; });
        mudar(id, 7, "Corretor captador", "Maps enviado → status 07");
      }
      registrar("V03", id || "");
      return { ok: true, aviso: "Grid 4 · Localização enviada aos marcados." };
    },

    similares(id) {
      registrar("V13", id);
      registrar("V15", id);
      return { ok: true, aviso: "Grid 11 e 11-Q · Similares ao comprador e comprador qualificado aos corretores." };
    }
  };

  window.ApiVisitas = Object.assign({}, B, { acoes, achar, mudar, registrar, dados: FT_dados });
})();
