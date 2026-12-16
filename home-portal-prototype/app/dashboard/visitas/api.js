/* Love Sale · Módulo de Visita ao Imóvel · regras e dados (padrão lib/api/<modulo>.js).
   Toda mudança de status passa por API.acoes e grava histórico (quem, quando, de qual para qual).
   Mensagens V01 a V15 ficam em mensagens_padrao via LS.criarApi (B.registrarMensagem). */
(() => {
  "use strict";

  const LS = window.LS;
  const FD = window.FluxoDados;
  const B = LS.criarApi({ ns: "ls-visitas-v1", prefixo: "V", semente: () => FD.SEED });

  const achar = (id) => B.obter(id);

  // atualiza registro + histórico de uma vez (quem, quando, de qual para qual)
  function mudar(id, n, quem, texto) {
    return B.atualizar(id, r => {
      const de = r.status;
      r.status = n;
      r.historico = r.historico || [];
      r.historico.push([LS.agora(), quem + " · status " + de + " → status " + n + " · " + texto.replace(/ → status \d+$/, "")]);
    });
  }

  // registra um passo no histórico sem mudar o status (reenvio de mensagem)
  function registrarHistorico(id, quem, texto) {
    return B.atualizar(id, r => {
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
    // Extras de uma ação específica (ex.: P2-B) substituem o texto padrão.
    if (extras && extras.texto) m.texto = extras.texto;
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
      lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade,
      bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
      quartos: FD.IMOVEL.quartos, "dormitórios": FD.IMOVEL.quartos,
      compra: r.credito && r.credito.startsWith("Estou") ? "à vista" : "financiado"
    };
  }

  // Cada ação devolve { ok: true, mensagens: [...], aviso } ou { erro: 'motivo' }.
  const acoes = {
    pedido(d) {
      if (!LS.valido.data(d.dia || "") || !d.hora || !d.pessoas)
        return { erro: "Preencha data (dd/mm/aaaa), horário e número de pessoas." };
      // Não aceitar visita em data passada (script v2 · sugestão C01).
      {
        const [dia, mes, ano] = String(d.dia).split("/").map(Number);
        const escolhida = new Date(ano, mes - 1, dia);
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        if (escolhida < hoje) return { erro: "Escolha uma data a partir de hoje." };
      }
      // Script v2 §22: bloquear pedido igual em aberto.
      const comprador = LS.auth?.atual?.()?.nome || "Visitante Love Sale";
      if (B.lista().some(x => x.imovel === FD.IMOVEL.codigo && x.comprador === comprador && [1, 2, 3, 4, 5, 7, 8].includes(x.status)))
        return { erro: "Você já pediu visita a este imóvel. Aguarde a confirmação ou fale com o corretor pelo QUERO FALAR." };
      const r = {
        id: B.proximoCodigo(), imovel: FD.IMOVEL.codigo,
        comprador, dia: d.dia, hora: d.hora, pessoas: Number(d.pessoas),
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "", credito: d.credito || "",
        venderAntes: d.venderAntes || "Não", maps: d.maps === "Sim", observacao: d.observacao || "",
        precisaVender: d.venderAntes === "Sim",
        status: 1, historico: [[LS.agora(), "Sistema · Pedido enviado → status 01"]]
      };
      const l = B.lista();
      l.unshift(r);
      B.gravarLista(l);
      // Uma única V02: quando precisa vender antes, o texto também avisa P2-B.
      registrar("V02", r.id, r.venderAntes === "Sim" ? {
        texto: `Você recebeu um novo pedido de visita.\nImóvel: ${r.imovel} · Dia: ${r.dia} · Hora: ${r.hora}\nAbra o grid de visitas para operar.\nPrecisa vender antes → ADM · NOVOS IMÓVEIS (grid P2-B).`
      } : undefined);
      return { ok: true, id: r.id, aviso: "Pedido enviado. Aguarde a confirmação do corretor." };
    },

    confirmar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status !== 1) return { erro: "Só é possível confirmar um pedido enviado." };
      mudar(id, 2, "Corretor captador", "Dia e hora confirmados → status 02");
      registrar("V06", id); // automático ao vendedor
      registrarHistorico(id, "Corretor captador", "Grid 1 aberto a comprador, líder e ADM");
      return { ok: true, aviso: "Grid 1 · Pedido de visita enviado ao proprietário." };
    },

    autorizar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![2, 3, 4].includes(r.status)) return { erro: "Confirme o dia e a hora antes de autorizar o proprietário." };
      mudar(id, 4, "Corretor captador", "Autorizado o proprietário → status 04");
      registrar("V06", id);
      return { ok: true, aviso: "Grid 2 · Pedido de visita reenviado ao proprietário." };
    },

    credito(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if ([9, 10, 11].includes(r.status)) return { erro: "A visita já foi encerrada." };
      if (r.analiseCredito) {
        registrar("V05", id);
        registrarHistorico(id, "Corretor captador", "Lembrete V05 enviado (análise ainda não feita)");
        return { ok: true, aviso: "Grid 3 · Lembrete V05 enviado (análise ainda não feita)." };
      }
      B.atualizar(id, x => {
        x.analiseCredito = true;
        if (x.status >= 3) {
          x.historico = x.historico || [];
          x.historico.push([LS.agora(), "Corretor captador · Link de análise rápida reenviado"]);
        }
      });
      if (r.status < 3) mudar(id, 3, "Corretor captador", "Análise de crédito enviada → status 03");
      registrar("V04", id);
      return { ok: true, aviso: "Grid 3 · Link de análise rápida enviado (V04)." };
    },

    confirmado(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![5, 7, 8].includes(r.status) || !r.aprovadoProprietario)
        return { erro: "Aguarde a aprovação do proprietário antes de confirmar." };
      mudar(id, 8, "Corretor captador", "Visita confirmada → status 08");
      registrar("V09", id);
      registrar("V10", id);
      return { ok: true, aviso: "Grid 6 · V09 a todos; lembretes V10 agendados para 2 h e 30 min antes." };
    },

    sim(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![2, 3, 4].includes(r.status)) return { erro: "O proprietário só recebe o pedido após a autorização do captador." };
      B.atualizar(id, x => { x.aprovadoProprietario = true; });
      mudar(id, 5, "Proprietário", "Visita aprovada pelo proprietário → status 05");
      registrar("V08", id);
      return { ok: true, aviso: "Grid 2-S · V08 enviada ao corretor. Aperte CONFIRMADO na área de serviço." };
    },

    nao(id, motivo) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![2, 3, 4].includes(r.status)) return { erro: "A visita não está aguardando a resposta do proprietário." };
      if (!motivo) return { erro: "Explique o motivo da recusa." };
      B.atualizar(id, x => { x.recusaMotivo = motivo; });
      mudar(id, 6, "Proprietário", "Visita recusada pelo proprietário → status 06");
      registrar("V07", id);
      return { ok: true, aviso: "Grid 2-N · Recusa registrada com motivo." };
    },

    cancelamento(id, motivo) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if ([9, 10, 11].includes(r.status)) return { erro: "A visita já foi encerrada." };
      if (!motivo) return { erro: "Informe o motivo do cancelamento." };
      B.atualizar(id, x => { x.cancelamentoMotivo = motivo; });
      mudar(id, 9, "Corretor captador", "Visita cancelada → status 09");
      registrar("V11", id);
      return { ok: true, aviso: "Grid 7 · Cancelamento enviado ao líder, comprador, proprietário e ADM." };
    },

    relatorio(id, dados) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (![8, 10].includes(r.status)) return { erro: "O relatório é liberado depois da visita." };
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

    // Correções feitas na C02 (campos 1 a 9, que o corretor pode corrigir).
    salvarCampos(id, d) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!d) return { erro: "Não há alterações para salvar." };
      const chaves = ["dia", "hora", "pessoas", "acompanhantes", "motivo", "credito", "venderAntes", "maps", "observacao"];
      const antes = JSON.stringify(chaves.map(k => r[k]));
      const novos = {
        dia: d.dia || r.dia, hora: d.hora || r.hora,
        pessoas: Number(d.pessoas) || r.pessoas,
        acompanhantes: d.acompanhantes || "", motivo: d.motivo || "",
        credito: d.credito || "", venderAntes: d.venderAntes || "Não",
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
        if ([9, 10, 11].includes(r.status)) return { erro: "A visita já foi encerrada." };
        B.atualizar(id, x => { x.maps = true; });
        // O status 07 vem depois da aprovação (05) na tabela do script: enviar
        // Maps antes não faz o status retroceder nem bloquear a resposta do dono.
        if (r.status >= 5 && r.status < 7) mudar(id, 7, "Corretor captador", "Maps enviado → status 07");
        else registrarHistorico(id, "Corretor captador", r.status < 5 ? "Maps enviado aos marcados (antes da aprovação)" : "Maps reenviado aos marcados");
      }
      registrar("V03", id || "");
      return { ok: true, aviso: "Grid 4 · Localização enviada aos marcados." };
    },

    similares(id) {
      registrar("V13", id);
      registrar("V15", id);
      return { ok: true, aviso: "Grid 11 e 11-Q · Similares ao comprador e comprador qualificado aos corretores." };
    },

    // Botões 22/23/24 da mensagem V15 → respostas do grid 11-Q.
    qualificado(id, resposta) {
      if (!achar(id)) return { erro: "Visita não encontrada." };
      registrarHistorico(id, "Corretor da rede", "Grid 11-Q · V15 · " + resposta);
      registrar("V15", id, { texto: "Resposta de corretor da rede: " + resposta + " · Visita " + id });
      return { ok: true, aviso: "Resposta registrada no grid 11-Q." };
    }
  };

  window.ApiVisitas = Object.assign({}, B, { acoes, achar, mudar, registrar, dados: FT_dados });
})();
