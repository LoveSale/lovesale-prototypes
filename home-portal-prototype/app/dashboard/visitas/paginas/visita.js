/* C02 · Tela de visitação (#/visita/V-XXXX).
   Corretor confirma o pedido; proprietário responde SIM/NÃO; líder e ADM só acompanham.
   O corretor não tem botão de autorizar: CONFIRMAR envia o pedido ao proprietário. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const UI = LS.ui;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  const MODAIS = ["maps", "falar", "recusado", "resultado", "similares"];

  function motivoEtapa(b, r) {
    const s = r.status;
    if (b.acao === "confirmar" && s >= 2) return "Dia e hora já confirmados (status 02).";
    if (b.acao === "credito" && r.analiseCredito) return "Link de análise rápida já enviado.";
    if (b.acao === "maps" && r.maps) return "Localização já enviada.";
    if (b.acao === "confirmado" && (s < 5 || !r.aprovadoProprietario)) return "Aguarde a resposta SIM do proprietário.";
    if (b.acao === "confirmado" && s >= 8) return "Visita já confirmada (status 08).";
    if (b.acao === "recusado" && s >= 9) return "Visita já cancelada (status 09).";
    if (b.acao === "resultado" && ![8, 10].includes(s)) return "O relatório é liberado depois da visita.";
    return "";
  }

  // Botão 3D largo do kit (.tool3d, o mesmo da barra de ferramentas da Home):
  // ícone e texto lado a lado, ocupando toda a largura da coluna.
  // A descrição que antes estava em <small> agora é só o balão editável,
  // identificado pelo data-act na área "visitas".
  const botaoAcao = (b, r) => {
    const act = MODAIS.includes(b.acao) ? "fluxo-modal-" + b.acao : "fluxo-" + b.acao;
    const bloq = motivoEtapa(b, r);
    const extras = bloq
      ? `data-act="g-bloq" data-acao="${esc(act)}" data-id="${esc(r.id)}" data-motivo="${esc(bloq)}" aria-disabled="true"`
      : `data-act="${esc(act)}" data-id="${esc(r.id)}"`;
    return `<button type="button" class="tool3d w100" ${extras}>
      <span class="tool3d-icone" aria-hidden="true">${b.icone}</span>
      <span class="tool3d-rotulo">${esc(b.nome)}</span>
    </button>`;
  };

  const cartoes = (r, perfil) => {
    if (perfil === "corretor") {
      // Um botão por linha: cada .gb vai dentro do seu próprio bloco, como nas
      // telas de cadastro. Sem .g-acoes o kit não compacta em "Mais...".
      const html = FD.BOTOES_CORRETOR.filter(b => b.acao !== "falar")
        .map(b => `<div class="campo">${botaoAcao(b, r)}</div>`).join("");
      return `<div class="card hub-card visitas-acoes"><div class="sec-t">VISITAÇÃO · CORRETOR</div><div class="campos">${html}</div></div>`;
    }
    if (perfil === "proprietario") {
      // Mesma coluna de ações do corretor: botões 3D largos, um por linha.
      // SIM = CONFIRMAR VISITA (V08 ao corretor e ao comprador); NÃO = recusa.
      const pode = [2, 3, 4].includes(r.status);
      const motivo = pode ? "" : "Aguardando o corretor confirmar o dia e a hora da visita.";
      const botao = ({ ico, nome, act, balao, v }) => {
        const extras = motivo
          ? `data-act="g-bloq" data-acao="${esc(act)}" data-id="${esc(r.id)}" data-motivo="${esc(motivo)}" aria-disabled="true"`
          : `data-act="${esc(act)}" data-id="${esc(r.id)}"${v ? ` data-v="${esc(v)}"` : ""}`;
        return `<div class="campo"><button type="button" class="tool3d w100" data-balao="${esc(balao)}" ${extras}>
          <span class="tool3d-icone" aria-hidden="true">${ico}</span>
          <span class="tool3d-rotulo">${esc(nome)}</span>
        </button></div>`;
      };
      const html = [
        botao({ ico: "✅", nome: "CONFIRMAR VISITAÇÃO", act: "fluxo-resposta", balao: "fluxo-resposta-sim", v: "sim" }),
        botao({ ico: "🚫", nome: "RECUSAR VISITAÇÃO", act: "fluxo-ir", balao: "fluxo-ir-recusa", v: "recusa/" + r.id })
      ].join("");
      return `<div class="card hub-card visitas-acoes"><div class="sec-t">RESPOSTA DO PROPRIETÁRIO</div>
        <div class="campos">${html}</div></div>`;
    }
    return "";
  };

  P.visita = function visita(id) {
    const comum = window.AppVisitas.comum;
    const a = window.FluxoApp;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const perfil = a.perfil;
    const podeEditar = perfil === "corretor";
    const st = FD.status(r.status);

    if (a.formStateVisitaId !== r.id) {
      a.formStateVisita = {
        perfil: "Comprador", dia: r.dia, hora: r.hora, pessoas: String(r.pessoas),
        acompanhantes: r.acompanhantes || "", motivo: r.motivo, credito: r.credito,
        venderAntes: r.venderAntes || "Não", maps: r.maps ? "Sim" : "Não", observacao: r.observacao || ""
      };
      a.formStateVisitaId = r.id;
    }
    const campo = key => {
      const f = window.ValidacaoVisitas.CAMPOS_PEDIDO.find(x => x.id === key);
      if (!f) return "";
      if (podeEditar) return C.html(f, a.formStateVisita, a.erros);
      const v = a.formStateVisita?.[f.id];
      return `<div class="campo"><span class="rot">${esc(f.l)}</span><div class="inp-trav">${esc(Array.isArray(v) ? v.join(", ") : (v || "—"))}</div></div>`;
    };
    const historico = (r.historico || []).map(h => `<li><b>${esc(h[0])}</b> · ${esc(h[1])}</li>`).join("");

    return comum.topo("C02 · Tela de visitação · " + r.id) + comum.barra() + `<main class="conteudo">
      <div class="fc-comparacao visitas-colunas${["corretor", "proprietario"].includes(perfil) ? "" : " somente-leitura"}">
        ${cartoes(r, perfil)}
        <div>
          <div class="card hub-card">
            <div class="form-top"><h2>🏠 VISITAÇÃO · ÁREA DE SERVIÇO</h2></div>
            <p class="mp">${podeEditar
              ? "Cadastro enviado pelo comprador · operar pelos botões da esquerda."
              : perfil === "proprietario"
                ? "Pedido do seu corretor · responda pelos botões da esquerda."
                : "Acompanhamento da visita. Somente o corretor captador e o proprietário operam."}</p>
            <div class="aviso">STATUS DA VISITA: <b>${esc(st.nome)}</b></div>
            <div class="ficha">
              <div class="card">
                <div class="sec-t">PEDIDO DE VISITA</div>
                <div class="campos">
                  <div class="campo"><span class="rot">Visita</span><span class="cod">${esc(r.id)}</span></div>
                  <div class="campo"><span class="rot">Nome do comprador</span><span>${esc(r.comprador)}</span></div>
                  <div class="campo"><span class="rot">Código do imóvel</span><span class="cod">${esc(r.imovel)}</span></div>
                  ${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}
                </div>
                <div class="sec-t">MOTIVO DA VISITAÇÃO</div>${campo("motivo")}
              </div>
              <div class="card">
                <div class="sec-t">CRÉDITO</div>${campo("credito")}${campo("venderAntes")}
                <div class="sec-t">Localização</div>${campo("maps")}
                <div class="sec-t">OBSERVAÇÃO</div>${campo("observacao")}
              </div>
            </div>
            ${podeEditar ? `<div class="rodape tut-bts">
              <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
              <button type="button" class="btn azul" data-act="fluxo-enviar-comprador" data-id="${esc(r.id)}">📨 ENVIAR PARA COMPRADOR</button>
            </div>` : ""}
          </div>
          ${r.recusaMotivo ? `<div class="card"><div class="sec-t">RECUSA DO PROPRIETÁRIO · GRID 2-N</div><p class="mp">${esc(r.recusaMotivo)}</p></div>` : ""}
          ${perfil === "comprador"
            ? (r.status >= 8 ? `<div class="card"><div class="form-top"><h2>✅ VISITA CONFIRMADA</h2></div>
                <p class="mp">Dia: <strong>${esc(r.dia)}</strong> · Hora: <strong>${esc(r.hora)}</strong></p>
                <p class="mp">Sua visita está confirmada. Até logo!</p></div>` : "")
            : (r.status >= 5 && r.aprovadoProprietario ? `<div class="card"><div class="form-top"><h2>✅ VISITA APROVADA PELO PROPRIETÁRIO</h2></div>
                <p class="mp">Dia: <strong>${esc(r.dia)}</strong> · Hora: <strong>${esc(r.hora)}</strong></p>
                <p class="mp">${perfil === "corretor"
                  ? "A visita foi aprovada: use CONFIRMADO na área de serviço para fechar o agendamento."
                  : "Sua aprovação foi registrada e enviada ao corretor captador."}</p></div>` : "")}
          <div class="card"><div class="sec-t">Histórico do cadastro</div><ul class="hist">${historico}</ul></div>
        </div>
      </div>
    </main>`;
  };
})();
