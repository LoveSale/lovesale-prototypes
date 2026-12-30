/* Love Sale · Visitas · regrinhas do módulo em um só lugar.
   Funções puras de data, horário e posição do caret. Carregado antes de
   validacao.js, estado.js e api.js. */
(() => {
  "use strict";

  const HOJE = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const emMinutos = hhmm => {
    const [hh, mm] = String(hhmm).split(":").map(Number);
    return hh * 60 + mm;
  };
  const ehHora = v => /^\d{2}:\d{2}$/.test(String(v || "")) &&
    Number(String(v).slice(0, 2)) <= 23 && Number(String(v).slice(3, 5)) <= 59;

  // Data: hoje e futuras; passadas e inexistentes são inválidas.
  function erroData(v) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(String(v || ""))) return "";
    const [d, m, a] = String(v).split("/").map(Number);
    const escolhida = new Date(a, m - 1, d);
    if (escolhida.getFullYear() !== a || escolhida.getMonth() !== m - 1 || escolhida.getDate() !== d)
      return "Data inexistente.";
    return escolhida < HOJE() ? "Escolha uma data a partir de hoje." : "";
  }

  // Um horário é passado quando a data é hoje e ele é <= ao horário atual.
  function horarioPassado(dia, hhmm) {
    if (!ehHora(hhmm)) return false;
    const [d, m, a] = String(dia).split("/").map(Number);
    if (new Date(a, m - 1, d).toDateString() !== new Date().toDateString()) return false;
    const agora = AGORA();
    return emMinutos(hhmm) <= agora.getHours() * 60 + agora.getMinutes();
  }

  // Normaliza os horários do pedido: "Outros" vira o horário livre digitado
  // em horaOutros, que também é aceito sozinho. Devolve null quando "Outros"
  // foi marcado sem texto livre, ou [] quando não há horário algum.
  // Fonte única para validacao.js e api.js.
  function normalizarHorarios(d) {
    const lista = Array.isArray(d.hora) ? d.hora.slice() : (d.hora ? [d.hora] : []);
    const livre = String(d.horaOutros || "").trim();
    if (lista.includes("Outros")) {
      const i = lista.indexOf("Outros");
      if (!livre) return null;
      lista.splice(i, 1, livre);
    } else if (livre && !lista.length) {
      lista.push(livre);
    }
    return lista.filter(Boolean);
  }

  // Agora consultável (permite simular o relógio do protótipo nos testes).
  const AGORA = () => new Date(Date.now());

  // Horários do pedido (multi, até 3): não podem ser passados hoje.
  // Recebe o rascunho inteiro (d) para conferir "Outros" e horaOutros.
  function erroHoras(dia, horas, d) {
    const dados = d && typeof d === "object" ? d : { hora: horas };
    const normalizados = normalizarHorarios(dados);
    if (normalizados === null) return "Informe o outro horário desejado.";
    if (erroData(dia) || !normalizados.length) return "";
    const passados = normalizados.filter(h => ehHora(h) && horarioPassado(dia, h));
    return passados.length
      ? "Horários anteriores ao atual não estão disponíveis hoje: " + passados.join(", ") + "."
      : "";
  }

  // Trava da avaliação: só depois de confirmada E realizada (status 3) e
  // depois da data/hora da visita (último horário).
  function visitaAindaNaoAconteceu(r) {
    if (r.status === 4) return "Este pedido foi cancelado e não pode ser avaliado.";
    if (r.status === 5) return "Esta visita foi cancelada e não pode ser avaliada.";
    if (r.status < 3) return "Uma visita só pode ser avaliada depois de ser confirmada e realizada.";
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(String(r.dia || ""))) return "Data da visita inválida.";
    const [d, m, a] = String(r.dia).split("/").map(Number);
    const data = new Date(a, m - 1, d);
    if (data.getFullYear() !== a || data.getMonth() !== m - 1 || data.getDate() !== d)
      return "Data da visita inexistente.";
    const horas = (Array.isArray(r.hora) ? r.hora : [r.hora]).filter(ehHora).sort();
    const ultima = horas.pop() || "23:59";
    const fim = new Date(a, m - 1, d, ...ultima.split(":").map(Number));
    return fim > AGORA()
      ? "A visita ainda não aconteceu; a avaliação será liberada após " + r.dia + " às " + ultima + "."
      : "";
  }

  // ---------- regras do caret ao aplicar máscara ----------
  // Inserção: +1; Backspace: -1 (posição - 1); Delete: 0.
  const ajusteCaret = inputType => {
    const tipo = String(inputType || "");
    return /^insert/.test(tipo) ? 1 : tipo === "deleteContentBackward" ? -1 : 0;
  };
  const digitosAte = (valor, pos) => (valor.slice(0, pos).match(/\d/g) || []).length;
  // Reposiciona após o enésimo dígito à esquerda do caret original.
  const posAposDigito = (valor, n) => {
    if (n === 0) return 0;
    let visto = 0;
    for (let i = 0; i < valor.length; i++) {
      if (/\d/.test(valor[i]) && ++visto === n) return i + 1;
    }
    return valor.length;
  };
  const definirCaret = (el, pos) => {
    try { el.setSelectionRange(pos, pos); } catch (_) { /* texto sem suporte */ }
  };

  window.RegrasVisitas = {
    HOJE, AGORA, emMinutos, ehHora, erroData, horarioPassado, normalizarHorarios,
    erroHoras, visitaAindaNaoAconteceu,
    ajusteCaret, digitosAte, posAposDigito, definirCaret
  };
})();
