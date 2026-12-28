/* Mensagens que a ADM edita: número fixo no código, edição igual em todos os computadores e pop-ups com o texto da ADM (28/12/2026).
   Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const { blobSimulado } = require('./blob-fixture.cjs');
const codigos = require('../lib/mensagens-codigos.js');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = (ms = 40) => new Promise(r => setTimeout(r, ms));
const BANCO = codigos.CHAVE_BANCO;
const banco = w => JSON.parse(w.localStorage.getItem(BANCO));

async function abrir(t, rel, { fetch, guardado = {} } = {}) {
  const html = ler(rel);
  const w = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' }).window;
  t.after(() => w.close());
  if (rel.startsWith('dashboard-adm')) autenticarAdm(w);
  Object.entries(guardado).forEach(([k, v]) => w.localStorage.setItem(k, v));
  if (fetch) w.fetch = fetch;
  w.structuredClone = v => w.JSON.parse(JSON.stringify(v));
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(ler(path.join(path.dirname(rel), s[1])));
  await espera();
  return w;
}
// O módulo Mensagens ADM Interno inteiro, já com a entrada da ADM feita.
async function abrirModulo(t, fetch, guardado = {}) {
  const rel = 'app/adm/mensagens/index.html';
  const html = ler(rel);
  const w = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' }).window;
  t.after(() => w.close());
  Object.entries(guardado).forEach(([k, v]) => w.localStorage.setItem(k, v));
  w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ ate: Date.now() + 600000, erros: 0 }));
  w.fetch = fetch;
  w.scrollTo = () => {};
  const atual = { src: 'http://localhost/app/adm/mensagens/js/2-base.js', dataset: { sobDemanda: '' } };
  Object.defineProperty(w.document, 'currentScript', { configurable: true, get: () => atual });
  const js = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map(s => ler(path.join(path.dirname(rel), s[1])));
  w.eval(js.join('\n;\n') + '\n;window.LER = f => eval(f);');
  await espera();
  return w;
}
const editar = (w, cod, conteudo) => w.LER(`(() => {
  const d = JSON.parse(JSON.stringify(dadosAtuais(msgPorCod('${cod}'))));
  d.conteudo = ${JSON.stringify(conteudo)};
  gravarMensagem({ cod: '${cod}', dados: d, motivo: 'Edição' });
  return ENVIO;
})()`);
const criar = (w, nome) => w.LER(`(() => {
  const x = gravarMensagem({ dados: { modulo: 'Marketing', nome: '${nome}', feito_por: 'ADM', destinatarios: ['Corretor'], conteudo: 'x', canais: ['area'], vars: {} } });
  return ENVIO.then(() => x.cod);
})()`);
async function api(t) {
  const { default: funcao } = await import(pathToFileURL(path.join(raiz, 'api/mensagens.mjs')).href);
  const blob = blobSimulado();
  const antes = { ...process.env };
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_loja_segredo';
  process.env.VERCEL_BLOB_API_URL ||= 'https://blob.simulado';
  t.after(() => {
    process.env = antes;
    blob.restaurar();
  });
  const fetch = (url, opcoes = {}) => funcao.fetch(new Request('http://localhost/api/mensagens', { method: opcoes.method, headers: opcoes.headers, body: opcoes.body }));
  return { blob, fetch, itens: async () => (await (await fetch()).json()).itens };
}

test('toda mensagem da ADM está na lista fixa e nenhuma página tem mensagem que a ADM não veja', async t => {
  const adm = await abrir(t, 'dashboard-adm/index.html');
  const daAdm = new Set(Array.from(adm.LS.mensagensPadrao.lista(), m => m.chave));
  const semNumero = [...daAdm].filter(c => !codigos.numero(c));
  assert.deepEqual(semNumero, [], 'rode npm run mensagens:numerar');
  assert.deepEqual(Object.keys(codigos.CODIGOS).filter(c => !daAdm.has(c)), [], 'número de mensagem que não existe mais no código');
  const numeros = Object.values(codigos.CODIGOS);
  assert.equal(new Set(numeros).size, numeros.length, 'número repetido');
  for (const pasta of fs.readdirSync(path.join(raiz, 'app/dashboard'))) {
    const rel = 'app/dashboard/' + pasta + '/index.html';
    if (!fs.existsSync(path.join(raiz, rel))) continue;
    const w = await abrir(t, rel);
    const lista = Array.from(w.LS.mensagensPadrao.lista());
    assert.deepEqual(lista.filter(m => !daAdm.has(m.chave)).map(m => m.chave), [], pasta + ': carregue o arquivo de mensagens em dashboard-adm/index.html');
    lista.forEach(m => assert.equal(m.codigo, codigos.numero(m.chave), pasta + ' · ' + m.chave + ': mesmo número em todas as páginas'));
  }
});

test('banco antigo, com números diferentes em cada computador, passa para os números fixos sem perder a edição', () => {
  const versao = (conteudo, por) => ({ versao: 1, em: '', por, motivo: '', dados: { nome: 'n', conteudo } });
  const portal = codigos.numero('popups:imovel-aprovar');
  const db = { msgs: {
    '0050': { cod: '0050', chave: 'popups:imovel-aprovar', origem: 'PORTAL', status: 'ATIVA', eventos: [], versoes: [versao('editado', 'Gestor')] },
    '0300': { cod: '0300', origem: 'ADM', status: 'ATIVA', eventos: [], versoes: [versao('da ADM', 'Gestor')] }
  } };
  codigos.arrumar(db);
  assert.equal(db.msgs[portal].versoes[0].dados.conteudo, 'editado');
  assert.equal(db.msgs['5000'].versoes[0].dados.conteudo, 'da ADM');
  assert.match(db.msgs['5000'].eventos.at(-1).txt, /0300/);
  const depois = JSON.stringify(db);
  codigos.arrumar(db);
  assert.equal(JSON.stringify(db), depois, 'arrumar de novo não muda nada');
});

test('API: valida o pedido, guarda e recusa edição feita sobre uma versão antiga', async t => {
  const { fetch, itens } = await api(t);
  const id = 'popups:imovel-aprovar';
  const registro = {
    cod: codigos.numero(id), chave: id, data_cadastro: '28/12/2026', status: 'ATIVA', origem: 'PORTAL', eventos: [],
    versoes: [{ versao: 1, em: '28/12/2026 10:00', por: 'Gestor', motivo: 'Edição', dados: { modulo: 'Imóveis', nome: 'T', conteudo: 'C', destinatarios: [], canais: ['tela'] } }]
  };
  const enviar = edicao => fetch('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edicao }) });
  for (const errado of [
    { id: 'popups:nao-existe', base: '', registro }, { id, base: '', registro: { ...registro, cod: '0001' } },
    { id, base: '', registro: { ...registro, status: 'X' } }, { id, base: '', registro: { ...registro, versoes: [] } }, { id: '__proto__', base: '', registro }
  ]) assert.equal((await enviar(errado)).status, 400);
  assert.deepEqual(await itens(), {});
  const salvo = await (await enviar({ id, base: '', registro })).json();
  assert.equal(salvo.estado, 'salvo');
  assert.deepEqual((await itens())[id].registro, registro);
  const outro = { ...registro, status: 'PAUSADA' };
  assert.equal((await (await enviar({ id, base: '', registro: outro })).json()).estado, 'conflito');
  assert.equal((await (await enviar({ id, base: salvo.item.versao, registro: outro })).json()).estado, 'salvo');
  delete process.env.BLOB_READ_WRITE_TOKEN;
  assert.equal((await fetch()).status, 204);
});

test('a ADM edita em um computador e o app mostra em outro: mensagem de imóvel, pop-up e Suporte', async t => {
  const { fetch } = await api(t);
  const painel = await abrir(t, 'dashboard-adm/index.html');
  const adm = await abrirModulo(t, fetch, { [BANCO]: painel.localStorage.getItem(BANCO) });
  await editar(adm, codigos.numero('casas:3'), 'Primeira linha da ADM.\nSegunda **linha**.');
  await editar(adm, codigos.numero('popups:imovel-excluir'), 'Apagar [codigo]? <img src=x onerror=alert(1)>');
  await editar(adm, codigos.numero('suporte:SU-01'), 'Fale com [nome do líder].');

  const casas = await abrir(t, 'app/dashboard/casas/index.html', { fetch });
  await casas.MensagensSincronia.pronto;
  assert.deepEqual(Array.from(casas.CaptacaoDados.MENSAGENS[3].linhas), ['Primeira linha da ADM.', 'Segunda *linha*.']);
  casas.LS.confirmar({ ...casas.LS.popup('imovel-excluir', { codigo: 'CAS-0001' }), fn() {} });
  const modal = casas.document.querySelector('#modal');
  assert.match(modal.textContent, /Apagar CAS-0001\?/);
  assert.equal(modal.querySelector('.mcodigo b').textContent, codigos.numero('popups:imovel-excluir'));
  assert.equal(modal.querySelector('img[onerror]'), null, 'o texto da ADM nunca vira HTML');

  const suporte = new JSDOM('', { url: 'http://localhost/app/suporte/index.html', runScripts: 'outside-only' }).window;
  t.after(() => suporte.close());
  suporte.fetch = fetch;
  suporte.eval(['lib/mensagens-codigos.js', 'lib/mensagens-sincronia.js', 'app/suporte/js/mensagens.js'].map(ler).join('\n;\n'));
  await suporte.MensagensSincronia.pronto;
  const lida = suporte.MensagensCodigos.ler('suporte:SU-01', suporte.SuporteMensagens['SU-01']);
  assert.equal(lida.texto, 'Fale com [nome do líder].');
  assert.equal(lida.codigo, codigos.numero('suporte:SU-01'));
});

test('duas pessoas na ADM: a edição ao mesmo tempo vira pendência, e número repetido é trocado sem perder mensagem', async t => {
  const { fetch, itens } = await api(t);
  const painel = await abrir(t, 'dashboard-adm/index.html');
  const inicio = { [BANCO]: painel.localStorage.getItem(BANCO) };
  const [a, b] = [await abrirModulo(t, fetch, inicio), await abrirModulo(t, fetch, inicio)];
  const cod = codigos.numero('popups:imovel-aprovar');
  await editar(a, cod, 'Texto da primeira pessoa.');
  await editar(b, cod, 'Texto da segunda pessoa.');
  assert.equal((await itens())['popups:imovel-aprovar'].registro.versoes.at(-1).dados.conteudo, 'Texto da primeira pessoa.', 'a segunda não apaga a primeira');
  assert.match(b.LER('faixaPendentesHTML()'), /outra pessoa também editou/);
  await b.LER('enviarPendentes()');
  const juntas = (await itens())['popups:imovel-aprovar'].registro.versoes.map(v => v.dados.conteudo);
  assert.deepEqual(juntas.slice(-2), ['Texto da primeira pessoa.', 'Texto da segunda pessoa.'], 'o histórico guarda as duas');
  assert.equal(b.LER('faixaPendentesHTML()'), '');

  const [x, y] = [await abrirModulo(t, fetch, inicio), await abrirModulo(t, fetch, inicio)];
  assert.equal(await criar(x, 'Aviso A'), '5000');
  await criar(y, 'Aviso B');
  const finais = await itens();
  assert.equal(finais['adm:5000'].registro.versoes[0].dados.nome, 'Aviso A');
  assert.equal(finais['adm:5001'].registro.versoes[0].dados.nome, 'Aviso B');
  assert.deepEqual([banco(y).msgs['5000'], banco(y).msgs['5001']].map(m => m.versoes[0].dados.nome), ['Aviso A', 'Aviso B']);
});
