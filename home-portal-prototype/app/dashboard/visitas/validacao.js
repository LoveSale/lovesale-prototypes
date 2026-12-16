/* Love Sale · Visita ao Imóvel · validações próprias (padrão lib/validation/<modulo>.js).
   Os campos comuns e a validação padrão vêm de LS.campos; aqui ficam as definições do módulo. */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const OPCOES_QUALIDADES = ["Localização", "Tamanho", "Acabamento", "Preço", "Condomínio", "Lazer"];
  const NOTAS = ["1", "2", "3", "4", "5"];

  const CAMPOS_PEDIDO = [
    {
      id: "dia", l: "Qual data pretende visitar?", tipo: "texto", mask: "data", req: true, ph: "dd/mm/aaaa",
      // Script v2 · sugestão C01: mostrar/aceitar só datas futuras.
      valida(v) {
        if (!LS.valido.data(v)) return "";
        const [d, m, a] = String(v).split("/").map(Number);
        const escolhida = new Date(a, m - 1, d);
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        return escolhida < hoje ? "Escolha uma data a partir de hoje." : "";
      }
    },
    { id: "hora", l: "Quais os horários disponíveis nesse dia?", tipo: "select", opcoes: FD.IMOVEL.horarios, req: true },
    { id: "pessoas", l: "Quantas pessoas irão na visita?", tipo: "texto", mask: "num", req: true, ph: "____" },
    { id: "acompanhantes", l: "Estarei visitando o imóvel com estas pessoas", tipo: "texto", req: false, ph: "nomes" },
    { id: "motivo", l: "O motivo da visitação", tipo: "chips", opcoes: ["Ver para comprar", "Ver para alugar", "Somente conhecer os imóveis no mercado"], req: true },
    { id: "credito", l: "Já tem seu crédito aprovado no banco?", tipo: "chips", opcoes: ["Sim, já enviei documentos e aprovei meu crédito", "Não, estou precisando fazer uma análise de crédito rápida", "Estou comprando à vista"], req: true },
    { id: "venderAntes", l: "Precisa vender algum imóvel antes de comprar o próximo?", tipo: "chips", opcoes: ["Sim", "Não"], req: true },
    { id: "maps", l: "Peço o envio do local pelo Google Maps", tipo: "bool", req: false },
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
    { id: "envPara", l: "Enviar para", tipo: "multi", opcoes: ["Comprador", "Líder", "Vendedor"], req: false },
    { id: "motivoRecusa", l: "Motivo", tipo: "chips", opcoes: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"] },
    { id: "textoRecusa", l: "Recusa", tipo: "area" },
    { id: "cancelamentoMotivo", l: "Cancelamento", tipo: "area" }
  ];

  C.definir(CAMPOS_PEDIDO.concat(CAMPOS_RELATORIO, EXTRAS));

  window.ValidacaoVisitas = {
    CAMPOS_PEDIDO,
    CAMPOS_RELATORIO,
    validar(d) { return C.validar(CAMPOS_PEDIDO, d); }
  };
})();
