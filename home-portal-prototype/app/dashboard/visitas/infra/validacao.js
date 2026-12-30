/* Love Sale · Visita ao Imóvel · validações próprias (padrão lib/validation/<modulo>.js).
   Os campos comuns e a validação padrão vêm de LS.campos; aqui ficam as definições do módulo. */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const OPCOES = window.MapsVisitas.opcoes;
  const OPCOES_QUALIDADES = ["Localização", "Tamanho", "Acabamento", "Iluminação", "Ventilação", "Condomínio", "Lazer", "Segurança", "Preço"];
  const NOTAS = ["1", "2", "3", "4", "5"];

  // Regras de data, horário e caret ficam em infra/regras.js (fonte única).
  const R = window.RegrasVisitas;
  const { erroData, erroHoras, visitaAindaNaoAconteceu, normalizarHorarios } = R;

  const CAMPOS_PEDIDO = [
    {
      id: "dia", l: "Qual data pretende visitar?", tipo: "texto", mask: "data", req: true, ph: "dd/mm/aaaa",
      // Aceita hoje e datas futuras.
      valida: erroData
    },
    {
      id: "hora", l: "Quais os horários disponíveis nesse dia?", tipo: "multi", opcoes: FD.IMOVEL.horarios, max: 3, req: true,
      // Usa d (rascunho passado pelo kit) em vez de estado global: funciona
      // no C01 e na C02 e aceita horaOutros sozinho. O erro de "Outros" sem
      // horário livre fica em horaOutros (validar), evitando aviso duplicado.
      valida(v, d) {
        const msg = erroHoras(d.dia, v, d);
        return msg === "Informe o outro horário desejado." ? "" : msg;
      }
    },
    { id: "horaOutros", l: "Qual outro horário?", tipo: "texto", req: false, ph: "ex.: 17:30" },
    { id: "pessoas", l: "Quantas pessoas irão na visita?", tipo: "texto", mask: "num", req: true, ph: "____" },
    { id: "acompanhantes", l: "Estarei visitando o imóvel com estas pessoas", tipo: "texto", req: false, ph: "nomes" },
    { id: "motivo", l: "O motivo da visitação", tipo: "chips", opcoes: OPCOES.motivos, req: true },
    { id: "credito", l: "Já tem seu crédito aprovado no banco?", tipo: "chips", opcoes: OPCOES.credito, req: true },
    { id: "maps", l: "Gostaria de receber o local no maps?", tipo: "bool", req: false },
    { id: "observacao", l: "Observação (5 linhas)", tipo: "area", linhas: 5, req: false }
  ];

  // Ordem do formulário de avaliação: perguntas sobre a visita e o comprador,
  // preço, as duas notas do corretor e, no final, os campos de texto livre.
  const CAMPOS_RELATORIO = [
    { id: "preco", l: "De acordo com o corretor, o preço está:", tipo: "chips",
      opcoes: ["Abaixo do mercado", "Justo para o mercado", "Acima do mercado"], req: true },
    { id: "gostou", l: "O que o comprador mais gostou no imóvel?", tipo: "multi", opcoes: OPCOES_QUALIDADES },
    { id: "naoGostou", l: "O que o comprador não gostou no imóvel?", tipo: "multi", opcoes: OPCOES_QUALIDADES },
    { id: "interesse", l: "O que o comprador se interessou, após a visita?", tipo: "multi",
      opcoes: ["Fazer proposta", "Visitar de novo", "Ver outros imóveis parecidos", "Sem interesse neste imóvel"], req: true },
    { id: "decisor", l: "O comprador esteve na visita?", tipo: "bool", req: true },
    { id: "notaImovel", l: "Qual a nota final do imóvel, para o corretor?", tipo: "chips", opcoes: NOTAS, req: true },
    { id: "limpeza", l: "Qual a nota final para aparência, para o corretor?", tipo: "chips", opcoes: NOTAS, req: true },
    // Campos de texto livre sempre no final.
    { id: "sugestaoPreco", l: "Sugestão de valor e observações referente ao preço do corretor:", tipo: "area", linhas: 3 },
    { id: "objeto", l: "Objeto quebrado ou pendência para comunicar:", tipo: "area", linhas: 3 }
  ];

  const EXTRAS = [
    { id: "envPara", l: "Enviar para", tipo: "multi", opcoes: OPCOES.destinatarios, req: false },
    { id: "motivoRecusa", l: "Motivo", tipo: "chips", opcoes: OPCOES.cancelamento },
    { id: "textoRecusa", l: "Cancelamento", tipo: "area" }
  ];

  C.definir(CAMPOS_PEDIDO.concat(CAMPOS_RELATORIO, EXTRAS));

  window.ValidacaoVisitas = {
    CAMPOS_PEDIDO,
    CAMPOS_RELATORIO,
    EXTRAS,
    erroData,
    erroHoras,
    normalizarHorarios,
    visitaAindaNaoAconteceu,
    validar(d) {
      const erros = C.validar(CAMPOS_PEDIDO, d);
      const hora = normalizarHorarios(d);
      // "Outros" sem horário livre é erro do campo horaOutros, não uma exceção.
      if (hora === null) {
        delete erros.hora;
        erros.horaOutros = "Informe o outro horário desejado.";
      } else if (hora && hora.length && erros.hora === "Escolha uma opção.") {
        // horaOutros sozinho já satisfaz o campo de horários.
        delete erros.hora;
      }
      return erros;
    },
    // Trava: "o que mais gostou" e "o que não gostou" não podem repetir opções.
    validarRelatorio(d) {
      const gostou = Array.isArray(d.gostou) ? d.gostou : [];
      const naoGostou = Array.isArray(d.naoGostou) ? d.naoGostou : [];
      const repetidos = gostou.filter(x => naoGostou.includes(x));
      return repetidos.length
        ? "Não é possível marcar a mesma opção em \"O que o comprador mais gostou\" e \"O que o comprador não gostou\": " + repetidos.join(", ") + "."
        : "";
    }
  };
})();
