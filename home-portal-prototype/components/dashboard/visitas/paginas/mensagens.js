/* Página de mensagens padrão V01–V15 enviadas no protótipo. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  P.mensagens = function mensagens() {
    const itens = API.mensagens().map(m => ({
      tag: m.tag || "VISITA", cod: m.cod, titulo: m.titulo, texto: m.texto,
      quando: m.quando, lida: m.lida
    }));
    return comum().topo("Mensagens padrão · V01 a V15") + comum().barra() + `<main class="conteudo">
      <div class="card"><h2>Visão geral</h2><p class="mp">Mensagens V01 a V15 originadas do módulo de mensagens da ADM, enviadas neste protótipo.</p></div>
      ${UI.mensagens({ categorias: ["VISITA"], itens })}
      <div class="card"><h3>Padrões</h3>${Object.entries(FD.MENSAGENS).map(([cod, m]) =>
        `<p class="mp"><span class="cod">${esc(cod)}</span> · ${esc(m.titulo)} — ${esc(m.para)}</p>`).join("")}</div>
    </main>`;
  };
})();
