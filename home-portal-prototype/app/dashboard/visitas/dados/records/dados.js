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
    captador: "Mariana Alves Ribeiro",
    proprietario: "Roberto Nogueira",
    proprietarioCodigo: "PR-01",
    vendedor: "Eduardo Nogueira",
    lider: "Carlos Prado · LID-0001"
  };

  // Pessoas envolvidas na visita, por papel (fonte única para nomes e contatos).
  // Nomes distintos evitam colisão quando a ação Mensagem deduplica por nome.
  const PESSOAS = [
    { papel: "Comprador", chave: "comprador", nome: null }, // vem do pedido
    { papel: "Captador", chave: "captador", nome: IMOVEL.captador },
    { papel: "Proprietário", chave: "proprietario", nome: IMOVEL.proprietario },
    { papel: "Vendedor", chave: "vendedor", nome: IMOVEL.vendedor }
  ];

  // Confirmações independentes por perfil: visíveis a todos, utilizáveis só
  // pelo perfil responsável; cada botão pinta apenas a sua própria chave.
  const CONFIRMACOES = [
    { id: "usuario", perfil: "comprador", nome: "Confirmar Comprador", rotulo: "Comprador confirmado" },
    { id: "captador", perfil: "corretor", nome: "Confirmar Captador", rotulo: "Captador confirmado" },
    { id: "proprietario", perfil: "proprietario", nome: "Confirmar Proprietário", rotulo: "Proprietário confirmado" }
  ];
  const confirmacoes = (r) => Object.fromEntries(CONFIRMACOES.map(c => [c.id, Boolean(r && r.confirmacoes && r.confirmacoes[c.id])]));
  const podeConfirmar = (r, perfil) => {
    const c = CONFIRMACOES.find(x => x.perfil === perfil);
    return Boolean(c && r && !confirmacoes(r)[c.id]);
  };
  const nomeCaptador = (r) => (r && r.captador) || IMOVEL.captador;
  // Nomes de destinatários para a ação Mensagem, deduplicados por papel.
  const destinatarios = (r) => PESSOAS
    .map(p => ({ papel: p.papel, nome: p.nome || (r && r.comprador) || "Comprador" }))
    .filter((p, i, arr) => arr.findIndex(x => x.papel === p.papel) === i);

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

  const MENSAGENS = window.MensagensVisitas; // dados/records/mensagens.js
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
      captador: IMOVEL.captador,
      dia: diaTeste(3), hora: "16:00", pessoas: 2, acompanhantes: "",
      motivo: MAPS.opcoes?.motivos?.[1], credito: MAPS.opcoes?.credito?.[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false, confirmacoes: { usuario: false, captador: false, proprietario: false },
      historico: [["18/12/2026 09:12", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0005", imovel: "IM-0345", comprador: "Fernanda Rocha Martins",
      captador: IMOVEL.captador,
      dia: diaTeste(2), hora: "10:00", pessoas: 2, acompanhantes: "Marido",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[1],
      maps: false, observacao: "Chegar 10 minutos antes.",
      status: 1, confirmadoCorretor: true, confirmadoProprietario: false, confirmacoes: { usuario: false, captador: true, proprietario: false },
      historico: [
        ["18/12/2026 09:12", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:20", "Corretor captador · Confirmou o pedido de visita"]
      ]
    },
    {
      id: "V-0004", imovel: "IM-0345", comprador: "Rafael Dias Moreira",
      captador: IMOVEL.captador,
      dia: diaTeste(1), hora: "14:00", pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes?.motivos?.[2], credito: MAPS.opcoes?.credito?.[2],
      maps: false, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [
        ["17/12/2026 16:40", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["17/12/2026 17:05", "Corretor captador · Confirmou o pedido de visita"],
        ["17/12/2026 17:40", "Proprietário · Confirmou o pedido de visita → status 02"]
      ]
    },
    {
      id: "V-0003", imovel: "IM-0345", comprador: "Camila Duarte Nunes",
      captador: IMOVEL.captador,
      dia: diaTeste(0), hora: "11:00", pessoas: 3, acompanhantes: "Filha e mãe",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[0],
      maps: false, observacao: "Visitou e gostou do imóvel.",
      status: 3, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [
        ["16/12/2026 11:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["16/12/2026 12:10", "Corretor e proprietário · Visita confirmada → status 02"],
        ["17/12/2026 15:30", "Corretor captador · Visita realizada → status 03"]
      ]
    },
    {
      id: "V-0002", imovel: "IM-0345", comprador: "Thiago Nogueira Prado",
      captador: IMOVEL.captador,
      dia: diaTeste(-1), hora: "15:00", pessoas: 2, acompanhantes: "Esposa",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[0],
      maps: true, observacao: "",
      status: 4, confirmadoCorretor: false, confirmadoProprietario: false, confirmacoes: { captador: false, proprietario: false },
      cancelamentoMotivo: "Dia ocupado", canceladoPor: "Proprietário",
      historico: [
        ["15/12/2026 08:30", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["15/12/2026 10:00", "Proprietário · Pedido cancelado (Dia ocupado) → status 04"]
      ]
    },
    {
      id: "V-0001", imovel: "IM-0345", comprador: "Larissa Campos Almeida",
      captador: IMOVEL.captador,
      dia: diaTeste(-8), hora: "09:00", pessoas: 2, acompanhantes: "Irmã",
      motivo: MAPS.opcoes?.motivos?.[0], credito: MAPS.opcoes?.credito?.[2],
      maps: true, observacao: "",
      status: 5, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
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
      captador: IMOVEL.captador,
      dia: diaTeste(-2), hora: ["09:00", "10:00"], pessoas: 2, acompanhantes: "Esposo",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: true, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["18/12/2026 09:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0008", imovel: "IM-0345", comprador: "Bruno Almeida Santos",
      captador: IMOVEL.captador,
      dia: diaTeste(-2), hora: ["14:00", "15:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: false, observacao: "Interesse em financiamento.",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["18/12/2026 09:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 10:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0009", imovel: "IM-0345", comprador: "Carla Mendes Ribeiro",
      captador: IMOVEL.captador,
      dia: diaTeste(-1), hora: ["11:00"], pessoas: 3, acompanhantes: "Mãe e irmã",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["19/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["19/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0010", imovel: "IM-0345", comprador: "Daniel Souza Lima",
      captador: IMOVEL.captador,
      dia: diaTeste(-1), hora: ["16:00"], pessoas: 2, acompanhantes: "Companheira",
      motivo: MAPS.opcoes.motivos[1], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["19/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["19/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0011", imovel: "IM-0345", comprador: "Elisa Martins Prado",
      captador: IMOVEL.captador,
      dia: diaTeste(-3), hora: ["10:00", "11:00"], pessoas: 2, acompanhantes: "Pai",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[2],
      maps: true, observacao: "Comprando à vista.",
      status: 2, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["17/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["17/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"]]
    },
    {
      id: "V-0012", imovel: "IM-0345", comprador: "Felipe Rocha Nogueira",
      captador: IMOVEL.captador,
      dia: diaTeste(-2), hora: ["15:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: false, observacao: "Visitou e gostou muito.",
      status: 3, confirmadoCorretor: true, confirmadoProprietario: true, confirmacoes: { captador: true, proprietario: true },
      historico: [["18/12/2026 08:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["18/12/2026 09:00", "Corretor e proprietário · Visita confirmada → status 02"],
        ["18/12/2026 16:00", "Corretor captador · Visita realizada → status 03"]]
    },
    {
      id: "V-0013", imovel: "IM-0345", comprador: "Gabriela Costa Dias",
      captador: IMOVEL.captador,
      dia: diaTeste(1), hora: ["09:00", "10:00"], pessoas: 2, acompanhantes: "Marido",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false, confirmacoes: { captador: false, proprietario: false },
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0014", imovel: "IM-0345", comprador: "Henrique Barbosa Neto",
      captador: IMOVEL.captador,
      dia: diaTeste(2), hora: ["14:00"], pessoas: 3, acompanhantes: "Filhos",
      motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: true, observacao: "",
      status: 1, confirmadoCorretor: true, confirmadoProprietario: false, confirmacoes: { captador: true, proprietario: false },
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["21/12/2026 11:00", "Corretor captador · Confirmou o pedido de visita"]]
    },
    {
      id: "V-0015", imovel: "IM-0345", comprador: "Isabela Nunes Alves",
      captador: IMOVEL.captador,
      dia: diaTeste(3), hora: ["11:00", "16:00"], pessoas: 2, acompanhantes: "Amiga",
      motivo: MAPS.opcoes.motivos[1], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: false, confirmacoes: { captador: false, proprietario: false },
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"]]
    },
    {
      id: "V-0016", imovel: "IM-0345", comprador: "João Pedro Carvalho",
      captador: IMOVEL.captador,
      dia: diaTeste(4), hora: ["09:00"], pessoas: 1, acompanhantes: "",
      motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "",
      status: 1, confirmadoCorretor: false, confirmadoProprietario: true, confirmacoes: { captador: false, proprietario: true },
      historico: [["21/12/2026 10:00", "Sistema · Pedido enviado ao corretor e ao proprietário → status 01"],
        ["21/12/2026 11:00", "Proprietário · Confirmou o pedido de visita"]]
    }
  ];

  // Regra das 3 confirmações: "Visita confirmada" (02) só existe quando
  // comprador, captador e proprietário confirmaram. Todo registro da seed com
  // status >= 2 tem as 3 chaves marcadas, para os botões aparecerem como feitos.
  // "Realizada" (03) só aparece depois que o corretor recebeu a mensagem de
  // avaliação e enviou o resultado; os registros de exemplo com status 3 já
  // trazem o resultado preenchido.
  const RELATORIO_EXEMPLO = {
    nota: 5, limpeza: 4, gostou: ["Localização", "Iluminação"], naoGostou: [],
    interesse: "Fazer proposta", preco: "Justo para o mercado", sugestaoPreco: "",
    decisor: "Sim", objeto: ""
  };
  SEED.forEach(r => {
    const feitas = r.status >= 2;
    r.confirmacoes = {
      usuario: feitas || Boolean(r.confirmacoes?.usuario),
      captador: feitas || Boolean(r.confirmacoes?.captador),
      proprietario: feitas || Boolean(r.confirmacoes?.proprietario)
    };
    if (feitas) {
      r.confirmadoCorretor = true;
      r.confirmadoProprietario = true;
    }
    if (r.status === 3) {
      r.avaliacaoEnviadaEm = r.avaliacaoEnviadaEm || "18/12/2026 16:00";
      r.relatorioCorretor = r.relatorioCorretor || Object.assign({}, RELATORIO_EXEMPLO);
      r.resultadoCorretorEnviado = true;
      r.avaliacaoConcluidaEm = r.avaliacaoConcluidaEm || "18/12/2026 16:30";
    }
  });

  window.FluxoDados = {
    html, status, IMOVEL, PESSOAS, CONFIRMACOES, confirmacoes, podeConfirmar, nomeCaptador, destinatarios,
    similares, MENSAGENS, mensagem, dadosPadrao, GRIDS, SEED
  };
})();
