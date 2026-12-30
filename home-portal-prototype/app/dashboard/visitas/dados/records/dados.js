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
    { id: "captador", perfil: "corretor", nome: "Confirmar Vendedor", rotulo: "Vendedor confirmado" },
    { id: "proprietario", perfil: "proprietario", nome: "Confirmar Proprietário", rotulo: "Proprietário confirmado" }
  ];
  const confirmacoes = (r) => Object.fromEntries(CONFIRMACOES.map(c => [c.id, Boolean(r && r.confirmacoes && r.confirmacoes[c.id])]));
  // Situação derivada dos dados — não há mais campo de status escrito.
  // Cancelada > Realizada (tem avaliação) > Confirmada (os 3 confirmaram) > Pendente.
  const situacao = (r) => {
    if (!r) return STATUS[0];
    if (r.cancelamentoMotivo) return STATUS.find(s => s.n === "cancelado");
    if (r.resultadoCorretorEnviado) return STATUS.find(s => s.n === "realizado");
    const feitas = confirmacoes(r);
    return CONFIRMACOES.every(c => feitas[c.id])
      ? STATUS.find(s => s.n === "confirmado") : STATUS.find(s => s.n === "pendente");
  };
  const status = situacao;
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

  // Pedidos de exemplo (dados fictícios): 8 registros cobrindo pendente,
  // confirmação parcial, confirmado, link enviado, realizado (com avaliação)
  // e cancelado. Situação é derivada dos dados, nunca escrita.
  const RELATORIO_EXEMPLO = {
    nota: 5, limpeza: 4, gostou: ["Localização", "Iluminação"], naoGostou: [],
    interesse: "Fazer proposta", preco: "Justo para o mercado", sugestaoPreco: "",
    decisor: "Sim", objeto: ""
  };
  const TODOS = { usuario: true, captador: true, proprietario: true };
  const NENHUM = { usuario: false, captador: false, proprietario: false };
  const SEED = [
    {
      id: "V-0006", imovel: "IM-0345", comprador: "Beatriz Lima Souza",
      captador: IMOVEL.captador, dia: diaTeste(-1), hora: "16:00", pessoas: 2,
      acompanhantes: "", motivo: MAPS.opcoes.motivos[1], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "", confirmacoes: NENHUM,
      historico: [["18/12/2026 09:12", "Sistema · Pedido enviado ao corretor e ao proprietário"]]
    },
    {
      id: "V-0005", imovel: "IM-0345", comprador: "Fernanda Rocha Martins",
      captador: IMOVEL.captador, dia: diaTeste(-1), hora: "10:00", pessoas: 2,
      acompanhantes: "Marido", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "Chegar 10 minutos antes.",
      confirmacoes: { usuario: false, captador: true, proprietario: false },
      historico: [["18/12/2026 10:20", "Corretor captador · Confirmou o pedido de visita"]]
    },
    {
      id: "V-0004", imovel: "IM-0345", comprador: "Rafael Dias Moreira",
      captador: IMOVEL.captador, dia: diaTeste(-1), hora: "14:00", pessoas: 1,
      acompanhantes: "", motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: false, observacao: "", confirmacoes: TODOS,
      historico: [["17/12/2026 17:40", "Comprador, captador e proprietário · Visita confirmada"]]
    },
    {
      id: "V-0003", imovel: "IM-0345", comprador: "Camila Duarte Nunes",
      captador: IMOVEL.captador, dia: diaTeste(-1), hora: "11:00", pessoas: 3,
      acompanhantes: "Filha e mãe", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: false, observacao: "Visitou e gostou do imóvel.", confirmacoes: TODOS,
      avaliacaoEnviadaEm: "18/12/2026 16:00", resultadoCorretorEnviado: true,
      relatorioCorretor: Object.assign({}, RELATORIO_EXEMPLO),
      historico: [["18/12/2026 16:30", "Corretor captador · Avaliação enviada"]]
    },
    {
      id: "V-0002", imovel: "IM-0345", comprador: "Thiago Nogueira Prado",
      captador: IMOVEL.captador, dia: diaTeste(-2), hora: "15:00", pessoas: 2,
      acompanhantes: "Esposa", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "", confirmacoes: NENHUM,
      cancelamentoMotivo: "Dia ocupado", canceladoPor: "Proprietário",
      historico: [["15/12/2026 10:00", "Proprietário · Pedido cancelado (Dia ocupado)"]]
    },
    {
      id: "V-0001", imovel: "IM-0345", comprador: "Larissa Campos Almeida",
      captador: IMOVEL.captador, dia: diaTeste(-8), hora: "09:00", pessoas: 2,
      acompanhantes: "Irmã", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[2],
      maps: true, observacao: "", confirmacoes: TODOS,
      cancelamentoMotivo: "Imóvel em reforma", canceladoPor: "Corretor captador",
      historico: [["12/12/2026 11:30", "Corretor captador · Visita cancelada (Imóvel em reforma)"]]
    },
    {
      id: "V-0007", imovel: "IM-0345", comprador: "Aline Ferreira Costa",
      captador: IMOVEL.captador, dia: diaTeste(-3), hora: ["09:00", "10:00"], pessoas: 2,
      acompanhantes: "Esposo", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: true, observacao: "", confirmacoes: TODOS, avaliacaoEnviadaEm: "18/12/2026 11:00",
      historico: [["18/12/2026 11:00", "ADM · Link de avaliação enviado ao corretor"]]
    },
    {
      id: "V-0008", imovel: "IM-0345", comprador: "Bruno Almeida Santos",
      captador: IMOVEL.captador, dia: diaTeste(-2), hora: ["14:00", "15:00"], pessoas: 1,
      acompanhantes: "", motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[2],
      maps: false, observacao: "Interesse em financiamento.", confirmacoes: TODOS,
      avaliacaoEnviadaEm: "18/12/2026 15:00", resultadoCorretorEnviado: true,
      relatorioCorretor: Object.assign({}, RELATORIO_EXEMPLO, { nota: 4, interesse: "Ainda decidindo" }),
      historico: [["18/12/2026 16:00", "Corretor captador · Avaliação enviada"]]
    },
    {
      id: "V-0009", imovel: "IM-0345", comprador: "Helena Cardoso Vieira",
      captador: IMOVEL.captador, dia: diaTeste(-1), hora: ["11:00"], pessoas: 2,
      acompanhantes: "Marido", motivo: MAPS.opcoes.motivos[0], credito: MAPS.opcoes.credito[1],
      maps: false, observacao: "", confirmacoes: TODOS,
      historico: [["19/12/2026 11:30", "Comprador, captador e proprietário · Visita confirmada"]]
    },
    {
      id: "V-0010", imovel: "IM-0345", comprador: "Marcos Vinícius Prado",
      captador: IMOVEL.captador, dia: diaTeste(-2), hora: ["15:00", "16:00"], pessoas: 3,
      acompanhantes: "Filha e esposa", motivo: MAPS.opcoes.motivos[2], credito: MAPS.opcoes.credito[0],
      maps: true, observacao: "Quer ver a área externa.", confirmacoes: TODOS,
      historico: [["18/12/2026 14:00", "Comprador, captador e proprietário · Visita confirmada"]]
    }
  ];

  window.FluxoDados = {
    html, status, situacao, IMOVEL, PESSOAS, CONFIRMACOES, confirmacoes, podeConfirmar, nomeCaptador, destinatarios,
    similares, MENSAGENS, mensagem, dadosPadrao, GRIDS, SEED
  };
})();
