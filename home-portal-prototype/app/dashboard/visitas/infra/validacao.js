/* Love Sale · Visita ao Imóvel · validações próprias (padrão lib/validation/<modulo>.js).
   Os campos comuns e a validação padrão vêm de LS.campos; aqui ficam as definições do módulo. */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const OPCOES = window.MapsVisitas.opcoes;
  const OPCOES_QUALIDADES = ["Localização", "Tamanho", "Acabamento", "Preço", "Condomínio", "Lazer"];
  const NOTAS = ["1", "2", "3", "4", "5"];

  // Data da visita: a partir de hoje (passadas são inválidas).
  function erroData(v) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(String(v || ""))) return "";
    const [d, m, a] = String(v).split("/").map(Number);
    const escolhida = new Date(a, m - 1, d);
    if (escolhida.getFullYear() !== a || escolhida.getMonth() !== m - 1 || escolhida.getDate() !== d)
      return "Data inexistente.";
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return escolhida < hoje ? "Escolha uma data a partir de hoje." : "";
  }

  // Quando a visita é hoje, os horários não podem ser anteriores ao atual.
  function erroHoras(dia, horas) {
    if (erroData(dia) || !Array.isArray(horas) || !horas.length) return "";
    const [d, m, a] = String(dia).split("/").map(Number);
    const hoje = new Date();
    if (new Date(a, m - 1, d).toDateString() !== hoje.toDateString()) return "";
    const agora = hoje.getHours() * 60 + hoje.getMinutes();
    const passados = horas.filter(h => {
      const [hh, mm] = String(h).split(":").map(Number);
      return hh * 60 + mm <= agora;
    });
    return passados.length
      ? "Horários anteriores ao atual não estão disponíveis hoje: " + passados.join(", ") + "."
      : "";
  }

  const CAMPOS_PEDIDO = [
    {
      id: "dia", l: "Qual data pretende visitar?", tipo: "texto", mask: "data", req: true, ph: "dd/mm/aaaa",
      // Aceita hoje e datas futuras.
      valida: erroData
    },
    {
      id: "hora", l: "Quais os horários disponíveis nesse dia?", tipo: "multi", opcoes: FD.IMOVEL.horarios, max: 3, req: true,
      valida(v, d) { return erroHoras(d.dia, v); }
    },
    { id: "pessoas", l: "Quantas pessoas irão na visita?", tipo: "texto", mask: "num", req: true, ph: "____" },
    { id: "acompanhantes", l: "Estarei visitando o imóvel com estas pessoas", tipo: "texto", req: false, ph: "nomes" },
    { id: "motivo", l: "O motivo da visitação", tipo: "chips", opcoes: OPCOES.motivos, req: true },
    { id: "credito", l: "Já tem seu crédito aprovado no banco?", tipo: "chips", opcoes: OPCOES.credito, req: true },
    { id: "maps", l: "Gostaria de receber o local no maps?", tipo: "bool", req: false },
    { id: "observacao", l: "Observação (5 linhas)", tipo: "area", linhas: 5, req: false }
  ];

  const CAMPOS_RELATORIO = [
    { id: "notaImovel", l: "23. Nota do imóvel", tipo: "chips", opcoes: NOTAS, req: true },
    { id: "gostou", l: "24. O que mais gostou", tipo: "multi", opcoes: OPCOES_QUALIDADES },
    { id: "naoGostou", l: "25. O que não gostou", tipo: "multi", opcoes: OPCOES_QUALIDADES },
    { id: "interesse", l: "26. Interesse agora", tipo: "chips", opcoes: ["fazer proposta", "visitar de novo", "ver outros parecidos", "não tenho interesse nesse imóvel"], req: true },
    { id: "preco", l: "27. O preço está", tipo: "chips", opcoes: ["abaixo do mercado", "justo para o mercado", "acima do mercado"], req: true },
    { id: "sugestaoPreco", l: "28. Sugestão do corretor para o preço", tipo: "area", linhas: 2 },
    { id: "decisor", l: "29. A pessoa que decide esteve na visita?", tipo: "bool", req: true },
    { id: "limpeza", l: "30. Limpeza e boa aparência", tipo: "chips", opcoes: NOTAS, req: true },
    { id: "objeto", l: "31. Objeto quebrado para comunicar", tipo: "area", linhas: 2 }
  ];

  const EXTRAS = [
    { id: "envPara", l: "Enviar para", tipo: "multi", opcoes: OPCOES.destinatarios, req: false },
    { id: "motivoRecusa", l: "Motivo", tipo: "chips", opcoes: OPCOES.recusa },
    { id: "textoRecusa", l: "Recusa", tipo: "area" }
  ];

  C.definir(CAMPOS_PEDIDO.concat(CAMPOS_RELATORIO, EXTRAS));

  window.ValidacaoVisitas = {
    CAMPOS_PEDIDO,
    CAMPOS_RELATORIO,
    EXTRAS,
    erroData,
    erroHoras,
    validar(d) { return C.validar(CAMPOS_PEDIDO, d); }
  };
})();
