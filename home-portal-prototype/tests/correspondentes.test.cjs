/* Regressões da Linha de Produção ADM e da migração de Correspondentes. */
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
  // Endereço residencial saiu do básico unificado (18/12/2026) e fica na etapa 2, junto com o da empresa.
  const { w, api } = modulo(t, '#/cadastro/trabalho-atual', 'app/dashboard/correspondentes');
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

  w.document.querySelector('[data-f="forma_atuacao"][data-v="Empresa correspondente"]').click();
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

test('abre o grid único com ações fixas e conferência de docs na ficha', t => {
  const { w } = modulo(t, '#/correspondentes');
  w.LS.render();
  assert.ok(w.document.querySelector('table.gadv'));
  assert.equal(w.document.querySelectorAll('.dbq-grade').length, 0);
  assert.equal(w.document.querySelectorAll('.adv-producao').length, 0);
  const abas = [...w.document.querySelectorAll('.abas button')].map(b => b.dataset.v);
  assert.deepEqual(abas, ['todos', 'preenchendo', 'pendentes', 'cadastrados', 'recusados']);
  const tr = [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(x => x.querySelector('.cod')?.textContent.trim() === 'COR-0004');
  const botoes = [...tr.querySelectorAll('.gb')].map(b => b.lastChild.textContent.trim());
  // Conferir docs saiu do grid (16/12/2026): fica só na ficha.
  assert.deepEqual(botoes, ['Abrir', 'Zap', 'Comprov.', 'Verificar', 'Pedir ajuste', 'Desativar', 'Histórico']);
  assert.equal(tr.querySelectorAll('.gb.proxima').length, 0, 'sem pulso');
  assert.ok(tr.querySelector('.cor-bancos')?.children.length >= 2, 'bancos empilhados um por linha');
  assert.ok(tr.querySelector('.cor-atuacao')?.children.length >= 2, 'atuação em linhas alinhadas');
  assert.equal(tr.querySelectorAll('.gb.off').length, 0, 'sem cinza');
  assert.equal(tr.querySelector('[data-act="cor-conferir"]'), null, 'Conferir docs só na ficha (16/12/2026)');
  tr.querySelector('[data-act="cor-abrir"]').click();
  assert.match(w.LS.rota(), /correspondentes\/ficha\/COR-0004/);
  w.LS.render();
  assert.ok(w.document.querySelector('.cor-docs-conferencia'));
  assert.ok(w.document.querySelector('[data-act="cor-doc-ok"][data-k="certificado"]'));
  assert.ok(w.document.querySelector('[data-act="cor-doc-erro"][data-k="certificado"]'));
});

test('popula as três estações e os dois quadros finais com fichas completas', t => {
  const { w, api } = modulo(t);
  const cadastros = api.lista();
  const daEstacao = estacao => cadastros.filter(r => api.estacao(r) === estacao);
  const receber = daEstacao('g1').filter(r => r.status === 'concluido');
  assert.equal(receber.length, 2);
  assert.equal(receber.filter(r => !r.d.certificado).length, 1);
  const travados = daEstacao('g1').filter(r => r.status === 'corrigir');
  assert.equal(travados.length, 1);
  assert.match(travados[0].correcao.motivo, /Anexe o certificado/);
  assert.equal(travados[0].d.certificado, '');
  assert.equal(daEstacao('g2').length, 2);
  assert.equal(daEstacao('g3').length, 2);
  assert.equal(api.vitrine().length, 3);
  const recusados = cadastros.filter(r => api.grupoCadastro(r) === 'recusados');
  assert.equal(recusados.length, 2);
  for (const r of recusados) {
    assert.ok(r.desativacao.motivo);
    assert.equal(r.desativacao.por, 'Armando (ADM)');
    assert.match(r.desativacao.em, dataHora);
  }
  for (const r of cadastros) {
    assert.match(r.d.email, /@example\.invalid$/);
    assert.match(r.d.telefone, /^\((11|13)\)/);
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(Object.keys(w.ValidacaoCorrespondentes.etapa(i, r.d, doc => api.docUsado(doc, r.id))), [], r.id);
    }
  }
});

test('certificado, verificação e aceite avançam uma estação por vez e enviam os códigos uma vez', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  assert.equal(A.verificar(id).ok, false);
  assert.equal(A.aceitarContrato(id, 'v2-prototipo').ok, false);
  assert.equal(A.conferirCertificado('COR-0006', { st: 'ok' }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'ok' }).ok);
  const conferido = api.obter(id);
  assert.equal(api.estacao(conferido), 'g2');
  assert.equal(conferido.certPor, 'Armando (ADM)');
  assert.match(conferido.certEm, dataHora);
  assert.ok(A.verificar(id).ok);
  assert.equal(api.estacao(api.obter(id)), 'g3');
  assert.equal(A.verificar(id).ok, false);
  assert.deepEqual(Array.from(api.mensagens().filter(m => m.reg === id), m => m.cod).sort(), ['Cód. 7', 'Cód. 8']);
  assert.ok(A.aceitarContrato(id, 'v2-prototipo').ok);
  assert.equal(api.grupoCadastro(api.obter(id)), 'cadastrados');
  assert.ok(api.vitrine().some(r => r.id === id));
});

test('erro e ajuste travam na primeira estação; reenvio conserva só o parecer do mesmo certificado válido', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'COR-0004';
  assert.equal(A.conferirCertificado(id, { st: 'erro', motivo: ' ' }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'erro', motivo: 'O certificado expirou.' }).ok);
  const travado = api.obter(id);
  assert.equal(api.estacao(travado), 'g1');
  assert.equal(travado.status, 'corrigir');
  assert.equal(travado.cert, 'erro');
  assert.equal(travado.correcao.motivo, 'O certificado expirou.');
  const avisos = () => api.mensagens().filter(m => m.reg === id && m.cod === 'Cód. 11' && m.para === 'Correspondente');
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].texto, /O certificado expirou/);
  assert.equal(travado.correcao.por, 'Armando (ADM)');
  assert.match(travado.correcao.em, dataHora);
  assert.deepEqual(Array.from(travado.correcao.etapas), [1]);
  assert.equal(A.conferirCertificado(id, { st: 'ok' }).ok, false);
  const corrigido = { ...travado.d, anexos: { certificado: 'nova-versao-local' } };
  assert.ok(A.reenviarCorrecao(id, corrigido).ok);
  assert.equal(api.obter(id).cert, '');
  const antiga = { arquivo: travado.d.certificado, ref: travado.d.anexos.certificado };
  assert.equal(A.conferirCertificado(id, { st: 'ok', versao: antiga }).ok, false);
  assert.ok(A.conferirCertificado(id, { st: 'ok' }).ok);
  assert.ok(A.pedirCorrecao(id, [0], 'Atualize o telefone comercial.').ok);
  assert.equal(avisos().length, 2);
  assert.match(avisos()[0].texto, /Atualize o telefone comercial/);
  assert.equal(api.estacao(api.obter(id)), 'g1');
  assert.ok(A.reenviarCorrecao(id, corrigido).ok);
  assert.equal(api.estacao(api.obter(id)), 'g2');
  assert.ok(A.pedirCorrecao(id, [1], 'Atualize o certificado.').ok);
  assert.ok(A.reenviarCorrecao(id, { ...corrigido, anexos: { certificado: 'outra-versao-local' } }).ok);
  assert.equal(api.estacao(api.obter(id)), 'g1');
  assert.equal(api.obter(id).certEm, undefined);
});

test('desativação exige motivo completo e a ficha pode voltar ao estado anterior', t => {
  const { api } = modulo(t);
  const id = 'COR-0007';
  assert.equal(api.acoes.desativar(id, '  ').ok, false);
  assert.equal(api.estacao(api.obter(id)), 'g2');
  const motivo = 'Solicitação do titular.\nEncerrou a operação de crédito.';
  assert.ok(api.acoes.desativar(id, motivo).ok);
  const inativo = api.obter(id);
  assert.equal(api.grupoCadastro(inativo), 'recusados');
  assert.equal(inativo.desativacao.motivo, motivo);
  assert.equal(inativo.desativacao.por, 'Armando (ADM)');
  assert.match(inativo.desativacao.em, dataHora);
  assert.equal(api.acoes.desativar(id, 'Outro motivo.').ok, false);
  assert.equal(api.mensagens().filter(m => m.reg === id && m.cod === 'Cód. 10').length, 1);
  assert.equal(api.acoes.reativar(id, ' ').ok, false);
  assert.ok(api.acoes.reativar(id, 'O titular retomou a operação.').ok);
  assert.equal(api.estacao(api.obter(id)), 'g2');
  assert.ok(api.obter(id).hist.some(([, evento]) => evento.includes(motivo)));
});

test('migra as cinco sementes antigas sem sobrescrever cadastros manuais nem repetir IDs', t => {
  const { api } = modulo(t);
  const antigos = api.lista().slice(0, 5);
  const datas = [
    ['19/11/2026 15:02', 'Certificado conferido · ADM'],
    ['01/12/2026 09:15', 'Cadastro verificado · ADM'],
    ['02/12/2026 10:05', 'Falta informações: certificado · ADM'],
    ['03/12/2026 14:30', 'Cadastro enviado (4 etapas) · CADASTRO CONCLUÍDO'],
    ['10/11/2026 17:30', 'Cadastro desativado · ADM']
  ];
  for (const [i, r] of antigos.entries()) {
    delete r.demonstracao;
    delete r.d.anexos;
    delete r.certEm;
    delete r.certPor;
    delete r.desativacao;
    if (r.correcao) r.correcao = { motivo: r.correcao.motivo, etapas: [1] };
    r.hist = [r.hist[0], datas[i]];
  }
  const manual = { ...antigos[3], id: 'COR-0006', d: { ...antigos[3].d, email: 'manual@example.invalid' } };
  api.gravarLista([...antigos, manual]);
  api.st.gravar('seq', 6);
  api.st.apagar('semente-linha-producao');
  const migrados = api.lista();
  assert.equal(migrados.length, 13);
  assert.equal(new Set(migrados.map(r => r.id)).size, 13);
  assert.equal(migrados.filter(r => r.demonstracao).length, 12);
  assert.equal(api.obter('COR-0002').certEm, datas[1][0]);
  assert.equal(api.obter('COR-0003').correcao.em, datas[2][0]);
  assert.equal(api.obter('COR-0005').desativacao.em, datas[4][0]);
  assert.deepEqual(JSON.parse(JSON.stringify(api.obter(manual.id))), JSON.parse(JSON.stringify(manual)));
  assert.deepEqual(api.lista(), migrados);
  assert.ok(Number(api.proximoCodigo().split('-')[1]) > 12);
});

test('repõe uma vez o exemplo com certificado quando a ficha original já avançou', t => {
  const { api } = modulo(t);
  const id = 'COR-0004';
  assert.ok(api.acoes.conferirCertificado(id, { st: 'ok' }).ok);
  const original = api.obter(id);
  const manual = api.acoes.enviarCadastro({
    ...original.d,
    email: 'ficha.manual@example.invalid',
    telefone: '(13) 99921-5341',
    certificado: '',
    anexos: {}
  });
  const cadastroManual = api.obter(manual);
  assert.equal(manual, 'COR-0013');

  // A versão anterior já tinha migrado as sementes e a ADM conferiu a única ficha de exemplo.
  api.st.gravar('semente-linha-producao', true);
  const reposto = api.lista().find(r => r.demonstracao === 13);
  assert.equal(reposto.id, 'COR-0014');
  assert.equal(api.estacao(reposto), 'g1');
  assert.equal(reposto.d.anexos.certificado, 'exemplo');
  assert.deepEqual(api.obter(id), original);
  assert.deepEqual(api.obter(manual), cadastroManual);
  assert.ok(api.acoes.conferirCertificado(reposto.id, { st: 'ok' }).ok);
  assert.equal(api.lista().filter(r => r.demonstracao === 13).length, 1);
  assert.equal(api.estacao(api.obter(reposto.id)), 'g2');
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
  assert.equal(api.estacao(api.obter(id)), 'g1', 'o comprovante ainda falta');
  assert.equal(A.enviarComprovante(id).ok, false);
  assert.equal(A.conferirDocumentos(id, { comprovante_bancario: { st: 'ok', disponivel: false } }).ok, false);
  assert.ok(A.conferirDocumentos(id, { comprovante_bancario: { st: 'ok' } }).ok);
  assert.equal(api.estacao(api.obter(id)), 'g2');
  assert.ok(A.enviarComprovante(id).ok);
  const r = api.obter(id);
  assert.equal(r.comprovEnvio.por, 'Armando (ADM)');
  assert.match(r.comprovEnvio.em, dataHora);
  assert.match(r.hist.at(-1)[1], /Armando \(ADM\).*enviou o comprovante bancário/);
  assert.equal(A.enviarComprovante(id).ok, false);
  w.LS.adm.estado('correspondentes').aba.pendentes = 'g2';
  w.LS.render();
  assert.match(w.document.querySelector('[data-act="cor-comprov-info"][data-id="' + id + '"]').closest('td').textContent, /enviado.*Armando \(ADM\)/);
  assert.equal(w.document.querySelector('[data-act="cor-enviar-comprov"][data-id="' + id + '"]'), null);
  // Trocar o arquivo numa correção refaz a conferência e o envio.
  assert.ok(A.pedirCorrecao(id, [2], 'Comprovante de outra conta.').ok);
  assert.ok(A.reenviarCorrecao(id, { ...r.d, anexos: { ...r.d.anexos, comprovante_bancario: 'nova-ref' } }).ok);
  assert.equal(api.estacao(api.obter(id)), 'g1');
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
