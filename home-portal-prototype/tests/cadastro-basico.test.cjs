/* Cadastro básico unificado (18/12/2026).
   Locatários ficou de fora em 01/01/2027: cadastro de uma tela, com perguntas próprias (tests/locatarios.test.cjs).
   A primeira etapa é igual nas 9 roles de cadastro de pessoas: nome, CPF, WhatsApp, e-mail travado, como conheceu
   (com a lista suspensa só dos corretores ATIVOS), observações em 2 linhas e somente os aceites LGPD e WhatsApp.
   O que está no básico não se repete nas etapas seguintes (menos nos dados bancários). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const MODULOS = {
  administradoras: 'AdministradorasDados',
  advogados: 'AdvogadosDados',
  correspondentes: 'CorrespondentesDados',
  corretores: 'CorretoresDados',
  despachantes: 'DespachantesDados',
  escreventes: 'EscreventesDados',
  fotografos: 'FotografosDados',
  investidores: 'InvestidoresDados',
  lideres: 'LideresDados'
};
const ROTULOS = ['Nome completo', 'CPF', 'WhatsApp com DDD', 'E-mail', 'Como conheceu a Rede Love Sale?', 'Corretor que indicou', 'Observações'];
// Dados bancários podem repetir nome e CPF do titular (exceção pedida).
const BANCARIO = /banc|favorecid|titular|pix|conta|agencia/;

function pagina(t, modulo, antes) {
  const dir = path.resolve(__dirname, '../app/dashboard', modulo);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/index.html', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  if (antes) antes(dom.window);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  }
  return dom.window;
}
const camposDe = etapa => etapa.secoes.flatMap(s => s.campos);

for (const [modulo, global] of Object.entries(MODULOS)) {
  test(modulo + ' · primeira etapa é o cadastro básico unificado', t => {
    const w = pagina(t, modulo);
    const D = w[global];
    const basico = D.etapas[0];
    const campos = camposDe(basico);
    const visiveis = campos.filter(f => f.tipo !== 'texto' || !f.travado || f.id === campos.find(c => c.tipo === 'email')?.id);
    // Mesmos rótulos e mesma ordem em todas as roles (o "Como conheceu" travado do convite fica de fora).
    const rotulos = [...new Set(visiveis.filter(f => f.tipo !== 'aceite' && !['origem_outro', 'indicador_codigo'].includes(f.id)).map(f => f.l))];
    assert.deepEqual(rotulos, ROTULOS);
    assert.deepEqual([...basico.secoes.map(s => s.titulo)], ['PARTE 1 · SEUS DADOS', 'PARTE 2 · COMO CONHECEU A REDE LOVE SALE', 'PARTE 3 · TERMOS']);
    // E-mail travado (vem da conta).
    const email = campos.find(f => f.tipo === 'email');
    assert.equal(email.travado, true);
    // Como conheceu: chips com "Indicado pelo corretor"; a lista suspensa só aparece nessa opção.
    const origem = campos.find(f => f.tipo === 'chips');
    assert.ok(w.LS.campos.ops(origem, {}).includes('Indicado pelo corretor'));
    const corretor = campos.find(f => f.l === 'Corretor que indicou');
    assert.equal(corretor.tipo, 'select');
    assert.equal(corretor.se({ [origem.id]: 'Google' }), false);
    assert.equal(corretor.se({ [origem.id]: 'Indicado pelo corretor' }), true);
    // Observações: 2 linhas, opcional.
    const obs = campos.find(f => f.l === 'Observações');
    assert.equal(obs.tipo, 'area');
    assert.equal(obs.linhas, 2);
    assert.equal(obs.req, false);
    // Termos do básico: somente LGPD (com VER TERMO) e WhatsApp, ambos obrigatórios.
    const aceites = campos.filter(f => f.tipo === 'aceite');
    assert.deepEqual([...aceites.map(f => f.id)], ['aceite_lgpd', 'aceite_whatsapp']);
    assert.ok(aceites.every(f => f.req !== false));
    assert.match(aceites[0].html, /Política de Privacidade \(LGPD\) · <button[^>]+>VER TERMO<\/button>/);
    assert.match(aceites[1].l, /WhatsApp/);
    assert.ok(!campos.some(f => f.tipo === 'checks' || f.tipo === 'upload'), 'sem outros termos nem anexos no básico');
  });

  test(modulo + ' · o que está no básico não se repete nas etapas seguintes', t => {
    const w = pagina(t, modulo);
    const D = w[global];
    const doBasico = new Set(camposDe(D.etapas[0]).map(f => f.id));
    const rotulosBasico = new Set(['Nome completo', 'CPF', 'WhatsApp', 'WhatsApp com DDD', 'E-mail', 'Confirmar e-mail']);
    for (const etapa of D.etapas.slice(1)) {
      for (const f of camposDe(etapa)) {
        if (BANCARIO.test(f.id)) continue;
        assert.ok(!doBasico.has(f.id), etapa.slug + ' repete ' + f.id);
        assert.ok(!rotulosBasico.has(f.l), etapa.slug + ' repete o rótulo ' + f.l);
      }
    }
  });
}

test('lista suspensa "Corretor que indicou" mostra só corretores ATIVOS', t => {
  const w = pagina(t, 'advogados', janela => {
    janela.localStorage.setItem('ls-corretores-v1:cadastros', JSON.stringify([
      { id: 'CRT-0901', status: 'ativo', d: { nome_completo: 'Zélia Ativa Souza', cidade: 'Santos' } },
      { id: 'CRT-0902', status: 'pendente', d: { nome_completo: 'Pedro Pendente Lima', cidade: 'Santos' } },
      { id: 'CRT-0903', status: 'inativo', d: { nome_completo: 'Inês Inativa Prado', cidade: 'Guarujá' } },
      { id: 'CRT-0904', status: 'ativo', d: { nome_completo: 'Bruno Ativo Rocha', cidade: 'Guarujá' } }
    ]));
  });
  const nomes = w.LS.cadastroBasico.corretoresAtivos();
  assert.deepEqual([...nomes], ['Bruno Ativo Rocha · Guarujá', 'Zélia Ativa Souza · Santos']);
  const campo = camposDe(w.AdvogadosDados.etapas[0]).find(f => f.l === 'Corretor que indicou');
  assert.deepEqual([...w.LS.campos.ops(campo, { origem: 'Indicado pelo corretor' })], [...nomes]);
  // Valor gravado antes (corretor que deixou de ser ativo) continua na lista para não invalidar o cadastro.
  assert.ok(w.LS.campos.ops(campo, { indicador: 'Inês Inativa Prado · Guarujá' }).includes('Inês Inativa Prado · Guarujá'));
});

test('tela do básico: e-mail travado, observações em 2 linhas e lista de corretores ao escolher a indicação', t => {
  const w = pagina(t, 'fotografos');
  const API = w.ApiFotografos;
  API.st.gravar('sessao', { email: 'basico@example.invalid' });
  API.st.gravar('rascunho', { d: { email: 'basico@example.invalid' }, etapa: 0, erros: {} });
  w.LS.ir('cadastro/basico');
  w.LS.render();
  const doc = w.document;
  assert.ok(doc.querySelector('.campo.trav'), 'e-mail travado');
  assert.equal(doc.querySelector('textarea[data-f="observacoes_basico"]').getAttribute('rows'), '2');
  assert.equal(doc.querySelector('[data-f="corretor_indicacao"]'), null, 'sem a lista antes de escolher a indicação');
  doc.querySelector('[data-act="chip"][data-f="origem_cadastro"][data-v="Indicado pelo corretor"]').click();
  assert.ok(doc.querySelector('[data-f="corretor_indicacao"]'), 'lista suspensa dos corretores');
  assert.equal(doc.querySelectorAll('.ls-ver-termo').length, 1, 'VER TERMO só no aceite LGPD');
  assert.ok(doc.querySelector('[data-f="aceite_whatsapp"]'));
  assert.equal(doc.querySelector('.sec-sub'), null, 'sem textos cinzas abaixo das seções');
});

test('base de corretores sem nenhum ATIVO: a lista "Corretor que indicou" fica vazia (sem nomes de demonstração)', t => {
  const w = pagina(t, 'advogados', janela => {
    janela.localStorage.setItem('ls-corretores-v1:cadastros', JSON.stringify([
      { id: 'CRT-0911', status: 'pendente', d: { nome_completo: 'Pedro Pendente Lima', cidade: 'Santos' } },
      { id: 'CRT-0912', status: 'inativo', d: { nome_completo: 'Inês Inativa Prado', cidade: 'Guarujá' } }
    ]));
  });
  assert.equal(w.LS.cadastroBasico.corretoresAtivos().length, 0);
});

test('Design Kit: o guia "Cadastro básico" abre na página própria', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../app/kit/index.html'), 'utf8');
  assert.ok(html.includes("'cadastro-basico': ['cadastro-basico']"), 'seção ligada ao mapa de páginas próprias');
  assert.ok(fs.readFileSync(path.resolve(__dirname, '../app/kit/guias-armando.js'), 'utf8').includes("guia('cadastro-basico')"), 'cartão em Guias do Armando');
});
