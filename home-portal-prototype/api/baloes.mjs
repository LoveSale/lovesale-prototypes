/* Love Sale · API dos textos dos balões que o gestor edita pelo menu Testes, em um Blob privado.
   Um arquivo só: { <área>: { <chave>: { texto, versao } } }. Área travada em lib/baloes-textos.js recusa edição (423).
   Sem BLOB_READ_WRITE_TOKEN, responde 204 e o texto fica só no navegador. */
import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import baloes from '../lib/baloes-textos.js';

const ARQUIVO = 'homepage-prototype/baloes-v1.json';
const LIMITE_POR_AREA = 500;
const { areas, LIMITE_TEXTO, chaveValida } = baloes;

const responder = (dados, status = 200) => new Response(dados === null ? null : JSON.stringify(dados), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

async function ler() {
  const blob = await get(ARQUIVO, { access: 'private', useCache: false });
  return blob ? new Response(blob.stream).json() : null;
}
async function lerComVersao() {
  let etag;
  try {
    // O ETag de head() é o que a API de escrita aceita em ifMatch.
    etag = (await head(ARQUIVO)).etag;
  } catch (erro) {
    if (erro instanceof BlobNotFoundError) return { itens: {}, etag: '' };
    throw erro;
  }
  const itens = await ler();
  if (!etag || !itens) throw new Error('Arquivo de balões indisponível.');
  return { itens, etag };
}

// No máximo 2 tentativas por pedido: cada gravação conta no limite do Blob.
async function editar({ area, chave, base, texto }) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { itens, etag } = await lerComVersao();
    const daArea = itens[area] || {};
    const atual = Object.hasOwn(daArea, chave) ? daArea[chave] : null;
    if (atual?.texto === texto) return { estado: 'salvo', item: atual };
    if ((atual?.versao || '') !== base) return { estado: 'conflito', item: atual || { texto: areas[area].textos[chave] || '', versao: '' } };
    if (!atual && Object.keys(daArea).length >= LIMITE_POR_AREA) return { estado: 'limite' };
    const item = { texto, versao: Date.now() + '-' + Math.random().toString(36).slice(2, 10) };
    try {
      await put(ARQUIVO, JSON.stringify({ ...itens, [area]: { ...daArea, [chave]: item } }), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false })
      });
      return { estado: 'salvo', item };
    } catch (erro) {
      if (erro instanceof BlobPreconditionFailedError) continue;
      if (!etag && (await lerComVersao()).etag) continue;
      throw erro;
    }
  }
  return null;
}

export default {
  async fetch(request) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) return responder(null, 204);
    if (request.method !== 'GET' && request.method !== 'POST') return responder({ erro: 'Método inválido.' }, 405);
    try {
      if (request.method === 'GET') return responder({ itens: (await ler()) || {} });

      const origem = request.headers.get('origin');
      if (origem && origem !== new URL(request.url).origin) return responder({ erro: 'Origem inválida.' }, 403);
      if (!request.headers.get('content-type')?.startsWith('application/json')) return responder({ erro: 'Formato inválido.' }, 415);
      const { area, chave, base, texto } = (await request.json().catch(() => null))?.edicao || {};
      if (typeof area !== 'string' || !Object.hasOwn(areas, area) || !chaveValida(chave) || typeof base !== 'string' || base.length > 40 ||
        typeof texto !== 'string' || texto.length > LIMITE_TEXTO) return responder({ erro: 'Edição inválida.' }, 400);
      if (areas[area].travado) return responder({ erro: 'Os balões desta área estão travados.' }, 423);
      const resultado = await editar({ area, chave, base, texto });
      if (resultado?.estado === 'limite') return responder({ erro: 'Limite de balões atingido.' }, 400);
      return resultado ? responder(resultado) : responder({ erro: 'Repita o envio.' }, 409);
    } catch {
      return responder({ erro: 'Sincronização indisponível.' }, 503);
    }
  }
};
