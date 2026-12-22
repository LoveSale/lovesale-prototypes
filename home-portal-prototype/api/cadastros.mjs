/* Love Sale · API de sincronização dos cadastros em Blobs privados (protótipo).
   Um arquivo por módulo em homepage-prototype/cadastros/<ns>.json. Sem BLOB_READ_WRITE_TOKEN, responde 204
   e o navegador continua no localStorage. Cada gravação tenta no máximo 2 vezes (ifMatch com etag). */
import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import modulos from '../lib/modulos.js';
import versoes from '../prototipo/versoes-cadastros.js';

const CONSULTAS = 'ls-consultas-v1';
const PREFIXO_ARQUIVOS = 'homepage-prototype/cadastros/';
const CHAVES = ['cadastros', 'preenchendo', 'mensagens', 'itens'];
// Só estes namespaces e estas listas saem do navegador. Sessão, rascunhos, contas e sequências ficam locais.
// preenchendo: quem criou a conta e ainda não enviou (código, e-mail e etapa; nome e WhatsApp só depois do aceite LGPD).
const LISTAS = {
  ...Object.fromEntries(modulos.lista.map(modulo => [modulo.ns, ['cadastros', 'preenchendo', 'mensagens']])),
  [CONSULTAS]: ['itens']
};
const LIMITE_REGISTRO = 200000;
const LIMITE_LOTE = 60;
const LIMITE_LOTE_BYTES = 1500000;

const responder = (dados, status = 200) =>
  new Response(dados === null ? null : JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

const caminho = ns => PREFIXO_ARQUIVOS + ns + '.json';
const chavesDe = ns => LISTAS[ns] || [];
const nsPermitido = ns => Object.hasOwn(LISTAS, ns);

function idValido(id, chave) {
  if (typeof id !== 'string' || id.length < 3 || id.length > 80) return false;
  if (chave === 'mensagens') return /^m-\d{13}-[a-z0-9]{1,20}$/.test(id);
  return /^[A-Z]{2,4}-\d{4}$/.test(id);
}

function normalizarEnvelope(item, ns, chave) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  if (!idValido(item.id, chave)) return null;
  if (!versoes.versaoValida(item.v) || !versoes.origemValida(item.origem)) return null;
  if (item.apagado === true) return { id: item.id, v: item.v, origem: item.origem, apagado: true, dados: {} };
  if (item.apagado !== false || item.dados?.id !== item.id) return null;
  const dados = item.dados;
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null;
  if (JSON.stringify(dados).length > LIMITE_REGISTRO) return null;
  return { id: item.id, v: item.v, origem: item.origem, apagado: false, dados };
}

function normalizarArquivo(corpo, ns) {
  const listas = {};
  for (const chave of chavesDe(ns)) {
    const itens = Array.isArray(corpo?.listas?.[chave]) ? corpo.listas[chave] : [];
    listas[chave] = itens.map(item => normalizarEnvelope(item, ns, chave)).filter(Boolean);
  }
  return listas;
}

async function ler(ns) {
  const blob = await get(caminho(ns), { access: 'private', useCache: false });
  if (!blob) return { listas: normalizarArquivo(null, ns), existe: false };
  const corpo = await new Response(blob.stream).json();
  return { listas: normalizarArquivo(corpo, ns), existe: true };
}

async function lerComVersao(ns) {
  let etag;
  try {
    // A escrita condicional usa o ETag dos metadados, que pode diferir do ETag da resposta de download.
    etag = (await head(caminho(ns))).etag;
  } catch (erro) {
    if (erro instanceof BlobNotFoundError) return { listas: normalizarArquivo(null, ns), etag: '' };
    throw erro;
  }
  const { listas, existe } = await ler(ns);
  if (!etag || !existe) throw new Error('Arquivo de cadastros indisponível.');
  return { listas, etag };
}

function proximoId(id, usados, chave) {
  if (chave === 'mensagens') {
    let novo = '';
    do {
      novo = 'm-' + String(Date.now()).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 10);
    } while (usados.has(novo));
    return novo;
  }
  const prefixo = String(id).split('-')[0];
  let numero = Math.max(0, ...[...usados].map(x => (+String(x).split('-')[1] || 0))) + 1;
  let novo = prefixo + '-' + String(numero).padStart(4, '0');
  while (usados.has(novo)) {
    numero++;
    novo = prefixo + '-' + String(numero).padStart(4, '0');
  }
  return novo;
}

// Mescla por id e versão. Mesmo id com origem diferente é colisão de código: o registro que chegou
// depois ganha um código novo e o navegador é avisado em "renomeados" para atualizar sessão e mensagens.
function comId(envelope, id) {
  if (envelope.apagado) return { id, v: envelope.v, origem: envelope.origem, apagado: true, dados: {} };
  return { ...envelope, id, dados: { ...envelope.dados, id } };
}

// "cadastros" e "preenchendo" dividem a mesma sequência de códigos. O mesmo código nas duas listas só vale para a mesma pessoa.
const emailDe = item => normalizarEmail(item?.dados?.d?.email ?? item?.dados?.email);
const LISTA_PAR = { cadastros: 'preenchendo', preenchendo: 'cadastros' };
function deOutraPessoa(entrada, par) {
  return Boolean(par && !par.apagado && !entrada.apagado && emailDe(par) && emailDe(entrada) && emailDe(par) !== emailDe(entrada));
}

function mesclarListas(listas, entradas) {
  let mudou = false;
  const renomeados = [];
  for (const chave of CHAVES) {
    const itens = entradas[chave];
    if (!itens) continue;
    const outra = new Map((listas[LISTA_PAR[chave]] || []).map(item => [item.id, item]));
    const atuais = new Map((listas[chave] || []).map(item => [item.id, item]));
    const porOrigem = new Map([...atuais.values()].map(item => [item.origem, item]));
    for (const entrada of itens) {
      const atual = atuais.get(entrada.id);
      const existente = porOrigem.get(entrada.origem);
      // O mesmo registro pode já ter sido renumerado num envio anterior. Devolve o mapa em vez de duplicar.
      if (existente && existente.id !== entrada.id) {
        renomeados.push({ chave, de: entrada.id, para: existente.id, origem: entrada.origem });
        if (versoes.maisRecente(entrada, existente)) {
          const atualizado = comId(entrada, existente.id);
          atuais.set(existente.id, atualizado);
          porOrigem.set(entrada.origem, atualizado);
          mudou = true;
        }
        continue;
      }
      if (!atual && !deOutraPessoa(entrada, outra.get(entrada.id))) {
        atuais.set(entrada.id, entrada);
        porOrigem.set(entrada.origem, entrada);
        mudou = true;
        continue;
      }
      if (atual?.origem === entrada.origem) {
        if (versoes.maisRecente(entrada, atual)) {
          atuais.set(entrada.id, versoes.mesclar(atual, entrada));
          mudou = true;
        }
        continue;
      }
      if (entrada.apagado) continue;
      // Registro que nasceu junto com a conta e já foi renumerado neste envio: a entrada acompanha o código novo.
      const doPar = renomeados.find(x => x.chave === LISTA_PAR[chave] && x.de === entrada.id && emailDe(outra.get(x.para)) === emailDe(entrada));
      const novoId = doPar?.para || proximoId(entrada.id, new Set([...atuais.keys(), ...outra.keys()]), chave);
      const renomeado = comId(entrada, novoId);
      atuais.set(novoId, renomeado);
      porOrigem.set(entrada.origem, renomeado);
      renomeados.push({ chave, de: entrada.id, para: novoId, origem: entrada.origem });
      mudou = true;
    }
    listas[chave] = [...atuais.values()];
  }
  return { mudou, renomeados };
}

// Cada gravação no Blob conta como operação avançada no plano Hobby: no máximo 2 tentativas por pedido.
async function atualizarBlob(ns, alterar) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { listas, etag } = await lerComVersao(ns);
    const { novas, resposta } = alterar(listas);
    if (!novas) return resposta;
    try {
      await put(caminho(ns), JSON.stringify({ versao: 1, listas: novas }), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false })
      });
      return resposta;
    } catch (erro) {
      if (erro instanceof BlobPreconditionFailedError) continue;
      if (!etag && (await lerComVersao(ns)).etag) continue;
      throw erro;
    }
  }
  return null;
}

async function lerTudo() {
  const dados = {};
  for (const ns of Object.keys(LISTAS)) dados[ns] = { listas: (await ler(ns)).listas };
  return dados;
}

function lerEntradas(corpo) {
  const ns = corpo?.ns;
  if (!nsPermitido(ns) || !corpo.listas || typeof corpo.listas !== 'object') return null;
  for (const chave of Object.keys(corpo.listas)) if (!LISTAS[ns].includes(chave)) return null;
  const entradas = {};
  const recusados = [];
  let total = 0;
  let bytes = 0;
  for (const chave of LISTAS[ns]) {
    const itens = corpo.listas[chave];
    if (itens == null) continue;
    if (!Array.isArray(itens) || itens.length > LIMITE_LOTE) return null;
    total += itens.length;
    entradas[chave] = [];
    for (const item of itens) {
      bytes += JSON.stringify(item).length;
      if (bytes > LIMITE_LOTE_BYTES) return null;
      const normalizado = normalizarEnvelope(item, ns, chave);
      if (normalizado) entradas[chave].push(normalizado);
      else recusados.push({ id: String(item?.id ?? ''), chave });
    }
  }
  if (!total || total > LIMITE_LOTE * 3) return null;
  return { ns, entradas, recusados };
}

async function verificarContato(corpo) {
  const modulo = modulos.lista.find(item => item.ns === corpo.ns);
  if (!modulo) return responder({ erro: 'Módulo inválido.' }, 400);
  const email = normalizarEmail(corpo.email);
  const whatsapp = normalizarWhatsapp(corpo.whatsapp);
  const bases = await Promise.all(modulos.lista.map(async item => ({ item, ...(await ler(item.ns)) })));
  const registros = bases.flatMap(({ item, listas }) => listas.cadastros
    .filter(r => !r.apagado && r.dados.d)
    .map(r => ({ item, id: r.id, d: r.dados.d })));
  const atual = registros.find(r => r.item.ns === modulo.ns && r.id === corpo.id);
  return responder({
    email: Boolean(email && email !== normalizarEmail(atual?.d.email) &&
      registros.some(r => normalizarEmail(r.d.email) === email)),
    whatsapp: Boolean(whatsapp && whatsapp !== normalizarWhatsapp(contatoWhatsapp(modulo, atual?.d)) &&
      registros.some(r => normalizarWhatsapp(contatoWhatsapp(r.item, r.d)) === whatsapp))
  });
}

const normalizarEmail = valor => typeof valor === 'string' && valor.length <= 254 ? valor.trim().toLowerCase() : '';
const normalizarWhatsapp = valor => {
  const numero = typeof valor === 'string' ? valor.replace(/\D/g, '') : '';
  return [12, 13].includes(numero.length) && numero.startsWith('55') ? numero.slice(2) : numero;
};
const contatoWhatsapp = (modulo, d) => d?.[modulo.codigo === 'advogados' ? 'celular' : modulo.codigo === 'correspondentes' ? 'telefone' : 'whatsapp'];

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
        const ns = new URL(request.url).searchParams.get('ns');
        if (ns && !nsPermitido(ns)) return responder({ erro: 'Módulo inválido.' }, 400);
        if (ns) return responder({ ns, listas: (await ler(ns)).listas });
        return responder({ dados: await lerTudo() });
      }
      const corpo = await request.json().catch(() => null);
      if (corpo?.acao === 'verificar-contato') return await verificarContato(corpo);
      const pedido = lerEntradas(corpo);
      if (!pedido) return responder({ erro: 'Envio inválido.' }, 400);
      const { ns, entradas, recusados } = pedido;
      const validos = Object.values(entradas).some(itens => itens.length);
      if (!validos) return responder({ erro: 'Nenhum cadastro válido.', recusados }, 400);
      const resultado = await atualizarBlob(ns, listas => {
        const { mudou, renomeados } = mesclarListas(listas, entradas);
        return { novas: mudou ? listas : null, resposta: { ns, listas, renomeados } };
      });
      return resultado ? responder({ ...resultado, recusados }) : responder({ erro: 'Repita o envio.' }, 409);
    } catch {
      return responder({ erro: 'Sincronização indisponível.' }, 503);
    }
  }
};
