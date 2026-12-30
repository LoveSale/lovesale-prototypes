/* Página de mensagens padrão enviadas no protótipo e ponto de entrada
   da ação Mensagem: permite escolher com quem conversar sobre a visita. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  P.mensagens = function mensagens(id) {
    const r = id ? API.achar(id) : null;
    const destinatarios = r ? window.BotoesVisitas.destinatarios(r) : [];
    const selecionado = window.FluxoApp.mensagemDestino;
    // Conversa aberta quando o corretor envia o parecer: pede a confirmação do comprador.
    const parecer = r && r.parecerEnviadoAoComprador
      ? `<div class="card"><div class="sec-t">CONVERSA COM O COMPRADOR · ${esc(r.id)}</div>
          <p class="mp"><b>Corretor:</b> Enviei o parecer sobre a visita ao imóvel ${esc(r.imovel)}. Confira os dados na tela da visita e confirme o recebimento para seguirmos.</p>
          <p class="mp"><b>Aguardando:</b> confirmação do comprador (Confirmar Comprador).</p>
        </div>`
      : "";
    const contatos = destinatarios.length
      ? `<div class="card"><div class="sec-t">MENSAGEM SOBRE A VISITA ${esc(r.id)}</div>
          <p class="mp">Escolha com quem você quer conversar:</p>
          <div class="linha">${destinatarios.map(d =>
            `<button type="button" class="btn ${d.nome === selecionado ? "azul" : "contorno"}" data-act="fluxo-mensagem-destino" data-id="${esc(r.id)}" data-destino="${esc(d.nome)}">💬 ${esc(d.nome)} · ${esc(d.papel)}</button>`
          ).join("")}</div>
          ${selecionado ? `<p class="mp"><b>Conversa com ${esc(selecionado)}</b> · ${esc(r.id)} · ${esc(r.imovel)}</p>` : ""}
        </div>`
      : "";
    const itens = API.mensagens().map(m => ({
      tag: m.tag || "VISITA", cod: m.cod, titulo: m.titulo, texto: m.texto,
      quando: m.quando, lida: m.lida
    }));
    return comum().topo("Mensagens") + comum().barra() + `<main class="conteudo">
      ${parecer}
      ${contatos}
      <div class="card"><h2>Visão geral</h2><p class="mp">Mensagens padrão enviadas neste protótipo.</p></div>
      ${UI.mensagens({ categorias: ["VISITA"], itens })}
      <div class="card"><h3>Padrões</h3>${Object.entries(FD.MENSAGENS).map(([cod, m]) =>
        `<p class="mp"><span class="cod">${esc(cod)}</span> · ${esc(m.titulo)} — ${esc(m.para)}</p>`).join("")}</div>
    </main>`;
  };
})();
