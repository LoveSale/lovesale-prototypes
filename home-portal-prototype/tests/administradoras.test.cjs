/* Administradoras de Imóveis (ADMI-0000): especificação C01 a C12, regras em lib/api, telas do usuário e grade única da ADM.
   Fonte das regras: C:/LS_portal/docs/modulos/administradoras.md. Rode na raiz: node --test tests/administradoras.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
// Compara valores criados na janela do jsdom (outro realm) pelo conteúdo.
const copia = v => JSON.parse(JSON.stringify(v));
const igual = (atual, esperado, msg) => assert.deepEqual(copia(atual), copia(esperado), msg);
const USUARIO = 'app/dashboard/administradoras/index.html';
const ARQUIVOS_MODULO = [
  'components/dashboard/administradoras/dados.js',
  'components/dashboard/administradoras/campos.js',
  'components/dashboard/administradoras/documentos-exemplo.js',
  'components/dashboard/administradoras/app.js',
  'lib/validation/administradoras.js',
  'lib/api/administradoras.js',
  'dashboard-adm/modulos/administradoras.js',
  USUARIO
];

function pagina(t, relativo, rota = '', { adm = false, armazenado = null } = {}) {
  const arquivo = path.join(RAIZ, relativo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + relativo + rota, runScripts: 'outside-only', virtualConsole: vc });
  if (adm) autenticarAdm(dom.window);
  if (armazenado) for (const [k, v] of Object.entries(armazenado)) dom.window.localStorage.setItem(k, v);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  }
  dom.window.erros = erros;
  return dom.window;
}
const copiar = w => Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => w.localStorage.key(i))
  .map(k => [k, w.localStorage.getItem(k)]));

// Dados completos e fictícios do cadastro inicial (C02 a C04) e do perfil (C05 a C10).
function cadastroInicial(w, n = 1) {
  const API = w.ApiAdministradoras;
  return {
    nome_completo: 'Camila Rezende Barros',
    cpf: w.LS.cpfTeste(552300100 + n),
    whatsapp: '(13) 99812-44' + String(10 + n).slice(-2),
    email: 'camila.' + n + '@example.invalid',
    cidade: 'Santos',
    aceite_lgpd: true,
    aceite_termos_rede: true,
    nome_fantasia: 'Enseada Administração ' + n,
    razao_social: 'Enseada Administração de Imóveis Ltda',
    cnpj: API.cnpjTeste(61230000 + n),
    creci_j: '31452-J',
    creci_j_uf: 'SP',
    creci_fisico: '187204-F',
    cidade_sede: 'Santos',
    qtd_imoveis: '140',
    tempo_empresa: '9 anos',
    cidades_atuacao: ['Santos', 'São Vicente'],
    tipo_operacao: [w.AdministradorasDados.OPERACOES[0]],
    taxa_adm: '8%',
    advogado: 'Sim',
    repasse: 'Sim',
    vistoria: 'a) Temos nosso próprio vistoriador',
    valor_vistoria: 'R$ 280,00',
    quem_paga_vistoria: 'Inquilino',
    autoriza_consulta: true
  };
}
const perfilCompleto = () => ({
  sede_cep: '11060-001',
  sede_logradouro: 'Avenida Conselheiro Nébias',
  sede_numero: '512',
  sede_bairro: 'Boqueirão',
  sede_cidade: 'Santos',
  sede_uf: 'SP',
  telefone_fixo: '(13) 3221-4870',
  site: 'www.enseada.example.invalid',
  pessoas: '4 a 10',
  servicos: ['Locação residencial', 'Prestação de contas mensal'],
  qtd_residenciais: '118',
  qtd_comerciais: '22',
  doc_cartao_cnpj: 'a.pdf',
  doc_contrato_social: 'b.pdf',
  doc_certidao_creci_j: 'c.pdf',
  doc_creci_juridico: 'd.jpg',
  doc_comprovante_sede: 'e.pdf',
  doc_creci_fisico: 'f.jpg',
  doc_cpf: 'g.jpg',
  doc_foto_creci: 'h.jpg',
  prazo_resposta: 'Até 24 h',
  decl_regulares: true,
  decl_sem_processo: true,
  decl_prestacao: true,
  decl_nao_abordar: true,
  decl_decisao: true,
  decl_parceria: true,
  termo_final: true
});
const verificacaoOk = { v_creci_j: 'ATIVO', v_creci_fisico: 'ATIVO', v_cnpj: 'ATIVA', v_atividade: 'Sim', v_print: 'print.png', v_periodicidade: '3 meses' };
const codigosMensagens = (API, id) => API.mensagens().filter(m => m.reg === id).map(m => m.cod);

test('catálogo, ADM e arquivos: módulo plugado, sem idioma estrangeiro e sem "novo imóvel para a administradora"', () => {
  const modulos = require('../lib/modulos.js');
  const mod = modulos.obter('administradoras');
  assert.equal(mod.sigla, 'ADMI');
  assert.equal(mod.ns, 'ls-administradoras-v1');
  igual([...mod.scripts], ['campos', 'documentos-exemplo']);
  const adm = fs.readFileSync(path.join(RAIZ, 'dashboard-adm/index.html'), 'utf8');
  for (const src of ['modulos/administradoras.js', '../lib/api/administradoras.js', '../components/dashboard/administradoras/campos.js']) {
    assert.ok(adm.includes(src), 'ADM carrega ' + src);
  }
  const area = fs.readFileSync(path.join(RAIZ, 'app/area-trabalho/index.html'), 'utf8');
  assert.ok(!area.includes('administradoras/index.html#/indicar'), 'Área de trabalho sem Indicar Administradora');
  assert.ok(!area.includes('administradoras/index.html#/diretorio'), 'Área de trabalho sem Diretório');
  for (const rel of ARQUIVOS_MODULO) {
    const texto = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
    assert.ok(!/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(texto), rel + ' sem caracteres CJK');
    assert.ok(!/novo im[oó]vel para a administradora/i.test(texto), rel + ' sem "novo imóvel para a administradora"');
    assert.ok(!/#[0-9a-f]{3,6}\b/i.test(texto.replace(/data-act="[^"]*"/g, '')) || rel.endsWith('.html'), rel + ' sem cor hex solta');
  }
});

test('especificação: 12 cadastros, 14 status, mensagens AI-xx e anotações do Armando', t => {
  const w = pagina(t, USUARIO, '#/');
  const D = w.AdministradorasDados;
  assert.equal(Object.keys(D.STATUS).length, 14);
  igual(Object.values(D.STATUS).map(s => s.n), Array.from({ length: 14 }, (_, i) => String(i + 1).padStart(2, '0')));
  igual(D.MENSAGENS.map(m => m.id).sort(),
    ['AI-00', 'AI-01', 'AI-02', 'AI-04', 'AI-05', 'AI-06', 'AI-08', 'AI-09', 'AI-10', 'AI-11', 'AI-12', 'AI-13', 'AI-20']);
  assert.ok(D.MENSAGENS.every(m => m.quando && m.texto && ['usuario', 'ADM'].includes(m.para)));
  assert.match(D.MENSAGENS.find(m => m.id === 'AI-02').texto, /Muito obrigado - Adm$/);
  assert.match(D.DUPLICIDADE, /Att\. Equipe Love Sale\.$/);
  igual(D.etapas.map(e => e.codigo), ['C02', 'C03', 'C04']);
  igual(D.perfil.map(p => p.codigo + ' ' + p.bloco), ['C05 5.1', 'C06 5.2', 'C07 5.3', 'C08 5.4', 'C09 5.5', 'C10 5.6']);
  assert.ok(D.indicacao.length && D.verificacao.length && D.renovacao.length, 'C01, C11 e C12');
  const campos = secoes => secoes.flatMap(s => s.campos);
  const c05 = campos(D.perfil[0].secoes);
  assert.ok(!c05.some(f => /redes sociais/i.test(f.l)), 'C05 sem Redes Sociais (Armando)');
  assert.ok(c05.some(f => f.id === 'pessoas_obs'), 'C05: Obs. de 1 linha');
  const c08 = campos(D.perfil[3].secoes);
  assert.equal(c08.filter(f => f.tipo === 'upload').length, 8, 'C08: 8 documentos');
  assert.ok(c08.some(f => f.l === 'Carteira do CRECI jurídico'), 'C08: Carteira CRECI jurídico (Armando)');
  const c04 = campos(D.etapas[2].secoes).map(f => f.id);
  for (const id of ['taxa_obs', 'advogado_explique', 'repasse_obs', 'vistoria_obs']) assert.ok(c04.includes(id), 'C04: ' + id);
  const c10 = campos(D.perfil[5].secoes).map(f => f.id);
  for (const id of ['caucao', 'caucao_explique', 'decl_parceria', 'termo_final']) assert.ok(c10.includes(id), 'C10: ' + id);
  igual(D.TUTORIAL.map(s => s.titulo), ['Vantagens em ser parceiro', 'Como funciona passo a passo'], 'tutorial só itens 2 e 3');
  igual([...D.PERIODICIDADES], ['3 meses', '6 meses', '12 meses']);
  igual(D.aceitesEnvio.map(f => f.id), ['autoriza_consulta'], 'autorização ao final do cadastro');
});

test('sementes fictícias cobrem as filas e o Diretório só mostra ATIVA com perfil 100%', t => {
  const w = pagina(t, USUARIO, '#/');
  const API = w.ApiAdministradoras;
  const lista = API.lista();
  assert.equal(lista.length, 13);
  for (const r of lista) {
    if (r.d.email) assert.match(r.d.email, /@example\.invalid$/);
    if (r.d.cnpj) assert.ok(w.LS.valido.cnpj(r.d.cnpj), 'CNPJ fictício válido ' + r.id);
    if (r.d.cpf) assert.ok(w.LS.valido.cpf(r.d.cpf), 'CPF fictício válido ' + r.id);
  }
  for (const fila of API.FILAS) assert.ok(lista.some(r => API.naFila(r, fila)), 'fila ' + fila.v);
  const diretorio = API.diretorio();
  assert.ok(diretorio.length >= 2);
  assert.ok(diretorio.every(r => r.status === 'ativa' && API.percentual(r) === 100));
  assert.ok(API.diretorio({ cidade: 'Guarujá' }).every(r => r.d.cidades_atuacao.includes('Guarujá') || r.d.cidade_sede === 'Guarujá'));
  assert.ok(API.diretorio({ repasse: 'Não' }).every(r => r.d.repasse === 'Não'));
});

test('regras: indicação → convite → cadastro → C11 → 1ª etapa → perfil → docs → ATIVA', t => {
  const w = pagina(t, USUARIO, '#/');
  const API = w.ApiAdministradoras;
  const V = w.ValidacaoAdministradoras;
  const A = API.acoes;

  // C01 e duplicidade (mostra quem indicou primeiro).
  assert.equal(A.indicar({ ind_nome_fantasia: 'Nova' }, 'CRT-0003').ok, false);
  const ind = A.indicar({ ind_nome_fantasia: 'Gaivota Imóveis', ind_cidade: 'Santos', ind_whatsapp: '(13) 99711-2233' }, 'CRT-0003');
  assert.equal(ind.ok, true);
  assert.equal(API.obter(ind.id).status, 'indicada');
  igual(codigosMensagens(API, ind.id), ['AI-13']);
  const repetida = A.indicar({ ind_nome_fantasia: 'gaivota imóveis', ind_cidade: 'Santos', ind_whatsapp: '(13) 98888-0000' }, 'CRT-0004');
  assert.equal(repetida.duplicada, true);
  assert.match(repetida.erro, /já está cadastrada na rede.*Indicada por: CRT-0003/);

  // Convite (AI-00) e cadastro inicial pelo link.
  assert.equal(A.enviarConvite(ind.id).ok, true);
  assert.equal(API.obter(ind.id).status, 'convidada');
  assert.match(API.obter(ind.id).convite.link, /\?convite=ADMI-\d{4}$/);
  assert.equal(A.aceitarConvite(ind.id, 'camila.1@example.invalid').ok, true);
  const d = { ...cadastroInicial(w, 1), ...perfilCompleto() };
  assert.equal(V.completa(1, { ...d, cidades_atuacao: ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande', 'Bertioga', 'Cubatão'] }), false, '6ª cidade bloqueada');
  const usado = API.lista().find(r => r.d.cnpj).d.cnpj;
  assert.match(A.enviarCadastro({ ...d, cnpj: usado }, ind.id).erro, /etapa 2/, 'CNPJ duplicado');
  assert.equal(API.cnpjUsado(usado, ''), 'Administradora já na rede.');
  // Padrão de 17/12/2026: sem o perfil 5.1 a 5.6, o cadastro não é enviado.
  assert.match(A.enviarCadastro(cadastroInicial(w, 1), ind.id).erro, /bloco 5\.1/, 'perfil obrigatório no envio');
  const envio = A.enviarCadastro(d, ind.id);
  assert.equal(envio.ok, true);
  assert.equal(envio.id, ind.id, 'o convite vira o cadastro');
  const r1 = API.obter(ind.id);
  assert.equal(r1.status, 'pendente');
  igual(r1.termos.map(x => x.termo), ['Termo 1', 'Termo 2', 'Autorização', 'Termo 3', 'Termo 4', 'Termo 5']);
  assert.equal(r1.completo, true);
  assert.equal(API.percentual(r1), 100, 'o perfil chega 100% no envio');
  assert.ok(r1.termos.every(x => x.em && x.ip && x.versao));
  assert.ok(codigosMensagens(API, ind.id).includes('AI-02') && codigosMensagens(API, ind.id).includes('AI-01'));
  assert.ok(r1.transicoes.every(x => x.quem && x.quando && x.para && x.acao));

  // C11: aprovação só com tudo regular + print.
  assert.match(A.aprovarPrimeiraEtapa(ind.id).erro, /verificados/);
  assert.equal(A.iniciarVerificacao(ind.id).ok, true);
  assert.equal(API.obter(ind.id).status, 'verificacao');
  assert.equal(A.registrarVerificacao(ind.id, { ...verificacaoOk, v_print: '' }).ok, false, 'print obrigatório');
  assert.equal(A.registrarVerificacao(ind.id, { ...verificacaoOk, v_cnpj: 'BAIXADA' }).ok, true);
  assert.equal(API.obter(ind.id).status, 'verificacao');
  assert.match(A.aprovarPrimeiraEtapa(ind.id).erro, /irregular/);
  assert.equal(A.registrarVerificacao(ind.id, verificacaoOk).ok, true);
  assert.equal(API.obter(ind.id).status, 'verificada');
  assert.equal(A.aprovarPrimeiraEtapa(ind.id).ok, true);
  // Cadastro completo: segue direto para a conferência dos documentos, sem parar no perfil.
  assert.equal(API.obter(ind.id).status, 'aguardando_liberacao');
  assert.equal(codigosMensagens(API, ind.id).includes('AI-06'), false, 'sem pedido para completar o perfil');
  assert.match(A.concluirPerfil(ind.id, {}).erro, /não está aberto/);
  const r2 = API.obter(ind.id);
  assert.equal(r2.status, 'aguardando_liberacao');
  assert.ok(['Termo 3', 'Termo 4', 'Termo 5'].every(x => r2.termos.some(y => y.termo === x)));

  // Conferência dos 8 documentos: erro volta ao perfil com AI-04.
  assert.match(A.liberar(ind.id).erro, /Confira os 8 documentos/);
  const todos = Object.fromEntries(API.camposDocs().map(f => [f.id, { st: 'ok' }]));
  assert.equal(A.conferirDocs(ind.id, { ...todos, doc_cpf: { st: 'erro', motivo: 'Ilegível' } }).ok, true);
  assert.equal(API.obter(ind.id).status, 'perfil_incompleto');
  assert.ok(codigosMensagens(API, ind.id).includes('AI-04'));
  assert.equal(A.concluirPerfil(ind.id, {}).ok, true);
  assert.equal(A.conferirDocs(ind.id, todos).ok, true);
  assert.equal(A.liberar(ind.id).ok, true);
  const r3 = API.obter(ind.id);
  assert.equal(r3.status, 'ativa');
  assert.ok(r3.revalidarEm);
  assert.ok(codigosMensagens(API, ind.id).includes('AI-11'));
  assert.ok(API.diretorio().some(r => r.id === ind.id));
});

test('regras: suspensão automática (AI-20), renovação C12 (AI-12), lembretes AI-08/AI-09 e Reportar Problema', t => {
  const w = pagina(t, USUARIO, '#/');
  const API = w.ApiAdministradoras;
  const A = API.acoes;
  const ativa = API.lista().find(r => r.status === 'ativa' && !API.reportesAbertos(r).length);

  // Reportar Problema: só ATIVA, relato visível só na ADM.
  assert.equal(A.reportar(ativa.id, '', 'CRT-0002').ok, false);
  assert.equal(A.reportar(ativa.id, 'Não respondeu a indicação.', 'CRT-0002').ok, true);
  assert.equal(API.reportesAbertos(API.obter(ativa.id)).length, 1);
  assert.equal(API.aguardaAdm(API.obter(ativa.id)), true);
  assert.equal(A.tratarReporte(ativa.id, 'RP-1', 'Conversamos com a administradora.').ok, true);

  // Revalidação irregular de uma ATIVA → SUSPENSA + AI-20, fora do Diretório.
  assert.equal(A.registrarVerificacao(ativa.id, { ...verificacaoOk, v_creci_j: 'CANCELADO' }).ok, true);
  assert.equal(API.obter(ativa.id).status, 'suspensa');
  assert.ok(codigosMensagens(API, ativa.id).includes('AI-20'));
  assert.ok(!API.diretorio().some(r => r.id === ativa.id));
  assert.equal(A.registrarVerificacao(ativa.id, verificacaoOk).ok, true);
  assert.equal(API.obter(ativa.id).status, 'ativa', 'verificação regular reativa');

  // Prazo vencido → RENOVAÇÃO PENDENTE + AI-12; decisões do C12.
  const futuro = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000);
  API.definirRelogio(() => futuro);
  t.after(() => API.definirRelogio(null));
  A.verificarPrazos();
  const renovar = API.lista().filter(r => r.status === 'renovacao');
  assert.ok(renovar.length >= 3);
  assert.ok(codigosMensagens(API, ativa.id).includes('AI-12'));
  const [r1, r2, r3] = renovar;
  assert.equal(A.decidirRenovacao(r1.id, { r_decisao: '1 · Liberar para mais [x] meses' }).ok, false, 'meses obrigatórios');
  assert.equal(A.decidirRenovacao(r1.id, { r_decisao: '1 · Liberar para mais [x] meses', r_quantidade: '6' }).ok, true);
  assert.equal(API.obter(r1.id).status, 'ativa');
  assert.equal(A.decidirRenovacao(r2.id, { r_decisao: '2 · Bloquear envios por [x] dias', r_quantidade: '10' }).ok, true);
  assert.equal(API.obter(r2.id).status, 'bloqueada');
  assert.equal(A.decidirRenovacao(r3.id, { r_decisao: '3 · Desligar da rede' }).ok, false, 'motivo obrigatório na opção 3');
  assert.equal(A.decidirRenovacao(r3.id, { r_decisao: '3 · Desligar da rede', r_motivo: 'CNPJ baixado.' }).ok, true);
  assert.equal(API.obter(r3.id).status, 'desligada');
  assert.equal(API.grupoCadastro(API.obter(r3.id)), 'recusados');

  // Perfil incompleto: AI-08 uma vez por dia (12 h) e AI-09 quando os 5 dias vencem.
  API.definirRelogio(() => new Date());
  const inc = API.lista().find(r => r.status === 'perfil_incompleto');
  assert.equal(A.maisPrazo(inc.id).ok, true);
  const meioDia = new Date();
  meioDia.setHours(13, 0, 0, 0);
  API.definirRelogio(() => meioDia);
  A.verificarPrazos();
  A.verificarPrazos();
  assert.equal(codigosMensagens(API, inc.id).filter(c => c === 'AI-08').length, 1, 'um lembrete por dia');
  API.definirRelogio(() => new Date(meioDia.getTime() + 6 * 24 * 60 * 60 * 1000));
  A.verificarPrazos();
  assert.ok(codigosMensagens(API, inc.id).includes('AI-09'));
  assert.equal(API.aguardaAdm(API.obter(inc.id)), true);
});

test('telas do usuário: convite, Indicar, Diretório, perfil público sem documentos e tela Perfil com barra', t => {
  const w = pagina(t, USUARIO, '#/');
  const API = w.ApiAdministradoras;
  w.LS.render();
  assert.ok(w.document.querySelector('.bv-card'), 'boas-vindas');
  assert.ok(w.document.querySelector('.topo .faixa'), 'cabeçalho com faixa (LS.ui.topo)');

  w.location.hash = '#/indicar';
  w.LS.render();
  assert.ok(w.document.querySelector('[data-f="ind_nome_fantasia"]'));
  w.document.querySelector('[data-act="admi-indicar"]').click();
  assert.ok(w.document.querySelectorAll('.tem-erro').length >= 3, 'campos obrigatórios em vermelho');

  w.location.hash = '#/diretorio';
  w.LS.render();
  const linhas = [...w.document.querySelectorAll('table.gadv tbody tr')];
  assert.equal(linhas.length, API.diretorio().length);
  assert.ok(linhas.every(tr => tr.querySelector('[data-act="admi-dir-reportar"]')), 'Reportar em cada linha');

  const ativa = API.diretorio()[0];
  w.location.hash = '#/diretorio/' + ativa.id;
  w.LS.render();
  const texto = w.document.getElementById('app').textContent;
  assert.ok(texto.includes(API.nome(ativa)));
  assert.ok(!texto.includes(ativa.d.cnpj), 'perfil público sem CNPJ');
  assert.ok(!texto.includes(ativa.d.cpf), 'perfil público sem CPF');
  assert.ok(!/cartao-cnpj|carteira-creci/.test(texto), 'perfil público sem documentos');

  // Responsável com perfil incompleto: tela Perfil com barra, 6 blocos e "Continuar de onde parei".
  const inc = API.lista().find(r => r.status === 'perfil_incompleto');
  API.st.gravar('sessao', { email: inc.d.email, reg: inc.id });
  w.location.hash = '#/perfil';
  w.LS.render();
  assert.ok(w.document.querySelector('.passos-card .barra'), 'barra de progresso');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 6);
  assert.ok(w.document.querySelector('[data-act="admi-perfil-continuar"]'));
  w.document.querySelector('[data-act="admi-perfil-continuar"]').click();
  w.LS.render();
  assert.match(w.location.hash, /#\/perfil\/empresa/, 'abre o primeiro bloco incompleto (5.1 parcial)');
  assert.ok(w.document.querySelector('[data-f="telefone_fixo"]'));
  igual(w.erros, []);
});

test('ADM: Linha de Produção com 8 filas, grade única sem pulso e sem cinza, ficha, C11 protegido e mensagens padrão', t => {
  const u = pagina(t, USUARIO, '#/');
  const w = pagina(t, 'dashboard-adm/index.html', '#/administradoras', { adm: true, armazenado: copiar(u) });
  w.LS.render();
  const estacoes = [...w.document.querySelectorAll('.adv-producao .adv-estacao b')].map(b => b.textContent);
  igual(estacoes.slice(0, 8), ['Indicações', 'Novas administradoras', 'Resultado da verificação', 'Perfis incompletos',
    'Aguardando liberação', 'Diretório', 'Renovações pendentes', 'Reclamações e suspensões']);
  const linhas = [...w.document.querySelectorAll('.admi-cadastros table.gadv tbody tr')];
  assert.equal(linhas.length, w.ApiAdministradoras.lista().length);
  assert.equal(w.document.querySelectorAll('.gb.proxima').length, 0, 'sem pulso');
  assert.equal(w.document.querySelectorAll('.admi-cadastros .gb.off').length, 0, 'sem cinza');
  const rotulos = tr => [...tr.querySelectorAll('.gb')].map(b => b.lastChild.textContent.trim()).filter(x => !/^Mais/.test(x));
  const primeira = rotulos(linhas[0]);
  igual(primeira.slice(0, 5), ['Abrir', 'Zap', 'Convite', 'Verificar CRECI/CNPJ', 'Aprovar registros']);
  assert.ok(linhas.every(tr => tr.querySelector('.cod')), 'código em cada linha');

  // Bloqueio explicado no clique.
  const indicada = w.ApiAdministradoras.lista().find(r => r.status === 'indicada');
  const linha = linhas.find(tr => tr.querySelector('.cod')?.textContent.trim() === indicada.id);
  linha.querySelector('[data-act="g-bloq"][data-acao="admi-liberar"]').click();
  assert.equal(w.document.querySelector('#modal .mhead h3').textContent, 'Ação bloqueada');
  w.LS.fecharModal();

  // Busca: código exato mostra só a própria linha e não cruza com CNPJ de outras administradoras.
  const buscar = termo => {
    const campo = w.document.querySelector('[data-gbusca]');
    campo.value = termo;
    campo.dispatchEvent(new w.Event('input', { bubbles: true }));
    return [...w.document.querySelectorAll('.admi-cadastros table.gadv tbody tr')]
      .map(tr => tr.querySelector('.cod')?.textContent.trim());
  };
  igual(buscar('ADMI-0001'), ['ADMI-0001'], 'código exato não traz outras linhas');
  const comCnpj = w.ApiAdministradoras.lista().find(r => r.d.cnpj);
  assert.ok(buscar(w.LS.dig(comCnpj.d.cnpj)).includes(comCnpj.id), 'busca por CNPJ continua funcionando');
  buscar('');

  // Fila Diretório.
  w.LS.adm.estado('administradoras').aba.administradoras = 'diretorio';
  w.LS.render();
  const doDiretorio = [...w.document.querySelectorAll('.admi-cadastros table.gadv tbody tr')];
  assert.equal(doDiretorio.length, w.ApiAdministradoras.lista().filter(r => r.status === 'ativa').length);

  // Ficha completa.
  const ativa = w.ApiAdministradoras.lista().find(r => r.status === 'ativa');
  w.location.hash = '#/administradoras/ficha/' + ativa.id;
  w.LS.render();
  assert.ok(w.document.querySelector('.fc-resumo'));
  const ficha = w.document.querySelector('.hub-card').textContent;
  for (const trecho of ['C01 · INDICAÇÃO', 'Verificação do CRECI e do CNPJ', 'Termos e declarações assinados', 'Problemas reportados']) {
    assert.ok(ficha.includes(trecho), 'ficha: ' + trecho);
  }

  // C11 protegido por senha master.
  const pendente = w.ApiAdministradoras.lista().find(r => r.status === 'pendente');
  w.location.hash = '#/administradoras/verificacao/' + pendente.id;
  w.LS.render();
  assert.ok(w.document.querySelector('[data-act="admi-master"]'), 'pede a senha master');
  assert.ok(!w.document.querySelector('[data-f="v_creci_j"]'), 'formulário fechado antes da senha');
  w.LS.adm.estado('administradoras').master = { [pendente.id]: true };
  w.LS.render();
  assert.ok(w.document.querySelector('[data-f="v_creci_j"]'), 'C11 aberto');
  assert.ok(w.document.querySelector('[data-f="v_print"]'), 'print da consulta');
  w.document.querySelector('[data-act="chip"][data-f="v_creci_j"][data-v="ATIVO"]').click();
  assert.equal(w.LS.adm.estado('administradoras').verificacao[pendente.id].v_creci_j, 'ATIVO', 'chip do C11 grava a situação');
  assert.ok(w.document.querySelector('.chip.on[data-f="v_creci_j"][data-v="ATIVO"]'), 'chip marcado');
  w.document.querySelector('[data-act="admi-registrar-verificacao"]').click();
  assert.ok(w.document.querySelector('.tem-erro [data-act="up-anexar"][data-f="v_print"]'), 'print obrigatório em vermelho');

  // Mensagens padrão AI-xx.
  w.location.hash = '#/administradoras/mensagens-padrao';
  w.LS.render();
  const ids = [...w.document.querySelectorAll('.ct-id')].map(b => b.textContent);
  assert.equal(ids.length, 13);
  assert.ok(ids.includes('AI-13') && ids.includes('AI-20'));
  igual(w.erros, []);
});

test('envio do cadastro: envia direto, mostra a mensagem padrão e abre a área de trabalho', async t => {
  const u = pagina(t, USUARIO, '#/');
  const APIu = u.ApiAdministradoras;
  const ind = APIu.acoes.indicar({ ind_nome_fantasia: 'Gaivota Envio', ind_cidade: 'Santos', ind_whatsapp: '(13) 99711-2244' }, 'CRT-0003');
  assert.equal(APIu.acoes.enviarConvite(ind.id).ok, true);
  assert.equal(APIu.acoes.aceitarConvite(ind.id, 'camila.4@example.invalid').ok, true);
  const ns = u.LS.modulos.obter('administradoras').ns;
  const armazenado = {
    ...copiar(u),
    [ns + ':sessao']: JSON.stringify({ email: 'camila.4@example.invalid', convite: ind.id }),
    [ns + ':rascunho']: JSON.stringify({ d: { ...cadastroInicial(u, 4), ...perfilCompleto() }, etapa: 2, erros: {}, voltaResumo: false })
  };
  const w = pagina(t, USUARIO, '#/resumo', { armazenado });
  w.LS.render();
  w.document.querySelector('[data-act="enviar-cadastro"]').click();
  assert.equal(w.document.getElementById('modal').hidden, true, 'sem confirmação antes de enviar');
  await new Promise(r => setTimeout(r, 30));
  assert.equal(w.location.hash, '#/area', 'encaminha para a área de trabalho');
  const carta = w.document.querySelector('#app > .mensagem-cadastro .lsm-carta');
  assert.ok(carta, 'mensagem padrão exibida');
  assert.match(carta.textContent, /Cadastro concluído/);
  assert.match(carta.textContent, /CADASTRO ENVIADO/);
  assert.doesNotMatch(carta.textContent, /básico/i, 'cadastro completo de uma vez (17/12/2026)');
  const irArea = carta.querySelector('.lsm-carta-btn');
  assert.match(irArea.textContent, /Continuar para a área de trabalho/);
  assert.equal(w.ApiAdministradoras.obter(ind.id).status, 'pendente');
  irArea.click();
  assert.ok(w.document.querySelector('.area-trabalho-pessoal .area-hero'), 'área de trabalho aberta');
  assert.match(w.document.querySelector('.aviso-cadastro').textContent, /CRECI-J/);
  assert.match(w.document.querySelector('.statusbox').textContent, /NOVA ADMINISTRADORA/);
  igual(w.erros, []);
});

test('C02: etapa 1 de 3 sem as dicas de e-mail e de CPF já cadastrado', t => {
  const w = pagina(t, USUARIO, '#/');
  const API = w.ApiAdministradoras;
  const A = API.acoes;
  const ind = A.indicar({ ind_nome_fantasia: 'Gaivota Imóveis', ind_cidade: 'Santos', ind_whatsapp: '(13) 99711-2233' }, 'CRT-0003');
  assert.equal(A.enviarConvite(ind.id).ok, true);
  assert.equal(A.aceitarConvite(ind.id, 'camila.2@example.invalid').ok, true);
  API.st.gravar('sessao', { email: 'camila.2@example.invalid', convite: ind.id });
  w.location.hash = '#/cadastro/basico';
  w.LS.render();
  const texto = w.document.getElementById('app').textContent;
  assert.ok(w.document.querySelector('[data-f="cpf"]'), 'campo CPF presente');
  assert.ok(texto.includes('E-mail') && texto.includes('camila.2@example.invalid'), 'campo E-mail presente');
  assert.ok(!texto.includes('É o e-mail da sua conta.'), 'sem dica do e-mail da conta');
  assert.ok(!texto.includes('Se o CPF já estiver na rede, os dados aparecem preenchidos.'), 'sem dica do CPF na rede');
  igual(w.erros, []);
});

test('cadastro completo de uma vez: C04 segue para o perfil 5.1 a 5.6 e o resumo mostra os 9 blocos (17/12/2026)', async t => {
  const u = pagina(t, USUARIO, '#/');
  const APIu = u.ApiAdministradoras;
  const ind = APIu.acoes.indicar({ ind_nome_fantasia: 'Gaivota Completa', ind_cidade: 'Santos', ind_whatsapp: '(13) 99711-2255' }, 'CRT-0003');
  assert.equal(APIu.acoes.enviarConvite(ind.id).ok, true);
  assert.equal(APIu.acoes.aceitarConvite(ind.id, 'camila.5@example.invalid').ok, true);
  const ns = u.LS.modulos.obter('administradoras').ns;
  const armazenado = {
    ...copiar(u),
    [ns + ':sessao']: JSON.stringify({ email: 'camila.5@example.invalid', convite: ind.id }),
    [ns + ':rascunho']: JSON.stringify({ d: cadastroInicial(u, 5), etapa: 2, erros: {}, voltaResumo: false })
  };
  const w = pagina(t, USUARIO, '#/cadastro/' + u.AdministradorasDados.etapas[2].slug, { armazenado });
  const D = w.AdministradorasDados;
  w.LS.render();
  assert.match(w.document.querySelector('[data-act="avancar"]').textContent, /perfil da administradora/);
  w.document.querySelector('[data-act="avancar"]').click();
  await new Promise(r => setTimeout(r, 30));
  assert.equal(w.location.hash, '#/perfil/' + D.perfil[0].slug, 'C04 abre o bloco 5.1 sem enviar');
  assert.equal(w.ApiAdministradoras.obter(ind.id).status, 'convidada', 'nada é enviado antes do perfil');
  w.location.hash = '#/resumo';
  await new Promise(r => setTimeout(r, 30));
  w.LS.render();
  assert.equal(w.document.querySelectorAll('.rs-bloco').length, D.etapas.length + D.perfil.length);
  assert.ok(w.document.querySelector('[data-act="enviar-cadastro"]').disabled, 'sem o perfil, o envio fica bloqueado');
  igual(w.erros, []);
});
