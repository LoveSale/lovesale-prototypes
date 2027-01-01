/* Código definitivo desde a criação da conta, em todas as roles (22/12/2026).
   1. criar a conta já dá o código, o status PREENCHENDO CADASTRO e a caixa Minhas Mensagens;
   2. quem preenche não entra em cadastros: sem vitrine, sem clientes e fora da fila de análise;
   3. lembretes com 1, 3 e 7 dias, ARQUIVADO com 30 dias e volta sem perder o código nem o rascunho;
   4. no envio o código é o mesmo e a pessoa sai de Preenchendo.
   Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const DIA = 86400000;
const PAPEIS = ['advogados', 'corretores', 'lideres', 'correspondentes', 'fotografos', 'investidores', 'locatarios', 'administradoras'];
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));
const espera = ms => new Promise(ok => setTimeout(ok, ms));
function pagina(rel, copiarDe, hash = '') {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + hash, runScripts: 'outside-only' }).window;
  abertas.push(w);
  if (rel.startsWith('dashboard-adm')) autenticarAdm(w);
  if (copiarDe) for (let i = 0; i < copiarDe.localStorage.length; i++) w.localStorage.setItem(copiarDe.localStorage.key(i), copiarDe.localStorage.getItem(copiarDe.localStorage.key(i)));
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  return w;
}
const api = (w, papel) => w['Api' + papel[0].toUpperCase() + papel.slice(1)];
const emailDe = papel => 'inicio.' + papel + '@example.invalid';
async function criar(w, papel, email = emailDe(papel)) {
  const A = api(w, papel);
  if (papel === 'lideres') assert.equal((await A.acoes.criarConta(email, 'senha-teste-1')).ok, true);
  else await A.criarConta(email, 'senha-teste-1');
  if (papel === 'corretores') A.acoes.criarConvidado(email, {});
  return w.LS.preenchimento.obter(papel, email);
}
const loja = (w, papel) => w.LS.store(w.LS.modulos.obter(papel).ns);
// Muda a data do último avanço para simular o tempo parado.
function parado(w, papel, dias) {
  const st = loja(w, papel);
  st.gravar('preenchendo', st.ler('preenchendo', []).map(e => (e.email === emailDe(papel) ? { ...e, ultimoAvanco: Date.now() - dias * DIA - 60000 } : e)));
}

for (const papel of PAPEIS) {
  test(papel + ': o código nasce com a conta, com mensagens e fora da fila de análise', async () => {
    const w = pagina('dashboard-adm/index.html');
    const A = api(w, papel);
    const antes = A.lista().filter(r => A.grupoCadastro(r) === 'pendentes').length;
    const maior = Math.max(...A.lista().map(r => +r.id.split('-')[1]));
    const e = await criar(w, papel);
    assert.match(e.id, new RegExp('^' + w.LS.modulos.obter(papel).sigla + '-\\d{4}$'));
    assert.ok(+e.id.split('-')[1] > maior, 'número nunca reaproveitado');
    assert.equal(e.status, 'PREENCHENDO CADASTRO');
    assert.equal(A.lista().filter(r => A.grupoCadastro(r) === 'pendentes').length, antes, 'não aumenta a fila da ADM');
    if (papel !== 'corretores') assert.ok(!A.lista().some(r => r.id === e.id), 'não está em cadastros: sem vitrine e sem clientes');
    const T = w.ApiTodasMensagens;
    const boas = T.listar(papel, e.id).todas.find(m => m.titulo === 'SEU CADASTRO FOI INICIADO');
    assert.ok(boas.texto.includes(e.id), 'a mensagem informa o código');
    assert.equal(T.usuarios().filter(u => u.papel === papel && u.reg === e.id).length, 1, 'aparece em Mensagens de todos, uma vez');
    // O mesmo e-mail volta sempre para o mesmo código e o próximo cadastro recebe outro.
    A.criarConta && papel !== 'lideres' && await A.criarConta(emailDe(papel), 'senha-teste-1');
    assert.equal(w.LS.preenchimento.lista(papel).filter(x => x.email === emailDe(papel)).length, 1);
    assert.notEqual((await criar(w, papel, 'outra.' + papel + '@example.invalid')).id, e.id);
  });

  test(papel + ': lembretes com 1, 3 e 7 dias, arquivado com 30 e volta ao continuar', async () => {
    const w = pagina('dashboard-adm/index.html');
    const e = await criar(w, papel);
    const T = w.ApiTodasMensagens;
    const titulos = () => T.listar(papel, e.id).todas.map(m => m.titulo);
    const conta = t => titulos().filter(x => x === t).length;
    assert.equal(conta('CONTINUE O SEU CADASTRO'), 0);
    for (const dias of [1, 3, 7]) {
      const antes = conta('CONTINUE O SEU CADASTRO');
      parado(w, papel, dias);
      assert.equal(conta('CONTINUE O SEU CADASTRO'), antes + 1, dias + ' dia(s): um lembrete');
      assert.equal(conta('CONTINUE O SEU CADASTRO'), antes + 1, dias + ' dia(s): não repete');
    }
    parado(w, papel, 30);
    assert.equal(conta('SEU CADASTRO FOI ARQUIVADO'), 1);
    assert.equal(conta('SEU CADASTRO FOI ARQUIVADO'), 1, 'não repete');
    assert.equal(w.LS.preenchimento.obter(papel, e.email).status, 'ARQUIVADO');
    // Volta a preencher: sai de ARQUIVADO com o mesmo código.
    const st = loja(w, papel);
    st.gravar('sessao', { email: e.email });
    const R = { d: { email: e.email, nome_completo: 'Pessoa de Teste', nome: 'Pessoa de Teste' }, etapa: 1, erros: {} };
    const gravar = () => (['lideres', 'investidores', 'locatarios', 'corretores'].includes(papel) ? st.gravar('rascunhos', { [e.email]: R }) : st.gravar('rascunho', R));
    gravar();
    let agora = w.LS.preenchimento.obter(papel, e.email);
    assert.equal(agora.status, 'PREENCHENDO CADASTRO');
    assert.equal(agora.id, e.id);
    assert.equal(agora.etapa, 1);
    assert.equal(agora.nome, '', 'antes do aceite LGPD a ADM só tem o e-mail');
    R.d.aceite_lgpd = true;
    gravar();
    agora = w.LS.preenchimento.obter(papel, e.email);
    assert.equal(agora.nome, 'Pessoa de Teste');
  });

  test(papel + ': ADM vê o filtro Preenchendo com o código e a etapa em que parou', async () => {
    const w = pagina('dashboard-adm/index.html');
    const e = await criar(w, papel);
    w.LS.ir(papel);
    await espera(20);
    const aba = w.document.querySelector('[data-act$="aba"][data-v="preenchendo"]');
    assert.ok(aba, 'filtro Preenchendo');
    aba.click();
    await espera(20);
    const linha = [...w.document.querySelectorAll('.gadv tbody tr')].find(tr => tr.textContent.includes(e.id));
    assert.ok(linha, 'a pessoa aparece no filtro');
    assert.match(linha.textContent, /etapa 1 de \d+/);
    assert.match(linha.textContent, /PREENCHENDO CADASTRO/);
    assert.ok(!linha.textContent.includes(e.email), 'e-mail mascarado');
    // 📂 Abrir leva para a página da ficha, nunca para um pop-up (24/12/2026).
    const abrir = linha.querySelector('[data-act="adm-preenchendo"]');
    if (abrir) {
      abrir.click();
      await espera(20);
      assert.equal(w.location.hash, '#/' + papel + '/preenchendo-ficha/' + e.id);
      assert.ok(w.document.getElementById('modal').hidden, 'sem pop-up');
      assert.match(w.document.querySelector('.fc-res-txt').textContent, new RegExp(e.id));
      assert.equal(w.document.querySelectorAll('.fc-passo').length, e.total);
      assert.ok(w.document.querySelector('.adm-pagina').textContent.includes(e.email), 'na ficha, o e-mail aparece inteiro (29/12/2026)');
      w.LS.ir(papel);
      await espera(20);
    }
    const pendentes = w.document.querySelector('[data-act="aba"][data-v="pendentes"]');
    if (pendentes) {
      pendentes.click();
      await espera(20);
      assert.ok(![...w.document.querySelectorAll('.gadv tbody tr')].some(tr => tr.textContent.includes(e.id)), 'fora de Pendentes');
    }
  });

  test(papel + ': quem preenche tem menu da conta e Minhas Mensagens, e continua de onde parou', async () => {
    const base = pagina('dashboard-adm/index.html');
    const e = await criar(base, papel);
    const rel = 'app/dashboard/' + papel + '/index.html';
    const reg = papel === 'corretores' ? { reg: e.id } : {};
    loja(base, papel).gravar('sessao', { email: e.email, ...reg });
    const w = pagina(rel, base, '#/todas-mensagens');
    await espera(30);
    assert.ok(w.document.querySelector('.tm-layout[data-tm-usuario="' + papel + '|' + e.id + '"]'), 'Minhas Mensagens abre');
    assert.match(w.document.querySelector('.um-nome').textContent, new RegExp(e.id));
    assert.match(w.document.querySelector('.um-menu').textContent, /Continuar meu cadastro/);
    assert.equal(w.document.querySelector('.chat-voltar'), null, 'sem "Voltar para o meu cadastro" (24/12/2026)');
    [...w.document.querySelectorAll('.um-menu [data-act="ir"]')].find(b => /Continuar meu cadastro/.test(b.textContent)).click();
    await espera(30);
    assert.match(w.location.hash, /^#\/cadastro\//);
  });
}

test('No envio, o cadastro usa o código recebido na criação da conta', async () => {
  const w = pagina('dashboard-adm/index.html');
  const e = await criar(w, 'fotografos');
  const A = w.ApiFotografos;
  const modelo = JSON.parse(JSON.stringify(A.lista().find(r => r.d.aceite_lgpd !== undefined || r.d.nome_completo).d));
  const d = { ...modelo, email: e.email, whatsapp: '(13) 99001-7788', cpf: w.LS.cpfTeste(777123001) };
  for (const f of w.FotografosDados.aceites) if (f.req !== false) d[f.id] = true;
  const ret = A.acoes.enviarCadastro(d);
  assert.equal(ret.erro, undefined, ret.erro);
  const salvo = A.lista().find(r => r.d.email === e.email);
  assert.equal(salvo.id, e.id);
  assert.equal(w.LS.preenchimento.obter('fotografos', e.email), undefined, 'sai de Preenchendo');
  assert.ok(w.ApiTodasMensagens.listar('fotografos', e.id).todas.some(m => m.titulo === 'SEU CADASTRO FOI INICIADO'), 'as mensagens continuam no mesmo código');
});

test('Sair e voltar: o rascunho fica guardado por e-mail', async () => {
  const base = pagina('dashboard-adm/index.html');
  const e = await criar(base, 'fotografos');
  const st = loja(base, 'fotografos');
  st.gravar('sessao', { email: e.email });
  st.gravar('rascunho', { d: { email: e.email, nome_completo: 'Pessoa de Teste' }, etapa: 2, erros: {} });
  st.gravar('sessao', {});
  st.gravar('rascunho', { d: {}, etapa: 0, erros: {} });
  assert.equal(base.LS.preenchimento.rascunho('fotografos', e.email).etapa, 2);
  assert.equal(base.LS.preenchimento.rascunho('fotografos', e.email).d.nome_completo, 'Pessoa de Teste');
  assert.equal(base.LS.preenchimento.rascunho('fotografos', 'outra@example.invalid'), null);
});

test('Administradora convidada continua com o código do convite', async () => {
  const w = pagina('dashboard-adm/index.html');
  const A = w.ApiAdministradoras;
  const convidada = A.lista().find(r => r.status === 'convidada');
  await A.criarConta('convidada.adm@example.invalid', 'senha-teste-1', { reg: convidada.id });
  A.acoes.aceitarConvite(convidada.id, 'convidada.adm@example.invalid');
  assert.equal(w.LS.preenchimento.obter('administradoras', 'convidada.adm@example.invalid').id, convidada.id);
  assert.equal(w.ApiTodasMensagens.usuarios().filter(u => u.reg === convidada.id).length, 1);
});

test('Design Kit: guia Código no início em Guias do Armando', () => {
  const html = fs.readFileSync(path.join(raiz, 'app/kit/index.html'), 'utf8');
  assert.ok(html.includes("'codigo-inicio': ['codigo-inicio']"), 'seção ligada ao mapa de páginas próprias');
  assert.ok(fs.readFileSync(path.resolve(__dirname, '../app/kit/guias-armando.js'), 'utf8').includes("guia('codigo-inicio')"), 'cartão em Guias do Armando');
});
