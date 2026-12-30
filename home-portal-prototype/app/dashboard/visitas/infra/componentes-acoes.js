/* Love Sale · Visitas · renderizador único dos botões de ação.
   Fonte única de HTML/classes/atributos de ação, reusada no grid (#/pedidos,
   #/meus-pedidos) e na coluna esquerda de #/visita/<id>.
   - Grid: padrão anterior do kit (.gb, .prim, .feito, .bloqueado).
   - #/visita/<id> (estilo "Abrir imóvel"): opts.estilo = "c02" usa
     .btn contorno do kit, sem opacity; ação executada recebe .feito. */
(() => {
  "use strict";
  const esc = window.LS.esc;

  // a: entrada do catálogo BotoesVisitas (id, nome, ico, act, balao, ...).
  // opts: { id, feito, bloqueio, prim, classe, estilo }
  //   feito   → classe .feito do kit (ação já executada), sem transparência
  //   bloqueio→ data-act="g-bloq" (kit explica o motivo ao clicar)
  //   prim    → destaque azul (usado só por "Abrir" no grid)
  //   estilo  → "c02" aplica o CSS do "Abrir imóvel" só em #/visita/<id>
  // Confirmações mantêm sempre o mesmo rótulo e o mesmo ícone (✅),
  // pendentes, executadas ou bloqueadas; o estado aparece só pela classe
  // .feito / .bloqueado do kit. Demais ações executadas usam ✔.
  function botaoAcao(a, opts = {}) {
    const feito = Boolean(opts.feito);
    const bloqueio = opts.bloqueio || "";
    const confirmacao = a.act && a.act.startsWith("fluxo-confirmar-");
    const nome = !confirmacao && feito && a.rotulo ? a.rotulo : a.nome;
    const ico = feito && !confirmacao ? "✔" : a.ico;
    const dataId = opts.id ? ` data-id="${esc(opts.id)}"` : "";
    const extras = bloqueio
      ? ` data-act="g-bloq" data-acao="${esc(a.act)}"${dataId} data-motivo="${esc(bloqueio)}" aria-disabled="true"`
      : ` data-act="${esc(a.act)}"${dataId}`;
    const classe = opts.estilo === "c02"
      ? ["btn", "contorno", feito ? "feito" : "", bloqueio ? "bloqueado" : ""].filter(Boolean).join(" ")
      : ["gb", opts.prim ? "prim" : "", feito ? "feito" : "", bloqueio ? "bloqueado" : ""].filter(Boolean).join(" ");
    return `<button type="button" class="${classe}" data-balao="${esc(a.balao)}"${extras}>` +
      `<span aria-hidden="true">${ico}</span>${esc(nome)}</button>`;
  }

  window.ComponentesAcoesVisitas = { botaoAcao };
})();
