/* Conta bancária deixada para depois do envio (28/12/2026): aviso, tela, uma vez só e trava, em todas as roles.
   Rode na raiz: node --test tests/conta-depois.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const AVISO = 'Você pode adicionar as suas informações bancárias clicando AQUI';
const AQUI = '#app .aviso-cadastro [data-act="ir"][data-v="conta-bancaria"]';
// Roles em que a conta é opcional.
const ROLES = {
  escreventes: { api: 'ApiEscreventes', dados: 'EscreventesDados', acao: 'cadastrarConta' },
  despachantes: { api: 'ApiDespachantes', dados: 'DespachantesDados', acao: 'cadastrarConta' },
  correspondentes: { api: 'ApiCorrespondentes', dados: 'CorrespondentesDados', acao: 'completarConta', aceitaParte: true },
  fotografos: { api: 'ApiFotografos', dados: 'FotografosDados', acao: 'cadastrarConta' },
  lideres: { api: 'ApiLideres', dados: 'LideresDados', acao: 'cadastrarConta' },
  investidores: { api: 'ApiInvestidores', dados: 'InvestidoresDados', acao: 'cadastrarConta' }
};
const pendente = (API, r) => (API.podeCompletarConta ? API.podeCompletarConta(r) : !API.bloqueioConta(r));

function pagina(t, role) {
  const relativo = 'app/dashboard/' + role + '/index.html';
  const arquivo = path.join(RAIZ, relativo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const vc = new VirtualConsole();
  const erros = [];
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + relativo, runScripts: 'outside-only', virtualConsole: vc });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  w.LS_PROTOTIPO = true;
  return { w, erros, $: s => w.document.querySelector(s) };
}
const ate = async (condicao, nome) => {
  for (let i = 0; i < 200; i++) {
    if (condicao()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail('não aconteceu: ' + nome);
};
const abrir = (w, rota) => {
  w.history.replaceState(null, '', '#/' + rota);
  w.LS.render();
};

for (const [role, cfg] of Object.entries(ROLES)) {
  test(role + ': aviso, tela da conta, salva uma vez, some e trava', async t => {
    const { w, erros, $ } = pagina(t, role);
    const API = w[cfg.api];
    const { CONTA } = w[cfg.dados];
    const r = API.lista().find(x => pendente(API, x));
    assert.ok(r, 'exemplo enviado sem a conta');
    API.st.gravar('sessao', { email: r.d.email, reg: r.id });
    for (const rota of ['ver-cadastro', 'area']) {
      abrir(w, rota);
      assert.equal(w.document.querySelectorAll(AQUI).length, 1, 'um aviso em ' + rota);
      assert.ok($(AQUI).closest('.aviso').textContent.includes(AVISO), rota);
    }
    $(AQUI).click();
    await ate(() => $('[data-act="conta-salvar"]'), 'tela da conta');
    assert.ok($('[data-f="' + CONTA.ids.banco + '"]'));
    assert.equal(w.LS.app.podePreencher(), true, 'botão Preencher');

    if (!cfg.aceitaParte) {
      const antes = JSON.stringify(API.obter(r.id).d);
      $('[data-act="conta-salvar"]').click();
      assert.ok($('.tem-erro'), 'vazia não salva');
      assert.equal(JSON.stringify(API.obter(r.id).d), antes);
      assert.equal(API.acoes[cfg.acao](r.id, {}).ok, false, 'a regra também recusa');
    }
    const nome = r.d.nome_completo;
    const agencia = $('[data-f="' + CONTA.ids.agencia + '"]');
    agencia.value = '4321';
    agencia.dispatchEvent(new w.Event('input', { bubbles: true }));
    w.LS.app.preencher();
    $('[data-act="conta-salvar"]').click();
    await ate(() => w.LS.rota() === 'area' && !$('[data-act="conta-salvar"]'), 'volta para a área');

    const salvo = API.obter(r.id);
    assert.equal(salvo.d[CONTA.ids.agencia], '4321', 'o que a pessoa digitou fica');
    assert.ok(CONTA.completa(salvo.d));
    assert.equal(salvo.d.nome_completo, nome);
    assert.equal(salvo.status, r.status, 'o status não muda');
    assert.match(JSON.stringify(salvo.hist), /[Cc]onta bancária|Dados bancários/);
    for (const rota of ['area', 'ver-cadastro']) {
      abrir(w, rota);
      assert.equal($(AQUI), null, 'aviso sumiu em ' + rota);
    }
    abrir(w, 'conta-bancaria');
    assert.equal($('[data-act="conta-salvar"], #app [data-f]'), null, 'a tela não abre de novo');
    const segunda = API.acoes[cfg.acao](r.id, { ...salvo.d, [CONTA.ids.agencia]: '9999' });
    assert.equal(segunda.ok, false, 'uma vez só');
    assert.ok(segunda.erro);
    assert.equal(API.obter(r.id).d[CONTA.ids.agencia], '4321');
    assert.deepEqual(erros, []);
  });

  test(role + ': quem já tem a conta não vê o aviso', t => {
    const { w, $ } = pagina(t, role);
    const API = w[cfg.api];
    const com = API.lista().find(r => r.d.email && w[cfg.dados].CONTA.completa(r.d) && !pendente(API, r));
    assert.ok(com);
    API.st.gravar('sessao', { email: com.d.email, reg: com.id });
    abrir(w, 'area');
    assert.equal($(AQUI), null);
  });
}

test('só a conta entra: outro dado mandado junto é ignorado', t => {
  for (const role of ['escreventes', 'lideres', 'investidores', 'fotografos']) {
    const { w } = pagina(t, role);
    const cfg = ROLES[role];
    const API = w[cfg.api];
    const { CONTA } = w[cfg.dados];
    const r = API.lista().find(x => pendente(API, x));
    const modelo = {
      [CONTA.ids.banco]: '001 · Banco do Brasil', [CONTA.ids.agencia]: '0001', [CONTA.ids.conta]: '00000100-0', [CONTA.ids.tipoConta]: 'Corrente',
      [CONTA.ids.favorecido]: r.d.nome_completo, [CONTA.ids.titularTipo]: 'CPF', [CONTA.ids.documento]: r.d.cpf || r.d.cpf_cnpj
    };
    for (const campo of CONTA.campos) if (campo.tipo === 'checks') modelo[campo.id] = campo.opcoes.slice();
    const res = API.acoes.cadastrarConta(r.id, { ...r.d, ...modelo, nome_completo: 'Nome Trocado', whatsapp: '(13) 90000-0000' });
    assert.equal(res.ok, true, role + ': ' + res.erro);
    assert.equal(API.obter(r.id).d.nome_completo, r.d.nome_completo, role);
    assert.equal(API.obter(r.id).d.whatsapp, r.d.whatsapp, role);
  }
});

test('líder promovido usa a conta do cadastro de corretor: sem aviso e sem cadastro novo', t => {
  const { w } = pagina(t, 'lideres');
  const API = w.ApiLideres;
  const r = API.lista().find(x => pendente(API, x));
  API.atualizar(r.id, x => {
    x.corretor_origem_id = 'CRT-0001';
  });
  assert.match(API.bloqueioConta(API.obter(r.id)), /cadastro de corretor/);
  assert.equal(API.acoes.cadastrarConta(r.id, r.d).ok, false);
});

test('corretores: a conta é obrigatória, ninguém envia sem ela', t => {
  const { w } = pagina(t, 'corretores');
  const etapa = w.CorretoresDados.etapas.find(e => e.slug === 'bancarios');
  const obrigatorios = etapa.secoes.flatMap(s => s.campos).filter(f => f.id !== 'pix' && f.tipo !== 'info');
  assert.ok(obrigatorios.length >= 6);
  assert.ok(obrigatorios.every(f => f.req !== false));
});
