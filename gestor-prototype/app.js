const GRUPOS_SETORES = [
  {
    id: "clientes_e_negocios",
    titulo: "Clientes e negócios",
    setores: [
      { codigo: "vendas_imoveis", nome: "Vendas imóveis" },
      { codigo: "locacao", nome: "Locação" },
      { codigo: "financeiro", nome: "Financeiro" },
      { codigo: "captacao_imoveis", nome: "Captação de imóveis" },
      { codigo: "credito_imobiliario", nome: "Crédito imobiliário" },
      { codigo: "documentacao_cartorio", nome: "Documentação e cartório" },
      { codigo: "avaliacao_imoveis", nome: "Avaliação de imóveis" },
      { codigo: "atendimento_sac", nome: "Atendimento / SAC" },
      { codigo: "pos_venda", nome: "Pós-venda" },
      { codigo: "parcerias", nome: "Parcerias" },
    ],
  },
  {
    id: "direcao_e_gestao",
    titulo: "Direção e gestão",
    setores: [
      { codigo: "diretoria_presidencia", nome: "Diretoria / Presidência" },
      { codigo: "planejamento_projetos", nome: "Planejamento e projetos" },
      { codigo: "qualidade_processos", nome: "Qualidade e processos" },
      { codigo: "expansao_novas_cidades", nome: "Expansão e novas cidades" },
      { codigo: "analise_swot", nome: "Análise SWOT" },
    ],
  },
  {
    id: "pessoas_e_contratacao",
    titulo: "Pessoas & contratação",
    setores: [
      { codigo: "recursos_humanos", nome: "Recursos humanos" },
      { codigo: "treinamento_universidade", nome: "Treinamento / Universidade Love Sale" },
      { codigo: "comunicacao_interna", nome: "Comunicação interna" },
    ],
  },
  {
    id: "juridico_contas_e_riscos",
    titulo: "Jurídico, contas e riscos",
    setores: [
      { codigo: "juridico", nome: "Jurídico" },
      { codigo: "contabilidade_fiscal", nome: "Contabilidade e fiscal" },
      { codigo: "cobranca", nome: "Cobrança" },
      { codigo: "auditoria_interna", nome: "Auditoria interna" },
    ],
  },
  {
    id: "tecnologia",
    titulo: "Tecnologia",
    setores: [
      { codigo: "facilities_manutencao", nome: "Facilities e manutenção" },
      { codigo: "seguranca_informacao", nome: "Segurança da informação" },
      { codigo: "suporte_tecnico_helpdesk", nome: "Suporte técnico / Help desk" },
      { codigo: "dados_indicadores_bi", nome: "Dados e indicadores (BI)" },
      { codigo: "produto_inovacao", nome: "Produto e inovação" },
    ],
  },
  {
    id: "operacoes_em_geral",
    titulo: "Operações em geral",
    setores: [
      { codigo: "compras", nome: "Compras" },
      { codigo: "fornecedores", nome: "Fornecedores" },
      { codigo: "eventos", nome: "Eventos" },
    ],
  },
  {
    id: "marketing",
    titulo: "Marketing",
    setores: [
      { codigo: "instagram", nome: "Instagram" },
      { codigo: "facebook", nome: "Facebook" },
      { codigo: "tiktok", nome: "TikTok" },
      { codigo: "youtube", nome: "YouTube" },
      { codigo: "whatsapp", nome: "WhatsApp" },
      { codigo: "linkedin", nome: "LinkedIn" },
      { codigo: "kwai", nome: "Kwai" },
      { codigo: "x_twitter", nome: "X (Twitter)" },
      { codigo: "threads", nome: "Threads" },
      { codigo: "pinterest", nome: "Pinterest" },
    ],
  },
];

const SETORES = GRUPOS_SETORES.flatMap((g) => g.setores);

const VALIDADES_PERMISSAO = [
  { horas: 1, label: "1 hora" },
  { horas: 8, label: "8 horas" },
  { horas: 24, label: "1 dia" },
  { horas: 168, label: "7 dias" },
  { horas: 720, label: "30 dias" },
  { horas: 2160, label: "90 dias" },
  { horas: 4320, label: "180 dias" },
  { horas: 8640, label: "360 dias" },
];

const TOTAL_BOTOES = 12;
const STORAGE_KEY = "lovesale_gestor_demo_v1";

function buscarSetor(codigo) {
  return SETORES.find((s) => s.codigo === codigo);
}

function grupoIdDoSetor(codigo) {
  const grupo = GRUPOS_SETORES.find((g) => g.setores.some((s) => s.codigo === codigo));
  return grupo && grupo.id;
}

const gruposAbertos = {};

function alternarGrupo(grupoId) {
  gruposAbertos[grupoId] = !gruposAbertos[grupoId];
  renderizar();
}

function carregarEstado() {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (!bruto) throw new Error("vazio");
    return JSON.parse(bruto);
  } catch {
    return { senhaMasterDefinida: false, permissoes: [] };
  }
}

function salvarEstado(estado) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
}

function gerarCodigo(tamanho) {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codigo = "";
  for (let i = 0; i < tamanho; i++) {
    codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return codigo;
}

function coracao(numero, tamanho) {
  const n = numero != null
    ? `<text x="12" y="13.6" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" stroke="none" font-family="Poppins, sans-serif">${numero}</text>`
    : "";
  return `<svg viewBox="0 0 24 24" width="${tamanho}" height="${tamanho}" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M12 20.5s-7.5-4.6-10-9.3C.6 8 2 4.5 5.3 4c2-.3 3.9.6 5 2.3 1.1-1.7 3-2.6 5-2.3C18.6 4.5 20 8 18.5 11.2 16 15.9 9 20.5 9 20.5z" />
    ${n}
  </svg>`;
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

function rotaAtual() {
  const hash = location.hash.replace(/^#\/?/, "");
  const [tipo, valor] = hash.split("/");
  return { tipo: tipo || "inicio", valor };
}

function renderMenu(rota) {
  const grupoAtivoId = rota.tipo === "setor" ? grupoIdDoSetor(rota.valor) : undefined;
  if (grupoAtivoId) gruposAbertos[grupoAtivoId] = true;

  return GRUPOS_SETORES.map((grupo) => {
    const aberto = gruposAbertos[grupo.id] ?? false;
    return `
      <button type="button" class="grupo-toggle" data-grupo="${grupo.id}" aria-expanded="${aberto}">
        <span class="grupo">${grupo.titulo}</span>
        <svg class="grupo-seta" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      ${aberto ? grupo.setores.map((setor) => {
        const ativo = rota.tipo === "setor" && rota.valor === setor.codigo;
        return `<a href="#/setor/${setor.codigo}" class="setor${ativo ? " on" : ""}">
          <span>${setor.nome}</span>
          ${ativo ? '<span class="seta">›</span>' : ""}
        </a>`;
      }).join("") : ""}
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
          <h1>${titulo} ${coracao(null, 26)}</h1>
          <p class="subtitulo">${subtitulo}</p>
        </div>
        <div class="cab-dir">
          <a class="botao-secundario" style="text-decoration:none;display:inline-block" href="https://lovesale-portal-prototype.vercel.app/#/inicio">← Voltar ao portal</a>
          <span class="protegida">🔒 Área protegida · 2ª senha validada</span>
          <div class="gestor">
            <strong>Gestor Love Sale</strong>
            <span id="relogio-gestor">${formatarAgora()}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderInicio() {
  return `
    ${renderCabecalho({
      kicker: "DASHBOARD DA ADM",
      titulo: "Bem-vindo",
      subtitulo: "Protótipo visual do Dashboard do Gestor · dados de demonstração",
    })}
    <div class="conteudo">
      <div class="panel">
        <div class="panel-head"><h2>Central do gestor</h2></div>
        <div class="panel-body">
          <p>Escolha um setor no menu ao lado para ver o cabeçalho e os 12 quadros do setor, ou acesse a tela de permissões temporárias abaixo.</p>
          <a class="botao-primario" style="display:inline-block;text-decoration:none;margin-top:10px" href="#/permissoes">Gerenciar permissões temporárias</a>
        </div>
      </div>
      ${rodape()}
    </div>
  `;
}

function renderSetor(codigo) {
  const setor = buscarSetor(codigo);
  if (!setor) {
    location.hash = "#/inicio";
    return "";
  }
  const quadros = Array.from({ length: TOTAL_BOTOES }, (_, i) => i + 1)
    .map((n) => `
      <div class="botao">
        <div class="num">${coracao(n, 30)}</div>
        <div class="circulo"></div>
        <div class="tracejado"></div>
        <button type="button" class="abrir" data-aviso="Botão ${n} de ${setor.nome}: ainda sem função">Abrir</button>
      </div>
    `).join("");

  return `
    ${renderCabecalho({
      kicker: "DASHBOARD DO SETOR",
      titulo: setor.nome,
      subtitulo: "Botões do setor ainda sem nome · cada um será definido na tarefa do setor",
    })}
    <div class="conteudo">
      <div class="grade">${quadros}</div>
      ${rodape()}
    </div>
  `;
}

function rodape() {
  return `<div class="rodape"><span class="coracao-vermelho">♥</span> Rede de Negócios Imobiliários</div>`;
}

function renderPermissoes() {
  const estado = carregarEstado();
  return `
    ${renderCabecalho({
      kicker: "GESTÃO DE ACESSOS",
      titulo: "Permissões temporárias",
      subtitulo: "Senha master e delegação de acesso por setor · dados de demonstração",
    })}
    <div class="caminho">
      <a class="voltar" href="#/inicio">← Voltar</a>
      <a class="atual" href="#/permissoes">Permissões temporárias</a>
    </div>
    <div class="conteudo">
      <div class="aviso-demo">Modo demonstração: nenhuma senha, código ou dado aqui é validado de verdade. Tudo fica salvo só neste navegador, para teste manual do visual e do fluxo.</div>
      ${estado.senhaMasterDefinida ? renderPainelPermissoes(estado) : renderPainelDefinirSenha()}
      ${rodape()}
    </div>
  `;
}

function renderPainelDefinirSenha() {
  return `
    <div class="panel">
      <div class="panel-head"><h2>Definir senha master</h2></div>
      <div class="panel-body">
        <p>A senha master protege a criação de permissões temporárias para os 40 setores. Defina uma senha de demonstração para continuar.</p>
        <form id="form-definir-senha" class="form-grid">
          <label class="field">Senha master<input type="password" name="senha" required minlength="4" /></label>
          <label class="field">Confirmar senha<input type="password" name="confirmar" required minlength="4" /></label>
          <div><button class="botao-primario" type="submit">Definir senha master</button></div>
        </form>
      </div>
    </div>
  `;
}

function renderPainelPermissoes(estado) {
  const linhas = estado.permissoes.length
    ? estado.permissoes.map((p) => {
        const expirada = new Date(p.expiraEm).getTime() < Date.now();
        return `
        <tr>
          <td><strong>${p.usuarioAlvo}</strong></td>
          <td>${p.setores.length} setor(es)</td>
          <td>${p.motivo}</td>
          <td>${formatarData(p.expiraEm)}</td>
          <td><span class="pill ${expirada ? "neutro" : "azul"}">${expirada ? "Encerrada" : "Ativa"}</span></td>
          <td>${expirada ? "" : `<button class="botao-secundario" data-revogar="${p.id}">Revogar</button>`}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="6" class="lista-vazia">Nenhuma permissão encontrada.</td></tr>`;

  return `
    <div class="panel">
      <div class="panel-head">
        <h2>Permissões ativas</h2>
      </div>
      <div class="panel-body">
        <table class="tabela-permissoes">
          <thead><tr><th>Colaborador</th><th>Setores</th><th>Motivo</th><th>Expira em</th><th>Status</th><th></th></tr></thead>
          <tbody>${linhas}</tbody>
        </table>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Nova permissão temporária</h2></div>
      <div class="panel-body">
        <form id="form-criar-permissao">
          <div class="form-grid">
            <label class="field">Nome do colaborador<input type="text" name="usuarioAlvo" required /></label>
            <label class="field">Validade
              <select name="validadeHoras">
                ${VALIDADES_PERMISSAO.map((v) => `<option value="${v.horas}">${v.label}</option>`).join("")}
              </select>
            </label>
          </div>
          <label class="field" style="margin-top:14px">Motivo<input type="text" name="motivo" required /></label>
          <div class="form-grid" style="margin-top:14px">
            <label class="field">Senha master<input type="password" name="senhaMaster" required /></label>
            <label class="field">Código 2FA<input type="text" name="codigo2fa" required maxlength="6" /></label>
          </div>
          <div style="margin-top:14px">
            <strong style="font-size:13px">Setores liberados</strong>
            ${GRUPOS_SETORES.map((grupo) => `
              <details class="setores-grupo">
                <summary>${grupo.titulo}</summary>
                <div class="setores-grupo-lista">
                  ${grupo.setores.map((s) => `
                    <div class="setor-item">
                      <span>${s.nome}</span>
                      <select name="nivel__${s.codigo}">
                        <option value="">Sem acesso</option>
                        <option value="ver">Só ver</option>
                        <option value="editar">Editar</option>
                      </select>
                    </div>
                  `).join("")}
                </div>
              </details>
            `).join("")}
          </div>
          <div style="margin-top:16px"><button class="botao-primario" type="submit">Criar permissão</button></div>
        </form>
      </div>
    </div>
  `;
}

const LIMITE_TESTES = 20;
const CHAVE_LOCAL_TESTES = "lovesale_testes_armando_gestor";
const USUARIO_DEMO = "Gestor Love Sale";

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

function grupoTituloDoSetor(codigo) {
  const grupo = GRUPOS_SETORES.find((g) => g.setores.some((s) => s.codigo === codigo));
  return grupo ? grupo.titulo : "Gestor";
}

function infoPagina() {
  const rota = rotaAtual();
  if (rota.tipo === "setor") {
    const setor = buscarSetor(rota.valor);
    if (!setor) return { chave: "inicio", rotulo: "Início", modulo: "Gestor" };
    return { chave: `setor-${setor.codigo}`, rotulo: setor.nome, modulo: grupoTituloDoSetor(setor.codigo) };
  }
  if (rota.tipo === "permissoes") return { chave: "permissoes", rotulo: "Permissões temporárias", modulo: "Gestão" };
  return { chave: "inicio", rotulo: "Início", modulo: "Gestor" };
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

function renderTestesBotao() {
  if (rotaAtual().tipo === "testes") return "";
  const { chave } = infoPagina();
  const abertos = testesAbertosDaPagina(chave).length;
  return `
    <div class="testes-area">
      ${testesMenuAberto ? renderTestesMenu(chave, abertos) : ""}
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
    ${renderCabecalho({ kicker: "TESTES DO ARMANDO", titulo: "Todos os testes", subtitulo: "Visão geral de todos os testes criados nas páginas do gestor" })}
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

function ligarEventosPermissoes() {
  const formSenha = document.getElementById("form-definir-senha");
  if (formSenha) {
    formSenha.addEventListener("submit", (e) => {
      e.preventDefault();
      const dados = new FormData(formSenha);
      if (dados.get("senha") !== dados.get("confirmar")) {
        alert("As senhas não conferem.");
        return;
      }
      const estado = carregarEstado();
      estado.senhaMasterDefinida = true;
      salvarEstado(estado);
      const codigos = Array.from({ length: 10 }, () => gerarCodigo(8));
      renderizar();
      const painel = document.querySelector(".conteudo");
      const aviso = document.createElement("div");
      aviso.className = "panel";
      aviso.innerHTML = `
        <div class="panel-head"><h2>Senha master definida</h2></div>
        <div class="panel-body">
          <p>Guarde estes códigos de recuperação (cada um só pode ser usado uma vez):</p>
          <div class="codigos-recuperacao">${codigos.map((c) => `<span>${c}</span>`).join("")}</div>
        </div>
      `;
      painel.prepend(aviso);
    });
  }

  const formPermissao = document.getElementById("form-criar-permissao");
  if (formPermissao) {
    formPermissao.addEventListener("submit", (e) => {
      e.preventDefault();
      const dados = new FormData(formPermissao);
      const setoresSelecionados = [];
      for (const [chave, valor] of dados.entries()) {
        if (chave.startsWith("nivel__") && valor) {
          setoresSelecionados.push({ codigo: chave.replace("nivel__", ""), nivel: valor });
        }
      }
      if (!setoresSelecionados.length) {
        alert("Selecione ao menos um setor.");
        return;
      }
      const validadeHoras = Number(dados.get("validadeHoras"));
      const agora = Date.now();
      const estado = carregarEstado();
      estado.permissoes.unshift({
        id: gerarCodigo(10),
        usuarioAlvo: dados.get("usuarioAlvo"),
        motivo: dados.get("motivo"),
        setores: setoresSelecionados,
        criadoEm: new Date(agora).toISOString(),
        expiraEm: new Date(agora + validadeHoras * 3600 * 1000).toISOString(),
      });
      salvarEstado(estado);
      renderizar();
    });
  }

  document.querySelectorAll("[data-revogar]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const estado = carregarEstado();
      estado.permissoes = estado.permissoes.filter((p) => p.id !== botao.dataset.revogar);
      salvarEstado(estado);
      renderizar();
    });
  });
}

function ligarEventosGerais() {
  document.querySelectorAll("[data-aviso]").forEach((botao) => {
    botao.addEventListener("click", () => montarAviso(botao, botao.dataset.aviso));
  });
  document.querySelectorAll(".grupo-toggle").forEach((botao) => {
    botao.addEventListener("click", () => alternarGrupo(botao.dataset.grupo));
  });
}

function renderizar() {
  const rota = rotaAtual();
  const raiz = document.getElementById("app");
  let conteudoPrincipal = "";
  if (rota.tipo === "setor") conteudoPrincipal = renderSetor(rota.valor);
  else if (rota.tipo === "permissoes") conteudoPrincipal = renderPermissoes();
  else if (rota.tipo === "testes") conteudoPrincipal = renderTestesOverview();
  else conteudoPrincipal = renderInicio();

  raiz.innerHTML = `
    <div class="app">
      <aside class="lateral">
        <div class="marca"><img src="assets/love-sale-logo.png" alt="Love Sale" /></div>
        <div class="menu-tit">MENU DA ADM</div>
        <nav>${renderMenu(rota)}</nav>
      </aside>
      <main class="principal">${conteudoPrincipal}</main>
    </div>
    ${renderTestesBotao()}
    ${renderTestesPainel()}
  `;

  ligarEventosGerais();
  ligarEventosTestes();
  if (rota.tipo === "permissoes") ligarEventosPermissoes();
}

setInterval(() => {
  const relogio = document.getElementById("relogio-gestor");
  if (relogio) relogio.textContent = formatarAgora();
}, 30000);

window.addEventListener("hashchange", renderizar);
window.addEventListener("DOMContentLoaded", async () => {
  try { testesCache = JSON.parse(localStorage.getItem(CHAVE_LOCAL_TESTES) || "[]"); } catch {}
  if (!location.hash) location.hash = "#/inicio";
  renderizar();
  await carregarTestes();
  renderizar();
});
