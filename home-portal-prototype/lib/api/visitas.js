/* Love Sale · Módulo de Visita ao Imóvel · regras e dados (padrão lib/api/<modulo>.js).
   Toda mudança de status passa por API.acoes e grava histórico (quem, quando, de qual para qual).
   Mensagens padrão ficam em mensagens_padrao via LS.criarApi (B.registrarMensagem). */
(() => {
  "use strict";

  const LS = window.LS;
  const FD = () => window.FluxoDados;
  const B = LS.criarApi({ ns: "ls-visitas-v1", prefixo: "V", semente: () => FD().SEED });

  const achar = (id) => B.obter(id);
  const R = () => window.RegrasVisitas;

  // Conjunto completo de estados dos 3 botões, para a UI pintar cada um.
  function estadoConfirmacoes(id) {
    const r = achar(id);
    if (!r) return null;
    const feitas = FD().confirmacoes(r);
    return FD().CONFIRMACOES.map(c => ({
      id: c.id, perfil: c.perfil, nome: c.nome, rotulo: c.rotulo,
      confirmado: feitas[c.id], podeUsar: FD().podeConfirmar(r, c.perfil)
    }));
  }

  // Confirmação individual: aparece para todos, só o perfil dono da chave usa.
  // Cada botão pinta apenas a sua própria chave, sem sobrescrever as demais.
  // Mantém os campos legados confirmadoCorretor/confirmadoProprietario em
  // sincronia para compatibilidade com o fluxo de produção.
  function confirmarPerfil(id, chave, perfil, perfilChamador) {
    const cfg = FD().CONFIRMACOES.find(c => c.id === chave);
    if (!cfg) return { erro: "Confirmação não encontrada." };
    if (perfilChamador && cfg.perfil !== perfilChamador)
      return { erro: "Somente " + cfg.perfil.charAt(0).toUpperCase() + cfg.perfil.slice(1) + " usa este botão." };
    const r = achar(id);
    if (!r) return { erro: "Visita não encontrada." };
    if (r.status >= 4) return { erro: "Não é possível confirmar uma visita cancelada." };
    if (FD().confirmacoes(r)[chave]) return { erro: "Esta confirmação já foi registrada." };
    const legado = chave === "captador" ? "confirmadoCorretor"
      : chave === "proprietario" ? "confirmadoProprietario" : null;
    B.atualizar(id, x => {
      x.confirmacoes = Object.assign({}, FD().confirmacoes(x), { [chave]: true });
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
    const feitas = FD().confirmacoes(atual);
    const faltando = FD().CONFIRMACOES.filter(c => !feitas[c.id]);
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
    const m = FD().mensagem(codigo, r ? FT_dados(r) : Object.assign(FD().dadosPadrao(), extras || {}));
    if (!m) return null;
    B.registrarMensagem({
      cod: codigo, tag: "VISITA", titulo: m.titulo, para: m.para, texto: m.texto,
      reg: id || "", visita: id || ""
    });
  }

  // Link do formulário de avaliação na área de serviço do corretor.
  const linkAvaliacao = id => LS.raiz + "app/dashboard/visitas/index.html#/avaliar/" + encodeURIComponent(id);

  function FT_dados(r) {
    return {
      id: r.id, imovel: r.imovel, dia: r.dia, hora: Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora, comprador: r.comprador,
      captador: FD().nomeCaptador(r),
      corretor: FD().IMOVEL.corretor, maps: FD().IMOVEL.maps,
      link: linkAvaliacao(r.id),
      motivo: r.cancelamentoMotivo || "", quem: r.canceladoPor || "",
      lista: FD().similares().join("\n"), cidade: FD().IMOVEL.cidade,
      bairros: FD().IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
      quartos: FD().IMOVEL.quartos, "dormitórios": FD().IMOVEL.quartos,
      compra: r.credito && r.credito.startsWith("Estou") ? "à vista" : "financiado"
    };
  }

  // Momento do disparo: no horário marcado da visita (último horário, se houver
  // vários); sem horário ("Outros" sem hora válida), no dia da visitação.
  // Devolve { ts, quando, comHorario }.
  const momentoAvaliacao = r => {
    const [d, m, a] = String(r.dia || "").split("/").map(Number);
    if (!d || !m || !a) return null;
    const horas = (Array.isArray(r.hora) ? r.hora : [r.hora]).filter(R().ehHora).sort();
    const comHorario = horas.length > 0;
    const hora = comHorario ? horas[horas.length - 1] : "08:00";
    const [hh, mm] = hora.split(":").map(Number);
    const ts = new Date(a, m - 1, d, hh, mm).getTime();
    const quando = comHorario ? r.dia + " às " + hora : "no dia " + r.dia;
    return { ts, quando, comHorario };
  };

  // Entrega a mensagem de avaliação ao corretor na área de serviço. A linha do
  // zap ao captador vai no próprio texto da mensagem padrão.
  function entregarAvaliacao(id) {
    const r = achar(id);
    if (!r || !r.avaliacaoAgendada) return false;
    B.atualizar(id, x => { x.avaliacaoEnviadaEm = LS.agora(); delete x.avaliacaoPendente; });
    const m = FD().mensagem("avaliar-visita", FT_dados(r));
    if (!m) return false;
    B.registrarMensagem({
      cod: "avaliar-visita", tag: "VISITA", titulo: m.titulo, para: m.para, texto: m.texto,
      destaque: linkAvaliacao(id), link: linkAvaliacao(id), reg: id, visita: id
    });
    registrarHistorico(id, "ADM", "Avaliação enviada ao corretor na área de serviço; zap ao captador no mesmo horário");
    return true;
  }

  // Relógio simulado do protótipo: confere os agendamentos pendentes a cada
  // minuto e entrega quando o horário da visita é atingido. Sem backend.
  let temporizadorAvaliacao = null;
  function conferirAgendamentos() {
    const agora = Date.now();
    let entregues = 0;
    for (const r of B.lista()) {
      if (!r.avaliacaoAgendada || r.avaliacaoEnviadaEm) continue;
      const momento = momentoAvaliacao(r);
      if (momento && agora >= momento.ts && entregarAvaliacao(r.id)) entregues++;
    }
    if (typeof window !== "undefined" && entregues && typeof window.LS?.render === "function") {
      // Só redesenha se a tela aberta mostrar mensagens/visitas, sem atrapalhar formulários.
      const tela = window.LS.app?.tela?.()?.id;
      if (["mensagens", "pedidos", "visita"].includes(tela)) window.LS.render();
    }
    return entregues;
  }
  function iniciarAgendamentos() {
    if (temporizadorAvaliacao || typeof window === "undefined") return;
    conferirAgendamentos();
    temporizadorAvaliacao = window.setInterval(conferirAgendamentos, 60000);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciarAgendamentos, { once: true });
    else iniciarAgendamentos();
  }
  const resumoAvaliacao = d => [
    "Nota do imóvel: " + (d.nota ?? "—"),
    "Aparência / limpeza: " + (d.limpeza ?? "—"),
    "Interesse: " + (d.interesse || "—"),
    "Preço: " + (d.preco || "—") + (d.sugestaoPreco ? " (" + d.sugestaoPreco + ")" : ""),
    "Comprador esteve na visita: " + (d.decisor || "—"),
    d.gostou?.length ? "Gostou: " + d.gostou.join(", ") : "",
    d.naoGostou?.length ? "Não gostou: " + d.naoGostou.join(", ") : "",
    d.objeto ? "Objetos / observações: " + d.objeto : ""
  ].filter(Boolean).join("\n");

  // Cada ação devolve { ok: true, mensagens: [...], aviso } ou { erro: 'motivo' }.
  const acoes = {
    pedido(d) {
      const hora = R().normalizarHorarios(d);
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
        id: B.proximoCodigo(), imovel: FD().IMOVEL.codigo,
        comprador, captador: FD().nomeCaptador({ captador: d.captador }),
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

    // Finalizar visita: 2 → 3, envia V09. Só depois de confirmada pelas 3
    // partes e de o corretor ter recebido a mensagem de avaliação.
    realizar(id) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status !== 2) return { erro: "Só é possível finalizar uma visita confirmada." };
      const feitas = FD().confirmacoes(r);
      if (!FD().CONFIRMACOES.every(c => feitas[c.id]))
        return { erro: "A visita só é confirmada quando comprador, captador e proprietário concordam." };
      if (!r.avaliacaoEnviadaEm)
        return { erro: "O corretor ainda não recebeu a mensagem de avaliação." };
      mudar(id, 3, "Corretor captador", "Visita realizada → status 03");
      registrar("V09", id);
      return { ok: true, aviso: "Visita realizada. V09 enviada a todos." };
    },

    // ADM aciona "Avaliar visita" no módulo de mensagens: agenda o envio do link
    // para a área de serviço do corretor no horário marcado (ou no dia da
    // visitação quando não há horário) e registra o aviso de agendamento.
    avaliarVisita(id, perfilChamador) {
      if (perfilChamador && perfilChamador !== "adm")
        return { erro: "Somente a ADM aciona a avaliação da visita." };
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (r.status >= 4) return { erro: "Não é possível avaliar uma visita encerrada." };
      if (r.avaliacaoAgendada) return { erro: "A avaliação desta visita já foi agendada." };
      if (r.resultadoCorretorEnviado) return { erro: "A avaliação desta visita já foi concluída." };
      const momento = momentoAvaliacao(r);
      if (!momento) return { erro: "Data da visita inválida para agendar a avaliação." };
      B.atualizar(id, x => {
        x.avaliacaoAgendada = true;
        x.avaliacaoQuando = momento.quando;
        x.avaliacaoTs = momento.ts;
        x.avaliacaoComHorario = momento.comHorario;
      });
      registrar("avaliacao-agendada", id, Object.assign(FT_dados(r), { quando: momento.quando }));
      registrarHistorico(id, "ADM", "Avaliação agendada para " + momento.quando +
        " (link ao corretor e zap ao captador)");
        // Se o horário já passou, entrega na hora; se não, fica no relógio simulado.
      const enviada = momento.ts <= Date.now() ? entregarAvaliacao(id) : (conferirAgendamentos(), false);
      return {
        ok: true, enviada, quando: momento.quando, link: linkAvaliacao(id),
        aviso: enviada
          ? "Link de avaliação enviado ao corretor e aviso de zap ao captador."
          : "Avaliação agendada para " + momento.quando + ". O link será enviado ao corretor e via zap ao captador."
      };
    },

    // #/avaliar: relatório do corretor, só depois de ele ter recebido a
    // mensagem de avaliação e da data/hora da visita. Ao enviar o resultado,
    // a visita passa a "Realizada" (status 03) e a conclusão fica na ADM.
    relatorio(id, dados) {
      const r = achar(id);
      if (!r) return { erro: "Visita não encontrada." };
      if (!r.avaliacaoEnviadaEm)
        return { erro: "O corretor ainda não recebeu a mensagem de avaliação." };
      const feitas = FD().confirmacoes(r);
      if (r.status >= 2 && !FD().CONFIRMACOES.every(c => feitas[c.id]))
        return { erro: "A visita só é avaliada depois que comprador, captador e proprietário confirmam." };
      // A data/hora da visita precisa ter passado (o status 3 é atingido aqui,
      // junto com o resultado, por isso não exigimos status 3 antes do envio).
      const erro = window.RegrasVisitas.visitaAindaNaoAconteceu(
        Object.assign({}, r, { status: Math.max(r.status, 3) }));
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
      if (r.status === 2) {
        const realizada = acoes.realizar(id);
        if (realizada.erro) return realizada;
      }
      B.atualizar(id, x => {
        x.relatorioCorretor = dados;
        x.resultadoCorretorEnviado = true;
        x.avaliacaoConcluidaEm = LS.agora();
      });
      registrarHistorico(id, "Corretor captador",
        reenvio ? "Avaliação da visita atualizada e reenviada" : "Avaliação da visita enviada");
      registrar("V12", id);
      const m = FD().mensagem("avaliacao-conclusao", Object.assign(FT_dados(r), { resumo: resumoAvaliacao(dados) }));
      if (m) {
        B.registrarMensagem({
          cod: "avaliacao-conclusao", tag: "VISITA", titulo: m.titulo, para: m.para, texto: m.texto,
          reg: id, visita: id
        });
      }
      return {
        ok: true, reenvio,
        aviso: reenvio
          ? "Avaliação atualizada. Conclusão registrada na ADM, em Visitas."
          : "Avaliação enviada. Conclusão registrada na ADM, em Visitas."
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
      const hora = (d.hora !== undefined || d.horaOutros !== undefined) ? R().normalizarHorarios(d) : null;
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
    momentoAvaliacao, entregarAvaliacao, conferirAgendamentos, linkAvaliacao, resumoAvaliacao,
    confirmacoes: (...a) => FD().confirmacoes(...a),
    podeConfirmar: (...a) => FD().podeConfirmar(...a),
    nomeCaptador: (...a) => FD().nomeCaptador(...a)
  });
})();
