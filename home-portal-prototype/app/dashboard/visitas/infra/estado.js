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
    maps: "", observacao: "",
    motivoRecusa: "Dia ocupado", textoRecusa: "", envPara: []
  };
  // C07 · Avaliar visita: rascunho próprio do comprador, separado do C01
  // (que é do comprador). As respostas são gravadas no pedido ao enviar.
  const formRelatorio = {
    notaImovel: "", gostou: [], naoGostou: [], interesse: "",
    preco: "", sugestaoPreco: "", decisor: "Sim", limpeza: "", objeto: ""
  };

  let erros = {};
  let perfil = window.PerfilVisitas.atual();

  window.FluxoApp = {
    formState,
    formRelatorio,
    // Campos 1 a 9 da C02: o corretor pode corrigir sem mexer no rascunho do C01.
    formStateVisita: null,
    formStateVisitaId: "",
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
        depois
      });
    }
  };

  // Campos editados = os da página de avaliação, do modal, da C02 ou do C01.
  const camposAtuais = () => {
    const modal = document.getElementById("modal");
    const modalAberto = modal && !modal.hidden;
    if (document.querySelector?.('form[data-forma="avaliar"]')) return formRelatorio;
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
  let caretAntes = null;
  const digitosAte = (valor, pos) => (valor.slice(0, pos).match(/\d/g) || []).length;
  document.addEventListener("beforeinput", ev => {
    const el = ev.target;
    if (!el?.dataset?.f) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    const pos = el.selectionStart ?? el.value.length;
    const tipo = ev.inputType || "";
    // Ao digitar, o caret deve ficar depois do novo algarismo (+1). No
    // backspace, o algarismo à esquerda foi removido: o caret recua uma
    // posição lógica (-1). No Delete ele fica onde estava (o removido era o
    // da direita, não afeta os dígitos à esquerda).
    const ajuste = /^insert/.test(tipo) ? 1 : tipo === "deleteContentBackward" ? -1 : 0;
    caretAntes = Math.max(0, digitosAte(el.value, pos) + ajuste);
  }, true);
  document.addEventListener("input", ev => {
    const el = ev.target;
    if (!el?.dataset?.f || caretAntes == null) return;
    const f = (window.ValidacaoVisitas?.CAMPOS_PEDIDO || []).find(x => x.id === el.dataset.f)
      || (window.ValidacaoVisitas?.CAMPOS_RELATORIO || []).find(x => x.id === el.dataset.f);
    if (!f || C.mascaraDe(f, formState) !== "data") return;
    // Percorre o valor já formatado e para logo após o enésimo dígito à
    // esquerda do caret original, ignorando as barras inseridas pela máscara.
    let visto = 0, pos = caretAntes === 0 ? 0 : el.value.length;
    for (let i = 0; i < el.value.length; i++) {
      if (/\d/.test(el.value[i]) && ++visto === caretAntes) { pos = i + 1; break; }
    }
    try { el.setSelectionRange(pos, pos); } catch (_) { /* texto sem suporte */ }
    caretAntes = null;
    // Confere enquanto digita (com debounce) e também ao sair do campo.
    agendarValidacaoData(el);
  });

  // Regras de data e horário em um só lugar: infra/validacao.js.
  const erroData = valor => window.ValidacaoVisitas.erroData(valor);
  const erroHoras = (dia, horas) => window.ValidacaoVisitas.erroHoras(dia, horas);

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
})();
