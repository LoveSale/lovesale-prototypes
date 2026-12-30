/* C02 · Tela de visitação (#/visita/V-XXXX).
   As ações ficam na coluna esquerda do formulário (padrão do kit), com
   "Abrir imóvel" separado no topo. As 4 confirmações aparecem para todos,
   mas só o perfil responsável pode acionar cada uma. Sem Finalizar nem Chaves. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const B = window.BotoesVisitas;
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
        dia: r.dia, hora: Array.isArray(r.hora) ? r.hora.slice() : [r.hora],
        horaOutros: r.horaOutros || "", pessoas: String(r.pessoas),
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
    const horaTemOutros = Array.isArray(a.formStateVisita?.hora) && a.formStateVisita.hora.includes("Outros");
    const historico = (r.historico || []).map(h => `<li><b>${esc(h[0])}</b> · ${esc(h[1])}</li>`).join("");
    const botao = window.ComponentesAcoesVisitas.botaoAcao;
    const abrirImovel = botao(B.ACAO.imovel, { id: r.id, estilo: "c02" });
    const acoes = B.visita(perfil, r).map(b => botao(b, {
      id: r.id, feito: b.confirmado || b.feito, bloqueio: b.bloqueio, estilo: "c02"
    })).join("");
    const enviar = B.enviarComprador(perfil, r);
    const botaoEnviar = enviar ? botao(enviar, {
      id: r.id, feito: enviar.feito, bloqueio: enviar.bloqueio, estilo: "c02"
    }) : "";

    return comum.topo("Visita ao imóvel · " + r.id) + comum.barra() + `<main class="conteudo">
      <div class="visita-c02">
      <div class="card hub-card">
        <div class="form-top"><h2>🏠 AÇÕES DA VISITA</h2></div>
        <div class="acoes-esq">
          ${abrirImovel}
          ${acoes}
        </div>
      </div>
      <div class="card hub-card">
        <div class="form-top"><h2>🏠 VISITAÇÃO · ÁREA DE SERVIÇO</h2></div>
        <p class="mp">${podeEditar
          ? "Cadastro enviado pelo comprador. Confira os dados e o andamento da visita."
          : perfil === "proprietario"
            ? "Pedido do seu corretor. Confira os dados e responda pelas ações à esquerda."
            : perfil === "comprador"
              ? "Acompanhe sua visita e use as ações à esquerda para falar ou avaliar."
              : "Acompanhamento da visita. Somente as pessoas envolvidas operam."}</p>
        <div class="aviso">STATUS DA VISITA: <b>${esc(st.nome)}</b></div>
        <div class="campos">
          <div class="campo"><span class="rot">Visita</span><span class="cod">${esc(r.id)}</span></div>
          <div class="campo"><span class="rot">Nome do comprador</span><span>${esc(r.comprador)}</span></div>
          <div class="campo"><span class="rot">Captador responsável</span><span>${esc(FD.nomeCaptador(r))}</span></div>
          <div class="campo"><span class="rot">Código do imóvel</span><span class="cod">${esc(r.imovel)}</span></div>
          ${campo("pessoas")}${campo("acompanhantes")}
          ${campo("dia")}${campo("hora")}${horaTemOutros ? campo("horaOutros") : ""}${campo("motivo")}
          ${campo("credito")}${campo("maps")}${campo("observacao")}
        </div>
        ${r.cancelamentoMotivo ? `<div class="sec-t">CANCELAMENTO DO PEDIDO</div><p class="mp">${esc(r.cancelamentoMotivo)}</p>` : ""}
        ${botaoEnviar ? `<div class="envio-visita">${botaoEnviar}</div>` : ""}
        <div class="sec-t">Histórico do cadastro</div><ul class="hist">${historico}</ul>
      </div>
      </div>
    </main>`;
  };
})();
