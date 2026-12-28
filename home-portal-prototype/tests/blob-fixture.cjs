/* Blob da Vercel simulado para os testes das APIs (testes e balões). */
// ---------- Blob simulado (undici MockAgent: o SDK usa o fetch do undici; nenhuma chamada sai para a rede) ----------
// atraso: quantas leituras depois de cada gravação ainda devolvem o conteúdo anterior (leitura atrasada).
const { MockAgent, setGlobalDispatcher, getGlobalDispatcher } = require('undici');
// O fetch do Node troca o dispatcher global no primeiro uso. Usado aqui, antes da simulação, ele não a desliga depois.
globalThis.fetch('data:,').catch(() => {});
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

module.exports = { blobSimulado };
