/* Love Sale · Visitas · estado do fio do protótipo.
   Só estado (rascunho C01/C02, cargo, visita corrente) e mensagens.
   Rotas em app.js; ações em acoes.js; páginas em paginas/*.js. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const FD = window.FluxoDados;

  const formState = {
    perfil: "Comprador",
    dia: "", hora: "", pessoas: "", acompanhantes: "", motivo: "", credito: "",
    venderAntes: "", maps: "", observacao: "", termo2: false,
    motivoRecusa: "Dia ocupado", textoRecusa: "", cancelamentoMotivo: "",
    envPara: [], notaImovel: "", gostou: [], naoGostou: [], interesse: "",
    preco: "", sugestaoPreco: "", decisor: "Sim", limpeza: "", objeto: ""
  };

  let erros = {};
  let perfil = window.PerfilVisitas.atual();
  let visitaAtual = "";

  window.FluxoApp = {
    formState,
    // Campos 1 a 9 da C02: o corretor pode corrigir sem mexer no rascunho do C01.
    formStateVisita: null,
    formStateVisitaId: "",
    get erros() { return erros; },
    set erros(v) { erros = v || {}; },
    get perfil() { return perfil; },
    set perfil(v) { perfil = v; },
    get visitaAtual() { return visitaAtual; },
    set visitaAtual(v) { visitaAtual = v; },

    mostrarMensagem(codigo, id, depois) {
      const r = id ? API.achar(id) : null;
      const dados = r ? API.dados(r) : {
        imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—",
        corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
        lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade,
        bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
        quartos: FD.IMOVEL.quartos, "dormitórios": FD.IMOVEL.quartos, compra: "financiado"
      };
      const m = FD.mensagem(codigo, dados);
      if (!m) return;
      const acoesV15 = codigo === "V15" && id ? {
        "Sim, tenho imóvel compatível na rede Love · vou enviar": { act: "fluxo-v15-enviar", id },
        "Sim, tenho imóvel compatível e irei cadastrar urgente na rede": { act: "fluxo-v15-cadastrar", id },
        "Não tenho esse tipo de imóvel": { act: "fluxo-v15-nao", id }
      } : {};
      // Mensagem padrão do kit: carta .lsm-carta, com título, traço, CTA,
      // assinatura e rodapé. O texto V já traz as variáveis preenchidas.
      LS.mensagem({
        titulo: "✅ " + m.titulo.replace(" (na tela)", ""),
        texto: m.texto,
        codigo,
        acoesHTML: Object.entries(acoesV15).map(([rotulo, a]) =>
          `<button type="button" class="btn contorno" data-act="${LS.esc(a.act)}" data-id="${LS.esc(a.id)}">${LS.esc(rotulo)}</button>`
        ).join(""),
        depois
      });
    }
  };

  // Campos editados = os do modal, os da C02 ou os do C01.
  const camposAtuais = () => {
    const modalAberto = !document.getElementById("modal")?.hidden;
    const rota = LS.rota();
    const emVisita = rota.startsWith("visita/") || rota.startsWith("proprietario/");
    return emVisita && formStateVisitaAtual() && !modalAberto ? window.FluxoApp.formStateVisita : formState;
  };
  function formStateVisitaAtual() { return window.FluxoApp.formStateVisita; }

  C.ligar(camposAtuais, (id, redesenhar) => {
    if (redesenhar) LS.render();
  });

  // O modal é HTML estático: espelhar a seleção nas chips após cada clique.
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.('#modal [data-act="chip"], #modal [data-act="chip-todas"]')) return;
    document.querySelectorAll("#modal .chips").forEach(grupo => {
      const chips = [...grupo.querySelectorAll(".chip[data-f]")];
      const id = chips[0]?.dataset.f;
      if (!id) return;
      const valor = formState[id];
      const on = Array.isArray(valor) ? valor : [valor];
      chips.forEach(b => b.classList.toggle("on", on.includes(b.dataset.v)));
    });
  });
})();
