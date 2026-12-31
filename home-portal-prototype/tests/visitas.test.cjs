/* Visita ao Imóvel · testes essenciais: rotas, situação derivada dos dados,
   Avaliações (adapter) e link de avaliação na mensagem do corretor. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const DIR = path.resolve(__dirname, '../app/dashboard/visitas');
const SESSOES = {
  comprador: ['ls-compradores-v1:sessao', JSON.stringify({ id: 'CP-0001', nome: 'Visitante Love Sale' })],
  corretor: ['ls-corretores-v1:sessao', JSON.stringify({ email: 'crt@lovesale.com', reg: 'CRT-0001' })],
  proprietario: ['ls-proprietarios-v1:sessao', JSON.stringify({ email: 'roberto.nogueira@example.invalid', reg: 'PR-0001' })],
  adm: ['ls-homepage-sessao-v2', JSON.stringify({ id: 'gestor', role: 'SUPERADM' })]
};
function entrar(w, papel) {
  Object.keys(SESSOES).forEach(p => w.localStorage.removeItem(SESSOES[p][0]));
  if (papel && SESSOES[papel]) w.localStorage.setItem(...SESSOES[papel]);
  w.FluxoApp.perfil = w.PerfilVisitas.atual();
}
function modulo(t, papel = '') {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/app/dashboard/visitas/index.html',
    runScripts: 'outside-only',
    virtualConsole: new VirtualConsole()
  });
  t.after(() => dom.window.close());
  if (papel && SESSOES[papel]) dom.window.localStorage.setItem(...SESSOES[papel]);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(DIR, src), 'utf8'));
  }
  const w = dom.window;
  const abrir = (rota = '', cargo) => {
    if (cargo) entrar(w, cargo === 'proprietario' ? '' : cargo);
    w.history.replaceState(null, '', rota ? '#/' + rota : w.location.pathname);
    w.LS.render();
    return w.document.getElementById('app').innerHTML;
  };
  return { w, abrir };
}

test('rotas abrem sem erro e situação é derivada dos dados', t => {
  const { abrir, w } = modulo(t);
  for (const [rota, cargo, esperado] of [
    ['', 'comprador', /PEDIDO DE VISITA/],
    ['pedidos', 'corretor', /Pedidos de visitas/],
    ['visita/V-0005', 'corretor', /ÁREA DE SERVIÇO/],
    ['avaliacoes', 'adm', /AVALIAÇÕES/],
    ['avaliar/V-0003', 'corretor', /data-forma="avaliar"/]
  ]) {
    const html = abrir(rota, cargo);
    assert.ok(html.length > 200, rota);
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, rota);
    assert.match(html, esperado, rota);
  }
  assert.equal(w.ApiVisitas.lista().length, 10, 'seed enxuta');
  for (const r of w.ApiVisitas.lista()) {
    assert.equal('status' in r, false, r.id);
    assert.equal('avaliacaoAgendada' in r, false, r.id);
    const [d, m, a] = r.dia.split('/').map(Number);
    assert.ok(new Date(a, m - 1, d) <= new Date(), r.id + ': data não é futura');
  }
  assert.equal(w.FluxoDados.status({ confirmacoes: {} }).codigo, 'pendente');
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0004')).codigo, 'confirmado');
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0003')).codigo, 'realizado');
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0002')).codigo, 'cancelado');
});

test('confirmação dos três perfis marca os botões feitos e torna a visita confirmada', t => {
  const { w, abrir } = modulo(t, 'corretor');
  assert.equal(w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario').erro, undefined);
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0006')).codigo, 'pendente');
  assert.equal(w.ApiVisitas.acoes.confirmarCaptador('V-0006', 'corretor').erro, undefined);
  assert.equal(w.ApiVisitas.acoes.confirmarUsuario('V-0006', 'comprador').erro, undefined);
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0006')).codigo, 'confirmado');
  const html = abrir('visita/V-0006', 'corretor');
  for (const nome of ['Confirmar Comprador', 'Confirmar Vendedor', 'Confirmar Proprietário']) {
    assert.match(html, new RegExp('class="btn contorno feito[^"]*"[^>]*><span aria-hidden="true">✅</span>' + nome + '</button>'));
  }
  const rotulosBotoes = [...html.matchAll(/<button[^>]*>(?:<span[^>]*>[^<]*<\/span>)?([^<]+)<\/button>/g)].map(m => m[1].trim());
  assert.equal(rotulosBotoes.some(t => /confirmad[oa]/i.test(t)), false, 'nenhum botão troca o rótulo para "confirmado"');
  assert.equal(w.FluxoDados.CONFIRMACOES.some(c => c.rotulo), false, 'sem rótulo alternativo');
});

test('Avaliações: GRID adapter com Data e Hora separadas, Enviar link e Visualizar Avaliação', t => {
  const { w, abrir } = modulo(t, 'adm');
  const html = abrir('avaliacoes', 'adm');
  assert.match(html, /GRID PADRÃO LOVE SALE/);
  assert.match(html, /<th>Data<\/th><th>Hora<\/th>/);
  assert.match(html, /Enviar link/);
  assert.match(html, /Visualizar Avaliação/);
  assert.doesNotMatch(html, /aguardando resposta|Avaliação agendada|Avaliação e conclusão|Nota do imóvel/);
  // Enviar link sempre visível; .feito só quando o link foi enviado ou respondido.
  const feitos = (html.match(/class="gb feito bloqueado"[\s\S]*?Enviar link<\/button>/g) || []).length;
  assert.equal(feitos, 3, '3 registros da seed já tiveram link enviado/resposta');
  assert.match(abrir('mensagens', 'adm'), /Tela não encontrada/, 'não há módulo de mensagens dentro de visitas');
  assert.doesNotMatch(abrir('pedidos', 'adm'), /Visualizar Avaliação/, 'avaliações ficam só em #/avaliacoes');
  assert.equal(w.ApiVisitas.momentoAvaliacao, undefined, 'sem agendamento na API');
});

test('Visualizar Avaliação em todas as linhas: respostas, nao respondido ou link nao enviado', t => {
  const { w, abrir } = modulo(t, 'adm');
  const html = abrir('avaliacoes', 'adm');
  assert.equal((html.match(/Visualizar Avaliação<\/button>/g) || []).length, 10);
  assert.doesNotMatch(html, /Imóvel IM-0345/);

  w.LS.acoes['fluxo-ver-avaliacao']({ dataset: { id: 'V-0003' } });
  assert.match(w.document.getElementById('modal').innerHTML, /Nota do imóvel/);
  w.LS.fecharModal();

  w.LS.acoes['fluxo-ver-avaliacao']({ dataset: { id: 'V-0007' } });
  assert.match(w.document.getElementById('modal').innerHTML, /Ainda não foi respondido/);
  w.LS.fecharModal();

  w.LS.acoes['fluxo-ver-avaliacao']({ dataset: { id: 'V-0004' } });
  assert.match(w.document.getElementById('modal').innerHTML, /Link ainda não enviado/);
});

test('relatório e cancelamento voltam de onde vieram', t => {
  const { w, abrir } = modulo(t, 'corretor');
  abrir('', 'corretor');
  abrir('avaliar/V-0007', 'corretor');
  Object.assign(w.FluxoApp.formRelatorio, { notaImovel: '5', limpeza: '4', interesse: 'Fazer proposta',
    preco: 'Justo', decisor: 'Sim' });
  w.LS.acoes['fluxo-enviar-avaliacao']({ dataset: { id: 'V-0007' } });
  assert.equal(w.FluxoApp.rotaAnterior, '', 'origem gravada: ' + w.FluxoApp.rotaAnterior);
  assert.ok(w.LS._depoisMensagem, 'carta tem retorno');
  w.LS.acoes['lsm-fechar']();
  assert.equal(w.LS.rota(), '', 'relatório voltou ao formulário de origem');

  abrir('pedidos', 'corretor');
  abrir('cancelamento/V-0002', 'corretor');
  Object.assign(w.FluxoApp.formCancelamento, { motivoRecusa: 'Dia ocupado', textoRecusa: 'Remarcando.' });
  w.LS.acoes['fluxo-enviar-cancelamento']({ dataset: { id: 'V-0002' } });
  w.LS.acoes['lsm-fechar']();
  assert.equal(w.LS.rota(), 'pedidos', 'cancelamento voltou ao grid de origem');
});

test('Enviar link manda a mensagem ao corretor na hora e marca o botão feito', t => {
  const { w, abrir } = modulo(t, 'adm');
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0004', 'adm');
  assert.equal(ret.erro, undefined);
  assert.ok(w.ApiVisitas.achar('V-0004').avaliacaoEnviadaEm);
  const msg = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0004' && m.cod === 'avaliar-visita');
  assert.ok(msg);
  assert.match(msg.para, /Corretor/);
  assert.match(msg.texto, /via zap para o captador/);
  assert.equal(msg.acao.rotulo, 'Avaliar visita');
  assert.match(msg.acao.url, /#\/avaliar\/V-0004/);
  const html = abrir('avaliacoes', 'adm');
  assert.match(html, /Enviar link<\/button>/);
  assert.match(html, /Link enviado/, 'situação curta quando o link foi enviado');
});

test('link enviado chega ao corretor no módulo de mensagens com o botão Avaliar visita', t => {
  const { w } = modulo(t, 'adm');
  w.ApiVisitas.acoes.avaliarVisita('V-0004', 'adm');
  const rel = 'app/dashboard/corretores/index.html';
  const html = fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  for (let i = 0; i < w.localStorage.length; i++) dom.window.localStorage.setItem(w.localStorage.key(i), w.localStorage.getItem(w.localStorage.key(i)));
  for (const s of ['lib/modulos.js', 'lib/mensagens-codigos.js', 'lib/kit/ls-base.js',
    'lib/mensagens-sincronia.js', 'lib/mensagens-popups.js', 'lib/kit/ls-campos.js',
    'lib/kit/ls-enter.js', 'lib/kit/ls-cadastro.js', 'lib/kit/ls-api.js',
    'lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js']) {
    dom.window.eval(fs.readFileSync(path.resolve(__dirname, '..', s), 'utf8'));
  }
  const entregues = dom.window.ApiTodasMensagens.entregar();
  const msg = entregues.mensagens.find(m => m.para.papel === 'corretores' && m.para.reg === 'CRT-0001' && m.acao?.rotulo === 'Avaliar visita');
  assert.ok(msg, 'mensagem entregue ao corretor');
  assert.match(msg.acao.url, /#\/avaliar\/V-0004/);
});

test('resposta do corretor faz a visita ficar Realizada e registra a conclusão', t => {
  const { w } = modulo(t, 'corretor');
  assert.equal(w.ApiVisitas.acoes.relatorio('V-0007', { nota: 5 }).erro, undefined);
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0007')).codigo, 'realizado');
  const conclusao = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0007' && m.cod === 'avaliacao-conclusao');
  assert.ok(conclusao);
  assert.match(conclusao.texto, /Nota do imóvel: 5/);
});

test('botão Mensagens abre modal com as 4 pessoas e leva ao módulo de mensagens existente', t => {
  const { w, abrir } = modulo(t, 'corretor');
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-mensagem']({ dataset: { id: 'V-0004' } });
  const modal = w.document.getElementById('modal');
  assert.equal(modal.hidden, false);
  assert.match(modal.innerHTML, /Com quem deseja mandar mensagens\?/);
  for (const nome of ['Vendedor', 'Captador', 'Proprietário', 'Líder de vendas'])
    assert.match(modal.innerHTML, new RegExp(nome));
  const botoes = [...modal.querySelectorAll('button')];
  const proprietario = botoes.find(b => b.textContent.includes('Proprietário'));
  assert.ok(proprietario);
  assert.equal(modal.querySelectorAll('button').length, 5, 'só X + 4 opções, sem botão Fechar');
  // Sem mensagem automática: o fluxo só abre a conversa para a pessoa escrever.
  const antes = w.ApiMensagensChat.st.ler('conversas', []).length;
  assert.equal(antes, 0, 'nenhuma mensagem automática');
});

test('reset da seed limpa mensagens de avaliação de visitas que não existem mais', t => {
  const { w } = modulo(t, 'adm');
  const chave = 'ls-todas-mensagens-v1';
  const caixa = JSON.parse(w.localStorage.getItem(chave) || '{}');
  caixa.mensagens = [{ id: 'orfao', cod: '0453', ts: Date.now(), setor: 'ADM Rede',
    titulo: 'AVALIAR VISITA', texto: '#/avaliar/V-0018',
    para: { papel: 'corretores', reg: 'CRT-0001' },
    acao: { rotulo: 'Avaliar visita', url: 'app/dashboard/visitas/index.html#/avaliar/V-0018' } }];
  w.localStorage.setItem(chave, JSON.stringify(caixa));
  w.RepoPedidos.resetar();
  const depois = JSON.parse(w.localStorage.getItem(chave) || '{}');
  assert.equal((depois.mensagens || []).filter(m => /V-0018/.test(m.acao?.url || '')).length, 0,
    'link de visita inexistente é removido do histórico');
  assert.equal(w.ApiVisitas.lista().length, 10);
});

test('catálogo de mensagens padrão de visitas entra em Mensagens ADM Interno', t => {
  const { w } = modulo(t, 'adm');
  const lista = w.LS.mensagensPadrao.lista().filter(m => m.chave.startsWith('visitas:'));
  assert.ok(lista.length >= 26);
  assert.equal(new Set(lista.map(m => m.codigo)).size, lista.length);
  assert.ok(lista.every(m => /^\d{4}$/.test(m.codigo)));
});
