/* Visita ao Imóvel · testes essenciais: rotas, fluxo, situação derivada dos dados,
   agendamento da avaliação e o botão "Avaliar visita" na mensagem do corretor. */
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
  // Nenhum registro tem campo de status escrito.
  for (const r of w.ApiVisitas.lista()) assert.equal('status' in r, false, r.id);
  assert.equal(w.FluxoDados.status({ confirmacoes: {}, cancelamentoMotivo: '' }).codigo, 'pendente');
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
  for (const nome of ['Confirmar Comprador', 'Confirmar Captador', 'Confirmar Proprietário']) {
    assert.match(html, new RegExp('class="btn contorno feito[^"]*"[^>]*><span aria-hidden="true">✅</span>' + nome + '</button>'),
      nome + ' aparece como feito');
  }
});

test('Avaliações: adapter do GRID com ações padrão e sem painel próprio em mensagens', t => {
  const { w, abrir } = modulo(t, 'adm');
  const html = abrir('avaliacoes', 'adm');
  assert.match(html, /GRID PADRÃO LOVE SALE/);
  assert.match(html, /data-act="fluxo-avaliar-visita"/);
  assert.match(html, /data-act="fluxo-abrir-visita"/);
  assert.doesNotMatch(abrir('mensagens', 'adm'), /data-act="fluxo-avaliar-visita"/, 'sem painel próprio em mensagens');
  assert.equal(w.LS.acoes['vis-abas'], undefined, 'sem ação morta do grid antigo da ADM');
});

test('ADM agenda no horário marcado; mensagem ao corretor leva o link e o zap ao captador', t => {
  const { w } = modulo(t, 'adm');
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  const dia = [amanha.getDate(), amanha.getMonth() + 1, amanha.getFullYear()]
    .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, "0")).join("/");
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = dia; r.hora = ['10:00', '15:30']; });
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.equal(ret.erro, undefined);
  assert.equal(ret.enviada, false);
  assert.match(ret.quando, /às 15:30/);
  assert.equal(w.ApiVisitas.mensagens().some(m => m.reg === 'V-0006' && m.cod === 'avaliar-visita'), false);

  const momento = w.ApiVisitas.momentoAvaliacao(w.ApiVisitas.achar('V-0006'));
  const originalNow = w.Date.now;
  w.Date.now = () => momento.ts + 1000;
  try { w.ApiVisitas.conferirAgendamentos(); } finally { w.Date.now = originalNow; }
  const msg = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0006' && m.cod === 'avaliar-visita');
  assert.ok(msg);
  assert.match(msg.para, /Corretor/);
  assert.match(msg.texto, /via zap para o captador/);
  assert.match(msg.link, /#\/avaliar\/V-0006/);
  assert.equal(msg.acao.rotulo, 'Avaliar visita');
  assert.match(msg.acao.url, /#\/avaliar\/V-0006/);
});

test('sem horário ("Outros"), o envio acontece no dia da visitação', t => {
  const { w } = modulo(t, 'adm');
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = '10/10/2030'; r.hora = []; r.horaOutros = ''; });
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.equal(ret.erro, undefined);
  assert.match(ret.quando, /no dia 10\/10\/2030/);
  assert.equal(w.ApiVisitas.momentoAvaliacao(w.ApiVisitas.achar('V-0006')).comHorario, false);
});

test('Realizada só depois da mensagem ao corretor e do resultado enviado', t => {
  const { w } = modulo(t, 'corretor');
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = '01/01/2020'; r.hora = ['10:00']; });
  w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario');
  w.ApiVisitas.acoes.confirmarCaptador('V-0006', 'corretor');
  w.ApiVisitas.acoes.confirmarUsuario('V-0006', 'comprador');
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0006')).codigo, 'confirmado');
  assert.match(w.ApiVisitas.acoes.relatorio('V-0006', { nota: 5 }).erro || '', /não recebeu a mensagem/);
  w.ApiVisitas.atualizar('V-0006', r => { r.avaliacaoEnviadaEm = '02/01/2020 10:00'; });
  assert.equal(w.ApiVisitas.acoes.relatorio('V-0006', { nota: 5 }).erro, undefined);
  assert.equal(w.FluxoDados.status(w.ApiVisitas.achar('V-0006')).codigo, 'realizado');
  const conclusao = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0006' && m.cod === 'avaliacao-conclusao');
  assert.ok(conclusao);
  assert.match(conclusao.texto, /Nota do imóvel: 5/);
});

test('mensagem de avaliação chega ao corretor no módulo de mensagens com o botão Avaliar visita', t => {
  const { w } = modulo(t, 'adm');
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = '01/01/2020'; r.hora = ['10:00']; });
  w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.ok(w.ApiVisitas.achar('V-0006').avaliacaoEnviadaEm, 'horário passado entrega na hora');

  // Abre o módulo de mensagens do usuário comum no mesmo navegador.
  const rel = 'app/dashboard/corretores/index.html';
  const html = fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  for (let i = 0; i < w.localStorage.length; i++) dom.window.localStorage.setItem(w.localStorage.key(i), w.localStorage.getItem(w.localStorage.key(i)));
  // Carrega só as peças de mensagens (o teste não depende do app do cadastro).
  for (const s of ['lib/modulos.js', 'lib/mensagens-codigos.js', 'lib/kit/ls-base.js',
    'lib/mensagens-sincronia.js', 'lib/mensagens-popups.js', 'lib/kit/ls-campos.js',
    'lib/kit/ls-enter.js', 'lib/kit/ls-cadastro.js', 'lib/kit/ls-api.js',
    'lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js']) {
    dom.window.eval(fs.readFileSync(path.resolve(__dirname, '..', s), 'utf8'));
  }
  const u = dom.window;
  const entregues = u.ApiTodasMensagens.entregar();
  const msg = entregues.mensagens.find(m => m.para.papel === 'corretores' && m.para.reg === 'CRT-0001' && m.acao?.rotulo === 'Avaliar visita');
  assert.ok(msg, 'mensagem entregue ao corretor CRT-0001');
  assert.match(msg.acao.url, /#\/avaliar\/V-0006/);
});

test('catálogo de mensagens padrão de visitas entra em Mensagens ADM Interno', t => {
  const { w } = modulo(t, 'adm');
  const lista = w.LS.mensagensPadrao.lista().filter(m => m.chave.startsWith('visitas:'));
  assert.ok(lista.length >= 27);
  assert.equal(new Set(lista.map(m => m.codigo)).size, lista.length);
  assert.ok(lista.every(m => /^\d{4}$/.test(m.codigo)));
});
