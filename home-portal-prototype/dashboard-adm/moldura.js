/* Love Sale · Catálogo e moldura da visão ADM de Cadastros. */
(() => {
  'use strict';

  const LS = window.LS;
  const esc = LS.esc;
  // Ícones dos setores: traços SVG de 24 × 24 (mesmo desenho do mockup do gestor).
  const svg = (...partes) => '<svg viewBox="0 0 24 24">' + partes.join('') + '</svg>';
  const SETORES = [
    { grupo: 'Clientes e negócios', emoji: '🏡' },
    // Compradores (29/12/2026): tela ainda vazia. Locatários (01/01/2027) abre o grid Novo locatário (modulos/locatarios.js).
    // O cadastro das duas roles continua em Pessoas & contratação › Cadastros.
    {
      nome: 'Compradores',
      role: true,
      icone: svg(
        '<circle cx="9" cy="8" r="3.5"></circle>',
        '<path d="M2.5 20a6.5 6.5 0 0 1 11-4.7"></path>',
        '<path d="m14 16.5 4-3.5 4 3.5"></path>',
        '<path d="M15.5 15.5V21h5v-5.5"></path>'
      )
    },
    {
      nome: 'Locatários',
      role: true,
      icone: svg(
        '<circle cx="9" cy="8" r="3.5"></circle>',
        '<path d="M2.5 20a6.5 6.5 0 0 1 11-4.7"></path>',
        '<circle cx="16" cy="18.5" r="2.5"></circle>',
        '<path d="m17.8 16.7 4-4M20 14.5l1.5 1.5"></path>'
      )
    },
    // Distribuir Cliente (29/12/2026): a ADM passa o comprador ao líder. Tela em distribuir-cliente-adm.js.
    {
      nome: 'Distribuir Cliente',
      role: true,
      icone: svg(
        '<circle cx="8" cy="8" r="3.5"></circle>',
        '<path d="M2 20a6 6 0 0 1 12 0"></path>',
        '<path d="M15 8h7M19 5l3 3-3 3"></path>'
      )
    },
    {
      nome: 'Captação de imóveis',
      icone: svg(
        '<path d="M3 10.5 12 3l9 7.5"></path>',
        '<path d="M5 9.5V21h9"></path>',
        '<path d="M18 14v7M14.5 17.5h7"></path>'
      )
    },
    // Minha Equipe (29/12/2026): todos os líderes e os liderados de cada um. Telas em minha-equipe-adm.js.
    {
      nome: 'Todas equipes',
      role: true,
      icone: svg(
        '<circle cx="9" cy="8" r="3.5"></circle>',
        '<path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path>',
        '<path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5A6.5 6.5 0 0 1 21.5 20"></path>'
      )
    },
    {
      nome: 'Propostas',
      icone: svg(
        '<path d="M14 3H6v18h12V7z"></path>',
        '<path d="M14 3v4h4"></path>',
        '<path d="m9 13 2 2 4-4"></path>'
      )
    },
    {
      nome: 'Escrituras e Registros',
      icone: svg(
        '<path d="M6 3h12v18H6z"></path>',
        '<path d="M9 7h6M9 11h6M9 15h4"></path>',
        '<circle cx="16" cy="18" r="3"></circle>',
        '<path d="m14.8 18 1 1 1.8-2"></path>'
      )
    },
    {
      nome: 'Vendas imóveis',
      icone: svg(
        '<path d="M3 10.5 12 3l9 7.5"></path>',
        '<path d="M5 9.5V21h14V9.5"></path>',
        '<path d="M10 21v-6h4v6"></path>'
      )
    },
    {
      nome: 'Visitas de Imóveis',
      icone: svg(
        '<path d="M3 10.5 12 3l9 7.5"></path>',
        '<path d="M5 9.5V21h14V9.5"></path>',
        '<path d="M10 21v-6h4v6"></path>'
      )
    },
    {
      nome: 'Locação',
      icone: svg(
        '<circle cx="7.5" cy="15.5" r="4"></circle>',
        '<path d="m10.5 12.5 9-9"></path>',
        '<path d="m16 7 3 3"></path>',
        '<path d="m14 9 2 2"></path>'
      )
    },
    {
      nome: 'Financeiro',
      icone: svg(
        '<rect x="2.5" y="6" width="19" height="12" rx="2"></rect>',
        '<circle cx="12" cy="12" r="2.5"></circle>',
        '<path d="M6 9.5v5M18 9.5v5"></path>'
      )
    },
    {
      nome: 'Crédito imobiliário',
      icone: svg(
        '<path d="M3 9 12 4l9 5"></path>',
        '<path d="M4 9h16"></path>',
        '<path d="M6 9v8M10 9v8M14 9v8M18 9v8"></path>',
        '<path d="M3 20h18"></path>'
      )
    },
    {
      nome: 'Documentação e cartório',
      icone: svg(
        '<path d="M14 3H6v18h12V7z"></path>',
        '<path d="M14 3v4h4"></path>',
        '<path d="M9 12h6M9 16h6"></path>'
      )
    },
    {
      nome: 'Avaliação de imóveis',
      icone: svg(
        '<path d="m3 17 14-14 4 4L7 21z"></path>',
        '<path d="m7 13 2 2M10 10l2 2M13 7l2 2"></path>'
      )
    },
    {
      nome: 'Atendimento / SAC',
      icone: svg(
        '<path d="M4 15v-3a8 8 0 0 1 16 0v3"></path>',
        '<rect x="3" y="14" width="4" height="6" rx="1.5"></rect>',
        '<rect x="17" y="14" width="4" height="6" rx="1.5"></rect>'
      )
    },
    {
      nome: 'Pós-venda',
      icone: svg(
        '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"></path>',
        '<path d="m8.5 11.5 2.5 2 4.5-4"></path>'
      )
    },
    {
      nome: 'Prestadores de serviços',
      icone: svg(
        '<rect x="9" y="3" width="6" height="5" rx="1"></rect>',
        '<rect x="3" y="16" width="6" height="5" rx="1"></rect>',
        '<rect x="15" y="16" width="6" height="5" rx="1"></rect>',
        '<path d="M12 8v4M6 16v-4h12v4"></path>'
      )
    },
    {
      nome: 'Imóveis de Leilão',
      icone: svg(
        '<path d="m14 3 7 7-3 3-7-7z"></path>',
        '<path d="m11 6-8 8v5h5l8-8"></path>',
        '<path d="M8 21h13"></path>'
      )
    },
    { grupo: 'Direção e gestão', emoji: '👔' },
    {
      nome: 'Diretoria / Presidência',
      icone: svg(
        '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"></path>'
      )
    },
    {
      nome: 'Planejamento e projetos',
      icone: svg(
        '<rect x="3" y="5" width="18" height="16" rx="2"></rect>',
        '<path d="M3 10h18M8 3v4M16 3v4"></path>',
        '<path d="M7 14h3v3H7z"></path>'
      )
    },
    {
      nome: 'Qualidade e processos',
      icone: svg(
        '<circle cx="12" cy="12" r="9"></circle>',
        '<circle cx="12" cy="12" r="5"></circle>',
        '<circle cx="12" cy="12" r="1"></circle>'
      )
    },
    {
      nome: 'Expansão e novas cidades',
      icone: svg(
        '<path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"></path>',
        '<circle cx="12" cy="10" r="2"></circle>',
        '<path d="M4 21h16"></path>'
      )
    },
    {
      nome: 'Análise SWOT',
      icone: svg(
        '<rect x="3" y="3" width="18" height="18" rx="2"></rect>',
        '<path d="M12 3v18M3 12h18"></path>'
      )
    },
    { grupo: 'Pessoas & contratação', emoji: '📋' },
    {
      nome: 'Cadastros',
      chave: 'cadastros',
      icone: svg(
        '<rect x="3" y="4" width="18" height="16" rx="2"></rect>',
        '<circle cx="9" cy="11" r="2.5"></circle>',
        '<path d="M5.5 17a3.5 3.5 0 0 1 7 0"></path>',
        '<path d="M15 9h3M15 12h3M15 15h2"></path>'
      )
    },
    {
      nome: 'Colaboradores da Rede',
      chave: 'colaboradores',
      icone: svg(
        '<circle cx="12" cy="8" r="3.5"></circle>',
        '<path d="M5 20a7 7 0 0 1 14 0"></path>'
      )
    },
    {
      nome: 'Recursos humanos',
      icone: svg(
        '<circle cx="9" cy="8" r="3.5"></circle>',
        '<path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path>',
        '<path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"></path>'
      )
    },
    {
      nome: 'Treinamento · Universidade',
      icone: svg(
        '<path d="M2 9l10-5 10 5-10 5z"></path>',
        '<path d="M6 11v5c3 2.5 9 2.5 12 0v-5"></path>',
        '<path d="M22 9v5"></path>'
      )
    },
    {
      nome: 'Comunicação interna',
      icone: svg(
        '<path d="M3 5h12v8H8l-4 3v-3H3z"></path>',
        '<path d="M15 9h6v8h-1v3l-4-3h-4v-4"></path>'
      )
    },
    { grupo: 'Jurídico, contas e riscos', emoji: '⚖️' },
    {
      nome: 'Jurídico',
      icone: svg(
        '<path d="M12 3v18M7 21h10M5 7h14"></path>',
        '<path d="m5 7-3 7a3 3 0 0 0 6 0z"></path>',
        '<path d="m19 7-3 7a3 3 0 0 0 6 0z"></path>'
      )
    },
    {
      nome: 'Contabilidade e fiscal',
      icone: svg(
        '<rect x="5" y="2.5" width="14" height="19" rx="2"></rect>',
        '<path d="M8 6.5h8v3H8z"></path>',
        '<path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01"></path>'
      )
    },
    {
      nome: 'Cobrança',
      icone: svg(
        '<rect x="4" y="3" width="16" height="18" rx="2"></rect>',
        '<path d="M14.5 8.5h-3.5a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9.5M12 7v1.5M12 14.5V16"></path>'
      )
    },
    {
      nome: 'Auditoria interna',
      icone: svg(
        '<circle cx="11" cy="11" r="7"></circle>',
        '<path d="m20 20-4-4"></path>',
        '<path d="m8.5 11 2 2 3.5-3.5"></path>'
      )
    },
    { grupo: 'Tecnologia', emoji: '🔧' },
    {
      nome: 'Facilities e manutenção',
      icone: svg(
        '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"></path>',
        '<path d="M14.5 6.5 17 4l3 3-2.5 2.5"></path>'
      )
    },
    {
      nome: 'Segurança da informação',
      icone: svg(
        '<rect x="4" y="10" width="16" height="11" rx="2"></rect>',
        '<path d="M8 10V7a4 4 0 0 1 8 0v3"></path>'
      )
    },
    {
      nome: 'Suporte técnico / Help desk',
      icone: svg(
        '<circle cx="12" cy="12" r="9"></circle>',
        '<circle cx="12" cy="12" r="4"></circle>',
        '<path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"></path>'
      )
    },
    {
      nome: 'Dados e indicadores (BI)',
      icone: svg(
        '<path d="M3 3v18h18"></path>',
        '<path d="M7 16v-4M11 16V8M15 16v-6M19 16V5"></path>'
      )
    },
    {
      nome: 'Produto e inovação',
      icone: svg(
        '<path d="M9 18h6M10 21h4"></path>',
        '<path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"></path>'
      )
    },
    {
      nome: 'Teste do site',
      icone: svg(
        '<rect x="3" y="4" width="18" height="13" rx="2"></rect>',
        '<path d="M8 21h8M12 17v4"></path>',
        '<path d="m9 10 2 2 4-4"></path>'
      )
    },
    {
      nome: 'Infraestrutura',
      icone: svg(
        '<rect x="3" y="4" width="18" height="6" rx="2"></rect>',
        '<rect x="3" y="14" width="18" height="6" rx="2"></rect>',
        '<path d="M7 7h.01M7 17h.01M12 7h5M12 17h5"></path>'
      )
    },
    { grupo: 'Operações em geral', emoji: '🛒' },
    {
      nome: 'Compras',
      icone: svg(
        '<circle cx="9" cy="20" r="1.5"></circle>',
        '<circle cx="18" cy="20" r="1.5"></circle>',
        '<path d="M2 3h3l2.5 12h11.5l2-8H6"></path>'
      )
    },
    {
      nome: 'Fornecedores',
      icone: svg(
        '<path d="M2 6h12v10H2z"></path>',
        '<path d="M14 9h4l4 4v3h-8"></path>',
        '<circle cx="6" cy="18" r="2"></circle>',
        '<circle cx="18" cy="18" r="2"></circle>'
      )
    },
    { grupo: 'Marketing', emoji: '📸' },
    {
      nome: 'Email Marketing',
      icone: svg(
        '<rect x="3" y="5" width="18" height="14" rx="2"></rect>',
        '<path d="m3 6 9 7 9-7"></path>'
      )
    },
    {
      nome: 'Instagram',
      icone: svg(
        '<rect x="3" y="3" width="18" height="18" rx="5"></rect>',
        '<circle cx="12" cy="12" r="4"></circle>',
        '<path d="M17.5 6.5h.01"></path>'
      )
    },
    {
      nome: 'Facebook',
      icone: svg(
        '<circle cx="12" cy="12" r="9.5"></circle>',
        '<path d="M13.5 21V13h2.5l.4-3H13.5V8.5c0-.9.3-1.5 1.6-1.5H16.5V4.4a17 17 0 0 0-2.2-.1C12 4.3 10.5 5.7 10.5 8.2V10H8v3h2.5v8"></path>'
      )
    },
    {
      nome: 'TikTok',
      icone: svg(
        '<path d="M14 3v12a4 4 0 1 1-4-4"></path>',
        '<path d="M14 3c.5 2.8 2.4 4.6 5 5"></path>'
      )
    },
    {
      nome: 'YouTube',
      icone: svg(
        '<rect x="2.5" y="5.5" width="19" height="13" rx="4"></rect>',
        '<path d="m10 9 5 3-5 3z"></path>'
      )
    },
    {
      nome: 'WhatsApp',
      icone: svg(
        '<path d="M4 20l1.3-4A8.5 8.5 0 1 1 8.5 19z"></path>',
        '<path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.8-2.8l.8-1-1-2z"></path>'
      )
    },
    {
      nome: 'LinkedIn',
      icone: svg(
        '<rect x="3" y="3" width="18" height="18" rx="3"></rect>',
        '<path d="M8 10.5V17M8 7.5h.01M12 17v-6.5M12 13.5a2.5 2.5 0 0 1 5 0V17"></path>'
      )
    },
    {
      nome: 'Kwai',
      icone: svg(
        '<rect x="2.5" y="7" width="13" height="10" rx="2.5"></rect>',
        '<path d="m15.5 11 6-3.5v9l-6-3.5"></path>'
      )
    },
    {
      nome: 'X (Twitter)',
      icone: svg(
        '<path d="M4 4l16 16M20 4 4 20"></path>'
      )
    },
    {
      nome: 'Threads',
      icone: svg(
        '<path d="M17 8.5C16 5.8 14.2 4 11.8 4 7.5 4 5 7.5 5 12s2.5 8 6.8 8c3.4 0 5.7-2 5.7-4.7 ' +
          '0-2.6-2.2-3.8-5-3.8-2 0-3.3 1-3.3 2.3s1.1 2.2 2.6 2.2c2.4 0 3.6-2 3.4-5.5"></path>'
      )
    },
    {
      nome: 'Pinterest',
      icone: svg(
        '<circle cx="12" cy="12" r="9.5"></circle>',
        '<path d="M11 21l2-8.5"></path>',
        '<path d="M10 13.5c-1-.8-1.4-2-1.2-3.3.4-2.4 2.6-3.8 4.8-3.4 2.2.4 3.4 2.4 3 4.6-.4 2.3-2 3.8-3.9 3.3"></path>'
      )
    },
    {
      nome: 'Eventos',
      icone: svg(
        '<path d="M4 20 9 8l7 7z"></path>',
        '<path d="M14 4v2M19 9h2M17.5 5.5 16 7M12 2l.5 1.5M21 13l-1.5.5"></path>'
      )
    },
    {
      nome: 'Fotos digitais',
      icone: svg(
        '<rect x="3" y="5" width="18" height="14" rx="2"></rect>',
        '<circle cx="9" cy="10" r="1.5"></circle>',
        '<path d="m21 15-5-5L5 19"></path>'
      )
    },
    {
      nome: 'Vídeos digitais',
      icone: svg(
        '<rect x="2.5" y="6" width="13" height="12" rx="2"></rect>',
        '<path d="m15.5 10 6-3v10l-6-3z"></path>'
      )
    },
  ];

  // Categorias do menu lateral: cada grupo recebe os setores listados abaixo dele.
  const categorias = [];
  SETORES.forEach(s => {
    if (s.grupo) categorias.push({ nome: s.grupo, emoji: s.emoji, setores: [] });
    else categorias.at(-1).setores.push(s);
  });
  // Endereço curto de cada categoria/setor, usado nas rotas #/setor/<chave>.
  const chave = txt => txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' e ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // Ícones 3D dos cards de setor (emoji do sistema; o mesmo desenho do mockup do gestor).
  const EMOJI_SETOR = {
    'Compradores': '🛍️', 'Locatários': '🗝️', 'Distribuir Cliente': '🔀', 'Todas equipes': '👥', 'Vendas imóveis': '🏡', 'Visitas de Imóveis': '🏠', 'Locação': '🔑', 'Financeiro': '💰', 'Captação de imóveis': '🏠',
    'Crédito imobiliário': '🏦', 'Documentação e cartório': '📄', 'Avaliação de imóveis': '📐',
    'Atendimento / SAC': '🎧', 'Pós-venda': '💙', 'Prestadores de serviços': '🤝',
    'Propostas': '📝', 'Escrituras e Registros': '📑', 'Imóveis de Leilão': '🔨',
    'Diretoria / Presidência': '👔', 'Planejamento e projetos': '📅', 'Qualidade e processos': '✅',
    'Expansão e novas cidades': '🗺️', 'Análise SWOT': '📊',
    'Cadastros': '📋', 'Colaboradores da Rede': '🧑‍💼', 'Recursos humanos': '👥', 'Treinamento · Universidade': '🎓', 'Comunicação interna': '📢',
    'Jurídico': '⚖️', 'Contabilidade e fiscal': '🧾', 'Cobrança': '💳', 'Auditoria interna': '🔍',
    'Facilities e manutenção': '🔧', 'Segurança da informação': '🔒', 'Suporte técnico / Help desk': '🛠️',
    'Dados e indicadores (BI)': '📈', 'Produto e inovação': '💡',
    'Teste do site': '🧪', 'Infraestrutura': '☁️',
    'Compras': '🛒', 'Fornecedores': '🚚',
    'Email Marketing': '📧', 'Eventos': '🎉', 'Fotos digitais': '🖼️', 'Vídeos digitais': '🎬',
    'Instagram': '📸', 'Facebook': '👍', 'TikTok': '🎵', 'YouTube': '▶️', 'WhatsApp': '📱',
    'LinkedIn': '💼', 'Kwai': '🎬', 'X (Twitter)': '✖️', 'Threads': '🧵', 'Pinterest': '📌'
  };
  // Redes sociais do Marketing usam o logo oficial (arquivo local), em vez do emoji do sistema.
  const LOGO_REDE = {
    'Instagram': 'instagram',
    'Facebook': 'facebook',
    'TikTok': 'tiktok',
    'YouTube': 'youtube',
    'WhatsApp': 'whatsapp',
    'LinkedIn': 'linkedin',
    'Kwai': 'kwai',
    'X (Twitter)': 'x',
    'Threads': 'threads',
    'Pinterest': 'pinterest'
  };
  const catalogo = categorias.map(c => ({
    nome: c.nome,
    chave: chave(c.nome),
    emoji: c.emoji,
    setores: c.setores.map(s => ({
      nome: s.nome,
      role: s.role, // tela de uma role: a faixa azul mostra só o nome dela (ADM.caminho)
      chave: s.chave || chave(s.nome),
      icone: s.icone,
      emoji: EMOJI_SETOR[s.nome] || '🏢',
      logo: LOGO_REDE[s.nome] ? LS.asset('redes/' + LOGO_REDE[s.nome] + '.svg') : ''
    }))
  }));
  const grupoCadastros = catalogo.find(cat => cat.setores.some(setor => setor.chave === 'cadastros'));
  const setorCadastros = grupoCadastros?.setores.find(setor => setor.chave === 'cadastros');

  const abertas = new Set();
  const formatoData = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  function dataHora(data) {
    const partes = Object.fromEntries(formatoData.formatToParts(data).map(({ type, value }) => [type, value]));
    const dia = partes.weekday.split('-')[0];
    const semana = dia[0].toUpperCase() + dia.slice(1);
    const mes = partes.month.replace('.', '');
    return `${semana}, ${partes.day} ${mes} ${partes.year} · ${partes.hour}:${partes.minute}`;
  }

  function categoria(cat, ativa, setorAtivo) {
    const selecionada = cat.chave === ativa;
    const itens = cat.setores.map(setor => {
      const atual = setor.chave === setorAtivo;
      const icone = setor.logo
        ? `<img class="db-setor-logo" src="${esc(setor.logo)}" alt="" aria-hidden="true">`
        : setor.icone.replace('<svg ', '<svg aria-hidden="true" ');
      return `<button type="button" class="db-setor${atual ? ' on' : ''}" data-act="adm-setor"
        data-v="${setor.chave}"${atual ? ' aria-current="page"' : ''}>
        ${icone}
        <span>${esc(setor.nome)}</span>
      </button>`;
    });

    return `<details class="db-cat${selecionada ? ' on' : ''}" data-chave="${cat.chave}"
      ${selecionada || (!ativa && abertas.has(cat.chave)) ? 'open' : ''}>
      <summary class="db-grupo">
        <button type="button" class="db-grupo-nome" data-act="adm-setor" data-v="${cat.chave}">
          ${esc(cat.nome)}
        </button>
      </summary>
      ${itens.join('')}
    </details>`;
  }

  document.addEventListener('toggle', ev => {
    const item = ev.target;
    if (!item.matches?.('.db-cat') || !item.isConnected) return;
    if (item.open) {
      // Acordeão: só uma categoria fica aberta por vez.
      abertas.clear();
      abertas.add(item.dataset.chave);
      document.querySelectorAll('.db-cat[open]').forEach(outro => {
        if (outro !== item) outro.open = false;
      });
    } else {
      abertas.delete(item.dataset.chave);
    }
  }, true);

  // A seta da categoria abre a lista e já troca o painel para os cards daquele grupo.
  // O nome da categoria continua com a navegação própria (botão .db-grupo-nome).
  document.addEventListener('click', ev => {
    const summary = ev.target.closest?.('.db-cat > summary');
    if (!summary || ev.target.closest('.db-grupo-nome')) return;
    const cat = summary.parentElement;
    if (cat.open) return;
    const rota = 'setor/' + cat.dataset.chave;
    if (LS.rota() !== rota) LS.ir(rota);
  });

  // Menu do módulo (ex.: Colaboradores): as telas dele no alto da barra lateral, com o mesmo desenho dos setores.
  const menuDoModulo = ({ titulo, itens }) => `<nav class="db-modulo" aria-label="Menu de ${esc(titulo)}">
      <div class="db-grupo">${esc(titulo)}</div>
      ${itens.map(item => `<button type="button" class="db-setor${item.on ? ' on' : ''}" data-act="${esc(item.act || 'ir')}"
        data-v="${esc(item.v || '')}"${item.on ? ' aria-current="page"' : ''}>
        ${item.icone}
        <span>${esc(item.nome)}${item.selo ? `<small class="selo s-amarelo">${esc(item.selo)}</small>` : ''}</span>
      </button>`).join('')}
    </nav>`;

  // menu (opcional): { titulo, itens: [{ nome, v (rota), icone (SVG), on, act, selo }] }, desenhado acima dos setores.
  function adm({ conta, caminho, conteudo, grupo, setor, menu: doModulo = null }) {
    const menu = catalogo.map(cat => categoria(cat, grupo?.chave, setor?.chave)).join('');
    const agora = new Date();
    return `<div class="db-app">
      <aside class="db-lateral">
        <a class="db-marca" href="#/" aria-label="Início do Dashboard ADM">
          <img src="${LS.asset('logo-q.png')}" alt="Love Sale">
        </a>
        <div class="db-links">
          <a class="db-site" href="../index.html" aria-label="Voltar ao site" title="Voltar ao site">Voltar ao site</a>
          <a href="../app/kit/index.html">PROGRAMADORES AQUI</a>
        </div>
        ${doModulo ? menuDoModulo(doModulo) : ''}
        <nav aria-label="Setores da ADM">${menu}</nav>
      </aside>
      <main class="db-principal">
        <div class="faixa"></div>
        <header class="db-cab">
          <div class="db-cab-linha">
            <div class="db-cab-tit">${caminho}</div>
            <div class="db-cab-col">
              <div class="db-cab-dir">
                <div class="db-gestor">
                  <b>${esc(conta?.nome || 'Visitante')}</b>
                  <time datetime="${agora.toISOString()}">${esc(dataHora(agora))}</time>
                </div>
                <button type="button" class="btn contorno db-sair" data-act="sair">Sair</button>
              </div>
            </div>
          </div>
        </header>
        <div class="db-miolo${LS.app?.podeReiniciar?.() ? ' com-utilitarios' : ''}">${conteudo}</div>
      </main>
    </div>`;
  }

  LS.moldura = { adm, catalogo, grupoCadastros, setorCadastros };
})();
