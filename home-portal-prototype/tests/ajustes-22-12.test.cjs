/* Correções pedidas em 22/12/2026: resumo de todos os cadastros, termos no fim, nome e CPF bloqueados,
   órgão emissor, lista longa com procura, Líderes (CRECI jurídico, bancários no fim) e investidores nos grids. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
function pagina(t, rel) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/not implemented/i.test(e.message)) erros.push(e.message); });
  const { window: w } = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  t.after(() => w.close());
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  w.erros = erros;
  return w;
}
const usuario = m => 'app/dashboard/' + m + '/index.html';
const DADOS = { administradoras: 'aceitesEnvio', advogados: 'aceites', correspondentes: 'aceitesEnvio', corretores: 'aceites', fotografos: 'aceites',
  investidores: 'aceites', lideres: 'aceites' };
const SPC = { correspondentes: 'aceite_consulta', corretores: 'autoriza_consulta_cpf_creci' };

// Locatários não tem resumo desde 01/01/2027: cadastro de uma tela, com três aceites (tests/locatarios.test.cjs).
test('termos do resumo em todos os cadastros: LGPD e SPC/Serasa obrigatórios, oportunidades opcional', t => {
  for (const [m, chave] of Object.entries(DADOS)) {
    const w = pagina(t, usuario(m));
    const D = w[m[0].toUpperCase() + m.slice(1) + 'Dados'];
    const lista = [...D[chave]];
    const spc = SPC[m] || 'autoriza_consulta_spc';
    const oport = 'autoriza_oportunidades';
    const vazio = Object.keys(w.LS.campos.validar(lista, {}));
    assert.ok(vazio.includes('aceite_lgpd') && vazio.includes(spc), m + ': obrigatórios');
    assert.ok(!vazio.includes(oport), m + ': oportunidades é opcional');
    assert.ok(lista.some(f => f.id === oport), m);
    const html = w.LS.ui.resumoEnvio({ aceites: lista, d: { aceite_lgpd: true }, act: 'x' });
    assert.match(html, /data-f="aceite_lgpd" data-no-resumo checked>/, m + ': LGPD do básico vem marcado e dá para desmarcar');
    const semLgpd = w.LS.campos.validar(lista, { aceite_lgpd: false, [spc]: false });
    assert.ok(semLgpd.aceite_lgpd && semLgpd[spc], m + ': obrigatório desmarcado não envia');
    assert.equal(w.LS.aceitesResumo.gravar(lista, { aceite_lgpd: false }).aceite_lgpd, false, m + ': vale o que a pessoa desmarcou');
    const gravado = w.LS.aceitesResumo.gravar(lista, { aceite_lgpd: true });
    assert.equal(gravado[oport], false, m + ': o opcional não marcado fica gravado como Não');
    // Dados pessoais com nome e CPF bloqueados.
    const secao = [...D.etapas].flatMap(e => [...e.secoes]).find(s => s.identidade);
    assert.ok(secao, m + ': seção de dados pessoais com identidade');
    const nome = secao.identidade.nome || 'nome_completo';
    const cpf = secao.identidade.cpf || 'cpf';
    const trecho = w.document.createElement('div');
    trecho.innerHTML = w.LS.campos.secao(secao, { [nome]: 'Pessoa Teste', [cpf]: '111.444.777-35' }, {});
    const travados = [...trecho.querySelectorAll('.campo.trav')].map(x => x.textContent);
    assert.ok(travados.some(x => x.includes('Pessoa Teste')) && travados.some(x => x.includes('111.444.777-35')), m);
    assert.equal(trecho.querySelector('input[data-f="' + nome + '"], input[data-f="' + cpf + '"]'), null, m + ': sem edição');
    // Quem tem RG tem órgão emissor.
    const ids = [...D.etapas].flatMap(e => [...e.secoes].flatMap(s => [...s.campos].map(f => f.id)));
    assert.equal(ids.includes('rg'), ids.includes('rg_orgao'), m + ': órgão emissor junto do RG');
    assert.deepEqual(w.erros, [], m);
  }
});

test('lista longa (cidades, estados) deixa digitar para procurar; lista curta não', t => {
  const w = pagina(t, usuario('lideres'));
  const d = {};
  const f = { id: 'uf', l: 'Estado', tipo: 'select', opcoes: 'AC AL AM BA CE DF ES GO SP'.split(' ') };
  const curto = { ...f, id: 'curto', opcoes: ['A', 'B'] };
  w.LS.campos.definir([f, curto]);
  w.LS.campos.ligar(() => d, () => {});
  const caixa = w.document.createElement('div');
  w.document.body.append(caixa);
  const abrir = campo => {
    caixa.innerHTML = w.LS.campos.html(campo, d);
    caixa.querySelector('[data-act="dd"]').click();
    caixa.innerHTML = w.LS.campos.html(campo, d);
    return caixa.querySelector('[data-dd-busca]');
  };
  assert.ok(abrir(f), 'procura na lista longa');
  assert.equal(abrir(curto), null);
});

test('líderes: CRECI jurídico opcional com anexo obrigatório, dias com Todos, equipe explicada e bancários por último', t => {
  const w = pagina(t, usuario('lideres'));
  const D = w.LideresDados;
  const campos = [...D.etapas].flatMap(e => [...e.secoes].flatMap(s => [...s.campos]));
  const c = id => campos.find(f => f.id === id);
  assert.equal(D.etapas.at(-1).slug, 'bancarios');
  assert.equal(c('creci_fisico_uf'), undefined);
  assert.equal(c('regioes_domina'), undefined);
  assert.equal(c('creci_juridico').req, false);
  assert.equal(w.LS.campos.visivel(c('doc_creci_pj'), {}), false);
  assert.ok(w.LS.campos.visivel(c('doc_creci_pj'), { creci_juridico: '123.456' }) && w.LS.campos.obrig(c('doc_creci_pj')));
  assert.equal(c('tempo_servico').tipo, 'texto');
  assert.equal(c('dias_disponiveis').todas, 'Todos');
  assert.equal(c('equipe_liderada').linhas, 3);
  assert.deepEqual(w.erros, []);
});

test('investidores: as opções aparecem para o corretor e o líder mesmo com o cadastro em andamento', t => {
  for (const [m, reg] of [['corretores', 'CRT-0001'], ['lideres', 'LID-0001']]) {
    const w = pagina(t, usuario(m));
    const html = w.GradeInvestidores.meus(reg);
    assert.match(html, /PREENCHENDO/, m);
    assert.match(html, /data-act="inv-opcoes"/, m);
    const parciais = w.ApiInvestidores.emPreenchimento(reg);
    assert.ok(parciais.length >= 1 && parciais.every(r => !('cpf' in r.d) && !('banco' in r.d)), m + ': sem CPF nem banco');
    assert.deepEqual(w.erros, [], m);
  }
});

test('favorecido: o nome não vem sozinho (menos em Correspondentes, regra RN-10)', t => {
  const w = pagina(t, usuario('investidores'));
  const fav = o => w.LS.bancarios.campos(o).find(f => f.id === 'favorecido');
  assert.equal(fav({}).valorPadrao, undefined);
  assert.equal(fav({ travarFavorecido: true }).travado, true);
});
