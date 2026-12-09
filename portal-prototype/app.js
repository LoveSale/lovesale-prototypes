const GESTOR_PROTOTIPO_URL = "https://lovesale-gestor-prototype.vercel.app";
const LOGIN_USUARIO_DEMO = "Armando";
const LOGIN_SENHA_DEMO = "Amor121212";

const ICONES = {
  documento: '<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"></path>',
  grafico: '<rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M7 17v-4m5 4V7m5 10v-7"></path>',
  casa: '<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"></path>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M7 3v4m10-4v4M3 11h18m-14 4h3m4 0h3m-10 3h3"></path>',
  formatura: '<path d="m2 8 10-5 10 5-10 5zM5 10v7q7 6 14 0v-7M22 8v9"></path>',
  chaveInglesa: '<path d="M14 6a5 5 0 0 0-6 6L2 18a2.8 2.8 0 0 0 4 4l6-6a5 5 0 0 0 6-6l-3 3-4-4z"></path>',
  pessoas: '<circle cx="9" cy="7" r="3"></circle><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5v2"></path>',
  monitor: '<rect x="3" y="3" width="18" height="13" rx="2"></rect><path d="M9 16v5m6-5v5M6 21h12"></path>',
  contrato: '<path d="M11 4H4v17h17v-8M9 12l10-10 3 3-10 10-5 2z"></path>',
  megafone: '<path d="m4 9 12-5v16L4 15zM4 9H2v6h2m3 1 2 6h3l-2-5m9-8 3-2m-3 6h3m-3 4 3 2"></path>',
  carteira: '<path d="M20 8V5H5a2 2 0 0 1 0-4h13v4M3 3v16a2 2 0 0 0 2 2h16V8H5a2 2 0 0 1-2-2"></path><path d="M21 12h-6v5h6m-3-3h.01"></path>',
  robo: '<path d="M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"></path><path d="M9 10h.01M15 10h.01M9 15c1.8 1.3 4.2 1.3 6 0M12 1v3M1 12h3M20 12h3"></path>',
  equipe: '<circle cx="8" cy="8" r="3"></circle><circle cx="17" cy="9" r="2.5"></circle><path d="M3 20v-1a5 5 0 0 1 10 0v1M14 20v-1a4 4 0 0 1 7-2.6"></path>',
  rede: '<circle cx="6" cy="6" r="2.5"></circle><circle cx="18" cy="6" r="2.5"></circle><circle cx="12" cy="18" r="2.5"></circle><path d="M8 7.5 10 15M16 7.5 14 15M8.5 6h7"></path>',
  escudo: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"></path>',
  coracao: '<path d="M12 20.5s-7-4.5-9.5-9A5 5 0 0 1 12 7.5 5 5 0 0 1 21.5 11.5c-2.5 4.5-9.5 9-9.5 9z"></path>',
  sol: '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"></path>',
};

const PROMO_ICONES = { coracao: ICONES.coracao, rede: ICONES.rede, sol: ICONES.sol };

function iconeSvg(inner) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

const MODULOS = [
  { codigo: "C", nome: "Cadastros", icone: ICONES.documento, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Cadastro de pessoas" }, { nome: "Compradores" }, { nome: "Vendedores" }, { nome: "Corretores" },
    { nome: "Lideres/Equipe" }, { nome: "Fotógrafos de imóveis" }, { nome: "Investidores de leilão" },
    { nome: "Administradoras de locação" }, { nome: "Escreventes e cartórios de notas" }, { nome: "Cadastro de imóveis", opcoes: 2 },
  ] },
  { codigo: "E", nome: "Análise de crédito", icone: ICONES.grafico, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Do comprador", opcoes: 2 }, { nome: "Do locatário", opcoes: 2 }, { nome: "Do vendedor", opcoes: 2 },
    { nome: "Do imóvel", opcoes: 2 }, { nome: "Consulta rápida do SPC e Serasa", opcoes: 1 }, { nome: "Histórico", opcoes: 5 },
  ] },
  { codigo: "F", nome: "Imóveis todos os tipos", icone: ICONES.casa, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Casas" }, { nome: "Casas de condomínio" }, { nome: "Sobrados" }, { nome: "Apartamentos" },
    { nome: "Coberturas" }, { nome: "Flats" }, { nome: "Studios" }, { nome: "Kitnets / Lofts" },
    { nome: "Salas comerciais" }, { nome: "Lojas" }, { nome: "Pontos comerciais" },
    { nome: "Galpões / Barracão / Industriais" }, { nome: "Terrenos de todo tipo" },
    { nome: "Sítios / Chácaras / Pousadas" }, { nome: "Lançamentos / Em construção / Na planta" }, { nome: "Imóveis de leilão" },
  ] },
  { codigo: "K", nome: "Documentação de vendas", icone: ICONES.documento, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Documentos Vendas", opcoes: 12 }, { nome: "Documento Locação", opcoes: 3 }, { nome: "Diversos", opcoes: 2 },
  ] },
  { codigo: "D", nome: "Agendamento e visitações", icone: ICONES.calendario, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Agenda pessoal" }, { nome: "Tarefas corretor" }, { nome: "Visitas" },
  ] },
  { codigo: "T", nome: "Equipes", icone: ICONES.equipe, implementado: true, perfis: ["lider", "admin"] },
  { codigo: "U", nome: "Imóveis", icone: ICONES.casa, implementado: true, perfis: ["corretor", "lider", "admin", "proprietario", "comprador"] },
  { codigo: "V", nome: "Negociações", icone: ICONES.grafico, implementado: true, perfis: ["comprador", "corretor", "lider", "admin"] },
  { codigo: "W", nome: "Rede", icone: ICONES.rede, implementado: true },
  { codigo: "G", nome: "Treinamento", icone: ICONES.formatura, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Vendas", opcoes: 4 }, { nome: "Locações", opcoes: 2 }, { nome: "Leilões", opcoes: 1 }, { nome: "Outros", opcoes: 5 },
  ] },
  { codigo: "I", nome: "Sabedoria", icone: ICONES.formatura, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Pensamento do dia" }, { nome: "Espiritualidade" }, { nome: "Perguntas e respostas" },
  ] },
  { codigo: "M", nome: "Documentação imobiliária", icone: ICONES.documento, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Documentação pessoal" }, { nome: "Documentação do imóvel" }, { nome: "Certidões e consultas" },
    { nome: "Cartório e registro" }, { nome: "Financiamento e aprovação" }, { nome: "Modelos e checklists" },
  ] },
  { codigo: "Q", nome: "Outras ferramentas", icone: ICONES.chaveInglesa, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Calculadoras e simuladores", opcoes: 5 }, { nome: "Locação e administração", opcoes: 15 },
    { nome: "Jurídico", opcoes: 3 }, { nome: "Reuniões", opcoes: 3 }, { nome: "Suporte", opcoes: 3 },
  ] },
  { codigo: "B", nome: "Administração", icone: ICONES.pessoas, implementado: true, perfis: ["admin"] },
  { codigo: "J", nome: "Tecnologia", icone: ICONES.monitor, implementado: false, perfis: ["admin"], submodulos: [
    { nome: "Plano mestre de desenvolvimento" }, { nome: "Arquitetura técnica" }, { nome: "Banco de dados" },
    { nome: "Documentos de segurança" }, { nome: "Controle central de códigos" }, { nome: "Testes / Homologação" },
    { nome: "Infraestrutura" }, { nome: "APIs" }, { nome: "Governança / Controle tecnológico" },
    { nome: "Checklist de serviços de programação" }, { nome: "MVP" }, { nome: "Rotina de senhas" },
    { nome: "Infraestrutura do módulo financeiro" }, { nome: "Contrato de programação LOVE SALE" },
    { nome: "Segurança do aplicativo" }, { nome: "Cadastro de programadores juniores" },
    { nome: "Como utilizar WhatsApp na plataforma" }, { nome: "Configuração do serviço de e-mail" }, { nome: "Tabela de profissionais" },
  ] },
  { codigo: "L", nome: "Contratos LOVE SALE", icone: ICONES.contrato, implementado: false, perfis: ["admin"], submodulos: [
    { nome: "Adesão LOVE SALE" }, { nome: "Adesão de líderes" }, { nome: "Corretores" }, { nome: "Parceiros" },
    { nome: "Prestação de serviços de programadores" },
  ] },
  { codigo: "H", nome: "Marketing", icone: ICONES.megafone, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "E-mail Marketing", opcoes: 4 }, { nome: "Marketing do imóvel", opcoes: 10 },
  ] },
  { codigo: "N", nome: "Métricas e índices", icone: ICONES.grafico, implementado: false, perfis: ["corretor", "lider", "admin"], submodulos: [
    { nome: "Indicadores de desempenho" }, { nome: "Metas da equipe" }, { nome: "Conversão de leads" },
    { nome: "Indicadores do mercado" }, { nome: "Relatórios gerenciais" },
  ] },
  { codigo: "O", nome: "Financeiro", icone: ICONES.carteira, implementado: false, perfis: ["lider", "admin"], submodulos: [
    { nome: "Visão financeira" }, { nome: "Comissões" }, { nome: "Contas a pagar" }, { nome: "Contas a receber" },
    { nome: "Fluxo de caixa" }, { nome: "Extrato de pagamentos" }, { nome: "Notas e recibos" },
  ] },
  { codigo: "S", nome: "Módulo de IA", icone: ICONES.robo, implementado: false, perfis: ["admin"], submodulos: [
    { nome: "Financeiro" }, { nome: "Avaliação de Imóveis" }, { nome: "Atendimento (Chatbot)" },
    { nome: "Matching Comprador-Imóvel" }, { nome: "Análise de crédito" }, { nome: "Geração de Contratos" },
    { nome: "Moderação de Anúncio" }, { nome: "Precificação Dinâmica" }, { nome: "Gamificação Inteligente" }, { nome: "Captação por Voz" },
  ] },
  { codigo: "X", nome: "Dashboard do Gestor", icone: ICONES.escudo, implementado: true, perfis: ["admin"], externo: GESTOR_PROTOTIPO_URL },
];

const GRUPOS = [
  { id: "principais", titulo: "Principais", codigos: ["C", "E", "F", "K", "D", "T", "U", "V", "W"] },
  { id: "ferramentas", titulo: "Ferramentas", codigos: ["G", "I", "M", "Q"] },
  { id: "administracao", titulo: "Administração Love Sale", codigos: ["B", "J", "L", "H", "N", "O", "S", "X"] },
];

const PERFIS = [
  { valor: "todos", label: "Todos os módulos (sem filtro)" },
  { valor: "comprador", label: "Comprador" },
  { valor: "proprietario", label: "Proprietário" },
  { valor: "corretor", label: "Corretor" },
  { valor: "lider", label: "Líder" },
  { valor: "admin", label: "Administrador" },
];

const PROMOS = [
  { titulo: "SEMENTE DO BEM", texto: "Parte da comissão de imóveis selecionados vai para instituições de caridade.", icone: "coracao" },
  { titulo: "INDIQUE UM CORRETOR", texto: "Aumente seus ganhos.", icone: "rede" },
  { titulo: "PROGRAMA GRATIDÃO", texto: "Faça 2 vendas esse mês e ganhe R$500,00 na hora.", icone: "sol" },
];

const IMOVEIS = [
  { codigo: "LS-7F3A", tipo: "Apartamento", finalidade: "venda", preco: 480000, cidade: "São Paulo", bairro: "Vila Mariana", quartos: 2, suites: 1, banheiros: 2, vagas: 1, area: 68, icone: "🏢", corretor: "Marcos Lima", creci: "12345-SP", descricao: "Apartamento reformado, próximo ao metrô, sol da manhã e varanda gourmet." },
  { codigo: "LS-2C91", tipo: "Casa", finalidade: "venda", preco: 950000, cidade: "Campinas", bairro: "Cambuí", quartos: 3, suites: 1, banheiros: 3, vagas: 2, area: 180, icone: "🏡", corretor: "Juliana Freitas", creci: "33210-SP", descricao: "Casa térrea em condomínio fechado, quintal amplo e churrasqueira." },
  { codigo: "LS-9K44", tipo: "Apartamento", finalidade: "aluguel", preco: 2800, cidade: "São Paulo", bairro: "Pinheiros", quartos: 1, suites: 0, banheiros: 1, vagas: 1, area: 42, icone: "🏢", corretor: "Marcos Lima", creci: "12345-SP", descricao: "Studio mobiliado, prédio novo, academia e coworking no condomínio." },
  { codigo: "LS-5B02", tipo: "Cobertura", finalidade: "venda", preco: 1650000, cidade: "São Paulo", bairro: "Moema", quartos: 4, suites: 2, banheiros: 4, vagas: 3, area: 240, icone: "🏙️", corretor: "Patrícia Nunes", creci: "41087-SP", descricao: "Cobertura duplex com piscina privativa e vista para o parque." },
  { codigo: "LS-3D88", tipo: "Terreno", finalidade: "venda", preco: 320000, cidade: "Atibaia", bairro: "Jardim Paraíso", quartos: null, suites: null, banheiros: null, vagas: null, area: 500, icone: "🌳", corretor: "Juliana Freitas", creci: "33210-SP", descricao: "Terreno plano, pronto para construir, a 10 min do centro." },
  { codigo: "LS-6E17", tipo: "Apartamento", finalidade: "aluguel", preco: 3200, cidade: "Campinas", bairro: "Taquaral", quartos: 2, suites: 0, banheiros: 2, vagas: 1, area: 75, icone: "🏢", corretor: "Patrícia Nunes", creci: "41087-SP", descricao: "Apartamento próximo à lagoa, prédio com portaria 24h." },
];

const NEGOCIACOES = [
  { id: "NEG-2291", imovel: "LS-7F3A", valor: 460000, status: "azul", statusLabel: "Em andamento" },
  { id: "NEG-2190", imovel: "LS-2C91", valor: 920000, status: "verde", statusLabel: "Aceita" },
  { id: "NEG-2055", imovel: "LS-9K44", valor: 2600, status: "vermelho", statusLabel: "Cancelada" },
];

const EQUIPE = [
  { nome: "Marcos Lima", cidade: "São Paulo", imoveisAtivos: 8, desde: "03/2025" },
  { nome: "Juliana Freitas", cidade: "Campinas", imoveisAtivos: 5, desde: "07/2025" },
  { nome: "Patrícia Nunes", cidade: "São Paulo", imoveisAtivos: 11, desde: "01/2024" },
];

const REDE = [
  { nome: "Imóveis Vitória Ltda", cidade: "São Paulo", imoveis: 24 },
  { nome: "Grupo Horizonte Imóveis", cidade: "Campinas", imoveis: 12 },
  { nome: "Atibaia Negócios Imobiliários", cidade: "Atibaia", imoveis: 6 },
];

const ADMIN_PENDENTES = [
  { nome: "Rafael Costa", creci: "55210-SP", ha: "2 dias" },
  { nome: "Beatriz Souza", creci: "48223-SP", ha: "5 dias" },
];

function buscarModulo(codigo) {
  return MODULOS.find((m) => m.codigo === codigo);
}

function buscarImovel(codigo) {
  return IMOVEIS.find((i) => i.codigo === codigo);
}

function grupoIdDoModulo(codigo) {
  const grupo = GRUPOS.find((g) => g.codigos.includes(codigo));
  return grupo ? grupo.id : null;
}

function moduloVisivelPerfil(modulo) {
  return perfilAtual === "todos" || !modulo.perfis || modulo.perfis.includes(perfilAtual);
}

function moduloAcessivel(modulo) {
  return modulo.implementado && moduloVisivelPerfil(modulo);
}

function modulosVisiveis(codigos) {
  return codigos
    .map(buscarModulo)
    .filter(Boolean)
    .filter((m) => !m.perfis || perfilAtual === "todos" || m.perfis.includes(perfilAtual));
}

function labelPerfil(valor) {
  return (PERFIS.find((p) => p.valor === valor) || {}).label || valor;
}

let grupoAbertoId = "principais";
let moduloExpandidoCodigo = null;
let perfilAtual = "todos";
let BADGES = {};
const CHAVE_LOCAL_LOGIN = "lovesale_portal_logado";
const CHAVE_LOCAL_USUARIO_NOME = "lovesale_portal_usuario_nome";
const GOOGLE_CLIENT_ID = "767624694639-l52bv0uk4nchr4p1898nk8i6boao1q1s.apps.googleusercontent.com";
let logado = localStorage.getItem(CHAVE_LOCAL_LOGIN) === "1";
let usuarioLogadoNome = localStorage.getItem(CHAVE_LOCAL_USUARIO_NOME) || "Usuário Love Sale";

function recalcularBadges() {
  BADGES = {};
  const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  GRUPOS.forEach((grupo) => {
    modulosVisiveis(grupo.codigos).forEach((m, i) => { BADGES[m.codigo] = letras[i] || "?"; });
  });
}

function alternarGrupo(grupoId) {
  grupoAbertoId = grupoAbertoId === grupoId ? null : grupoId;
  renderizar();
}

function formatarAgora() {
  const agora = new Date();
  const dias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const dia = String(agora.getDate()).padStart(2, "0");
  const hora = String(agora.getHours()).padStart(2, "0");
  const min = String(agora.getMinutes()).padStart(2, "0");
  return `${dias[agora.getDay()]}, ${dia} ${meses[agora.getMonth()]} ${agora.getFullYear()} · ${hora}:${min}`;
}

function formatarData(iso) {
  const d = new Date(iso);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const hora = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dia}/${mes}/${d.getFullYear()} ${hora}:${min}`;
}

function formatarPreco(valor, finalidade) {
  const texto = valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  return finalidade === "aluguel" ? `${texto}/mês` : texto;
}

function rotaAtual() {
  const hash = location.hash.replace(/^#\/?/, "");
  const [tipo, valor] = hash.split("/");
  return { tipo: tipo || "inicio", valor };
}

function renderItemMenu(modulo) {
  const selecionado = moduloExpandidoCodigo === modulo.codigo;
  const linha = `
    <button type="button" data-rota="${modulo.codigo}" class="setor${selecionado ? " selecionado" : ""}">
      <span class="badge">${BADGES[modulo.codigo] || ""}</span>
      <span class="icone">${iconeSvg(modulo.icone)}</span>
      <span class="nome-modulo">${modulo.nome}</span>
    </button>
  `;
  if (!selecionado || !modulo.submodulos) return linha;
  return linha + modulo.submodulos.map((s) => s.opcoes
    ? `<div class="nav-sub-categoria"><span>${s.nome}</span><span class="contagem">${s.opcoes} opç${s.opcoes === 1 ? "ão" : "ões"}</span></div>`
    : `<button type="button" class="nav-sub" data-submodulo="${s.nome}">${s.nome}</button>`
  ).join("");
}

function renderMenu() {
  return GRUPOS.map((grupo) => {
    const aberto = grupoAbertoId === grupo.id;
    const itens = modulosVisiveis(grupo.codigos);
    if (itens.length === 0) return "";
    return `
      <button type="button" class="grupo-toggle" data-grupo="${grupo.id}" aria-expanded="${aberto}">
        <span class="grupo">${grupo.titulo}</span>
        <svg class="grupo-seta" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      ${aberto ? itens.map(renderItemMenu).join("") : ""}
    `;
  }).join("");
}

function renderCabecalho({ kicker, titulo, subtitulo }) {
  return `
    <div class="faixa"></div>
    <div class="cabecalho">
      <div class="cab-linha">
        <div>
          <div class="kicker">${kicker}</div>
          <h1>${titulo}</h1>
          <p class="subtitulo">${subtitulo}</p>
        </div>
        <div class="cab-dir">
          <span class="protegida">👤 Perfil: ${labelPerfil(perfilAtual)}</span>
          <div class="gestor">
            <strong>${usuarioLogadoNome}</strong>
            <span id="relogio">${formatarAgora()}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderTopo() {
  const iniciais = labelPerfil(perfilAtual).slice(0, 2).toUpperCase();
  return `
    <div class="topo">
      <label class="busca-caixa">
        <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"></circle><path d="m15 15 6 6"></path></svg>
        <input type="search" placeholder="Buscar por nome ou código…" data-aviso="Busca: só visual neste protótipo" readonly />
      </label>
      <div class="topo-acoes">
        <button type="button" class="icone-topo" data-aviso="Notificações: recurso ainda não implementado neste protótipo">
          <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0v7l-3 3h18l-3-3zM9 21h6"></path></svg>
        </button>
        <div class="avatar-perfil" title="Perfil: ${labelPerfil(perfilAtual)}">${iniciais}</div>
        <button type="button" id="botao-sair" class="icone-topo" title="Sair">
          <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="M16 17l5-5-5-5"></path><path d="M21 12H9"></path></svg>
        </button>
      </div>
    </div>
  `;
}

let loginMensagem = null;
let cadastroPerfil = "comprador";
let recuperacaoEnviada = false;

function renderLogin() {
  const mensagem = loginMensagem;
  loginMensagem = null;
  return `
    <div class="login-tela">
      <div class="login-card">
        <img src="assets/love-sale-logo.png" alt="Love Sale" class="login-logo" />
        <h1>Entrar</h1>
        <p class="subtitulo">Acesse sua conta Love Sale.</p>
        ${mensagem ? `<p class="login-sucesso">${mensagem}</p>` : ""}
        <form id="login-form">
          <p class="login-erro" id="login-erro"></p>
          <label class="login-campo">
            Usuário
            <input type="text" id="login-usuario" required placeholder="Usuário" autocomplete="username" />
          </label>
          <label class="login-campo">
            Senha
            <input type="password" id="login-senha" required placeholder="••••••••" autocomplete="current-password" />
          </label>
          <button type="submit" class="botao-primario login-entrar">Entrar</button>
        </form>
        <div class="login-divisor"><span>ou</span></div>
        <div id="google-signin-button" class="google-signin-container"></div>
        <p class="login-aviso-demo">Modo demonstração: acesso restrito ao usuário e senha de teste.</p>
        <div class="login-links">
          <button type="button" class="link-aviso" id="login-ir-recuperar">Esqueci minha senha</button>
          <button type="button" class="link-aviso" id="login-ir-cadastro">Ainda não tem uma conta? Cadastre-se</button>
        </div>
      </div>
    </div>
  `;
}

function ligarEventosLogin() {
  const form = document.getElementById("login-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const usuario = document.getElementById("login-usuario").value.trim();
      const senha = document.getElementById("login-senha").value;
      if (usuario !== LOGIN_USUARIO_DEMO || senha !== LOGIN_SENHA_DEMO) {
        document.getElementById("login-erro").textContent = "Usuário ou senha incorretos.";
        return;
      }
      logado = true;
      usuarioLogadoNome = "Usuário Love Sale";
      localStorage.setItem(CHAVE_LOCAL_LOGIN, "1");
      localStorage.setItem(CHAVE_LOCAL_USUARIO_NOME, usuarioLogadoNome);
      location.hash = "#/inicio";
    });
  }
  document.getElementById("login-ir-recuperar")?.addEventListener("click", () => {
    recuperacaoEnviada = false;
    location.hash = "#/recuperar-senha";
  });
  document.getElementById("login-ir-cadastro")?.addEventListener("click", () => {
    location.hash = "#/cadastro";
  });
  iniciarGoogleSignIn();
}

function iniciarGoogleSignIn(tentativas = 20) {
  const container = document.getElementById("google-signin-button");
  if (!container) return;
  if (!(window.google && window.google.accounts && window.google.accounts.id)) {
    if (tentativas > 0) setTimeout(() => iniciarGoogleSignIn(tentativas - 1), 150);
    return;
  }
  google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: aoReceberCredencialGoogle });
  google.accounts.id.renderButton(container, { theme: "outline", size: "large", width: 336, text: "continue_with" });
}

function aoReceberCredencialGoogle(resposta) {
  let payload;
  try {
    payload = JSON.parse(atob(resposta.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    document.getElementById("login-erro").textContent = "Não foi possível entrar com o Google.";
    return;
  }
  logado = true;
  usuarioLogadoNome = payload.name || payload.email || "Usuário Love Sale";
  localStorage.setItem(CHAVE_LOCAL_LOGIN, "1");
  localStorage.setItem(CHAVE_LOCAL_USUARIO_NOME, usuarioLogadoNome);
  location.hash = "#/inicio";
}

function renderCadastro() {
  const mostrarCreci = cadastroPerfil === "corretor";
  const mostrarCpf = cadastroPerfil === "proprietario" || cadastroPerfil === "comprador";
  return `
    <div class="login-tela">
      <div class="login-card">
        <img src="assets/love-sale-logo.png" alt="Love Sale" class="login-logo" />
        <h1>Criar conta</h1>
        <p class="subtitulo">Cadastre-se para acessar o portal Love Sale.</p>
        <form id="cadastro-form">
          <label class="login-campo">
            Nome completo
            <input type="text" id="cadastro-nome" required />
          </label>
          <label class="login-campo">
            E-mail
            <input type="email" id="cadastro-email" required />
          </label>
          <label class="login-campo">
            Senha
            <input type="password" id="cadastro-senha" required minlength="8" />
          </label>
          <label class="login-campo">
            Telefone
            <input type="tel" id="cadastro-telefone" required placeholder="(11) 99999-9999" />
          </label>
          <label class="login-campo">
            Perfil
            <select id="cadastro-perfil">
              <option value="comprador" ${cadastroPerfil === "comprador" ? "selected" : ""}>Comprador</option>
              <option value="proprietario" ${cadastroPerfil === "proprietario" ? "selected" : ""}>Proprietário</option>
              <option value="corretor" ${cadastroPerfil === "corretor" ? "selected" : ""}>Corretor</option>
            </select>
          </label>
          ${mostrarCreci ? `
          <label class="login-campo">
            Número do CRECI
            <input type="text" id="cadastro-creci-numero" required />
          </label>
          <label class="login-campo">
            Estado do CRECI
            <input type="text" id="cadastro-creci-estado" required placeholder="SP" maxlength="2" />
          </label>` : ""}
          ${mostrarCpf ? `
          <label class="login-campo">
            CPF/CNPJ
            <input type="text" id="cadastro-cpf" required />
          </label>` : ""}
          <button type="submit" class="botao-primario login-entrar">Cadastrar</button>
        </form>
        <p class="login-aviso-demo">Modo demonstração: nenhum cadastro é salvo de verdade neste protótipo.</p>
        <div class="login-links">
          <button type="button" class="link-aviso" id="cadastro-ir-login">Já tem uma conta? Entrar</button>
        </div>
      </div>
    </div>
  `;
}

function ligarEventosCadastro() {
  const selectPerfil = document.getElementById("cadastro-perfil");
  if (selectPerfil) {
    selectPerfil.addEventListener("change", () => {
      cadastroPerfil = selectPerfil.value;
      renderizar();
    });
  }
  const form = document.getElementById("cadastro-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      loginMensagem = "Cadastro realizado! Faça login para continuar.";
      location.hash = "#/login";
    });
  }
  document.getElementById("cadastro-ir-login")?.addEventListener("click", () => {
    location.hash = "#/login";
  });
}

function renderRecuperarSenha() {
  return `
    <div class="login-tela">
      <div class="login-card">
        <img src="assets/love-sale-logo.png" alt="Love Sale" class="login-logo" />
        <h1>Recuperar senha</h1>
        ${recuperacaoEnviada ? `
          <p class="subtitulo">Enviamos instruções de redefinição para o e-mail informado.</p>
          <p class="login-aviso-demo">Modo demonstração: nenhum e-mail real foi enviado neste protótipo.</p>
        ` : `
          <p class="subtitulo">Informe seu e-mail para receber instruções de redefinição de senha.</p>
          <form id="recuperar-form">
            <label class="login-campo">
              E-mail
              <input type="email" id="recuperar-email" required />
            </label>
            <button type="submit" class="botao-primario login-entrar">Enviar instruções</button>
          </form>
        `}
        <div class="login-links">
          <button type="button" class="link-aviso" id="recuperar-ir-login">Voltar para o login</button>
        </div>
      </div>
    </div>
  `;
}

function ligarEventosRecuperarSenha() {
  const form = document.getElementById("recuperar-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      recuperacaoEnviada = true;
      renderizar();
    });
  }
  document.getElementById("recuperar-ir-login")?.addEventListener("click", () => {
    location.hash = "#/login";
  });
}

function renderPromoCards() {
  return `
    <div class="promo-faixa">
      <div class="promo-grade">
        ${PROMOS.map((p) => `
          <button type="button" class="promo-card" data-aviso="Espaço promocional: ainda sem ação neste protótipo">
            <span class="promo-icone">${iconeSvg(PROMO_ICONES[p.icone])}</span>
            <span class="promo-card-texto">
              <strong>${p.titulo}</strong>
              <span>${p.texto}</span>
            </span>
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function renderCaminho(passos) {
  return `
    <div class="caminho">
      <a class="voltar" href="#/inicio">← Voltar</a>
      ${passos.map((p, i) => i === passos.length - 1
        ? `<span class="atual">${p}</span>`
        : `<span class="passo">${p}</span>`).join("")}
    </div>
  `;
}

function renderCardsPorGrupo() {
  return GRUPOS.map((grupo) => {
    const itens = modulosVisiveis(grupo.codigos);
    if (itens.length === 0) return "";
    return `
      <h2 class="secao-tit">${grupo.titulo}</h2>
      <div class="grade">
        ${itens.map((modulo) => `
          <div class="botao">
            <span class="badge">${BADGES[modulo.codigo] || ""}</span>
            <div class="circulo">${iconeSvg(modulo.icone)}</div>
            <p class="nome-card">${modulo.nome}</p>
            <button type="button" data-rota="${modulo.codigo}" class="abrir">Abrir</button>
          </div>
        `).join("")}
      </div>
    `;
  }).join("");
}

function rodape() {
  return `<div class="rodape"><span class="coracao-vermelho">♥</span> Rede de Negócios Imobiliários</div>`;
}

function renderPerfilDemo() {
  return `
    <div class="perfil-demo">
      <label for="perfil-select">Ver como perfil</label>
      <select id="perfil-select">
        ${PERFIS.map((p) => `<option value="${p.valor}" ${p.valor === perfilAtual ? "selected" : ""}>${p.label}</option>`).join("")}
      </select>
    </div>
  `;
}

function renderAcessoRestrito(modulo) {
  return `
    ${renderCabecalho({ kicker: "ACESSO RESTRITO", titulo: modulo.nome, subtitulo: "Esta tela não está disponível para o perfil selecionado" })}
    ${renderCaminho([modulo.nome])}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-body">
          <p>Perfil insuficiente. O módulo "${modulo.nome}" não aparece para o perfil <strong>${labelPerfil(perfilAtual)}</strong>. Troque o perfil no menu lateral para ver esta tela.</p>
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderInicio() {
  return `
    ${renderCabecalho({ kicker: "PORTAL LOVE SALE", titulo: "Bem-vindo(a) 👋", subtitulo: "Protótipo visual da tela inicial · módulos do menu lateral · dados de demonstração" })}
    <div class="conteudo">
      <div class="aviso-demo">Modo demonstração: o seletor "Ver como perfil" simula o que cada tipo de usuário vê, igual ao <code>visibleToPerfis</code> do projeto principal. Os módulos com tela de verdade (Imóveis, Negociações, Equipes, Rede, Administração) abrem páginas reais; os demais abrem a lista de submódulos, onde "Abrir" mostra um aviso (ainda sem tela própria).</div>
      ${renderCardsPorGrupo()}
      ${rodape()}
    </div>
  `;
}

function renderModuloSubmodulos(modulo) {
  const grupo = GRUPOS.find((g) => g.codigos.includes(modulo.codigo));
  return `
    ${renderCabecalho({ kicker: "PORTAL LOVE SALE", titulo: grupo ? grupo.titulo : modulo.nome, subtitulo: "Navegue pelos módulos e submódulos no menu lateral" })}
    ${renderCaminho([modulo.nome])}
    <div class="conteudo">
      <div class="modulo-cab">
        <div class="badge-grande">${BADGES[modulo.codigo] || ""}</div>
        <div class="modulo-cab-texto">
          <div class="modulo-cab-kicker">Módulo</div>
          <p class="modulo-cab-titulo">${modulo.nome}</p>
        </div>
        <button type="button" class="modulo-cab-toggle" data-toggle-submodulos="${modulo.codigo}">
          ${moduloExpandidoCodigo === modulo.codigo ? "Ocultar submódulos" : "Mostrar submódulos"}
        </button>
      </div>
      <div class="submodulos-grade">
        ${(modulo.submodulos || []).map((s, i) => `
          <div class="submodulo-card">
            <span class="submodulo-num">${i + 1}</span>
            <p class="submodulo-nome">${s.nome}</p>
            ${s.opcoes
              ? `<span class="submodulo-opcoes">${s.opcoes} opç${s.opcoes === 1 ? "ão" : "ões"}</span>`
              : `<button type="button" class="submodulo-abrir" data-aviso="${s.nome}: ainda sem tela de demonstração neste protótipo">Abrir →</button>`
            }
          </div>
        `).join("")}
      </div>
      ${rodape()}
    </div>
  `;
}

function renderImoveis() {
  return `
    ${renderCabecalho({ kicker: "CATÁLOGO", titulo: "Imóveis", subtitulo: "Exemplo de catálogo visto pelo perfil " + labelPerfil(perfilAtual) })}
    ${renderCaminho(["Imóveis"])}
    <div class="conteudo">
      <div class="catalogo-grade">
        ${IMOVEIS.map((im) => `
          <a class="imovel-card" href="#/imovel/${im.codigo}">
            <div class="capa">${im.icone}</div>
            <div class="corpo">
              <span class="pill ${im.finalidade === "venda" ? "verde" : "azul"}">${im.finalidade === "venda" ? "Venda" : "Aluguel"}</span>
              <p class="preco">${formatarPreco(im.preco, im.finalidade)}</p>
              <p class="endereco">${im.bairro}, ${im.cidade}</p>
              <div class="specs">
                ${im.quartos != null ? `<span>🛏️ ${im.quartos}</span>` : ""}
                ${im.banheiros != null ? `<span>🚿 ${im.banheiros}</span>` : ""}
                ${im.vagas != null ? `<span>🚗 ${im.vagas}</span>` : ""}
                <span>📐 ${im.area}m²</span>
              </div>
            </div>
          </a>
        `).join("")}
      </div>
      ${rodape()}
    </div>
  `;
}

function renderImovelDetalhe(codigo) {
  const im = buscarImovel(codigo);
  if (!im) {
    location.hash = "#/modulo/U";
    return "";
  }
  return `
    ${renderCabecalho({ kicker: "ANÚNCIO", titulo: im.codigo, subtitulo: `${im.tipo} · ${im.bairro}, ${im.cidade}` })}
    <div class="caminho">
      <a class="voltar" href="#/modulo/U">← Voltar</a>
      <a class="passo" href="#/modulo/U">Imóveis</a>
      <span class="atual">${im.codigo}</span>
    </div>
    <div class="conteudo">
      <div class="imovel-detalhe">
        <div>
          <div class="capa-grande">${im.icone}</div>
          <div class="panel">
            <div class="panel-head"><h2>Descrição</h2></div>
            <div class="panel-body">
              <p>${im.descricao}</p>
              <div class="specs" style="margin-top:12px">
                ${im.quartos != null ? `<span>🛏️ ${im.quartos} quartos${im.suites ? ` (${im.suites} suíte)` : ""}</span>` : ""}
                ${im.banheiros != null ? `<span>🚿 ${im.banheiros} banheiros</span>` : ""}
                ${im.vagas != null ? `<span>🚗 ${im.vagas} vagas</span>` : ""}
                <span>📐 ${im.area}m²</span>
              </div>
            </div>
          </div>
        </div>
        <div class="coluna-fixa">
          <div class="panel">
            <div class="panel-body">
              <span class="pill ${im.finalidade === "venda" ? "verde" : "azul"}">${im.finalidade === "venda" ? "Venda" : "Aluguel"}</span>
              <p class="preco" style="font-size:26px;margin:10px 0 18px">${formatarPreco(im.preco, im.finalidade)}</p>
              <button type="button" class="botao-primario" style="width:100%;margin-bottom:10px" data-aviso="Tenho interesse: ação de exemplo, sem backend neste protótipo">Tenho interesse</button>
              <button type="button" class="botao-secundario" style="width:100%;margin-bottom:10px" data-aviso="Abriria o WhatsApp do corretor neste protótipo">Falar no WhatsApp</button>
              <button type="button" class="botao-secundario" style="width:100%" data-aviso="Favoritar: ação de exemplo, sem backend neste protótipo">♡ Favoritar</button>
              <hr style="border:none;border-top:1px solid var(--borda);margin:18px 0" />
              <p style="margin:0;font-weight:700">${im.corretor}</p>
              <p style="margin:2px 0 0;color:var(--texto-apoio);font-size:13px">CRECI ${im.creci}</p>
            </div>
          </div>
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderNegociacoes() {
  return `
    ${renderCabecalho({ kicker: "NEGOCIAÇÕES", titulo: "Negociações", subtitulo: "Exemplo de listagem vista pelo perfil " + labelPerfil(perfilAtual) })}
    ${renderCaminho(["Negociações"])}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-head"><h2>Propostas em andamento</h2></div>
        <div class="panel-body">
          ${NEGOCIACOES.map((n) => `
            <div class="linha-lista">
              <div>
                <strong>${n.id}</strong>
                <p style="margin:2px 0 0;color:var(--texto-apoio);font-size:13px">Imóvel ${n.imovel} · ${n.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}</p>
              </div>
              <span class="pill ${n.status}">${n.statusLabel}</span>
            </div>
          `).join("")}
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderEquipes() {
  return `
    ${renderCabecalho({ kicker: "MINHA EQUIPE", titulo: "Equipes", subtitulo: "Exemplo de listagem vista pelo perfil " + labelPerfil(perfilAtual) })}
    ${renderCaminho(["Equipes"])}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-head"><h2>Membros</h2></div>
        <div class="panel-body">
          ${EQUIPE.map((m) => `
            <div class="linha-lista">
              <div>
                <strong>${m.nome}</strong>
                <p style="margin:2px 0 0;color:var(--texto-apoio);font-size:13px">${m.cidade} · na equipe desde ${m.desde}</p>
              </div>
              <span class="pill azul">${m.imoveisAtivos} imóveis ativos</span>
            </div>
          `).join("")}
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderRede() {
  return `
    ${renderCabecalho({ kicker: "REDE DE PARCEIROS", titulo: "Rede", subtitulo: "Exemplo de listagem vista pelo perfil " + labelPerfil(perfilAtual) })}
    ${renderCaminho(["Rede"])}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-head"><h2>Imobiliárias parceiras</h2></div>
        <div class="panel-body">
          ${REDE.map((r) => `
            <div class="linha-lista">
              <div>
                <strong>${r.nome}</strong>
                <p style="margin:2px 0 0;color:var(--texto-apoio);font-size:13px">${r.cidade}</p>
              </div>
              <span class="pill neutro">${r.imoveis} imóveis publicados</span>
            </div>
          `).join("")}
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderAdministracao() {
  return `
    ${renderCabecalho({ kicker: "ADMINISTRAÇÃO", titulo: "Administração", subtitulo: "Exemplo de listagem vista pelo perfil " + labelPerfil(perfilAtual) })}
    ${renderCaminho(["Administração"])}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-head"><h2>Corretores pendentes de aprovação</h2></div>
        <div class="panel-body">
          ${ADMIN_PENDENTES.map((c) => `
            <div class="linha-lista">
              <div>
                <strong>${c.nome}</strong>
                <p style="margin:2px 0 0;color:var(--texto-apoio);font-size:13px">CRECI ${c.creci} · cadastrado há ${c.ha}</p>
              </div>
              <span class="pill azul">Aguardando</span>
            </div>
          `).join("")}
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

const PAGINAS_MODULO = {
  U: renderImoveis,
  V: renderNegociacoes,
  T: renderEquipes,
  W: renderRede,
  B: renderAdministracao,
};

function renderModulo(codigo) {
  const modulo = buscarModulo(codigo);
  if (!modulo) {
    location.hash = "#/inicio";
    return "";
  }
  moduloExpandidoCodigo = codigo;
  const grupoId = grupoIdDoModulo(codigo);
  if (grupoId) grupoAbertoId = grupoId;
  if (!moduloVisivelPerfil(modulo)) {
    return renderAcessoRestrito(modulo);
  }
  if (modulo.implementado) {
    const pagina = PAGINAS_MODULO[codigo];
    if (!pagina) {
      location.hash = "#/inicio";
      return "";
    }
    return pagina();
  }
  return renderModuloSubmodulos(modulo);
}

const LIMITE_TESTES = 20;
const CHAVE_LOCAL_TESTES = "lovesale_testes_armando_portal";
const USUARIO_DEMO = "Usuário Love Sale";

let testesCache = [];
let testesMenuAberto = false;
let testesPainelAberto = false;
let testesPopupAberto = false;
let testesStatus = "idle";
let testesRotaAnterior = "#/inicio";
let testesFiltroModulo = "todos";
let testesFiltroSituacao = "abertos";
let testesSalvarTimer = null;

function gerarIdTeste() {
  return "t-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function infoPagina() {
  const rota = rotaAtual();
  if (rota.tipo === "modulo") {
    const modulo = buscarModulo(rota.valor);
    if (!modulo) return { chave: "inicio", rotulo: "Início", modulo: "Portal" };
    return { chave: `modulo-${modulo.codigo}`, rotulo: modulo.nome, modulo: modulo.nome };
  }
  if (rota.tipo === "imovel") {
    const im = buscarImovel(rota.valor);
    return { chave: `imovel-${rota.valor}`, rotulo: im ? `Imóvel ${im.codigo}` : "Imóvel", modulo: "Imóveis" };
  }
  return { chave: "inicio", rotulo: "Início", modulo: "Portal" };
}

function testesDaPagina(chave) {
  return testesCache
    .filter((t) => t.tela_id === chave && !t.apagado)
    .sort((a, b) => (a.concluido === b.concluido ? a.ordem - b.ordem : a.concluido ? 1 : -1));
}

function testesAbertosDaPagina(chave) {
  return testesCache.filter((t) => t.tela_id === chave && !t.apagado && !t.concluido && t.linha_1.trim());
}

function salvarLocalTestes() {
  try { localStorage.setItem(CHAVE_LOCAL_TESTES, JSON.stringify(testesCache)); } catch {}
}

function mesclarTestes(doServidor) {
  const porId = new Map();
  testesCache.forEach((t) => porId.set(t.id, t));
  doServidor.forEach((t) => {
    const atual = porId.get(t.id);
    if (!atual || (t.ts || 0) >= (atual.ts || 0)) porId.set(t.id, { ...t, sincronizado: true });
  });
  testesCache = Array.from(porId.values());
}

async function carregarTestes() {
  try {
    const local = localStorage.getItem(CHAVE_LOCAL_TESTES);
    if (local) testesCache = JSON.parse(local);
  } catch { testesCache = []; }
  try {
    const resposta = await fetch("/api/testes", { cache: "no-store" });
    if (resposta.ok) {
      const dados = await resposta.json();
      mesclarTestes(dados.testes || []);
      salvarLocalTestes();
    }
  } catch {}
}

function atualizarIndicadorStatus() {
  const el = document.getElementById("testes-status");
  if (!el) return;
  el.textContent = testesStatus === "salvando" ? "Salvando…" : testesStatus === "offline" ? "Sem conexão, tentando de novo" : testesStatus === "salvo" ? "Salvo ✓" : "";
}

async function enviarTeste(teste) {
  testesStatus = "salvando";
  atualizarIndicadorStatus();
  try {
    const resposta = await fetch("/api/testes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(teste),
    });
    if (!resposta.ok) throw new Error("falhou");
    teste.sincronizado = true;
    testesStatus = "salvo";
  } catch {
    teste.sincronizado = false;
    testesStatus = "offline";
  }
  salvarLocalTestes();
  atualizarIndicadorStatus();
}

function agendarEnvio(teste) {
  teste.sincronizado = false;
  salvarLocalTestes();
  testesStatus = "salvando";
  atualizarIndicadorStatus();
  clearTimeout(testesSalvarTimer);
  testesSalvarTimer = setTimeout(() => enviarTeste(teste), 2500);
}

setInterval(() => {
  testesCache.filter((t) => t.sincronizado === false).forEach((t) => enviarTeste(t));
}, 60000);

function criarTeste(texto) {
  const { chave, rotulo, modulo } = infoPagina();
  const abertos = testesDaPagina(chave).filter((t) => !t.concluido);
  const agora = Date.now();
  const teste = {
    id: gerarIdTeste(),
    pagina_url: location.hash || "#/inicio",
    modulo,
    tela: rotulo,
    tela_id: chave,
    linha_1: texto.trim().slice(0, 140),
    concluido: false,
    ordem: abertos.length,
    criado_em: new Date(agora).toISOString(),
    criado_ts: agora,
    criado_por: USUARIO_DEMO,
    concluido_em: null,
    concluido_ts: null,
    concluido_por: null,
    apagado: false,
    apagado_por: null,
    ts: agora,
    alterado_por: USUARIO_DEMO,
  };
  testesCache.push(teste);
  agendarEnvio(teste);
  return teste;
}

function editarTexto(id, texto) {
  const teste = testesCache.find((t) => t.id === id);
  if (!teste) return;
  teste.linha_1 = texto.slice(0, 140);
  teste.ts = Date.now();
  teste.alterado_por = USUARIO_DEMO;
  agendarEnvio(teste);
}

function alternarConcluido(id) {
  const teste = testesCache.find((t) => t.id === id);
  if (!teste) return;
  teste.concluido = !teste.concluido;
  const agora = Date.now();
  teste.concluido_em = teste.concluido ? new Date(agora).toISOString() : null;
  teste.concluido_ts = teste.concluido ? agora : null;
  teste.concluido_por = teste.concluido ? USUARIO_DEMO : null;
  teste.ts = agora;
  teste.alterado_por = USUARIO_DEMO;
  agendarEnvio(teste);
  renderizar();
}

function apagarTeste(id) {
  const teste = testesCache.find((t) => t.id === id);
  if (!teste) return;
  teste.apagado = true;
  teste.apagado_por = USUARIO_DEMO;
  teste.ts = Date.now();
  teste.alterado_por = USUARIO_DEMO;
  agendarEnvio(teste);
  renderizar();
}

function iconePrancheta() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="12" height="17" rx="2"></rect><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 11h6M9 15h6"></path></svg>`;
}

function renderIrAdmBotao() {
  if (perfilAtual !== "todos" && perfilAtual !== "admin") return "";
  return `<button type="button" id="ir-adm-botao" class="ir-adm-botao">${iconeSvg(ICONES.escudo)}<span>Ir para ADM</span></button>`;
}

function renderTestesBotao() {
  if (rotaAtual().tipo === "testes") return "";
  const { chave } = infoPagina();
  const abertos = testesAbertosDaPagina(chave).length;
  return `
    <div class="testes-area">
      ${testesMenuAberto ? renderTestesMenu(chave, abertos) : ""}
      ${renderIrAdmBotao()}
      <button type="button" id="testes-botao" class="testes-botao">
        ${iconePrancheta()}
        <span>Testes</span>
        ${abertos ? `<span class="testes-badge">${abertos}</span>` : ""}
      </button>
    </div>
  `;
}

function renderTestesMenu(chave, abertos) {
  const cheio = testesAbertosDaPagina(chave).length >= LIMITE_TESTES;
  return `
    <div class="testes-menu" id="testes-menu">
      <button type="button" class="testes-menu-item" data-acao="painel">☑ Testes desta página <span>${abertos}</span></button>
      <button type="button" class="testes-menu-item" data-acao="criar" ${cheio ? "disabled" : ""}>＋ Criar teste</button>
      <button type="button" class="testes-menu-item" data-acao="overview">☰ Ver página de testes</button>
    </div>
  `;
}

function renderTesteItem(t) {
  return `
    <div class="testes-item ${t.concluido ? "concluido" : ""}" data-id="${t.id}">
      <input type="checkbox" class="testes-check" data-id="${t.id}" ${t.concluido ? "checked" : ""} />
      <textarea class="testes-texto" data-id="${t.id}" ${t.concluido ? "readonly" : ""} maxlength="140">${t.linha_1}</textarea>
      ${t.concluido
        ? `<span class="testes-quem">${formatarData(t.concluido_em)} · ${t.concluido_por || ""}</span>`
        : `<button type="button" class="testes-lixeira" data-id="${t.id}" title="Apagar">🗑</button>`}
    </div>
  `;
}

function renderTestesPopup(rotulo) {
  if (!testesPopupAberto) return "";
  return `
    <div class="testes-popup-fundo" id="testes-popup-fundo">
      <div class="testes-popup" id="testes-popup">
        <h2>Novo teste · ${rotulo}</h2>
        <textarea id="testes-popup-texto" maxlength="300"></textarea>
        <p class="testes-popup-aviso" id="testes-popup-aviso"></p>
        <div class="testes-popup-botoes">
          <button type="button" class="botao-secundario" id="testes-popup-cancelar">Cancelar</button>
          <button type="button" class="botao-primario" id="testes-popup-salvar">Salvar teste</button>
        </div>
      </div>
    </div>
  `;
}

function renderTestesPainel() {
  if (!testesPainelAberto) return "";
  const { chave, rotulo, modulo } = infoPagina();
  const itens = testesDaPagina(chave);
  const abertos = itens.filter((t) => !t.concluido);
  const concluidos = itens.filter((t) => t.concluido);
  const cheio = abertos.length >= LIMITE_TESTES;
  return `
    <div class="testes-fundo" id="testes-fundo">
      <div class="testes-painel">
        <div class="testes-painel-cab">
          <img src="assets/love-sale-logo.png" alt="Love Sale" />
          <div>
            <h2>TESTES DO ARMANDO</h2>
            <span class="testes-etiqueta">📍 ${modulo} · ${rotulo}</span>
          </div>
          <button type="button" id="testes-fechar" class="notas-fechar">✕</button>
        </div>
        <div class="testes-contadores">
          <span>Abertos: ${abertos.length}</span>
          <span>Concluídos: ${concluidos.length}</span>
          <span>Limite: ${LIMITE_TESTES}</span>
          <span id="testes-status" class="testes-status-txt"></span>
        </div>
        <div class="testes-lista">
          ${abertos.map(renderTesteItem).join("") || `<p class="lista-vazia">Nenhum teste aberto nesta página.</p>`}
          <button type="button" id="testes-novo" class="testes-novo" ${cheio ? "disabled" : ""}>+ NOVO TESTE</button>
          ${cheio ? `<p class="testes-aviso-limite">Limite de ${LIMITE_TESTES} testes abertos. Conclua ou apague um teste para criar outro.</p>` : ""}
        </div>
        ${concluidos.length ? `
          <div class="testes-concluidos-tit">Concluídos</div>
          <div class="testes-lista">${concluidos.map(renderTesteItem).join("")}</div>
        ` : ""}
      </div>
    </div>
    ${renderTestesPopup(rotulo)}
  `;
}

function renderTestesOverview() {
  const abertosGeral = testesCache.filter((t) => !t.apagado && !t.concluido && t.linha_1.trim());
  const modulos = Array.from(new Set(testesCache.filter((t) => !t.apagado).map((t) => t.modulo))).sort();
  const porSituacao = (t) => testesFiltroSituacao === "todos" ? true : testesFiltroSituacao === "concluidos" ? t.concluido : !t.concluido;
  const porModulo = (t) => testesFiltroModulo === "todos" || t.modulo === testesFiltroModulo;
  const visiveis = testesCache.filter((t) => !t.apagado && t.linha_1.trim() && porSituacao(t) && porModulo(t));
  const grupos = new Map();
  visiveis.forEach((t) => {
    const chaveGrupo = `${t.modulo}::${t.tela}::${t.tela_id}`;
    if (!grupos.has(chaveGrupo)) grupos.set(chaveGrupo, { modulo: t.modulo, tela: t.tela, pagina_url: t.pagina_url, itens: [] });
    grupos.get(chaveGrupo).itens.push(t);
  });

  return `
    ${renderCabecalho({ kicker: "TESTES DO ARMANDO", titulo: "Todos os testes", subtitulo: "Visão geral de todos os testes criados nas páginas do portal" })}
    <div class="conteudo">
      <div class="testes-voltar-topo"><button type="button" class="botao-secundario" id="testes-voltar-1">← Voltar ao site</button></div>
      <div class="testes-overview-barra">
        <span>Abertos no total: ${abertosGeral.length}</span>
        <label>Módulo
          <select id="testes-filtro-modulo">
            <option value="todos" ${testesFiltroModulo === "todos" ? "selected" : ""}>Todos</option>
            ${modulos.map((m) => `<option value="${m}" ${m === testesFiltroModulo ? "selected" : ""}>${m}</option>`).join("")}
          </select>
        </label>
        <label>Situação
          <select id="testes-filtro-situacao">
            <option value="abertos" ${testesFiltroSituacao === "abertos" ? "selected" : ""}>Abertos</option>
            <option value="concluidos" ${testesFiltroSituacao === "concluidos" ? "selected" : ""}>Concluídos</option>
            <option value="todos" ${testesFiltroSituacao === "todos" ? "selected" : ""}>Todos</option>
          </select>
        </label>
        <button type="button" class="botao-secundario" id="testes-copiar">Copiar abertos</button>
        <button type="button" class="botao-secundario" id="testes-atualizar">Atualizar</button>
      </div>
      ${Array.from(grupos.values()).map((g) => `
        <div class="panel testes-grupo-painel">
          <div class="panel-head">
            <h2>${g.modulo} · ${g.tela}</h2>
            <button type="button" class="botao-secundario testes-ir" data-rota-destino="${g.pagina_url}">Ir para esta página →</button>
          </div>
          <div class="panel-body">
            ${g.itens.map((t) => `
              <div class="testes-overview-item ${t.concluido ? "concluido" : ""}">
                <input type="checkbox" class="testes-check" data-id="${t.id}" ${t.concluido ? "checked" : ""} />
                <span>${t.linha_1}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `).join("") || `<p class="lista-vazia">Nenhum teste encontrado com esse filtro.</p>`}
      <div class="testes-voltar-fim"><button type="button" class="botao-secundario" id="testes-voltar-2">← Voltar ao site</button></div>
      ${rodape()}
    </div>
  `;
}

function montarAvisoTexto(texto) {
  document.querySelectorAll(".aviso-fixo").forEach((el) => el.remove());
  const el = document.createElement("div");
  el.className = "aviso aviso-fixo";
  el.textContent = texto;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function ligarEventosTestes() {
  const botaoAdm = document.getElementById("ir-adm-botao");
  if (botaoAdm) {
    botaoAdm.addEventListener("click", () => {
      location.href = GESTOR_PROTOTIPO_URL;
    });
  }

  const botao = document.getElementById("testes-botao");
  if (botao) {
    botao.addEventListener("click", (e) => {
      e.stopPropagation();
      testesMenuAberto = !testesMenuAberto;
      renderizar();
    });
  }

  if (testesMenuAberto) {
    document.addEventListener("click", function fecharMenu(e) {
      if (!e.target.closest(".testes-area")) {
        testesMenuAberto = false;
        renderizar();
      }
      document.removeEventListener("click", fecharMenu);
    }, { capture: true, once: true });
  }

  document.querySelectorAll(".testes-menu-item").forEach((item) => {
    item.addEventListener("click", async () => {
      const acao = item.dataset.acao;
      testesMenuAberto = false;
      if (acao === "painel") {
        testesPainelAberto = true;
        renderizar();
        await carregarTestes();
        renderizar();
      } else if (acao === "criar") {
        testesPainelAberto = true;
        testesPopupAberto = true;
        renderizar();
        document.getElementById("testes-popup-texto")?.focus();
      } else if (acao === "overview") {
        testesRotaAnterior = location.hash || "#/inicio";
        location.hash = "#/testes";
      }
    });
  });

  const fecharPainel = document.getElementById("testes-fechar");
  if (fecharPainel) {
    fecharPainel.addEventListener("click", () => {
      const { chave } = infoPagina();
      const comTextoVazio = testesDaPagina(chave).find((t) => !t.concluido && !t.linha_1.trim());
      if (comTextoVazio) {
        montarAvisoTexto(`Escreva o teste "${comTextoVazio.tela}" antes de fechar, ou apague-o.`);
        return;
      }
      testesPainelAberto = false;
      renderizar();
    });
  }

  const fundoPainel = document.getElementById("testes-fundo");
  if (fundoPainel) {
    fundoPainel.addEventListener("click", (e) => {
      if (e.target === fundoPainel) document.getElementById("testes-fechar")?.click();
    });
  }

  const novo = document.getElementById("testes-novo");
  if (novo) {
    novo.addEventListener("click", () => {
      testesPopupAberto = true;
      renderizar();
      document.getElementById("testes-popup-texto")?.focus();
    });
  }

  document.querySelectorAll(".testes-check").forEach((chk) => {
    chk.addEventListener("change", () => alternarConcluido(chk.dataset.id));
  });

  document.querySelectorAll(".testes-texto").forEach((campo) => {
    campo.addEventListener("input", () => editarTexto(campo.dataset.id, campo.value));
  });

  document.querySelectorAll(".testes-lixeira").forEach((lix) => {
    lix.addEventListener("click", () => apagarTeste(lix.dataset.id));
  });

  const popup = document.getElementById("testes-popup");
  if (popup) popup.addEventListener("click", () => document.getElementById("testes-popup-texto")?.focus());

  const popupCancelar = document.getElementById("testes-popup-cancelar");
  if (popupCancelar) popupCancelar.addEventListener("click", () => { testesPopupAberto = false; renderizar(); });

  const popupSalvar = document.getElementById("testes-popup-salvar");
  if (popupSalvar) {
    popupSalvar.addEventListener("click", () => {
      const campo = document.getElementById("testes-popup-texto");
      const texto = campo.value.trim();
      if (texto.length < 3) {
        campo.classList.remove("treme");
        void campo.offsetWidth;
        campo.classList.add("treme");
        document.getElementById("testes-popup-aviso").textContent = "Escreva o teste antes de salvar";
        return;
      }
      criarTeste(texto);
      testesPopupAberto = false;
      renderizar();
      montarAvisoTexto("Teste salvo ✓");
    });
  }

  const filtroModulo = document.getElementById("testes-filtro-modulo");
  if (filtroModulo) filtroModulo.addEventListener("change", () => { testesFiltroModulo = filtroModulo.value; renderizar(); });

  const filtroSituacao = document.getElementById("testes-filtro-situacao");
  if (filtroSituacao) filtroSituacao.addEventListener("change", () => { testesFiltroSituacao = filtroSituacao.value; renderizar(); });

  const copiar = document.getElementById("testes-copiar");
  if (copiar) {
    copiar.addEventListener("click", () => {
      const abertos = testesCache.filter((t) => !t.apagado && !t.concluido && t.linha_1.trim());
      const texto = abertos.map((t) => `- [${t.modulo} · ${t.tela}] ${t.linha_1}`).join("\n");
      navigator.clipboard?.writeText(texto);
      montarAvisoTexto("Testes abertos copiados.");
    });
  }

  const atualizar = document.getElementById("testes-atualizar");
  if (atualizar) atualizar.addEventListener("click", async () => { await carregarTestes(); renderizar(); });

  document.querySelectorAll(".testes-ir").forEach((btn) => {
    btn.addEventListener("click", () => { location.hash = btn.dataset.rotaDestino || "#/inicio"; });
  });

  const voltar1 = document.getElementById("testes-voltar-1");
  const voltar2 = document.getElementById("testes-voltar-2");
  [voltar1, voltar2].forEach((b) => b && b.addEventListener("click", () => { location.hash = testesRotaAnterior || "#/inicio"; }));
}

function montarAviso(origem, texto) {
  document.querySelectorAll(".aviso").forEach((el) => el.remove());
  const rect = origem.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "aviso";
  el.textContent = texto;
  el.style.left = `${rect.left + window.scrollX}px`;
  el.style.top = `${rect.top + window.scrollY - 60}px`;
  document.body.appendChild(el);
  const remover = () => el.remove();
  const temporizador = setTimeout(remover, 2600);
  window.addEventListener("scroll", remover, { once: true });
  setTimeout(() => {
    document.addEventListener("click", function aoClicarFora(e) {
      if (e.target !== origem) {
        clearTimeout(temporizador);
        remover();
        document.removeEventListener("click", aoClicarFora);
      }
    }, { once: true });
  }, 0);
}

function ligarEventos() {
  document.querySelectorAll("[data-aviso]").forEach((botao) => {
    botao.addEventListener("click", () => montarAviso(botao, botao.dataset.aviso));
  });
  document.querySelectorAll("[data-rota]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const modulo = buscarModulo(botao.dataset.rota);
      if (modulo.externo) {
        location.href = modulo.externo;
      } else {
        location.hash = `#/modulo/${modulo.codigo}`;
      }
    });
  });
  document.querySelectorAll("[data-submodulo]").forEach((botao) => {
    botao.addEventListener("click", () => {
      montarAviso(botao, `${botao.dataset.submodulo}: ainda sem tela de demonstração neste protótipo`);
    });
  });
  document.querySelectorAll("[data-toggle-submodulos]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const codigo = botao.dataset.toggleSubmodulos;
      moduloExpandidoCodigo = moduloExpandidoCodigo === codigo ? null : codigo;
      renderizar();
    });
  });
  document.querySelectorAll(".grupo-toggle").forEach((botao) => {
    botao.addEventListener("click", () => alternarGrupo(botao.dataset.grupo));
  });
  const select = document.getElementById("perfil-select");
  if (select) {
    select.addEventListener("change", () => {
      perfilAtual = select.value;
      renderizar();
    });
  }
  const botaoSair = document.getElementById("botao-sair");
  if (botaoSair) {
    botaoSair.addEventListener("click", () => {
      logado = false;
      usuarioLogadoNome = "Usuário Love Sale";
      localStorage.removeItem(CHAVE_LOCAL_LOGIN);
      localStorage.removeItem(CHAVE_LOCAL_USUARIO_NOME);
      if (window.google && window.google.accounts && window.google.accounts.id) {
        google.accounts.id.disableAutoSelect();
      }
      location.hash = "#/login";
    });
  }
  ligarEventosTestes();
}

const ROTAS_PUBLICAS = ["login", "cadastro", "recuperar-senha"];

function renderizar() {
  const rota = rotaAtual();
  const raiz = document.getElementById("app");

  if (!logado && !ROTAS_PUBLICAS.includes(rota.tipo)) {
    location.hash = "#/login";
    return;
  }
  if (logado && ROTAS_PUBLICAS.includes(rota.tipo)) {
    location.hash = "#/inicio";
    return;
  }
  if (rota.tipo === "login") {
    raiz.innerHTML = renderLogin();
    ligarEventosLogin();
    return;
  }
  if (rota.tipo === "cadastro") {
    raiz.innerHTML = renderCadastro();
    ligarEventosCadastro();
    return;
  }
  if (rota.tipo === "recuperar-senha") {
    raiz.innerHTML = renderRecuperarSenha();
    ligarEventosRecuperarSenha();
    return;
  }

  recalcularBadges();
  let conteudoPrincipal = "";
  if (rota.tipo === "modulo") conteudoPrincipal = renderModulo(rota.valor);
  else if (rota.tipo === "imovel") conteudoPrincipal = renderImovelDetalhe(rota.valor);
  else if (rota.tipo === "testes") conteudoPrincipal = renderTestesOverview();
  else conteudoPrincipal = renderInicio();

  raiz.innerHTML = `
    <div class="app">
      <aside class="lateral">
        <div class="marca"><img src="assets/love-sale-logo.png" alt="Love Sale" /></div>
        ${renderPerfilDemo()}
        <nav>${renderMenu()}</nav>
      </aside>
      <main class="principal">
        ${renderTopo()}
        ${renderPromoCards()}
        ${conteudoPrincipal}
      </main>
    </div>
    ${renderTestesBotao()}
    ${renderTestesPainel()}
  `;
  ligarEventos();
}

setInterval(() => {
  const relogio = document.getElementById("relogio");
  if (relogio) relogio.textContent = formatarAgora();
}, 30000);

window.addEventListener("hashchange", renderizar);
window.addEventListener("DOMContentLoaded", async () => {
  if (!location.hash) location.hash = logado ? "#/inicio" : "#/login";
  try { testesCache = JSON.parse(localStorage.getItem(CHAVE_LOCAL_TESTES) || "[]"); } catch {}
  renderizar();
  await carregarTestes();
  renderizar();
});
