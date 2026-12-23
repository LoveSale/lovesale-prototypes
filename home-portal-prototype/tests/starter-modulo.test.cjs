/* Starter de módulo: catálogo oficial intacto, fluxo do usuário, grade única da ADM e gerador criar-modulo. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');

function pagina(t, relativo, rota = '', adm = false, raiz = RAIZ) {
  const arquivo = path.join(raiz, relativo);
  const dir = path.dirname(arquivo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/' + relativo.replace(/\\/g, '/') + rota,
    runScripts: 'outside-only'
  });
  if (adm) autenticarAdm(dom.window);
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  }
  return dom.window;
}

test('o catálogo oficial, a Home e a ADM não carregam o starter', () => {
  const modulos = require('../lib/modulos.js');
  assert.equal(modulos.obter('exemplo'), undefined);
  assert.ok(!modulos.lista.some(m => m.sigla === 'EXE'));
  for (const arquivo of ['index.html', 'dashboard-adm/index.html', 'testes/index.html']) {
    const html = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');
    assert.ok(!html.includes('starter-modulo'), arquivo + ' não deve citar o starter');
  }
});

test('visão do usuário: valida, envia e abre a área de trabalho com o código', t => {
  const w = pagina(t, 'starter-modulo/app/dashboard/exemplo/index.html', '#/');
  const { ApiExemplo: API, ValidacaoExemplo: V, ExemploDados: D } = w;
  assert.equal(w.LS.modulos.obter('exemplo').sigla, 'EXE');
  assert.equal(API.lista().length, 5);
  for (const r of API.lista()) assert.match(r.d.email, /@example\.invalid$/);

  w.LS.render();
  assert.ok(w.document.querySelector('.bv-card'), 'convite');
  assert.ok(w.document.querySelector('.topo .faixa'), 'cabeçalho com faixa');

  assert.equal(V.etapa(0, { nome_completo: 'Ana' }).nome_completo, 'Informe nome e sobrenome.');
  const usado = API.lista()[0].d.cpf;
  assert.match(V.etapa(0, { cpf: usado }, cpf => API.docUsado(cpf)).cpf, /já está cadastrado/);

  const d = {
    nome_completo: 'Camila Rezende Barros', cpf: w.LS.cpfTeste(552300001), whatsapp: '(13) 99000-0004',
    email: 'camila.teste@example.invalid', origem: 'Instagram', aceite_lgpd: true, aceite_whatsapp: true,
    data_nascimento: '12/08/1990', rg: '41.204.118-6', rg_orgao: 'SSP/SP', uf: 'SP', cidade: 'Santos', cidades_atuacao: 'Santos',
    area_atuacao: 'Residencial', documento: 'documento.pdf', autoriza_consulta_spc: true
  };
  D.etapas.forEach((_, i) => assert.deepEqual({ ...V.etapa(i, d) }, {}, 'etapa ' + (i + 1) + ' completa'));
  assert.deepEqual({ ...V.aceites(d) }, {});
  const { cadastro } = API.acoes.enviarCadastro(d);
  const id = cadastro.id;
  assert.equal(id, 'EXE-0006');
  assert.equal(API.obter(id).status, D.ST.ANALISE);
  assert.equal(API.obter(id).d.autoriza_oportunidades, false, 'termo opcional fica registrado como Não');
  const mensagens = API.mensagens().filter(m => m.reg === id).map(m => m.para).sort().join(',');
  assert.equal(mensagens, 'ADM,usuario');
  assert.equal(API.acoes.enviarCadastro({ ...d, whatsapp: '(13) 99000-0005' }).ok, false, 'e-mail não repete na rede');

  API.st.gravar('sessao', { email: d.email, reg: id });
  w.location.hash = '#/area';
  w.LS.render();
  assert.ok(w.document.querySelector('.area-trabalho-pessoal'), 'área de trabalho desde o envio');
  assert.match(w.document.querySelector('.aviso-cadastro').textContent, /EXE-0006/);
  const atalhos = [...w.document.querySelectorAll('.area-card strong')].map(x => x.textContent);
  assert.ok(atalhos.includes('TODAS AS MENSAGENS'));
  assert.ok(atalhos.includes('Ver cadastro'));
  assert.ok(!atalhos.includes('Minhas mensagens'));
  w.location.hash = '#/todas-mensagens';
  w.LS.render();
  assert.ok(w.document.querySelector('.chat-contato'), 'conversa por setor');
  w.location.hash = '#/ver-cadastro';
  w.LS.render();
  assert.match(w.document.querySelector('.ficha-cadastro').textContent, /Camila Rezende Barros/);
});

test('criação da conta: o código nasce com a conta, continua no envio e o envio é direto', async t => {
  const w = pagina(t, 'starter-modulo/app/dashboard/exemplo/index.html', '#/criar-conta');
  const { ApiExemplo: API } = w;
  const $ = s => w.document.querySelector(s);
  const ate = async (cond, oque) => {
    for (let i = 0; i < 100 && !cond(); i++) await new Promise(r => setTimeout(r, 10));
    assert.ok(cond(), oque);
  };
  const tela = () => w.LS.app.tela().id;
  w.LS.render();
  w.LS.app.preencher();
  $('[data-act="aceitar-convite"]').click();
  await ate(() => tela() === 'cadastro-basico', 'abre o Cadastro Básico');
  const [entrada] = w.LS.preenchimento.lista('exemplo');
  assert.equal(entrada.id, 'EXE-0006');
  assert.equal(entrada.status, 'PREENCHENDO CADASTRO');

  w.LS.app.preencher();
  $('[data-act="avancar"]').click();
  await ate(() => $('.mensagem-cadastro'), 'mensagem de fim do Básico');
  for (let i = 0; i < 3 && $('.mensagem-cadastro button'); i++) $('.mensagem-cadastro button').click();
  await ate(() => tela() === 'cadastro-atuacao', 'segunda etapa');
  w.LS.app.preencher();
  $('[data-act="avancar"]').click();
  await ate(() => tela() === 'resumo', 'resumo');
  assert.equal($('.rs-titulo h2').textContent, 'Confira seus dados e envie seu cadastro abaixo');
  w.LS.app.preencher();
  $('[data-act="enviar-cadastro"]').click();
  assert.equal($('#modal').hidden, true, 'sem pop-up de confirmação');
  await ate(() => API.obter('EXE-0006'), 'mesmo código no envio');
  assert.equal(w.LS.preenchimento.lista('exemplo').length, 0);
});

test('API: regras de aprovação, ajuste, recusa e reabertura ficam na camada de dados', t => {
  const w = pagina(t, 'starter-modulo/app/dashboard/exemplo/index.html');
  const { ApiExemplo: API, ExemploDados: D } = w;
  const A = API.acoes;
  assert.equal(A.aprovar('EXE-0001').ok, false, 'sem documentos conferidos');
  assert.equal(A.conferirDocs('EXE-0001').ok, true);
  assert.equal(A.aprovar('EXE-0001').ok, true);
  assert.equal(API.obter('EXE-0001').status, D.ST.ATIVO);
  assert.equal(A.pedirAjuste('EXE-0002', { etapas: [1] }).ok, false, 'motivo obrigatório');
  assert.equal(A.pedirAjuste('EXE-0002', { motivo: 'Confira a cidade.' }).ok, false, 'etapa obrigatória');
  assert.equal(A.pedirAjuste('EXE-0002', { motivo: 'Confira a cidade.', etapas: [1] }).ok, true);
  assert.equal(A.reenviar('EXE-0002', { cidade: 'Santos' }).ok, true);
  assert.equal(API.obter('EXE-0002').status, D.ST.ANALISE);
  assert.equal(A.reabrir('EXE-0005', 'Nova análise.').ok, true);
  assert.equal(API.grupoCadastro(API.obter('EXE-0005')), 'pendentes');
});

test('correção focada: a pessoa reenvia só o documento recusado', t => {
  const w = pagina(t, 'starter-modulo/app/dashboard/exemplo/index.html');
  const { ApiExemplo: API, ExemploDados: D } = w;
  API.st.gravar('sessao', { email: API.obter('EXE-0003').d.email, reg: 'EXE-0003' });
  w.LS.render();
  const enviar = () => w.document.querySelector('[data-act="cf-reenviar"]');
  assert.equal(w.document.querySelectorAll('.cf-doc').length, 1);
  assert.equal(enviar().disabled, true);
  w.LS.app.preencher();
  assert.equal(enviar().disabled, false);
  enviar().click();
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.equal(API.obter('EXE-0003').status, D.ST.ANALISE);
  assert.equal(API.obter('EXE-0003').ajuste, undefined);
});

test('prévia ADM: grade única sem pulso e sem cinza, Preenchendo e bloqueio explicado', t => {
  const w = pagina(t, 'starter-modulo/previa-adm.html', '#/exemplo', true);
  w.LS.render();
  const linhas = [...w.document.querySelectorAll('table.gadv tbody tr')];
  assert.equal(linhas.length, 5);
  assert.equal(w.document.querySelectorAll('.gb.proxima').length, 0, 'sem pulso');
  assert.equal(w.document.querySelectorAll('.gb.off').length, 0, 'sem cinza');
  assert.match(w.document.querySelector('.abas').textContent, /Preenchendo/);

  const linha = cod => linhas.find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const rotulos = raiz => [...raiz.querySelectorAll('.gb')].map(b => b.lastChild.textContent.trim());
  assert.deepEqual(rotulos(linha('EXE-0001')), ['Abrir', 'Zap', 'Aprovar', 'Pedir ajuste', 'Recusar', 'Histórico']);

  linha('EXE-0001').querySelector('[data-act="g-bloq"][data-acao="exe-aprovar"]').click();
  assert.equal(w.document.querySelector('#modal .mhead h3').textContent, 'Ação bloqueada');
  w.LS.fecharModal();

  linha('EXE-0002').querySelector('[data-act="exe-aprovar"]').click();
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.equal(w.ApiExemplo.obter('EXE-0002').status, 'ativo');

  w.document.querySelector('[data-act="exe-ajuste"][data-id="EXE-0001"]').click();
  w.document.querySelector('#modal [name="adm-etapa"][value="1"]').checked = true;
  w.document.querySelector('#adm-motivo').value = 'Confira o RG.';
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.deepEqual([...w.ApiExemplo.obter('EXE-0001').ajuste.etapas], [1]);

  w.location.hash = '#/exemplo/ficha/EXE-0003';
  w.LS.render();
  assert.ok(w.document.querySelector('.fc-resumo'), 'ficha');
  assert.ok(rotulos(w.document).includes('Conferir docs'), 'Conferir docs só na ficha');
  assert.match(w.document.querySelector('.fc-res-txt').textContent, /Otávio Ramalho Dutra/);
});

test('gerador: cria um módulo completo numa cópia, já ligado nas mensagens e na sincronização', t => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-gerador-'));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  for (const item of ['starter-modulo', 'scripts', 'lib', 'dashboard-adm', 'app/dashboard', 'components', 'prototipo', 'package.json']) {
    fs.cpSync(path.join(RAIZ, item), path.join(raiz, item), { recursive: true });
  }
  execFileSync(process.execPath, ['scripts/criar-modulo.mjs', '--codigo', 'zzvistoria', '--nome', 'Vistoria', '--sigla', 'ZZV'], { cwd: raiz, encoding: 'utf8' });
  const ler = arquivo => fs.readFileSync(path.join(raiz, arquivo), 'utf8');
  const catalogo = require(path.join(raiz, 'lib', 'modulos.js'));
  const modulo = catalogo.obter('zzvistoria');
  assert.equal(modulo.ns, 'ls-zzvistoria-v1');
  assert.equal(modulo.mensagens.dono, 'usuario');
  const html = ler('app/dashboard/zzvistoria/index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(x => x[1]);
  // O módulo gerado carrega as mesmas peças do kit que os cadastros oficiais.
  const oficial = fs.readFileSync(path.join(RAIZ, 'app/dashboard/correspondentes/index.html'), 'utf8');
  const comuns = [...oficial.matchAll(/<script src="([^"]+)"/g)].map(x => x[1]).filter(x => !x.includes('correspondentes'));
  assert.deepEqual(scripts.filter(x => !x.includes('zzvistoria')), comuns);
  const gerados = ['app/dashboard/zzvistoria/index.html', 'components/dashboard/zzvistoria/dados.js', 'components/dashboard/zzvistoria/app.js',
    'lib/api/zzvistoria.js', 'lib/validation/zzvistoria.js', 'dashboard-adm/modulos/zzvistoria.js'];
  for (const arquivo of gerados) assert.doesNotMatch(ler(arquivo), /STARTER|NO-MODULO|[Ee]xemplo'|ApiExemplo/, arquivo);
  assert.match(ler('components/dashboard/zzvistoria/dados.js'), /LS\.mensagensPadrao\.catalogar\('zzvistoria', lista\)/);
  assert.match(ler('dashboard-adm/index.html'), /lib\/api\/zzvistoria\.js/);

  const w = pagina(t, 'app/dashboard/zzvistoria/index.html', '', false, raiz);
  w.ApiZzvistoria.st.gravar('sessao', { email: w.ApiZzvistoria.obter('ZZV-0004').d.email, reg: 'ZZV-0004' });
  w.location.hash = '#/todas-mensagens';
  w.LS.render();
  assert.equal(w.LS.app.tela().id, 'todas-mensagens');
  assert.ok(w.ApiTodasMensagens.liberado('zzvistoria'), 'entra em Todas as Mensagens sem editar outro arquivo');
  assert.match(String(w.ZzvistoriaDados.MENSAGENS[0].codigo), /^\d{4,}$/, 'a mensagem ganha número sozinha');
});

test('gerador: simula o módulo novo e recusa código ou sigla em uso', () => {
  const script = path.join(RAIZ, 'scripts', 'criar-modulo.mjs');
  // Código e sigla reservados ao teste: nunca colidem com um módulo real.
  const saida = execFileSync(process.execPath, [script, '--codigo', 'zzsimulacao', '--nome', 'Simulação', '--sigla', 'ZZQ', '--simular'],
    { cwd: RAIZ, encoding: 'utf8' });
  assert.match(saida, /SIMULAÇÃO/);
  for (const arquivo of ['app/dashboard/zzsimulacao/index.html', 'components/dashboard/zzsimulacao/app.js',
    'lib/api/zzsimulacao.js', 'lib/validation/zzsimulacao.js', 'dashboard-adm/modulos/zzsimulacao.js']) {
    assert.ok(saida.includes(arquivo), arquivo);
    assert.ok(!fs.existsSync(path.join(RAIZ, arquivo)), 'simulação não grava ' + arquivo);
  }
  for (const args of [['--codigo', 'advogados', '--nome', 'X', '--sigla', 'XYZ'], ['--codigo', 'novos', '--nome', 'X', '--sigla', 'ADV']]) {
    const r = spawnSync(process.execPath, [script, ...args, '--simular'], { cwd: RAIZ, encoding: 'utf8' });
    assert.equal(r.status, 1);
  }
});
