/* Ajustes (21/12/2026): botão de concluir no topo do resumo, termos só em cima, busca do corretor que indicou
   e mudanças do cadastro de investidores. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const espera = (ms = 10) => new Promise(r => setTimeout(r, ms));
function pagina(modulo, guardado = {}) {
  const rel = 'app/dashboard/' + modulo + '/index.html';
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.localStorage.setItem('ls-corretores-v1:cadastros', JSON.stringify([
    { id: 'CRT-0901', status: 'ativo', d: { nome_completo: 'Zélia Ativa Souza', cidade: 'Santos' } },
    { id: 'CRT-0904', status: 'ativo', d: { nome_completo: 'Bruno Ativo Rocha', cidade: 'Guarujá' } },
    { id: 'CRT-0905', status: 'ativo', d: { nome_completo: 'José Antônio Lima', cidade: 'São Vicente' } }
  ]));
  for (const [k, v] of Object.entries(guardado)) w.localStorage.setItem(k, v);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    if (/^https?:/.test(s[1])) continue;
    w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return { w, doc: w.document, erros };
}
function investidor(rota, mudar = {}) {
  const p = pagina('investidores');
  const API = p.w.ApiInvestidores;
  const d = { ...API.exemplo(1), email: 'ajuste@example.invalid', cpf: p.w.LS.cpfTeste(871239001), whatsapp: API.whatsappTeste(), ...mudar };
  API.st.gravar('contas', { 'ajuste@example.invalid': {} });
  API.st.gravar('sessao', { email: 'ajuste@example.invalid' });
  API.st.gravar('rascunhos', { 'ajuste@example.invalid': { v: 3, d, etapa: 4, erros: {}, lembretes: [], ultimoAvanco: Date.now() } });
  // Abre de novo com o rascunho guardado.
  const q = pagina('investidores', { ...p.w.localStorage });
  q.w.LS.ir(rota);
  q.w.LS.render();
  q.d = () => q.w.ApiInvestidores.st.ler('rascunhos', {})['ajuste@example.invalid'].d;
  q.chip = (f, v) => [...q.doc.querySelectorAll('[data-act="chip"][data-f="' + f + '"]')].find(x => x.dataset.v === v).click();
  return q;
}

test('resumo de todos os cadastros (22/12/2026): sem botão no topo, termos no fim e uma vez só', () => {
  const vezes = { administradoras: 1, advogados: 1, compradores: 1, correspondentes: 1, corretores: 2, fotografos: 1, investidores: 1, lideres: 1 }; // Locatários não tem resumo (01/01/2027)
  for (const [modulo, n] of Object.entries(vezes)) {
    const js = fs.readFileSync(path.join(raiz, 'components/dashboard', modulo, 'app.js'), 'utf8');
    assert.equal([...js.matchAll(/UI\.resumoEnvio\(/g)].length, n, modulo);
    assert.doesNotMatch(js, /concluirTopo|guiaResumo|guiaScroll/, modulo);
  }
  const { doc } = investidor('resumo');
  const card = doc.querySelector('.card.form');
  assert.match(card.querySelector('.rs-titulo').textContent, /^Confira seus dados e envie seu cadastro abaixo$/);
  assert.equal(card.querySelectorAll('.rs-enviar').length, 1);
  assert.equal(doc.querySelectorAll('[data-f="autoriza_oportunidades"]').length, 1);
  assert.ok([...card.querySelectorAll('.rs-bloco')].at(-1).compareDocumentPosition(card.querySelector('[data-f="autoriza_oportunidades"]')) & 4, 'termos depois das etapas');
});

test('investidores · bancários: documento não copia o CPF do cadastro e segue a escolha CPF ou CNPJ', () => {
  const { doc, w, d, chip } = investidor('cadastro/bancarios', { titular_tipo: '', cpf_cnpj_favorecido: '' });
  const campo = () => doc.querySelector('input[data-f="cpf_cnpj_favorecido"]');
  const digitar = v => {
    campo().value = v;
    campo().dispatchEvent(new w.Event('input', { bubbles: true }));
  };
  assert.equal(campo().value, '', 'abre vazio');
  assert.match(campo().closest('.campo').textContent, /^CPF do titular/);
  digitar(w.LS.cpfTeste(871000123));
  assert.notEqual(d().cpf_cnpj_favorecido, d().cpf, 'aceita outro CPF');
  chip('titular_tipo', 'CNPJ');
  assert.match(campo().closest('.campo').textContent, /^CNPJ do titular/);
  assert.equal(campo().value, '', 'trocar o tipo limpa o número do outro documento');
  digitar('11222333000181');
  assert.equal(campo().value, '11.222.333/0001-81');
  assert.deepEqual(Object.keys(w.ValidacaoInvestidores.etapa(4, d())), []);
  assert.equal(w.ApiInvestidores.acoes.enviarCadastro(d()).ok, true, 'conta no CNPJ é aceita');
});

test('investidores · financeiro: novos imóveis sem resposta pronta, duas experiências e mensagens de venda e parceria', async () => {
  const { doc, w, d, chip } = investidor('cadastro/financeiro', { info_leiloes: undefined, vender_antes: '', formas_compra: ['FGTS'], experiencia: [], bancarios_opcao: 'pular' });
  const D = w.InvestidoresDados;
  const carta = () => doc.querySelector('.mensagem-cadastro .lsm-carta');
  const fechar = async () => {
    doc.querySelector('.mensagem-cadastro [data-act="lsm-fechar"]').click();
    await espera();
  };
  assert.equal(doc.querySelector('[data-f="info_leiloes"].on'), null, 'nada pré-marcado (22/12/2026)');
  chip('info_leiloes', 'Sim');
  assert.match(carta().textContent, /[Ii]remos enviar/);
  await fechar();
  chip('info_leiloes', 'Não');
  assert.equal(d().info_leiloes, 'Não', 'a pessoa pode trocar');
  assert.match(doc.body.textContent, /em qualquer cidade do estado de São Paulo\?/);
  D.EXPERIENCIAS.forEach(x => chip('experiencia', x));
  assert.deepEqual([...d().experiencia], [...D.EXPERIENCIAS]);
  chip('vender_antes', 'Sim');
  assert.match(carta().textContent, /Em breve iremos entrar em contato/);
  await fechar();
  chip('parceiros', D.PARCERIA.INFO);
  assert.match(carta().textContent, /Vamos explicar como funcionam as parcerias/);
  await fechar();
  assert.deepEqual([0, 1, 2, 3, 4].map(i => JSON.stringify(w.ValidacaoInvestidores.etapa(i, d()))), ['{}', '{}', '{}', '{}', '{}']);
  const ret = w.ApiInvestidores.acoes.enviarCadastro(d());
  assert.equal(ret.ok, true, ret.erro);
  const cap = w.ApiInvestidores.obter(ret.id).cap;
  assert.deepEqual([cap.status, cap.motivo], ['contato', 'precisa vender antes'], 'entra no grid de captação');
});

test('investidores: sem Ocupação atual e sem "Todas da lista" em Onde quer comprar; experiência antiga vira lista', () => {
  const { doc, w } = investidor('cadastro/busca');
  doc.querySelector('[data-act="dd"][data-f="cidades_compra"]').click();
  assert.equal(doc.querySelector('[data-act="dd-todas"][data-f="cidades_compra"]'), null);
  assert.ok(doc.querySelector('[data-act="dd-varias"][data-f="cidades_compra"][data-v="Qualquer cidade"]'));
  assert.equal(w.ValidacaoInvestidores.campos(1).some(f => f.id === 'ocupacao_atual'), false);
  const antigo = investidor('cadastro/financeiro', { experiencia: w.InvestidoresDados.EXPERIENCIAS[0] });
  assert.deepEqual([...antigo.d().experiencia], [w.InvestidoresDados.EXPERIENCIAS[0]]);
});

test('corretor que indicou: digitar procura por nome ou cidade, sem acento, em todas as roles', () => {
  for (const modulo of ['administradoras', 'advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres']) {
    const js = fs.readFileSync(path.join(raiz, 'components/dashboard', modulo, 'dados.js'), 'utf8');
    assert.match(js, /cadastroBasico\.(etapa|secoes)\(/, modulo + ' usa o básico unificado');
  }
  const { doc, w, d } = investidor('cadastro/basico', { origem: 'Indicado pelo corretor', corretor_indicacao: '' });
  doc.querySelector('.dd-btn[data-f="corretor_indicacao"]').click();
  const campo = () => doc.querySelector('[data-dd-busca="corretor_indicacao"]');
  const opcoes = () => [...doc.querySelectorAll('.dd-lista [data-act="dd-op"]')].map(x => x.dataset.v);
  const digitar = v => {
    campo().value = v;
    campo().dispatchEvent(new w.Event('input', { bubbles: true }));
  };
  assert.equal(doc.activeElement, campo(), 'abre pronto para digitar');
  assert.equal(opcoes().length, 3, 'a lista completa continua');
  digitar('jose ant');
  assert.deepEqual(opcoes(), ['José Antônio Lima · São Vicente']);
  digitar('guaruja');
  assert.deepEqual(opcoes(), ['Bruno Ativo Rocha · Guarujá']);
  digitar('ninguém');
  assert.match(doc.querySelector('.dd-lista').textContent, /Nenhum resultado/);
  assert.equal(d().corretor_indicacao, '', 'texto digitado não vira resposta');
  digitar('zelia');
  campo().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(d().corretor_indicacao, 'Zélia Ativa Souza · Santos');
  assert.match(doc.querySelector('.dd-btn[data-f="corretor_indicacao"]').textContent, /Zélia/);
});
