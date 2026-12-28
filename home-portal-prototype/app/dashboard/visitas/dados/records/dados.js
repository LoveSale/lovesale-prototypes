/* Love Sale · Módulo de Visita ao Imóvel — dados padronizados (script v2 + fluxo v9).
   Fonte: tmp/MÓDULO DE VISITA AO IMÓVEL – SCRIPT PADRÃO LOVE SALE (v2) (1).pdf
          tmp/FLUXO DO MÓDULO DE VISITA AO IMÓVEL – PADRÃO LOVE SALE (v9).pdf
   Somente dados e funções puras: nenhum CSS, nenhum DOM. */
(() => {
  "use strict";

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const preencher = (texto, dados) =>
    String(texto || "").replace(/\[([a-z_áéíóúâêôãõç]+)\]/g, (_, chave) => (dados[chave] != null ? dados[chave] : "____"));

  // Status e opções vêm de records/maps.js, carregado antes deste arquivo.
  const MAPS = window.MapsVisitas;
  // Data dos exemplos derivada do map (data de teste + deslocamento em dias).
  const diaTeste = (offset = 0) => {
    const [d, m, a] = String(MAPS.dataTeste).split("/").map(Number);
    return new Date(a, m - 1, d + offset).toLocaleDateString("pt-BR");
  };
  const STATUS = MAPS.STATUS;
  const status = (n) => STATUS.find((s) => s.n === n) || STATUS[0];

  // Imóvel de exemplo, usado na ficha e nos pedidos (dados fictícios).
  const IMOVEL = {
    codigo: "IM-0345",
    titulo: "Loja térrea (de rua) · Av. Ana Costa, 210 · Gonzaga · Santos / SP",
    endereco: "Av. Ana Costa, 210 · Gonzaga · Santos / SP",
    bairro: "Gonzaga",
    cidade: "Santos",
    quartos: 2,
    preco: 850000,
    horarios: MAPS.opcoes.horarios,
    maps: "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent("Av. Ana Costa, 210 · Gonzaga · Santos / SP"),
    corretor: "Mariana Alves Ribeiro",
    corretorCodigo: "CRT-0001",
    proprietario: "Roberto Nogueira",
    proprietarioCodigo: "PR-01",
    lider: "Carlos Prado · LID-0001"
  };

  // Regra 12: imóveis similares = mesmos quartos, mesma cidade, preço ±20%.
  const IMOVEIS_REDE = [
    { codigo: "IM-0346", quartos: 2, cidade: "Santos", preco: 820000 },
    { codigo: "IM-0347", quartos: 2, cidade: "Santos", preco: 960000 },
    { codigo: "IM-0351", quartos: 2, cidade: "Santos", preco: 1010000 },
    { codigo: "IM-0352", quartos: 2, cidade: "Santos", preco: 700000 },
    { codigo: "IM-0360", quartos: 3, cidade: "Santos", preco: 850000 },
    { codigo: "IM-0380", quartos: 2, cidade: "São Vicente", preco: 800000 }
  ];
  const similares = () => IMOVEIS_REDE
    .filter(i => i.quartos === IMOVEL.quartos && i.cidade === IMOVEL.cidade &&
      i.preco >= IMOVEL.preco * 0.8 && i.preco <= IMOVEL.preco * 1.2)
    .sort((a, b) => Math.abs(a.preco - IMOVEL.preco) - Math.abs(b.preco - IMOVEL.preco))
    .map(i => i.codigo + " · R$ " + i.preco.toLocaleString("pt-BR"));

  // Mensagens do padrão usadas no protótipo. Variáveis entre [colchetes] são
  // trocadas pelo dado real. Catalogadas em LS.mensagensPadrao (módulo 'visitas')
  // para receberem número oficial e ficarem editáveis em Mensagens ADM Interno.
  const MENSAGENS = LS.mensagensPadrao.catalogar("visitas", {
    V01: { quando: "Ao enviar o pedido de visita", titulo: "PEDIDO DE VISITA ENVIADO (na tela)", para: "Usuário que pediu a visita", texto: "Seu pedido para visita foi enviado ao seu corretor. Favor aguardar mensagem de confirmação.\nAtt. Equipe Love Sale." },
    V02: { quando: "Quando um pedido novo chega ao corretor e ao proprietário", titulo: "NOVO PEDIDO DE VISITA", para: "Corretor captador · Proprietário · Líder de vendas · ADM Love Sale", texto: "Você recebeu um novo pedido de visita.\nImóvel: [imovel] · Dia: [dia] · Hora: [hora]\nAbra o grid de visitas para operar." },
    V03: { quando: "Quando o local do imóvel é enviado pelo Maps", titulo: "LOCALIZAÇÃO DO IMÓVEL (Maps)", para: "Os marcados em Enviar para", texto: "Segue o local do imóvel para visitação.\nImóvel: [imovel]\nDia: [dia]\nHora: [hora]\n📍 [maps]" },
    V04: { quando: "Ao enviar o link de análise rápida de crédito", titulo: "ANÁLISE RÁPIDA DE CRÉDITO", para: "Comprador", texto: "Prezado comprador, Sr(a). [comprador].\nPara evitar perda de tempo na visitação, é necessário fazer a sua análise rápida de crédito.\nFavor responder às perguntas e saberemos se você possui algum impedimento de crédito que não conheça.\nIsso auxilia o corretor na seleção de imóveis e a ajudá-lo com qualquer impedimento que tenha na aquisição do crédito imobiliário.\nSegue o link da análise rápida: [link]\nCorretor: [corretor]" },
    V05: { quando: "Lembrete quando a análise rápida ainda não foi feita", titulo: "LEMBRETE · ANÁLISE DE CRÉDITO NÃO FEITA", para: "Comprador", texto: "Verificamos que sua análise rápida de crédito ainda não foi feita. Estou enviando um link para saber se teremos impedimentos de crédito ou não.\nLink: [link]" },
    V07: { quando: "Ao cancelar um pedido pendente", titulo: "CANCELAMENTO DO PEDIDO", para: "Proprietário (tela) → grid do corretor", texto: "Favor explicar o cancelamento (3 linhas):\nCancelamento registrado.\nMotivo: [motivo]" },
    V08: { quando: "Quando o proprietário aprova a visita", titulo: "VISITA APROVADA PELO PROPRIETÁRIO", para: "Corretor captador", texto: "O proprietário confirmou o dia da visita.\nDia: [dia] · Hora: [hora]\nAperte CONFIRMADO na sua área de serviço." },
    V09: { quando: "Quando corretor e proprietário confirmam ou a visita é realizada", titulo: "VISITA CONFIRMADA", para: "ADM · Líder · Corretor · Comprador · Vendedor", texto: "A visita foi confirmada pelo corretor.\nDia: [dia]\nHora: [hora]\nComprador: [comprador]\nNossa rede irá lembrá-los 2 horas antes da visita.\nAtt. Equipe Love Sale." },
    V11: { quando: "Ao cancelar uma visita confirmada", titulo: "CANCELAMENTO DA VISITA", para: "Líder de vendas · Comprador · Proprietário", texto: "Cancelamento da visita.\nImóvel: [imovel]\nComprador: [comprador]\nMotivo do cancelamento: [motivo]" },
    V12: { quando: "Ao enviar o relatório da visita", titulo: "RELATÓRIO ENVIADO (na tela)", para: "Corretor (na tela) · Líder · Vendedor · ADM", texto: "Esse relatório será enviado para o líder de vendas, o vendedor e a ADM Rede Love Sale.\nAtt. Equipe Love Sale." },
    V13: { quando: "Ao sugerir imóveis similares ao comprador", titulo: "IMÓVEIS SIMILARES", para: "Comprador", texto: "Separamos imóveis parecidos com o que você visitou: mesmo número de quartos, na mesma cidade e com preço próximo.\n[lista]\nCorretor: [corretor]" },
    // Mensagens criadas para a regra de carta padrão em todo botão.
    V14: { quando: "Ao abrir o módulo de chaves do imóvel", titulo: "CHAVES DO IMÓVEL", para: "Corretor", texto: "Neste protótipo o módulo de chaves é simulado. No sistema, o corretor consulta o local das chaves cadastrado no imóvel e combina a retirada com o comprador." },
    V15: { quando: "Ao abrir o perfil de outro cargo", titulo: "PERFIL ABERTO", para: "Todos", texto: "Abrimos o perfil de [nome] em outra aba. Você pode voltar a esta visita a qualquer momento para continuar os testes." }
  });
  const mensagem = (codigo, dados = {}) => {
    const m = MENSAGENS[codigo];
    return m ? { codigo, titulo: m.titulo, para: m.para, texto: preencher(m.texto, dados) } : null;
  };

  // Dados usados quando ainda não há um pedido (cartas exibidas na tela).
  // Um só lugar: antes repetido em api.js, estado.js e modais.js.
  const dadosPadrao = () => ({
    imovel: IMOVEL.codigo, dia: "—", hora: "—", comprador: "—",
    corretor: IMOVEL.corretor, maps: IMOVEL.maps,
    link: "https://exemplo.invalid/analise-rapida-credito",
    lista: similares().join("\n"), cidade: IMOVEL.cidade, bairros: IMOVEL.bairro,
    valor: "R$ 900.000", tipo: "Apartamento", quartos: IMOVEL.quartos,
    "dormitórios": IMOVEL.quartos, compra: "financiado"
  });

  // Texto padrão para a tela: variáveis [chave] preenchidas em negrito; chaves
  // sem dado ficam em negrito entre colchetes (placeholders).
  const html = (texto, dados = {}) =>
    String(texto || "")
      .split(/(\[[^\]]+\])/g)
      .map(parte => {
        const achado = /^\[([^\]]+)\]$/.exec(parte);
        if (!achado) return esc(parte).replace(/\n/g, "<br>");
        const chave = achado[1].trim();
        if (/^[a-z_áéíóúâêôãõç]+$/.test(chave) && dados[chave] != null && dados[chave] !== "")
          return "<strong>" + esc(dados[chave]).replace(/\n/g, "<br>") + "</strong>";
        return "<strong>[" + esc(chave) + "]</strong>";
      })
      .join("");

  // Grid P2 (seção 7 do script): usado no cabeçalho do grid de pedidos.
  const GRIDS = {
    P2: { nome: "PEDIDOS DE VISITA", para: "Corretor captador · Líder de vendas · ADM Love Sale" }
  };

  // Pedidos de exemplo para o grid (dados fictícios).
  const SEED = [
    {
      id: "V-0006", imovel: "IM-0345", comprador: "Beatriz Lima Souza",
      dia: diaTeste(3), hora: "16:00", pessoas: 2, acompanhantes: "",
      motivo: MAPS.opcoes?.motivos?.[1], credito: MAPS.opcoes?.credito?.[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false,
      historico: [["18/12/2026 09:12", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0005", imovel: "IM-0345", comprador: "Fernanda Rocha Martins",
      dia: diaTeste(2), hora: "10:00", pessoas: 2, acompanhantes: "Marido",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[1],
      maps: false, observacao: "Chegar 10 minutos antes.",
      status: 1, confirmadoCorretor: true, confirmadoProprietario: false,
      historico: [
        ["18/12/2026 09:12", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:20", "Corretor captador · Confirmou o pedido de visita"]
      ]
    },
    {
      id: "V-0004", imovel: "IM-0345", comprador: "Rafael Dias Moreira",
      dia: diaTeste(1), hora: "14:00", pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes?.motivos?.[2], credito: MAPS.opcoes?.credito?.[2],
      maps: false, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [
        ["17/12/2026 16:40", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["17/12/2026 17:05", "Corretor captador · Confirmou o pedido de visita"],
        ["17/12/2026 17:40", "Proprietário · Confirmou o pedido de visita → status 02"]
      ]
    },
    {
      id: "V-0003", imovel: "IM-0345", comprador: "Camila Duarte Nunes",
      dia: diaTeste(0), hora: "11:00", pessoas: 3, acompanhantes: "Filha e mãe",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[0],
      maps: false, observacao: "Visitou e gostou do imóvel.",
      status: 3, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [
        ["16/12/2026 11:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["16/12/2026 12:10", "Corretor e proprietário · Visita confirmada → status 02"],
        ["17/12/2026 15:30", "Corretor captador · Visita realizada → status 03"]
      ]
    },
    {
      id: "V-0002", imovel: "IM-0345", comprador: "Thiago Nogueira Prado",
      dia: diaTeste(-1), hora: "15:00", pessoas: 2, acompanhantes: "Esposa",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[0],
      maps: true, observacao: "",
      status: 4, confirmadoCorretor: false, confirmadoProprietario: false,
      cancelamentoMotivo: "Dia ocupado", canceladoPor: "Proprietário",
      historico: [
        ["15/12/2026 08:30", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["15/12/2026 10:00", "Proprietário · Pedido cancelado (Dia ocupado) → status 04"]
      ]
    },
    {
      id: "V-0001", imovel: "IM-0345", comprador: "Larissa Campos Almeida",
      dia: diaTeste(-8), hora: "09:00", pessoas: 2, acompanhantes: "Irmã",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[2],
      maps: true, observacao: "",
      status: 5, confirmadoCorretor: true, confirmadoProprietario: true,
      cancelamentoMotivo: "Imóvel em reforma", canceladoPor: "Corretor captador",
      historico: [
        ["10/12/2026 13:20", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["11/12/2026 11:30", "Corretor e proprietário · Visita confirmada → status 02"],
        ["12/12/2026 11:30", "Corretor captador · Visita cancelada (Imóvel em reforma) → status 05"]
      ]
    },
    // Pedidos de teste adicionais: confirmados em data/hora passada para testar
    // #/avaliar (o envio finaliza 2 → 3), e pendentes para testar confirmação/recusa.
    {
      id: "V-0007", imovel: "IM-0345", comprador: "Aline Ferreira Costa",
      dia: diaTeste(-2), hora: ["09:00", "10:00"], pessoas: 2, acompanhantes: "Esposo",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: true, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["18/12/2026 09:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0008", imovel: "IM-0345", comprador: "Bruno Almeida Santos",
      dia: diaTeste(-2), hora: ["14:00", "15:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: false, observacao: "Interesse em financiamento.",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["18/12/2026 09:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0009", imovel: "IM-0345", comprador: "Carla Mendes Ribeiro",
      dia: diaTeste(-1), hora: ["11:00"], pessoas: 3, acompanhantes: "Mãe e irmã",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["19/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["19/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0010", imovel: "IM-0345", comprador: "Daniel Souza Lima",
      dia: diaTeste(-1), hora: ["16:00"], pessoas: 2, acompanhantes: "Companheira",
      motivo: MAPS.opcoes.motivos[1], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["19/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["19/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0011", imovel: "IM-0345", comprador: "Elisa Martins Prado",
      dia: diaTeste(-3), hora: ["10:00", "11:00"], pessoas: 2, acompanhantes: "Pai",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[2],
      maps: true, observacao: "Comprando à vista.",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["17/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["17/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0012", imovel: "IM-0345", comprador: "Felipe Rocha Nogueira",
      dia: diaTeste(-2), hora: ["15:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: false, observacao: "Visitou e gostou muito.",
      status: 3, confirmadoCorretor: true, confirmadoProprietario: true,
      historico: [["18/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"],
        ["18/12/2026 16:00", "Corretor captador · Visita realizada → status 03"]]
    },
    {
      id: "V-0013", imovel: "IM-0345", comprador: "Gabriela Costa Dias",
      dia: diaTeste(1), hora: ["09:00", "10:00"], pessoas: 2, acompanhantes: "Marido",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false,
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0014", imovel: "IM-0345", comprador: "Henrique Barbosa Neto",
      dia: diaTeste(2), hora: ["14:00"], pessoas: 3, acompanhantes: "Filhos",
      motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: true, observacao: "",
      status: 1, confirmadoCorretor: true, confirmadoProprietario: false,
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["21/12/2026 11:00", "Corretor captador · Confirmou o pedido de visita"]]
    },
    {
      id: "V-0015", imovel: "IM-0345", comprador: "Isabela Nunes Alves",
      dia: diaTeste(3), hora: ["11:00", "16:00"], pessoas: 2, acompanhantes: "Amiga",
      motivo: MAPS.opcoes.motivos[1], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false,
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0016", imovel: "IM-0345", comprador: "João Pedro Carvalho",
      dia: diaTeste(4), hora: ["09:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: true,
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["21/12/2026 11:00", "Proprietário · Confirmou o pedido de visita"]]
    }
  ];

  window.FluxoDados = {
    html, status, IMOVEL, similares, MENSAGENS, mensagem,
    dadosPadrao, GRIDS, SEED
  };
})();
