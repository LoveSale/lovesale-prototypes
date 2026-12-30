/* Visita ao Imóvel — router (LS.app), telas, permissões por tela e padrão do kit. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const DIR = path.resolve(__dirname, '../app/dashboard/visitas');

const SESSOES = {
  comprador: ['ls-compradores-v1:sessao', JSON.stringify({ id: 'CP-0001', nome: 'Visitante Love Sale' })],
  corretor: ['ls-corretores-v1:sessao', JSON.stringify({ email: 'crt@lovesale.com', reg: 'CRT-0001' })],
  lider: ['ls-lideres-v1:sessao', JSON.stringify({ email: 'lid@lovesale.com', reg: 'LID-0001' })],
  proprietario: ['ls-proprietarios-v1:sessao', JSON.stringify({ email: 'roberto.nogueira@example.invalid', reg: 'PR-0001' })],
  adm: ['ls-homepage-sessao-v2', JSON.stringify({ id: 'gestor', role: 'SUPERADM' })]
};
function entrar(w, papel) {
  Object.keys(SESSOES).forEach(p => w.localStorage.removeItem(SESSOES[p][0]));
  if (papel && SESSOES[papel]) w.localStorage.setItem(...SESSOES[papel]);
  w.FluxoApp.perfil = w.PerfilVisitas.atual();
}
function modulo(t, sufixo = '', papel = '') {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/app/dashboard/visitas/index.html' + sufixo,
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
  return { w, html, abrir };
}


test('tabela de rotas abre as telas do fluxo sem undefined', t => {
  const { abrir } = modulo(t);
  const cases = [
    ['', 'comprador', /PEDIDO DE VISITA/],
    ['pedido', 'comprador', /PEDIDO DE VISITA/],
    ['mensagens', 'comprador', /Mensagens/],
    ['pedidos', 'corretor', /Pedidos de visitas/],
    ['corretor', 'corretor', /Pedidos de visitas/],
    ['visita/V-0005', 'corretor', /ÁREA DE SERVIÇO/],
    ['visita/V-0003', 'proprietario', /ÁREA DE SERVIÇO/],
    ['proprietario/V-0003', 'proprietario', /ÁREA DE SERVIÇO/],
    ['detalhes/V-0003', 'proprietario', /ÁREA DE SERVIÇO/],
    ['cancelamento/V-0003', 'proprietario', /Cancelamento da visita/],
    ['visita/V-9999', 'corretor', /Visita não encontrada/]
  ];
  for (const [rota, perfil, esperado] of cases) {
    const html = abrir(rota, perfil);
    assert.ok(html.length > 200, rota + ': tela vazia');
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, rota);
    assert.match(html, esperado, rota);
  }
});


test('cargo vem da conta logada (Quem sou eu), sem Ver como nem ?perfil=', t => {
  const site = modulo(t);
  assert.equal(site.w.FluxoApp.perfil, 'comprador');
  assert.doesNotMatch(site.abrir(''), /Ver como:|visitas-cargo/);

  const adm = modulo(t, '', 'adm');
  assert.equal(adm.w.FluxoApp.perfil, 'adm');
  const corretor = modulo(t, '', 'corretor');
  assert.equal(corretor.w.FluxoApp.perfil, 'corretor');
  const lider = modulo(t, '', 'lider');
  assert.equal(lider.w.FluxoApp.perfil, 'lider');

  // Trocar de conta (Quem sou eu) muda o cargo sem query string.
  entrar(corretor.w, 'adm');
  assert.equal(corretor.w.FluxoApp.perfil, 'adm');
  entrar(corretor.w, 'comprador');
  assert.equal(corretor.w.FluxoApp.perfil, 'comprador');

  // Rotas legadas de proprietário ainda abrem como proprietário.
  const dono = modulo(t, '#/proprietario/V-0003');
  assert.equal(dono.w.FluxoApp.perfil, 'proprietario');
});

test('confirmação do proprietário marca botão feito e mantém status 01 enquanto faltam perfis', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  const antes = abrir('pedidos');
  const linha = antes.split('</tr>').find(parte => parte.includes('data-id="V-0006"')) || '';
  assert.match(linha, /data-acao="fluxo-confirmar-proprietario"/);
  assert.match(linha, /g-bloq/, 'corretor não aciona confirmação do proprietário');
  assert.equal(w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').confirmacoes.proprietario, true);
  const depois = abrir('pedidos').split('</tr>').find(parte => parte.includes('data-id="V-0006"')) || '';
  assert.match(depois, /<button type="button" class="gb feito bloqueado" data-balao="fluxo-confirmar-proprietario"[^>]*><span aria-hidden="true">✅<\/span>Confirmar Proprietário<\/button>/,
    'proprietário confirmado pinta só o seu botão, mantendo rótulo e ✅');
  assert.match(depois, /Confirmar Proprietário/, 'rótulo permanece fixo após confirmação');
  assert.equal(w.ApiVisitas.acoes.confirmarCaptador('V-0006', 'corretor').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').status, 1, 'status 02 exige os três perfis restantes');
});

test('Imóveis similares é sugestão do comprador, sem envio ao corretor', t => {
  const { w, abrir } = modulo(t);
  abrir('visita/V-0005', 'comprador');
  const grade = abrir('pedidos', 'comprador');
  assert.match(grade, /data-act="fluxo-modal-similares"/, 'comprador vê Imóveis similares');
  const corretor = abrir('pedidos', 'corretor');
  assert.doesNotMatch(corretor, /data-act="fluxo-modal-similares"/, 'corretor não vê Imóveis similares');
  const cfg = w.PaginasVisitas.modal('similares', 'V-0005');
  assert.match(cfg.titulo, /IMÓVEIS SIMILARES/);
  assert.equal(cfg.botoes.length, 1, 'só o botão de encerrar a sugestão');
});

test('#/avaliar: página separada do corretor, coluna única, só após a visita', t => {
  const { w, abrir } = modulo(t);
  const gradeCorretor = abrir('pedidos', 'corretor');
  for (const id of ['V-0006', 'V-0005', 'V-0004', 'V-0003', 'V-0002', 'V-0001']) {
    assert.match(gradeCorretor, new RegExp('data-act="fluxo-avaliar-visita"[^>]*data-id="' + id + '"'),
      'corretor vê Avaliar visita no status ' + w.ApiVisitas.achar(id).status);
  }
  const gradeComprador = abrir('pedidos', 'comprador');
  assert.doesNotMatch(gradeComprador, /data-act="fluxo-avaliar-visita"/, 'comprador não avalia');

  // Página: formulário em coluna única, todos os campos do relatório.
  // V-0003 (status 3, data/hora passada) libera o formulário.
  const html = abrir('avaliar/V-0003', 'corretor');
  assert.equal(w.LS.app.tela().id, 'avaliar');
  assert.match(html, /data-forma="avaliar"/);
  assert.match(html, /class="campos"/);
  assert.doesNotMatch(html, /class="secao"|class="ficha"/, '1 coluna, sem seções');
  const ordem = ['preco', 'gostou', 'naoGostou', 'interesse', 'decisor', 'notaImovel', 'limpeza', 'sugestaoPreco', 'objeto'];
  let anterior = -1;
  for (const id of ordem) {
    const pos = html.indexOf('data-f="' + id + '"');
    assert.ok(pos > anterior, 'campo ' + id + ' na ordem');
    anterior = pos;
  }
  // Campos de texto livre (textarea) no final.
  const primeiroTexto = html.indexOf('<textarea');
  assert.ok(primeiroTexto > html.indexOf('data-f="preco"'), 'textboxes após as escolhas');
  assert.doesNotMatch(html, /<div class="rot">\d+\.\s/, 'sem numeração nos rótulos');

  // Outro perfil: carta padrão com Voltar, sem formulário.
  const bloqueado = abrir('avaliar/V-0003', 'comprador');
  assert.match(bloqueado, /lsm-carta/);
  assert.match(bloqueado, /Somente o corretor/);
  assert.match(bloqueado, /Voltar/);
  assert.doesNotMatch(bloqueado, /data-forma="avaliar"/);
});

test('#/avaliar: envio finaliza a visita e libera só após data/hora (último horário)', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  // Trava: só depois de confirmada e realizada (status 3).
  const bloqueio = abrir('avaliar/V-0006', 'corretor');
  assert.match(bloqueio, /confirmada e realizada/, 'bloqueia pedido pendente');
  assert.match(w.ApiVisitas.acoes.relatorio('V-0006', {}).erro || '', /confirmada e realizada/);

  // Data de hoje: o último horário decide. Um horário ainda não atingido → bloqueia;
  // com último horário 00:02 (já passado) → libera. Sem depender da hora do teste.
  const agora = new Date();
  const hoje = [agora.getDate(), agora.getMonth() + 1, agora.getFullYear()]
    .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
  const futuro = String(Math.min(agora.getHours() + 1, 23)).padStart(2, '0') + ':59';
  w.ApiVisitas.atualizar('V-0004', r => { r.dia = hoje; r.hora = ['00:01', futuro]; r.status = 3; });
  assert.match(w.ValidacaoVisitas.visitaAindaNaoAconteceu(w.ApiVisitas.achar('V-0004')) || '', /ainda não aconteceu/,
    'último horário (' + futuro + ') ainda não passou: bloqueado');
  w.ApiVisitas.atualizar('V-0004', r => { r.hora = ['00:01', '00:02']; });
  assert.equal(w.ValidacaoVisitas.visitaAindaNaoAconteceu(w.ApiVisitas.achar('V-0004')), '',
    'último horário (00:02) já passou: liberado');

  // V-0003 tem data/hora passada: envio finaliza (status 3) e grava as respostas.
  assert.equal(w.ApiVisitas.achar('V-0003').status, 3);
  const ret = w.ApiVisitas.acoes.relatorio('V-0003', { nota: 5 });
  assert.equal(ret.erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0003').relatorioCorretor.nota, 5);
  assert.equal(w.ApiVisitas.achar('V-0003').resultadoCorretorEnviado, true);
});


test('data e horários: hoje é válido, passado não; horários de hoje não podem ter passado', t => {
  const { w, abrir } = modulo(t);
  const erro = w.ValidacaoVisitas.erroData;
  const erroHoras = w.ValidacaoVisitas.erroHoras;
  const data = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getDate(), d.getMonth() + 1, d.getFullYear()]
      .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
  };
  assert.equal(erro(data(1)), '', 'amanhã é válido');
  assert.equal(erro(data(0)), '', 'hoje é válido');
  assert.match(erro(data(-1)), /a partir de hoje/, 'ontem é inválido');
  assert.match(erro('31/02/2027'), /inexistente/, 'data impossível é inválida');

  // Horários passados só importam quando a data é hoje.
  assert.equal(erroHoras(data(1), ['00:00']), '', 'em data futura, horário cedo é válido');
  assert.match(erroHoras(data(0), ['00:01']), /anteriores ao atual/, 'horário passado hoje é inválido');

  // Envio recusa data passada e horário passado de hoje.
  assert.match(w.ApiVisitas.acoes.pedido({ dia: data(-1), hora: ['10:00'], pessoas: '2' }).erro || '',
    /a partir de hoje/, 'envio recusa data passada');
  assert.match(w.ApiVisitas.acoes.pedido({ dia: data(0), hora: ['00:01'], pessoas: '2' }).erro || '',
    /anteriores ao atual/, 'envio recusa horário passado hoje');

  // Erro aparece no campo de data ao perder o foco.
  abrir('');
  const campo = w.document.querySelector('[data-f="dia"]');
  assert.ok(campo, 'campo de data renderizado');
  campo.value = data(-1);
  campo.dispatchEvent(new w.Event('focusout', { bubbles: true }));
  const erroNoCampo = campo.closest('.campo')?.querySelector('.erro');
  assert.match(erroNoCampo?.textContent || '', /a partir de hoje/, 'erro mostrado no campo ao sair');
  assert.ok(campo.classList.contains('err'), 'campo marcado como inválido');

  campo.value = data(0);
  campo.dispatchEvent(new w.Event('focusout', { bubbles: true }));
  assert.equal(campo.closest('.campo')?.querySelector('.erro'), null, 'hoje aceito: erro removido');
});

test('#/avaliar: clicar nas chips e nos campos atualiza o rascunho e aparece marcado', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('avaliar/V-0003', 'corretor');

  const chip = w.document.querySelector('[data-act="chip"][data-f="notaImovel"][data-v="5"]');
  assert.ok(chip, 'chips do formulário renderizadas');

  chip.click();
  assert.equal(w.FluxoApp.formRelatorio.notaImovel, '5', 'clique grava no rascunho do corretor');
  assert.ok(w.document.querySelector('[data-f="notaImovel"][data-v="5"]').classList.contains('on'),
    'chip aparece marcada após o clique');

  w.document.querySelector('[data-f="interesse"][data-v="Fazer proposta"]').click();
  assert.deepEqual([...w.FluxoApp.formRelatorio.interesse], ['Fazer proposta']);
  assert.ok(w.document.querySelector('[data-f="interesse"][data-v="Fazer proposta"]').classList.contains('on'),
    'chip de interesse aparece marcada');

  const area = w.document.querySelector('[data-f="sugestaoPreco"]');
  area.value = 'R$ 800.000';
  area.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(w.FluxoApp.formRelatorio.sugestaoPreco, 'R$ 800.000');
});

test('Análise de crédito do corretor disponível em todos os status de pedido', t => {
  const { w, abrir } = modulo(t);
  // V-0006=01, V-0004=02, V-0003=03, V-0002=04, V-0001=05.
  for (const id of ['V-0006', 'V-0004', 'V-0003', 'V-0002', 'V-0001']) {
    const r = w.ApiVisitas.achar(id);
    const grade = abrir('pedidos', 'corretor');
    const botao = new RegExp('data-act="fluxo-credito"[^>]*data-id="' + id + '"|data-id="' + id + '"[^>]*data-act="fluxo-credito"');
    assert.match(grade, botao, 'corretor vê Análise de crédito no status ' + r.status);
  }
  // E o envio funciona até em pedido recusado/cancelado.
  for (const id of ['V-0002', 'V-0001']) {
    const ret = w.ApiVisitas.acoes.credito(id);
    assert.equal(ret.erro, undefined, 'envio de crédito no status ' + w.ApiVisitas.achar(id).status + ': ' + ret.erro);
  }
});

test('pedido pendente: Confirmar e Recusar sempre presentes; um só botão de desistência', t => {
  const { w } = modulo(t);
  const botoesDe = (id, perfil) => {
    const B = w.BotoesVisitas;
    return B.pedidos(perfil, w.ApiVisitas.achar(id)).map(b => b.id);
  };
  for (const perfil of ['corretor', 'proprietario']) {
    assert.ok(botoesDe('V-0006', perfil).includes('confirmar-captador'), perfil + ': Confirmar do Captador presente');
    assert.ok(botoesDe('V-0006', perfil).includes('confirmar-proprietario'), perfil + ': Confirmar do Proprietário presente');
    assert.ok(botoesDe('V-0006', perfil).includes('cancelarPedido'), perfil + ': Recusar presente');
    assert.ok(botoesDe('V-0005', perfil).includes('confirmar-captador'), perfil + ': Confirmar permanece após uso');
    assert.equal(botoesDe('V-0005', perfil).filter(id => id === 'cancelar').length, 0, 'sem botão Cancelar separado');
  }
  assert.ok(botoesDe('V-0004', 'corretor').includes('resultado'), 'Avaliar visita no lugar de Finalizar');
});

test('ação única: botão fica feito e clique repetido abre carta com o motivo', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('pedidos', 'corretor');

  // V-0005 já teve a confirmação do corretor: botão aparece marcado.
  const cfg = w.BotoesVisitas.pedidos('corretor', w.ApiVisitas.achar('V-0005'));
  const confirmar = cfg.find(b => b.id === 'confirmar-captador');
  assert.ok(confirmar && confirmar.confirmado, 'Confirmação do Captador presente e pintada');

  // Clique repetido: a API barra e a carta padrão é aberta no #modal.
  w.LS.acoes['fluxo-confirmar-captador']({ dataset: { id: 'V-0005' } });
  const modal = w.document.getElementById('modal');
  assert.equal(modal.hidden, false, 'modal aberto');
  assert.match(modal.innerHTML, /AÇÃO NÃO POSSÍVEL/, 'carta explica que não é possível');
  assert.match(modal.innerHTML, /já foi registrada/, 'com o motivo');
});

test('desistência e Confirmar sempre presentes, mesmo após encerrar', t => {
  const { w } = modulo(t);
  const idsDe = (id, perfil) => w.BotoesVisitas.pedidos(perfil, w.ApiVisitas.achar(id)).map(b => b.id);
  for (const perfil of ['corretor', 'proprietario']) {
    for (const id of ['V-0006', 'V-0005', 'V-0004', 'V-0003', 'V-0002', 'V-0001']) {
      assert.ok(idsDe(id, perfil).includes('cancelarPedido'), perfil + '/' + id + ': desistência presente');
      assert.ok(idsDe(id, perfil).includes('confirmar-usuario'), perfil + '/' + id + ': Confirmar Comprador presente');
      assert.ok(idsDe(id, perfil).includes('confirmar-captador'), perfil + '/' + id + ': Confirmar Captador presente');
      assert.ok(idsDe(id, perfil).includes('confirmar-proprietario'), perfil + '/' + id + ': Confirmar Proprietário presente');
      assert.equal(idsDe(id, perfil).includes('confirmar-vendedor'), false, perfil + '/' + id + ': sem Confirmar Vendedor');
    }
  }
  assert.ok(!idsDe('V-0002', 'corretor').includes('cancelar'), 'nenhum botão Cancelar separado');
});

test('pedido já cancelado: página de cancelamento abre com as respostas para editar', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-cancelar']({ dataset: { id: 'V-0002' } }); // cancelado
  assert.equal(w.LS.rota(), 'cancelamento/V-0002', 'botão navegou para a página');
  w.LS.render();
  const html = w.document.getElementById('app').innerHTML;
  assert.match(html, /data-act="fluxo-enviar-cancelamento"/, 'formulário aberto para editar');
  assert.doesNotMatch(html, /lsm-carta/, 'sem carta de bloqueio');
});

test('recusa e cancelamento levam ambos à tela de recusa', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-cancelar']({ dataset: { id: 'V-0006' } }); // pendente
  assert.equal(w.LS.rota(), 'cancelamento/V-0006');
  w.LS.acoes['fluxo-cancelar']({ dataset: { id: 'V-0004' } }); // confirmado
  assert.equal(w.LS.rota(), 'cancelamento/V-0004');
});

test('botão de cancelamento é sempre rotulado Cancelar Pedido', t => {
  const { w } = modulo(t);
  const nome = id => w.BotoesVisitas.pedidos('corretor', w.ApiVisitas.achar(id))
    .find(b => b.id === 'cancelarPedido').nome;
  assert.equal(nome('V-0006'), 'Cancelar Pedido', 'pedido pendente');
  assert.equal(nome('V-0005'), 'Cancelar Pedido', 'pedido pendente');
  assert.equal(nome('V-0004'), 'Cancelar Pedido', 'visita confirmada');
});

test('botões de ação mostram carta padrão; Mensagem leva ao módulo com destinatários', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  const modal = w.document.getElementById('modal');
  const abrirCarta = act => {
    modal.hidden = true;
    modal.innerHTML = '';
    w.LS.acoes[act]({ dataset: { id: 'V-0003' } });
    assert.equal(modal.hidden, false, act + ': carta aberta');
    assert.match(modal.innerHTML, /lsm-carta/, act + ': desenho padrão');
  };
  for (const act of ['fluxo-confirmar-captador', 'fluxo-credito', 'fluxo-enviar-comprador'])
    abrirCarta(act);

  // Maps abre só o Google Maps, sem carta, com o endereço da loja linkada.
  modal.hidden = true;
  modal.innerHTML = '';
  let urlAberta = '';
  const origemOpen = w.open;
  w.open = u => { urlAberta = u; };
  w.LS.acoes['fluxo-abrir-maps']({ dataset: { id: 'V-0003' } });
  w.open = origemOpen;
  assert.equal(modal.hidden, true, 'Maps não abre carta');
  assert.match(urlAberta, /google\.com\/maps\/search/, 'abre o Google Maps');
  assert.match(decodeURIComponent(urlAberta), /Av\. Ana Costa, 210/, 'endereço da loja LJ-0101');

  // Mensagem: leva ao módulo de mensagens com os 4 destinatários do pedido.
  w.LS.acoes['fluxo-mensagem']({ dataset: { id: 'V-0003' } });
  assert.equal(w.location.hash, '#/mensagens/V-0003');
  w.LS.render();
  const tela = w.document.getElementById('app').innerHTML;
  assert.match(tela, /Escolha com quem você quer conversar/);
  assert.deepEqual([...w.BotoesVisitas.destinatarios(w.ApiVisitas.achar('V-0003')).map(d => d.papel)],
    ['Comprador', 'Captador', 'Proprietário', 'Vendedor']);
});

test('avaliação: mensagem antes de voltar ao grid; reenvio só se houve alteração', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('avaliar/V-0012', 'corretor'); // status 3, data/hora passada
  Object.assign(w.FluxoApp.formRelatorio, {
    notaImovel: '4', limpeza: '4', interesse: 'Fazer proposta',
    preco: 'Justo para o mercado', decisor: 'Sim'
  });
  w.LS.acoes['fluxo-enviar-avaliacao']({ dataset: { id: 'V-0012' } });
  assert.equal(w.LS.rota(), 'avaliar/V-0012', 'não saiu da página antes de ver a mensagem');
  const modal = w.document.getElementById('modal');
  assert.equal(modal.hidden, false, 'carta aberta');
  assert.match(modal.innerHTML, /AVALIAÇÃO|RELATÓRIO ENVIADO/i);
  assert.equal(w.ApiVisitas.achar('V-0012').resultadoCorretorEnviado, true);

  // Mesmos dados: reenvio barrado.
  const repetido = w.ApiVisitas.acoes.relatorio('V-0012', {
    nota: 4, limpeza: 4, interesse: 'Fazer proposta', preco: 'Justo para o mercado', decisor: 'Sim'
  });
  assert.match(repetido.erro || '', /nada foi alterado/, 'sem alteração não reenvia');

  // Dado alterado: reenvio permitido e sinalizado.
  const alterado = w.ApiVisitas.acoes.relatorio('V-0012', {
    nota: 5, limpeza: 4, interesse: 'Fazer proposta', preco: 'Justo para o mercado', decisor: 'Sim'
  });
  assert.equal(alterado.erro, undefined);
  assert.equal(alterado.reenvio, true, 'marca reenvio');
  assert.equal(w.ApiVisitas.achar('V-0012').relatorioCorretor.nota, 5);
});

test('grid mostra PEDIDO PENDENTE enquanto nem todos confirmaram', t => {
  const { w, abrir } = modulo(t);
  const linha = (html, id) => html.split('</tr>').find(parte => parte.includes('data-id="' + id + '"')) || '';
  const gradeCorretor = abrir('pedidos', 'corretor');
  // A nova regra mantém PEDIDO PENDENTE até os 3 perfis confirmarem.
  for (const id of ['V-0006', 'V-0005', 'V-0016']) {
    assert.match(linha(gradeCorretor, id), /PEDIDO PENDENTE/, id + ' ainda não tem as 3 confirmações');
  }
  // Comprador em #/meus-pedidos vê só os seus, com PEDIDO PENDENTE.
  entrar(w, 'comprador');
  w.localStorage.setItem('ls-compradores-v1:sessao', JSON.stringify({ id: 'CP-0001', nome: 'Beatriz Lima Souza' }));
  const gradeComprador = abrir('meus-pedidos');
  assert.match(linha(gradeComprador, 'V-0006'), /PEDIDO PENDENTE/);
  assert.equal(linha(gradeComprador, 'V-0005'), '', 'não vê pedido de outro comprador');
});

test('reset automático após 6h: sem timestamp ou vencido restaura SEED; recente mantém', t => {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const carregar = ts => {
    const dom = new JSDOM(html, {
      url: 'http://localhost/app/dashboard/visitas/index.html',
      runScripts: 'outside-only', virtualConsole: new VirtualConsole()
    });
    t.after(() => dom.window.close());
    if (ts !== null) dom.window.localStorage.setItem('ls-visitas-reset-ts', String(ts));
    dom.window.localStorage.setItem('ls-visitas-v1:cadastros', JSON.stringify([{ id: 'V-9999', status: 1 }]));
    for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g))
      dom.window.eval(fs.readFileSync(path.resolve(DIR, src), 'utf8'));
    return JSON.parse(dom.window.localStorage.getItem('ls-visitas-v1:cadastros'));
  };
  // Sem timestamp: reseta.
  const semTs = carregar(null);
  const seedLen = semTs.length;
  assert.equal(seedLen, 16, 'SEED carregado');
  assert.equal(semTs.length, seedLen, 'sem timestamp voltou ao SEED');
  assert.ok(!semTs.some(r => r.id === 'V-9999'), 'registro manual apagado');

  // Timestamp vencido (> 6h): reseta.
  const vencido = carregar(Date.now() - 7 * 3600 * 1000);
  assert.equal(vencido.length, seedLen, 'timestamp vencido voltou ao SEED');

  // Timestamp recente: mantém os dados e NÃO zera o relógio ao abrir.
  const agora = Date.now();
  const recente = carregar(agora);
  assert.equal(recente.length, 1, 'timestamp recente não reseta');
  assert.equal(recente[0].id, 'V-9999');
});

test('horários incluem Outros com campo livre exigido quando marcado', t => {
  const { w, abrir } = modulo(t);
  const html = abrir('');
  assert.match(html, /data-v="17:00"/, 'opção 17:00');
  assert.match(html, /data-v="Outros"/, 'opção Outros');
  assert.equal(w.document.querySelector('[data-f="horaOutro"]'), null, 'campo livre aparece só quando Outros é marcado');
  assert.equal(Array.from(w.FluxoDados.IMOVEL.horarios).join(','),
    '09:00,10:00,11:00,14:00,15:00,16:00,17:00,Outros', 'horários fixos mais Outros');
  Object.assign(w.FluxoApp.formState, {
    dia: '30/12/2026', hora: ['Outros'], horaOutros: '', pessoas: '2',
    motivo: 'Para comprar', credito: 'Estou comprando à vista'
  });
  assert.ok(w.ValidacaoVisitas.validar(w.FluxoApp.formState).horaOutros, 'Outros sem texto é recusado');
  w.FluxoApp.formState.horaOutros = '17:30';
  assert.equal(w.ValidacaoVisitas.validar(w.FluxoApp.formState).horaOutros, undefined, 'Outros com texto é aceito');
});


test('helper Voltar limpa rascunhos e não retém últimas respostas', t => {
  const { w, abrir } = modulo(t);
  Object.assign(w.FluxoApp.formState, { pessoas: '9', observacao: 'Última resposta' });
  Object.assign(w.FluxoApp.formRelatorio, { notaImovel: '5' });
  abrir('');
  w.LS.acoes['visitas-voltar']();
  assert.equal(w.LS.rota(), 'pedidos', 'sem histórico externo, vai ao grid');
  assert.equal(w.FluxoApp.formState.pessoas, '', 'rascunho do pedido limpo');
  assert.equal(w.FluxoApp.formState.observacao, '', 'observação limpa');
  assert.equal(w.FluxoApp.formRelatorio.notaImovel, '', 'rascunho da avaliação limpo');
});



test('avaliação: trava de respostas iguais entre gostou e não gostou', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  abrir('avaliar/V-0003');
  const f = w.FluxoApp.formRelatorio;
  Object.assign(f, {
    notaImovel: '5', limpeza: '5', interesse: ['Fazer proposta'], preco: 'Justo para o mercado',
    decisor: 'Sim', gostou: ['Localização'], naoGostou: ['Localização']
  });
  assert.match(w.ValidacaoVisitas.validarRelatorio(f) || '', /mesma opção/, 'trava detecta repetição');
  w.LS.acoes['fluxo-enviar-avaliacao']({ dataset: { id: 'V-0003' } });
  assert.match(w.document.getElementById('modal').innerHTML, /mesma opção/, 'carta explica o motivo');
  f.naoGostou = ['Preço'];
  assert.equal(w.ValidacaoVisitas.validarRelatorio(f), '', 'sem repetição libera');
});

test('busca do grid filtra enquanto digita, sem perder o campo', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  const html = abrir('pedidos');
  const campo = w.document.querySelector('[data-gbusca]');
  assert.ok(campo, 'campo de busca no grid');
  const total = (html.match(/data-id="V-/g) || []).length;
  assert.ok(total > 1, 'pedidos no grid');

  const nome = w.ApiVisitas.achar('V-0006').comprador;
  campo.value = nome;
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
  const filtrado = w.document.getElementById('app').innerHTML;
  assert.equal(w.FluxoApp.buscaPedidos, nome, 'termo guardado no estado');
  assert.ok((filtrado.match(/data-id="V-/g) || []).length < total, 'filtragem aconteceu ao digitar');
  assert.match(filtrado, new RegExp('data-id="V-0006"'), 'mostra o pedido do nome buscado');
  assert.equal(w.document.querySelector('[data-gbusca]').value.toLowerCase(), nome.toLowerCase(),
    'campo mantém o que foi digitado');
  assert.equal(w.document.activeElement, w.document.querySelector('[data-gbusca]'), 'foco preservado');

  const campo2 = w.document.querySelector('[data-gbusca]');
  campo2.value = '';
  campo2.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal((w.document.getElementById('app').innerHTML.match(/data-id="V-/g) || []).length, total,
    'limpar a busca restaura todos os pedidos');
});

test('área de trabalho: visitas ficam só na seção própria, por cargo, sem duplicar na rotina', t => {
  const { w } = modulo(t);
  assert.ok(!/Visitas do dia|Novo Pedido|Meus pedidos|Grid de Pedidos/.test(w.LS.ui.rotinaCards()),
    'rotina sem botões de visitas');
  const botoesDe = papel => {
    entrar(w, papel);
    const area = w.LS.ui.areaTrabalho({ usuario: 'Teste', cargo: 'Teste', cadastro: '', mensagens: false });
    const rotina = area.split('<section class="area-secao" aria-labelledby="area-rotina">')[1].split('</section>')[0];
    const secao = area.split('<section class="area-secao" aria-labelledby="area-visitas">')[1].split('</section>')[0];
    const cards = s => [...s.matchAll(/<a class="qcard area-card" href="([^"]+)"><span class="area-card-emoji"[^>]*>[^<]+<\/span><strong>([^<]+)<\/strong>/g)]
      .map(m => m[2]);
    return { rotina: cards(rotina), secao: cards(secao), total: (area.match(/app\/dashboard\/visitas\/index\.html/g) || []).length };
  };
  for (const papel of ['adm', 'proprietario', 'corretor', 'lider', 'comprador']) {
    const { rotina, secao, total } = botoesDe(papel);
    assert.ok(!rotina.some(b => /Pedido|Visitação/.test(b)), papel + ': nada de visitas na rotina');
    assert.ok(secao.includes('Nova Visitação'), papel + ': Nova Visitação');
    assert.ok(secao.includes('Minhas Visitações'), papel + ': Minhas Visitações');
    assert.equal(secao.includes('Visitações'), ['adm', 'proprietario', 'corretor', 'lider'].includes(papel),
      papel + ': grid Visitações');
    assert.equal(total, secao.length, papel + ': nenhum botão de visitas duplicado na página');
  }
  assert.ok(!w.LS.visitasOpcoes, 'sem tela de opções/pop-up');
});

test('botão Imóvel abre a ficha do imóvel em Lojas Comerciais', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  abrir('pedidos');
  let aberta = '';
  w.open = url => { aberta = url; };
  w.LS.acoes['fluxo-abrir-imovel']({ dataset: { id: 'V-0006' } });
  assert.match(aberta, /app\/dashboard\/lojas\/index\.html#\/imovel\/LJ-0101\/final/, 'vai à ficha/anúncio da loja');
  const baloes = fs.readFileSync(path.resolve(DIR, '../../../lib/baloes-textos.js'), 'utf8');
  assert.doesNotMatch(baloes, /"fluxo-abrir-imovel": "[^"]*em construção/, 'balão não fala mais em construção');
});

test('Proprietário no Quem sou eu: role com conta demo e confirmação da visita', t => {
  const { w, abrir } = modulo(t, '', 'proprietario');
  const base = path.resolve(DIR, '../../../');
  w.eval(fs.readFileSync(path.join(base, 'prototipo/contas-demo.js'), 'utf8'));
  const role = w.LS.contasDemo.obter('proprietario');
  assert.equal(role.nome, 'Proprietário', 'role no Quem sou eu');
  assert.equal(role.demo, 'PR-0001', 'conta demo');
  assert.equal(role.sessao().reg, 'PR-0001', 'sessão fictícia da conta demo');
  assert.equal(w.LS.contasDemo.atual().papel.codigo, 'proprietario', 'conta logada é proprietário');
  assert.equal(w.LS.visitasPapel(), 'proprietario', 'kit reconhece a sessão');
  assert.equal(w.FluxoApp.perfil, 'proprietario', 'módulo reconhece a conta de proprietário');
  const linha = abrir('pedidos').split('</tr>').find(p => p.includes('data-id="V-0006"')) || '';
  assert.match(linha, /data-act="fluxo-confirmar-proprietario"/, 'proprietário vê Confirmar do Proprietário');
  assert.equal(w.ApiVisitas.acoes.confirmarProprietario('V-0006', 'proprietario').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').confirmacoes.proprietario, true);
});

test('enviar pedido: carta V01 com botão ok e navega ao grid só ao clicar', t => {
  const { w, abrir } = modulo(t, '', 'comprador');
  abrir('');
  Object.assign(w.FluxoApp.formState, {
    dia: '31/12/2026', hora: ['10:00'], pessoas: '2', motivo: 'Para comprar', credito: 'Estou comprando à vista'
  });
  w.LS.acoes['fluxo-enviar-pedido']();
  const carta = w.document.getElementById('modal');
  assert.match(carta.innerHTML, /PEDIDO DE VISITA ENVIADO/, 'título da carta');
  assert.match(carta.innerHTML, /Favor aguardar mensagem de confirmação/, 'texto padrão');
  assert.match(carta.innerHTML, /👉 ok</, 'botão ok');
  assert.equal(w.LS.rota(), '', 'ainda não navegou');
  w.LS.acoes['lsm-fechar']();
  assert.equal(w.LS.rota(), 'pedidos', 'vai ao grid ao clicar em OK');
});

test('formulário: horários em chips e data abre vazia', t => {
  const { abrir } = modulo(t);
  const html = abrir('');
  assert.match(html, /data-f="hora"/, 'campo de horários');
  assert.doesNotMatch(html, /Outro horário/, 'sem campo livre de horário');
  assert.match(html, /<input[^>]*data-f="dia"[^>]*value=""/, 'data sem valor padrão');
});

test('grid: nome do comprador nunca aparece como e-mail', t => {
  const { w, abrir } = modulo(t, '', 'adm');
  assert.equal(w.PerfilVisitas.nomeLimpo('corretor@example.invalid', 'Comprador'), 'Comprador');
  const html = abrir('pedidos');
  assert.ok(!/class="nm">[^<]*@example\.invalid/.test(html), 'sem e-mail na coluna de nome');
});

test('utilitários do kit: Preencher só completa o que falta e Reiniciar limpa rascunhos', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  assert.equal(w.LS.app.podeReiniciar(), true);

  abrir('pedidos');
  assert.equal(w.LS.app.podePreencher(), false, 'sem Preencher no grid');

  abrir('');
  assert.equal(w.LS.app.podePreencher(), true, 'Preencher no C01');
  w.FluxoApp.formState.pessoas = '7';
  w.LS.app.preencher();
  const pedido = w.FluxoApp.formState;
  assert.equal(pedido.pessoas, '7', 'não sobrescreve resposta já digitada');
  assert.equal(Array.from(pedido.hora).join(' · '), '10:00', 'preenche horário válido');
  assert.equal(pedido.motivo, 'Para comprar');
  assert.equal(Object.keys(w.ValidacaoVisitas.validar(pedido) || {}).length, 0, 'pedido preenchido é válido');

  abrir('cancelamento/V-0006');
  assert.equal(w.LS.app.podePreencher(), true, 'Preencher no cancelamento');
  w.LS.app.preencher();
  assert.equal(w.FluxoApp.formCancelamento.motivoRecusa, 'Dia ocupado');
  assert.ok(w.FluxoApp.formCancelamento.textoRecusa, 'explicação preenchida');

  abrir('avaliar/V-0003');
  assert.equal(w.LS.app.podePreencher(), true, 'Preencher na avaliação');
  w.LS.app.preencher();
  assert.equal(w.ValidacaoVisitas.validarRelatorio(w.FluxoApp.formRelatorio), '', 'sem respostas repetidas');
  assert.equal(w.FluxoApp.formRelatorio.notaImovel, '5');

  abrir('pedidos');
  w.FluxoApp.buscaPedidos = 'Beatriz';
  w.LS.app.reiniciar();
  assert.equal(w.LS.rota(), '', 'reiniciar volta ao formulário');
  assert.equal(w.FluxoApp.buscaPedidos, '', 'busca limpa');
  assert.equal(w.FluxoApp.formState.pessoas, '', 'rascunho do pedido limpo');
  assert.equal(w.FluxoApp.formCancelamento.motivoRecusa, '', 'rascunho do cancelamento limpo');
});

test('Maps: destinatários mudam no modal da C02 e o envio usa essa escolha', t => {
  const { w, abrir } = modulo(t);
  abrir('visita/V-0005', 'corretor');
  const cfg = w.PaginasVisitas.modal('maps', 'V-0005');
  w.LS.modal(cfg);
  const html = w.document.getElementById('modal').innerHTML;
  assert.match(html, /data-f="envPara"/);
  assert.doesNotMatch(html, /data-f="envComprador"|data-f="envLider"/, 'sem Sim/Não por destinatário');
  const chip = w.document.querySelector('[data-act="chip"][data-f="envPara"][data-v="Líder"]');
  chip.click();
  assert.deepEqual([...w.FluxoApp.formState.envPara], ['Líder']);
  assert.ok(chip.classList.contains('on'), 'chip aparece marcada após o clique');
});

test('Regra 1: ADM e líder só veem a C02, sem editar nem enviar', t => {
  const { abrir } = modulo(t);
  for (const perfil of ['adm', 'lider']) {
    const html = abrir('visita/V-0005', perfil);
    assert.match(html, /inp-trav/, perfil + ': campos em só leitura');
    const corpo = html.match(/<main[\s\S]*?<\/main>/)?.[0] || '';
    assert.doesNotMatch(corpo, /class="inp"/, perfil + ': nenhum campo editável');
    assert.match(html, /data-act="g-bloq"/, perfil + ': confirmações visíveis, mas bloqueadas');
    assert.doesNotMatch(html, /data-act="fluxo-(confirmar|autorizar|credito|recusar|cancelar|finalizar|enviar-comprador)/, perfil + ': nenhum botão de operação');
    assert.match(html, /STATUS DA VISITA/, perfil + ': vê só o status');
    assert.doesNotMatch(html, /AÇÕES · CORRETOR|AÇÕES · PROPRIETÁRIO|AÇÕES · COMPRADOR/, perfil + ': sem cartão de operações');
  }
  for (const perfil of ['corretor', 'adm']) {
    const grade = abrir('corretor', perfil);
    const cabecalhos = (grade.match(/<th[\s>]/g) || []).length;
    const celulas = (grade.match(/<tbody>[\s\S]*?<tr>[\s\S]*?<\/tr>/)?.[0].match(/<td/g) || []).length;
    assert.equal(cabecalhos, celulas, perfil + ': cabeçalho e células alinhados');
  }
  const gridAdm = abrir('corretor', 'adm');
  assert.match(gridAdm, /Status<\/th>/, 'ADM vê a coluna Status');
  assert.match(gridAdm, /class="selo s-/, 'status por selo no grid');
  assert.match(gridAdm, /data-act="fluxo-abrir-visita"/, 'ADM pode abrir os detalhes');
  for (const act of ['fluxo-confirmar-usuario', 'fluxo-confirmar-captador', 'fluxo-confirmar-proprietario', 'fluxo-credito', 'fluxo-cancelar']) {
    assert.doesNotMatch(gridAdm, new RegExp('data-act="' + act + '"[^-]'), 'ADM não opera: ' + act);
  }
  assert.match(gridAdm, /data-act="fluxo-abrir-maps"/, 'ADM também abre o Maps');
  assert.match(gridAdm, /data-act="fluxo-mensagem"/, 'Mensagem disponível para todos');
  assert.match(abrir('corretor', 'corretor'), /class="acoes"/, 'corretor vê as ações no grid');
  assert.match(abrir('corretor', 'adm'), /data-act="fluxo-abrir-visita"/, 'ADM acompanha o grid com acesso de leitura');
});


test('os três perfis confirmam: só então a visita fica confirmada', t => {
  const { w } = modulo(t);
  assert.equal(w.ApiVisitas.acoes.autorizar, undefined, 'ação AUTORIZAR não existe mais');
  assert.equal(w.ApiVisitas.acoes.confirmarVendedor, undefined, 'ação Confirmar Vendedor não existe mais');
  // Pedido chega aos dois ao mesmo tempo (V02 ao corretor e ao proprietário).
  const criado = w.ApiVisitas.acoes.pedido({
    dia: '31/12/2026', hora: ['10:00'], pessoas: '2', motivo: 'Para comprar', credito: 'Estou comprando à vista'
  });
  assert.equal(criado.erro, undefined);
  const id = criado.id;
  const iniciais = w.ApiVisitas.mensagens().filter(m => ['V02', 'pedido-proprietario'].includes(m.cod) && m.reg === id);
  assert.equal(iniciais.length, 2, 'V02 enviada ao corretor e ao proprietário');
  assert.ok(iniciais.some(m => m.para === 'Proprietário'), 'proprietário recebe o pedido junto');

  // Corretor e proprietário confirmam: ainda pendente.
  w.FluxoApp.perfil = 'corretor';
  w.LS.acoes['fluxo-confirmar-captador']({ dataset: { id } });
  assert.equal(w.ApiVisitas.achar(id).confirmacoes.captador, true);
  assert.equal(w.ApiVisitas.achar(id).status, 1, 'falta o comprador');
  w.FluxoApp.perfil = 'proprietario';
  w.LS.acoes['fluxo-confirmar-proprietario']({ dataset: { id } });
  assert.equal(w.ApiVisitas.achar(id).status, 1, 'ainda falta o comprador');

  // Comprador confirma: visita confirmada (02).
  w.FluxoApp.perfil = 'comprador';
  w.LS.acoes['fluxo-confirmar-usuario']({ dataset: { id } });
  const r = w.ApiVisitas.achar(id);
  assert.equal(r.confirmacoes.usuario, true);
  assert.equal(r.status, 2, 'confirmação dos três leva ao status 02');
  const msgs = w.ApiVisitas.mensagens().filter(m => ['V08', 'confirmada-comprador'].includes(m.cod) && m.reg === id);
  assert.equal(msgs.length, 2, 'V08 enviada ao corretor e ao comprador');
  const aoComprador = msgs.find(m => m.para === 'Comprador');
  assert.ok(aoComprador, 'uma V08 é destinada ao comprador');
  assert.match(aoComprador.texto, /visita está confirmada/, 'texto da V08 faz sentido para o comprador');

  // Finalizar (botão da C02) realização: 2 → 3 e V09; depois avaliar.
  assert.equal(w.ApiVisitas.acoes.realizar(id).erro, undefined);
  assert.equal(w.ApiVisitas.achar(id).status, 3, 'visita realizada');
  assert.ok(w.ApiVisitas.mensagens().some(m => m.cod === 'V09' && m.reg === id), 'V09 enviada');
  w.ApiVisitas.atualizar(id, r => { r.dia = '01/01/2020'; r.hora = ['10:00']; });
  assert.equal(w.ApiVisitas.acoes.relatorio(id, { nota: 5 }).erro, undefined, 'avaliação enviada');
});

test('cartas do módulo usam o botão ok e a barra não tem atalhos de pedidos', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  const html = abrir('pedidos');
  assert.doesNotMatch(html, /data-act="visitas-ir-pedidos"|data-act="visitas-ir-formulario"/,
    'sem Grid de pedidos nem Novo Pedido ao lado de Visita de Imóveis');
  assert.match(html, /Visita de Imóveis/, 'título do módulo continua');
  assert.match(w.LS.mensagemHTML({ titulo: 'Teste', texto: 'Texto', botao: 'ok' }), /👉 ok</,
    'cartas do módulo usam ok');
});

test('carta de bloqueio na avaliação não tem botão Voltar dentro da mensagem', t => {
  const { abrir } = modulo(t);
  const html = abrir('avaliar/V-0006', 'corretor');
  assert.match(html, /lsm-carta/, 'carta de bloqueio');
  assert.doesNotMatch(html, /lsm-carta-conteudo[\s\S]*?← Voltar/, 'sem Voltar dentro da carta');
  assert.match(html, /data-act="visitas-voltar"/, 'Voltar continua no topo');
});

test('clicar em Avaliar visita não mostra carta "VISITA REALIZADA"', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-avaliar-visita']({ dataset: { id: 'V-0004' } }); // confirmada (02)
  assert.equal(w.LS.rota(), 'avaliar/V-0004', 'abre a avaliação direto');
  assert.equal(w.document.getElementById('modal').hidden, true, 'sem carta intermediária');
  assert.equal(w.ApiVisitas.achar('V-0004').status, 3, 'visita marcada como realizada');
});

test('enviar cancelamento mostra carta legível e só navega ao clicar em ok', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  abrir('cancelamento/V-0006', 'corretor');
  Object.assign(w.FluxoApp.formCancelamento, { motivoRecusa: 'Dia ocupado', textoRecusa: 'Compromisso imprevisto.' });
  w.LS.acoes['fluxo-enviar-cancelamento']({ dataset: { id: 'V-0006' } });
  assert.equal(w.LS.rota(), 'cancelamento/V-0006', 'não redirecionou antes do ok');
  const carta = w.document.getElementById('modal');
  assert.equal(carta.hidden, false, 'carta aberta');
  assert.match(carta.innerHTML, /👉 ok</, 'botão ok');
  assert.match(carta.innerHTML, /<b>Motivo:<\/b> Dia ocupado — Compromisso imprevisto/, 'texto legível da carta');
  assert.doesNotMatch(carta.innerHTML, /ENVIAR CANCELAMENTO/, 'sem marcador de botão na carta');
  w.LS.acoes['lsm-fechar']();
  assert.equal(w.LS.rota(), 'pedidos', 'só volta ao grid depois de clicar em ok');
});

test('cancelamento: respostas são por pedido e pedido já cancelado pode editar motivo', t => {
  const { w, abrir } = modulo(t, '', 'corretor');
  abrir('cancelamento/V-0006', 'corretor');
  Object.assign(w.FluxoApp.formCancelamento, { motivoRecusa: 'Dia ocupado', textoRecusa: 'Resposta do V-0006' });
  w.FluxoApp.guardarCancelamento('V-0006');
  const htmlOutro = abrir('cancelamento/V-0005', 'corretor');
  assert.ok(!htmlOutro.includes('Resposta do V-0006'), 'respostas não vazam para outro pedido');
  assert.equal(w.FluxoApp.formCancelamento.motivoRecusa, '', 'rascunho do outro pedido começa vazio');
  const htmlVolta = abrir('cancelamento/V-0006', 'corretor');
  assert.ok(htmlVolta.includes('Resposta do V-0006'), 'respostas do pedido são mantidas ao voltar');

  // Pedido já cancelado (04): reenvia com motivo atualizado.
  w.FluxoApp.usarCancelamento('V-0002');
  Object.assign(w.FluxoApp.formCancelamento, { motivoRecusa: 'Dia ocupado', textoRecusa: 'Motivo atualizado.' });
  w.LS.acoes['fluxo-enviar-cancelamento']({ dataset: { id: 'V-0002' } });
  assert.equal(w.ApiVisitas.achar('V-0002').cancelamentoMotivo, 'Dia ocupado — Motivo atualizado.',
    'motivo do cancelamento atualizado');
  assert.equal(w.ApiVisitas.achar('V-0002').status, 4, 'continua cancelado');
});
