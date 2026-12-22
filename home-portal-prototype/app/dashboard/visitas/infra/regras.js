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

  // Máscara hh:mm do campo "Outro horário" (o kit não tem máscara de hora).
  function mascaraHora(v) {
    const x = String(v ?? "").replace(/\D/g, "").slice(0, 4);
    return x.length > 2 ? x.slice(0, 2) + ":" + x.slice(2) : x;
  }

  // Um horário é passado quando a data é hoje e ele é <= ao horário atual.
  function horarioPassado(dia, hhmm) {
    if (!ehHora(hhmm)) return false;
    const [d, m, a] = String(dia).split("/").map(Number);
    if (new Date(a, m - 1, d).toDateString() !== new Date().toDateString()) return false;
    const agora = new Date();
    return emMinutos(hhmm) <= agora.getHours() * 60 + agora.getMinutes();
  }

  // Horários do pedido (multi, até 3): "Outro" não tem hora fixa e é validado
  // à parte em erroHoraLivre; os demais não podem ser passados hoje.
  function erroHoras(dia, horas) {
    if (erroData(dia) || !Array.isArray(horas) || !horas.length) return "";
    const passados = horas.filter(h => ehHora(h) && horarioPassado(dia, h));
    return passados.length
      ? "Horários anteriores ao atual não estão disponíveis hoje: " + passados.join(", ") + "."
      : "";
  }

  function erroHoraLivre(v, d) {
    if (!ehHora(v)) return "Informe o horário no formato hh:mm.";
    return horarioPassado(d.dia, v)
      ? "Horário anterior ao atual não está disponível hoje: " + v + "."
      : "";
  }

  // Avaliação liberada só depois da data/hora da visita (último horário).
  // Se só "Outro" foi marcado, usa o fim do dia como referência.
  function visitaAindaNaoAconteceu(r) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(String(r.dia || ""))) return "Data da visita inválida.";
    const [d, m, a] = String(r.dia).split("/").map(Number);
    const data = new Date(a, m - 1, d);
    if (data.getFullYear() !== a || data.getMonth() !== m - 1 || data.getDate() !== d)
      return "Data da visita inexistente.";
    const horas = (Array.isArray(r.hora) ? r.hora : [r.hora]).filter(ehHora).sort();
    const ultima = horas.pop() || "23:59";
    const fim = new Date(a, m - 1, d, ...ultima.split(":").map(Number));
    return fim > new Date()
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
    HOJE, emMinutos, ehHora, erroData, mascaraHora, horarioPassado,
    erroHoras, erroHoraLivre, visitaAindaNaoAconteceu,
    ajusteCaret, digitosAte, posAposDigito, definirCaret
  };
})();
