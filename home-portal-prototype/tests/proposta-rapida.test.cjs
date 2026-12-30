/* Love Sale · Testes automatizados do módulo Proposta Rápida (P1 a P19, regras, balões e roteiro de correção). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

function abrirModulo(t, hash = '#/mensagem-inicial', antes = () => {}) {
  const rel = 'app/adm/proposta-rapida/index.html';
  const html = ler(rel);
  const dom = new JSDOM(html, {
    url: 'http://localhost/' + rel + hash,
    runScripts: 'outside-only'
  });
  const w = dom.window;
  t.after(() => w.close());
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  antes(w);
  for (const [, src, codigo] of html.matchAll(/<script(?: src="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)) {
    w.eval(src ? fs.readFileSync(path.resolve(RAIZ, path.dirname(rel), src), 'utf8') : codigo);
  }
  w.LS.render();
  return w;
}

// Mesmo navegador depois de recarregar (ou em outra aba, sem a sessão).
function guardar(w) {
  return { local: { ...w.localStorage }, sessao: { ...w.sessionStorage } };
}
function reabrir(t, hash, { local, sessao = {} }) {
  return abrirModulo(t, hash, win => {
    Object.entries(local).forEach(([k, v]) => win.localStorage.setItem(k, v));
    Object.entries(sessao).forEach(([k, v]) => win.sessionStorage.setItem(k, v));
  });
}
function irPara(w, rota) {
  w.location.hash = '#/' + rota;
  w.LS.render();
}
function clicar(w, act, id) {
  const el = w.document.querySelector('[data-act="' + act + '"]' + (id ? '[data-id="' + id + '"]' : ''));
  assert.ok(el, 'Botão não encontrado: ' + act + ' ' + (id || ''));
  el.click();
  w.LS.render();
}
// Tudo o que a planilha mostra: cartões do resumo e linhas da tabela.
function conteudoPlanilha(w) {
  return [...w.document.querySelectorAll('.pr-resumo-cel, .pr-tabela-planilha tr')].map(e => e.textContent);
}

// ---------- Testes originais preservados ----------

test('regras de cálculo automático, à vista, comprador fora da rede e bloqueios', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;

  const exemplo = API.exemploCompleto();
  const tot = API.calcularTotais(exemplo);
  assert.equal(tot.totalCompra, 320000);
  assert.equal(tot.totalCreditos, 320000);

  const aVista = API.exemploCompleto({
    tipoProposta: 'À vista',
    valorMaxFin: '',
    valorAvaliacaoBancaria: '',
    valorFinanciamentoCredito: ''
  });
  const faltamAVista = API.validarCadastro(aVista, true);
  assert.equal(faltamAVista.length, 0);
  assert.equal(API.calcularTotais(aVista).financ, 0);

  const visitante = API.exemploCompleto({ compradorId: 'CMP-NAO-REDE' });
  const envioVisitante = API.acoes.enviarParaAprovacao(visitante);
  assert.equal(envioVisitante.ok, false);
  assert.match(envioVisitante.erro, /usuário da Rede Love Sale/i);

  const semTermos = API.exemploCompleto({ termoComissao: false });
  const envioSemTermos = API.acoes.enviarParaAprovacao(semTermos);
  assert.equal(envioSemTermos.ok, false);
  assert.match(envioSemTermos.erro, /termo de comissão/i);
});

test('fluxo completo: criar, aprovar líder+ADM, recusa volta ao grid, aprovação total libera proprietário e contratual', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;

  const envio = API.acoes.enviarParaAprovacao(API.exemploCompleto({ id: '' }));
  assert.equal(envio.ok, true);
  const id = envio.proposta.id;
  assert.match(id, /^PROP-\d{4}$/);

  let prop = API.acoes.obter(id);
  assert.ok(API.bloqueio.contratual(prop).length > 0);
  assert.ok(API.bloqueio.enviarProprietario(prop).length > 0);

  const apLider = API.acoes.aprovarEEnviar(id, {
    perfil: 'lider',
    comprador: true,
    corretorVenda: true,
    corretorCaptador: true,
    proprietario: false
  });
  assert.equal(apLider.ok, true);
  assert.ok(API.bloqueio.contratual(apLider.proposta).length > 0);

  API.definirPerfil('comprador');
  const rec = API.acoes.responderParte(id, {
    parte: 'comprador',
    aprovou: false,
    motivo: 'Ajustar entrada em dinheiro.'
  });
  assert.equal(rec.ok, true);
  assert.equal(rec.proposta.status, 'voltou_grid');
  assert.equal(rec.proposta.recusas.comprador, 'Ajustar entrada em dinheiro.');

  API.definirPerfil('adm');
  const apAdm = API.acoes.aprovarEEnviar(id, {
    perfil: 'adm',
    comprador: true,
    corretorVenda: true,
    corretorCaptador: true,
    proprietario: false
  });
  assert.equal(apAdm.ok, true);
  assert.equal(API.bloqueio.contratual(apAdm.proposta), '');

  API.definirPerfil('comprador');
  assert.equal(API.acoes.responderParte(id, { parte: 'comprador', aprovou: true }).ok, true);
  API.definirPerfil('corretor');
  assert.equal(API.acoes.responderParte(id, { parte: 'corretorVenda', aprovou: true }).ok, true);
  API.definirPerfil('captador');
  assert.equal(API.acoes.responderParte(id, { parte: 'corretorCaptador', aprovou: true }).ok, true);

  prop = API.acoes.obter(id);
  assert.equal(API.todosAprovaram(prop), true);
  assert.equal(API.bloqueio.enviarProprietario(prop), '');

  API.definirPerfil('lider');
  const envProp = API.acoes.aprovarEEnviar(id, {
    perfil: 'lider',
    comprador: true,
    corretorVenda: true,
    corretorCaptador: true,
    proprietario: true
  });
  assert.equal(envProp.ok, true);
  assert.equal(envProp.proposta.status, 'fechada');

  assert.equal(API.acoes.cancelar(id, '').ok, false);
  assert.equal(API.acoes.cancelar(id, 'Desistência do comprador').ok, true);
  assert.equal(API.acoes.obter(id).status, 'cancelada');
});

test('telas P1 a P19 renderizam sem erro e balões da área proposta-rapida estão catalogados', t => {
  const w = abrirModulo(t);
  const rotas = [
    'mensagem-inicial',
    'cadastro/1',
    'cadastro/2',
    'cadastro/3',
    'planilha/PROP-0001',
    'correspondente',
    'minhas-propostas',
    'todas-propostas',
    'mensagem-escritura',
    'enviar-link/PROP-0001',
    'calcular-juros',
    'comissoes',
    'aguardar-aprovacao/PROP-0001',
    'comissao-mensagem',
    'aprovacao',
    'cancelar/PROP-0001',
    'propostas-adm',
    'aprovar/PROP-0001',
    'aprovo/PROP-0001'
  ];

  for (const r of rotas) {
    w.location.hash = '#/' + r;
    w.LS.render();
    assert.ok(w.document.querySelector('#app main.conteudo'), 'Tela não renderizou: ' + r);
  }

  const area = w.LS.baloesTextos.areas['proposta-rapida'];
  assert.ok(area, 'Área proposta-rapida ausente em lib/baloes-textos.js');
  assert.equal(area.travado, false);
  assert.equal(Object.keys(area.textos).length, 30);
  assert.ok(area.textos['pr-ir-etapa-1'], 'FAZER PROPOSTA RÁPIDA explica o que faz');

  const script = w.ApiPropostaRapida.gerarScriptIA(w.ApiPropostaRapida.exemploCompleto());
  assert.match(script, /Calcule a parcela mensal de uma confissão de dívidas/);
  assert.match(script, /R\$ 30\.000,00/);
});

// ---------- Roteiro de Correção (18 pontos) ----------

test('Roteiro 1 (G1): editar proposta enviada mostra valor novo na planilha e grava ao enviar', t => {
  const w = abrirModulo(t, '#/aprovacao');
  const API = w.ApiPropostaRapida;
  // Clica em Editar proposta na PROP-0003
  const btnEditar = w.document.querySelector('[data-act="pr-editar-proposta"][data-id="PROP-0003"]');
  assert.ok(btnEditar, 'Botão Editar proposta não encontrado para PROP-0003');
  btnEditar.click();
  // Altera valor da proposta para R$ 333.000,00
  API.acoes.salvarRascunho({ valorProposta: 'R$ 333.000,00' });
  // Vai para planilha a partir do cadastro
  w.LS.acoes['pr-ver-planilha']();
  w.LS.render();
  const txtPlanilha = w.document.querySelector('#app').textContent;
  assert.match(txtPlanilha, /333\.000,00/, 'Planilha deveria exibir o valor novo R$ 333.000,00');
  // Envia a proposta editada
  const btnEnviar = w.document.querySelector('[data-act="pr-enviar-aprovacao"]');
  assert.ok(btnEnviar, 'Botão Enviar não encontrado na planilha');
  btnEnviar.click();
  assert.equal(API.acoes.obter('PROP-0003').dados.valorProposta, 'R$ 333.000,00');
});

test('Roteiro 2 (G1): reenvio com dados alterados zera aprovações e envios; sem mudança mantém', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  const p1 = API.acoes.obter('PROP-0001');
  assert.equal(API.todosAprovaram(p1), true);

  // Reenviar sem mudança não zera
  const mesmo = API.acoes.enviarParaAprovacao(p1.dados);
  assert.equal(mesmo.ok, true);
  assert.equal(API.todosAprovaram(mesmo.proposta), true);
  assert.equal(mesmo.proposta.envios.comprador, true);

  // Reenviar com valor alterado zera todas as aprovações e envios
  const mudado = API.acoes.enviarParaAprovacao({ ...p1.dados, valorProposta: 'R$ 305.000,00' });
  assert.equal(mudado.ok, true);
  assert.equal(mudado.proposta.aprovacoes.lider, false);
  assert.equal(mudado.proposta.aprovacoes.adm, false);
  assert.equal(mudado.proposta.aprovacoes.comprador, false);
  assert.equal(mudado.proposta.aprovacoes.corretorVenda, false);
  assert.equal(mudado.proposta.aprovacoes.corretorCaptador, false);
  assert.equal(mudado.proposta.envios.comprador, false);
  assert.equal(mudado.proposta.envios.proprietario, false);
});

test('Roteiro 3 (G2): após enviar, FAZER PROPOSTA RÁPIDA abre cadastro novo e repetir 3x gera 3 propostas', t => {
  const w = abrirModulo(t, '#/mensagem-inicial');
  const API = w.ApiPropostaRapida;
  const totalInicial = API.acoes.listar().length;
  const ids = [];

  for (let i = 0; i < 3; i += 1) {
    w.location.hash = '#/mensagem-inicial';
    w.LS.render();
    w.document.querySelector('[data-act="pr-ir-etapa-1"]').click();
    // Deve abrir vazio (id vazio e termos desmarcados)
    const rasc = API.lerRascunho();
    assert.equal(rasc.id, '', 'Cadastro novo não deve herdar id anterior na iteração ' + (i + 1));
    assert.equal(rasc.termoPrivacidade, false, 'Termo deve iniciar desmarcado');
    // Preenche com valor distinto e envia
    API.salvarRascunho(API.exemploCompleto({ id: '', valorProposta: 'R$ ' + (310 + i * 10) + '.000,00' }));
    const res = API.acoes.enviarParaAprovacao();
    assert.equal(res.ok, true);
    ids.push(res.proposta.id);
  }

  assert.equal(new Set(ids).size, 3, 'Deve gerar 3 códigos distintos');
  assert.equal(API.acoes.listar().length, totalInicial + 3);
  assert.equal(API.acoes.obter(ids[0]).dados.valorProposta, 'R$ 310.000,00');
  assert.equal(API.acoes.obter(ids[1]).dados.valorProposta, 'R$ 320.000,00');
  assert.equal(API.acoes.obter(ids[2]).dados.valorProposta, 'R$ 330.000,00');
});

test('Roteiro 4 (G3): editar proposta não apaga rascunho novo em andamento e ambos sobrevivem ao reload', t => {
  const w = abrirModulo(t, '#/cadastro/1');
  const API = w.ApiPropostaRapida;
  API.acoes.salvarRascunho({ obsParte1: 'MEU RASCUNHO EXCLUSIVO' });

  // Abre edição da PROP-0003
  w.location.hash = '#/aprovacao';
  w.LS.render();
  w.document.querySelector('[data-act="pr-editar-proposta"][data-id="PROP-0003"]').click();
  API.acoes.salvarRascunho({ obsParte1: 'EDICAO DA PROP-0003' });

  // Volta para o cadastro novo (sem perder nenhum dos dois)
  const snapshotStorage = {};
  for (let i = 0; i < w.localStorage.length; i += 1) {
    const k = w.localStorage.key(i);
    snapshotStorage[k] = w.localStorage.getItem(k);
  }

  // Simula recarregamento com o mesmo localStorage
  const w2 = abrirModulo(t, '#/cadastro/1', win => {
    Object.entries(snapshotStorage).forEach(([k, v]) => win.localStorage.setItem(k, v));
  });
  assert.equal(w2.ApiPropostaRapida.lerRascunho('novo').obsParte1, 'MEU RASCUNHO EXCLUSIVO');
  assert.equal(w2.ApiPropostaRapida.lerRascunho('PROP-0003').obsParte1, 'EDICAO DA PROP-0003');
});

test('Roteiro 5 (M4): primeira abertura vem vazia, 3 termos desmarcados e sem print; Preencher carrega exemplo', t => {
  const w = abrirModulo(t, '#/cadastro/3');
  const API = w.ApiPropostaRapida;
  const rasc = API.lerRascunho();
  assert.equal(rasc.imovelId, '');
  assert.equal(rasc.valorProposta, '');
  assert.equal(rasc.termoPrivacidade, false);
  assert.equal(rasc.termoComissao, false);
  assert.equal(rasc.termoResponsabilidade, false);
  assert.equal(rasc.anexoAprovacaoNome, '');

  w.LS.app.preencher();
  const preenchido = API.lerRascunho();
  assert.equal(preenchido.imovelId, 'IMV-01');
  assert.equal(preenchido.valorProposta, 'R$ 300.000,00');
});

test('Roteiro 6 (G4): interpretação de valores monetários brasileiros comuns', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  assert.equal(API.parseMoeda('300.000'), 300000);
  assert.equal(API.parseMoeda('300000'), 300000);
  assert.equal(API.parseMoeda('300.000,00'), 300000);
  assert.equal(API.parseMoeda('R$ 300.000,00'), 300000);
  assert.equal(API.parseMoeda('1.500.000'), 1500000);
  assert.equal(API.parseMoeda('1500,50'), 1500.5);
});

test('Roteiro 7 (G4): abc e -5000 recusados com erro no campo; vazio permitido no rascunho; valor > 0 ao enviar', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  assert.equal(API.validarMoeda('abc').ok, false);
  assert.equal(API.validarMoeda('-5000').ok, false);
  assert.equal(API.validarMoeda('').ok, true);
  assert.equal(API.parseMoeda('abc'), 0);
  assert.equal(API.parseMoeda('-5000'), 0);

  // Enviar com valor zero ou vazio deve ser recusado
  const zero = API.exemploCompleto({ valorProposta: 'R$ 0,00' });
  const resZero = API.acoes.enviarParaAprovacao(zero);
  assert.equal(resZero.ok, false);
  assert.match(resZero.erro, /maior que zero/i);
});

test('Roteiro 8 (M7): trocar o imóvel atualiza o valor anunciado que veio do imóvel anterior', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  API.acoes.salvarRascunho({ imovelId: 'IMV-01' });
  assert.equal(API.lerRascunho().valorAnunciado, 'R$ 320.000,00');
  API.acoes.salvarRascunho({ imovelId: 'IMV-02' });
  assert.equal(API.lerRascunho().valorAnunciado, 'R$ 270.000,00');
});

test('Roteiro 9 (M6): confissão Sim -> Não -> Sim reabilita campos; com Não nenhum valor/parcela aparece na planilha', t => {
  const w = abrirModulo(t, '#/cadastro/2');
  const API = w.ApiPropostaRapida;
  API.salvarRascunho(API.exemploCompleto({ id: '' }));

  // Marca Não
  API.acoes.salvarRascunho({ possuiConfissao: 'Não' });
  irPara(w, 'planilha/rascunho');
  const txtNao = w.document.querySelector('#app').textContent;
  // A planilha está preenchida: sem dívida, mas com imóvel, comprador, valor e total sem os 30 mil.
  const linhas = conteudoPlanilha(w).join('\n');
  assert.match(linhas, /Imóvel Exemplo 1 · Santos/);
  assert.match(linhas, /CompradorComprador Exemplo A/);
  assert.match(linhas, /Valor da propostaR\$\s300\.000,00/);
  assert.match(linhas, /Confissão de dívidasNão se aplica/);
  assert.match(linhas, /Total de créditos dos compradoresR\$\s290\.000,00/);
  assert.doesNotMatch(linhas, /30\.000,00|juros|Primeiro pagamento/);
  assert.doesNotMatch(txtNao, /24 parcelas/, 'Planilha com confissão=Não não deve exibir parcelas');
  assert.doesNotMatch(txtNao, /1\.250,00/, 'Planilha com confissão=Não não deve exibir valor de parcela');

  // Volta para Sim -> campos devem ficar utilizáveis (flags desmarcadas)
  API.acoes.salvarRascunho({ possuiConfissao: 'Sim' });
  const d = API.lerRascunho();
  assert.equal(d.confissaoNaoAplica, false);
  assert.equal(d.confissaoParte4NaoAplica, false);
  irPara(w, 'cadastro/2');
  const campo = w.document.querySelector('[data-pr-campo="valorConfissao"]');
  assert.equal(campo.disabled, false);
  campo.value = '45.000';
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(API.calcularTotais(API.lerRascunho()).confissao, 45000);
});

test('Roteiro 10 (G5, M9): proposta cancelada é só consulta (API e tela) e motivo aparece na planilha e no grid', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  assert.equal(API.acoes.cancelar('PROP-0003', 'Desistência formal do comprador').ok, true);

  assert.equal(API.acoes.enviarParaAprovacao(API.acoes.obter('PROP-0003').dados).ok, false);
  assert.equal(API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'lider', comprador: true }).ok, false);
  API.definirPerfil('corretor');
  assert.match(API.acoes.responderParte('PROP-0003', { parte: 'corretorVenda', aprovou: true }).erro, /cancelada/);
  API.definirPerfil('lider');
  assert.equal(API.acoes.enviarLink('PROP-0003', { perfil: 'lider', destinos: ['Comprador'], canais: ['a) Zap'] }).ok, false);
  assert.equal(API.acoes.cancelar('PROP-0003', 'Outro motivo').ok, false);

  w.location.hash = '#/planilha/PROP-0003';
  w.LS.render();
  assert.match(w.document.querySelector('#app').textContent, /Desistência formal do comprador/);
  assert.equal(w.document.querySelector('[data-act="pr-enviar-aprovacao"]'), null, 'Botão enviar não pode aparecer em cancelada');

  w.location.hash = '#/aprovacao';
  w.LS.render();
  assert.match(w.document.querySelector('#app').textContent, /Desistência formal do comprador/);
});

test('Roteiro 11 (G5): proposta fechada não volta a andar por reenvio ou resposta', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  const p5 = API.acoes.obter('PROP-0005');
  assert.equal(p5.status, 'fechada');
  assert.equal(API.acoes.enviarParaAprovacao(p5.dados).ok, false);
  API.definirPerfil('corretor');
  assert.match(API.acoes.responderParte('PROP-0005', { parte: 'corretorVenda', aprovou: false, motivo: 'Teste' }).erro, /fechada/i);
});

test('Roteiro 12 (G6): só líder aprova como líder e só ADM como ADM; outro perfil recusado na função', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  // Com o Comprador ativo, dizer que é líder ou ADM não basta (nem omitir o perfil).
  API.definirPerfil('comprador');
  for (const perfil of ['lider', 'adm', undefined]) {
    assert.equal(API.acoes.aprovarEEnviar('PROP-0003', { perfil, comprador: true }).ok, false, 'Aprovou como ' + perfil);
  }
  // Líder ativo não aprova pela ADM, nem a ADM pelo líder.
  API.definirPerfil('lider');
  assert.equal(API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'adm' }).ok, false);
  API.definirPerfil('adm');
  assert.equal(API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'lider' }).ok, false);
  const resComp = API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'comprador', comprador: true });
  assert.equal(resComp.ok, false);
  const resCorr = API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'corretor', comprador: true });
  assert.equal(resCorr.ok, false);
  const resCapt = API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'captador', comprador: true });
  assert.equal(resCapt.ok, false);
  assert.equal(API.acoes.obter('PROP-0003').aprovacoes.lider, false);
  assert.equal(API.acoes.obter('PROP-0003').aprovacoes.adm, false);
  assert.equal(API.acoes.obter('PROP-0003').envios.comprador, false);
  // O perfil certo continua aprovando.
  assert.equal(API.acoes.aprovarEEnviar('PROP-0003', { perfil: 'adm' }).ok, true);
  assert.equal(API.acoes.obter('PROP-0003').aprovacoes.adm, true);
});

test('Roteiro 13 (G6): partes veem só o que foi enviado a elas, respondem só pela própria parte e ficam na área de serviço', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;

  // PROP-0003 nunca foi enviada ao comprador -> resposta deve falhar na API
  API.definirPerfil('corretor');
  const recNaoEnviada = API.acoes.responderParte('PROP-0003', { parte: 'corretorVenda', aprovou: true });
  assert.match(recNaoEnviada.erro, /não foi enviada/);

  // Com perfil comprador, tela aprovo lista só propostas do Comprador Exemplo A enviadas a ele
  API.definirPerfil('comprador');
  w.location.hash = '#/aprovo';
  w.LS.render();
  const txt = w.document.querySelector('#app').textContent;
  assert.doesNotMatch(txt, /PROP-0003/, 'Comprador não deve ver PROP-0003 que não foi enviada a ele');
  assert.equal(w.document.querySelector('#pr-parte-aprovo'), null, 'Não deve permitir escolher outra parte');

  // Após responder, permanece em #/aprovo (não cai em #/aprovacao)
  const btnAprovar = w.document.querySelector('[data-act="pr-parte-aprovar"]');
  assert.ok(btnAprovar);
  btnAprovar.click();
  assert.match(w.location.hash, /^#\/aprovo/);

  // Corretor e captador também recebem só o que é deles.
  const ids = perfil => API.propostasDaAreaServico(perfil).map(p => p.id).sort().join();
  assert.equal(ids('comprador'), 'PROP-0001');
  assert.equal(ids('corretor'), 'PROP-0001,PROP-0005');
  assert.equal(ids('captador'), 'PROP-0001,PROP-0002,PROP-0005');
});

test('Roteiro 14 (M5): Aprovar proposta abre sem opções marcadas e enviar sem escolher pede escolha', t => {
  const w = abrirModulo(t, '#/aprovar/PROP-0003');
  const marcados = w.document.querySelectorAll('#app input[type="radio"]:checked');
  assert.equal(marcados.length, 0, 'Nenhum rádio deve vir marcado por padrão em Aprovar proposta');

  w.document.querySelector('[data-act="pr-confirmar-aprovar"]').click();
  // Não deve aprovar nem sair da tela sem escolha
  assert.equal(w.ApiPropostaRapida.acoes.obter('PROP-0003').aprovacoes.lider, false);
});

test('Roteiro 15 (M8): Voltar no topo e rodapé da planilha leva à lista de onde a pessoa veio', t => {
  const w = abrirModulo(t, '#/minhas-propostas');
  const btnAbrir = w.document.querySelector('[data-act="pr-abrir-planilha"]');
  assert.ok(btnAbrir);
  btnAbrir.click();
  assert.match(w.location.hash, /^#\/planilha\//);
  w.LS.render();
  const voltarTopo = w.document.querySelector('.topo-voltar');
  assert.ok(voltarTopo);
  assert.match(voltarTopo.getAttribute('href') || '', /#\/minhas-propostas/);

  // O Voltar do rodapé leva à mesma lista, a partir de cada uma.
  for (const lista of ['minhas-propostas', 'todas-propostas', 'aprovacao', 'propostas-adm']) {
    irPara(w, lista);
    clicar(w, 'pr-abrir-planilha');
    clicar(w, 'pr-voltar-origem');
    assert.equal(w.location.hash, '#/' + lista);
  }
});

test('Roteiro 16 (M11): barra de progresso destaca parte atual, usa textos do PDF, calcula % real e navega ao clicar', t => {
  const w = abrirModulo(t, '#/cadastro/2');
  const texto = w.document.querySelector('.passos-card')?.textContent || '';
  assert.match(texto, /Partes 2 e 3 de 5/);
  assert.match(texto, /0% preenchido/);
  assert.ok(w.document.querySelector('.passo.atual'), 'Deve destacar etapa atual com classe .atual');

  // Clicar na etapa 1 leva a #/cadastro/1
  const passo1 = w.document.querySelector('.passo[data-i="0"]');
  assert.ok(passo1);
  passo1.click();
  assert.equal(w.location.hash, '#/cadastro/1');
});

test('Roteiro 17 (M2, L1, L2, L5, L6): área em api/testes.mjs, sem códigos internos, sem título duplicado e juros vazio sem inventar', t => {
  const apiTestes = ler('api/testes.mjs');
  assert.match(apiTestes, /'proposta-rapida'\s*:/, 'api/testes.mjs deve listar proposta-rapida');

  const w = abrirModulo(t, '#/cadastro/1');
  const html1 = w.document.querySelector('#app').textContent;
  assert.doesNotMatch(html1, /PARTE 1\s*·\s*PARTE 1/, 'Título da parte não deve repetir PARTE 1');
  assert.doesNotMatch(html1, /\(P8\)|\(P17\)|\(P15\)|\(P19\)|P1, P2 e P3/);

  // Correspondente vazio não deve simular Correspondente Exemplo A selecionado
  w.location.hash = '#/correspondente';
  w.LS.render();
  assert.equal(w.document.querySelector('[data-pr-campo="correspondenteId"]').value, '');

  // Calcular juros vazio não inventa 24 meses nem 10/02/2027
  const scriptVazio = w.ApiPropostaRapida.gerarScriptIA(w.ApiPropostaRapida.rascunhoVazio());
  assert.doesNotMatch(scriptVazio, /10\/02\/2027/);
  assert.doesNotMatch(scriptVazio, /Quantidade de meses: 24/);
});

test('Roteiro 18 (M3): texto de mensagem alterado no catálogo aparece na tela', t => {
  const w = abrirModulo(t, '#/mensagem-inicial');
  // Altera o texto da P8 diretamente no banco de Mensagens ADM Interno (mesmo local que LS.mensagensPadrao lê)
  const chaveAdm = 'lovesale_previa_msgadm_dados_v1';
  const db = JSON.parse(w.localStorage.getItem(chaveAdm) || '{}');
  const reg = Object.values(db.msgs || {}).find(m => m.chave === 'proposta-rapida:P8');
  assert.ok(reg, 'Mensagem P8 deve existir no banco de Mensagens ADM Interno');
  const ult = reg.versoes[reg.versoes.length - 1];
  reg.versoes.push({
    versao: (ult.versao || 1) + 1,
    por: 'Armando',
    em: '30/12/2026 11:00',
    dados: { ...ult.dados, conteudo: 'TEXTO EDITADO NO CATALOGO DE MENSAGENS' }
  });
  w.localStorage.setItem(chaveAdm, JSON.stringify(db));

  w.LS.render();
  assert.match(w.document.querySelector('#app').textContent, /TEXTO EDITADO NO CATALOGO DE MENSAGENS/);
});

// ---------- Correção 2: as quatro falhas da revisão independente ----------

test('Correção 2 · item 1: a planilha da proposta nova mostra exatamente o que é enviado', t => {
  let w = abrirModulo(t, '#/cadastro/1');
  w.LS.app.preencher();
  w.ApiPropostaRapida.acoes.salvarRascunho({ valorProposta: 'R$ 666.000,00', possuiConfissao: 'Não', obsItem21: 'Escritura em janeiro' });
  irPara(w, 'cadastro/3');
  clicar(w, 'pr-ver-planilha');
  const antes = conteudoPlanilha(w);
  assert.match(antes.join('\n'), /Imóvel Exemplo 1 · Santos/);
  assert.match(antes.join('\n'), /666\.000,00/);

  // Recarregar mostra a mesma coisa.
  w = reabrir(t, '#/planilha/rascunho', guardar(w));
  assert.deepEqual(conteudoPlanilha(w), antes);

  clicar(w, 'pr-enviar-aprovacao');
  const nova = w.ApiPropostaRapida.acoes.listar()[0];
  assert.equal(nova.id, 'PROP-0006');
  irPara(w, 'planilha/' + nova.id);
  assert.deepEqual(conteudoPlanilha(w), antes);
});

test('Correção 2 · item 1: com edição aberta em paralelo, planilha, Enviar, Editar e Voltar usam o rascunho mostrado', t => {
  let w = abrirModulo(t, '#/cadastro/1');
  w.LS.app.preencher();
  w.ApiPropostaRapida.acoes.salvarRascunho({ valorProposta: 'R$ 666.000,00' });
  // Edição da 0003 aberta na mesma aba e, em seguida, a planilha da nova.
  irPara(w, 'aprovacao');
  clicar(w, 'pr-editar-proposta', 'PROP-0003');
  w.ApiPropostaRapida.acoes.salvarRascunho({ valorProposta: 'R$ 345.000,00' });
  irPara(w, 'planilha/rascunho');
  assert.match(conteudoPlanilha(w).join(), /666\.000,00/);

  for (const act of ['pr-editar-proposta', 'pr-voltar-origem']) {
    w.ApiPropostaRapida.definirContexto('PROP-0003');
    irPara(w, 'planilha/rascunho');
    clicar(w, act);
    assert.match(w.location.hash, /^#\/cadastro/);
    assert.equal(w.ApiPropostaRapida.lerRascunho().valorProposta, 'R$ 666.000,00', act);
  }

  // Voltar da planilha em edição, recarregada, devolve a edição.
  w = reabrir(t, '#/planilha/edicao/PROP-0003', guardar(w));
  assert.match(conteudoPlanilha(w).join(), /345\.000,00/);
  clicar(w, 'pr-voltar-origem');
  assert.equal(w.ApiPropostaRapida.lerRascunho().valorProposta, 'R$ 345.000,00');

  // Enviar a nova não toca na edição nem na proposta 0003.
  irPara(w, 'planilha/rascunho');
  clicar(w, 'pr-enviar-aprovacao');
  const API = w.ApiPropostaRapida;
  assert.equal(API.acoes.obter('PROP-0006').dados.valorProposta, 'R$ 666.000,00');
  assert.equal(API.acoes.obter('PROP-0003').dados.valorProposta, 'R$ 410.000,00');
  assert.equal(API.lerRascunho('PROP-0003').valorProposta, 'R$ 345.000,00');

  // Reenviar a 0003 gravada pela lista não apaga a edição pela metade.
  irPara(w, 'planilha/PROP-0003');
  clicar(w, 'pr-enviar-aprovacao');
  assert.equal(API.lerRascunho('PROP-0003').valorProposta, 'R$ 345.000,00');
});

test('Correção 2 · item 1: edição em outra aba não muda o rascunho desta aba', t => {
  const aba1 = abrirModulo(t, '#/cadastro/1');
  aba1.ApiPropostaRapida.acoes.salvarRascunho({ obsParte1: 'NOVA' });
  const aba2 = reabrir(t, '#/aprovacao', { local: guardar(aba1).local });
  clicar(aba2, 'pr-editar-proposta', 'PROP-0003');
  // O armazenamento local é comum às abas; a sessão, não.
  Object.entries(guardar(aba2).local).forEach(([k, v]) => aba1.localStorage.setItem(k, v));
  aba1.ApiPropostaRapida.acoes.salvarRascunho({ obsParte1: 'NOVA 2' });
  assert.equal(aba1.ApiPropostaRapida.lerRascunho('novo').obsParte1, 'NOVA 2');
  assert.notEqual(aba1.ApiPropostaRapida.lerRascunho('PROP-0003').obsParte1, 'NOVA 2');
});

test('Correção 2 · item 1: ler rascunho ou abrir planilha inexistente não grava nada', t => {
  const w = abrirModulo(t, '#/aprovacao');
  const chave = 'lovesale_previa_proposta_rapida_rascunhos_v2';
  assert.equal(w.ApiPropostaRapida.lerRascunho('nao-existe').id, '');
  w.ApiPropostaRapida.lerRascunho('PROP-0003');
  irPara(w, 'planilha/rascunho');
  irPara(w, 'planilha/PROP-9999');
  assert.match(w.document.querySelector('#app').textContent, /Proposta não encontrada/);
  assert.equal(w.localStorage.getItem(chave), null);
});

test('Correção 2 · item 2: responder, cancelar, enviar link, editar e reenviar conferem o perfil ativo', t => {
  const w = abrirModulo(t);
  const API = w.ApiPropostaRapida;
  const antes = JSON.stringify(API.acoes.listar());
  const link = { destinos: ['Comprador'], canais: ['a) Zap'] };

  for (const perfil of ['comprador', 'captador', 'corretor']) {
    API.definirPerfil(perfil);
    assert.equal(API.acoes.cancelar('PROP-0001', 'Teste').ok, false, perfil + ' cancelou');
    assert.equal(API.acoes.enviarLink('PROP-0001', { perfil: 'lider', ...link }).ok, false, perfil + ' enviou link');
  }
  for (const perfil of ['comprador', 'captador']) {
    API.definirPerfil(perfil);
    const dados = { ...API.acoes.obter('PROP-0001').dados, valorProposta: 'R$ 1.000,00' };
    assert.equal(API.iniciarEdicao('PROP-0001').ok, false, perfil + ' editou');
    assert.equal(API.acoes.salvarRascunho({ obsParte1: 'x' }, 'PROP-0001').ok, false, perfil + ' salvou edição');
    assert.equal(API.acoes.enviarParaAprovacao(dados).ok, false, perfil + ' reenviou');
  }
  // Responder: nem o líder pelo comprador, nem uma parte pela outra, nem na proposta de outra pessoa.
  API.definirPerfil('lider');
  assert.equal(API.acoes.responderParte('PROP-0001', { parte: 'comprador', aprovou: false, motivo: 'x' }).ok, false);
  API.definirPerfil('comprador');
  assert.equal(API.acoes.responderParte('PROP-0001', { parte: 'corretorVenda', aprovou: false, motivo: 'x' }).ok, false);
  assert.equal(API.acoes.responderParte('PROP-0002', { parte: 'comprador', aprovou: true }).ok, false);
  assert.equal(JSON.stringify(API.acoes.listar()), antes);

  // Os perfis certos continuam podendo.
  assert.equal(API.acoes.responderParte('PROP-0001', { parte: 'comprador', aprovou: true }).ok, true);
  API.definirPerfil('corretor');
  assert.equal(API.iniciarEdicao('PROP-0001').ok, true);
  API.definirPerfil('lider');
  assert.equal(API.acoes.enviarLink('PROP-0001', link).ok, true);
  assert.equal(API.acoes.cancelar('PROP-0001', 'Teste').ok, true);
});

test('Correção 2 · item 3: a busca das listas perde a largura mínima do kit em janela estreita', () => {
  // A medida em 390 px é feita no navegador (o jsdom não calcula largura); aqui fica travada a regra que corrige.
  const css = ler('app/adm/proposta-rapida/proposta-rapida.css');
  assert.match(css, /@media \(max-width: 640px\) \{[^@]*\.pr-col-principal \.g-busca \{[^}]*min-width: 0;/);
});

test('Correção 2 · item 4: atalhos 3 e 5 rolam até a seção, abaixo do cabeçalho fixo', t => {
  const w = abrirModulo(t, '#/cadastro/1');
  let rolagem = 0;
  w.scrollTo = (x, y) => { rolagem = y; };
  w.HTMLElement.prototype.getBoundingClientRect = function () {
    const topos = { 'pr-parte-2': 300, 'pr-parte-3': 1112, 'pr-parte-4': 300, 'pr-parte-5': 1036 };
    return { top: topos[this.id] || 0, height: this.className.includes('topo') ? 80 : 0 };
  };
  const clicarPasso = i => {
    w.document.querySelector('.passo[data-i="' + i + '"]').click();
    w.dispatchEvent(new w.Event('hashchange'));
  };
  clicarPasso(2);
  assert.equal(w.location.hash, '#/cadastro/2');
  assert.ok(rolagem > 0 && 1112 - rolagem >= 80 && 1112 - rolagem < 200, 'Parte 3 fora da área visível: ' + rolagem);
  clicarPasso(4);
  assert.equal(w.location.hash, '#/cadastro/3');
  assert.ok(rolagem > 0 && 1036 - rolagem >= 80 && 1036 - rolagem < 200, 'Parte 5 fora da área visível: ' + rolagem);
  // A parte que já aparece no topo da tela não rola.
  clicarPasso(1);
  assert.equal(rolagem, 0);
});

test('Correção 2: "Não se aplica" na parte 4 também tira a confissão do total de créditos', t => {
  const API = abrirModulo(t).ApiPropostaRapida;
  assert.equal(API.calcularTotais(API.exemploCompleto({ confissaoParte4NaoAplica: true })).totalCreditos, 290000);
});
