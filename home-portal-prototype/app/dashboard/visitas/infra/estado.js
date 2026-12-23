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
    dia: dataPadrao, hora: [], pessoas: "", acompanhantes: "", motivo: "", credito: "",
    maps: "", observacao: "", envPara: []
  };
  // Rascunho próprio do formulário de cancelamento: nunca compartilha
  // respostas com o pedido (C01) nem entre pedidos diferentes.
  const formCancelamento = { motivoRecusa: "", textoRecusa: "" };
  // C07 · Avaliar visita: rascunho próprio do comprador, separado do C01
  // (que é do comprador). As respostas são gravadas no pedido ao enviar.
  const formRelatorio = {
    notaImovel: "", gostou: [], naoGostou: [], interesse: "",
    preco: "", sugestaoPreco: "", decisor: "Sim", limpeza: "", objeto: ""
  };

  let erros = {};
  let perfil = window.PerfilVisitas.atual();

  // Limpa os rascunhos para que voltar/novo pedido nunca reaproveite as
  // últimas respostas digitadas.
  function limparRascunhos() {
    Object.assign(formState, {
      dia: dataPadrao, hora: [], horaOutro: "", pessoas: "", acompanhantes: "",
      motivo: "", credito: "", maps: "", observacao: "", envPara: []
    });
    Object.assign(formCancelamento, { motivoRecusa: "", textoRecusa: "" });
    Object.assign(formRelatorio, {
      notaImovel: "", gostou: [], naoGostou: [], interesse: "",
      preco: "", sugestaoPreco: "", decisor: "Sim", limpeza: "", objeto: ""
    });
    erros = {};
    window.FluxoApp.formStateVisita = null;
    window.FluxoApp.formStateVisitaId = "";
  }

  window.FluxoApp = {
    formState,
    formCancelamento,
    formRelatorio,
    limparRascunhos,
    // Campos 1 a 9 da C02: o corretor pode corrigir sem mexer no rascunho do C01.
    formStateVisita: null,
    formStateVisitaId: "",
    // Busca em tempo real do grid de pedidos (enquanto digita).
    buscaPedidos: "",
    get erros() { return erros; },
    set erros(v) { erros = v || {}; },
    get perfil() { return perfil; },
    set perfil(v) { perfil = v; },

    mostrarMensagem(codigo, id, depois, extras) {
      const r = id ? API.achar(id) : null;
      const dados = Object.assign({}, r ? API.dados(r) : FD.dadosPadrao(), extras || {});
      const m = FD.mensagem(codigo, dados);
      if (!m) return;
      // Mensagem padrão do kit: carta .lsm-carta, com título, traço, CTA,
      // assinatura e rodapé. O texto V já traz as variáveis preenchidas.
      LS.mensagem({
        titulo: "✅ " + m.titulo.replace(" (na tela)", ""),
        texto: extras?.texto || m.texto,
        codigo,
        botao: extras?.botao || "Ok, entendi",
        depois
      });
    }
  };

  // Campos editados = os da página de avaliação, do modal, da C02 ou do C01.
  const camposAtuais = () => {
    const modal = document.getElementById("modal");
    const modalAberto = modal && !modal.hidden;
    if (document.querySelector?.('form[data-forma="avaliar"]')) return formRelatorio;
    if (document.querySelector?.('form[data-forma="cancelamento"]')) return formCancelamento;
    const rota = LS.rota();
    const emVisita = rota.startsWith("visita/") || rota.startsWith("proprietario/");
    return emVisita && formStateVisitaAtual() && !modalAberto ? window.FluxoApp.formStateVisita : formState;
  };
  function formStateVisitaAtual() { return window.FluxoApp.formStateVisita; }

  C.ligar(camposAtuais, (_id, redesenhar) => {
    if (redesenhar) LS.render();
  });

  // O kit aplica a máscara com `el.value = novo` (ls-campos.js:489), o que joga
  // o ponteiro de edição para o fim do campo. No campo de data, ao editar no
  // meio de "dd/mm/aaaa", a barra inserida faz o caret saltar para o final.
  // Guardamos em `beforeinput` a posição do caret e quantos algarismos havia à
  // sua esquerda; depois da formatação, recolocamos o caret depois desse mesmo
  // algarismo. Assim a edição no meio continua no meio, e a digitação no fim
  // continua no fim — inclusive quando o valor já vem preenchido (data padrão).
  const R = window.RegrasVisitas;
  let caretAntes = null;
  document.addEventListener("beforeinput", ev => {
    const el = ev.target;
    if (!el?.dataset?.f) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    const pos = el.selectionStart ?? el.value.length;
    caretAntes = Math.max(0, R.digitosAte(el.value, pos) + R.ajusteCaret(ev.inputType));
  }, true);
  document.addEventListener("input", ev => {
    const el = ev.target;
    if (!el?.dataset?.f || caretAntes == null) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    R.definirCaret(el, R.posAposDigito(el.value, caretAntes));
    caretAntes = null;
    agendarValidacaoData(el);
  });

  // Regras de data e horário: infra/regras.js (via validacao.js).
  const erroData = valor => R.erroData(valor);
  const erroHoras = (dia, horas) => R.erroHoras(dia, horas);

  // Feedback imediato dos horários no C01: ao selecionar uma chip ou mudar a
  // data, mostra no próprio campo se algum horário de hoje já passou.
  function validarHorasNoForm() {
    const el = document.querySelector('form[data-forma="pedido"] [data-f="hora"]');
    if (!el) return;
    const msg = erroHoras(formState.dia, formState.hora);
    const campo = el.closest(".campo");
    let erroEl = campo?.querySelector(".erro");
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

  // Mostra/limpa o erro no próprio campo, sem depender do ENVIAR PEDIDO.
  function validarData(el) {
    const msg = erroData(el.value);
    const campo = el.closest(".campo");
    let erroEl = campo?.querySelector(".erro");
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
    validarHorasNoForm();
    return msg;
  }

  // Debounce: quando a pessoa para de digitar, valida. O timer é cancelado se
  // ela continuar digitando ou se o campo perder o foco (que valida na hora).
  let timerData = null;
  const camposData = () => (window.ValidacaoVisitas?.CAMPOS_PEDIDO || [])
    .concat(window.ValidacaoVisitas?.CAMPOS_RELATORIO || [])
    .filter(f => C.mascaraDe(f, formState) === "data");
  const ehData = el => !!el?.dataset?.f && camposData().some(f => f.id === el.dataset.f);
  function agendarValidacaoData(el) {
    if (timerData) clearTimeout(timerData);
    timerData = setTimeout(() => { timerData = null; validarData(el); }, 400);
  }
  document.addEventListener("focusout", ev => {
    const el = ev.target;
    if (!ehData(el)) return;
    if (timerData) { clearTimeout(timerData); timerData = null; }
    validarData(el);
  });

  document.addEventListener("click", ev => {
    const chip = ev.target.closest?.('form[data-forma="pedido"] [data-act="chip"][data-f="hora"], form[data-forma="pedido"] [data-act="chip-todas"][data-f="hora"]');
    if (chip) validarHorasNoForm();
  });

  // O kit grava a escolha em camposAtuais() mas não redesenha o modal nem as
  // chips da página (formulário de avaliação), então espelhamos a seleção após
  // cada clique. Usar camposAtuais() cobre todos os formulários e modais.
  document.addEventListener("click", ev => {
    const alvo = ev.target.closest?.('[data-act="chip"], [data-act="chip-todas"]');
    if (!alvo) return;
    const raiz = alvo.closest("#modal") || alvo.closest("form") || document;
    const dados = camposAtuais();
    raiz.querySelectorAll(".chips").forEach(grupo => {
      const chips = [...grupo.querySelectorAll(".chip[data-f]")];
      const id = chips[0]?.dataset.f;
      if (!id) return;
      const valor = dados[id];
      const on = Array.isArray(valor) ? valor : [valor];
      chips.forEach(b => b.classList.toggle("on", on.includes(b.dataset.v)));
    });
  });

  // Busca em tempo real no grid de pedidos: filtra a cada tecla digitada,
  // redesenhando sem perder o foco nem o caret do campo.
  LS.adm?.ligarBusca?.(v => {
    if (LS.app.tela()?.id !== "pedidos") return;
    window.FluxoApp.buscaPedidos = v;
    const pos = document.activeElement?.selectionStart;
    LS.render();
    const campo = document.querySelector("[data-gbusca]");
    if (campo) {
      campo.focus();
      if (typeof pos === "number") campo.setSelectionRange(pos, pos);
    }
  });
})();
