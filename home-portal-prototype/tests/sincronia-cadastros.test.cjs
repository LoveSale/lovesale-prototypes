/* Sincronização dos cadastros entre dois navegadores (11/12/2026).
   Roda a API real (api/cadastros.mjs) contra um Blob simulado por MockAgent do undici, com dois localStorage
   separados (jsdom). Cobre as 7 grades pela ADM, aprovação, colisão de código, economia de gravações e modo local. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms));

// ---------- Blob simulado: um conteúdo e um etag por caminho ----------
const { MockAgent, setGlobalDispatcher, getGlobalDispatcher } = require('undici');
// O fetch do Node troca o dispatcher global no primeiro uso. Usado aqui, antes da simulação, ele não a desliga depois.
globalThis.fetch('data:,').catch(() => {});
function blobSimulado({ atraso = 0, etagDownloadDistinto = false } = {}) {
  const b = { arquivos: new Map(), leituras: 0, gravacoes: 0, falhar: false };
  const anterior = getGlobalDispatcher();
  const agente = new MockAgent();
  agente.disableNetConnect();
  setGlobalDispatcher(agente);
  const indisponivel = { statusCode: 503, data: JSON.stringify({ error: { code: 'service_unavailable' } }) };
  const arquivo = caminho => {
    if (!b.arquivos.has(caminho)) {
      b.arquivos.set(caminho, { conteudo: null, etag: '', anterior: null, etagAnterior: '', atrasadas: 0 });
    }
    return b.arquivos.get(caminho);
  };
  agente.get('https://loja.private.blob.vercel-storage.com').intercept({ path: () => true, method: 'GET' }).reply(opcoes => {
    if (b.falhar) return indisponivel;
    b.leituras++;
    const url = new URL(opcoes.path, 'https://loja.private.blob.vercel-storage.com');
    const f = arquivo(decodeURIComponent(url.pathname).replace(/^\//, ''));
    const atrasada = f.atrasadas > 0;
    if (atrasada) f.atrasadas--;
    const conteudo = atrasada ? f.anterior : f.conteudo;
    const etag = atrasada ? f.etagAnterior : f.etag;
    if (conteudo === null) return { statusCode: 404, data: 'Not found' };
    const etagDownload = etagDownloadDistinto ? 'W/"download-' + etag.replaceAll('"', '') + '"' : etag;
    return { statusCode: 200, data: conteudo, responseOptions: { headers: { 'content-type': 'application/json', etag: etagDownload } } };
  }).persist();
  agente.get('https://blob.simulado').intercept({ path: () => true, method: 'GET' }).reply(opcoes => {
    if (b.falhar) return indisponivel;
    const pathname = new URL(opcoes.path, 'https://blob.simulado').searchParams.get('url');
    const f = arquivo(pathname);
    if (f.conteudo === null) return { statusCode: 404, data: JSON.stringify({ error: { code: 'not_found' } }) };
    return { statusCode: 200, data: JSON.stringify({ pathname, etag: f.etag }) };
  }).persist();
  agente.get('https://blob.simulado').intercept({ path: () => true, method: 'PUT' }).reply(opcoes => {
    if (b.falhar) return indisponivel;
    b.gravacoes++;
    const pathname = new URL(opcoes.path, 'https://blob.simulado').searchParams.get('pathname');
    const f = arquivo(pathname);
    const cabecalhos = new Headers(opcoes.headers);
    const ifMatch = cabecalhos.get('x-if-match');
    if ((ifMatch && ifMatch !== f.etag) || (!ifMatch && cabecalhos.get('x-allow-overwrite') === '0' && f.conteudo !== null)) {
      return { statusCode: 412, data: JSON.stringify({ error: { code: 'precondition_failed', message: 'etag' } }) };
    }
    f.anterior = f.conteudo;
    f.etagAnterior = f.etag;
    f.conteudo = String(opcoes.body);
    f.etag = '"v' + b.gravacoes + '"';
    f.atrasadas = atraso;
    return {
      statusCode: 200,
      data: JSON.stringify({
        url: 'https://loja.private.blob.vercel-storage.com/' + pathname,
        downloadUrl: '',
        pathname,
        contentType: 'application/json',
        contentDisposition: '',
        etag: f.etag
      })
    };
  }).persist();
  b.restaurar = () => setGlobalDispatcher(anterior);
  return b;
}

// ---------- páginas reais em jsdom, cada uma com o próprio localStorage ----------
function pagina(rel, api, { adm = false } = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const vc = new VirtualConsole();
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  w.setInterval = () => 0;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  if (adm) autenticarAdm(w);
  w.fetch = async (url, opcoes = {}) => {
    const u = new URL(String(url));
    const metodo = (opcoes.method || 'GET').toUpperCase();
    if (u.pathname.endsWith('/prototipo/sincronia-cadastros.js')) {
      if (metodo === 'HEAD') return new Response(null, { status: 200, headers: { 'X-LoveSale-Cadastros': '1' } });
    }
    if (u.pathname.endsWith('/api/cadastros')) {
      const pedido = new Request('http://localhost/api/cadastros' + u.search, { method: metodo, headers: opcoes.headers, body: opcoes.body });
      return api.fetch(pedido);
    }
    return new Response('', { status: 404 });
  };
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  }
  return { w, fechar: () => w.close() };
}

async function prepararApi() {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_loja_segredoteste';
  process.env.VERCEL_BLOB_API_URL = 'https://blob.simulado/api/blob';
  return (await import(path.join(raiz, 'api/cadastros.mjs').replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'))).default;
}

async function sincronizar(w) {
  await tick(30);
  assert.ok(w.LS.sincroniaCadastros, 'a página carregou a sincronização de cadastros');
  await w.LS.sincroniaCadastros.pronto();
  await w.LS.sincroniaCadastros.sincronizar({ forcar: true });
  await tick(20);
}

async function lerServidor(api, ns) {
  const resposta = await api.fetch(new Request('http://localhost/api/cadastros?ns=' + ns));
  return (await resposta.json()).listas;
}

function criarCorretor(w, nome, email, sementeCpf) {
  const API = w.ApiCorretores;
  const modelo = API.lista().find(r => r.status === 'pendente' && r.creciVer?.resultado === 'ATIVO') || API.lista()[0];
  const id = API.proximoCodigo();
  const novo = JSON.parse(JSON.stringify(modelo));
  novo.id = id;
  novo.status = 'pendente';
  novo.creciVer = { status: 'respondida', resultado: 'ATIVO', em: w.LS.agora() };
  novo.d = {
    ...novo.d,
    nome_completo: nome,
    email,
    cpf: w.LS.cpfTeste(sementeCpf),
    creci_pf_numero: String(900000 + sementeCpf).slice(-6),
    creci_pf_uf: 'SP'
  };
  delete novo.d.creci_pj_numero;
  delete novo.d.creci_pj_uf;
  novo.hist = [[w.LS.agora(), 'Teste de sincronização entre navegadores']];
  API.gravarLista([novo, ...API.lista()]);
  API.st.gravar('sessao', { email, reg: id });
  return id;
}

function criarAdvogado(w, nome, email, sementeCpf) {
  const API = w.ApiAdvogados;
  const D = w.AdvogadosDados;
  const modelo = API.lista().find(r => r.status === D.ST.NOVO) || API.lista()[0];
  const id = API.proximoCodigo();
  const novo = JSON.parse(JSON.stringify(modelo));
  novo.id = id;
  novo.status = D.ST.NOVO;
  novo.d = {
    ...novo.d,
    nome_completo: nome,
    email,
    cpf: w.LS.cpfTeste(sementeCpf),
    oab: String(900000 + sementeCpf).slice(-6),
    oab_uf: 'SP'
  };
  novo.hist = [[w.LS.agora(), 'Teste de sincronização entre navegadores']];
  API.gravarLista([novo, ...API.lista()]);
  return id;
}

test('cadastros chegam à ADM mesmo com ETags diferentes no download e nos metadados', async () => {
  const blob = blobSimulado({ etagDownloadDistinto: true });
  try {
    const api = await prepararApi();
    const corretores = pagina('app/dashboard/corretores/index.html', api);
    const advogados = pagina('app/dashboard/advogados/index.html', api);
    const adm = pagina('dashboard-adm/index.html', api, { adm: true });
    const idCorretor = criarCorretor(corretores.w, 'Corretora Teste Sincronia', 'corretora.sincronia@example.invalid', 111222333);
    const idAdvogado = criarAdvogado(advogados.w, 'Advogada Teste Sincronia', 'advogada.sincronia@example.invalid', 444555666);
    await sincronizar(corretores.w);
    await sincronizar(advogados.w);
    await sincronizar(adm.w);

    assert.ok(adm.w.ApiCorretores.obter(idCorretor), 'Corretores chegou à ADM');
    assert.ok(adm.w.ApiAdvogados.obter(idAdvogado), 'Advogados chegou à ADM');
    const contatoAdvogado = advogados.w.ApiAdvogados.obter(idAdvogado).d;
    assert.equal(await corretores.w.ApiCorretores.verificarEmailCadastro(contatoAdvogado.email), true);
    assert.match(
      (await corretores.w.ApiCorretores.verificarContato({ whatsapp: contatoAdvogado.celular })).whatsapp,
      /já está cadastrado/
    );

    adm.w.location.hash = '#/corretores/pendentes';
    adm.w.LS.render();
    await tick(10);
    assert.match(adm.w.document.querySelector('#app')?.textContent || '', new RegExp(idCorretor));

    adm.w.location.hash = '#/advogados/pendentes';
    adm.w.LS.render();
    await tick(10);
    assert.match(adm.w.document.querySelector('#app')?.textContent || '', new RegExp(idAdvogado));
    corretores.fechar();
    advogados.fechar();
    adm.fechar();
  } finally {
    blob.restaurar();
  }
});

test('ADM aprova no navegador B e o usuário vê o status novo no navegador A', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const usuario = pagina('app/dashboard/corretores/index.html', api);
    const adm = pagina('dashboard-adm/index.html', api, { adm: true });
    const id = criarCorretor(usuario.w, 'Corretor Aprovado Sincronia', 'aprovado.sincronia@example.invalid', 777888999);
    await sincronizar(usuario.w);
    await sincronizar(adm.w);
    const resultado = adm.w.ApiCorretores.acoes.aprovar(id);
    assert.ok(resultado.ok, 'a ADM aprovou o cadastro');
    await sincronizar(adm.w);
    await sincronizar(usuario.w);

    assert.equal(usuario.w.ApiCorretores.obter(id).status, 'escolher_lider', 'o status novo chegou ao navegador A');
    usuario.w.location.hash = '#/acompanhar';
    usuario.w.LS.render();
    await tick(10);
    assert.match(usuario.w.document.querySelector('#app')?.textContent || '', /CADASTRO APROVADO/, 'cadastro completo de uma vez (17/12/2026)');
    usuario.fechar();
    adm.fechar();
  } finally {
    blob.restaurar();
  }
});

test('gravações simultâneas não perdem registros e o código em colisão é renumerado', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const navegadorA = pagina('app/dashboard/corretores/index.html', api);
    const navegadorB = pagina('app/dashboard/corretores/index.html', api);
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    const idA = criarCorretor(navegadorA.w, 'Corretor Simultâneo A', 'simultaneo.a@example.invalid', 123450001);
    const idB = criarCorretor(navegadorB.w, 'Corretor Simultâneo B', 'simultaneo.b@example.invalid', 123450002);
    assert.equal(idA, idB, 'os dois navegadores geraram o mesmo código antes de sincronizar');
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    await sincronizar(navegadorA.w);

    const listas = await lerServidor(api, 'ls-corretores-v1');
    const registros = listas.cadastros.map(item => item.dados);
    const emails = registros.map(r => r.d.email);
    assert.ok(emails.includes('simultaneo.a@example.invalid'), 'o registro do navegador A não foi perdido');
    assert.ok(emails.includes('simultaneo.b@example.invalid'), 'o registro do navegador B não foi perdido');
    const registroB = registros.find(r => r.d.email === 'simultaneo.b@example.invalid');
    assert.notEqual(registroB.id, idA, 'o código em colisão foi renumerado');
    assert.equal(navegadorB.w.ApiCorretores.st.ler('sessao', {}).reg, registroB.id, 'a sessão do usuário aponta para o código novo');
    assert.ok(navegadorA.w.ApiCorretores.obter(idA));
    assert.ok(navegadorA.w.ApiCorretores.obter(registroB.id), 'o navegador A recebeu o registro renumerado');
    // Reenvio do id antigo (resposta perdida): o servidor devolve o mapa e não cria uma terceira cópia.
    const envelopeB = listas.cadastros.find(item => item.id === registroB.id);
    const repetido = { ...envelopeB, id: idA, dados: { ...envelopeB.dados, id: idA } };
    const resposta = await api.fetch(new Request('http://localhost/api/cadastros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ns: 'ls-corretores-v1', listas: { cadastros: [repetido] } })
    }));
    const corpo = await resposta.json();
    assert.ok(corpo.renomeados.some(item => item.de === idA && item.para === registroB.id), 'o reenvio recebeu o mapa');
    const depois = await lerServidor(api, 'ls-corretores-v1');
    assert.equal(depois.cadastros.filter(item => item.origem === envelopeB.origem).length, 1, 'sem terceira cópia');
    navegadorA.fechar();
    navegadorB.fechar();
  } finally {
    blob.restaurar();
  }
});

test('20 consultas sem mudança não gravam e leitura atrasada não repete a gravação', async () => {
  const blob = blobSimulado({ atraso: 3 });
  try {
    const api = await prepararApi();
    const paginaA = pagina('app/dashboard/corretores/index.html', api);
    await sincronizar(paginaA.w);
    // Consome as leituras atrasadas do primeiro envio antes de medir a próxima gravação.
    for (let i = 0; i < 4; i++) await paginaA.w.LS.sincroniaCadastros.sincronizar();
    const antes = blob.gravacoes;
    criarCorretor(paginaA.w, 'Corretor Leitura Atrasada', 'atrasada.sincronia@example.invalid', 321654987);
    await sincronizar(paginaA.w);
    assert.equal(blob.gravacoes - antes, 1, 'a criação do cadastro grava uma vez só');
    const gravacoes = blob.gravacoes;
    for (let i = 0; i < 20; i++) await paginaA.w.LS.sincroniaCadastros.sincronizar();
    assert.equal(blob.gravacoes, gravacoes, '20 consultas sem mudança não geram gravação');
    paginaA.fechar();
  } finally {
    blob.restaurar();
  }
});

test('pedido SPC criado em um navegador chega ao correspondente e a resposta volta ao módulo', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const corretores = pagina('app/dashboard/corretores/index.html', api);
    const correspondentes = pagina('app/dashboard/correspondentes/index.html', api);
    await sincronizar(corretores.w);
    await sincronizar(correspondentes.w);
    const id = criarCorretor(corretores.w, 'Corretor Fila SPC', 'fila.spc@example.invalid', 864209753);
    const lista = corretores.w.ApiCorretores.lista();
    const registro = lista.find(r => r.id === id);
    registro.spc = { pedido: '', status: 'aguardando', enviadoEm: Date.now(), correspondente_id: 'SUPERADMIN' };
    corretores.w.ApiCorretores.gravarLista(lista);
    const pedido = corretores.w.ApiCorrespondentes.consultas.solicitar({
      tipo: 'SPC',
      modulo: 'corretores',
      ref_id: id,
      nome: 'Pessoa Fictícia da Fila',
      cpf: corretores.w.LS.cpfTeste(135792468),
      consentimento: true,
      correspondente_id: 'SUPERADMIN'
    });
    assert.ok(pedido.ok, 'o pedido entrou na fila');
    await sincronizar(corretores.w);
    await sincronizar(correspondentes.w);
    const naFila = correspondentes.w.ApiCorrespondentes.consultas.obter(pedido.id);
    assert.ok(naFila, 'o correspondente recebeu o pedido no outro navegador');
    assert.equal(naFila.ref_id, id);
    const resposta = correspondentes.w.ApiCorrespondentes.consultas.responderSPC(pedido.id, {
      resultado: 'SEM_RESTRICOES',
      correspondente_id: 'SUPERADMIN'
    });
    assert.ok(resposta.ok, 'o correspondente respondeu');
    await sincronizar(correspondentes.w);
    await sincronizar(corretores.w);
    assert.equal(corretores.w.ApiCorretores.obter(id).spc.status, 'respondida', 'a resposta voltou ao módulo de origem');
    corretores.fechar();
    correspondentes.fechar();
  } finally {
    blob.restaurar();
  }
});

test('código de consulta em colisão é renumerado e o cadastro aponta para o novo', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const navegadorA = pagina('app/dashboard/corretores/index.html', api);
    const navegadorB = pagina('app/dashboard/corretores/index.html', api);
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    const idA = criarCorretor(navegadorA.w, 'Corretor Consulta A', 'consulta.a@example.invalid', 112233445);
    const idB = criarCorretor(navegadorB.w, 'Corretor Consulta B', 'consulta.b@example.invalid', 112233446);
    const pedido = (w, refId, sementeCpf) =>
      w.ApiCorrespondentes.consultas.solicitar({
        tipo: 'SPC',
        modulo: 'corretores',
        ref_id: refId,
        nome: 'Pessoa Fictícia da Consulta',
        cpf: w.LS.cpfTeste(sementeCpf),
        consentimento: true
      });
    const consultaA = pedido(navegadorA.w, idA, 556677881);
    const consultaB = pedido(navegadorB.w, idB, 556677882);
    assert.equal(consultaA.id, consultaB.id, 'os dois navegadores geraram o mesmo código de consulta');
    for (const [w, id, consulta] of [
      [navegadorA.w, idA, consultaA],
      [navegadorB.w, idB, consultaB]
    ]) {
      const lista = w.ApiCorretores.lista();
      const registro = lista.find(r => r.id === id);
      registro.spc = { pedido: consulta.id, status: 'aguardando', enviadoEm: Date.now() };
      w.ApiCorretores.gravarLista(lista);
    }
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    const registroB = navegadorB.w.ApiCorretores.lista().find(r => r.d.email === 'consulta.b@example.invalid');
    assert.ok(registroB, 'o cadastro do navegador B existe (com o código renumerado, se houve colisão)');
    const listas = await lerServidor(api, 'ls-consultas-v1');
    const consultas = listas.itens.map(item => item.dados).filter(item => item.ref_id === idA || item.ref_id === registroB.id);
    assert.equal(consultas.length, 2, 'as duas consultas foram preservadas');
    assert.notEqual(consultas[0].id, consultas[1].id, 'o código em colisão foi renumerado');
    const salvaB = consultas.find(item => item.ref_id === registroB.id);
    assert.ok(salvaB, 'a consulta do navegador B aponta para o cadastro renumerado');
    assert.equal(registroB.spc.pedido, salvaB.id, 'o cadastro aponta para o código novo da consulta');
    navegadorA.fechar();
    navegadorB.fechar();
  } finally {
    blob.restaurar();
  }
});

test('mais de 40 mensagens novas são enviadas em lotes sem perder nenhuma', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const navegador = pagina('app/dashboard/corretores/index.html', api);
    await sincronizar(navegador.w);
    const antes = blob.gravacoes;
    for (let i = 1; i <= 45; i++) {
      navegador.w.ApiCorretores.registrarMensagem({
        cod: 'Teste',
        tag: 'AVISOS',
        titulo: 'Mensagem de lote ' + i,
        texto: 'Conteúdo fictício ' + i,
        para: 'ADM interna',
        reg: ''
      });
    }
    await sincronizar(navegador.w);
    const listas = await lerServidor(api, 'ls-corretores-v1');
    const novas = listas.mensagens.filter(item => item.dados.titulo?.startsWith('Mensagem de lote '));
    assert.equal(novas.length, 45, 'as 45 mensagens chegaram ao servidor');
    assert.equal(blob.gravacoes - antes, 2, 'o envio foi dividido em dois lotes');
    navegador.fechar();
  } finally {
    blob.restaurar();
  }
});

test('registro apagado vira marcação e não volta em outro navegador', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const navegadorA = pagina('app/dashboard/corretores/index.html', api);
    const navegadorB = pagina('dashboard-adm/index.html', api, { adm: true });
    const id = criarCorretor(navegadorA.w, 'Corretor Apagado Sincronia', 'apagado.sincronia@example.invalid', 246801357);
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    assert.ok(navegadorB.w.ApiCorretores.obter(id));
    navegadorA.w.ApiCorretores.gravarLista(navegadorA.w.ApiCorretores.lista().filter(r => r.id !== id));
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    assert.equal(navegadorB.w.ApiCorretores.obter(id), undefined, 'o registro saiu da ADM');
    const listas = await lerServidor(api, 'ls-corretores-v1');
    const marca = listas.cadastros.find(item => item.id === id);
    assert.ok(marca?.apagado, 'o servidor guardou a marcação em vez de sumir com o id');
    await sincronizar(navegadorA.w);
    await sincronizar(navegadorB.w);
    assert.equal(navegadorB.w.ApiCorretores.obter(id), undefined, 'a marcação não ressuscita o registro');
    navegadorA.fechar();
    navegadorB.fechar();
  } finally {
    blob.restaurar();
  }
});

test('código desde o início: duas pessoas em navegadores diferentes ficam com códigos diferentes, e a ADM vê as duas', async () => {
  const blob = blobSimulado();
  try {
    const api = await prepararApi();
    const rel = 'app/dashboard/fotografos/index.html';
    const a = pagina(rel, api);
    const b = pagina(rel, api);
    const adm = pagina('dashboard-adm/index.html', api, { adm: true });
    const conta = async (w, email) => {
      await w.ApiFotografos.criarConta(email, 'senha-teste-1');
      w.LS.store('ls-fotografos-v1').gravar('sessao', { email });
      return w.LS.preenchimento.obter('fotografos', email).id;
    };
    const idA = await conta(a.w, 'pessoa.a@example.invalid');
    assert.equal(await conta(b.w, 'pessoa.b@example.invalid'), idA, 'sem rede, os dois navegadores geram o mesmo número');
    await sincronizar(a.w);
    await sincronizar(b.w);
    const idB = b.w.LS.preenchimento.obter('fotografos', 'pessoa.b@example.invalid').id;
    assert.equal(+idB.split('-')[1], +idA.split('-')[1] + 1, 'o segundo código foi renumerado uma única vez');
    assert.ok(b.w.ApiTodasMensagens.listar('fotografos', idB).todas.some(m => m.titulo === 'SEU CADASTRO FOI INICIADO' && m.texto.includes(idB)), 'as mensagens acompanham o código novo');
    await sincronizar(adm.w);
    const vistos = adm.w.LS.preenchimento.lista('fotografos').map(e => e.id);
    assert.ok(vistos.includes(idA) && vistos.includes(idB));
    // Quem envia usa o próprio código e o número da outra pessoa continua reservado para ela.
    const modelo = b.w.ApiFotografos.lista().find(r => r.d.nome_completo).d;
    const d = { ...JSON.parse(JSON.stringify(modelo)), email: 'pessoa.b@example.invalid', whatsapp: '(13) 99001-7711', cpf: b.w.LS.cpfTeste(777123011) };
    for (const f of b.w.FotografosDados.aceites) d[f.id] = true;
    b.w.ApiFotografos.acoes.enviarCadastro(d);
    await sincronizar(b.w);
    await sincronizar(adm.w);
    assert.equal(adm.w.ApiFotografos.obter(idB).d.email, 'pessoa.b@example.invalid');
    assert.equal(adm.w.LS.preenchimento.lista('fotografos').map(e => e.id).join(), idA);
    // Um cadastro novo nunca pega o código de quem ainda está preenchendo.
    const { preenchendo } = await lerServidor(api, 'ls-fotografos-v1');
    assert.equal(preenchendo.find(x => x.id === idB).apagado, true);
    for (const p of [a, b, adm]) p.fechar();
  } finally {
    blob.restaurar();
  }
});

test('sem BLOB_READ_WRITE_TOKEN tudo continua funcionando só no navegador', async () => {
  const blob = blobSimulado();
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  try {
    const api = await prepararApi();
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const paginaLocal = pagina('app/dashboard/corretores/index.html', api);
    await sincronizar(paginaLocal.w);
    assert.equal(paginaLocal.w.LS.sincroniaCadastros.estado(), 'local');
    assert.equal(paginaLocal.w.LS.sincroniaCadastros.disponivel(), false);
    const id = criarCorretor(paginaLocal.w, 'Corretor Só Local', 'so.local@example.invalid', 987654321);
    await paginaLocal.w.LS.sincroniaCadastros.sincronizar({ forcar: true });
    assert.ok(paginaLocal.w.ApiCorretores.obter(id), 'o cadastro fica no localStorage');
    assert.equal(blob.gravacoes, 0);
    assert.equal(blob.leituras, 0);
    paginaLocal.fechar();
  } finally {
    if (token) process.env.BLOB_READ_WRITE_TOKEN = token;
    blob.restaurar();
  }
});
