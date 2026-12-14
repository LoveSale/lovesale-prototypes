/* Teste da sincronização dos testes do gestor com o Blob (11/12/2026).
   Roda a API real (api/testes.mjs) contra um Blob simulado (fetch interceptado) e conta leituras e gravações,
   que são as operações cobradas pela Vercel. Os navegadores são páginas reais em jsdom (Sobre Nós e Testes do gestor). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms));

// ---------- Blob simulado (undici MockAgent: o SDK usa o fetch do undici; nenhuma chamada sai para a rede) ----------
// atraso: quantas leituras depois de cada gravação ainda devolvem o conteúdo anterior (leitura atrasada).
const { MockAgent, setGlobalDispatcher, getGlobalDispatcher } = require('undici');
function blobSimulado({ atraso = 0 } = {}) {
  const b = { conteudo: null, etag: '', anterior: null, etagAnterior: '', atrasadas: 0, leituras: 0,
    semMudanca: 0, gravacoes: 0, falhar: false };
  const anterior = getGlobalDispatcher();
  const agente = new MockAgent();
  agente.disableNetConnect();
  setGlobalDispatcher(agente);
  const indisponivel = { statusCode: 503, data: JSON.stringify({ error: { code: 'service_unavailable' } }) };
  agente.get('https://loja.private.blob.vercel-storage.com').intercept({ path: () => true, method: 'GET' }).reply(opcoes => {
    if (b.falhar) return indisponivel;
    b.leituras++;
    const atrasada = b.atrasadas > 0;
    if (atrasada) b.atrasadas--;
    const conteudo = atrasada ? b.anterior : b.conteudo;
    if (conteudo === null) return { statusCode: 404, data: 'Not found' };
    const etag = (atrasada ? b.etagAnterior : b.etag).replace('v', 'cdn');
    if (new Headers(opcoes.headers).get('if-none-match') === etag) {
      b.semMudanca++;
      return { statusCode: 304, data: '', responseOptions: { headers: { etag } } };
    }
    return { statusCode: 200, data: conteudo, responseOptions: { headers: { 'content-type': 'application/json', etag } } };
  }).persist();
  agente.get('https://blob.simulado').intercept({ path: () => true, method: 'GET' }).reply(() => {
    if (b.falhar) return indisponivel;
    if (b.conteudo === null) return { statusCode: 404, data: JSON.stringify({ error: { code: 'not_found' } }) };
    return { statusCode: 200, data: JSON.stringify({ etag: b.etag }) };
  }).persist();
  agente.get('https://blob.simulado').intercept({ path: () => true, method: 'PUT' }).reply(opcoes => {
    if (b.falhar) return indisponivel;
    b.gravacoes++;
    const cabecalhos = new Headers(opcoes.headers);
    const ifMatch = cabecalhos.get('x-if-match');
    if ((ifMatch && ifMatch !== b.etag) || (!ifMatch && cabecalhos.get('x-allow-overwrite') === '0' && b.conteudo !== null)) {
      return { statusCode: 412, data: JSON.stringify({ error: { code: 'precondition_failed', message: 'etag' } }) };
    }
    b.anterior = b.conteudo;
    b.etagAnterior = b.etag;
    b.conteudo = String(opcoes.body);
    b.etag = '"v' + b.gravacoes + '"';
    b.atrasadas = atraso;
    const pathname = new URL(opcoes.path, 'https://blob.simulado').searchParams.get('pathname');
    return { statusCode: 200, data: JSON.stringify({ url: 'https://loja.private.blob.vercel-storage.com/' + pathname, downloadUrl: '', pathname,
      contentType: 'application/json', contentDisposition: '', etag: b.etag }) };
  }).persist();
  b.restaurar = () => setGlobalDispatcher(anterior);
  return b;
}

// ---------- página real em jsdom, com fetch ligado à API ----------
function pagina(rel, api, prefixoArmazenado = null) {
  const file = path.join(raiz, rel);
  const html = fs.readFileSync(file, 'utf8');
  const vc = new VirtualConsole();
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc, pretendToBeVisual: true });
  const w = dom.window;
  const intervalos = [];
  let atualizarAutomaticamente;
  const setIntervalOriginal = w.setInterval.bind(w);
  w.setInterval = (fn, ms) => {
    intervalos.push(ms);
    atualizarAutomaticamente = fn;
    return setIntervalOriginal(fn, 3600000);
  };
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.fetch = async (url, opcoes = {}) => {
    const u = new URL(String(url));
    if (u.pathname.endsWith('/api/testes')) {
      const pedido = new Request('http://localhost/api/testes', { method: opcoes.method || 'GET', headers: opcoes.headers, body: opcoes.body });
      return api.fetch(pedido);
    }
    return new Response('', { status: 404 });
  };
  if (prefixoArmazenado) for (const [k, v] of Object.entries(prefixoArmazenado)) w.localStorage.setItem(k, v);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(file), src), 'utf8'));
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  return { w, intervalos, atualizarAutomaticamente, fechar: () => w.close() };
}

async function prepararApi() {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_loja_segredoteste';
  process.env.VERCEL_BLOB_API_URL = 'https://blob.simulado/api/blob';
  return (await import(path.join(raiz, 'api/testes.mjs').replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'))).default;
}

test('teste criado no Sobre Nós chega ao servidor e consultas sem mudança não gravam de novo', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const { w, intervalos, fechar } = pagina('app/sobre-nos/index.html', api);
    await tick(60);
    assert.deepEqual(intervalos, [], 'fora da página de Testes não há consulta em intervalo');
    assert.ok(w.LS.testes.criar(w.LS.testes.telaAtual(), 'Texto do teste de sincronização'));
    await tick(700);
    const gravado = JSON.parse(blob.conteudo || '[]');
    assert.equal(gravado.length, 1, 'o teste do Sobre Nós foi aceito pelo servidor');
    assert.equal(gravado[0].area, 'sobre-nos');
    const gravacoes = blob.gravacoes;
    for (let i = 0; i < 20; i++) await w.LS.sincroniaTestes.sincronizar();
    assert.equal(blob.gravacoes, gravacoes, '20 consultas sem mudança não geram nenhuma gravação');
    fechar();
  } finally {
    blob.restaurar();
  }
});

test('novos testes e alterações aparecem em outro navegador sem regravar o Blob nas consultas', async () => {
  const blob = blobSimulado();
  const api = await prepararApi();
  const gestor = pagina('app/sobre-nos/index.html', api);
  const painel = pagina('testes/index.html', api);
  try {
    await tick(60);
    assert.ok(gestor.w.LS.testes.criar(gestor.w.LS.testes.telaAtual(), 'Teste compartilhado'));
    await tick(700);
    painel.atualizarAutomaticamente();
    await tick(60);
    assert.match(painel.w.document.getElementById('ts-lista').textContent, /Teste compartilhado/);

    const id = gestor.w.LS.testes.listar()[0].id;
    assert.ok(gestor.w.LS.testes.definirConclusao(id, true));
    await tick(700);
    await painel.w.LS.sincroniaTestes.sincronizar();
    const status = painel.w.document.getElementById('ts-status');
    status.value = 'concluidos';
    status.dispatchEvent(new painel.w.Event('change'));
    assert.match(painel.w.document.getElementById('ts-lista').textContent, /Teste compartilhado/);

    await painel.w.LS.sincroniaTestes.sincronizar();
    assert.equal(blob.gravacoes, 2);
    assert.equal(blob.semMudanca, 1);
  } finally {
    gestor.fechar();
    painel.fechar();
    blob.restaurar();
  }
});

test('leitura atrasada do Blob não vira gravação repetida', async () => {
  const blob = blobSimulado({ atraso: 3 });
  try {
    const api = await prepararApi();
    const { w, fechar } = pagina('app/sobre-nos/index.html', api);
    await tick(60);
    // Teste da Home (área aceita também pelo servidor antigo), para comparar antes e depois da correção.
    w.LS.testes.criar({ area: 'home', pagina: 'index.html', titulo: 'Home' }, 'Teste com leitura atrasada');
    await tick(700);
    for (let i = 0; i < 20; i++) await w.LS.sincroniaTestes.sincronizar();
    console.log('leitura atrasada · 20 consultas: ' + blob.gravacoes + ' gravações e ' + blob.leituras + ' leituras');
    // Antes da correção: cada consulta reenviava o teste e o servidor regravava até 5 vezes (dezenas de gravações).
    assert.ok(blob.gravacoes <= 3, 'no máximo 3 gravações para um teste novo, mesmo com leitura atrasada (houve ' + blob.gravacoes + ')');
    fechar();
  } finally {
    blob.restaurar();
  }
});

test('página de Testes consulta a cada 60 s; depois de falha a espera cresce', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const { w, intervalos, fechar } = pagina('testes/index.html', api);
    await tick(60);
    assert.deepEqual(intervalos, [60000], 'a página de Testes consulta a cada 60 s');
    blob.falhar = true;
    const leituras = blob.leituras;
    await w.LS.sincroniaTestes.sincronizar();
    for (let i = 0; i < 10; i++) await w.LS.sincroniaTestes.sincronizar();
    assert.equal(blob.leituras, leituras, 'durante a espera depois de uma falha não há nova consulta');
    assert.match(w.LS.sincroniaTestes.mensagem(), /pendente/);
    fechar();
  } finally {
    blob.restaurar();
  }
});
