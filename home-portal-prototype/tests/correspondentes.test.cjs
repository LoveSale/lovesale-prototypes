/* Correspondentes Bancários · PDF v13 (23/12/2026): 7 cadastros, mensagens, área, financiamentos, ADM e migração. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const dataHora = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;
function modulo(t, rota = '#/correspondentes/pendentes', pagina = 'dashboard-adm') {
  const dir = path.resolve(__dirname, '..', pagina);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/' + pagina + '/index.html' + rota, runScripts: 'outside-only'
  });
  dom.window.scrollTo = () => {};
  autenticarAdm(dom.window);
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  }
  return { w: dom.window, api: dom.window.ApiCorrespondentes };
}

test('cadastro de correspondentes consulta os dois CEPs e salva apenas a resposta atual', async t => {
  // Endereço residencial saiu do básico unificado (18/12/2026) e fica no cadastro 2; o da empresa fica no 3 (PDF v13).
  const { w, api } = modulo(t, '#/cadastro/dados-pessoais', 'app/dashboard/correspondentes');
  api.st.gravar('sessao', { email: 'cep@example.invalid' });
  const consultas = new Map();
  w.fetch = url => new Promise(resolve => consultas.set(url, resolve));
  const responder = async (cep, dados) => {
    consultas.get('https://viacep.com.br/ws/' + cep + '/json/')({ ok: true, json: async () => dados });
    await new Promise(resolve => setImmediate(resolve));
  };
  const campo = id => w.document.querySelector('[data-f="' + id + '"]');
  const digitar = (id, valor) => {
    const el = campo(id);
    el.value = valor;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
  };
  const dados = () => api.st.ler('rascunho').d;
  w.LS.render();

  digitar('cep', '11060');
  assert.equal(consultas.size, 0);
  digitar('cep', '11060001');
  digitar('cep', '01001000');
  digitar('logradouro', 'Rua digitada');
  await responder('01001000', { logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' });
  await responder('11060001', { logradouro: 'Rua anterior', bairro: 'Gonzaga', localidade: 'Santos', uf: 'SP' });
  assert.equal(campo('cep').value, '01001-000');
  assert.equal(campo('logradouro').value, 'Rua digitada');
  assert.equal(dados().bairro, 'Sé');
  assert.equal(dados().cidade, 'São Paulo');
  assert.equal(dados().uf, 'SP');

  w.LS.ir('cadastro/empresa');
  await new Promise(resolve => setTimeout(resolve, 20));
  w.document.querySelector('[data-f="forma_atuacao"][data-v="Trabalho em empresa de financiamento"]').click();
  digitar('empresa_cep', '11060002');
  await responder('11060002', { erro: true });
  assert.match(w.document.body.textContent, /CEP não encontrado/);
  assert.equal(campo('empresa_logradouro').value, '');
  digitar('empresa_cep', '11060002');
  await responder('11060002', { logradouro: 'Rua da empresa', bairro: 'Gonzaga', localidade: 'Santos', uf: 'SP' });
  assert.equal(campo('empresa_logradouro').value, 'Rua da empresa');
  assert.equal(dados().empresa_uf, 'SP');
  assert.equal(dados().cidade, 'São Paulo');
});

test('contatos são verificados entre módulos com e-mail e WhatsApp normalizados', t => {
  const { w, api } = modulo(t);
  const d = w.ApiAdvogados.obter('ADV-0117').d;
  const email = ' ' + d.email.toUpperCase() + ' ';
  const telefone = '+55 ' + d.celular;
  assert.ok(api.emailCadastroUsado(email));
  assert.match(api.errosContato({ email, telefone }).email, /já está cadastrado/);
  assert.match(api.errosContato({ email, telefone }).telefone, /já está cadastrado/);
  assert.match(api.acoes.enviarCadastro({ email, telefone }).erro, /já está cadastrado/);
  assert.equal(Object.keys(w.ApiAdvogados.errosContato(d, 'ADV-0117')).length, 0);
});

const semHifen = texto => texto.replace(/\u00AD/g, '').trim();
const acoesDaLinha = (w, id) => {
  const tr = [...w.document.querySelectorAll('table.gadv tbody tr')].find(x => x.querySelector('.cod')?.textContent.trim() === id);
  return { tr, botoes: [...tr.querySelectorAll('.gb')].map(b => semHifen(b.lastChild.textContent)) };
};
const abrirGrid = (w, rota) => {
  w.location.hash = '#/correspondentes/' + rota;
  w.LS.render();
};
const colunas = w => [...w.document.querySelectorAll('table.gadv th')].map(th => semHifen(th.textContent));
const avisos = (api, id, cod) => api.mensagens().filter(m => m.reg === id && m.cod === cod && m.para === 'Correspondente');

test('ADM: quatro grids com as colunas e as ações do PDF v13, sem botão de convite', t => {
  const { w } = modulo(t, '#/correspondentes');
  w.LS.render();
  assert.deepEqual([...w.document.querySelectorAll('[data-act="ir"][data-v^="correspondentes/"] span')].length, 4, 'quatro contadores clicáveis');
  assert.deepEqual(colunas(w), ['Código / Nome', 'Cidade', 'Bancos', 'Modalidades', 'Enviado em', 'Prazo 48 h', 'Situação', 'Ações']);
  assert.deepEqual([...w.document.querySelectorAll('.adv-producao b')].map(b => b.textContent),
    ['Convidado', 'Em cadastro', 'Aguardando análise', 'Pedido de correção', 'Aprovado / Ativo', 'Todos', 'Preenchendo']);
  const pendente = acoesDaLinha(w, 'COR-0004');
  assert.deepEqual(pendente.botoes, ['Ver cadastro', 'Certificado', 'SPC / Serasa', 'Aprovar', 'Pedir correção', 'Recusar', 'Zap']);
  assert.equal(pendente.tr.querySelectorAll('.gb.proxima, .gb.off').length, 0, 'sem pulso e sem cinza');
  assert.match(acoesDaLinha(w, 'COR-0007').tr.textContent, /Vencido há 7 h/);
  assert.ok(acoesDaLinha(w, 'COR-0007').tr.querySelector('.selo.s-vermelho'), 'prazo vencido em vermelho');
  assert.equal(w.document.querySelector('[data-act="cor-convidar"]'), null);

  abrirGrid(w, 'cadastrados');
  assert.deepEqual(colunas(w), ['Código / Nome', 'Cidade', 'Bancos', 'Modalidades', 'Corretores', 'Financiamentos', 'Conta bancária', 'Aprovado em', 'Ações']);
  const ativo = acoesDaLinha(w, 'COR-0001');
  assert.deepEqual(ativo.botoes, ['Ver cadastro', 'Termo aceito', 'Corretores', 'Financiamentos', 'Dados bancários', 'Zap', 'Inativar']);
  assert.match(ativo.tr.textContent, /2 assessores/);
  assert.match(acoesDaLinha(w, 'COR-0015').tr.textContent, /Não/, 'sem conta bancária');

  abrirGrid(w, 'recusados');
  assert.deepEqual(colunas(w), ['Código / Nome', 'Cidade', 'Recusado em', 'Motivo', 'Por', 'Ações']);
  assert.deepEqual(acoesDaLinha(w, 'COR-0014').botoes, ['Ver cadastro', 'Reabrir cadastro', 'Zap']);
  abrirGrid(w, 'inativos');
  assert.deepEqual(colunas(w), ['Código / Nome', 'Cidade', 'Inativado em', 'Motivo', 'Por', 'Ações']);
  assert.deepEqual(acoesDaLinha(w, 'COR-0005').botoes, ['Ver cadastro', 'Reativar', 'Zap']);
});

test('ADM: a busca acha por nome, código, CPF e cidade, e a ficha mostra os 7 cadastros', t => {
  const { w, api } = modulo(t);
  const codigos = busca => {
    w.LS.adm.estado('correspondentes').busca = busca;
    w.LS.render();
    return [...w.document.querySelectorAll('.gadv tbody .cod')].map(e => e.textContent);
  };
  const r = api.obter('COR-0004');
  for (const busca of ['juliana', 'cor-0004', r.d.cpf_cnpj]) assert.deepEqual(codigos(busca), ['COR-0004'], busca);
  assert.ok(codigos('praia grande').includes('COR-0004'));
  codigos('');
  abrirGrid(w, 'ficha/COR-0004');
  assert.equal(w.document.querySelectorAll('.fc-passo').length, 7);
  assert.ok(w.document.querySelector('[data-act="cor-doc-ok"][data-k="certificado"]'));
  assert.ok(!w.document.body.textContent.includes(r.d.numero_conta), 'a ficha não mostra a conta bancária');
});

test('popula os quatro grids com fichas completas nos 7 cadastros', t => {
  const { w, api } = modulo(t);
  const cadastros = api.lista();
  const conta = v => cadastros.filter(r => api.visao(r) === v).length;
  assert.deepEqual(['pendentes', 'cadastrados', 'recusados', 'inativos'].map(conta), [7, 4, 1, 2]);
  assert.equal(api.vitrine().length, 4);
  assert.equal(w.CorrespondentesDados.etapas.length, 7);
  for (const r of cadastros) {
    assert.match(r.d.email, /@example\.invalid$/);
    assert.match(r.d.telefone, /^\((11|13)\)/);
    const antigo = r.status === 'verificado';
    for (let i = 0; i < 7; i++) {
      const erros = Object.keys(w.ValidacaoCorrespondentes.etapa(i, r.d, doc => api.docUsado(doc, r.id)));
      assert.deepEqual(erros, antigo && i === 6 ? ['assina_termo_servicos'] : [], r.id + ' · ' + i);
    }
  }
});

test('aprovar exige o certificado conferido, ativa o cadastro com termo assinado e envia a M3 uma vez', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  assert.match(A.aprovar(id).erro, /certificado/);
  assert.match(A.aprovar('COR-0006').erro, /ainda não enviou o certificado/);
  assert.equal(A.conferirCertificado('COR-0006', { st: 'ok' }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'ok' }).ok);
  assert.equal(api.obter(id).certPor, 'Armando (ADM)');
  assert.match(api.obter(id).certEm, dataHora);
  assert.ok(A.aprovar(id).ok);
  const r = api.obter(id);
  assert.equal(r.status, 'ativo');
  assert.equal(api.visao(r), 'cadastrados');
  assert.match(r.aprovadoEm, dataHora);
  assert.ok(api.corretoresDe(r).length, 'recebe corretores fictícios das cidades em que atua');
  assert.equal(A.aprovar(id).ok, false);
  const [m, ...mais] = avisos(api, id, 'Cód. 7');
  assert.equal(mais.length, 0);
  assert.match(m.texto, /área de serviço já está liberada.*att\.\.\. Gestor Armando Ferrari Neto/s);
  assert.ok(api.vitrine().some(x => x.id === id));
});

test('cadastro antigo sem assinatura: aprovado recebe o termo e só fica ativo depois de assinar', t => {
  const { api } = modulo(t);
  const id = 'COR-0008';
  api.lista();
  api.atualizar(id, r => {
    delete r.contrato;
    delete r.d.assina_termo_servicos;
  });
  assert.equal(api.acoes.aceitarContrato(id, 'v2-prototipo').ok, false);
  assert.ok(api.acoes.aprovar(id).ok);
  assert.equal(api.obter(id).status, 'verificado');
  assert.equal(avisos(api, id, 'Cód. 8').length, 1);
  assert.equal(avisos(api, id, 'Cód. 7').length, 0);
  assert.ok(api.acoes.aceitarContrato(id, 'v2-prototipo').ok);
  assert.equal(api.obter(id).status, 'ativo');
});

test('pedido de correção mantém em Pendentes; reenvio conserva só o parecer do mesmo certificado e reinicia o prazo', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  assert.equal(A.conferirCertificado(id, { st: 'erro', motivo: ' ' }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'erro', motivo: 'O certificado expirou.' }).ok);
  const travado = api.obter(id);
  assert.equal(api.estacao(travado), 'correcao');
  assert.equal(api.visao(travado), 'pendentes');
  assert.deepEqual(Array.from(travado.correcao.etapas), [3]);
  assert.equal(travado.correcao.por, 'Armando (ADM)');
  assert.equal(avisos(api, id, 'Cód. 11').length, 1);
  assert.match(avisos(api, id, 'Cód. 11')[0].texto, /Precisamos de um ajuste.*O certificado expirou/s);
  assert.equal(A.conferirCertificado(id, { st: 'ok' }).ok, false);
  assert.equal(api.prazo(travado).corre, false);
  const corrigido = { ...travado.d, anexos: { certificado: 'nova-versao-local' } };
  assert.ok(A.reenviarCorrecao(id, corrigido).ok);
  assert.equal(api.obter(id).cert, '');
  assert.ok(api.prazo(api.obter(id)).resta > 47.9, 'novo prazo de 48 horas');
  const antiga = { arquivo: travado.d.certificado, ref: travado.d.anexos.certificado };
  assert.equal(A.conferirCertificado(id, { st: 'ok', versao: antiga }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'ok' }).ok);
  assert.ok(A.pedirCorrecao(id, [0], 'Atualize o telefone comercial.').ok);
  assert.ok(A.reenviarCorrecao(id, corrigido).ok);
  assert.equal(api.docsOk(api.obter(id)), true, 'o mesmo certificado continua conferido');
  assert.ok(A.pedirCorrecao(id, [3], 'Atualize o certificado.').ok);
  assert.ok(A.reenviarCorrecao(id, { ...corrigido, anexos: { certificado: 'outra-versao-local' } }).ok);
  assert.equal(api.obter(id).certEm, undefined);
});

test('recusar envia a M5 com o motivo e reabrir devolve para Pendentes', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  assert.equal(A.recusar(id, '  ').ok, false);
  assert.equal(A.recusar('COR-0001', 'Motivo.').ok, false, 'ativo não é recusado: é inativado');
  assert.ok(A.recusar(id, 'Credenciamento vencido.').ok);
  const r = api.obter(id);
  assert.equal(api.visao(r), 'recusados');
  assert.equal(r.recusa.por, 'Armando (ADM)');
  assert.match(r.recusa.em, dataHora);
  assert.match(avisos(api, id, 'Cód. 12')[0].texto, /não foi aprovado.*Motivo: Credenciamento vencido/s);
  assert.equal(A.reativar(id, 'Motivo.').ok, false);
  assert.ok(A.reabrir(id).ok);
  assert.equal(api.visao(api.obter(id)), 'pendentes');
  assert.ok(api.obter(id).hist.some(([, evento]) => evento.includes('Credenciamento vencido')), 'o motivo fica no histórico');
});

test('inativar exige motivo, nada é apagado e reativar devolve para Cadastrados', t => {
  const { api } = modulo(t);
  const id = 'COR-0010';
  assert.equal(api.acoes.desativar(id, '  ').ok, false);
  assert.equal(api.acoes.desativar('COR-0004', 'Motivo.').ok, false, 'pendente é recusado, não inativado');
  const motivo = 'Solicitação do titular.\nEncerrou a operação de crédito.';
  assert.ok(api.acoes.desativar(id, motivo).ok);
  const inativo = api.obter(id);
  assert.equal(api.visao(inativo), 'inativos');
  assert.equal(inativo.desativacao.motivo, motivo);
  assert.match(inativo.desativacao.em, dataHora);
  assert.equal(avisos(api, id, 'Cód. 10').length, 1);
  assert.equal(api.vitrine().some(x => x.id === id), false);
  assert.equal(api.acoes.reativar(id, ' ').ok, false);
  assert.ok(api.acoes.reativar(id, 'O titular retomou a operação.').ok);
  assert.equal(api.visao(api.obter(id)), 'cadastrados');
});

test('SPC/Serasa do correspondente: só com autorização, com resultado e histórico', t => {
  const { w, api } = modulo(t);
  const id = 'COR-0004';
  assert.equal(api.acoes.registrarSpc(id, { resultado: '' }).ok, false);
  assert.equal(api.acoes.registrarSpc(id, { resultado: 'COM_RESTRICOES' }).ok, false);
  w.LS.render();
  w.document.querySelector('[data-act="cor-spc"][data-id="' + id + '"]').click();
  assert.match(w.document.querySelector('#modal').textContent, new RegExp(api.obter(id).d.cpf_cnpj));
  assert.match(api.obter(id).hist.at(-1)[1], /dados pessoais completos/, 'abrir o CPF fica no histórico');
  assert.ok(api.acoes.registrarSpc(id, { resultado: 'SEM_RESTRICOES' }).ok);
  assert.equal(api.obter(id).spc.por, 'Armando (ADM)');
  api.atualizar(id, r => {
    r.d.aceite_consulta = false;
  });
  assert.match(api.acoes.registrarSpc(id, { resultado: 'SEM_RESTRICOES' }).erro, /não autorizou/);
});

test('sistemas dos bancos aceitam só https e financiamentos só com corretor relacionado', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0010';
  for (const link of ['http://banco.example.invalid', 'javascript:alert(1)', 'https://usuario:senha@banco.example.invalid', 'banco']) {
    assert.equal(A.salvarSistema(id, 'itau', link).ok, false, link);
  }
  assert.equal(A.salvarSistema('COR-0004', 'itau', 'https://banco.example.invalid/').ok, false, 'pendente não usa a área');
  assert.ok(A.salvarSistema(id, 'itau', 'https://banco.example.invalid/entrar').ok);
  assert.equal(api.obter(id).sistemas.itau, 'https://banco.example.invalid/entrar');
  assert.ok(A.salvarSistema(id, 'itau', '').ok);
  assert.equal(api.obter(id).sistemas.itau, '');

  assert.equal(A.salvarFinanciamento(id, { imovel: 'IM-2101' }).ok, false);
  assert.equal(A.salvarFinanciamento(id, { corretor: 'CRT-0001' }).ok, false);
  assert.equal(A.salvarFinanciamento(id, { corretor: 'CRT-0002', imovel: 'IM-2101' }).ok, false, 'corretor de outro correspondente');
  const ret = A.salvarFinanciamento(id, { corretor: 'CRT-0001', imovel: 'IM-2101', observacoes: 'Teste.' });
  assert.equal(ret.codigo, 'FIN-0003', 'código segue a sequência da rede');
  assert.equal(api.financiamentosDe(api.obter(id))[0].imovel.cidade, 'Santos');
});

test('usuário: 7 cadastros com Preencher, mensagem da conta, termo aceito, conta incompleta, resumo e mensagem M2', async t => {
  const { w, api } = modulo(t, '#/criar-conta', 'app/dashboard/correspondentes');
  const $ = s => w.document.querySelector(s);
  const pausa = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
  w.HTMLElement.prototype.scrollIntoView = () => {};
  await pausa(20);
  w.LS.app.preencher();
  $('[data-act="aceitar-convite"]').click();
  for (let i = 0; i < 100 && !/^cadastro\//.test(w.LS.rota()); i++) await pausa(20);
  const D = w.CorrespondentesDados;
  const etapas = [];
  for (let volta = 0; volta < 12 && w.LS.rota() !== 'resumo'; volta++) {
    await pausa(5);
    if ($('.mensagem-cadastro, .cor-pagina, .cor-carta')) {
      const botao = $('[data-act="conta-agora"]') || $('[data-act="lsm-fechar"], [data-act="cor-continuar"]');
      if (botao.dataset.act === 'conta-agora') {
        assert.match($('.mensagem-cadastro').textContent, /CADASTRO DA CONTA BANCÁRIA.*Att: Equipe Love Sale/s);
        assert.equal(w.document.querySelectorAll('.lsm-carta-btn').length, 1, 'só o botão Continuar');
      }
      botao.click();
      continue;
    }
    etapas.push(w.LS.rota().split('/')[1]);
    if (w.LS.rota() === 'cadastro/banco-e-pix') {
      $('[data-f="cadastrar_conta"][data-v="Não"]').click();
      assert.equal($('[data-f="banco"]'), null, 'Não: sem os dados da conta');
      $('[data-f="cadastrar_conta"][data-v="Sim"]').click();
      assert.ok($('[data-f="agencia"]'), 'Sim: abre os dados da conta');
      $('[data-act="cor-ver-termo"]').click();
      assert.match(w.document.body.textContent, /Termo de prestação de serviços/);
      w.LS.fecharModal();
      $('[data-act="avancar"]').click();
      assert.match($('#app').textContent, /Aceite os termos de prestação de serviços\./);
      $('[data-cor-aceite]').click();
      assert.equal($('[data-cor-aceite]').checked, true);
      for (const id of ['aceite_consulta', 'declaracao_veracidade']) $('[data-f="' + id + '"]').click();
    } else w.LS.app.preencher();
    $('[data-act="avancar"]').click();
    await pausa(10);
    assert.equal(w.document.querySelectorAll('.tem-erro').length, 0, w.LS.rota());
  }
  assert.deepEqual([...new Set(etapas)], Array.from(D.etapas, e => e.slug));
  assert.equal(w.LS.rota(), 'resumo');
  w.LS.app.preencher();
  $('[data-act="enviar-cadastro"]').click();
  await pausa(20);
  assert.match($('.mensagem-cadastro').textContent, /PARABÉNS! 100% DO SEU CADASTRO FOI CONCLUÍDO.*48 horas no máximo.*Gestor Armando Ferrari Neto.*IR PARA A MINHA ÁREA/s);
  const r = api.obter(api.st.ler('sessao').reg);
  assert.equal(r.status, 'concluido');
  assert.equal(r.fin, 'incompleta', 'Sim sem os dados: segue e fica para completar');
  assert.ok(r.contrato.em, 'termo aceito vale como contrato');
  $('.mensagem-cadastro .lsm-carta-btn').click();
  await pausa(10);
  assert.ok($('.area-trabalho-pessoal'));
  $('[data-act="ir"][data-v="conta-bancaria"]').click();
  await pausa(20);
  const agencia = $('[data-f="agencia"]');
  agencia.value = '0451';
  agencia.dispatchEvent(new w.Event('input', { bubbles: true }));
  $('[data-act="conta-salvar"]').click();
  await pausa(20);
  assert.equal(api.obter(r.id).d.agencia, '0451');
  assert.equal(api.obter(r.id).fin, 'incompleta');
  w.LS.ir('conta-bancaria');
  await pausa(20);
  w.LS.app.preencher();
  $('[data-act="conta-salvar"]').click();
  await pausa(20);
  assert.equal(api.obter(r.id).fin, 'conferir', 'conta completa segue para o financeiro');
  assert.equal(api.acoes.completarConta(r.id, {}).ok, false);
});

test('Preencher mantém os assessores digitados e troca só o CPF repetido ou o que falta', async t => {
  const { w, api } = modulo(t, '#/cadastro/credenciamento', 'app/dashboard/correspondentes');
  const $ = s => w.document.querySelector(s);
  w.HTMLElement.prototype.scrollIntoView = () => {};
  api.st.gravar('sessao', { email: 'assessores@example.invalid' });
  w.LS.ir('cadastro/credenciamento');
  await new Promise(resolve => setTimeout(resolve, 20));
  const digitar = (campo, i, valor) => {
    const el = $('[data-cor-ass="' + campo + '"][data-i="' + i + '"]');
    el.value = valor;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
  };
  const valores = () => [...w.document.querySelectorAll('[data-cor-ass]')].map(el => el.value);
  const cpf = w.LS.mascara('cpf', w.LS.cpfTeste(987660001));
  const pessoas = [['Ana Souza', cpf, '(13) 90000-1111', 'ana@example.invalid'], ['Bruno Lima', cpf, '(13) 90000-2222', 'bruno@example.invalid']];
  $('[data-f="equipe"][data-v="Tenho assistentes"]').click();
  $('[data-act="cor-ass-add"]').click();
  pessoas.forEach((p, i) => ['nome', 'cpf', 'zap', 'email'].forEach((campo, k) => digitar(campo, i, p[k])));
  $('[data-act="avancar"]').click();
  assert.match($('#app').textContent, /Há dois assessores com o mesmo CPF/);

  w.LS.app.preencher();
  const depois = valores();
  assert.equal(depois.length, 8, 'os dois assessores continuam na lista');
  assert.deepEqual(depois.slice(0, 4), pessoas[0]);
  assert.deepEqual(depois.filter((_, k) => k > 3 && k !== 5), [pessoas[1][0], pessoas[1][2], pessoas[1][3]]);
  assert.notEqual(depois[5], cpf);
  assert.ok(w.LS.valido.cpf(depois[5]));

  $('[data-act="cor-ass-add"]').click();
  digitar('nome', 2, 'Carla Dias');
  w.LS.app.preencher();
  const tres = valores();
  assert.deepEqual(tres.slice(0, 8), depois, 'quem já estava certo não muda');
  assert.equal(tres[8], 'Carla Dias');
  assert.equal(new Set([tres[1], tres[5], tres[9]]).size, 3);
  $('[data-act="avancar"]').click();
  assert.doesNotMatch($('#app').textContent, /mesmo CPF|Assessor \d: informe/);
});

test('usuário: assessores em blocos, conta com o documento do cadastro e aceite refeito se os dados mudam', t => {
  const { w } = modulo(t, '#/cadastro/credenciamento', 'app/dashboard/correspondentes');
  const V = w.ValidacaoCorrespondentes;
  const D = w.CorrespondentesDados;
  const d = JSON.parse(JSON.stringify(w.ApiCorrespondentes.obter('COR-0001').d));
  const erros = (i, extra) => V.etapa(i, { ...d, ...extra }, () => false);
  assert.deepEqual(Object.keys(erros(3, {})), []);
  assert.match(erros(3, { assessores: [] }).assessores, /Assessor 1: informe nome e sobrenome/);
  assert.match(erros(3, { assessores: [d.assessores[0], d.assessores[0]] }).assessores, /mesmo CPF/);
  assert.match(erros(6, { nome_completo: 'Outro Nome Qualquer' }).assina_termo_servicos, /aceite o termo de novo/);
  assert.deepEqual(Object.keys(erros(6, { banco: '', agencia: '', numero_conta: '', tipo_conta: '', favorecido_nome: '', chave_pix: '' })), [], 'Sim sem os dados da conta: pode seguir');
  assert.deepEqual(Object.keys(erros(6, { cadastrar_conta: 'Não', banco: '', chave_pix: '' })), []);
  const pj = { ...d, tipo_pessoa: 'Pessoa jurídica (CNPJ)', cnpj: '11.222.333/0001-81' };
  assert.equal(D.documento(pj), pj.cnpj);
  assert.ok(erros(1, { tipo_pessoa: pj.tipo_pessoa, cnpj: '' }).cnpj);
  const html = w.CorrespondentesTermos.contrato(pj, 'COR-0001');
  assert.match(html, /11\.222\.333\/0001-81/);
});

test('usuário ativo: corretores, financiamentos, sistemas dos bancos e mensagem da aprovação uma vez', async t => {
  const { w, api } = modulo(t, '#/area', 'app/dashboard/correspondentes');
  const $ = s => w.document.querySelector(s);
  const pausa = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const id = 'COR-0008';
  assert.ok(api.acoes.aprovar(id).ok);
  api.st.gravar('sessao', { email: api.obter(id).d.email, reg: id });
  w.LS.render();
  await pausa();
  assert.match($('.mensagem-cadastro').textContent, /CADASTRO APROVADO.*ABRIR MINHA ÁREA DE SERVIÇO/s);
  $('.mensagem-cadastro .lsm-carta-btn').click();
  await pausa();
  const titulos = [...w.document.querySelectorAll('.area-card strong')].map(e => e.textContent);
  for (const nome of ['Meus corretores', 'Meus financiamentos', 'Consultas de SPC', 'Quero indicar mais corretores', 'Minhas indicações', 'Simular Caixa', 'Caixa 1', 'Caixa 2', 'Itaú', 'Bradesco', 'Santander']) {
    assert.ok(titulos.includes(nome), nome);
  }
  assert.match($('a[href*="siopiweb"]').rel, /noopener/);
  w.LS.render();
  await pausa();
  assert.equal($('.mensagem-cadastro'), null, 'a mensagem não se repete');

  api.st.gravar('sessao', { email: api.obter('COR-0001').d.email, reg: 'COR-0001' });
  w.LS.ir('meus-financiamentos/novo');
  await pausa();
  assert.equal($('textarea[data-fin="observacoes"]').rows, 10);
  $('[data-act="fin-salvar"]').click();
  assert.match($('.form > .erro').textContent, /Selecione o corretor/);
  for (const v of ['CRT-0001', 'IM-2101']) {
    const radio = $('input[type="radio"][value="' + v + '"]');
    radio.checked = true;
    radio.dispatchEvent(new w.Event('input', { bubbles: true }));
  }
  $('[data-act="fin-salvar"]').click();
  await pausa();
  assert.equal(w.LS.rota(), 'meus-financiamentos');
  assert.match($('.gadv tbody').textContent, /FIN-0003.*Mariana Alves Ribeiro.*IM-2101/s);
});

test('migra o cadastro de 4 etapas para os 7 cadastros sem perder andamento nem repetir IDs', t => {
  const { w, api } = modulo(t);
  const antigo = JSON.parse(JSON.stringify(api.obter('COR-0003')));
  Object.assign(antigo.d, { forma_atuacao: 'Autônomo com CNPJ', cnpj_empresa: '11.222.333/0001-81', equipe: 'Sozinho(a)', faixa_valor: 'R$ 350 mil a R$ 1,5 mi' });
  for (const campo of ['assina_termo_servicos', 'cadastrar_conta']) delete antigo.d[campo];
  for (const campo of ['enviadoEm', 'contrato', 'demonstracao']) delete antigo[campo];
  antigo.correcao.etapas = [1];
  const outro = { ...JSON.parse(JSON.stringify(antigo)), id: 'COR-0006', cert: 'ok', correcao: { ...antigo.correcao, etapas: [2, 3] } };
  outro.d.certificado = 'certificado.pdf';
  outro.d.email = 'outro@example.invalid';
  api.gravarLista([antigo, outro]);
  api.st.gravar('semente-linha-producao', 3);
  const lista = api.lista();
  assert.equal(new Set(lista.map(r => r.id)).size, lista.length);
  const r = api.obter('COR-0003');
  assert.equal(r.d.forma_atuacao, 'Sou autônomo em home office');
  assert.equal(w.CorrespondentesDados.documento(r.d), '11.222.333/0001-81');
  assert.equal(r.d.equipe, 'Trabalho sozinho(a)');
  assert.deepEqual(Array.from(r.d.faixa_valor), ['R$ 350 mil a R$ 1,5 milhão']);
  assert.equal(r.d.cadastrar_conta, 'Sim');
  assert.deepEqual(Array.from(r.correcao.etapas), [3], 'sem certificado: volta só ao cadastro 4');
  assert.deepEqual(Array.from(api.obter('COR-0006').correcao.etapas), [5, 6]);
  assert.ok(r.enviadoEm > 0);
  assert.deepEqual(api.lista(), lista, 'migra uma vez só');
});

test('faixas de valor em lista e sem Home equity: cadastros da versão anterior são ajustados', t => {
  const { w, api } = modulo(t);
  const registros = JSON.parse(JSON.stringify(api.lista()));
  Object.assign(registros[0].d, { faixa_valor: 'Até R$ 350 mil', produtos: ['Consórcio', 'Home equity'] });
  api.gravarLista(registros);
  api.st.gravar('semente-linha-producao', 4);
  const r = api.lista()[0];
  assert.deepEqual(Array.from(r.d.faixa_valor), ['Até R$ 350 mil']);
  assert.deepEqual(Array.from(r.d.produtos), ['Consórcio']);
  assert.deepEqual(Array.from(api.normalizar({ faixa_valor: 'Qualquer valor' }).faixa_valor), Array.from(w.CorrespondentesDados.FAIXAS));
  assert.ok(api.vitrine().every(c => typeof c.faixa === 'string'));
});

test('comprovante bancário é conferido na fila e enviado uma única vez ao financeiro', t => {
  const { w, api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  api.atualizar(id, r => {
    r.d.comprovante_bancario = 'comprovante.pdf';
    r.d.anexos.comprovante_bancario = 'ref-teste';
  });
  assert.ok(A.conferirCertificado(id, { st: 'ok' }).ok);
  assert.equal(api.docsOk(api.obter(id)), false, 'o comprovante ainda falta');
  assert.equal(A.enviarComprovante(id).ok, false);
  assert.equal(A.conferirDocumentos(id, { comprovante_bancario: { st: 'ok', disponivel: false } }).ok, false);
  assert.ok(A.conferirDocumentos(id, { comprovante_bancario: { st: 'ok' } }).ok);
  assert.equal(api.docsOk(api.obter(id)), true);
  assert.ok(A.enviarComprovante(id).ok);
  const r = api.obter(id);
  assert.equal(r.comprovEnvio.por, 'Armando (ADM)');
  assert.match(r.comprovEnvio.em, dataHora);
  assert.match(r.hist.at(-1)[1], /Armando \(ADM\).*enviou o comprovante bancário/);
  assert.equal(A.enviarComprovante(id).ok, false);
  abrirGrid(w, 'ficha/' + id);
  assert.ok(w.document.querySelector('[data-act="cor-comprov-info"][data-id="' + id + '"]'));
  // Trocar o arquivo numa correção refaz a conferência e o envio.
  assert.ok(A.pedirCorrecao(id, [6], 'Comprovante de outra conta.').ok);
  assert.ok(A.reenviarCorrecao(id, { ...r.d, anexos: { ...r.d.anexos, comprovante_bancario: 'nova-ref' } }).ok);
  assert.equal(api.docsOk(api.obter(id)), false);
  assert.equal(api.obter(id).comprovEnvio, undefined);
});

test('acessos sensíveis do financeiro e da fila ficam no histórico; definir quem responde é ação separada', async t => {
  const { w, api } = modulo(t);
  const Q = api.consultas;
  const abrir = (act, id) => w.document.querySelector('[data-act="' + act + '"][data-id="' + id + '"]').click();
  const pausa = () => new Promise(resolve => setTimeout(resolve, 30));
  w.location.hash = '#/correspondentes/financeiro';
  await pausa();
  const antes = api.obter('COR-0007').hist.length;
  abrir('cor-f-comp', 'COR-0007');
  await pausa();
  assert.equal(api.obter('COR-0007').hist.length, antes + 1);
  const loc = w.ApiLocatarios.obter('LOC-0001');
  const { id } = Q.solicitar({ tipo: 'SPC', modulo: 'locatarios', ref_id: loc.id, nome: loc.d.nome_completo, cpf: loc.d.cpf, consentimento: true });
  w.location.hash = '#/correspondentes/consultas';
  await pausa();
  assert.equal(w.document.querySelector('[data-act="cor-q-abrir"][data-id="' + id + '"]'), null, 'sem responsável não responde');
  assert.ok(Q.definirResponsavel(id, 'COR-0001').ok);
  assert.ok(Q.responderSPC(id, { resultado: 'COM_RESTRICOES', pendencias_texto: 'Pendência fictícia', anexo: 'spc.pdf', correspondente_id: 'COR-0001' }).ok);
  w.LS.adm.estado('correspondentes').aba.consultas = 'g3';
  w.LS.render();
  const registros = () => Q.obter(id).hist.length;
  const inicial = registros();
  abrir('cor-q-hist', id);
  assert.match(Q.obter(id).hist.at(-1)[1], /Pendências.*Armando \(ADM\)/);
  // Sem comprovante: um anexo enviado por engano é ignorado e a linha não mostra link de anexo.
  assert.equal(Q.obter(id).anexo, '');
  assert.equal(w.document.querySelector('[data-act="cor-q-anexo"][data-id="' + id + '"]'), null);
  assert.equal(registros(), inicial + 1);
});
