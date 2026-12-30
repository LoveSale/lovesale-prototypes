/* Visita ao Imóvel · testes essenciais: rotas, fluxo principal e avaliação pela ADM. */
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

test('rotas do fluxo abrem sem erro e cargo vem da conta logada', t => {
  const { abrir, w } = modulo(t);
  for (const [rota, cargo, esperado] of [
    ['', 'comprador', /PEDIDO DE VISITA/],
    ['pedidos', 'corretor', /Pedidos de visitas/],
    ['visita/V-0005', 'corretor', /ÁREA DE SERVIÇO/],
    ['mensagens', 'adm', /AVALIAR VISITA/],
    ['avaliar/V-0003', 'corretor', /data-forma="avaliar"/]
  ]) {
    const html = abrir(rota, cargo);
    assert.ok(html.length > 200, rota);
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, rota);
    assert.match(html, esperado, rota);
  }
  entrar(w, 'corretor');
  assert.equal(w.FluxoApp.perfil, 'corretor');
});

test('confirmação dos três perfis leva a visita ao status 02 e dispara V08/V09', t => {
  const { w } = modulo(t, 'corretor');
  assert.equal(w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').status, 1);
  assert.equal(w.ApiVisitas.acoes.confirmarCaptador('V-0006', 'corretor').erro, undefined);
  assert.equal(w.ApiVisitas.acoes.confirmarUsuario('V-0006', 'comprador').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').status, 2);
  assert.ok(w.ApiVisitas.mensagens().some(m => m.cod === 'V09' && m.reg === 'V-0006'));
});

test('Avaliar visita saiu dos grids e de #/visita/<id>; só a ADM aciona em mensagens', t => {
  const { w, abrir } = modulo(t, 'adm');
  assert.doesNotMatch(abrir('pedidos', 'corretor'), /data-act="fluxo-avaliar-visita"/);
  assert.doesNotMatch(abrir('visita/V-0004', 'corretor'), /data-act="fluxo-avaliar-visita"/);
  assert.doesNotMatch(abrir('mensagens', 'corretor'), /data-act="fluxo-avaliar-visita"/);
  assert.match(abrir('mensagens', 'adm'), /data-act="fluxo-avaliar-visita"/);
  assert.match(w.ApiVisitas.acoes.avaliarVisita('V-0006', 'corretor').erro || '', /Somente a ADM/);
});

test('ADM agenda no horário marcado; mensagem ao corretor leva o link e a linha do zap ao captador', t => {
  const { w, abrir } = modulo(t, 'adm');
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  const dia = [amanha.getDate(), amanha.getMonth() + 1, amanha.getFullYear()]
    .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, "0")).join("/");
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = dia; r.hora = ['10:00', '15:30']; });
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.equal(ret.erro, undefined);
  assert.equal(ret.enviada, false);
  assert.match(ret.quando, /às 15:30/, 'último horário marcado');
  assert.equal(w.ApiVisitas.mensagens().some(m => m.reg === 'V-0006' && m.cod === 'avaliar-visita'), false);

  // Relógio simulado: entrega quando o horário é atingido.
  const momento = w.ApiVisitas.momentoAvaliacao(w.ApiVisitas.achar('V-0006'));
  const originalNow = w.Date.now;
  w.Date.now = () => momento.ts + 1000;
  try { w.ApiVisitas.conferirAgendamentos(); } finally { w.Date.now = originalNow; }
  const msg = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0006' && m.cod === 'avaliar-visita');
  assert.ok(msg, 'mensagem enviada');
  assert.match(msg.para, /Corretor/);
  assert.match(msg.texto, /via zap para o captador/);
  assert.match(msg.texto + ' ' + msg.link, /#\/avaliar\/V-0006/);
  assert.match(abrir('mensagens', 'adm'), /#\/avaliar\/V-0006/);
});

test('sem horário ("Outros"), o envio acontece no dia da visitação', t => {
  const { w } = modulo(t, 'adm');
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = '10/10/2030'; r.hora = []; r.horaOutros = ''; });
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.equal(ret.erro, undefined);
  assert.match(ret.quando, /no dia 10\/10\/2030/);
  assert.equal(w.ApiVisitas.momentoAvaliacao(w.ApiVisitas.achar('V-0006')).comHorario, false);
});

test('avaliação do corretor registra a conclusão e as respostas para a ADM', t => {
  const { w } = modulo(t, 'corretor');
  const dados = { nota: 5, limpeza: 4, gostou: ['Localização'], naoGostou: ['Condomínio'],
    interesse: 'Fazer proposta', preco: 'Justo', decisor: 'Sim', objeto: 'Armário com folga.' };
  assert.equal(w.ApiVisitas.acoes.relatorio('V-0003', dados).erro, undefined);
  const r = w.ApiVisitas.achar('V-0003');
  assert.equal(r.resultadoCorretorEnviado, true);
  assert.equal(r.avaliacaoConcluidaEm !== undefined, true);
  const conclusao = w.ApiVisitas.mensagens().find(m => m.reg === 'V-0003' && m.cod === 'avaliacao-conclusao');
  assert.ok(conclusao);
  assert.match(conclusao.texto, /Nota do imóvel: 5/);
  assert.match(w.ApiVisitas.resumoAvaliacao(dados), /Armário com folga/);
});

test('seed: Visita confirmada (02) e Realizada (03) têm as 3 confirmações feitas', t => {
  const { w, abrir } = modulo(t, 'corretor');
  for (const r of w.ApiVisitas.lista()) {
    if (r.status < 2) continue;
    assert.equal(r.confirmacoes.usuario, true, r.id + ': Comprador confirmado');
    assert.equal(r.confirmacoes.captador, true, r.id + ': Captador confirmado');
    assert.equal(r.confirmacoes.proprietario, true, r.id + ': Proprietário confirmado');
    if (r.status === 3) {
      assert.ok(r.avaliacaoEnviadaEm, r.id + ': corretor recebeu a mensagem');
      assert.equal(r.resultadoCorretorEnviado, true, r.id + ': resultado enviado');
      assert.ok(r.relatorioCorretor, r.id + ': respostas registradas');
    }
  }
  const html = abrir('visita/V-0003', 'corretor');
  for (const nome of ['Confirmar Comprador', 'Confirmar Captador', 'Confirmar Proprietário']) {
    assert.match(html, new RegExp('class="btn contorno feito[^"]*"[^>]*><span aria-hidden="true">✅</span>' + nome + '</button>'),
      nome + ' aparece como feito em #/visita');
  }
});

test('Realizada (03) só depois da mensagem ao corretor e do resultado enviado', t => {
  const { w } = modulo(t, 'corretor');
  w.ApiVisitas.atualizar('V-0006', r => { r.dia = '01/01/2020'; r.hora = ['10:00']; });
  w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario');
  w.ApiVisitas.acoes.confirmarCaptador('V-0006', 'corretor');
  w.ApiVisitas.acoes.confirmarUsuario('V-0006', 'comprador');
  assert.equal(w.ApiVisitas.achar('V-0006').status, 2);
  assert.match(w.ApiVisitas.acoes.realizar('V-0006').erro || '', /não recebeu a mensagem/);
  assert.match(w.ApiVisitas.acoes.relatorio('V-0006', { nota: 5 }).erro || '', /não recebeu a mensagem/);
  w.ApiVisitas.atualizar('V-0006', r => { r.avaliacaoEnviadaEm = '02/01/2020 10:00'; });
  assert.equal(w.ApiVisitas.acoes.relatorio('V-0006', { nota: 5 }).erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').status, 3);
});

test('catálogo de mensagens padrão de visitas entra em Mensagens ADM Interno', t => {
  const { w } = modulo(t, 'adm');
  const lista = w.LS.mensagensPadrao.lista().filter(m => m.chave.startsWith('visitas:'));
  assert.ok(lista.length >= 27);
  assert.equal(new Set(lista.map(m => m.codigo)).size, lista.length);
  assert.ok(lista.every(m => /^\d{4}$/.test(m.codigo)), 'todas têm número no catálogo');
});
