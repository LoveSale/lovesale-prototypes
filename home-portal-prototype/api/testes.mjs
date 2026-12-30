/* Love Sale · API de sincronização dos testes do gestor em um Blob privado. */
import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import modulos from '../lib/modulos.js';
import versoes from '../prototipo/versoes-testes.js';

const arquivo = 'homepage-prototype/testes-v1.json';
// Mesmas áreas de prototipo/dados-testes.js. Área fora desta lista é ignorada (não derruba o lote).
const paginas = {
  home: 'index.html',
  'sobre-nos': 'app/sobre-nos/index.html',
  'lei-inquilinato': 'app/lei-inquilinato/index.html',
  'minha-casa-minha-vida': 'app/minha-casa-minha-vida/index.html',
  'termos-aceitacao': 'app/kit/termos-aceitacao.html',
  'captar-imovel': 'app/captar-imovel/index.html',
  'area-trabalho': 'app/area-trabalho/index.html',
  login: 'app/login/index.html',
  adm: 'dashboard-adm/index.html',
  ...Object.fromEntries(modulos.lista.map(({ codigo, caminho }) => [codigo, caminho])),
  lojas: 'app/dashboard/lojas/index.html',
  terrenos: 'app/dashboard/terrenos/index.html',
  apartamentos: 'app/dashboard/apartamentos/index.html',
  galpoes: 'app/dashboard/galpoes/index.html',
  casas: 'app/dashboard/casas/index.html',
  salas: 'app/dashboard/salas/index.html',
  sitios: 'app/dashboard/sitios/index.html',
  visitas: 'app/dashboard/visitas/index.html',
  compradores: 'app/dashboard/compradores/index.html',
  'proposta-rapida': 'app/adm/proposta-rapida/index.html',
  contas: 'app/dashboard/contas/index.html'
};
const responder = (dados, status = 200, headers = {}) => new Response(dados === null ? null : JSON.stringify(dados), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
});
const idValido = id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/i.test(id);
const versaoValida = valor => typeof valor === 'string' && /^\d{13}(-[a-z0-9]{1,32})?$/.test(valor);

function normalizar(item) {
  if (!item || !idValido(item.id)) return null;
  if (!Object.hasOwn(paginas, item.area) || typeof item.pagina !== 'string' || item.pagina.length > 300 ||
      item.pagina.split('#')[0] !== paginas[item.area]) return null;

  const timestamp = valor => Number.isSafeInteger(valor) && valor >= 0 && valor <= Date.now() + 86400000 ? valor : 0;
  const versoesValidas = Object.fromEntries(versoes.campos.map(campo => {
    const valor = versoes.versao(item, campo);
    const valido = versaoValida(valor) && timestamp(Number(valor.slice(0, 13)));
    return [campo, valido ? valor : ''];
  }));
  return {
    id: item.id,
    area: item.area,
    pagina: item.pagina,
    tela: String(item.tela ?? '').slice(0, 160),
    texto: String(item.texto ?? '').slice(0, 2000),
    resposta: String(item.resposta ?? '').slice(0, 2000),
    criado: timestamp(item.criado),
    atualizado: timestamp(item.atualizado),
    concluido: timestamp(item.concluido),
    apagado: item.apagado === true,
    versoes: versoesValidas
  };
}

const lerBlob = ifNoneMatch => get(arquivo, { access: 'private', useCache: false, ifNoneMatch });

async function lerComVersao() {
  let etag;
  try {
    // O ETag de head() é o que a API de escrita aceita em ifMatch.
    etag = (await head(arquivo)).etag;
  } catch (erro) {
    if (erro instanceof BlobNotFoundError) return { itens: [], etag: '' };
    throw erro;
  }
  const blob = await lerBlob();
  if (!etag || !blob) throw new Error('Arquivo de testes indisponível.');
  return { itens: await new Response(blob.stream).json(), etag };
}

// Cada put conta como operação avançada do Blob (limite baixo no plano Hobby): no máximo 2 tentativas por pedido.
// Se outra aba gravou no meio, o pedido devolve 409 e o navegador tenta de novo mais tarde, com espera crescente.
async function atualizarBlob(alterar) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { itens, etag } = await lerComVersao();
    const { novos, resposta } = alterar(itens);
    if (!novos) return resposta;

    try {
      await put(arquivo, JSON.stringify(novos), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false })
      });
      return resposta;
    } catch (erro) {
      if (erro instanceof BlobPreconditionFailedError) continue;
      if (!etag && (await lerComVersao()).etag) continue;
      throw erro;
    }
  }
  return null;
}

function mesclarNoBlob(atualizacoes) {
  return atualizarBlob(itens => {
    const registros = new Map(itens.map(item => [item.id, item]));
    let mudou = false;
    for (const item of atualizacoes) {
      const anterior = registros.get(item.id);
      if (!versoes.maisRecente(item, anterior)) continue;
      registros.set(item.id, versoes.mesclar(anterior, item));
      mudou = true;
    }
    const novos = mudou ? [...registros.values()] : null;
    return { novos, resposta: { itens: novos || itens } };
  });
}

function editarNoBlob(edicao) {
  return atualizarBlob(itens => {
    const atual = itens.find(item => item.id === edicao.id);
    const resposta = versoes.editarCampo(atual, edicao);
    const novos = resposta.estado === 'salvo' && resposta.item !== atual
      ? itens.map(item => item === atual ? resposta.item : item) : null;
    return { novos, resposta };
  });
}

export default {
  async fetch(request) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) return responder(null, 204);

    if (request.method !== 'GET' && request.method !== 'POST') return responder({ erro: 'Método inválido.' }, 405);
    if (request.method === 'POST') {
      const origem = request.headers.get('origin');
      if (origem && origem !== new URL(request.url).origin) return responder({ erro: 'Origem inválida.' }, 403);
      if (!request.headers.get('content-type')?.startsWith('application/json')) return responder({ erro: 'Formato inválido.' }, 415);
    }
    try {
      if (request.method === 'GET') {
        const blob = await lerBlob(request.headers.get('if-none-match') || undefined);
        if (!blob) return responder({ itens: [] });
        const headers = blob.blob.etag ? { ETag: blob.blob.etag } : {};
        if (blob.statusCode === 304) return responder(null, 304, headers);
        return responder({ itens: await new Response(blob.stream).json() }, 200, headers);
      }
      const corpo = await request.json().catch(() => null);
      if (corpo?.edicao) {
        const { id, campo, base, valor } = corpo.edicao;
        if (!idValido(id) || !['texto', 'resposta'].includes(campo) ||
          (base !== '' && !versaoValida(base)) || typeof valor !== 'string' || valor.length > 2000 ||
          (campo === 'texto' && !valor.trim())) {
          return responder({ erro: 'Edição inválida.' }, 400);
        }
        const resultado = await editarNoBlob({ id, campo, base, valor });
        return resultado ? responder(resultado) : responder({ erro: 'Repita o envio.' }, 409);
      }
      if (!Array.isArray(corpo?.itens) || !corpo.itens.length || corpo.itens.length > 30) {
        return responder({ erro: 'Envio inválido.' }, 400);
      }
      // Teste inválido é ignorado e devolvido em "recusados": o navegador não o reenvia a cada consulta.
      const normalizados = corpo.itens.map(normalizar);
      const recusados = corpo.itens.filter((_, i) => !normalizados[i]).map(item => String(item?.id ?? '')).slice(0, 30);
      const itens = normalizados.filter(Boolean);
      if (!itens.length) return responder({ erro: 'Teste inválido.', recusados }, 400);
      const gravados = await mesclarNoBlob(itens);
      return gravados ? responder({ ...gravados, recusados }) : responder({ erro: 'Repita o envio.' }, 409);
    } catch {
      return responder({ erro: 'Sincronização indisponível.' }, 503);
    }
  }
};
