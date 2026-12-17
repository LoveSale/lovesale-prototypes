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

  // Um único renderizador para as ações da C02, alimentado pelo catálogo
  // botoes.js (o mesmo usado no grid). Botão 3D largo do kit (.tool3d),
  // ícone e texto lado a lado; descrição fica no balão editável.
  const botaoAcao = (a, r) => {
    const extras = a.bloqueio
      ? `data-act="g-bloq" data-acao="${esc(a.act)}" data-id="${esc(r.id)}" data-motivo="${esc(a.bloqueio)}" aria-disabled="true"`
      : `data-act="${esc(a.act)}" data-id="${esc(r.id)}"`;
    return `<div class="campo"><button type="button" class="tool3d w100" data-balao="${esc(a.balao)}" ${extras}>
      <span class="tool3d-icone" aria-hidden="true">${a.ico}</span>
      <span class="tool3d-rotulo">${esc(a.nome)}</span>
    </button></div>`;
  };

  const cartoes = (r, perfil) => {
    const acoes = window.BotoesVisitas.visita(perfil, r);
    if (!acoes.length) return "";
    const html = acoes.map(a => botaoAcao(a, r)).join("");
    const titulo = perfil === "corretor" ? "VISITAÇÃO · CORRETOR" : "RESPOSTA DO PROPRIETÁRIO";
    return `<div class="card hub-card visitas-acoes"><div class="sec-t">${titulo}</div>
      <div class="campos">${html}</div></div>`;
  };

  P.visita = function visita(id) {
    const comum = window.AppVisitas.comum;
    const a = window.FluxoApp;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const perfil = a.perfil;
    const podeEditar = perfil === "corretor";
    const st = FD.status(r.status);

    if (a.formStateVisitaId !== r.id) {
      a.formStateVisita = {
        perfil: "Comprador", dia: r.dia, hora: r.hora, pessoas: String(r.pessoas),
        acompanhantes: r.acompanhantes || "", motivo: r.motivo, credito: r.credito,
        maps: r.maps ? "Sim" : "Não", observacao: r.observacao || ""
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

    return comum.topo("C02 · Tela de visitação · " + r.id) + `<main class="conteudo">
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
                <div class="sec-t">CRÉDITO</div>${campo("credito")}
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
