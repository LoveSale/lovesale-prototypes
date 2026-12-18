/* Visita ao Imóvel — router (LS.app), telas do fluxo v9/script v2, permissões por tela e padrão do kit. */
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
  assert.match(pedido, /C01 · Pedido de visita|PET.*PEDIDO|🏠 PEDIDO DE VISITA/);
  assert.deepEqual(w.LS.app.tela().id, 'pedido');
  assert.equal(w.document.title, 'Love Sale · C01 · Pedido de visita');

  // C01 é formulário em branco: as escolhas de motivo/crédito não vêm pré-marcadas.
  for (const id of ['dia', 'hora', 'pessoas', 'motivo', 'credito']) {
    assert.ok(w.LS.vazio(w.FluxoApp.formState[id]), id + ' começa vazio');
  }
  assert.deepEqual({ ...w.ValidacaoVisitas.validar(w.FluxoApp.formState) }, {
    dia: 'Preencha este campo.',
    hora: 'Escolha uma opção.',
    pessoas: 'Preencha este campo.',
    motivo: 'Escolha uma opção.',
    credito: 'Escolha uma opção.',
  });

  const visita = abrir('visita/V-0005', 'corretor');
  assert.match(visita, /ÁREA DE SERVIÇO/);
  assert.deepEqual({ ...w.LS.app.tela() }, { id: 'visita', nome: 'C02 · Tela de visitação · V-0005' });
  assert.equal(w.document.title, 'Love Sale · C02 · Tela de visitação · V-0005');
});

test('tabela de rotas abre as telas do fluxo sem undefined', t => {
  const { abrir } = modulo(t);
  const cases = [
    ['', 'comprador', /PEDIDO DE VISITA/],
    ['pedido', 'comprador', /PEDIDO DE VISITA/],
    ['mensagens', 'comprador', /Mensagens padrão/],
    ['pedidos', 'corretor', /GRID P2/],
    ['corretor', 'corretor', /GRID P2/],
    ['visita/V-0005', 'corretor', /ÁREA DE SERVIÇO/],
    ['visita/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
    ['proprietario/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
    ['detalhes/V-0003', 'proprietario', /RESPOSTA DO PROPRIETÁRIO/],
    ['recusa/V-0003', 'proprietario', /Cadastro C05 · Recusa do proprietário/],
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
  // A rota /visita existe para todos, mas só o corretor opera.
  const corretor = abrir('visita/V-0003', 'corretor');
  assert.match(corretor, /data-act="fluxo-cancelar"/, 'status 02: aguarda o proprietário, corretor só pode cancelar');
  assert.doesNotMatch(corretor, /data-act="fluxo-finalizar"/, 'status 02: ainda não pode finalizar');
  const dono = abrir('visita/V-0003', 'proprietario');
  assert.match(dono, /RESPOSTA DO PROPRIETÁRIO/);
  assert.match(dono, /data-act="fluxo-confirmar"/, 'status 02: dono confirma ou recusa');
  assert.match(dono, /data-act="fluxo-recusar"/);
  const adm = abrir('visita/V-0003', 'adm');
  assert.match(adm, /STATUS DA VISITA/);
  assert.doesNotMatch(adm, /data-act="fluxo-(confirmar|finalizar|recusar)"/, 'ADM só lê');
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

test('proprietário: SIM muda o conteúdo da C02 e tira SIM/NÃO', t => {
  const { w, abrir } = modulo(t);
  const antes = abrir('visita/V-0003', 'proprietario');
  assert.match(antes, /data-act="fluxo-confirmar"/);
  assert.equal(w.ApiVisitas.acoes.sim('V-0003').erro, undefined);
  w.LS.render();
  const depois = w.document.getElementById('app').innerHTML;
  assert.match(depois, /VISITA CONFIRMADA/, 'tela muda após a confirmação');
  assert.doesNotMatch(depois, /data-act="fluxo-(confirmar|recusar)"/, 'sem Confirmar/Recusar depois da resposta');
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

test('padrão visual: duas colunas com .ficha, sem CSS de outro protótipo e sem inline', t => {
  const { html, abrir, w } = modulo(t);
  assert.doesNotMatch(html, /suporte\.css/, 'não carrega o CSS do módulo Suporte');
  assert.doesNotMatch(html, /components\/dashboard\/visitas|lib\/api\/visitas|lib\/validation\/visitas|dashboard-adm\/modulos\/visitas/, 'nenhum arquivo do módulo fora da própria pasta');
  assert.equal((html.match(/(?:src|href)="\.\//g) || []).length, 18, 'CSS e scripts do módulo carregados da própria pasta');
  assert.match(html, /\.\/botoes\.js/, 'catálogo único de botões carregado');
  assert.match(html, /\.\/records\/maps\.js/, 'maps de status/opções/data carregados');
  assert.doesNotMatch(html, /paginas\/detalhes\.js/, '#/detalhes não tem página própria: usa a visitação');
  assert.match(html, /perfil\.css/, 'único CSS local é o seletor de cargo, que o kit não tem');
  assert.doesNotMatch(html, /botoes\.css|links\.css/, 'sem CSS local de botões ou de FAB: tudo vem do kit');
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
  const c02 = abrir('visita/V-0005', 'corretor');
  assert.equal((c02.match(/class="tool3d w100"[^>]*data-(?:act|acao)="fluxo-/g) || []).length, 6, 'corretor opera 6 botões na C02 no status 01 (sem similares nem relatório)');
  assert.doesNotMatch(c02, /AUTORIZAR|fluxo-autorizar/, 'botão AUTORIZAR removido: CONFIRMAR já envia ao proprietário');
  assert.doesNotMatch(c02, /QUERO FALAR/, 'captador não abre WhatsApp com ele mesmo');
  assert.match(c02, /class="fc-comparacao visitas-colunas"/, 'coluna esquerda mais curta');
  assert.match(c02, /<button[^>]*class="tool3d w100"[^>]*>\s*<span class="tool3d-icone" aria-hidden="true">[^<]+<\/span>\s*<span class="tool3d-rotulo">[^<]+<\/span>/, 'botão 3D largo do kit: ícone e texto lado a lado, sem descrição dentro');
  const colunaAcoes = c02.match(/AÇÕES · CORRETOR<\/div>\s*<div class="campos">([\s\S]*?)<\/div><\/div>/)?.[1] || '';
  assert.doesNotMatch(colunaAcoes, /<small>/, 'descrição saiu de dentro dos botões');
  assert.equal((colunaAcoes.match(/<div class="campo">/g) || []).length, 6, 'um botão por linha, empilhados');
  assert.doesNotMatch(colunaAcoes, /gb-mais|data-act="g-mais"/, 'sem botão Mais: as ações ficam visíveis');
  assert.match(c02, /STATUS DA VISITA/);
  assert.equal((c02.match(/class="aviso"/g) || []).length, 1, 'único aviso é o STATUS DA VISITA do PDF');
  assert.doesNotMatch(c02, /◀ VOLTAR|data-act="fluxo-voltar"/, 'sem Voltar dentro da tela: só o do topo');
  assert.doesNotMatch(c02, /<div class="card"><button/, 'botões sem cartão vazio por baixo');
  // A descrição que estava no <small> agora é o texto do balão editável.
  const baloes = fs.readFileSync(path.resolve(DIR, '../../../lib/baloes-textos.js'), 'utf8');
  const area = baloes.match(/"visitas": \{[\s\S]*?"textos": \{([\s\S]*?)\n    \}/)?.[1] || '';
  assert.match(area, /"fluxo-confirmar": "Confirma a visitação\./, 'descrição virou texto do balão');
  assert.match(area, /"fluxo-modal-maps"|"fluxo-modal-similares"/, 'um texto por botão de ação');
  assert.match(cadastro, /data-act="visitas-links"/, 'botão Links em todas as páginas');
  assert.match(cadastro, /class="pt-pilha"/, 'Links empilhado pelo padrão do kit, sem CSS local');
  assert.equal((c02.match(/data-act="visitas-links"/g) || []).length, 1);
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

test('botão Links abre modal com atalhos e descrição curta', t => {
  const { w, abrir } = modulo(t);
  abrir('pedido');
  assert.equal(w.FluxoDados.LINKS.length, 7);
  w.LS.acoes['visitas-links']();
  const corpo = w.document.getElementById('modal').innerHTML;
  assert.match(corpo, /Links de teste/);
  assert.match(corpo, /target="_blank"/);
  assert.match(corpo, /pedido de visita é feito/, 'cada link tem o que é');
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
    assert.doesNotMatch(html, /class="inp"/, perfil + ': nenhum campo editável');
    assert.doesNotMatch(html, /data-act="g-bloq"|data-act="fluxo-(confirmar|autorizar|credito|modal-|enviar-comprador)/, perfil + ': nenhum botão de ação');
    assert.match(html, /STATUS DA VISITA/, perfil + ': vê só o status');
    assert.match(html, /somente-leitura/, perfil + ': coluna de ações removida');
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
  for (const act of ['fluxo-confirmar', 'fluxo-credito', 'fluxo-modal-maps']) {
    assert.doesNotMatch(gridAdm, new RegExp('data-act="' + act + '"'), 'ADM não opera: ' + act);
  }
  assert.match(abrir('corretor', 'corretor'), /class="acoes"/, 'corretor vê as ações no grid');
  assert.match(abrir('corretor', 'adm'), /data-act="fluxo-abrir-visita"/, 'ADM acompanha o grid com acesso de leitura');
});

test('repositório: limpeza manual (sem expiração automática) recria o SEED', t => {
  const { w } = modulo(t);
  const R = w.RepoPedidos;
  const k = R.CHAVE_ACESSO;
  assert.equal(typeof R.resetar, 'function', 'resetar disponível no console');
  // Marca antiga: a rotina manual apaga e gravar SEED + marca nova juntos.
  w.localStorage.setItem(k, String(Date.now() - R.VALIDADE_MS - 1000));
  assert.equal(R.expirarSeAntigo(), true);
  assert.equal(R.listar().length, w.FluxoDados.SEED.length, 'SEED recarregado');
  assert.ok(Date.now() - Number(w.localStorage.getItem(k)) < 5000, 'marca nova gravada');
  // Marca recente: não apaga nada.
  const id = R.listar()[0].id;
  assert.equal(R.expirarSeAntigo(), false);
  assert.ok(R.listar().some(r => r.id === id), 'pedidos preservados');
});

test('repositório: criar, salvar e restaurar pedidos no localStorage', t => {
  const { w } = modulo(t);
  const R = w.RepoPedidos;
  const antes = R.listar().length;
  const dados = { dia: '30/12/2026', hora: '10:00', pessoas: '2', motivo: 'Ver para comprar', credito: 'Estou comprando à vista' };
  const criado = R.criar(dados);
  assert.equal(criado.erro, undefined);
  assert.equal(R.listar().length, antes + 1);
  const id = criado.id;
  assert.equal(R.achar(id).status, 1);
  assert.ok(w.localStorage.getItem(R.CHAVE), 'pedidos gravados no localStorage');
  R.salvar(id, r => { r.status = 2; });
  assert.equal(R.achar(id).status, 2);
  const novos = R.restaurar();
  assert.equal(novos.length, antes, 'restaurar volta aos exemplos');
  assert.equal(R.achar(id), undefined);
});

test('após CONFIRMAR, o captador abre a V06 como proprietário; SIM autoriza e avisa o comprador', t => {
  const { w, abrir } = modulo(t);
  abrir('visita/V-0005', 'corretor');
  assert.equal(w.ApiVisitas.acoes.autorizar, undefined, 'ação AUTORIZAR não existe mais');
  w.LS.acoes['fluxo-confirmar']({ dataset: { id: 'V-0005' } });
  const modal = w.document.getElementById('modal').innerHTML;
  assert.match(modal, /class="lsmsg lsm-carta"/, 'aviso usa a carta padrão do kit');
  assert.match(modal, /Ver como proprietário/);
  const botao = [...w.document.querySelectorAll('#modal button')].find(b => b.textContent.includes('Ver como proprietário'));
  botao.click();
  w.LS.render();
  assert.equal(w.FluxoApp.perfil, 'proprietario');
  assert.equal(w.location.hash, '#/visita/V-0005');
  assert.match(w.document.getElementById('app').innerHTML, /RESPOSTA DO PROPRIETÁRIO/);
  // A confirmação do proprietário envia V08 ao corretor/comprador e V09 a todos.
  w.LS.acoes['fluxo-confirmar']({ dataset: { id: 'V-0005' } });
  const msgs = w.ApiVisitas.mensagens().filter(m => m.cod === 'V08' && m.reg === 'V-0005');
  assert.equal(msgs.length, 2, 'V08 enviada duas vezes: corretor e comprador');
  const aoComprador = msgs.find(m => m.para === 'Comprador');
  assert.ok(aoComprador, 'uma V08 é destinada ao comprador');
  assert.match(aoComprador.texto, / proprietário autorizou a visita/, 'texto da V08 faz sentido para o comprador');
  assert.equal(w.ApiVisitas.achar('V-0005').status, 3, 'confirmação leva ao status 03 (visita confirmada)');
});
