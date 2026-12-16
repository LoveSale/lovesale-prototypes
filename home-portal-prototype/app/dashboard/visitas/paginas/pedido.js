/* Página C01 (pedido de visita) e ficha do imóvel — só HTML.
   Registrada como window.PaginasVisitas.<nome>; o router fica em app.js. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const V = window.ValidacaoVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  P.fichaImovel = function fichaImovel() {
    const im = FD.IMOVEL;
    return comum().topo("Ficha do imóvel · " + im.codigo, undefined, true) + comum().barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>${esc(im.titulo)}</h2>${UI.selo(im.bairro + " · " + im.cidade, "azul")}</div>
      <p class="mp">${esc(im.endereco)} · ${im.quartos} quartos · R$ ${im.preco.toLocaleString("pt-BR")}</p>
      <p class="mp">Horários livres nesse dia: ${im.horarios.map(h => UI.selo(h, "cinza")).join(" ")}</p>
      <div class="rodape">
        <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
        ${comum().queroVisitar("pedido")}
        <button type="button" class="btn contorno" data-act="fluxo-modal" data-v="maps">📍 Ver localização</button>
      </div></div></main>`;
  };

  P.pedido = function pedido() {
    const a = window.FluxoApp;
    // Cada campo sai da definição única em validacao.js (mesmo HTML do kit).
    const campo = id => {
      const f = V.CAMPOS_PEDIDO.find(x => x.id === id);
      return f ? C.html(f, a.formState, a.erros) : "";
    };
    return comum().topo("Pedido de visita", undefined, true) + comum().barra() + `<main class="conteudo">
      <form class="card form" data-forma="pedido">
        <div class="form-top"><h2>🏠 PEDIDO DE VISITA</h2></div>
        <p class="mp">Cadastro padrão · aberto ao clicar em QUERO VISITAR na ficha do imóvel</p>
        <div class="ficha">
          <div class="card">
            <div class="sec-t">QUANDO</div>
            <div class="campos">${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}</div>
            <div class="sec-t">MOTIVO DA VISITAÇÃO</div>
            ${campo("motivo")}
          </div>
          <div class="card">
            <div class="sec-t">CRÉDITO</div>
            ${campo("credito")}
            ${campo("venderAntes")}
            <div class="sec-t">Localização</div>
            ${campo("maps")}
            <div class="sec-t">OBSERVAÇÃO</div>
            ${campo("observacao")}
          </div>
        </div>
        <div class="rodape">
          <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  };
})();
