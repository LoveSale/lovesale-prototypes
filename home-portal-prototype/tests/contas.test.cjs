/* Contas a Pagar e Contas a Receber: regras (lib/api/contas.js) e telas (app/dashboard/contas/).
   Dados fictícios (@example.invalid). "Hoje" é 12/01/2027, como nos exemplos do PDF. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { sessaoAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const PAGINA = 'app/dashboard/contas/index.html';
const ANA = {
  'ls-advogados-v2:cadastros': [{ id: 'ADV-9001', status: 'APROVADO', d: { nome: 'Ana Exemplo', email: 'ana@example.invalid' } }],
  'ls-advogados-v2:sessao': { email: 'ana@example.invalid', reg: 'ADV-9001' }
};
const BIA = {
  'ls-advogados-v2:cadastros': [{ id: 'ADV-9002', status: 'APROVADO', d: { nome: 'Bia Exemplo', email: 'bia@example.invalid' } }],
  'ls-advogados-v2:sessao': { email: 'bia@example.invalid', reg: 'ADV-9002' }
};
const ADM = { 'ls-homepage-sessao-v2': sessaoAdm() };

// Comprador e proprietário entram sem encerrar a sessão da ADM (lib/kit/ls-base.js · contaUnica).
const COMPRADOR = {
  'ls-compradores-v1:cadastros': [{ id: 'CPR-9001', whatsapp: '(00) 00000-0000', d: { nome_completo: 'Caio Comprador' } }],
  'ls-compradores-v1:sessao': { id: 'CPR-9001' }
};
const PROPRIETARIO = { 'ls-proprietarios-v1:sessao': { email: 'dora@example.invalid', reg: 'PR-9001', nome: 'Dora Proprietária' } };
const AREA = { adm: 'dashboard-adm/index.html', compradores: 'app/dashboard/compradores/index.html', proprietario: 'app/area-trabalho/index.html' };

// de: página anterior · aba: sessionStorage da aba · f5: a página foi recarregada · volta: Voltar do navegador · busca: ?... no endereço.
async function abrir(t, armazenado = ANA, rota = '', rel = PAGINA, { de = '', aba = {}, f5 = false, volta = false, busca = '' } = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => {
    if (!/navigation/i.test(e.message)) erros.push(e.message);
  });
  const dom = new JSDOM(html, {
    url: 'http://localhost/' + rel + busca + (rota ? '#/' + rota : ''), runScripts: 'outside-only', virtualConsole: vc,
    ...(de ? { referrer: 'http://localhost/' + de } : {})
  });
  const w = dom.window;
  t.after(() => w.close());
  for (const [chave, valor] of Object.entries(armazenado)) w.localStorage.setItem(chave, typeof valor === 'string' ? valor : JSON.stringify(valor));
  for (const [chave, valor] of Object.entries(aba)) w.sessionStorage.setItem(chave, valor);
  w.performance.getEntriesByType = tipo => (tipo === 'navigation' ? [{ type: f5 ? 'reload' : volta ? 'back_forward' : 'navigate' }] : []);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  const d = w.document;
  if (d.readyState === 'loading') await new Promise(r => d.addEventListener('DOMContentLoaded', r));
  const tela = novaRota => {
    w.history.replaceState(null, '', novaRota ? '#/' + novaRota : w.location.pathname);
    w.LS.render();
    return d.getElementById('app');
  };
  const digitar = (sel, valor) => {
    const el = d.querySelector(sel);
    el.value = valor;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
    return el;
  };
  const guardado = () => Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)]));
  const daAba = () => Object.fromEntries(Object.keys(w.sessionStorage).map(k => [k, w.sessionStorage.getItem(k)]));
  // Tecla por tecla, como a pessoa digita.
  const teclar = (sel, texto) => {
    const el = d.querySelector(sel);
    el.focus();
    el.value = '';
    for (const letra of texto) {
      el.value += letra;
      el.dispatchEvent(new w.Event('input', { bubbles: true }));
    }
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
    return el;
  };
  // Outra aba trocou as sessões deste navegador.
  const outraAba = (sai, entra) => {
    for (const chave of Object.keys(sai)) w.localStorage.removeItem(chave);
    for (const [chave, valor] of Object.entries(entra)) w.localStorage.setItem(chave, typeof valor === 'string' ? valor : JSON.stringify(valor));
    w.dispatchEvent(new w.StorageEvent('storage', { key: Object.keys(entra)[0] || null }));
  };
  const noModal = txt => [...d.querySelectorAll('#modal button')].find(b => b.textContent.trim() === txt);
  return { w, d, api: w.ApiContas, tela, digitar, teclar, outraAba, guardado, daAba, noModal, erros, app: () => d.getElementById('app') };
}
const igual = (real, esperado) => assert.deepEqual(JSON.parse(JSON.stringify(real)), esperado);
function criar(api, lado, campos) {
  let id = '';
  for (const [campo, valor] of Object.entries(campos)) id = api.salvarCampo(lado, id, campo, valor).id;
  return id;
}

test('totais dos exemplos são os do PDF, nos dois lados', async t => {
  const { api } = await abrir(t);
  for (const lado of ['pagar', 'receber']) {
    const resumo = qual => {
      const p = api.periodo(lado, qual);
      return [p.qtd, p.principal];
    };
    igual(resumo('hoje'), [2, 47000]);
    igual(resumo('semana'), [4, 320000]);
    igual(resumo('mes'), [6, 470000]);
    const v = api.vencidas(lado);
    igual([v.qtd, v.principal, v.multa, v.total], [3, 70000, 1400, 71400]);
    const a = api.anual(lado, '2026');
    igual([a.total, a.meses.length, a.meses[0].qtd, a.meses[0].total, a.meses[11].total], [5400000, 12, 7, 385000, 614000]);
  }
});

test('moeda e multa: contas em centavos, só número e arredondamento certo', async t => {
  const { api } = await abrir(t);
  assert.equal(api.lerMoeda('R$ 1.234,56'), 123456);
  assert.equal(api.lerMoeda('abc'), null);
  assert.equal(api.mostrarMoeda(123456789), 'R$ 1.234.567,89');
  assert.equal(api.lerMulta('2'), 200);
  assert.equal(api.lerMulta('2,5%'), 250);
  assert.equal(api.lerMulta(''), null);
  for (const ruim of ['dois', '2x', '-1', '101', '1,234']) assert.equal(api.lerMulta(ruim), undefined, ruim);
  assert.equal(api.multaDe(18000, 200), 360);
  assert.equal(api.multaDe(1005, 1000), 101);
  assert.equal(api.multaDe(33, 200), 1);
  assert.equal(api.multaDe(10, 200), 0);
  assert.equal(api.multaDe(99999999999, 10000), 99999999999);
});

test('multa só entra depois do vencimento', async t => {
  const { api } = await abrir(t);
  const c = { ...api.nova('pagar'), valor: 10000, multa: 200, venc: '2027-01-12' };
  igual([api.vencimento(c, c.venc, '2027-01-12').total, api.vencimento(c, c.venc, '2027-01-13').total], [10000, 10200]);
});

test('semana vai de segunda a domingo e o mês, do dia 1º ao último', async t => {
  const { api } = await abrir(t);
  igual(api.faixa('semana', '2027-01-12'), ['2027-01-11', '2027-01-17']);
  igual(api.faixa('semana', '2027-01-17'), ['2027-01-11', '2027-01-17']);
  igual(api.faixa('semana', '2027-01-01'), ['2026-12-28', '2027-01-03']);
  igual(api.faixa('mes', '2028-02-10'), ['2028-02-01', '2028-02-29']);
});

test('data de hoje segue o horário de Brasília e data que não existe é recusada', async t => {
  const { api } = await abrir(t);
  assert.equal(api.hojeBrasilia(new Date('2027-01-13T02:30:00Z')), '2027-01-12');
  assert.equal(api.hojeBrasilia(new Date('2027-01-13T03:30:00Z')), '2027-01-13');
  assert.equal(api.lerData('29/02/2028'), '2028-02-29');
  for (const ruim of ['31/02/2027', '29/02/2027', '00/01/2027', '10/13/2027', '1/1']) assert.ok(!api.lerData(ruim), ruim);
});

test('repetição: dia 31 vira o último dia no mês curto e volta ao 31 depois', async t => {
  const { api } = await abrir(t);
  const c = { ...api.nova('pagar'), recorrencia: 'mensal', venc: '2027-01-31' };
  igual(api.vencimentos(c).slice(0, 4), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  igual(api.vencimentos({ ...c, recorrencia: 'trimestral' }).slice(0, 3), ['2027-01-31', '2027-04-30', '2027-07-31']);
  igual(api.vencimentos({ ...c, recorrencia: 'quinzenal', venc: '2027-01-12' }).slice(0, 3), ['2027-01-12', '2027-01-27', '2027-02-11']);
  igual(api.vencimentos({ ...c, recorrencia: 'unico' }), ['2027-01-31']);
});

test('repetição dura no máximo 3 anos e depois vira aviso', async t => {
  const { api } = await abrir(t);
  const c = { ...api.nova('receber'), inserida: '2027-01-12', recorrencia: 'mensal', venc: '2027-01-12' };
  const lista = api.vencimentos(c);
  assert.equal(lista.length, 36);
  assert.equal(lista.at(-1), '2029-12-12');
  assert.equal(api.completou3Anos(c, '2030-01-11'), false);
  assert.equal(api.completou3Anos(c, '2030-01-12'), true);
  assert.equal(api.completou3Anos({ ...c, recorrencia: 'unico' }, '2031-01-01'), false);
});

test('pagar: segundo clique não duplica, e desfazer devolve a conta para as listas', async t => {
  const { api } = await abrir(t);
  const id = criar(api, 'pagar', { quem: 'Empresa Exemplo Z', valor: '10000', venc: '12/01/2027' });
  assert.equal(api.periodo('pagar', 'hoje').qtd, 3);
  assert.equal(api.baixar('pagar', id, '2027-01-12').repetido, undefined);
  assert.equal(api.baixar('pagar', id, '2027-01-12').repetido, true);
  igual([api.anual('pagar', '2027').qtd, api.anual('pagar', '2027').total, api.periodo('pagar', 'hoje').qtd], [1, 10000, 2]);
  assert.equal(api.desfazer('pagar', id, '2027-01-12').ok, true);
  igual([api.anual('pagar', '2027').qtd, api.periodo('pagar', 'hoje').qtd], [0, 3]);
  assert.ok(api.desfazer('pagar', id, '2027-01-12').erro);
});

test('conta com repetição: pagar um mês não mexe nos outros; o pago fica como estava no dia', async t => {
  const { api } = await abrir(t);
  const id = criar(api, 'pagar', { valor: '10000', recorrencia: 'mensal', venc: '12/12/2026', multa: '2' });
  api.baixar('pagar', id, '2026-12-12');
  assert.equal(api.paga('pagar', id, '2026-12-12').total, 10200);
  assert.equal(api.abertaPrimeira(api.obter('pagar', id)), '2027-01-12');
  api.salvarCampo('pagar', id, 'valor', '99900');
  assert.equal(api.paga('pagar', id, '2026-12-12').total, 10200);
  assert.ok(api.salvarCampo('pagar', id, 'venc', '01/01/2027').erro);
});

test('cancelar tira a conta e as próximas repetições, mas o que já foi pago continua no ano', async t => {
  const { api } = await abrir(t);
  const id = criar(api, 'receber', { valor: '10000', recorrencia: 'mensal', venc: '12/01/2027' });
  api.baixar('receber', id, '2027-01-12');
  assert.equal(api.cancelar('receber', id).ok, true);
  assert.equal(api.obter('receber', id), null);
  assert.equal(api.periodo('receber', 'mes').qtd, 6);
  assert.equal(api.anual('receber', '2027').total, 10000);
  assert.ok(api.salvarCampo('receber', id, 'quem', 'x').erro);
});

test('nenhum campo é obrigatório; conta sem data não entra nos totais', async t => {
  const { api } = await abrir(t);
  const id = criar(api, 'pagar', { obs: 'só isto' });
  assert.ok(id);
  assert.equal(api.semData('pagar').length, 1);
  assert.equal(api.periodo('pagar', 'mes').qtd, 6);
  assert.equal(api.baixar('pagar', id, api.SEM_DATA).ok, true);
  assert.equal(api.semData('pagar').length, 0);
});

test('Pix: confere o formato de cada tipo de chave', async t => {
  const { api } = await abrir(t);
  const casos = { 'teste1@example.invalid': 'E-mail', '(00) 00000-0000': 'Telefone', '+55 11 90000-0000': 'Telefone', '529.982.247-25': 'CPF', '11.222.333/0001-81': 'CNPJ',
    '123e4567-e89b-12d3-a456-426614174000': 'Chave aleatória' };
  for (const [chave, tipo] of Object.entries(casos)) assert.equal(api.pixDe(chave).tipo, tipo, chave);
  for (const ruim of ['abc', 'a@b', '123', '529.982.247-24', 'minha senha']) assert.equal(api.pixDe(ruim).ok, false, ruim);
  assert.equal(api.salvarBanco({ pix: 'abc' }).campo, 'pix');
  assert.equal(api.salvarBanco({ banco: 'Banco Exemplo 9' }).ok, true, 'nenhum campo é obrigatório');
});

test('link: só http e https; anexo: só PDF e imagem, em 2 lugares', async t => {
  const { api } = await abrir(t);
  assert.equal(api.linkDe('exemplo.example.invalid').url, 'https://exemplo.example.invalid/');
  assert.equal(api.linkDe('http://exemplo.example.invalid/a').ok, true);
  for (const ruim of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.example.invalid', 'file:///c:/x', 'https://a:b@c.example.invalid', 'texto solto']) {
    assert.equal(api.linkDe(ruim).ok, false, ruim);
  }
  assert.equal(api.salvarDocumento('pagar', '', 0, { nome: 'conta.pdf', ref: 'x' }).ok, true);
  assert.ok(api.salvarDocumento('pagar', '', 0, { nome: 'conta.exe', ref: 'x' }).erro);
  assert.ok(api.salvarDocumento('pagar', '', 2, { nome: 'conta.pdf', ref: 'x' }).erro);
});

test('cada usuário só vê as próprias contas, também por endereço direto', async t => {
  const a = await abrir(t);
  a.api.aceitarTermo(true);
  const id = criar(a.api, 'pagar', { quem: 'Segredo da Ana', valor: '777', venc: '12/01/2027' });
  a.api.baixar('pagar', id, '2027-01-12');
  const banco = a.api.salvarBanco({ titular: 'Titular da Ana', pix: 'ana@example.invalid' }).id;
  const b = await abrir(t, { ...a.guardado(), ...BIA });
  b.api.aceitarTermo(true);
  for (const rota of ['pagar/cadastro/' + id, 'pagar/conta/' + id + '/2027-01-12', 'pagar/pix/' + banco]) {
    const texto = b.tela(rota).textContent;
    assert.match(texto, /CONTA NÃO ENCONTRADA/, rota);
    assert.doesNotMatch(texto, /da Ana/, rota);
  }
  assert.ok(b.api.salvarCampo('pagar', id, 'quem', 'x').erro);
  assert.ok(b.api.baixar('pagar', id, '2027-01-12').erro);
  assert.ok(b.api.cancelar('pagar', id).erro);
  assert.ok(b.api.desfazer('pagar', id, '2027-01-12').erro);
  assert.ok(b.api.selecionarBanco(banco).erro);
  assert.equal(b.api.anual('pagar', '2027').qtd, 0);
  const deNovo = await abrir(t, { ...b.guardado(), ...ANA });
  assert.equal(deNovo.api.paga('pagar', id, '2027-01-12').quem, 'Segredo da Ana');
  igual([...a.erros, ...b.erros, ...deNovo.erros], []);
});

test('conta de um lado não abre no outro, e sem entrar nada aparece', async t => {
  const a = await abrir(t);
  a.api.aceitarTermo(true);
  const id = a.api.periodo('pagar', 'mes').itens[0].id;
  assert.match(a.tela('receber/cadastro/' + id).textContent, /CONTA NÃO ENCONTRADA/);
  const fora = await abrir(t, {}, 'pagar/periodo/mes');
  assert.match(fora.app().textContent, /Entre na sua conta/);
  assert.doesNotMatch(fora.app().textContent, /Exemplo A|R\$/);
  igual(Object.keys(fora.guardado()).filter(k => k.startsWith('ls-contas-v1')), []);
});

test('termo: aparece uma vez por usuário e vale para os dois lados', async t => {
  const { d, api, tela, erros } = await abrir(t, ANA, 'pagar/cadastro');
  assert.match(d.getElementById('app').textContent, /Antes de fazer o seu primeiro cadastro, leia e aceite os termos\./);
  assert.match(d.getElementById('app').textContent, /Em construção/);
  d.querySelector('[data-act="ct-aceitar"]').click();
  assert.match(d.getElementById('ct-aceite-erro').textContent, /Marque/);
  assert.equal(api.termoAceito(), false);
  d.getElementById('ct-aceite').checked = true;
  d.querySelector('[data-act="ct-aceitar"]').click();
  assert.match(d.getElementById('app').textContent, /Conta para pagamento/);
  assert.match(tela('receber/cadastro').textContent, /Conta para recebimento/);
  igual(erros, []);
});

test('telas dos dois lados: títulos do PDF, sem código da página e sem campo de senha', async t => {
  const { api, tela, erros } = await abrir(t);
  api.aceitarTermo(true);
  const banco = api.bancos()[0].id;
  assert.match(tela('').textContent, /A PAGAR\?.*A RECEBER\?/s);
  for (const [lado, titulos] of Object.entries({
    pagar: ['CADASTRO DE CONTA A PAGAR', 'CONTA PAGA', 'PAGO COM SUCESSO - PARABÉNS', 'Quem vai receber?'],
    receber: ['CADASTRO DE CONTA A RECEBER', 'CONTA RECEBIDA', 'RECEBIDO COM SUCESSO - PARABÉNS', 'Quem vai pagar?']
  })) {
    const item = api.periodo(lado, 'hoje').itens[0];
    api.baixar(lado, item.id, item.venc);
    const casos = [
      ['cadastro', titulos[0]], ['cadastro', titulos[3]], ['periodo/hoje', 'CONTAS POR PERÍODO'], ['periodo/semana', 'Contas da semana'], ['periodo/mes', 'Contas do mês'],
      ['vencidas', 'CONTAS VENCIDAS'], ['anual/2026', 'R$ 54.000,00'], ['anual/2026/01', 'R$ 3.850,00'], ['bancos', 'MINHAS CONTAS BANCÁRIAS'],
      ['pix/' + banco, 'DADOS DA CONTA PARA PIX'], ['avisos', 'IR PARA CONTAS?'], ['avisos', 'CADASTRAR NOVAMENTE'],
      ['conta/' + item.id + '/' + item.venc, titulos[1]], ['conta/' + item.id + '/' + item.venc, titulos[2]]
    ];
    for (const [rota, esperado] of casos) {
      const el = tela(lado + '/' + rota);
      assert.ok(el.textContent.includes(esperado), lado + '/' + rota + ': ' + esperado);
      assert.doesNotMatch(el.textContent, /undefined|null|NaN|\bP\d{1,2}\b|COD \?|M\?\?/, lado + '/' + rota);
      assert.equal(el.querySelector('input[type="password"], [data-ct-campo*="senha"], [data-ct-banco*="senha"]'), null);
    }
  }
  igual(erros, []);
});

test('salvar automático: mostra "Salvo", cria o endereço da conta e mantém tudo com F5', async t => {
  const { w, d, api, tela, digitar, guardado, erros } = await abrir(t);
  api.aceitarTermo(true);
  tela('receber/cadastro');
  digitar('[data-ct-campo="quem"]', 'Cliente Exemplo Z');
  assert.match(d.querySelector('[data-ct-salvo="quem"]').textContent, /Salvo/);
  const rota = w.location.hash.slice(2);
  assert.match(rota, /^receber\/cadastro\/receber-/);
  assert.equal(digitar('[data-ct-campo="valor"]', '12345').value, 'R$ 123,45');
  digitar('[data-ct-campo="multa"]', 'dois');
  assert.match(d.querySelector('[data-ct-erro="multa"]').textContent, /só o número/);
  assert.equal(digitar('[data-ct-campo="multa"]', '2,5').value, '2,5%');
  assert.equal(d.querySelector('[data-ct-erro="multa"]').textContent, '');
  digitar('[data-ct-campo="venc"]', '31/02/2027');
  assert.match(d.querySelector('[data-ct-erro="venc"]').textContent, /não existe/);
  digitar('[data-ct-campo="venc"]', '31/01/2027');
  digitar('[data-ct-campo="link0"]', 'javascript:alert(1)');
  assert.match(d.querySelector('[data-ct-erro="link0"]').textContent, /https/);
  assert.equal(d.querySelector('[data-act="ct-link-abrir"]').hidden, true);
  digitar('[data-ct-campo="referencia"]', '<b>Aluguel</b>');
  assert.equal(d.querySelector('[data-ct-campo="refTipo"][value="outros"]').checked, true);
  const depois = await abrir(t, guardado(), rota);
  const valor = c => depois.d.querySelector('[data-ct-campo="' + c + '"]').value;
  igual([valor('quem'), valor('valor'), valor('multa'), valor('venc'), valor('referencia')], ['Cliente Exemplo Z', 'R$ 123,45', '2,5%', '31/01/2027', '<b>Aluguel</b>']);
  igual([...erros, ...depois.erros], []);
});

test('pagar pela tela: pergunta antes, mostra a tarja e permite desfazer', async t => {
  const { w, d, api, tela, noModal, erros } = await abrir(t);
  api.aceitarTermo(true);
  const item = api.vencidas('pagar').itens[0];
  tela('pagar/cadastro/' + item.id + '/' + item.venc);
  d.querySelector('[data-act="ct-baixar"]').click();
  assert.match(d.getElementById('modal').textContent, /Você já pagou esta conta\?/);
  assert.match(d.getElementById('modal').textContent, /R\$ 183,60/);
  assert.equal(api.vencidas('pagar').qtd, 3);
  noModal('Sim, já paguei').click();
  assert.equal(api.vencidas('pagar').qtd, 2);
  assert.equal(api.anual('pagar', '2027').qtd, 1);
  w.LS.render();
  assert.match(d.getElementById('app').textContent, /PAGO COM SUCESSO - PARABÉNS/);
  d.querySelector('[data-act="ct-desfazer"]').click();
  assert.equal(api.vencidas('pagar').qtd, 2);
  noModal('Desfazer').click();
  assert.equal(api.vencidas('pagar').qtd, 3);
  igual(erros, []);
});

// O kit fecha o pop-up no primeiro clique e o botão sai da tela: sem segurar o pop-up, o segundo clique não chegaria à ação
// e o teste passaria mesmo sem a trava.
test('11 · clique repetido em Sim: a ação roda uma vez só, nos dois lados', async t => {
  const { w, d, api, tela, noModal } = await abrir(t);
  api.aceitarTermo(true);
  for (const [lado, sim] of [['pagar', 'Sim, já paguei'], ['receber', 'Sim, já recebi']]) {
    const item = api.vencidas(lado).itens[0];
    tela(lado + '/cadastro/' + item.id + '/' + item.venc);
    const { fecharModal, ir } = w.LS;
    let vezes = 0;
    w.LS.fecharModal = () => {};
    w.LS.ir = () => { vezes++; };
    d.querySelector('[data-act="ct-baixar"]').click();
    const botao = noModal(sim);
    botao.click();
    assert.ok(botao.isConnected, 'o segundo clique precisa chegar ao mesmo botão');
    botao.click();
    Object.assign(w.LS, { fecharModal, ir });
    w.LS.fecharModal();
    assert.equal(vezes, 1, lado);
  }
});

test('1 · comprador e proprietário com a ADM aberta: cada área abre só as contas da própria pessoa', async t => {
  const pessoas = { adm: 'Armando Ferrari Neto', compradores: 'Caio Comprador', proprietario: 'Dora Proprietária' };
  const todas = { ...ADM, ...COMPRADOR, ...PROPRIETARIO };
  const chaves = [];
  for (const [papel, nome] of Object.entries(pessoas)) {
    const x = await abrir(t, todas, 'pagar/periodo/mes', PAGINA, { de: AREA[papel] });
    assert.equal(x.api.dono().nome, nome, papel);
    assert.match(x.app().textContent, new RegExp(nome));
    chaves.push(x.api.dono().chave);
    // F5: a aba lembra de quem é a tela, mesmo se o navegador não informar a página anterior.
    const f5 = await abrir(t, x.guardado(), 'receber/periodo/mes', PAGINA, { aba: x.daAba(), f5: true });
    assert.equal(f5.api.dono().nome, nome, papel + ' com F5');
    igual([...x.erros, ...f5.erros], []);
  }
  assert.equal(new Set(chaves).size, 3);
  // O que uma pessoa grava não aparece para a outra.
  const caio = await abrir(t, todas, '', PAGINA, { de: AREA.compradores });
  criar(caio.api, 'pagar', { quem: 'Segredo do Caio', venc: '12/01/2027' });
  const adm = await abrir(t, caio.guardado(), 'pagar/periodo/hoje', PAGINA, { de: AREA.adm });
  assert.doesNotMatch(adm.app().textContent, /Segredo do Caio/);
});

test('1 · na dúvida entre duas sessões nenhuma conta aparece, e o endereço não escolhe a pessoa', async t => {
  const duas = { ...ADM, ...COMPRADOR };
  const fechada = x => {
    assert.equal(x.api.dono(), null);
    assert.match(x.app().textContent, /entre de novo na sua conta/i);
    assert.doesNotMatch(x.app().textContent, /R\$|Exemplo A|Armando|Caio/);
    assert.ok(x.d.querySelector('[data-act="ct-entrar-de-novo"]'), 'o botão encerra as sessões antes do login');
    igual(Object.keys(x.guardado()).filter(k => k.startsWith('ls-contas-v1')), []);
  };
  fechada(await abrir(t, duas, 'pagar/periodo/mes'));
  for (const busca of ['?papel=adm', '?de=dashboard-adm', '?reg=CPR-9001']) {
    fechada(await abrir(t, duas, 'pagar/periodo/mes' + busca));
    fechada(await abrir(t, duas, 'pagar/periodo/mes', PAGINA, { busca }));
  }
  // Endereço digitado de novo na mesma aba não usa a pessoa que estava guardada.
  const caio = await abrir(t, duas, '', PAGINA, { de: AREA.compradores });
  const limpo = Object.fromEntries(Object.entries(caio.guardado()).filter(([k]) => !k.startsWith('ls-contas-v1')));
  fechada(await abrir(t, limpo, 'pagar/periodo/mes', PAGINA, { aba: caio.daAba() }));
  // A área diz "comprador", mas só a ADM tem sessão: não mostra as contas da ADM. Site de fora também não escolhe.
  fechada(await abrir(t, ADM, 'pagar/periodo/mes', PAGINA, { de: AREA.compradores }));
  fechada(await abrir(t, duas, 'pagar/periodo/mes', PAGINA, { de: 'outra/dashboard-adm/index.html' }));
  // O comprador saiu em outra aba: a ADM, que já estava aberta, não toma o lugar dele.
  caio.outraAba({ 'ls-compradores-v1:sessao': 1 }, {});
  assert.equal(caio.api.dono(), null);
  assert.match(caio.app().textContent, /entre de novo/i);
  // Sair e entrar de novo encerra todas as sessões, para o login perguntar quem é.
  const presa = await abrir(t, duas);
  presa.d.querySelector('[data-act="ct-entrar-de-novo"]').click();
  igual(Object.keys(presa.guardado()).filter(k => /sessao/.test(k)), []);
  // Uma sessão só, sem dúvida: abre como sempre.
  assert.equal((await abrir(t, ADM)).api.dono().papel, 'adm');
  assert.equal((await abrir(t, COMPRADOR)).api.dono().papel, 'compradores');
});

test('2 · troca de pessoa em outra aba limpa cadastro, conta bancária, Pix, seleção e pop-up', async t => {
  const ANA_SEGREDO = /Segredo da Ana|ana-pix|00099-9/;
  const semNadaDela = (x, onde) => {
    const valores = [...x.d.querySelectorAll('input, textarea')].map(el => el.value).join('|');
    assert.doesNotMatch(x.app().textContent + valores + x.w.location.hash, ANA_SEGREDO, onde);
    assert.equal(x.d.getElementById('modal').hidden, true, onde + ': pop-up');
    assert.equal(x.daAba()['ls-contas-lista'] || '', '', onde + ': lista');
  };
  const casos = {
    banco: x => {
      x.tela('pagar/bancos');
      x.digitar('[data-ct-banco="titular"]', 'Segredo da Ana');
      x.digitar('[data-ct-banco="conta"]', '00099-9');
    },
    correção: x => {
      x.tela('pagar/bancos');
      x.d.querySelector('[data-act="ct-banco-corrigir"]').click();
      x.digitar('[data-ct-banco="titular"]', 'Segredo da Ana');
    },
    cadastro: x => {
      const id = criar(x.api, 'pagar', { quem: 'Segredo da Ana', valor: '777', venc: '12/01/2027' });
      x.tela('pagar/periodo/hoje');
      x.tela('pagar/cadastro/' + id);
      x.d.querySelector('[data-act="ct-baixar"]').click();
      assert.equal(x.d.getElementById('modal').hidden, false);
    },
    pix: x => x.tela('pagar/pix/' + x.api.salvarBanco({ titular: 'Segredo da Ana', pix: 'ana-pix@example.invalid' }).id)
  };
  for (const [onde, preparar] of Object.entries(casos)) {
    for (const avisou of [true, false]) {
      const x = await abrir(t);
      x.api.aceitarTermo(true);
      preparar(x);
      if (avisou) x.outraAba(ANA, BIA);
      else {
        // O aviso da outra aba ainda não chegou: o primeiro clique não age com os dados da pessoa anterior.
        for (const [k, v] of Object.entries(BIA)) x.w.localStorage.setItem(k, JSON.stringify(v));
        x.d.querySelector('#app .btn.azul, #app .lsm-carta-btn').click();
      }
      trancada(x, 'pagar', onde);
      semNadaDela(x, onde);
      // Depois do F5, Bia (a única com sessão) abre as contas dela, sem nada da Ana.
      const bia = await abrir(t, x.guardado(), 'pagar/bancos', PAGINA, { aba: x.daAba(), f5: true });
      assert.equal(bia.api.dono().nome, 'Bia Exemplo', onde);
      semNadaDela(bia, onde);
      assert.match(bia.app().textContent, /Cadastro da conta bancária/, onde);
      igual(bia.api.bancos().map(b => b.titular), Array(3).fill('Usuário Exemplo A'));
      igual([...x.erros, ...bia.erros], []);
    }
  }
});

// ---------- reconferência: furos A, B, C e D ----------
const LADOS = ['pagar', 'receber'];
const contasDe = x => Object.fromEntries(Object.entries(x.guardado()).filter(([k]) => k.startsWith('ls-contas-v1')));
const SEGREDO = /R\$|Segredo|Exemplo A|Armando|Ana Exemplo/;
// Nada na tela e nada gravado, nem chamando as regras direto.
function trancada(x, lado, onde) {
  assert.equal(x.api.dono(), null, onde + ': dono');
  assert.match(x.app().textContent, /entre de novo na sua conta/i, onde);
  const valores = [...x.d.querySelectorAll('#app input, #app textarea')].map(el => el.value).join('|');
  assert.doesNotMatch(x.app().textContent + valores, SEGREDO, onde);
  const antes = contasDe(x);
  assert.ok(x.api.salvarCampo(lado, '', 'quem', 'Intruso').erro, onde);
  assert.ok(x.api.salvarBanco({ titular: 'Intruso' }).erro, onde);
  assert.ok(x.api.aceitarTermo(true).erro, onde);
  x.api.guardarRascunhoBanco({ titular: 'Intruso' });
  x.api.reiniciar();
  assert.equal(x.api.entregarAvisos(), 0, onde);
  igual(contasDe(x), antes);
}
// A primeira pessoa usa Contas; depois outra entra na mesma aba, sem encerrar a sessão dela.
const CHEGADAS = [
  ['ADM e comprador', ADM, AREA.adm, COMPRADOR], ['advogado e comprador', ANA, 'app/dashboard/advogados/index.html', COMPRADOR],
  ['ADM e proprietário', ADM, AREA.adm, PROPRIETARIO], ['comprador e outro comprador', COMPRADOR, AREA.compradores,
    { 'ls-compradores-v1:sessao': { id: 'CPR-9002' } }]
];
async function primeira(t, lado, quem, de) {
  const x = await abrir(t, quem, '', PAGINA, { de });
  x.api.aceitarTermo(true);
  criar(x.api, lado, { quem: 'Segredo', valor: '777', venc: '12/01/2027' });
  assert.match(x.tela(lado + '/periodo/hoje').textContent, /Segredo/);
  return x;
}

for (const lado of LADOS) {
  test('A · ' + lado + ': endereço direto com pessoa nova é dúvida, e o F5 não traz a pessoa anterior', async t => {
    for (const [nome, quem, de, nova] of CHEGADAS) {
      const x = await primeira(t, lado, quem, de);
      const direto = await abrir(t, { ...x.guardado(), ...nova }, lado + '/periodo/hoje', PAGINA, { aba: x.daAba() });
      trancada(direto, lado, nome + ': direto');
      // Com uma sessão só depois da troca (comprador e outro comprador), o F5 abre a pessoa nova, nunca a anterior.
      let anterior = direto;
      for (const vez of ['F5', 'segundo F5']) {
        const f5 = await abrir(t, anterior.guardado(), lado + '/periodo/hoje', PAGINA, { aba: anterior.daAba(), f5: true, de });
        assert.doesNotMatch(f5.app().textContent, /Segredo/, nome + ': ' + vez);
        if (quem !== COMPRADOR) trancada(f5, lado, nome + ': ' + vez);
        else assert.equal(f5.api.dono().reg, 'CPR-9002');
        anterior = f5;
      }
    }
  });

  test('B · ' + lado + ': Voltar do navegador depois que outra pessoa entrou não abre as contas da anterior', async t => {
    for (const [nome, quem, de, nova] of CHEGADAS) {
      const x = await primeira(t, lado, quem, de);
      const aba = x.daAba();
      const volta = await abrir(t, { ...x.guardado(), ...nova }, lado + '/periodo/hoje', PAGINA, { aba, volta: true, de });
      trancada(volta, lado, nome + ': Voltar');
      // Página restaurada da memória do navegador: a tela ainda é a da pessoa anterior.
      for (const [k, v] of Object.entries(nova)) x.w.localStorage.setItem(k, JSON.stringify(v));
      const ev = new x.w.Event('pageshow');
      Object.defineProperty(ev, 'persisted', { value: true });
      x.w.dispatchEvent(ev);
      trancada(x, lado, nome + ': memória do navegador');
    }
  });

  test('B · ' + lado + ': sessão nova em outra aba tranca a tela antes de cada gravação', async t => {
    const preparar = {
      digitar: x => {
        x.tela(lado + '/cadastro');
        return () => x.digitar('[data-ct-campo="quem"]', 'Intruso');
      },
      pagar: x => {
        const [item] = x.api.periodo(lado, 'hoje').itens;
        x.tela(lado + '/cadastro/' + item.id + '/' + item.venc);
        x.d.querySelector('[data-act="ct-baixar"]').click();
        const sim = [...x.d.querySelectorAll('#modal .mpe button')].at(-1);
        return () => sim.click();
      },
      banco: x => {
        x.tela(lado + '/bancos');
        x.digitar('[data-ct-banco="titular"]', 'Segredo');
        return () => x.d.querySelector('[data-act="ct-banco-salvar"]').click();
      },
      preencher: x => {
        x.tela(lado + '/cadastro');
        return () => x.w.LS.app.preencher();
      },
      reiniciar: x => () => x.w.LS.app.reiniciar()
    };
    for (const [nome, passo] of Object.entries(preparar)) {
      const x = await primeira(t, lado, ADM, AREA.adm);
      const agir = passo(x);
      const antes = contasDe(x);
      // O aviso da outra aba ainda não chegou.
      for (const [k, v] of Object.entries(COMPRADOR)) x.w.localStorage.setItem(k, JSON.stringify(v));
      agir();
      igual(contasDe(x), antes);
      trancada(x, lado, nome);
      const f5 = await abrir(t, x.guardado(), lado + '/periodo/hoje', PAGINA, { aba: x.daAba(), f5: true, de: AREA.adm });
      trancada(f5, lado, nome + ' com F5');
      igual(x.erros, []);
    }
  });

  test('C · ' + lado + ': e-mail igual, novo ou trocado não junta nem perde contas, termo, rascunho e avisos', async t => {
    const comprador = (id, email) => ({ id, criadoEm: Number(id.slice(-1)), whatsapp: '(00) 00000-0000', d: { nome_completo: 'Comprador ' + id, email } });
    const advogado = (id, email) => ({ id, status: 'APROVADO', d: { nome: 'Pessoa ' + id, email } });
    const igualEmail = 'mesmo@example.invalid';
    const casos = {
      comprador: [email => ({ 'ls-compradores-v1:cadastros': [comprador('CMP-9001', email), comprador('CMP-9002', igualEmail)] }),
        () => ({ 'ls-compradores-v1:sessao': { id: 'CMP-9001' } }), () => ({ 'ls-compradores-v1:sessao': { id: 'CMP-9002' } })],
      proprietario: [email => ({ 'ls-proprietarios-v1:cadastros': [{ id: 'PR-9001', d: { email } }, { id: 'PR-9002', d: { email: igualEmail } }] }),
        email => ({ 'ls-proprietarios-v1:sessao': { email, reg: 'PR-9001' } }),
        () => ({ 'ls-proprietarios-v1:sessao': { email: igualEmail, reg: 'PR-9002' } })],
      advogado: [email => ({ 'ls-advogados-v2:cadastros': [advogado('ADV-9001', email), advogado('ADV-9002', igualEmail)] }),
        email => ({ 'ls-advogados-v2:sessao': { email, reg: 'ADV-9001' } }), () => ({ 'ls-advogados-v2:sessao': { email: igualEmail, reg: 'ADV-9002' } })]
    };
    for (const [nome, [cadastros, sessaoA, sessaoB]] of Object.entries(casos)) {
      let guardado = {};
      // A mesma pessoa sem e-mail (só o comprador entra assim), com e-mail e depois com o e-mail trocado.
      const emails = [...(nome === 'comprador' ? [''] : []), igualEmail, 'novo@example.invalid'];
      for (const [i, email] of emails.entries()) {
        const a = await abrir(t, { ...guardado, ...cadastros(email), ...sessaoA(email) });
        if (!i) {
          a.api.aceitarTermo(true);
          criar(a.api, lado, { quem: 'Segredo da A', valor: '777', venc: '12/01/2027' });
          a.api.guardarRascunhoBanco({ titular: 'Segredo da A' });
        }
        assert.match(a.tela(lado + '/periodo/hoje').textContent, /Segredo da A/, nome + ' ' + email);
        assert.equal(a.api.termoAceito(), true, nome);
        assert.equal(a.api.rascunhoBanco()?.dados.titular, 'Segredo da A', nome);
        assert.equal(a.api.entregarAvisos(), 0, nome + ': avisos já entregues');
        assert.doesNotMatch(Object.keys(contasDe(a)).join(), /@/, nome + ': nada guardado por e-mail');
        guardado = a.guardado();
        const b = await abrir(t, { ...guardado, ...sessaoB() }, lado + '/periodo/hoje');
        assert.match(b.app().textContent, /Exemplo A/, nome);
        assert.doesNotMatch(b.app().textContent, /Segredo da A/, nome + ': a pessoa com o mesmo e-mail');
        assert.equal(b.api.termoAceito(), false, nome);
        assert.equal(b.api.rascunhoBanco(), null, nome);
      }
    }
  });
}

test('C · base antiga guardada por e-mail é ignorada; conta em preenchimento usa o código que nasceu com ela', async t => {
  const velha = await abrir(t);
  criar(velha.api, 'pagar', { quem: 'Segredo antigo', venc: '12/01/2027' });
  const [[, base]] = Object.entries(contasDe(velha)).filter(([k]) => k.includes(':dono:'));
  const antigas = { 'ls-contas-v1:dono:advogados:ana@example.invalid': base, 'ls-contas-v1:dono:compradores:caio@example.invalid': base };
  const ana = await abrir(t, { ...ANA, ...antigas }, 'pagar/periodo/hoje');
  assert.doesNotMatch(ana.app().textContent, /Segredo antigo/);
  assert.equal(ana.guardado()['ls-contas-v1:dono:advogados:ana@example.invalid'], base, 'a base antiga fica como estava');
  // Conta criada e cadastro ainda não enviado: o código já existe e continua o mesmo no envio.
  const novata = { 'ls-advogados-v2:contas': { 'nova@example.invalid': {} }, 'ls-advogados-v2:sessao': { email: 'nova@example.invalid' },
    'ls-advogados-v2:cadastros': [], 'ls-advogados-v2:preenchendo': [{ id: 'ADV-9050', email: 'nova@example.invalid', criadoEm: 1 }] };
  const antes = await abrir(t, novata);
  criar(antes.api, 'pagar', { quem: 'Conta da novata', venc: '12/01/2027' });
  const enviada = await abrir(t, { ...antes.guardado(), 'ls-advogados-v2:preenchendo': [], 'ls-advogados-v2:sessao': { email: 'nova@example.invalid', reg: 'ADV-9050' },
    'ls-advogados-v2:cadastros': [{ id: 'ADV-9050', d: { nome: 'Nova Exemplo', email: 'nova@example.invalid' } }] }, 'pagar/periodo/hoje');
  assert.match(enviada.app().textContent, /Conta da novata/);
  // Sem código nenhum, nada abre e nada é gravado.
  const semCodigo = await abrir(t, { ...novata, 'ls-advogados-v2:preenchendo': [] });
  trancada(semCodigo, 'pagar', 'sem código');
  igual(contasDe(semCodigo), {});
});

test('C · os 13 perfis guardam as contas pelo código do cadastro, nunca pelo e-mail', async t => {
  const { w } = await abrir(t);
  const chaves = {};
  for (const m of w.LS.modulos.lista) {
    const x = await abrir(t, { [m.ns + ':cadastros']: [{ id: 'COD-9001', d: { nome: 'Pessoa', email: 'p@example.invalid' } }],
      [m.ns + ':sessao']: { email: 'p@example.invalid', reg: 'COD-9001' } });
    chaves[m.codigo] = x.api.dono().chave;
  }
  assert.equal(Object.keys(chaves).length, 10);
  for (const [papel, chave] of Object.entries(chaves)) assert.equal(chave, papel + ':COD-9001');
  assert.equal((await abrir(t, COMPRADOR)).api.dono().chave, 'compradores:CPR-9001');
  assert.equal((await abrir(t, PROPRIETARIO)).api.dono().chave, 'proprietario:PR-9001');
  assert.equal((await abrir(t, ADM)).api.dono().chave, 'adm:gestor');
  // Conta do Google sem e-mail não identifica ninguém.
  assert.equal((await abrir(t, { 'ls-homepage-sessao-v2': { id: 'google', role: 'SUPERADM', nome: 'Alguém' } })).api.dono(), null);
});

test('C · comprador: trocar o e-mail com Contas aberta não tranca, e código reaproveitado não herda contas', async t => {
  const base = (criadoEm, email) => ({ 'ls-compradores-v1:sessao': { id: 'CMP-9001' },
    'ls-compradores-v1:cadastros': [{ id: 'CMP-9001', criadoEm, whatsapp: '(00) 00000-0000', d: { nome_completo: 'Caio', email } }] });
  const x = await abrir(t, base(1000, ''));
  criar(x.api, 'pagar', { quem: 'Segredo do Caio', venc: '12/01/2027' });
  x.outraAba({}, base(1000, 'caio@example.invalid'));
  assert.match(x.tela('pagar/periodo/hoje').textContent, /Segredo do Caio/);
  // Os compradores de exemplo foram reiniciados e outra pessoa recebeu o mesmo código.
  const outra = await abrir(t, { ...x.guardado(), ...base(2000, 'caio@example.invalid') }, 'pagar/periodo/hoje');
  assert.doesNotMatch(outra.app().textContent, /Segredo do Caio/);
});

test('três sessões abertas: cada área abre a própria pessoa, e quem sai não deixa a vaga para outra', async t => {
  const tres = { ...ADM, ...COMPRADOR, ...PROPRIETARIO };
  trancada(await abrir(t, tres), 'pagar', 'direto');
  const caio = await abrir(t, tres, 'pagar/periodo/mes', PAGINA, { de: AREA.compradores });
  assert.equal(caio.api.dono().papel, 'compradores');
  caio.outraAba({ 'ls-compradores-v1:sessao': 1 }, {});
  trancada(caio, 'pagar', 'saiu');
  caio.outraAba({ 'ls-proprietarios-v1:sessao': 1 }, {});
  trancada(caio, 'pagar', 'só a ADM ficou');
  let x = caio;
  for (const como of [{ f5: true }, { f5: true }, { volta: true }, {}]) {
    x = await abrir(t, x.guardado(), 'pagar/periodo/mes', PAGINA, { aba: x.daAba(), ...como });
    trancada(x, 'pagar', JSON.stringify(como));
  }
  // Entrando pela própria área, a ADM volta a ver as contas dela.
  const adm = await abrir(t, x.guardado(), 'pagar/periodo/mes', PAGINA, { aba: x.daAba(), de: AREA.adm });
  assert.equal(adm.api.dono().papel, 'adm');
  // Outra pessoa que sai em outra aba não atrapalha quem já estava confirmado.
  const ficou = await abrir(t, tres, 'pagar/periodo/mes', PAGINA, { de: AREA.adm });
  ficou.outraAba({ 'ls-compradores-v1:sessao': 1 }, {});
  assert.equal(ficou.api.dono().papel, 'adm');
  // Se ela entrar de novo, é sessão nova.
  ficou.outraAba({}, { 'ls-compradores-v1:sessao': { id: 'CPR-9001' } });
  trancada(ficou, 'pagar', 'entrou de novo');
});

test('D · na tela "Entre de novo", o Voltar fica alinhado ao cartão, como no termo e no Pix', async t => {
  const x = await abrir(t, { ...ADM, ...COMPRADOR });
  assert.ok(x.d.querySelector('[data-act="ct-ir"][data-v="home"]').closest('.ct-carta-pe'));
});

test('3 · multa recusada: nada parcial gravado, sem "Salvo", sem pagar, e o texto fica com F5', async t => {
  for (const lado of ['pagar', 'receber']) {
    const x = await abrir(t);
    x.api.aceitarTermo(true);
    const id = criar(x.api, lado, { quem: 'Conta Exemplo', valor: '10000', venc: '10/01/2027' });
    const rota = lado + '/cadastro/' + id;
    x.tela(rota);
    x.teclar('[data-ct-campo="multa"]', '200');
    const semSalvo = y => {
      assert.match(y.d.querySelector('[data-ct-erro="multa"]').textContent, /de 0 a 100/);
      assert.equal(y.d.querySelector('[data-ct-campo="multa"]').value, '200');
      assert.doesNotMatch(y.d.querySelector('[data-ct-salvo-geral]').textContent + y.d.querySelector('[data-ct-salvo="multa"]').textContent, /Salvo/);
      assert.equal(y.api.obter(lado, id).multa, null);
      assert.equal(y.api.vencidas(lado).total, 81400);
      y.d.querySelector('[data-act="ct-baixar"]').click();
      assert.equal(y.d.getElementById('modal').hidden, true, 'não abre a pergunta');
      assert.ok(y.api.baixar(lado, id, '2027-01-10').erro);
      assert.equal(y.api.paga(lado, id, '2027-01-10'), null);
    };
    semSalvo(x);
    const y = await abrir(t, x.guardado(), rota);
    semSalvo(y);
    // Corrigida, salva sozinha e libera o pagamento.
    y.teclar('[data-ct-campo="multa"]', '20');
    assert.match(y.d.querySelector('[data-ct-salvo-geral]').textContent, /Salvo/);
    assert.equal(y.api.obter(lado, id).multa, 2000);
    // Recusada de novo, volta para a que estava aceita, e não para o começo da digitação (3 ou 30).
    y.teclar('[data-ct-campo="multa"]', '300');
    assert.equal(y.api.obter(lado, id).multa, 2000);
    y.teclar('[data-ct-campo="multa"]', '5');
    y.d.querySelector('[data-act="ct-baixar"]').click();
    assert.match(y.d.getElementById('modal').textContent, /R\$ 105,00/);
    igual([...x.erros, ...y.erros], []);
  }
  // Conta nova que começa pela multa errada: a digitação também sobrevive ao F5.
  const nova = await abrir(t);
  nova.api.aceitarTermo(true);
  nova.tela('pagar/cadastro');
  nova.teclar('[data-ct-campo="multa"]', 'dois');
  const depois = await abrir(t, nova.guardado(), nova.w.location.hash.slice(2));
  assert.equal(depois.d.querySelector('[data-ct-campo="multa"]').value, 'dois');
});

test('4 · desfazer em conta cancelada avisa antes, tira o cancelamento e a conta volta a ficar em aberto', async t => {
  const { d, w, api, tela, noModal } = await abrir(t);
  api.aceitarTermo(true);
  for (const lado of ['pagar', 'receber']) {
    const id = criar(api, lado, { quem: 'Conta Exemplo', valor: '10000', recorrencia: 'mensal', venc: '12/01/2027' });
    api.baixar(lado, id, '2027-01-12');
    tela(lado + '/conta/' + id + '/2027-01-12');
    d.querySelector('[data-act="ct-desfazer"]').click();
    assert.doesNotMatch(d.getElementById('modal').textContent, /cancelada/);
    noModal('Voltar').click();
    api.cancelar(lado, id);
    tela(lado + '/conta/' + id + '/2027-01-12');
    d.querySelector('[data-act="ct-desfazer"]').click();
    assert.match(d.getElementById('modal').textContent, /Esta conta foi cancelada\..*volta para as listas em aberto/);
    noModal('Desfazer').click();
    w.LS.render();
    assert.doesNotMatch(d.getElementById('app').textContent, /NÃO ENCONTRADA/);
    assert.equal(d.querySelector('[data-ct-campo="quem"]').value, 'Conta Exemplo');
    igual([api.cancelada(lado, id), api.periodo(lado, 'hoje').qtd, api.anual(lado, '2027').qtd], [false, 3, 0]);
  }
});

test('5 · endereço do cadastro com a data já paga abre a conta com a tarja', async t => {
  const { d, w, api, tela } = await abrir(t);
  api.aceitarTermo(true);
  for (const [lado, tarja] of [['pagar', /PAGO COM SUCESSO/], ['receber', /RECEBIDO COM SUCESSO/]]) {
    const item = api.vencidas(lado).itens[0];
    api.baixar(lado, item.id, item.venc);
    for (const rota of ['/cadastro/' + item.id + '/' + item.venc, '/cadastro/' + item.id]) {
      const texto = tela(lado + rota).textContent;
      assert.match(texto, tarja, rota);
      assert.doesNotMatch(texto, /em atraso/, rota);
      assert.equal(d.querySelector('[data-act="ct-baixar"]'), null);
      assert.equal(w.location.hash, '#/' + lado + '/conta/' + item.id + '/' + item.venc);
    }
  }
  // Conta que se repete: o mês pago abre a tarja e o próximo continua em aberto.
  const id = criar(api, 'pagar', { valor: '10000', recorrencia: 'mensal', venc: '12/12/2026' });
  api.baixar('pagar', id, '2026-12-12');
  assert.match(tela('pagar/cadastro/' + id + '/2026-12-12').textContent, /PAGO COM SUCESSO/);
  assert.match(tela('pagar/cadastro/' + id + '/2027-01-12').textContent, /Vencimento aberto: 12\/01\/2027/);
});

test('6 · clique duplo em Salvar cria uma conta bancária só; formulário vazio não salva', async t => {
  const { d, api, tela, digitar } = await abrir(t);
  const salvar = () => d.querySelector('[data-act="ct-banco-salvar"]').click();
  tela('pagar/bancos');
  salvar();
  assert.equal(api.bancos().length, 3);
  assert.ok(api.salvarBanco({ titular: '  ' }).erro);
  digitar('[data-ct-banco="banco"]', 'Banco Exemplo 7');
  salvar();
  salvar();
  assert.equal(api.bancos().length, 4);
  assert.equal(api.bancoSelecionado().banco, 'Banco Exemplo 7');
  assert.equal(d.getElementById('toast').textContent, 'Conta bancária salva.');
});

test('7 e 8 · data, link, multa e Pix errados: contorno vermelho, sem "Salvo", e o erro continua com F5', async t => {
  const x = await abrir(t);
  x.api.aceitarTermo(true);
  x.tela('pagar/cadastro');
  x.digitar('[data-ct-campo="quem"]', 'Fornecedor Exemplo Z');
  x.digitar('[data-ct-campo="venc"]', '31/02/2027');
  x.digitar('[data-ct-campo="link1"]', 'javascript:1');
  x.digitar('[data-ct-campo="multa"]', 'dois');
  const caixa = (y, campo) => y.d.querySelector('[data-ct-erro="' + campo + '"]').closest('.campo');
  const conferir = y => {
    for (const campo of ['venc', 'link1', 'multa']) {
      assert.ok(caixa(y, campo).classList.contains('tem-erro'), campo);
      assert.ok(caixa(y, campo).contains(y.d.querySelector('[data-ct-campo="' + campo + '"]')), campo);
      assert.equal(y.d.querySelector('[data-ct-campo="' + campo + '"]').getAttribute('aria-invalid'), 'true');
    }
    assert.match(y.d.querySelector('[data-ct-erro="venc"]').textContent, /não existe/);
    assert.match(y.d.querySelector('[data-ct-erro="link1"]').textContent, /https/);
    assert.equal(caixa(y, 'link0').classList.contains('tem-erro'), false, 'o outro link não fica vermelho');
    assert.doesNotMatch(y.d.querySelector('[data-ct-salvo-geral]').textContent, /Salvo/);
  };
  conferir(x);
  const y = await abrir(t, x.guardado(), x.w.location.hash.slice(2));
  conferir(y);
  y.digitar('[data-ct-campo="venc"]', '28/02/2027');
  assert.equal(caixa(y, 'venc').classList.contains('tem-erro'), false);
  assert.doesNotMatch(y.d.querySelector('[data-ct-salvo-geral]').textContent, /Salvo/, 'ainda há outros campos errados');
  y.digitar('[data-ct-campo="link1"]', 'exemplo.example.invalid');
  y.digitar('[data-ct-campo="multa"]', '2');
  assert.match(y.d.querySelector('[data-ct-salvo-geral]').textContent, /Salvo/);
  assert.equal(y.d.querySelectorAll('.tem-erro').length, 0);
  // Chave Pix: o erro aparece no campo e sai ao digitar (13).
  y.tela('pagar/bancos');
  y.digitar('[data-ct-banco="pix"]', 'abc');
  y.d.querySelector('[data-act="ct-banco-salvar"]').click();
  assert.ok(caixa(y, 'pix').classList.contains('tem-erro'));
  y.digitar('[data-ct-banco="pix"]', 'teste9@example.invalid');
  assert.equal(caixa(y, 'pix').classList.contains('tem-erro'), false);
  assert.equal(y.d.querySelector('[data-ct-erro="pix"]').textContent, '');
});

test('9 · Preencher completa só o que falta, no cadastro e na conta bancária', async t => {
  const { d, w, api, tela, digitar } = await abrir(t);
  api.aceitarTermo(true);
  for (const lado of ['pagar', 'receber']) {
    tela(lado + '/cadastro');
    digitar('[data-ct-campo="quem"]', 'Texto Meu');
    digitar('[data-ct-campo="valor"]', '5000');
    digitar('[data-ct-campo="multa"]', '7');
    w.LS.app.preencher();
    w.LS.render();
    const c = api.obter(lado, w.location.hash.split('/')[3]);
    igual([c.quem, c.valor, c.multa, c.recorrencia, c.venc, c.obs], ['Texto Meu', 5000, 700, 'mensal', '2027-01-12', 'Conta de teste']);
    assert.ok(c.referencia);
  }
  tela('receber/cadastro');
  d.querySelector('[data-ct-campo="refTipo"][value="comissoes"]').click();
  digitar('[data-ct-campo="multa"]', 'dois');
  w.LS.app.preencher();
  w.LS.render();
  const c = api.obter('receber', w.location.hash.split('/')[3]);
  igual([c.refTipo, c.referencia, c.multaTxt], ['comissoes', '', 'dois']);
  tela('pagar/bancos');
  digitar('[data-ct-banco="titular"]', 'Titular Meu');
  w.LS.app.preencher();
  igual(['titular', 'banco', 'pix'].map(k => d.querySelector('[data-ct-banco="' + k + '"]').value), ['Titular Meu', 'Banco Exemplo 4', 'teste4@example.invalid']);
});

test('10 · o valor pode ser apagado e fica vazio', async t => {
  const { d, w, api, tela, teclar } = await abrir(t);
  api.aceitarTermo(true);
  tela('pagar/cadastro');
  const el = teclar('[data-ct-campo="valor"]', '105');
  assert.equal(el.value, 'R$ 1,05');
  for (let i = 0; i < 3; i++) {
    el.value = el.value.slice(0, -1);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
  }
  assert.equal(el.value, '');
  assert.ok(el.classList.contains('vazio'));
  assert.equal(api.obter('pagar', d.querySelector('[data-ct-form]').dataset.id).valor, null);
});

test('13 · rascunho da conta bancária volta com F5, só para quem digitou, e sai ao salvar', async t => {
  const a = await abrir(t);
  a.tela('pagar/bancos');
  a.digitar('[data-ct-banco="titular"]', 'Rascunho da Ana');
  const f5 = await abrir(t, a.guardado(), 'pagar/bancos', PAGINA, { f5: true, aba: a.daAba() });
  assert.equal(f5.d.querySelector('[data-ct-banco="titular"]').value, 'Rascunho da Ana');
  const bia = await abrir(t, { ...a.guardado(), ...BIA }, 'pagar/bancos');
  assert.equal(bia.d.querySelector('[data-ct-banco="titular"]').value, '');
  f5.d.querySelector('[data-act="ct-banco-salvar"]').click();
  assert.equal(f5.api.bancoSelecionado().titular, 'Rascunho da Ana');
  const depois = await abrir(t, f5.guardado(), 'pagar/bancos');
  assert.equal(depois.d.querySelector('[data-ct-banco="titular"]').value, '');
  // Correção em andamento: com F5, continua corrigindo a mesma conta.
  depois.d.querySelector('[data-act="ct-banco-corrigir"]').click();
  depois.digitar('[data-ct-banco="agencia"]', '0777');
  const outra = await abrir(t, depois.guardado(), 'pagar/bancos');
  assert.match(outra.app().textContent, /Corrigir conta bancária/);
  outra.d.querySelector('[data-act="ct-banco-salvar"]').click();
  igual([outra.api.bancos().length, outra.api.bancoSelecionado().agencia], [4, '0777']);
});

test('14 · anexar ou tirar documento mantém o texto e o erro da multa', async t => {
  const { d, w, api, tela, digitar, noModal } = await abrir(t);
  api.aceitarTermo(true);
  tela('pagar/cadastro');
  digitar('[data-ct-campo="multa"]', 'dois');
  let anexo;
  w.LS.campos.anexar = x => { anexo = x; };
  w.LS.campos.persistirArquivo = async () => 'ref-teste';
  const conferir = nome => {
    assert.match(d.querySelector('.ct-doc').textContent, nome);
    assert.equal(d.querySelector('[data-ct-campo="multa"]').value, 'dois');
    assert.match(d.querySelector('[data-ct-erro="multa"]').textContent, /só o número/);
    assert.doesNotMatch(d.querySelector('[data-ct-salvo-geral]').textContent, /Salvo/);
  };
  d.querySelector('[data-act="ct-doc-anexar"]').click();
  anexo.fn({ name: 'conta.pdf' }, d.body);
  await new Promise(r => setTimeout(r, 0));
  conferir(/conta\.pdf/);
  d.querySelector('[data-act="ct-doc-tirar"]').click();
  noModal('Tirar').click();
  conferir(/Nenhum arquivo/);
});

test('15 · digitar e apagar não deixa conta vazia na lista', async t => {
  const { d, api, tela, digitar } = await abrir(t);
  api.aceitarTermo(true);
  for (const lado of ['pagar', 'receber']) {
    tela(lado + '/cadastro');
    digitar('[data-ct-campo="quem"]', 'x');
    assert.equal(api.semData(lado).length, 1);
    digitar('[data-ct-campo="quem"]', '');
    assert.equal(api.semData(lado).length, 0);
    d.querySelector('[data-act="ct-baixar"]').click();
    assert.equal(d.getElementById('modal').hidden, true);
    assert.doesNotMatch(tela(lado + '/periodo/mes').textContent, /Não informado|sem data de vencimento/);
  }
});

test('16 · Reiniciar não repete as mensagens já entregues', async t => {
  // O banco de Mensagens ADM guarda o texto cadastrado: aqui contam só as mensagens entregues.
  const contar = x => (JSON.stringify({ ...x.guardado(), lovesale_previa_msgadm_dados_v1: '' }).match(/NÃO PAGUE MULTAS/g) || []).length;
  const a = await abrir(t);
  assert.equal(contar(a), 1);
  a.w.LS.app.reiniciar();
  const b = await abrir(t, a.guardado());
  assert.equal(contar(b), 1);
  assert.equal(b.api.termoAceito(), false, 'o resto volta aos exemplos');
});

test('mensagem de 3 anos é entregue uma vez, com a referência da conta', async t => {
  const { api, guardado } = await abrir(t);
  criar(api, 'pagar', { referencia: 'Conta Antiga', recorrencia: 'mensal', venc: '10/01/2024' });
  assert.equal(api.entregarAvisos(), 1);
  assert.equal(api.entregarAvisos(), 0);
  const texto = JSON.stringify(guardado());
  assert.match(texto, /CONTA COM 3 ANOS NO SISTEMA/);
  assert.match(texto, /Conta: Conta Antiga/);
});

test('cancelar pela tela pede confirmação', async t => {
  const { d, api, tela, noModal } = await abrir(t);
  api.aceitarTermo(true);
  const item = api.periodo('receber', 'hoje').itens[0];
  tela('receber/cadastro/' + item.id + '/' + item.venc);
  d.querySelector('[data-act="ct-cancelar"]').click();
  noModal('Voltar').click();
  assert.equal(api.periodo('receber', 'hoje').qtd, 2);
  d.querySelector('[data-act="ct-cancelar"]').click();
  noModal('Sim, cancelar conta').click();
  assert.equal(api.periodo('receber', 'hoje').qtd, 1);
});

test('nas listas só "Abrir" é azul e vem primeiro; Voltar é branco à esquerda e confirmar fica à direita', async t => {
  const { d, api, tela } = await abrir(t);
  api.aceitarTermo(true);
  tela('pagar/periodo/mes');
  for (const linha of d.querySelectorAll('.ct-tab tbody tr')) {
    igual([...linha.querySelectorAll('button')].map(b => b.textContent.trim().replace(/^\W+/, '')), ['Abrir']);
    assert.ok(linha.firstElementChild.querySelector('.gb.prim'));
  }
  tela('pagar/cadastro');
  igual([...d.querySelectorAll('.ct-rodape button')].map(b => [b.textContent, b.className]),
    [['Voltar', 'btn contorno'], ['Cancelar conta a pagar?', 'btn verm-cont'], ['Pagar', 'btn azul']]);
});

test('avisos: chegam uma única vez em Minhas Mensagens de quem tem código', async t => {
  const { w, api } = await abrir(t);
  assert.equal(api.entregarAvisos(), 0, 'já entregues ao abrir a página');
  const guardadas = JSON.stringify(Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)])));
  assert.match(guardadas, /app\/dashboard\/contas\/index\.html#\/pagar\/periodo\/hoje/);
  assert.match(guardadas, /app\/dashboard\/contas\/index\.html#\/receber\/periodo\/hoje/);
});

test('mensagem do Pix leva o titular e copia a mensagem toda', async t => {
  const { w, d, api, tela } = await abrir(t);
  let copiado = '';
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async x => { copiado = x; } } });
  const b = api.bancoSelecionado();
  assert.match(tela('pagar/pix/' + b.id).textContent, /Titular: Usuário Exemplo A/);
  d.querySelector('[data-act="ct-pix-copiar"]').click();
  await new Promise(r => setTimeout(r, 0));
  assert.match(copiado, /Titular: Usuário Exemplo A[\s\S]*Chave Pix: teste1@example\.invalid[\s\S]*Att: Ana Exemplo/);
});

test('todo botão do módulo tem texto de balão', async t => {
  const { w, d, api, tela } = await abrir(t);
  const textos = require('../lib/baloes-textos.js').areas.contas.textos;
  const conferir = rota => {
    tela(rota);
    for (const b of d.querySelectorAll('#app [data-act^="ct-"]')) assert.ok(textos[w.LS.baloes.chave(b)], rota + ': ' + w.LS.baloes.chave(b));
  };
  conferir('pagar/cadastro');
  api.aceitarTermo(true);
  const item = api.periodo('pagar', 'hoje').itens[0];
  api.baixar('pagar', item.id, item.venc);
  const aberta = api.periodo('receber', 'hoje').itens[0].id;
  ['', 'pagar/cadastro', 'receber/cadastro/' + aberta, 'pagar/periodo/mes', 'receber/vencidas', 'receber/anual', 'pagar/anual/2026/01', 'pagar/bancos',
    'pagar/pix/' + api.bancos()[0].id, 'pagar/avisos', 'pagar/conta/' + item.id + '/' + item.venc].forEach(conferir);
});

test('entrada: cartão CONTAS na área de trabalho e no setor Financeiro da ADM; Voltar leva para a área certa', async t => {
  const area = await abrir(t, ANA, 'area', 'app/dashboard/advogados/index.html');
  const cartoes = [...area.d.querySelectorAll('.area-grade.rotina .area-card')];
  const contas = cartoes.find(x => x.querySelector('strong').textContent === 'CONTAS');
  assert.match(contas.href, /\/app\/dashboard\/contas\/index\.html$/);
  assert.ok(!cartoes.some(x => /Contas a pagar/.test(x.textContent)));
  const adm = await abrir(t, ADM, 'setor/financeiro', 'dashboard-adm/index.html');
  assert.match(adm.app().innerHTML, /data-href="\.\.\/app\/dashboard\/contas\/index\.html"/);
  assert.doesNotMatch(adm.app().textContent, /Em breve/);
  assert.match((await abrir(t, ADM)).api.dono().area, /^dashboard-adm\/index\.html#\/setor\/financeiro$/);
  assert.doesNotMatch((await abrir(t)).api.dono().area, /dashboard-adm/);
});
