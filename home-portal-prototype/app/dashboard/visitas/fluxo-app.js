/* Love Sale · Visitas · estado do fio do protótipo.
   Só estado (rascunho C01/C02, cargo, visita corrente) e mensagens.
   Rotas em app.js; ações em acoes.js; páginas em paginas/*.js. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const FD = window.FluxoDados;

  // Valor padrão do campo de data: o próximo dia (amanhã), já no padrão
  // dd/mm/aaaa usado pela máscara do kit. Evita que o formulário abra com uma
  // data passada e dá ao comprador um ponto de partida válido.
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  const dataPadrao = [amanha.getDate(), amanha.getMonth() + 1, amanha.getFullYear()]
    .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, "0")).join("/");

  const formState = {
    perfil: "Comprador",
    dia: dataPadrao, hora: [], pessoas: "", acompanhantes: "", motivo: "", credito: "",
    maps: "", observacao: "", termo2: false,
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
      // Mensagem padrão do kit: carta .lsm-carta, com título, traço, CTA,
      // assinatura e rodapé. O texto V já traz as variáveis preenchidas.
      LS.mensagem({
        titulo: "✅ " + m.titulo.replace(" (na tela)", ""),
        texto: m.texto,
        codigo,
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

  // O kit aplica a máscara com `el.value = novo` (ls-campos.js), o que joga o
  // ponteiro de edição para o fim. No campo de data isso é visível: ao digitar
  // "0102", a barra inserida faz o caret saltar. Guardamos em `beforeinput`
  // quantos algarismos havia antes e, depois da formatação, repositionamos o
  // caret logo após o último algarismo digitado (o padrão de preservação de
  // foco que o próprio kit usa em ls-todas-mensagens.js:288).
  let caretAntes = null;
  document.addEventListener("beforeinput", ev => {
    const el = ev.target;
    if (!el?.dataset?.f) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    caretAntes = (el.value.match(/\d/g) || []).length;
  }, true);
  document.addEventListener("input", ev => {
    const el = ev.target;
    if (!el?.dataset?.f || caretAntes == null) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    const digits = (el.value.match(/\d/g) || []).length;
    // Reposiciona após o último algarismo: percorre o valor já formatado e
    // para no enésimo dígito, ignorando as barras inseridas pela máscara.
    let visto = 0, pos = el.value.length;
    for (let i = 0; i < el.value.length; i++) {
      if (/\d/.test(el.value[i]) && ++visto === digits) { pos = i + 1; break; }
    }
    try { el.setSelectionRange(pos, pos); } catch (_) { /* texto sem suporte */ }
    caretAntes = null;
    validarDataEnquantoDigita(el, f);
  });

  // Data passada: mostra o erro no próprio campo enquanto o usuário digita,
  // sem esperar o ENVIAR PEDIDO. Só atua quando a data está completa (8 algarismos).
  function validarDataEnquantoDigita(el, f) {
    const valor = el.value;
    const campo = el.closest(".campo");
    let erroEl = campo?.querySelector(".erro");
    let msg = "";
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
      const [d, m, a] = valor.split("/").map(Number);
      const escolhida = new Date(a, m - 1, d);
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      if (escolhida < hoje || escolhida.getMonth() !== m - 1 || escolhida.getDate() !== d)
        msg = "Escolha uma data a partir de hoje.";
    }
    if (msg) {
      if (!erroEl) {
        erroEl = document.createElement("div");
        erroEl.className = "erro";
        campo?.appendChild(erroEl);
      }
      erroEl.textContent = msg;
      el.classList.add("err");
    } else if (erroEl) {
      erroEl.remove();
      el.classList.remove("err");
    }
  }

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
