/* C02 · Tela de visitação (#/visita/V-XXXX).
   Corretor confirma o pedido; proprietário responde SIM/NÃO; líder e ADM só acompanham.
   O corretor não tem botão de autorizar: CONFIRMAR envia o pedido ao proprietário. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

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
        dia: r.dia, hora: Array.isArray(r.hora) ? r.hora.slice() : [r.hora], pessoas: String(r.pessoas),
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
      return `<div class="campo"><span class="rot">${esc(f.l)}</span><div class="inp-trav">${esc(Array.isArray(v) ? v.join(" · ") : (v || "—"))}</div></div>`;
    };
    const historico = (r.historico || []).map(h => `<li><b>${esc(h[0])}</b> · ${esc(h[1])}</li>`).join("");

    return comum.topo("Visita ao imóvel · " + r.id) + comum.barra() + `<main class="conteudo">
      <div class="card hub-card">
        <div class="form-top"><h2>🏠 VISITAÇÃO · ÁREA DE SERVIÇO</h2></div>
        <p class="mp">${podeEditar
          ? "Cadastro enviado pelo comprador. Confira os dados e use as ações do grid para operar."
          : perfil === "proprietario"
            ? "Pedido do seu corretor. Use as ações do grid para responder."
            : perfil === "comprador"
              ? "Acompanhe sua visita e use as ações do grid para falar ou avaliar."
              : "Acompanhamento da visita. Somente as pessoas envolvidas operam."}</p>
        <div class="aviso">STATUS DA VISITA: <b>${esc(st.nome)}</b></div>
        <div class="ficha">
          <div class="card">
            <div class="campos">
              <div class="campo"><span class="rot">Visita</span><span class="cod">${esc(r.id)}</span></div>
              <div class="campo"><span class="rot">Nome do comprador</span><span>${esc(r.comprador)}</span></div>
              <div class="campo"><span class="rot">Código do imóvel</span><span class="cod">${esc(r.imovel)}</span></div>
              ${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}${campo("motivo")}
            </div>
          </div>
          <div class="card">
            <div class="campos">${campo("credito")}${campo("maps")}${campo("observacao")}</div>
          </div>
        </div>
        ${podeEditar ? `<div class="rodape tut-bts">
          <button type="button" class="btn azul" data-act="fluxo-enviar-comprador" data-id="${esc(r.id)}" data-balao="fluxo-enviar-comprador">📨 ENVIAR PARA COMPRADOR</button>
        </div>` : ""}
      </div>
      ${r.recusaMotivo ? `<div class="card"><div class="sec-t">RECUSA DO PROPRIETÁRIO · GRID 2-N</div><p class="mp">${esc(r.recusaMotivo)}</p></div>` : ""}
      <div class="card"><div class="sec-t">Histórico do cadastro</div><ul class="hist">${historico}</ul></div>
    </main>`;
  };
})();
