/* Tela de Correção Focada (kit) nas seis roles com pedido de ajuste. Usa o mesmo jsdom local dos outros testes.
   Rode na raiz: node --test tests/correcao-focada.test.cjs. Não substitui a conferência no navegador. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const tick = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));
const NOMES = { advogados: 'Advogados', correspondentes: 'Correspondentes', fotografos: 'Fotografos', corretores: 'Corretores', lideres: 'Lideres', locatarios: 'Locatarios' };

// Abre a visão do usuário de uma role; `preparar` deixa o cadastro no estado da ADM antes de a pessoa entrar.
async function abrir(t, role, id, preparar = () => {}) {
  const dir = path.resolve(__dirname, '../app/dashboard/' + role);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/index.html', runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  t.after(() => {
    w.close();
    assert.deepEqual(erros, []);
  });
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  await tick();
  const api = w['Api' + NOMES[role]];
  const ok = preparar(api, w);
  assert.ok(!ok || (!ok.erro && ok.ok !== false), ok?.erro);
  api.st.gravar('sessao', { email: api.obter(id).d.email, reg: id });
  w.LS.ir('');
  await tick();
  const $ = s => w.document.querySelector(s);
  if (role === 'fotografos') {
    // a mensagem não lida da equipe abre 300 ms depois do carregamento
    await tick(400);
    $('[data-act="lsm-fechar"]')?.click();
    await tick();
  }
  const todos = s => [...w.document.querySelectorAll(s)];
  return {
    w, api, $, r: () => api.obter(id),
    texto: () => $('#app').textContent,
    uploads: () => todos('.cf-doc .campo-up [data-act^="up-"]').map(b => b.dataset.f).filter((f, i, l) => l.indexOf(f) === i),
    etapas: () => todos('[data-act="cf-etapa"]').map(b => +b.dataset.i),
    reenviar: () => $('[data-act="cf-reenviar"]'),
    async ir(rota) {
      w.LS.ir(rota);
      await tick();
    },
    async clicar(act, extra = '') {
      const el = $('[data-act="' + act + '"]' + extra);
      assert.ok(el, act + extra);
      el.click();
      await tick();
    },
    async preencher() {
      await w.LS.app.preencher();
      await tick();
    },
    digitar(campo, valor) {
      const el = $('input[data-f="' + campo + '"]');
      assert.ok(el, campo);
      el.value = valor;
      el.dispatchEvent(new w.Event('input', { bubbles: true }));
    }
  };
}
function conferirTela(p, motivo, { uploads = [], etapas = [] } = {}) {
  assert.ok(p.$('.cf-banner p')?.textContent.includes(motivo), 'motivo exato no topo');
  assert.equal(p.$('.cf-banner').nextElementSibling.classList.contains('cf'), true);
  assert.deepEqual(p.uploads(), uploads, 'só os documentos recusados');
  assert.deepEqual(p.etapas(), etapas, 'só as etapas editáveis da fase');
  assert.ok(p.reenviar().disabled, 'reenviar travado antes da correção');
  assert.equal(p.reenviar().textContent, 'Reenviar cadastro');
  assert.equal(p.$('.rs-grade'), null, 'sem o resumo de todas as etapas');
}
async function conferirResumo(p) {
  await p.clicar('ir', '.cf-resumo');
  assert.ok(p.$('.rs-grade'), 'resumo completo');
  assert.equal(p.$('[data-act="rs-editar"]'), null, 'resumo só consulta');
  await p.clicar('ir', '[data-v="correcao"]');
  assert.ok(p.$('.cf-banner'));
}
async function enviar(p) {
  assert.equal(p.reenviar().disabled, false, 'reenviar liberado');
  await p.clicar('cf-reenviar');
  await p.clicar('mbotao', '[data-i="0"]');
  await tick();
  assert.equal(p.$('.cf-banner'), null, 'saiu da correção');
}
async function corrigirEtapa(p, i, editar = () => {}) {
  await p.clicar('cf-etapa', '[data-i="' + i + '"]');
  assert.match(p.w.location.hash, /cadastro\//);
  editar();
  await p.clicar(p.$('[data-act="cr-salvar-etapa"]') ? 'cr-salvar-etapa' : 'avancar');
  assert.ok(p.$('.cf-banner'), 'voltou para a tela focada: ' + [...p.w.document.querySelectorAll('.erro')].map(e => e.textContent).join(' '));
}
const semMudar = (antes, depois, campos) => campos.forEach(k => assert.deepEqual(JSON.stringify(depois[k]), JSON.stringify(antes[k]), k));

test('advogados · documento recusado: só o upload com erro, sem reabrir o básico, e limpa só o parecer reenviado', async t => {
  const p = await abrir(t, 'advogados', 'ADV-0108');
  const antes = p.r();
  conferirTela(p, antes.falta, { uploads: ['doc_certidao'] });
  assert.match(p.$('.cf-doc-motivo').textContent, /Emitida há 35 dias/);
  for (const rota of ['cadastro/basico', 'cadastro/profissional', 'cadastro/documentos']) {
    await p.ir(rota);
    assert.ok(p.$('.cf-banner'), rota + ' continua travada');
  }
  await conferirResumo(p);
  p.reenviar().click();
  assert.equal(p.r().falta, antes.falta, 'botão travado não reenvia');
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, antes.status);
  assert.equal(p.r().falta, '');
  assert.equal(p.r().docs.doc_certidao, undefined);
  assert.equal(p.r().docs.doc_oab.st, 'ok', 'parecer dos outros documentos preservado');
  semMudar(antes.d, p.r().d, ['nome', 'cpf', 'oab_numero', 'doc_oab', 'forma_atuacao']);
});

test('advogados · o rascunho sobrevive à navegação e arquivo igual ao recusado não libera o reenvio', async t => {
  const p = await abrir(t, 'advogados', 'ADV-0108');
  const cfg = { d: p.r().d, original: p.r().d, docs: [{ campo: { id: 'doc_certidao', l: 'Certidão' }, motivo: 'x' }] };
  assert.equal(p.w.LS.ui.correcaoPendencias(cfg).length, 1);
  await p.preencher();
  await p.ir('area');
  await p.ir('correcao');
  assert.equal(p.reenviar().disabled, false);
  await p.clicar('up-remover');
  assert.ok(p.reenviar().disabled, 'remover o novo arquivo trava de novo');
});

test('advogados · ajuste do básico mostra Básico e Profissional (OAB) e mantém o perfil bloqueado', async t => {
  const p = await abrir(t, 'advogados', 'ADV-0115');
  const antes = p.r();
  conferirTela(p, antes.falta, { etapas: [0, 1] });
  await p.ir('cadastro/formacao');
  assert.ok(p.$('.cf-banner'));
  await conferirResumo(p);
  await corrigirEtapa(p, 1, () => p.digitar('oab_numero', '201789'));
  await enviar(p);
  assert.equal(p.r().status, p.w.AdvogadosDados.ST.APROV, 'o básico corrigido segue direto para o perfil');
  assert.equal(p.r().falta, '');
  assert.equal(p.r().d.oab_numero, '201789');
});

test('correspondentes · cada documento recusado aparece com o próprio motivo', async t => {
  const p = await abrir(t, 'correspondentes', 'COR-0004', (api, w) => {
    api.atualizar('COR-0004', r => {
      r.d.comprovante_bancario = w.CorrespondentesDados.COMPROVANTE_EXEMPLO;
      r.d.anexos.comprovante_bancario = 'exemplo';
    });
    return api.acoes.conferirDocumentos('COR-0004', {
      certificado: { st: 'erro', motivo: 'Certificado vencido.' },
      comprovante_bancario: { st: 'erro', motivo: 'Conta ilegível.' }
    });
  });
  assert.match(p.$('.mensagem-cadastro').textContent, /CORREÇÃO NO SEU CADASTRO.*Certificado vencido\./s, 'mensagem M4 na primeira entrada');
  await p.clicar('lsm-fechar');
  conferirTela(p, 'Certificado vencido.', { uploads: ['certificado', 'comprovante_bancario'] });
  assert.deepEqual([...p.w.document.querySelectorAll('.cf-doc-motivo')].map(e => e.firstChild.nextSibling.textContent.trim()), ['Certificado vencido.', 'Conta ilegível.']);
  await conferirResumo(p);
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, 'concluido');
  assert.equal(p.r().cert, '');
  assert.equal(p.r().comprov, '');
});

test('correspondentes · ajuste geral abre só as etapas pedidas pela ADM', async t => {
  const p = await abrir(t, 'correspondentes', 'COR-0003');
  conferirTela(p, p.r().correcao.motivo, { etapas: [3] });
  await p.ir('cadastro/' + p.w.CorrespondentesDados.etapas[0].slug);
  assert.ok(p.$('.cf-banner'), 'etapa não pedida continua travada');
  await corrigirEtapa(p, 3);
  await enviar(p);
  assert.equal(p.r().status, 'concluido');
});

test('fotógrafos · anexo recusado é reenviado na própria tela', async t => {
  const p = await abrir(t, 'fotografos', 'FOT-0003');
  conferirTela(p, p.r().falta, { uploads: ['documento_identidade'] });
  await conferirResumo(p);
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, p.w.FotografosDados.ST.ANALISE);
  assert.match(p.r().d.documento_identidade, /^REENVIO-/);
});

test('fotógrafos · galeria recusada preserva as fotos e exige mudança', async t => {
  const p = await abrir(t, 'fotografos', 'FOT-0005', api => {
    const docs = api.acoes.docsEnviados(api.obter('FOT-0005')).map(d => [d.id, d.id === 'portfolio' ? { st: 'erro', motivo: 'Foto escura.' } : { st: 'ok' }]);
    return api.acoes.conferirDocumentos('FOT-0005', Object.fromEntries(docs));
  });
  conferirTela(p, 'Foto escura.');
  assert.ok(p.$('.cf-doc [data-act="portfolio-editar"]'));
  assert.match(p.$('.cf-doc').textContent, new RegExp(p.r().d.portfolio.length + ' de 30'));
});

test('fotógrafos · ajuste de dados que muda o contrato pede o novo aceite', async t => {
  const p = await abrir(t, 'fotografos', 'FOT-0005', api => api.acoes.pedirCorrecao('FOT-0005', [1], 'Confira o número do endereço.'));
  conferirTela(p, 'Confira o número do endereço.', { etapas: [1] });
  await corrigirEtapa(p, 1, () => p.digitar('numero', '987'));
  assert.deepEqual(p.etapas(), [1, 6]);
  assert.ok(p.reenviar().disabled);
  await p.clicar('cf-etapa', '[data-i="6"]');
  await p.clicar('continuar-aviso-etapa');
  await p.clicar('assinar');
  await p.clicar('mbotao', '[data-i="1"]');
  assert.ok(p.$('.cf-banner'));
  await enviar(p);
  assert.equal(p.r().d.numero, '987');
  assert.equal(p.r().contrato.em, p.r().d.contrato_em);
});

test('corretores · falta de informações no cadastro completo abre as 9 etapas (17/12/2026)', async t => {
  const p = await abrir(t, 'corretores', 'CRT-0021');
  conferirTela(p, p.r().motivo, { etapas: [0, 1, 2, 3, 4, 5, 6, 7, 8] });
  await conferirResumo(p);
  await corrigirEtapa(p, 1, () => p.digitar('numero', '4321'));
  await enviar(p);
  assert.equal(p.r().status, 'pendente');
  assert.equal(p.r().d.numero, '4321');
  assert.equal(p.r().motivo, '');
});

// Deixa CRT-0026 (perfil completo) com a carteira do CRECI recusada e os outros documentos aprovados.
const recusarCreci = api => {
  const r = api.obter('CRT-0026');
  return api.acoes.conferirDocs('CRT-0026', Object.fromEntries(api.docsAConferir(r).map(k => [k, {
    ref: api.refDocumento(r, k), ...(k === 'doc_creci_pf' ? { st: 'erro', motivo: 'Carteira ilegível.' } : { st: 'ok' })
  }])));
};
test('corretores · documento recusado no perfil completo', async t => {
  const p = await abrir(t, 'corretores', 'CRT-0026', recusarCreci);
  conferirTela(p, 'Carteira ilegível.', { uploads: ['doc_creci_pf'] });
  await p.ir('cadastro/bancarios');
  assert.ok(p.$('.cf-banner'), 'perfil completo continua travado');
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, 'completo');
  assert.equal(p.r().docs.doc_creci_pf.st, '');
  assert.equal(p.r().docs.doc_cpf_cnh.st, 'ok');
});

test('corretores · ajuste do perfil combinado com documento recusado', async t => {
  const p = await abrir(t, 'corretores', 'CRT-0026', api => {
    recusarCreci(api);
    return api.acoes.faltaInfo('CRT-0026', 'Confira também a conta bancária.');
  });
  const antes = p.r();
  conferirTela(p, 'Confira também a conta bancária.', { uploads: ['doc_creci_pf'], etapas: [1, 2, 3, 4, 5, 6, 7, 8] });
  assert.ok(!p.texto().includes(antes.d.conta));
  await p.ir('cadastro/basico');
  assert.ok(p.$('.cf-banner'), 'básico aprovado continua travado');
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, 'completo');
  assert.match(p.r().d.doc_creci_pf, /^REENVIO-/);
  assert.equal(p.r().docs.doc_creci_pf.st, '');
  assert.equal(p.r().docs.doc_cpf_cnh.st, 'ok');
  semMudar(antes.d, p.r().d, ['cpf', 'creci_pf_numero', 'doc_cpf_cnh', 'conta']);
});

test('corretores · ajuste do perfil sem documento recusado', async t => {
  const p = await abrir(t, 'corretores', 'CRT-0026', api => api.acoes.faltaInfo('CRT-0026', 'Confira a agência.'));
  conferirTela(p, 'Confira a agência.', { etapas: [1, 2, 3, 4, 5, 6, 7, 8] });
  await p.clicar('cf-etapa', '[data-i="2"]');
  p.digitar('agencia', '4321');
  await p.clicar('cr-salvar-etapa');
  await p.clicar('lsm-fechar');
  assert.ok(p.$('.cf-banner'));
  await enviar(p);
  assert.equal(p.r().status, 'completo');
  assert.equal(p.r().d.agencia, '4321');
});

test('líderes · ajuste geral mostra as dez etapas e volta para a análise', async t => {
  const p = await abrir(t, 'lideres', 'LID-0003');
  conferirTela(p, p.r().motivo, { etapas: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] });
  await conferirResumo(p);
  await corrigirEtapa(p, 1, () => p.digitar('numero', '765'));
  await enviar(p);
  assert.equal(p.r().status, 'analise');
  assert.equal(p.r().d.numero, '765');
});

test('líderes · documento recusado é o único item da tela', async t => {
  const p = await abrir(t, 'lideres', 'LID-0004', api => {
    const docs = api.docsAConferir(api.obter('LID-0004'));
    return api.acoes.conferirDocs('LID-0004', Object.fromEntries(docs.map((doc, i) => [doc.chave, {
      st: i ? 'ok' : 'erro', motivo: i ? '' : 'Foto cortada.', arquivo: doc.arquivo, ref: doc.ref
    }])));
  });
  const chave = p.uploads()[0];
  conferirTela(p, 'Foto cortada.', { uploads: [chave] });
  await p.preencher();
  await enviar(p);
  assert.equal(p.r().status, 'analise');
  assert.deepEqual([...p.api.docsAConferir(p.r()).map(doc => doc.chave)], [chave], 'só o reenviado volta para a conferência');
});

test('locatários · cadastro completo em correção abre as seis etapas (17/12/2026)', async t => {
  const p = await abrir(t, 'locatarios', 'LOC-0009');
  const S = p.w.LocatariosDados.ST;
  conferirTela(p, p.r().motivo, { etapas: [0, 1, 2, 3, 4, 5] });
  await conferirResumo(p);
  await corrigirEtapa(p, 0);
  await enviar(p);
  assert.equal(p.r().status, S.NOVO);
  assert.equal(p.r().motivo, '');
});

test('locatários · perfil em correção mantém travadas as etapas 1 e 2 já aprovadas', async t => {
  const p = await abrir(t, 'locatarios', 'LOC-0010');
  const antes = p.r();
  const S = p.w.LocatariosDados.ST;
  conferirTela(p, antes.motivo, { etapas: [2, 3, 4, 5] });
  await p.ir('cadastro/' + p.w.LocatariosDados.etapas[0].slug);
  assert.equal(p.$('input[data-f="nome_completo"]'), null);
  await p.ir('acompanhar');
  await corrigirEtapa(p, 2);
  await enviar(p);
  assert.equal(p.r().status, S.COMPLETO);
  semMudar(antes.d, p.r().d, ['nome_completo', 'cpf', 'cidade_busca']);
});

test('nova rodada de correção descarta o rascunho anterior e o motivo é escapado', async t => {
  const p = await abrir(t, 'locatarios', 'LOC-0009');
  await corrigirEtapa(p, 0);
  assert.equal(p.reenviar().disabled, false);
  p.api.atualizar('LOC-0009', r => { r.motivo = '<img src=x> Novo motivo'; });
  await p.ir('correcao');
  conferirTela(p, '<img src=x> Novo motivo', { etapas: [0, 1, 2, 3, 4, 5] });
  assert.equal(p.$('.cf-banner img'), null);
});
