/* Starter de módulo: catálogo oficial intacto, fluxo do usuário, grade única da ADM e gerador criar-modulo. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');

function pagina(t, relativo, rota = '', adm = false) {
  const arquivo = path.join(RAIZ, relativo);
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

test('visão do usuário: valida, envia e mostra o cartão de espera com o código', t => {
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
    nome_completo: 'Camila Rezende Barros', data_nascimento: '12/08/1990', cpf: w.LS.cpfTeste(552300001),
    telefone: '(13) 90000-0004', email: 'camila.teste@example.invalid', cidade: 'Santos', uf: 'SP',
    area_atuacao: 'Residencial', documento: 'documento.pdf', declaracao: true, aceite_lgpd: true
  };
  D.etapas.forEach((_, i) => assert.ok(V.completa(i, d), 'etapa ' + (i + 1) + ' completa'));
  const id = API.acoes.enviarCadastro(d);
  assert.equal(id, 'EXE-0006');
  assert.equal(API.obter(id).status, D.ST.ANALISE);
  const mensagens = API.mensagens().filter(m => m.reg === id).map(m => m.para).sort().join(',');
  assert.equal(mensagens, 'ADM,usuario');

  API.st.gravar('sessao', { email: d.email, reg: id });
  w.LS.render();
  assert.ok(w.document.querySelector('.espera-cadastro'));
  assert.match(w.document.querySelector('.espera-protocolo b').textContent, /EXE-0006/);
});

test('API: regras de aprovação, ajuste, recusa e reabertura ficam na camada de dados', t => {
  const w = pagina(t, 'starter-modulo/app/dashboard/exemplo/index.html');
  const { ApiExemplo: API, ExemploDados: D } = w;
  const A = API.acoes;
  assert.equal(A.aprovar('EXE-0001').ok, false, 'sem documentos conferidos');
  assert.equal(A.conferirDocs('EXE-0001').ok, true);
  assert.equal(A.aprovar('EXE-0001').ok, true);
  assert.equal(API.obter('EXE-0001').status, D.ST.ATIVO);
  assert.equal(A.pedirAjuste('EXE-0002', '').ok, false, 'motivo obrigatório');
  assert.equal(A.pedirAjuste('EXE-0002', 'Foto ilegível.').ok, true);
  assert.equal(A.reenviar('EXE-0002', { cidade: 'Santos' }).ok, true);
  assert.equal(API.obter('EXE-0002').status, D.ST.ANALISE);
  assert.equal(A.reabrir('EXE-0005', 'Nova análise.').ok, true);
  assert.equal(API.grupoCadastro(API.obter('EXE-0005')), 'pendentes');
});

test('prévia ADM: grade única sem pulso e sem cinza, ação feita em azul médio e bloqueio explicado', t => {
  const w = pagina(t, 'starter-modulo/previa-adm.html', '#/exemplo', true);
  w.LS.render();
  const linhas = [...w.document.querySelectorAll('table.gadv tbody tr')];
  assert.equal(linhas.length, 5);
  assert.equal(w.document.querySelectorAll('.gb.proxima').length, 0, 'sem pulso');
  assert.equal(w.document.querySelectorAll('.gb.off').length, 0, 'sem cinza');

  const linha = cod => linhas.find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const rotulos = [...linha('EXE-0001').querySelectorAll('.gb')].map(b => b.lastChild.textContent.trim());
  assert.deepEqual(rotulos, ['Abrir', 'Zap', 'Conferir docs', 'Aprovar', 'Pedir ajuste', 'Recusar', 'Histórico']);
  assert.ok(!linha('EXE-0002').querySelector('[data-act="exe-conferir"]').classList.contains('feito'), 'azul suave só depois do clique do gestor');

  linha('EXE-0001').querySelector('[data-act="g-bloq"][data-acao="exe-aprovar"]').click();
  assert.equal(w.document.querySelector('#modal .mhead h3').textContent, 'Ação bloqueada');
  w.LS.fecharModal();

  linha('EXE-0002').querySelector('[data-act="exe-aprovar"]').click();
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.equal(w.ApiExemplo.obter('EXE-0002').status, 'ativo');

  w.location.hash = '#/exemplo/ficha/EXE-0003';
  w.LS.render();
  assert.ok(w.document.querySelector('.fc-resumo'), 'ficha');
  assert.match(w.document.querySelector('.fc-res-txt').textContent, /Otávio Ramalho Dutra/);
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
