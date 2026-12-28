/* Love Sale · API das mensagens que a ADM edita ou cria em Mensagens ADM Interno (app/adm/mensagens), em um Blob privado.
   Um arquivo só: { <id>: { registro, versao } }. Id: 'módulo:id' da mensagem do portal ou 'adm:<número>' da criada pela ADM.
   Sem BLOB_READ_WRITE_TOKEN, responde 204 e a edição fica só no navegador. */
import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import codigos from '../lib/mensagens-codigos.js';

const ARQUIVO = 'homepage-prototype/mensagens-v1.json';
const LIMITE_MENSAGENS = 1000;
const LIMITE_REGISTRO = 100_000; // letras de uma mensagem com o histórico
const STATUS = ['RASCUNHO', 'AGUARDANDO LIGAÇÃO', 'EM APROVAÇÃO', 'ATIVA', 'PAUSADA', 'ENVIO SIMULADO'];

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
  if (!etag || !itens) throw new Error('Arquivo de mensagens indisponível.');
  return { itens, etag };
}

const texto = (t, limite) => typeof t === 'string' && t.length <= limite;
const data = t => typeof t === 'string' && /^[\d/:, ]{0,20}$/.test(t);
const idValido = id => typeof id === 'string' && (/^adm:\d{4}$/.test(id) || Object.hasOwn(codigos.CODIGOS, id));
const listaDeTextos = l => Array.isArray(l) && l.length <= 60 && l.every(t => texto(t, 100));
function versaoValida(v) {
  return Number.isInteger(v?.versao) && data(v.em) && texto(v.por, 100) && texto(v.motivo, 200) && !!v.dados && typeof v.dados === 'object' &&
    texto(v.dados.nome, 500) && texto(v.dados.conteudo, 20_000) && texto(v.dados.modulo, 100) && listaDeTextos(v.dados.destinatarios) &&
    listaDeTextos(v.dados.canais);
}
function registroValido(id, r) {
  if (!r || typeof r !== 'object' || JSON.stringify(r).length > LIMITE_REGISTRO) return false;
  const numero = id.startsWith('adm:') ? id.slice(4) : codigos.numero(id);
  return r.cod === numero && (r.chave || '') === (id.startsWith('adm:') ? '' : id) && data(r.data_cadastro) && STATUS.includes(r.status) &&
    texto(r.origem, 40) && Array.isArray(r.versoes) && r.versoes.length > 0 && r.versoes.every(versaoValida) &&
    Array.isArray(r.eventos) && r.eventos.every(e => data(e?.em) && texto(e.por, 100) && texto(e.txt, 1000));
}

// No máximo 2 tentativas por pedido: cada gravação conta no limite do Blob.
async function editar({ id, base, registro }) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { itens, etag } = await lerComVersao();
    const atual = Object.hasOwn(itens, id) ? itens[id] : null;
    if (atual && JSON.stringify(atual.registro) === JSON.stringify(registro)) return { estado: 'salvo', item: atual };
    if ((atual?.versao || '') !== base) return { estado: 'conflito', item: atual };
    if (!atual && Object.keys(itens).length >= LIMITE_MENSAGENS) return { estado: 'limite' };
    const item = { registro, versao: Date.now() + '-' + Math.random().toString(36).slice(2, 10) };
    try {
      await put(ARQUIVO, JSON.stringify({ ...itens, [id]: item }), {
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
      const { id, base, registro } = (await request.json().catch(() => null))?.edicao || {};
      if (!idValido(id) || typeof base !== 'string' || base.length > 40 || !registroValido(id, registro)) return responder({ erro: 'Edição inválida.' }, 400);
      const resultado = await editar({ id, base, registro });
      if (resultado?.estado === 'limite') return responder({ erro: 'Limite de mensagens atingido.' }, 400);
      return resultado ? responder(resultado) : responder({ erro: 'Repita o envio.' }, 409);
    } catch {
      return responder({ erro: 'Sincronização indisponível.' }, 503);
    }
  }
};
