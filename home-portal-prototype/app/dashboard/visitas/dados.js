/* Love Sale · Módulo de Visita ao Imóvel — dados padronizados (script v2 + fluxo v9).
   Fonte: tmp/MÓDULO DE VISITA AO IMÓVEL – SCRIPT PADRÃO LOVE SALE (v2) (1).pdf
          tmp/FLUXO DO MÓDULO DE VISITA AO IMÓVEL – PADRÃO LOVE SALE (v9).pdf
   Somente dados e funções puras: nenhum CSS, nenhum DOM. */
(() => {
  "use strict";

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtData = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  };
  const fmtHora = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  };
  const preencher = (texto, dados) =>
    String(texto || "").replace(/\[([a-z_áéíóúâêôãõç]+)\]/g, (_, chave) => (dados[chave] != null ? dados[chave] : "____"));

  // Status em ordem, com a cor do padrão (classes de selos do Design Kit).
  const STATUS = [
    { n: 1, nome: "PEDIDO ENVIADO", cor: "s-amarelo" },
    { n: 2, nome: "DIA E HORA CONFIRMADOS · AGUARDANDO VENDEDOR", cor: "s-verde" },
    { n: 3, nome: "ANÁLISE DE CRÉDITO ENVIADA", cor: "s-azul" },
    { n: 4, nome: "AGUARDANDO PROPRIETÁRIO", cor: "s-amarelo" },
    { n: 5, nome: "CONFIRMADA PELO PROPRIETÁRIO", cor: "s-verde" },
    { n: 6, nome: "RECUSADO PELO PROPRIETÁRIO", cor: "s-vermelho" },
    { n: 7, nome: "MAPS ENVIADO", cor: "s-azul" },
    { n: 8, nome: "VISITA CONFIRMADA", cor: "s-verde" },
    { n: 9, nome: "VISITA CANCELADA", cor: "s-vermelho" },
    { n: 10, nome: "VISITA REALIZADA · RELATÓRIO ENVIADO", cor: "s-azul" },
    { n: 11, nome: "PROPOSTA SOLICITADA → MÓDULO DE PROPOSTA", cor: "s-verde" }
  ];
  const status = (n) => STATUS.find((s) => s.n === n) || STATUS[0];

  // Imóvel de exemplo, usado na ficha e nos pedidos (dados fictícios).
  const IMOVEL = {
    codigo: "IM-0345",
    titulo: "Apartamento em condomínio · Santos/SP",
    endereco: "Av. Ana Costa, 482 · Gonzaga · Santos/SP",
    bairro: "Gonzaga",
    cidade: "Santos",
    quartos: 2,
    preco: 850000,
    horarios: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"],
    maps: "https://www.google.com/maps/search/?api=1&query=Av.+Ana+Costa+482+Gonzaga+Santos",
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

  // Mensagens do padrão (V01 a V15). Variáveis entre [colchetes] são trocadas pelo dado real.
  const MENSAGENS = {
    V01: { titulo: "PEDIDO DE VISITA ENVIADO (na tela)", para: "Usuário que pediu a visita", texto: "Seu pedido para visita foi enviado ao seu corretor. Favor aguardar mensagem de confirmação.\nAtt. Equipe Love Sale." },
    V02: { titulo: "NOVO PEDIDO DE VISITA", para: "Corretor captador · Líder de vendas · ADM Love Sale", texto: "Você recebeu um novo pedido de visita.\nImóvel: [imovel] · Dia: [dia] · Hora: [hora]\nAbra o grid de visitas para operar." },
    V03: { titulo: "LOCALIZAÇÃO DO IMÓVEL (Maps)", para: "Os marcados em Enviar para", texto: "Segue o local do imóvel para visitação.\nImóvel: [imovel]\nDia: [dia]\nHora: [hora]\n📍 [maps]" },
    V04: { titulo: "ANÁLISE RÁPIDA DE CRÉDITO", para: "Comprador", texto: "Prezado comprador, Sr(a). [comprador].\nPara evitar perda de tempo na visitação, é necessário fazer a sua análise rápida de crédito.\nFavor responder às perguntas e saberemos se você possui algum impedimento de crédito que não conheça.\nIsso auxilia o corretor na seleção de imóveis e a ajudá-lo com qualquer impedimento que tenha na aquisição do crédito imobiliário.\nSegue o link da análise rápida: [link]\nCorretor: [corretor]" },
    V05: { titulo: "LEMBRETE · ANÁLISE DE CRÉDITO NÃO FEITA", para: "Comprador", texto: "Verificamos que sua análise rápida de crédito ainda não foi feita. Estou enviando um link para saber se teremos impedimentos de crédito ou não.\nLink: [link]" },
    V06: { titulo: "PEDIDO DE VISITA AO IMÓVEL", para: "Vendedor / proprietário", texto: "Pedido de visita ao imóvel.\nSeu corretor possui um cliente e deseja aprovar a visita.\nDia: [dia] · Hora: [hora]\n[ VER DETALHES ]\n1) Confirma o dia para a visita? [ SIM ] [ NÃO ]" },
    V07: { titulo: "RECUSA DA VISITA", para: "Proprietário (tela) → grid do corretor", texto: "Favor explicar a recusa (3 linhas):\n[recusa]\n[ ENVIAR RECUSA ]" },
    V08: { titulo: "VISITA APROVADA PELO PROPRIETÁRIO", para: "Corretor captador", texto: "O proprietário confirmou o dia da visita.\nDia: [dia] · Hora: [hora]\nAperte CONFIRMADO na sua área de serviço." },
    V09: { titulo: "VISITA CONFIRMADA", para: "ADM · Líder · Corretor · Comprador · Vendedor", texto: "A visita foi confirmada pelo corretor.\nDia: [dia]\nHora: [hora]\nComprador: [comprador]\nNossa rede irá lembrá-los 2 horas antes da visita.\nAtt. Equipe Love Sale." },
    V10: { titulo: "LEMBRETE DE VISITA · 2 HORAS E 30 MINUTOS ANTES", para: "ADM · Líder · Corretor · Comprador · Vendedor", texto: "Lembrete: a visita ao imóvel [imovel] é hoje às [hora].\nAtt. Equipe Love Sale." },
    V11: { titulo: "CANCELAMENTO DA VISITA (RECUSADO)", para: "Líder de vendas · Comprador · Proprietário", texto: "Cancelamento da visita.\nImóvel: [imovel]\nComprador: [comprador]\nMotivo do cancelamento: [motivo]" },
    V12: { titulo: "RELATÓRIO ENVIADO (na tela)", para: "Corretor (na tela) · Líder · Vendedor · ADM", texto: "Esse relatório será enviado para o líder de vendas, o vendedor e a ADM Rede Love Sale.\nAtt. Equipe Love Sale." },
    V13: { titulo: "IMÓVEIS SIMILARES", para: "Comprador", texto: "Separamos imóveis parecidos com o que você visitou: mesmo número de quartos, na mesma cidade e com preço próximo.\n[lista]\nCorretor: [corretor]" },
    V14: { titulo: "QUERO PROPOSTA", para: "Líder · ADM · Corretor · Comprador", texto: "O comprador [comprador] quer fazer proposta no imóvel [imovel] depois da visita.\nO fluxo segue para o MÓDULO DE PROPOSTA.\n[ ABRIR NO GRID ] [ IR PARA PROPOSTA ]" },
    V15: { titulo: "TEMOS COMPRADOR QUALIFICADO", para: "Área de trabalho de todos os corretores", texto: "Temos nosso corretor parceiro Love com comprador ANALISADO:\nCidade: [cidade]\nBairros: [bairros]\nValor máximo: [valor]\nTipo de imóvel: [tipo]\nQuantidade de dormitórios: [dormitórios]\nTipo de compra: [compra]\n[ Sim, tenho imóvel compatível na rede Love · vou enviar ]\n[ Sim, tenho imóvel compatível e irei cadastrar urgente na rede ]\n[ Não tenho esse tipo de imóvel ]" }
  };
  const mensagem = (codigo, dados = {}) => {
    const m = MENSAGENS[codigo];
    return m ? { codigo, titulo: m.titulo, para: m.para, texto: preencher(m.texto, dados) } : null;
  };

  // Texto padrão para a tela: variáveis [chave] preenchidas em negrito, chaves
  // sem dado mantidas em negrito entre colchetes (placeholders) e ações do
  // texto (ex.: [ VER DETALHES ]) ligadas a data-act do kit.
  const html = (texto, dados = {}, acoes = {}, omitir = []) =>
    String(texto || "")
      .split(/(\[[^\]]+\])/g)
      .map(parte => {
        const achado = /^\[([^\]]+)\]$/.exec(parte);
        if (!achado) return esc(parte).replace(/\n/g, "<br>");
        const chave = achado[1].trim();
        if (omitir.includes(chave)) return "";
        if (acoes[chave]) {
          const a = acoes[chave];
          return `<button type="button" class="link" data-act="${esc(a.act)}" data-id="${esc(a.id || "")}">${esc(chave)}</button>`;
        }
        if (/^[a-z_áéíóúâêôãõç]+$/.test(chave) && dados[chave] != null && dados[chave] !== "")
          return "<strong>" + esc(dados[chave]).replace(/\n/g, "<br>") + "</strong>";
        return "<strong>[" + esc(chave) + "]</strong>";
      })
      .join("");

  // Botões da tela de visitação do corretor (fluxo v9), na ordem do padrão.
  // `resumo` é o texto curto que fica DENTRO do botão, sob o rótulo.
  // `descricao` é a coluna "AO CLICAR" da tabela — referência do programador.
  const BOTOES_CORRETOR = [
    { n: 1, icone: "✅", nome: "CONFIRMAR", acao: "confirmar", resumo: "dia e hora da visita", descricao: "Confirma o dia e a hora da visita." },
    { n: 2, icone: "🏠", nome: "AUTORIZAR PROPRIETÁRIO", acao: "autorizar", resumo: "envio do pedido ao proprietário", descricao: "Envia o pedido de visita ao proprietário." },
    { n: 3, icone: "💳", nome: "ANÁLISE DE CRÉDITO", acao: "credito", resumo: "envia o link ao comprador", descricao: "Envia o link da análise rápida de crédito." },
    { n: 4, icone: "📍", nome: "MAPS AO COMPRADOR", acao: "maps", resumo: "envia a localização", descricao: "Envia a localização do imóvel." },
    { n: 5, icone: "💬", nome: "QUERO FALAR", acao: "falar", resumo: "WhatsApp do comprador ou do vendedor", descricao: "WhatsApp do comprador ou do vendedor." },
    { n: 6, icone: "✔️", nome: "CONFIRMADO", acao: "confirmado", resumo: "mensagem de visita confirmada", descricao: "Confirma a visita a todos." },
    { n: 7, icone: "🚫", nome: "RECUSADO", acao: "recusado", resumo: "cancelar · motivo da recusa", descricao: "Cancela a visita com motivo." },
    { n: 8, icone: "📋", nome: "CADASTRO COMPLETO", acao: "cadastro", resumo: "abre o cadastro do imóvel", descricao: "Abre o cadastro completo do imóvel." },
    { n: 9, icone: "🔑", nome: "CHAVES", acao: "chaves", resumo: "abre o módulo chaves do imóvel", descricao: "Abre o módulo chaves do imóvel." },
    { n: 10, icone: "📝", nome: "RESULTADO CORRETOR", acao: "resultado", resumo: "relatório depois da visita", descricao: "Relatório depois da visita." },
    { n: 11, icone: "🏘️", nome: "IMÓVEIS SIMILARES", acao: "similares", resumo: "mesmos quartos · cidade · ±20%", descricao: "Busca imóveis com mesmos quartos, cidade e ±20% de preço." }
  ];

  // Grids do módulo (seção 7 do script).
  const GRIDS = {
    P2: { nome: "PEDIDOS DE VISITA", para: "Corretor captador · Líder de vendas · ADM Love Sale" },
    "P2-B": { nome: "PRECISA VENDER ANTES DE COMPRAR = SIM", para: "ADM · NOVOS IMÓVEIS · Líder · Corretor captador" },
    1: { nome: "CONFIRMAR", para: "Comprador · Vendedor (V06 automático) · Líder · ADM" },
    2: { nome: "AUTORIZAR PROPRIETÁRIO", para: "Proprietário · Corretor captador · Líder · ADM" },
    "2-S": { nome: "RESPOSTA DO PROPRIETÁRIO = SIM", para: "Corretor captador · Líder · ADM" },
    "2-N": { nome: "RESPOSTA DO PROPRIETÁRIO = NÃO", para: "Corretor captador · Líder · ADM" },
    3: { nome: "ANÁLISE DE CRÉDITO", para: "Comprador (link) · Corretor · Líder · ADM" },
    4: { nome: "MAPS AO COMPRADOR", para: "Comprador · Líder · Vendedor (os marcados)" },
    6: { nome: "CONFIRMADO", para: "ADM · Líder · Corretor · Comprador · Vendedor" },
    7: { nome: "RECUSADO", para: "Líder · Comprador · Proprietário · ADM" },
    10: { nome: "RESULTADO CORRETOR", para: "Líder · Vendedor · ADM" },
    11: { nome: "IMÓVEIS SIMILARES", para: "Corretor (para enviar ao comprador)" },
    "10-P": { nome: "QUERO PROPOSTA", para: "Zap de Líder · ADM · Corretor · Comprador → MÓDULO DE PROPOSTA" },
    "11-Q": { nome: "COMPRADOR QUALIFICADO", para: "Corretor que enviou · Líder · ADM" }
  };

  const TERMOS = [
    { n: 1, nome: "USO E CONSENTIMENTO DE DADOS (LGPD)", onde: "No login", texto: "Li e aceito o uso dos meus dados para atendimento pela Rede Love Sale." },
    { n: 2, nome: "AGENDAMENTO DE VISITA", onde: "Ao final do cadastro C01", texto: "Autorizo o envio dos meus dados ao corretor e ao proprietário para agendar a visita." },
    { n: 3, nome: "AUTORIZAÇÃO DE VISITAS PELO PROPRIETÁRIO", onde: "Mensagem V06", texto: "Autorizo visitas ao meu imóvel acompanhadas por corretor da Rede Love Sale." },
    { n: 4, nome: "VISITA ACOMPANHADA (intermediação da rede)", onde: "Mensagem V09", texto: "Reconheço que conheci este imóvel pela Rede Love Sale e que a negociação será feita por ela." }
  ];

  // Atalhos de teste exibidos no botão "Links" ao lado do Botão de Testes.
  // Caminhos relativos à raiz do portal; a tela monta a URL com LS.raiz.
  const LINKS = [
    { nome: "Módulo · C01", caminho: "app/dashboard/visitas/index.html", desc: "Entrada do usuário: onde o pedido de visita é feito." },
    { nome: "Grid P2", caminho: "app/dashboard/visitas/index.html?perfil=corretor#/corretor", desc: "Todos os pedidos de visita para operar." },
    { nome: "C02 · tela do corretor", caminho: "app/dashboard/visitas/index.html?perfil=corretor#/visita/V-0004", desc: "Confirma, autoriza, envia crédito/Maps e relatório." },
    { nome: "Entrada ADM", caminho: "app/dashboard/visitas/index.html?via=adm#/visita/V-0004", desc: "Visão da ADM: acompanha, não opera (Regra 1)." },
    { nome: "V06 · proprietário", caminho: "app/dashboard/visitas/index.html#/proprietario/V-0003", desc: "Pedido ao dono do imóvel: SIM ou NÃO." },
    { nome: "Recusa · C05", caminho: "app/dashboard/visitas/index.html#/recusa/V-0003", desc: "Motivo da recusa do proprietário." },
    { nome: "Testes do módulo", caminho: "testes/index.html?m=visitas", desc: "Testes gravados pelo gestor em cada tela." }
  ];

  // Pedidos de exemplo para o grid (dados fictícios).
  const SEED = [
    {
      id: "V-0005", imovel: "IM-0345", comprador: "Fernanda Rocha Martins",
      dia: "22/12/2026", hora: "10:00", pessoas: 2, acompanhantes: "Marido",
      motivo: "Ver para comprar", credito: "Não, estou precisando fazer uma análise de crédito rápida",
      venderAntes: "Não", maps: false, observacao: "Chegar 10 minutos antes.",
      status: 1, historico: [["18/12/2026 09:12", "Sistema · Pedido enviado → status 01"]]
    },
    {
      id: "V-0004", imovel: "IM-0345", comprador: "Rafael Dias Moreira",
      dia: "21/12/2026", hora: "14:00", pessoas: 1, acompanhantes: "",
      motivo: "Somente conhecer os imóveis no mercado", credito: "Estou comprando à vista",
      venderAntes: "Não", maps: false, observacao: "",
      status: 2, historico: [
        ["17/12/2026 16:40", "Sistema · Pedido enviado → status 01"],
        ["17/12/2026 17:05", "Corretor captador · Dia e hora confirmados → status 02"]
      ]
    },
    {
      id: "V-0003", imovel: "IM-0345", comprador: "Camila Duarte Nunes",
      dia: "20/12/2026", hora: "11:00", pessoas: 3, acompanhantes: "Filha e mãe",
      motivo: "Ver para comprar", credito: "Sim, já enviei documentos e aprovei meu crédito",
      venderAntes: "Sim", maps: false, observacao: "Precisa vender o apartamento atual.",
      status: 4, historico: [
        ["16/12/2026 11:00", "Sistema · Pedido enviado → status 01"],
        ["16/12/2026 12:10", "Corretor captador · Autorizado o proprietário → status 04"]
      ]
    },
    {
      id: "V-0002", imovel: "IM-0345", comprador: "Thiago Nogueira Prado",
      dia: "19/12/2026", hora: "15:00", pessoas: 2, acompanhantes: "Esposa",
      motivo: "Ver para comprar", credito: "Sim, já enviei documentos e aprovei meu crédito",
      venderAntes: "Não", maps: true, observacao: "",
      status: 8, historico: [
        ["15/12/2026 08:30", "Sistema · Pedido enviado → status 01"],
        ["17/12/2026 10:00", "Corretor captador · Visita confirmada → status 08"]
      ]
    },
    {
      id: "V-0001", imovel: "IM-0345", comprador: "Larissa Campos Almeida",
      dia: "12/12/2026", hora: "09:00", pessoas: 2, acompanhantes: "Irmã",
      motivo: "Ver para comprar", credito: "Estou comprando à vista",
      venderAntes: "Não", maps: true, observacao: "Visitou e gostou.",
      status: 10,
      relatorio: { nota: 5, gostou: ["Localização", "Tamanho"], interesse: "visitar de novo", preco: "justo", decisor: "Sim", limpeza: 5 },
      historico: [
        ["10/12/2026 13:20", "Sistema · Pedido enviado → status 01"],
        ["12/12/2026 11:30", "Corretor captador · Relatório enviado → status 10"]
      ]
    }
  ];

  window.FluxoDados = {
    esc, fmtData, fmtHora, preencher, html, STATUS, status, IMOVEL, IMOVEIS_REDE, similares, MENSAGENS, mensagem,
    BOTOES_CORRETOR, GRIDS, TERMOS, LINKS, SEED
  };
})();
