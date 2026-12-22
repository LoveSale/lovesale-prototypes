/* Visita ao Imóvel — router (LS.app), telas, permissões por tela e padrão do kit. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const DIR = path.resolve(__dirname, '../app/dashboard/visitas');

function modulo(t, sufixo = '') {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/app/dashboard/visitas/index.html' + sufixo,
    runScripts: 'outside-only',
    virtualConsole: new VirtualConsole()
  });
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(DIR, src), 'utf8'));
  }
  const w = dom.window;
  const abrir = (rota = '', perfil) => {
    if (perfil) w.FluxoApp.perfil = perfil;
    w.history.replaceState(null, '', '#/' + rota);
    w.LS.render();
    return w.document.getElementById('app').innerHTML;
  };
  return { w, html, abrir };
}

test('app.js segue LS.app: render(rota), tela() e título da página', t => {
  const { w, abrir } = modulo(t);
  assert.equal(w.PaginasVisitas.fichaImovel, undefined, 'sem ficha do imóvel neste módulo');
  for (const nome of ['render', 'tela']) assert.equal(typeof w.LS.app[nome], 'function', nome);
  assert.deepEqual({ ...w.LS.app.modulo }, { codigo: 'visitas', nome: 'Visitas', sigla: 'VIS' });

  // A raiz (sem subcaminho e sem ID) sempre abre o C01, qualquer que seja o perfil.
  for (const perfil of ['comprador', 'corretor', 'lider', 'proprietario', 'adm']) {
    const html = abrir('', perfil);
    assert.equal(w.LS.app.tela().id, 'pedido', 'raiz com perfil ' + perfil);
    assert.match(html, /PEDIDO DE VISITA/, 'raiz com perfil ' + perfil + ' mostra o forms');
    assert.doesNotMatch(html, /Detalhes do pedido/, 'raiz não mostra detalhes de pedido sem ID');
  }
  w.FluxoApp.perfil = 'comprador';

  const pedido = abrir('pedido');
  assert.match(pedido, /Ver como:/, 'seletor de cargo no topo');
  assert.match(pedido, /id="visitas-cargo"/, 'select do cargo');
  assert.match(pedido, /Pedido de visita|🏠 PEDIDO DE VISITA/);
  assert.deepEqual(w.LS.app.tela().id, 'pedido');
  assert.equal(w.document.title, 'Love Sale · Pedido de visita');

  // C01 abre com o próximo dia no campo de data; as demais escolhas vêm em branco.
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  assert.equal(w.FluxoApp.formState.dia,
    [amanha.getDate(), amanha.getMonth() + 1, amanha.getFullYear()]
      .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/'), 'dia começa com amanhã');
  for (const id of ['hora', 'pessoas', 'motivo', 'credito']) {
    assert.ok(w.LS.vazio(w.FluxoApp.formState[id]), id + ' começa vazio');
  }
  assert.deepEqual({ ...w.ValidacaoVisitas.validar(w.FluxoApp.formState) }, {
    hora: 'Escolha uma opção.',
    pessoas: 'Preencha este campo.',
    motivo: 'Escolha uma opção.',
    credito: 'Escolha uma opção.',
  });

  const visita = abrir('visita/V-0005', 'corretor');
  assert.match(visita, /ÁREA DE SERVIÇO/);
  assert.deepEqual({ ...w.LS.app.tela() }, { id: 'visita', nome: 'Visita ao imóvel · V-0005' });
  assert.equal(w.document.title, 'Love Sale · Visita ao imóvel · V-0005');
});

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
    ['recusa/V-0003', 'proprietario', /Recusa da visita/],
    ['visita/V-9999', 'corretor', /Visita não encontrada/]
  ];
  for (const [rota, perfil, esperado] of cases) {
    const html = abrir(rota, perfil);
    assert.ok(html.length > 200, rota + ': tela vazia');
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, rota);
    assert.match(html, esperado, rota);
  }
});

test('C02 mostra só o formulário; ações ficam no grid', t => {
  const { abrir, w } = modulo(t);
  for (const perfil of ['corretor', 'proprietario', 'comprador', 'adm']) {
    const html = abrir('visita/V-0006', perfil);
    assert.match(html, /ÁREA DE SERVIÇO/, perfil + ': formulário da visita');
    assert.match(html, /STATUS DA VISITA/, perfil + ': status visível');
    assert.match(html, /class="campos"/, perfil + ': respostas em coluna única');
    assert.doesNotMatch(html, /class="ficha"|class="campos tres"/, perfil + ': sem grades');
    assert.doesNotMatch(html, /data-act="fluxo-(confirmar|recusar|cancelar|finalizar|modal-resultado)"/,
      perfil + ': sem ações da coluna antiga');
    if (perfil === 'corretor') {
      assert.match(html, /data-act="fluxo-avaliar-visita"[^>]*data-id="V-0006"/, 'botão Finalizar leva ao avaliar');
      assert.match(html, /data-act="fluxo-enviar-comprador"[^>]*data-id="V-0006"/, 'botão Enviar para comprador');
      const posPessoas = html.indexOf('data-f="pessoas"');
      const posDia = html.indexOf('data-f="dia"');
      assert.ok(posPessoas > 0 && posPessoas < posDia, 'pessoas e acompanhantes antes de dia/hora');
      assert.ok(html.indexOf('data-f="acompanhantes"') < posDia, 'acompanhantes no topo');
    }
    assert.doesNotMatch(html, /data-act="fluxo-(confirmar|recusar|cancelar|finalizar|modal-resultado)"/,
      perfil + ': sem botões de ação na C02');
  }
  const grid = abrir('pedidos', 'corretor');
  assert.match(grid, /data-act="fluxo-confirmar"/, 'corretor confirma no grid');
  assert.match(grid, /data-act="fluxo-recusar"/, 'corretor recusa no grid');
  assert.equal(w.LS.app.tela().id, 'pedidos');
});

test('cargo inicial vem da entrada, e o seletor altera sem sobrescrever a URL', t => {
  const site = modulo(t);
  assert.equal(site.w.FluxoApp.perfil, 'comprador');
  assert.match(site.abrir('pedido'), /Ver como:/);

  const adm = modulo(t, '?via=adm');
  assert.equal(adm.w.FluxoApp.perfil, 'adm');

  const dono = modulo(t, '#/proprietario/V-0003');
  assert.equal(dono.w.FluxoApp.perfil, 'proprietario');
  dono.w.LS.render();
  assert.match(dono.w.document.getElementById('app').innerHTML, /ÁREA DE SERVIÇO/);

  const corretor = modulo(t, '?perfil=corretor');
  assert.equal(corretor.w.FluxoApp.perfil, 'corretor');
  assert.match(corretor.abrir('visita/V-0005'), /ÁREA DE SERVIÇO/);

  // Trocar pelo seletor muda o cargo e persiste, sem mexer na URL.
  const sel = corretor.w.document.getElementById('visitas-cargo');
  sel.value = 'proprietario';
  corretor.w.LS.acoes['visitas-perfil'](sel);
  assert.equal(corretor.w.FluxoApp.perfil, 'proprietario');
  assert.equal(corretor.w.location.hash, '#/visita/V-0005');
  assert.equal(corretor.w.localStorage.getItem('ls-visitas-v1:perfil-teste'), 'proprietario');
});

test('proprietário: SIM registra a confirmação e marca o botão como feito', t => {
  const { w, abrir } = modulo(t);
  const antes = abrir('pedidos', 'proprietario');
  const linha = antes.split('</tr>').find(parte => parte.includes('data-id="V-0006"')) || '';
  assert.match(linha, /data-act="fluxo-confirmar"/);
  assert.doesNotMatch(linha, /gb feito/, 'ainda não confirmou');
  assert.equal(w.ApiVisitas.acoes.confirmar('V-0006', 'Proprietário').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').confirmadoProprietario, true);
  const depois = abrir('pedidos', 'proprietario').split('</tr>').find(parte => parte.includes('data-id="V-0006"')) || '';
  assert.match(depois, /AGUARDANDO CORRETOR/, 'agora aguardando o corretor confirmar');
  assert.match(depois, /data-act="fluxo-confirmar"[^>]*|gb[^"]*feito/, 'botão permanece, agora como feito');
  assert.match(depois, /feito/, 'marca de ação concluída');
  // Quando o corretor também confirma, a visita vira confirmada (02).
  assert.equal(w.ApiVisitas.acoes.confirmar('V-0006', 'Corretor captador').confirmada, true);
  assert.equal(w.ApiVisitas.achar('V-0006').status, 2);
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
  const ordem = ['notaImovel', 'limpeza', 'gostou', 'naoGostou', 'interesse', 'decisor', 'preco', 'sugestaoPreco', 'objeto'];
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
  // V-0006 é amanhã (data de teste + 3), ainda não aconteceu.
  const bloqueio = abrir('avaliar/V-0006', 'corretor');
  assert.match(bloqueio, /A visita ainda não aconteceu/, 'bloqueia antes da data/hora');
  assert.match(w.ApiVisitas.acoes.relatorio('V-0006', {}).erro || '', /ainda não aconteceu/);

  // Data de hoje: o último horário decide. 23:00 ainda não passou → bloqueia;
  // com último horário 00:02 (já passado) → libera.
  const hoje = (() => {
    const d = new Date();
    return [d.getDate(), d.getMonth() + 1, d.getFullYear()]
      .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
  })();
  w.ApiVisitas.atualizar('V-0004', r => { r.dia = hoje; r.hora = ['00:01', '23:00']; r.status = 2; });
  assert.match(w.ValidacaoVisitas.visitaAindaNaoAconteceu(w.ApiVisitas.achar('V-0004')) || '', /ainda não aconteceu/,
    'último horário (23:00) ainda não passou: bloqueado');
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

test('padrão visual: duas colunas com .ficha, sem CSS de outro protótipo e sem inline', t => {
  const { html, abrir, w } = modulo(t);
  assert.doesNotMatch(html, /suporte\.css/, 'não carrega o CSS do módulo Suporte');
  assert.doesNotMatch(html, /landing\.css/, 'só CSS do kit/portal, não da Home');
  assert.doesNotMatch(html, /components\/dashboard\/visitas|lib\/api\/visitas|lib\/validation\/visitas|dashboard-adm\/modulos\/visitas/, 'nenhum arquivo do módulo fora da própria pasta');
  assert.equal((html.match(/(?:src|href)="\.\//g) || []).length, 18, 'todos os scripts do módulo carregados da própria pasta');
  assert.match(html, /\.\/infra\/regras\.js/, 'regras do módulo em arquivo único');
  assert.match(html, /\.\/infra\/botoes\.js/, 'catálogo único de botões carregado');
  assert.match(html, /\.\/dados\/records\/maps\.js/, 'maps de status/opções/data carregados');
  assert.doesNotMatch(html, /paginas\/detalhes\.js/, '#/detalhes não tem página própria: usa a visitação');
  assert.doesNotMatch(html, /(?:src|href)="\.\/[^"]+\.css"/, 'o módulo não carrega CSS local: tudo vem do kit');
  assert.doesNotMatch(html, /botoes\.css|links\.css|perfil\.css/, 'sem CSS local de botões, FAB ou seletor de cargo');
  assert.match(html, /lib\/baloes-textos\.js/, 'textos dos balões carregados');
  assert.match(html, /lib\/kit\/ls-baloes\.js/, 'balões do kit carregados');
  assert.match(html, /prototipo\/edicao-baloes\.js/, 'gestor edita os balões pelo menu Testes');
  const cadastro = abrir('pedido');
  assert.match(cadastro, /class="campos"/, 'formulário de pedido em coluna única');
  const posPessoasC01 = cadastro.indexOf('data-f="pessoas"');
  const posDiaC01 = cadastro.indexOf('data-f="dia"');
  assert.ok(posPessoasC01 > 0 && posPessoasC01 < posDiaC01, 'pessoas antes de data no C01');
  assert.ok(cadastro.indexOf('data-f="acompanhantes"') < posDiaC01, 'acompanhantes antes de data no C01');
  assert.doesNotMatch(cadastro, /class="ficha"/, 'sem duas colunas');
  assert.doesNotMatch(cadastro, /class="duo"/);
  assert.doesNotMatch(cadastro, /Cadastro padrão de pedido de visita/, 'sem texto redundante no formulário');
  assert.doesNotMatch(cadastro, /◀ VOLTAR|data-act="fluxo-voltar"/, 'sem Voltar dentro do formulário: só o do topo');
  assert.match(cadastro, /rodape tut-bts/, 'botões centralizados com classe do kit');
  assert.doesNotMatch(cadastro, /class="aviso"/, 'sem faixa de aviso fora do padrão');
  const arquivos = [];
  const caminhar = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    const alvo = path.join(dir, e.name);
    if (e.isDirectory()) caminhar(alvo);
    else if (e.name.endsWith('.js')) arquivos.push(alvo);
  });
  caminhar(DIR);
  assert.ok(arquivos.length >= 9, 'todo o código do módulo está na própria pasta');
  for (const arquivo of arquivos) {
    const js = fs.readFileSync(arquivo, 'utf8');
    assert.doesNotMatch(js, /style=|onclick=/, arquivo);
  }
  // A C02 mostra só o formulário; as ações ficam no grid.
  const c02 = abrir('visita/V-0006', 'corretor');
  assert.match(c02, /ÁREA DE SERVIÇO/, 'formulário da visita');
  assert.doesNotMatch(c02, /data-act="fluxo-(confirmar|recusar|cancelar|finalizar|modal-resultado)"/, 'sem ações na C02');
  assert.doesNotMatch(c02, /AUTORIZAR|fluxo-autorizar/, 'botão AUTORIZAR removido');
  assert.doesNotMatch(c02, /tool3d|landing\.css/, 'C02 não usa peças da Home');
  const gridCorretor = abrir('pedidos', 'corretor');
  assert.match(gridCorretor, /data-act="fluxo-abrir-imovel"/, 'Imóvel no grid');
  assert.match(gridCorretor, /data-act="fluxo-confirmar"/, 'Confirmar no grid');
  assert.match(gridCorretor, /data-act="fluxo-recusar"/, 'Recusar no grid');
  assert.match(gridCorretor, /data-act="fluxo-modal-zap"/, 'Contato disponível para todos');
  const zap = w.PaginasVisitas.modal('zap', 'V-0006');
  assert.equal(zap.botoes.map(b => b.txt).join(' | '),
    'Corretor Vendas | Líder | Proprietário',
    'Zap mostra só os cargos; Fechar já está no topo do modal');
  assert.match(c02, /STATUS DA VISITA/);
  assert.equal((c02.match(/class="aviso"/g) || []).length, 1, 'único aviso é o STATUS DA VISITA do PDF');
  assert.doesNotMatch(c02, /◀ VOLTAR|data-act="fluxo-voltar"/, 'sem Voltar dentro da tela: só o do topo');
  // A descrição que estava no <small> agora é o texto do balão editável.
  const baloes = fs.readFileSync(path.resolve(DIR, '../../../lib/baloes-textos.js'), 'utf8');
  const area = baloes.match(/"visitas": \{[\s\S]*?"textos": \{([\s\S]*?)\n    \}/)?.[1] || '';
  assert.match(area, /"fluxo-confirmar": "Confirma a visita\./, 'descrição virou texto do balão');
  assert.match(area, /"fluxo-abrir-maps"/, 'texto do botão Maps');
  assert.match(area, /"fluxo-modal-similares"/, 'um texto por botão de ação');
  assert.match(cadastro, /data-act="visitas-ir-pedidos"[^>]*>Grid de pedidos/, 'atalho Grid de pedidos');
  assert.match(cadastro, /data-act="visitas-ir-formulario"[^>]*>Novo Pedido/, 'atalho Novo Pedido');
  assert.match(cadastro, /id="visitas-cargo"/, 'seletor Ver como');
  assert.doesNotMatch(cadastro, /data-act="visitas-links"|class="pt-pilha"/, 'sem pilha antiga');
  for (const rota of ['', 'pedidos', 'visita/V-0003', 'recusa/V-0003', 'avaliar/V-0003', 'mensagens']) {
    const h = abrir(rota);
    assert.equal((h.match(/data-act="visitas-ir-pedidos"/g) || []).length, 1, rota + ': Grid de pedidos');
    assert.equal((h.match(/data-act="visitas-ir-formulario"/g) || []).length, 1, rota + ': Novo Pedido');
    assert.equal((h.match(/id="visitas-cargo"/g) || []).length, 1, rota + ': Ver como');
    assert.ok(h.indexOf('Visita de Imóveis</h2>') < h.indexOf('id="visitas-cargo"'), rota + ': controles abaixo de Visita de Imóveis');
    assert.ok(h.indexOf('id="visitas-cargo"') < h.indexOf('MENU SITE CLIENTES'), rota + ': controles antes dos atalhos do portal');
    assert.match(h, /data-act="visitas-voltar"[^>]*>[\s\S]*?Voltar<\/a>/, rota + ': Voltar pelo helper');
    assert.doesNotMatch(h, /Voltar para home/, rota + ': nunca "Voltar para home"');
  }
  assert.equal((c02.match(/data-act="visitas-ir-pedidos"/g) || []).length, 1);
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
    assert.ok(botoesDe('V-0006', perfil).includes('confirmar'), perfil + ': Confirmar presente');
    assert.ok(botoesDe('V-0006', perfil).includes('recusar'), perfil + ': Recusar presente');
    assert.ok(botoesDe('V-0005', perfil).includes('confirmar'), perfil + ': Confirmar permanece após uso');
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
  const confirmar = cfg.find(b => b.id === 'confirmar');
  assert.ok(confirmar && confirmar.feito, 'Confirmar presente e marcado como feito');

  // Clique repetido: a API barra e a carta padrão é aberta no #modal.
  w.LS.acoes['fluxo-confirmar']({ dataset: { id: 'V-0005' } });
  const modal = w.document.getElementById('modal');
  assert.equal(modal.hidden, false, 'modal aberto');
  assert.match(modal.innerHTML, /AÇÃO NÃO POSSÍVEL/, 'carta explica que não é possível');
  assert.match(modal.innerHTML, /já confirmou/, 'com o motivo');
});

test('desistência e Confirmar sempre presentes, mesmo após encerrar', t => {
  const { w } = modulo(t);
  const idsDe = (id, perfil) => w.BotoesVisitas.pedidos(perfil, w.ApiVisitas.achar(id)).map(b => b.id);
  for (const perfil of ['corretor', 'proprietario']) {
    for (const id of ['V-0006', 'V-0005', 'V-0004', 'V-0003', 'V-0002', 'V-0001']) {
      assert.ok(idsDe(id, perfil).includes('recusar'), perfil + '/' + id + ': desistência presente');
      assert.ok(idsDe(id, perfil).includes('confirmar'), perfil + '/' + id + ': Confirmar presente');
    }
  }
  assert.ok(!idsDe('V-0002', 'corretor').includes('cancelar'), 'nenhum botão Cancelar separado');
});

test('pedido encerrado: página de recusa mostra carta e botão Voltar', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-recusar']({ dataset: { id: 'V-0002' } }); // recusado
  assert.equal(w.LS.rota(), 'recusa/V-0002', 'botão navegou para a página');
  w.LS.render();
  const html = w.document.getElementById('app').innerHTML;
  assert.match(html, /lsm-carta/, 'carta padrão na página');
  assert.match(html, /Ação não possível/i, 'título da carta');
  assert.match(html, /já foi recusado/, 'motivo');
  assert.match(html, /data-testes|href="#\/pedidos"[^>]*>← Voltar/, 'botão Voltar no rodapé');
  assert.doesNotMatch(html, /data-act="fluxo-enviar-recusa"/, 'sem formulário de recusa');
});

test('recusa e cancelamento levam ambos à tela de recusa', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'corretor';
  abrir('pedidos', 'corretor');
  w.LS.acoes['fluxo-recusar']({ dataset: { id: 'V-0006' } }); // pendente
  assert.equal(w.LS.rota(), 'recusa/V-0006');
  w.LS.acoes['fluxo-recusar']({ dataset: { id: 'V-0004' } }); // confirmado
  assert.equal(w.LS.rota(), 'recusa/V-0004');
});

test('botão de recusa muda para Cancelar Pedido quando o pedido é confirmado', t => {
  const { w } = modulo(t);
  const nome = id => w.BotoesVisitas.pedidos('corretor', w.ApiVisitas.achar(id))
    .find(b => b.id === 'recusar').nome;
  assert.equal(nome('V-0006'), 'Recusar pedido', 'pedido pendente');
  assert.equal(nome('V-0005'), 'Recusar pedido', 'pedido pendente');
  assert.equal(nome('V-0004'), 'Cancelar Pedido', 'visita confirmada');
});

test('todo botão de ação mostra carta padrão; Contato leva aos perfis', t => {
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
  for (const act of ['fluxo-chaves', 'fluxo-abrir-maps', 'fluxo-confirmar', 'fluxo-credito', 'fluxo-enviar-comprador'])
    abrirCarta(act);

  // Contato: botões apontam para os perfis dentro do site.
  const cfg = w.PaginasVisitas.modal('zap', 'V-0003');
  assert.equal(cfg.botoes.map(b => b.txt).join(' | '), 'Corretor Vendas | Líder | Proprietário');
  cfg.botoes[0].fn();
  assert.match(modal.innerHTML, /PERFIL ABERTO|V15/, 'carta V15 ao abrir perfil');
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

test('grid mostra quem falta confirmar no pedido pendente', t => {
  const { w, abrir } = modulo(t);
  const linha = (html, id) => html.split('</tr>').find(parte => parte.includes('data-id="' + id + '"')) || '';
  const gradeCorretor = abrir('pedidos', 'corretor');
  const gradeComprador = abrir('pedidos', 'comprador');
  // V-0006: ninguém confirmou → PEDIDO PENDENTE.
  assert.match(linha(gradeCorretor, 'V-0006'), /PEDIDO PENDENTE/);
  // V-0005: corretor confirmou → AGUARDANDO PROPRIETÁRIO.
  assert.match(linha(gradeCorretor, 'V-0005'), /AGUARDANDO PROPRIETÁRIO/);
  // V-0016: proprietário confirmou → AGUARDANDO CORRETOR.
  assert.match(linha(gradeCorretor, 'V-0016'), /AGUARDANDO CORRETOR/);
  // Comprador sempre vê PEDIDO PENDENTE.
  assert.match(linha(gradeComprador, 'V-0005'), /PEDIDO PENDENTE/);
  assert.match(linha(gradeComprador, 'V-0016'), /PEDIDO PENDENTE/);
});

test('reset ao abrir: sem timestamp ou timestamp > agora + 2h; recente não reseta', t => {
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

  // Timestamp mais de 2h no futuro: reseta.
  const futuro = carregar(Date.now() + 3 * 3600 * 1000);
  assert.equal(futuro.length, seedLen, 'timestamp no futuro voltou ao SEED');

  // Timestamp recente: mantém os dados.
  const recente = carregar(Date.now());
  assert.equal(recente.length, 1, 'timestamp recente não reseta');
  assert.equal(recente[0].id, 'V-9999');
});

test('Outro é opção do multi de horários e abre campo hh:mm', t => {
  const { w, abrir } = modulo(t);
  abrir('');
  assert.match(w.document.getElementById('app').innerHTML, /data-v="Outro"/, 'opção Outro no multi');
  assert.equal(w.ValidacaoVisitas.mascaraHora('1430'), '14:30');
  assert.equal(w.ValidacaoVisitas.erroHoraLivre('14:30', { dia: '01/01/2030' }), '', 'horário livre válido');
  assert.match(w.ValidacaoVisitas.erroHoraLivre('14', { dia: '01/01/2030' }) || '', /hh:mm/);
  const hoje = (() => {
    const d = new Date();
    return [d.getDate(), d.getMonth() + 1, d.getFullYear()]
      .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
  })();
  assert.match(w.ValidacaoVisitas.erroHoraLivre('00:01', { dia: hoje }) || '', /anterior ao atual/,
    'horário livre passado hoje é barrado');
});

test('campo de outro horário: máscara hh:mm e backspace recua posição -1', t => {
  const { w, abrir } = modulo(t);
  abrir('');
  const el = w.document.querySelector('[data-f="horaOutro"]');
  assert.ok(el, 'campo de outro horário sempre visível');
  // Sem "Outro" marcado, não é obrigatório nem validado.
  assert.equal(w.ValidacaoVisitas.validar({ ...w.FluxoApp.formState, hora: ['09:00'], horaOutro: '' }).horaOutro, undefined,
    'opcional sem Outro');
  const chip = w.document.querySelector('[data-f="hora"][data-act="chip"][data-v="Outro"]');
  chip.click();
  assert.deepEqual([...w.FluxoApp.formState.hora], ['Outro']);
  w.LS.acoes['fluxo-enviar-pedido']();
  assert.match(w.document.getElementById('modal').innerHTML, /Informe o horário/,
    'obrigatório quando Outro está marcado');

  // Digita "1430" → máscara "14:30" e caret preservado (campo fresco após render).
  const campo = w.document.querySelector('[data-f="horaOutro"]');
  campo.value = '1430';
  campo.setSelectionRange(4, 4);
  campo.dispatchEvent(new w.InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: '0' }));
  campo.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: '0' }));
  assert.equal(campo.value, '14:30', 'máscara hh:mm aplicada');

  // Backspace: caret recua uma posição (posição - 1).
  campo.value = '14:30';
  campo.setSelectionRange(5, 5);
  campo.dispatchEvent(new w.InputEvent('beforeinput', { bubbles: true, inputType: 'deleteContentBackward' }));
  campo.value = '14:3';
  campo.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  assert.equal(campo.selectionStart, 4, 'caret recuou 1 posição no backspace');
});

test('enviar pedido com Outro grava o horário digitado junto aos demais', t => {
  const { w, abrir } = modulo(t);
  abrir('');
  Object.assign(w.FluxoApp.formState, {
    dia: '01/01/2030', hora: ['09:00', 'Outro'], horaOutro: '1430',
    pessoas: '2', motivo: 'Para comprar', credito: 'Estou comprando à vista'
  });
  w.LS.acoes['fluxo-enviar-pedido']();
  const carta = w.document.getElementById('modal');
  assert.equal(carta.hidden, false, 'carta V01 aberta');
  const id = w.ApiVisitas.lista()[0].id;
  assert.deepEqual([...w.ApiVisitas.achar(id).hora], ['09:00', '14:30'], 'Outro substituído pelo horário digitado');
});

test('SEED traz pedidos suficientes para testar avaliar e confirmação', t => {
  const { w } = modulo(t);
  const seed = w.FluxoDados.SEED;
  assert.ok(seed.length >= 16, 'ao menos 16 pedidos de teste');
  const passados = seed.filter(r => w.ValidacaoVisitas.visitaAindaNaoAconteceu(r) === '');
  assert.ok(passados.filter(r => r.status === 2).length >= 4,
    'vários confirmados em data/hora passada para testar avaliar');
  assert.ok(seed.filter(r => r.status === 1).length >= 4, 'vários pendentes');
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

  // Novo Pedido também limpa rascunhos.
  Object.assign(w.FluxoApp.formState, { pessoas: '8' });
  w.LS.acoes['visitas-ir-formulario']();
  assert.equal(w.LS.rota(), '', 'vai ao formulário');
  assert.equal(w.FluxoApp.formState.pessoas, '', 'rascunho limpo ao abrir novo pedido');
});

test('campo de data: backspace recua o caret uma posição', t => {
  const { w, abrir } = modulo(t);
  abrir('');
  const el = w.document.querySelector('[data-f="dia"]');
  el.value = '20/12/2026';
  const digitosAte = (valor, pos) => (valor.slice(0, pos).match(/\d/g) || []).length;

  // Caret depois do último dígito: backspace deve recuar para depois do 5º
  // dígito (o "2" do ano), não ficar no fim.
  el.setSelectionRange(el.value.length, el.value.length);
  const antes = digitosAte(el.value, el.selectionStart); // 8
  el.dispatchEvent(new w.InputEvent('beforeinput', { bubbles: true, inputType: 'deleteContentBackward' }));
  // O jsdom não executa a edição sozinho: simulamos o texto já sem o último
  // caractere, que é o que o navegador faria antes do handler de input do kit.
  el.value = '20/12/202';
  el.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  assert.equal(digitosAte(el.value, el.selectionStart), antes - 1, 'caret recuou um dígito');

  // Backspace sobre uma barra: o caret recua para antes da barra (2 dígitos),
  // não permanece depois dela.
  el.value = '20/12/2026';
  el.setSelectionRange(3, 3); // depois de "20/"
  el.dispatchEvent(new w.InputEvent('beforeinput', { bubbles: true, inputType: 'deleteContentBackward' }));
  el.value = '2012/2026';
  el.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  assert.equal(digitosAte(el.value, el.selectionStart), 1, 'caret recuou para antes da barra');

  // Inserção no meio continua avançando um dígito.
  el.value = '20/12/2026';
  el.setSelectionRange(2, 2); // depois de "20"
  el.dispatchEvent(new w.InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: '1' }));
  el.value = '201/12/2026';
  el.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: '1' }));
  assert.ok(el.selectionStart > 2, 'inserção avança o caret');
});

test('ADM: setor Visitas de Imóveis mostra só o módulo e os testes', t => {
  const adm = path.resolve(DIR, '../../../dashboard-adm');
  const js = fs.readFileSync(path.join(adm, 'modulos-adm.js'), 'utf8');
  const setor = js.match(/'visitas-de-imoveis': \[([\s\S]*?)\n    \]/)?.[1] || '';
  assert.match(setor, /app\/dashboard\/visitas\/index\.html/, 'link do módulo');
  assert.match(setor, /testes\/index\.html\?m=visitas/, 'link dos testes');
  assert.equal((setor.match(/href:/g) || []).length, 2, 'somente dois links no setor');
  assert.doesNotMatch(setor, /#\/corretor|#\/visita|#\/detalhes|#\/proprietario/, 'sem atalhos internos no setor');
});

test('atalhos da pilha navegam sem mudar o cargo', t => {
  const { w, abrir } = modulo(t);
  abrir('pedido', 'proprietario');
  assert.equal(w.FluxoApp.perfil, 'proprietario');

  w.LS.acoes['visitas-ir-pedidos']();
  assert.equal(w.LS.rota(), 'pedidos', 'vai ao grid de pedidos');
  assert.equal(w.FluxoApp.perfil, 'proprietario', 'cargo não muda');

  // O atalho do formulário leva ao index do próprio módulo (C01), não à Home.
  const codigoAcoes = fs.readFileSync(path.join(DIR, 'infra/acoes.js'), 'utf8');
  assert.match(codigoAcoes, /LS\.raiz \+ "app\/dashboard\/visitas\/index\.html"/, 'action aponta ao index do módulo');
  assert.doesNotMatch(codigoAcoes, /visitas-ir-formulario[^\n]*LS\.raiz \+ "index\.html"/, 'não aponta à Home');
  w.LS.acoes['visitas-ir-formulario']();
  assert.equal(w.FluxoApp.perfil, 'proprietario', 'cargo não muda ao ir ao formulário');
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
    assert.doesNotMatch(html, /data-act="g-bloq"|data-act="fluxo-(confirmar|autorizar|credito|recusar|cancelar|finalizar|enviar-comprador)/, perfil + ': nenhum botão de operação');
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
  for (const act of ['fluxo-confirmar', 'fluxo-credito', 'fluxo-recusar', 'fluxo-cancelar']) {
    assert.doesNotMatch(gridAdm, new RegExp('data-act="' + act + '"'), 'ADM não opera: ' + act);
  }
  assert.match(gridAdm, /data-act="fluxo-abrir-maps"/, 'ADM também abre o Maps');
  assert.match(gridAdm, /data-act="fluxo-modal-zap"/, 'ZAP disponível para todos');
  assert.match(abrir('corretor', 'corretor'), /class="acoes"/, 'corretor vê as ações no grid');
  assert.match(abrir('corretor', 'adm'), /data-act="fluxo-abrir-visita"/, 'ADM acompanha o grid com acesso de leitura');
});

test('repositório: uma única operação restaura tudo (resetar)', t => {
  const { w } = modulo(t);
  const R = w.RepoPedidos;
  assert.equal(typeof R.resetar, 'function', 'resetar disponível no console');
  assert.equal(R.reiniciar, undefined, 'sem operações parciais');
  assert.equal(R.recarregarSeed, undefined);
  assert.equal(R.expirarSeAntigo, undefined);
  assert.equal(R.restaurar, undefined);
  const antes = R.listar().length;
  const dados = { dia: '30/12/2026', hora: ['10:00'], pessoas: '2', motivo: 'Para comprar', credito: 'Estou comprando à vista' };
  const criado = R.criar(dados);
  assert.equal(criado.erro, undefined);
  assert.equal(R.listar().length, antes + 1);
  const id = criado.id;
  R.salvar(id, r => { r.status = 2; });
  assert.equal(R.achar(id).status, 2);
  const novos = R.resetar();
  assert.equal(novos.length, w.FluxoDados.SEED.length, 'resetar volta aos exemplos');
  assert.equal(R.achar(id), undefined, 'pedido criado foi apagado');
  assert.deepEqual(Object.keys(w.localStorage).filter(k => k.startsWith(R.NS)), [R.CHAVE], 'só a chave de cadastros resta');
});

test('corretor e proprietário confirmam: só com os dois a visita fica confirmada', t => {
  const { w } = modulo(t);
  assert.equal(w.ApiVisitas.acoes.autorizar, undefined, 'ação AUTORIZAR não existe mais');
  // Pedido chega aos dois ao mesmo tempo (V02 ao corretor e ao proprietário).
  const criado = w.ApiVisitas.acoes.pedido({
    dia: '30/12/2026', hora: ['10:00'], pessoas: '2', motivo: 'Para comprar', credito: 'Estou comprando à vista'
  });
  assert.equal(criado.erro, undefined);
  const id = criado.id;
  const iniciais = w.ApiVisitas.mensagens().filter(m => m.cod === 'V02' && m.reg === id);
  assert.equal(iniciais.length, 2, 'V02 enviada ao corretor e ao proprietário');
  assert.ok(iniciais.some(m => m.para === 'Proprietário'), 'proprietário recebe o pedido junto');

  // Corretor confirma: ainda pendente.
  w.FluxoApp.perfil = 'corretor';
  w.LS.acoes['fluxo-confirmar']({ dataset: { id } });
  assert.equal(w.ApiVisitas.achar(id).confirmadoCorretor, true);
  assert.equal(w.ApiVisitas.achar(id).status, 1, 'falta o proprietário');

  // Proprietário confirma: visita confirmada (02).
  w.FluxoApp.perfil = 'proprietario';
  w.LS.acoes['fluxo-confirmar']({ dataset: { id } });
  const r = w.ApiVisitas.achar(id);
  assert.equal(r.confirmadoProprietario, true);
  assert.equal(r.status, 2, 'confirmação dos dois leva ao status 02');
  const msgs = w.ApiVisitas.mensagens().filter(m => m.cod === 'V08' && m.reg === id);
  assert.equal(msgs.length, 2, 'V08 enviada ao corretor e ao comprador');
  const aoComprador = msgs.find(m => m.para === 'Comprador');
  assert.ok(aoComprador, 'uma V08 é destinada ao comprador');
  assert.match(aoComprador.texto, /visita está confirmada/, 'texto da V08 faz sentido para o comprador');

  // Enviar a avaliação finaliza: 2 → 3 e V09 a todos (data/hora já passada).
  w.ApiVisitas.atualizar(id, r => { r.dia = '01/01/2020'; r.hora = ['10:00']; });
  const ret = w.ApiVisitas.acoes.relatorio(id, { nota: 5 });
  assert.equal(ret.erro, undefined, 'avaliação enviada');
  assert.equal(w.ApiVisitas.achar(id).status, 3, 'visita realizada');
  assert.ok(w.ApiVisitas.mensagens().some(m => m.cod === 'V09' && m.reg === id), 'V09 enviada');
});
