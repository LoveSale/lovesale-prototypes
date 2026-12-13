// Love Sale · API do Botão Testes dos Módulos ADM (Mensagens ADM Interno, Controle de Termos, Contratos de Assinatura Digital
// e Suporte), em Blob privado. Separada de api/testes.mjs (Botão Testes da Home, do Dashboard e dos cadastros): os módulos
// usam outro formato de anotação (tela_id, linha_1/linha_2 de até 300 caracteres, área SITE/ADM), então cada API tem os
// próprios arquivos e uma nunca lê nem grava os da outra.
// Tabela [testes_armando]: id, pagina_url, modulo, tela, linha_1, linha_2, concluido, ordem,
// criado_por, criado_em, concluido_por, concluido_em  (+ campos de controle: tela_id, ts, apagado)
// Um arquivo por módulo, escolhido por ?modulo=, na pasta homepage-prototype/testes-modulos/ (TESTES_PASTA troca a pasta):
//   mensagens → testes_armando.json · termos → testes_armando_termos.json · contratos → testes_armando_contratos.json
//   suporte   → testes_armando_suporte.json (cada teste diz a área, SITE ou ADM)
//   menu e site ficam reservados (as páginas da Home e do Dashboard usam api/testes.mjs).
// GET  /api/testes-modulos?modulo=…  → lista os testes do módulo (sem os apagados)
// POST /api/testes-modulos?modulo=…  → cria ou atualiza um teste do módulo
// Protótipo: sem login (como api/testes.mjs); quem criou/concluiu fica "Armando (link do Share)". Use só dados fictícios.
import { put, get, head, BlobNotFoundError } from '@vercel/blob';

const PASTA = /^[a-z0-9][a-z0-9/-]{0,80}$/.test(process.env.TESTES_PASTA || '') && !process.env.TESTES_PASTA.includes('..')
  ? process.env.TESTES_PASTA : 'homepage-prototype/testes-modulos';
const ARQUIVOS = {
  mensagens: PASTA + '/testes_armando.json',
  termos: PASTA + '/testes_armando_termos.json',
  contratos: PASTA + '/testes_armando_contratos.json',
  menu: PASTA + '/testes_armando_menu.json',
  site: PASTA + '/testes_armando_site.json',
  suporte: PASTA + '/testes_armando_suporte.json'
};
// sem ?modulo= válido a API recusa (400): nunca mistura os testes de um módulo com os de outro
const arquivoDe = (request) => { try { return ARQUIVOS[new URL(request.url).searchParams.get('modulo')] || ''; } catch (e) { return ''; } };
const SEM_MODULO = { erro: 'Informe o módulo: ?modulo=menu, site, suporte, mensagens, termos ou contratos.' };
const json = (dados, status = 200) => new Response(JSON.stringify(dados), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
function usuario(request) {
  try {
    const [tipo, cred] = (request.headers.get('authorization') || '').split(' ');
    if (tipo !== 'Basic' || !cred) return '';
    const t = atob(cred); return t.slice(0, t.indexOf(':'));
  } catch (e) { return ''; }
}
const n_val = (o, c) => (o[c] == null ? '' : o[c]);
// Lê o arquivo do módulo com a versão (etag), sempre sem cache.
// useCache: false = lê a versão mais recente (sem o cache da CDN). Com o cache, logo depois de gravar a API lia a lista antiga
// e a gravação seguinte, feita sobre ela, apagava anotações (visto na Preview 6ej21ywti, 07/12/2026).
// A versão vem de head() (a mesma que put aceita em ifMatch). A etag devolvida por get() vem da CDN e não serve para isso:
// na Preview 2qc35uh7j toda gravação falhou com "ETag mismatch". head antes de get: se o arquivo mudar entre os dois,
// o conteúdo lido é mais novo que a versão, e a gravação condicional falha e repete (nunca grava por cima de algo não lido).
async function lerComVersao(ARQUIVO) {
  let etag = null;
  try { etag = (await head(ARQUIVO)).etag || null; } catch (e) { if (!(e instanceof BlobNotFoundError) && !/not found|404/i.test(String(e && e.message || e))) throw e; }
  if (!etag) return { todos: {}, etag: null };
  const r = await get(ARQUIVO, { access: 'private', useCache: false });
  // o arquivo existe (head), mas não foi lido: nunca seguir com uma lista vazia (gravaria por cima e apagaria anotações)
  if (!r || r.statusCode !== 200) throw new Error('Arquivo de testes não pôde ser lido agora; nada foi gravado.');
  const todos = JSON.parse(await new Response(r.stream).text()); // JSON inválido também para aqui, sem gravar
  if (!todos || typeof todos !== 'object' || Array.isArray(todos)) throw new Error('Arquivo de testes com formato inesperado; nada foi gravado.');
  return { todos, etag };
}
async function lerTodos(ARQUIVO) { return (await lerComVersao(ARQUIVO)).todos; }
// Gravação sem perder a anotação de outra pessoa: lê (com etag), aplica a mudança e grava só se o arquivo não mudou
// desde a leitura (ifMatch). Se mudou (duas gravações quase ao mesmo tempo), lê de novo e repete, até 8 vezes.
// Arquivo ainda inexistente: grava sem sobrescrever (allowOverwrite: false); se outra gravação criou antes, repete.
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function gravarComVersao(ARQUIVO, aplicar) {
  for (let tentativa = 1; tentativa <= 8; tentativa++) {
    const { todos, etag } = await lerComVersao(ARQUIVO);
    const resultado = aplicar(todos);
    if (resultado.semMudanca) return resultado;
    const opcoes = { access: 'private', addRandomSuffix: false, contentType: 'application/json' };
    if (etag) opcoes.ifMatch = etag; else opcoes.allowOverwrite = false;
    try {
      await put(ARQUIVO, JSON.stringify(todos), opcoes);
      return { ...resultado, tentativas: tentativa };
    } catch (e) {
      const conflito = (e && (e.name === 'BlobPreconditionFailedError' || /precondition|already exists|412|409/i.test(String(e.message || e))));
      if (!conflito || tentativa === 8) throw e;
      await esperar(80 * tentativa + Math.floor(Math.random() * 120));
    }
  }
}
const txt = (v, n) => String(v == null ? '' : v).slice(0, n);
// texto do teste: até 300 caracteres inteiros (BT-11). Acima disso a API recusa, sem cortar.
const LIMITE_TEXTO = 300;

export async function GET(request) {
  const ARQUIVO = arquivoDe(request); if (!ARQUIVO) return json(SEM_MODULO, 400);
  try {
    const todos = await lerTodos(ARQUIVO);
    const testes = Object.values(todos).filter((t) => !t.apagado && ((t.linha_1 || '').trim() || (t.linha_2 || '').trim()));
    return json({ testes });
  } catch (e) {
    return json({ erro: 'Não foi possível ler os testes.', detalhe: String(e && e.message || e) }, 500);
  }
}

export async function POST(request) {
  const ARQUIVO = arquivoDe(request); if (!ARQUIVO) return json(SEM_MODULO, 400);
  let n;
  try { n = await request.json(); } catch (e) { return json({ erro: 'JSON inválido' }, 400); }
  if (!n || typeof n.id !== 'string' || !/^t-[a-z0-9]{4,30}$/.test(n.id)) return json({ erro: 'id inválido' }, 400);
  for (const c of ['linha_1', 'linha_2']) {
    const tam = String(n_val(n, c)).length;
    if (tam > LIMITE_TEXTO) return json({ erro: `O teste tem ${tam} caracteres. O limite é ${LIMITE_TEXTO}: encurte o texto para salvar.`, campo: c, limite: LIMITE_TEXTO }, 400);
  }
  const quem = usuario(request) || 'Armando (link do Share)';
  try {
    const r = await gravarComVersao(ARQUIVO, (todos) => {
      const atual = todos[n.id];
      if (atual && (atual.ts || 0) > (Number(n.ts) || 0)) return { semMudanca: true, teste: atual };
      const concluido = !!n.concluido;
      const t = {
        id: n.id,
        pagina_url: txt(n.pagina_url, 300), modulo: txt(n.modulo, 80), tela: txt(n.tela, 120), tela_id: txt(n.tela_id, 80),
        area: /^(SITE|ADM)$/.test(n.area) ? n.area : ((atual && atual.area) || ''), // 09/12/2026: Testes SITE ou Testes ADM
        linha_1: txt(n.linha_1, LIMITE_TEXTO), linha_2: txt(n.linha_2, LIMITE_TEXTO),
        concluido,
        criado_ts: Number(n.criado_ts) || Date.now(), criado_em: txt(n.criado_em, 40),
        criado_por: (atual && atual.criado_por) || quem,
        concluido_ts: concluido ? (Number(n.concluido_ts) || Date.now()) : 0,
        concluido_em: concluido ? txt(n.concluido_em, 40) : '',
        concluido_por: concluido ? ((atual && atual.concluido && atual.concluido_por) || quem) : '',
        apagado: !!n.apagado, apagado_por: n.apagado ? quem : '',
        ts: Number(n.ts) || Date.now(), alterado_por: quem
      };
      todos[t.id] = t;
      // ordem: abertos do mais antigo para o mais novo; concluídos no final
      const daTela = Object.values(todos).filter((x) => x.tela_id === t.tela_id && !x.apagado)
        .sort((a, b) => (a.concluido - b.concluido) || (a.concluido ? a.concluido_ts - b.concluido_ts : a.criado_ts - b.criado_ts));
      daTela.forEach((x, i) => { x.ordem = i + 1; });
      return { teste: t };
    });
    if (r.semMudanca) return json({ ok: true, ignorado: 'versão mais antiga', teste: r.teste });
    return json({ ok: true, teste: r.teste, tentativas: r.tentativas });
  } catch (e) {
    return json({ erro: 'Não foi possível salvar o teste.', detalhe: String(e && e.message || e) }, 500);
  }
}
