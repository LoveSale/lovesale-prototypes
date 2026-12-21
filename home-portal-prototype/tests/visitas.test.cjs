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
    ['visita/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
    ['proprietario/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
    ['detalhes/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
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

test('cada cargo vê a mesma C02 com ações conforme o cargo', t => {
  const { abrir, w } = modulo(t);
  // Pedido pendente (01): corretor e proprietário confirmam ou recusam.
  const corretor = abrir('visita/V-0006', 'corretor');
  assert.match(corretor, /data-act="fluxo-confirmar"/, 'status 01: corretor confirma');
  assert.match(corretor, /data-act="fluxo-recusar"/, 'status 01: corretor recusa');
  assert.doesNotMatch(corretor, /data-act="fluxo-modal-resultado"/, 'Avaliar visita não é do corretor');
  const comprador = abrir('visita/V-0006', 'comprador');
  assert.match(comprador, /data-act="fluxo-modal-resultado"/, 'Avaliar visita é do comprador');
  const dono = abrir('visita/V-0006', 'proprietario');
  assert.match(dono, /RESPOSTA DO PROPRIETÁRIO/);
  assert.match(dono, /data-act="fluxo-confirmar"/, 'status 01: dono confirma');
  assert.match(dono, /data-act="fluxo-recusar"/);
  // Pedido confirmado (02): corretor finaliza e cancela; comprador avalia.
  const confirmada = abrir('visita/V-0004', 'corretor');
  assert.match(confirmada, /data-act="fluxo-finalizar"/, 'corretor finaliza a visita confirmada');
  assert.match(confirmada, /data-act="fluxo-cancelar"/);
  assert.doesNotMatch(confirmada, /data-act="fluxo-modal-resultado"/, 'corretor não avalia');
  const adm = abrir('visita/V-0006', 'adm');
  assert.match(adm, /STATUS DA VISITA/);
  assert.doesNotMatch(adm, /data-act="fluxo-(confirmar|recusar|cancelar)"/, 'ADM só lê');
  assert.equal(w.LS.app.tela().id, 'visita');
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
  assert.match(dono.w.document.getElementById('app').innerHTML, /RESPOSTA DO PROPRIETÁRIO/);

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

test('proprietário: SIM registra a confirmação e tira seu botão', t => {
  const { w, abrir } = modulo(t);
  const antes = abrir('visita/V-0006', 'proprietario');
  assert.match(antes, /data-act="fluxo-confirmar"/);
  assert.equal(w.ApiVisitas.acoes.confirmar('V-0006', 'Proprietário').erro, undefined);
  assert.equal(w.ApiVisitas.achar('V-0006').confirmadoProprietario, true);
  w.LS.render();
  const depois = w.document.getElementById('app').innerHTML;
  assert.match(depois, /PEDIDO PENDENTE/, 'ainda pendente: falta o corretor confirmar');
  assert.doesNotMatch(depois, /data-act="fluxo-confirmar"/, 'proprietário já confirmou, sem botão de novo');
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

test('C07 · Como foi a visita: painel do comprador em todo pedido', t => {
  const { w, abrir } = modulo(t);
  const gradeComprador = abrir('pedidos', 'comprador');
  for (const id of ['V-0006', 'V-0005', 'V-0004', 'V-0003', 'V-0002', 'V-0001']) {
    const status = w.ApiVisitas.achar(id).status;
    assert.match(gradeComprador, new RegExp('data-act="fluxo-modal-resultado"[^>]*data-id="' + id + '"'),
      'comprador vê Avaliar visita no status ' + status);
  }
  const gradeCorretor = abrir('pedidos', 'corretor');
  assert.doesNotMatch(gradeCorretor, /data-act="fluxo-modal-resultado"/, 'corretor não vê o relatório');

  const cfg = w.PaginasVisitas.modal('resultado', 'V-0003');
  assert.match(cfg.titulo, /COMO FOI A VISITA/);
  assert.match(cfg.corpo, /data-forma="relatorio"/, 'rascunho próprio do comprador');
  assert.match(cfg.corpo, /data-f="notaImovel"/, 'notas do imóvel');
  assert.match(cfg.corpo, /data-f="interesse"/, 'interesse e preço');
  assert.equal(cfg.botoes[1].txt, '📨 ENVIAR RELATÓRIO');
  assert.equal(cfg.botoes.length, 2, 'sem botão Finalizar no rodapé');

  // O envio grava as respostas e o botão some do grid.
  w.FluxoApp.perfil = 'comprador';
  const f = w.FluxoApp.formRelatorio;
  Object.assign(f, { notaImovel: '5', limpeza: '4', interesse: 'fazer proposta', preco: 'justo para o mercado', decisor: 'Sim' });
  assert.equal(cfg.botoes[1].fn(), false, 'modal fecha após enviar');
  const r = w.ApiVisitas.achar('V-0003');
  assert.equal(r.resultadoCompradorEnviado, true);
  assert.equal(r.relatorioComprador.nota, 5);
  assert.equal(r.relatorioComprador.interesse, 'fazer proposta');
  const gradeDepois = abrir('pedidos', 'comprador');
  const linha3 = gradeDepois.split('</tr>').find(parte => parte.includes('data-id="V-0003"')) || '';
  assert.doesNotMatch(linha3, /fluxo-modal-resultado/, 'botão some após o envio');
});

test('C07: enviar relatório finaliza (2→3); antes da confirmação não avalia', t => {
  const { w } = modulo(t);
  w.FluxoApp.perfil = 'comprador';

  // Enviar relatório finaliza quando ainda estava no status 2.
  assert.equal(w.ApiVisitas.achar('V-0004').status, 2);
  const cfg = w.PaginasVisitas.modal('resultado', 'V-0004');
  Object.assign(w.FluxoApp.formRelatorio, { notaImovel: '4', limpeza: '5', interesse: 'fazer proposta', preco: 'justo para o mercado', decisor: 'Sim' });
  assert.equal(cfg.botoes[1].fn(), false);
  assert.equal(w.ApiVisitas.achar('V-0004').status, 3, 'visita finalizada pelo envio');
  assert.equal(w.ApiVisitas.achar('V-0004').relatorioComprador.nota, 4);

  // Pedido pendente (01): avaliar não faz nada e avisa.
  const ret = w.ApiVisitas.acoes.relatorio('V-0006', { nota: 5 });
  assert.match(ret.erro || '', /ainda não foi confirmada/, 'não avalia antes da confirmação');
});

test('padrão visual: duas colunas com .ficha, sem CSS de outro protótipo e sem inline', t => {
  const { html, abrir, w } = modulo(t);
  assert.doesNotMatch(html, /suporte\.css/, 'não carrega o CSS do módulo Suporte');
  assert.doesNotMatch(html, /landing\.css/, 'só CSS do kit/portal, não da Home');
  assert.doesNotMatch(html, /components\/dashboard\/visitas|lib\/api\/visitas|lib\/validation\/visitas|dashboard-adm\/modulos\/visitas/, 'nenhum arquivo do módulo fora da própria pasta');
  assert.equal((html.match(/(?:src|href)="\.\//g) || []).length, 16, 'todos os scripts do módulo carregados da própria pasta');
  assert.match(html, /\.\/infra\/botoes\.js/, 'catálogo único de botões carregado');
  assert.match(html, /\.\/dados\/records\/maps\.js/, 'maps de status/opções/data carregados');
  assert.doesNotMatch(html, /paginas\/detalhes\.js/, '#/detalhes não tem página própria: usa a visitação');
  assert.doesNotMatch(html, /(?:src|href)="\.\/[^"]+\.css"/, 'o módulo não carrega CSS local: tudo vem do kit');
  assert.doesNotMatch(html, /botoes\.css|links\.css|perfil\.css/, 'sem CSS local de botões, FAB ou seletor de cargo');
  assert.match(html, /lib\/baloes-textos\.js/, 'textos dos balões carregados');
  assert.match(html, /lib\/kit\/ls-baloes\.js/, 'balões do kit carregados');
  assert.match(html, /prototipo\/edicao-baloes\.js/, 'gestor edita os balões pelo menu Testes');
  const cadastro = abrir('pedido');
  assert.match(cadastro, /class="ficha"/);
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
  // A tela do corretor mostra os botões 3D padrão do kit, sem <small> dentro.
  const c02 = abrir('visita/V-0006', 'corretor');
  assert.equal((c02.match(/class="btn grande w100 contorno"[^>]*data-act="fluxo-/g) || []).length, 7, 'corretor vê Imóvel, Maps, Zap, Crédito, Chaves, Confirmar e Recusar na C02 no status 01');
  assert.doesNotMatch(c02, /AUTORIZAR|fluxo-autorizar/, 'botão AUTORIZAR removido');
  assert.match(c02, /data-act="fluxo-modal-zap"/, 'ZAP disponível para todos');
  const zap = w.PaginasVisitas.modal('zap', 'V-0006');
  assert.equal(zap.botoes.map(b => b.txt).join(' | '),
    'Vendedor | Líder | Proprietário',
    'Zap mostra só os cargos; Fechar já está no topo do modal');
  assert.match(c02, /class="fc-comparacao"/, 'colunas do kit, sem classes locais');
  assert.match(c02, /<button[^>]*class="btn grande w100 contorno"[^>]*data-balao="[^"]+"[^>]*>\s*<span aria-hidden="true">[^<]+<\/span>&nbsp; [^<]+<\/button>/, 'botão largo do kit (.btn): ícone e texto lado a lado, sem descrição dentro');
  assert.doesNotMatch(c02, /tool3d|landing\.css/, 'C02 não usa peças da Home');
  const colunaAcoes = c02.match(/AÇÕES · CORRETOR<\/div>\s*<div class="campos">([\s\S]*?)<\/div><\/div>/)?.[1] || '';
  assert.doesNotMatch(colunaAcoes, /<small>/, 'descrição saiu de dentro dos botões');
  assert.equal((colunaAcoes.match(/<div class="campo">/g) || []).length, 7, 'um botão por linha, empilhados');
  assert.doesNotMatch(colunaAcoes, /gb-mais|data-act="g-mais"/, 'sem botão Mais: as ações ficam visíveis');
  assert.match(c02, /STATUS DA VISITA/);
  assert.equal((c02.match(/class="aviso"/g) || []).length, 1, 'único aviso é o STATUS DA VISITA do PDF');
  assert.doesNotMatch(c02, /◀ VOLTAR|data-act="fluxo-voltar"/, 'sem Voltar dentro da tela: só o do topo');
  assert.doesNotMatch(c02, /<div class="card"><button/, 'botões sem cartão vazio por baixo');
  // A descrição que estava no <small> agora é o texto do balão editável.
  const baloes = fs.readFileSync(path.resolve(DIR, '../../../lib/baloes-textos.js'), 'utf8');
  const area = baloes.match(/"visitas": \{[\s\S]*?"textos": \{([\s\S]*?)\n    \}/)?.[1] || '';
  assert.match(area, /"fluxo-confirmar": "Confirma a visita\./, 'descrição virou texto do balão');
  assert.match(area, /"fluxo-abrir-maps"/, 'texto do botão Maps');
  assert.match(area, /"fluxo-modal-similares"/, 'um texto por botão de ação');
  assert.match(cadastro, /data-act="visitas-ir-pedidos"/, 'atalho para o grid em todas as páginas');
  assert.match(cadastro, /data-act="visitas-ir-formulario"/, 'atalho para o formulário em todas as páginas');
  assert.doesNotMatch(cadastro, /data-act="visitas-links"/, 'botão Links removido');
  assert.match(cadastro, /class="pt-pilha"/, 'atalhos empilhados pelo padrão do kit, sem CSS local');
  assert.equal((c02.match(/data-act="visitas-ir-pedidos"/g) || []).length, 1);
  assert.equal((c02.match(/data-act="visitas-ir-formulario"/g) || []).length, 1);
});

test('data da visita: só posterior a hoje, com erro ao parar de digitar e ao sair do campo', t => {
  const { w, abrir } = modulo(t);
  const erro = w.ValidacaoVisitas.erroData;
  const data = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getDate(), d.getMonth() + 1, d.getFullYear()]
      .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
  };
  assert.equal(erro(data(1)), '', 'amanhã é válido');
  assert.match(erro(data(0)), /posterior a hoje/, 'hoje é inválido');
  assert.match(erro(data(-1)), /posterior a hoje/, 'ontem é inválido');
  assert.match(erro('31/02/2027'), /inexistente/, 'data impossível é inválida');

  // Conversão pelo envio também barra hoje (regra em um só lugar).
  const ret = w.ApiVisitas.acoes.pedido({ dia: data(0), hora: ['10:00'], pessoas: '2' });
  assert.match(ret.erro || '', /posterior a hoje/, 'envio recusa data de hoje');

  // O erro aparece no próprio campo quando ele perde o foco (sem enviar).
  abrir('');
  const campo = w.document.querySelector('[data-f="dia"]');
  assert.ok(campo, 'campo de data renderizado');
  campo.value = data(0);
  campo.dispatchEvent(new w.Event('focusout', { bubbles: true }));
  const erroNoCampo = campo.closest('.campo')?.querySelector('.erro');
  assert.match(erroNoCampo?.textContent || '', /posterior a hoje/, 'erro mostrado no campo ao sair');
  assert.ok(campo.classList.contains('err'), 'campo marcado como inválido');

  // Ao corrigir para amanhã e sair novamente, o erro desaparece.
  campo.value = data(1);
  campo.dispatchEvent(new w.Event('focusout', { bubbles: true }));
  assert.equal(campo.closest('.campo')?.querySelector('.erro'), null, 'erro removido ao corrigir');
  assert.ok(!campo.classList.contains('err'), 'campo volta a ficar válido');
});

test('C07: clicar nas chips e nos campos atualiza o rascunho e aparece marcado', t => {
  const { w, abrir } = modulo(t);
  w.FluxoApp.perfil = 'comprador';
  abrir('visita/V-0003', 'comprador');
  w.LS.acoes['fluxo-modal-resultado']({ dataset: { id: 'V-0003' } });

  const chip = w.document.querySelector('#modal [data-act="chip"][data-f="notaImovel"][data-v="5"]');
  const interesse = w.document.querySelector('#modal [data-act="chip"][data-f="interesse"][data-v="fazer proposta"]');
  assert.ok(chip && interesse, 'chips do C07 renderizadas');

  chip.click();
  assert.deepEqual(w.FluxoApp.formRelatorio.notaImovel, '5', 'clique grava no rascunho do corretor');
  assert.ok(chip.classList.contains('on'), 'chip aparece marcada após o clique');

  interesse.click();
  assert.equal(w.FluxoApp.formRelatorio.interesse, 'fazer proposta');
  assert.ok(interesse.classList.contains('on'), 'chip de interesse aparece marcada');

  // Campos de texto também gravam no rascunho do C07.
  const area = w.document.querySelector('#modal [data-f="sugestaoPreco"]');
  area.value = 'R$ 800.000';
  area.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(w.FluxoApp.formRelatorio.sugestaoPreco, 'R$ 800.000');

  // O modal permanece aberto após as interações.
  assert.equal(w.document.getElementById('modal').hidden, false);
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

test('pedido pendente: quem já confirmou vê Cancelar, quem não confirmou vê Recusar', t => {
  const { w, abrir } = modulo(t);
  const botoesDe = (id, perfil) => {
    const B = w.BotoesVisitas;
    return B.pedidos(perfil, w.ApiVisitas.achar(id)).map(b => b.id);
  };
  // V-0006: ninguém confirmou — os dois veem Recusar.
  assert.ok(botoesDe('V-0006', 'corretor').includes('recusar'));
  assert.ok(botoesDe('V-0006', 'proprietario').includes('recusar'));
  // V-0005: o corretor confirmou, o proprietário ainda não.
  assert.ok(botoesDe('V-0005', 'corretor').includes('cancelar'), 'corretor já confirmou: Cancelar');
  assert.ok(botoesDe('V-0005', 'corretor').includes('confirmar') === false, 'corretor não confirma de novo');
  assert.ok(botoesDe('V-0005', 'proprietario').includes('recusar'), 'proprietário ainda não confirmou: Recusar');
  // Depois que os dois confirmam (status 02), os dois veem Cancelar.
  assert.ok(botoesDe('V-0004', 'corretor').includes('cancelar'));
  assert.ok(botoesDe('V-0004', 'proprietario').includes('cancelar'));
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

  // Corretor finaliza: 2 → 3 e V09 a todos.
  w.FluxoApp.perfil = 'corretor';
  w.LS.acoes['fluxo-finalizar']({ dataset: { id } });
  assert.equal(w.ApiVisitas.achar(id).status, 3, 'visita realizada');
  assert.ok(w.ApiVisitas.mensagens().some(m => m.cod === 'V09' && m.reg === id), 'V09 enviada');
});
