/* Todas as Mensagens (job v3, 17/12/2026) · todas as roles (22/12/2026) + MENSAGENS DE TODOS na ADM.
   Regras do PDF: isolamento por usuário (2 advogados), não lidas em cima, termo sem aceite em cima, "Já li" separado do aceite,
   aceite que não se desfaz, correção como nova mensagem, 50 por vez, ADM só leitura com registro de acesso.
   Dados fictícios. Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = ms => new Promise(r => setTimeout(r, ms));

// Abre a página e roda os scripts locais na ordem do HTML.
function pagina(rel, antes) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
  if (antes) antes(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}
const abrirPin = w => w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ ate: Date.now() + 600000, erros: 0 }));

test('API: cada advogado só vê as próprias mensagens (teste com 2 advogados, LGPD)', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const T = w.ApiTodasMensagens;
  const a = T.listar('advogados', 'ADV-0105').todas;
  const b = T.listar('advogados', 'ADV-0104').todas;
  assert.ok(a.some(m => m.cod === 'MSG-000230'), 'contrato da ADV-0105 aparece para ela');
  assert.ok(!b.some(m => m.cod === 'MSG-000230'), 'contrato da ADV-0105 não aparece para a ADV-0104');
  assert.ok(!a.some(m => m.cod === 'MSG-000229'), 'contrato da ADV-0104 não aparece para a ADV-0105');
  assert.ok(a.every(m => !m.para.reg || m.para.reg === 'ADV-0105'));
  assert.ok(b.every(m => !m.para.reg || m.para.reg === 'ADV-0104'));
  // Ações sobre mensagem de outra pessoa são recusadas.
  const alheia = a.find(m => m.cod === 'MSG-000230');
  assert.ok(T.marcarLida('advogados', 'ADV-0104', alheia.id).erro);
  assert.ok(T.aceitarTermo('advogados', 'ADV-0104', alheia.id, 'Outro').erro);
  // Role que não existe não lista nada e não é aceita.
  assert.equal(T.liberado('lojistas'), false);
  assert.equal(T.listar('lojistas', 'X').total, 0);
});

test('API: não lidas em cima, lidas no final, termo sem aceite fica em cima mesmo lido', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const T = w.ApiTodasMensagens;
  const l = T.listar('advogados', 'ADV-0104').itens;
  const primeiraLida = l.findIndex(m => m.lida && !m.termoPendente);
  assert.ok(primeiraLida > 0);
  assert.ok(l.slice(0, primeiraLida).every(m => !m.lida || m.termoPendente), 'só não lidas e termos pendentes em cima');
  assert.ok(l.slice(primeiraLida).every(m => m.lida && !m.termoPendente), 'lidas no final da folha');
  const lgpd = l.find(m => m.cod === 'MSG-000231');
  assert.equal(lgpd.lida, true, 'termo LGPD marcado como lido pela ADV-0104');
  assert.ok(l.indexOf(lgpd) < primeiraLida, 'mas continua em cima até o aceite');
  // dentro de cada grupo, a mais nova primeiro
  const topo = l.slice(0, primeiraLida);
  assert.ok(topo.every((m, i) => i === 0 || topo[i - 1].ts >= m.ts));
});

test('API: "Já li" é separado do aceite; o aceite grava dia, hora e usuário e não se desfaz', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const T = w.ApiTodasMensagens;
  const m = T.listar('advogados', 'ADV-0105').todas.find(x => x.cod === 'MSG-000231');
  assert.equal(T.marcarLida('advogados', 'ADV-0105', m.id).ok, true);
  let atual = T.listar('advogados', 'ADV-0105').todas.find(x => x.id === m.id);
  assert.equal(atual.lida, true);
  assert.equal(atual.aceite, null, 'Já li não vale como aceite');
  assert.equal(atual.termoPendente, true);
  const r = T.aceitarTermo('advogados', 'ADV-0105', m.id, 'Helena Castro Machado');
  assert.equal(r.ok, true);
  assert.match(r.aceite.em, /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  assert.match(r.aceite.por, /Helena Castro Machado \(ADV-0105\)/);
  assert.match(T.aceitarTermo('advogados', 'ADV-0105', m.id, 'Outra pessoa').erro, /não pode ser desfeito/);
  // Desmarcar o "Já lido" não apaga o aceite.
  T.marcarLida('advogados', 'ADV-0105', m.id, false);
  atual = T.listar('advogados', 'ADV-0105').todas.find(x => x.id === m.id);
  assert.equal(atual.aceite.por, r.aceite.por);
  assert.equal(typeof T.desfazerAceite, 'undefined');
  // Mensagem sem termo não aceita.
  const comum = T.listar('advogados', 'ADV-0105').todas.find(x => !x.termo);
  assert.ok(T.aceitarTermo('advogados', 'ADV-0105', comum.id, 'x').erro);
});

test('API: filtros, últimas 10 no topo, 50 por vez e correção como nova mensagem', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const T = w.ApiTodasMensagens;
  const tudo = T.listar('advogados', 'ADV-0105');
  assert.ok(tudo.total > 50);
  assert.equal(tudo.itens.length, 50, '50 por vez');
  assert.equal(tudo.mais, true);
  assert.equal(T.listar('advogados', 'ADV-0105', { limite: 100 }).itens.length, tudo.total);
  assert.ok(T.listar('advogados', 'ADV-0105', { setor: 'Jurídico' }).itens.every(m => m.setor === 'Jurídico'));
  assert.ok(T.listar('advogados', 'ADV-0105', { ref: 'Plantão' }).itens.every(m => m.ref === 'Plantão'));
  assert.ok(T.listar('advogados', 'ADV-0105', { aba: 'termos' }).itens.every(m => m.termo));
  assert.ok(T.listar('advogados', 'ADV-0105', { aba: 'naolidas' }).itens.every(m => !m.lida));
  assert.equal(T.listar('advogados', 'ADV-0105', { busca: 'msg-000228' }).itens.map(m => m.cod).join(), 'MSG-000228');
  assert.ok(T.listar('advogados', 'ADV-0105', { busca: 'comissoes' }).total >= 1, 'busca sem acento');
  const periodo = T.listar('advogados', 'ADV-0105', { de: '2026-12-16', ate: '2026-12-16' }).itens;
  assert.ok(periodo.length >= 2 && periodo.every(m => m.quando.startsWith('16/12/2026')));
  // Últimas 10 no topo: as 10 mais recentes primeiro, mesmo as lidas.
  const dez = T.listar('advogados', 'ADV-0105', { ultimas10: true }).itens.slice(0, 10);
  const maisNovas = [...tudo.todas].sort((a, b) => b.ts - a.ts).slice(0, 10).map(m => m.id);
  assert.equal(dez.map(m => m.id).join(), maisNovas.join());
  assert.ok(dez.some(m => m.lida));
  // Correção: nova mensagem com o mesmo código; a original não muda.
  const original = tudo.todas.find(m => m.cod === 'MSG-000228');
  const c = T.corrigir(original.id, { texto: 'Texto corrigido.' });
  assert.equal(c.cod, 'MSG-000228');
  const depois = T.listar('advogados', 'ADV-0105').todas;
  assert.equal(depois.find(m => m.id === original.id).texto, original.texto);
  assert.equal(depois.find(m => m.id === c.id).correcao, true);
  assert.equal(typeof T.editar, 'undefined');
  assert.equal(typeof T.apagar, 'undefined');
});

test('Advogados: botão TODAS AS MENSAGENS (N) na área e grid isolado para 2 advogados', async () => {
  for (const [reg, nome, ve, naoVe] of [['ADV-0105', 'Helena', 'MSG-000230', 'MSG-000229'], ['ADV-0104', 'Eduardo', 'MSG-000229', 'MSG-000230']]) {
    const w = pagina('app/dashboard/advogados/index.html');
    const API = w.ApiAdvogados;
    const r = API.obter(reg);
    API.st.gravar('sessao', { email: r.d.email, reg });
    w.LS.ir('area');
    await espera(20);
    const n = w.ApiTodasMensagens.naoLidas('advogados', reg);
    const cartao = w.document.querySelector('.area-card[data-v="todas-mensagens"]');
    if (w.ApiTodasMensagens.oculto) {
      // Oculto por enquanto (Roberto, 17/12/2026): sem cartão; a rota continua.
      assert.equal(cartao, undefined, 'cartão oculto na área de ' + nome);
      w.LS.ir('todas-mensagens');
    } else {
      assert.ok(cartao, 'cartão na área de trabalho de ' + nome);
      assert.equal(cartao.querySelector('strong').textContent, 'TODAS AS MENSAGENS');
      assert.ok(cartao.querySelector('.area-card-sino'), 'pílula de sino no canto do card');
      assert.match(cartao.querySelector('.area-card-sino').textContent, new RegExp(String(n)));
      cartao.click();
    }
    await espera(20);
    const tela = w.document.querySelector('.tm-layout');
    assert.ok(tela, 'grid aberto');
    assert.match(tela.textContent, new RegExp(ve));
    assert.doesNotMatch(tela.textContent, new RegExp(naoVe), 'não vê mensagem de outro advogado');
    // Já lido pelo checkbox: a linha desce para o final da folha.
    const primeira = w.document.querySelector('tr.tm-nl:not(.tm-pendente) [data-act="tm-lido"]');
    const id = primeira.dataset.id;
    primeira.click();
    await espera(10);
    const linhas = [...w.document.querySelectorAll('.tm-grade tbody tr:not(.tm-divisao)')];
    const pos = linhas.findIndex(tr => tr.querySelector('[data-id="' + id + '"]'));
    assert.ok(linhas[pos].classList.contains('tm-lida'));
    assert.ok(linhas.slice(pos).every(tr => tr.classList.contains('tm-lida')), 'lida foi para o final');
    assert.ok(w.document.querySelector('.tm-div-lidas'), 'divisão das já lidas');
  }
});

test('Advogados: janela de leitura com Anterior, Aceitar termo, Já li e Próxima', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  const termo = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + termo.id + '"]').click();
  const botoes = () => [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  assert.deepEqual(botoes(), ['◀ Anterior', '✍ Aceitar termo', '☑ Já li', 'Próxima ▶']);
  assert.match(w.document.querySelector('#modal').textContent, /Termo de aceite – LGPD\.pdf/);
  assert.match(w.document.querySelector('#modal').textContent, /Aguardando aceite/);
  assert.match(w.document.querySelector('#modal').textContent, /Para: todos os advogados da rede/);
  // Já li: marca e mantém a mensagem aberta, sem aceitar.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Já li/.test(b.textContent)).click();
  assert.ok(botoes().includes('✓ Já lida'));
  assert.ok(botoes().includes('✍ Aceitar termo'), 'aceite continua disponível');
  // Aceitar termo pede confirmação e grava.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent)).click();
  await espera(10);
  assert.match(w.document.querySelector('#modal').textContent, /Confirmar aceite\?/);
  assert.match(w.document.querySelector('#modal').textContent, /não pode ser desfeita/);
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Confirmar').click();
  await espera(20);
  assert.ok(!botoes().includes('✍ Aceitar termo'), 'sem botão de aceite depois do aceite');
  assert.match(w.document.querySelector('#modal').textContent, /aceito ✓/);
});

test('ADM: MENSAGENS DE TODOS pede a senha master e lista os usuários', async () => {
  const w = pagina('dashboard-adm/index.html');
  w.LS.ir('mensagens-de-todos');
  await espera(30);
  assert.equal(w.document.querySelector('#mt-pin').value, '121212', 'senha de demonstração preenchida');
  assert.ok(!w.document.querySelector('.tm-grade'), 'sem grid antes da senha');
  w.document.querySelector('#mt-pin').value = '000000';
  w.document.querySelector('[data-act="mt-pin"]').click();
  assert.match(w.document.querySelector('#app').textContent, /Senha master errada/);
  w.document.querySelector('#mt-pin').value = '121212';
  w.document.querySelector('[data-act="mt-pin"]').click();
  await espera(20);
  const grade = w.document.querySelector('.tm-grade');
  assert.ok(grade, 'lista de usuários');
  const cab = [...grade.querySelectorAll('th')].map(th => th.textContent);
  assert.deepEqual([...cab], ['Usuário', 'Tipo', 'Mensagens', 'Não lidas', 'Termos pendentes', 'Último acesso', 'Ação']);
  assert.match(grade.textContent, /Helena Castro Machado/);
  // Menu Tecnologia ganha o item, sem tocar em Mensagens ADM Interno.
  const pm = w.PREVIA_MODULOS_ADM;
  assert.equal(pm.porChave['mensagens-de-todos'].rota, 'mensagens-de-todos');
  const noMenu = w.LS.moldura.catalogo.some(g => g.setores.some(x => x.chave === 'mensagens-de-todos'));
  assert.equal(noMenu, !w.ApiTodasMensagens.oculto, 'item do menu some enquanto estiver oculto');
  assert.ok(pm.porChave['mensagens-adm'].href.endsWith('app/adm/mensagens/index.html'), 'link direto para a página, também aberta pelo disco (file://)');
  assert.ok(w.document.querySelector('.tm-filtros').firstElementChild.querySelector('[data-mt-busca]'));
  assert.ok(!w.document.querySelector('.tm-somente-leitura, [data-act="mt-buscar"]'));
  const T = w.ApiTodasMensagens;
  const reg = 'ADV-0105';
  for (const m of T.listar('advogados', reg).todas.filter(x => x.termoPendente)) {
    assert.equal(T.aceitarTermo('advogados', reg, m.id, 'Helena Castro Machado').ok, true);
  }
  w.LS.render();
  const naLista = () => !!w.document.querySelector('[data-act="mt-ver"][data-id="advogados|' + reg + '"]');
  const pendentes = () => w.document.querySelector('[data-act="mt-termos-pendentes"]');
  assert.ok(naLista());
  pendentes().click();
  assert.equal(pendentes().getAttribute('aria-pressed'), 'true');
  assert.ok(!naLista(), 'usuária sem termo pendente saiu da lista');
  const linhas = [...w.document.querySelectorAll('.tm-grade tbody tr')];
  assert.ok(linhas.length && linhas.every(tr => tr.querySelector('.tm-num.tp:not(.zero)')));
  pendentes().click();
  assert.ok(naLista(), 'acionar novamente limpa o filtro de pendência');
  const contratos = () => w.document.querySelector('#mt-setores input[value="Contratos"]');
  contratos().click();
  assert.ok(w.document.querySelector('#mt-setores').open);
  const previstos = T.resumoUsuarios(T.usuarios()).filter(u => u.setores.includes('Contratos')).map(u => u.papel + '|' + u.reg).sort();
  const exibidos = [...w.document.querySelectorAll('[data-act="mt-ver"]')].map(b => b.dataset.id).sort();
  assert.deepEqual(exibidos, [...previstos]);
  // Uma aba por role: cada uma mostra só os usuários dela.
  contratos().click();
  for (const papel of Object.keys(T.PAPEIS)) {
    w.document.querySelector('.chip[data-act="mt-aba"][data-v="' + papel + '"]').click();
    const ids = [...w.document.querySelectorAll('[data-act="mt-ver"]')].map(b => b.dataset.id);
    assert.equal(ids.length, T.usuarios().filter(u => u.papel === papel).length, papel);
    assert.ok(ids.length > 1 && ids.every(id => id.startsWith(papel + '|')), papel);
  }
});

test('Filtra por vários setores sem pop-up nas mensagens do advogado', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const reg = 'ADV-0105';
  const A = w.ApiAdvogados;
  A.st.gravar('sessao', { email: A.obter(reg).d.email, reg });
  w.LS.ir('todas-mensagens');
  await espera(20);
  const abrirFiltro = nome => w.document.querySelector('#tm-setores input[value="' + nome + '"]').click();
  const setoresNoGrid = () => [...new Set([...w.document.querySelectorAll('.tm-grade td .tm-setor')].map(s => s.textContent))].sort();
  abrirFiltro('Jurídico');
  assert.deepEqual(setoresNoGrid(), ['Jurídico']);
  assert.ok(w.document.querySelector('#tm-setores').open);
  assert.equal(w.document.activeElement.value, 'Jurídico');
  abrirFiltro('Financeiro');
  assert.deepEqual(setoresNoGrid(), ['Financeiro', 'Jurídico']);
  assert.ok(w.document.querySelector('#modal').hidden);
  assert.ok(w.document.querySelector('.tm-c-ref .tm-selo-pendente:not(.s-amarelo)'));
  abrirFiltro('Jurídico');
  assert.deepEqual(setoresNoGrid(), ['Financeiro']);
  abrirFiltro('Financeiro');
  assert.ok(setoresNoGrid().length > 2);
});

test('dropdowns: marcar/desmarcar todos, referência em lista sem pop-up, selo na linha e bolinha piscando', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const reg = 'ADV-0105';
  const A = w.ApiAdvogados;
  const T = w.ApiTodasMensagens;
  // API: referência aceita lista (e continua aceitando texto único).
  assert.ok(T.listar('advogados', reg, { ref: ['Plantão', 'Sistema'] }).itens.every(m => ['Plantão', 'Sistema'].includes(m.ref)));
  assert.ok(T.listar('advogados', reg, { ref: 'Plantão' }).itens.every(m => m.ref === 'Plantão'));

  A.st.gravar('sessao', { email: A.obter(reg).d.email, reg });
  w.LS.ir('todas-mensagens');
  await espera(20);

  // Selo "Aguardando aceite" na mesma linha da referência; bolinha com animação no CSS.
  const selo = w.document.querySelector('.tm-ref-linha .tm-selo-pendente');
  assert.ok(selo, 'selo dentro da linha da referência');
  assert.match(selo.closest('.tm-ref-linha').textContent, /Termos de aceite/);
  assert.match(ler('styles/kit/componentes/todas-mensagens.css'), /\.tm-ponto \{[^}]*animation: tm-piscar/);

  const refsNoGrid = () =>
    [...new Set([...w.document.querySelectorAll('.tm-grade .tm-ref-linha small')].map(s => s.textContent))].sort();
  const clicar = (seletor, valor) => w.document.querySelector(seletor + ' input[value="' + valor + '"]').click();

  // Referência: dropdown com checkboxes (sem pop-up), marcar todos e desmarcar um.
  assert.ok(w.document.querySelector('#tm-refs'), 'dropdown de referências existe no lugar do botão de pop-up');
  assert.match(w.document.querySelector('#tm-refs').textContent, /Marcar\/desmarcar todos/);
  clicar('#tm-refs', 'Plantão');
  assert.deepEqual(refsNoGrid(), ['Plantão']);
  assert.ok(w.document.querySelector('#modal').hidden, 'referência filtra sem abrir pop-up');
  clicar('#tm-refs', '__todos__');
  assert.ok(refsNoGrid().length > 1, 'marcar todos na referência mostra todas');
  assert.equal(w.document.querySelector('#tm-refs input[value="__todos__"]').checked, true);
  clicar('#tm-refs', 'Plantão');
  assert.ok(!refsNoGrid().includes('Plantão'), 'desmarcar uma referência a tira do grid');
  assert.equal(w.document.querySelector('#tm-refs input[value="__todos__"]').checked, false, 'desmarcar um item desmarca o todos');
  clicar('#tm-refs', '__todos__');
  assert.equal(w.document.querySelector('#tm-refs input[value="__todos__"]').checked, true);
  clicar('#tm-refs', '__todos__');
  assert.ok(!w.document.querySelector('.tm-emuso'), 'desmarcar todos limpa o filtro de referências');

  // Setor: mesma primeira opção marcando e desmarcando todos.
  clicar('#tm-setores', '__todos__');
  assert.ok([...new Set([...w.document.querySelectorAll('.tm-grade td .tm-setor')].map(s => s.textContent))].length > 2);
  assert.equal(w.document.querySelector('#tm-setores input[value="__todos__"]').checked, true);
  clicar('#tm-setores', '__todos__');
  assert.ok(!w.document.querySelector('.tm-emuso'), 'desmarcar todos limpa o filtro de setores');
});

test('ADM: marcar todos no dropdown de setores da lista de usuários', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  const todos = () => w.document.querySelectorAll('[data-act="mt-ver"]').length;
  const total = w.ApiTodasMensagens.usuarios().length;
  w.document.querySelector('#mt-setores input[value="Contratos"]').click();
  await espera(20);
  assert.ok(todos() < total, 'um setor filtra a lista');
  w.document.querySelector('#mt-setores input[value="__todos__"]').click();
  await espera(20);
  assert.equal(todos(), total, 'marcar todos volta a mostrar todos os usuários');
  assert.equal(w.document.querySelector('#mt-setores input[value="__todos__"]').checked, true);
});

test('ADM: Ver mensagens é só leitura e registra o acesso; reenviar e lembrete', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  const antes = T.acessos().length;
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  w.document.querySelector('[data-act="mt-ver"][data-id="advogados|ADV-0105"]').click();
  await espera(30);
  assert.equal(w.location.hash, '#/mensagens-de-todos/advogados/ADV-0105');
  assert.equal(T.acessos().length, antes + 1, 'acesso registrado');
  assert.equal(T.acessos()[0].reg, 'ADV-0105');
  w.LS.render();
  assert.equal(T.acessos().length, antes + 1, 'redesenhar não registra de novo');
  assert.match(w.document.querySelector('.tm-pills').textContent, /Somente leitura/);
  const checks = [...w.document.querySelectorAll('[data-act="tm-lido"]')];
  assert.ok(checks.length && checks.every(c => c.disabled), 'checkbox travado para a ADM');
  const termo = T.listar('advogados', 'ADV-0105').todas.find(m => m.termoPendente);
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + termo.id + '"]').click();
  const botoes = [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  assert.deepEqual(botoes, ['◀ Anterior', 'Próxima ▶'], 'ADM não marca Já li nem aceita');
  assert.match(w.document.querySelector('#modal').textContent, /Aguardando aceite do usuário/);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === termo.id).abertaEm, '', 'abrir pela ADM não conta como aberta pelo usuário');
  // Reenviar: a mensagem volta como não lida.
  const lida = T.listar('advogados', 'ADV-0105').todas.find(m => m.lida && !m.termo);
  assert.equal(T.reenviar('advogados', 'ADV-0105', lida.id, 'Gestor (ADM)').ok, true);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lida.id).lida, false);
  // Lembrete de termo pendente: nova mensagem só para o usuário.
  const l = T.lembrarTermo('advogados', 'ADV-0105', 'Gestor (ADM)');
  assert.equal(l.ok, true);
  assert.ok(T.listar('advogados', 'ADV-0105').todas.some(m => m.cod === l.cod && m.ref === 'Lembrete de termo' && m.titulo === 'LEMBRETE · TERMO AGUARDANDO SEU ACEITE'));
  assert.ok(!T.listar('advogados', 'ADV-0104').todas.some(m => m.cod === l.cod), 'lembrete não vai para outro advogado');
  assert.ok(T.relatorio([{ papel: 'advogados', reg: 'ADV-0105' }]).length > 0);
});

test('Design Kit: sem hex, sem <dialog>, sem base64 e sem CJK nos arquivos novos; plugado em todas as roles', () => {
  const arquivos = ['lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js', 'dashboard-adm/mensagens-todos.js', 'styles/kit/componentes/todas-mensagens.css'];
  for (const rel of arquivos) {
    const texto = ler(rel);
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(texto.replace(/#\/[a-z]/g, '')), rel + ' sem cor hex');
    assert.ok(!/<dialog/i.test(texto), rel + ' sem <dialog>');
    assert.ok(!/base64/i.test(texto), rel + ' sem base64');
    assert.ok(!/[぀-ヿ㐀-鿿가-힯]/.test(texto), rel + ' sem CJK');
  }
  assert.match(ler('styles/kit/kit.css'), /componentes\/todas-mensagens\.css/);
  for (const m of ['advogados', 'corretores', 'correspondentes', 'locatarios', 'lideres', 'fotografos', 'investidores', 'administradoras', 'compradores']) {
    for (const s of ['lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js', 'lib/api/suporte-area.js', 'lib/kit/ls-suporte-area.js'])
      assert.equal(ler('app/dashboard/' + m + '/index.html').split(s).length, 2, m + ' carrega ' + s + ' uma vez');
  }
  assert.equal(ler('app/adm/mensagens/index.html').includes('todas-mensagens'), false, 'Mensagens ADM Interno intocado');
});

test('Rechecagem do Testador: ler o termo antes de aceitar e janela atualizada após "Já li" no filtro Não lidas', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  w.document.querySelector('[data-act="tm-aba"][data-v="naolidas"]').click();
  const termo = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + termo.id + '"]').click();
  assert.equal(w.document.querySelector('#modal .tm-doc'), null, 'o termo não fica espremido dentro da janela da mensagem');
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  // Pedido do Roberto (21/12/2026): Ver termo abre em tela cheia, com o aceite e o Voltar para a mensagem.
  assert.ok(w.document.getElementById('modal').classList.contains('tm-termo-cheio'), 'Ver termo abre em tela cheia');
  const doc = w.document.querySelector('#modal .tm-doc');
  assert.ok(doc.querySelector('.v4-card'), 'termo usa o cartão padrão do kit');
  assert.equal(doc.querySelector('.v4-card .v4-pe span:last-child').textContent, 'COD 0005 · V1', 'código oficial do Controle de Termos');
  assert.match(doc.textContent, /POLÍTICA DE PRIVACIDADE/);
  const botoes = () => [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  assert.deepEqual(botoes(), ['◀ Voltar para a mensagem', '✍ Aceitar termo'], 'aceite na própria tela cheia');
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Voltar para a mensagem/.test(b.textContent)).click();
  await espera(10);
  assert.ok(w.document.getElementById('modal').classList.contains('tm-modal'), 'Voltar retorna direto para a mensagem');
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Já li/.test(b.textContent)).click();
  await espera(10);
  assert.ok(botoes().includes('✓ Já lida'), 'janela mostra a mensagem já lida');
  assert.match(w.document.querySelector('#modal .tm-ler-pos').textContent, /✓ lida/);
  // Contrato ligado ao catálogo oficial retorna o texto real do Controle de Termos / catálogo-base.
  const contrato = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000230');
  assert.match(w.ApiTodasMensagens.conteudoTermo(contrato, 'Helena'), /Termo de Adesão, Parceria e Responsabilidade/);
});

test('Rechecagem do Testador: Reenviar na ADM alcança todas as mensagens (busca e Ver mais)', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  w.document.querySelector('[data-act="mt-reenviar"][data-id="advogados|ADV-0105"]').click();
  const total = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').total;
  const opcoes = () => w.document.querySelectorAll('#modal [data-act="mt-reenviar-msg"]').length;
  assert.equal(opcoes(), 30);
  while (w.document.querySelector('#modal [data-act="mt-reenvio-mais"]')) w.document.querySelector('#modal [data-act="mt-reenvio-mais"]').click();
  assert.equal(opcoes(), total, 'todas as ' + total + ' mensagens');
  const busca = w.document.querySelector('#modal [data-mt-reenvio-busca]');
  busca.value = 'MSG-000105';
  busca.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(opcoes(), 1, 'busca por código acha mensagem antiga');
  w.document.querySelector('#modal [data-act="mt-reenviar-msg"]').click();
  const m = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(x => x.cod === 'MSG-000105');
  assert.equal(m.lida, false, 'reenviada volta como não lida');
});

test('Migração v1 → v2 não destrutiva: aceite, leitura, acessos e mensagens enviadas continuam (rechecagem do Testador)', () => {
  // Base gravada pela versão 1: sem o texto dos termos, com aceite, leitura, acesso da ADM e um lembrete enviado.
  const w1 = pagina('app/dashboard/advogados/index.html');
  const T1 = w1.ApiTodasMensagens;
  const lgpd = T1.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  const aceite = T1.aceitarTermo('advogados', 'ADV-0105', lgpd.id, 'Helena Castro Machado').aceite;
  T1.registrarAcessoAdm('Gestor (ADM)', 'advogados', 'ADV-0105');
  const lembrete = T1.lembrarTermo('advogados', 'ADV-0104', 'Gestor (ADM)');
  const v1 = JSON.parse(w1.localStorage.getItem('ls-todas-mensagens-v1:base'));
  v1.versao = 1;
  v1.mensagens.forEach(m => { if (m.termo) delete m.termo.conteudo; });
  const removida = v1.mensagens.findIndex(m => m.cod === 'MSG-000198');
  v1.mensagens.splice(removida, 1);
  // Abre a versão 2 com os dados da versão 1.
  const w2 = pagina('app/dashboard/advogados/index.html', w => w.localStorage.setItem('ls-todas-mensagens-v1:base', JSON.stringify(v1)));
  const T2 = w2.ApiTodasMensagens;
  const depois = T2.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id);
  assert.equal(depois.aceite?.em, aceite.em, 'aceite preservado');
  assert.equal(depois.aceite?.por, aceite.por);
  assert.equal(depois.termoPendente, false, 'Aceitar termo não volta');
  assert.match(T2.conteudoTermo(depois), /POLÍTICA DE PRIVACIDADE/, 'texto do termo completado');
  assert.equal(T2.acessos()[0].reg, 'ADV-0105', 'acessos da ADM preservados');
  assert.ok(T2.listar('advogados', 'ADV-0104').todas.some(m => m.cod === lembrete.cod), 'mensagem enviada preservada');
  assert.ok(T2.listar('advogados', 'ADV-0105').todas.some(m => m.cod === 'MSG-000198'), 'exemplo que faltava foi completado');
  const lidas = T2.listar('advogados', 'ADV-0105').todas.filter(m => m.lida).length;
  assert.ok(lidas >= 50, 'leituras preservadas');
  const salvo = JSON.parse(w2.localStorage.getItem('ls-todas-mensagens-v1:base'));
  assert.equal(salvo.versao, 4);
  assert.ok(salvo.seq >= v1.seq, 'sequência de códigos não volta');
});

test('v4: cores dos setores, botão visível em Advogados e na ADM, Voltar na senha master e selo Somente leitura', async () => {
  const wAdv = pagina('app/dashboard/advogados/index.html');
  const T = wAdv.ApiTodasMensagens;
  assert.equal(T.oculto, false, 'liberado');
  assert.equal(T.setor('Jurídico').cor, 'azul');
  assert.equal(T.setor('Contratos').cor, 'verde');
  assert.equal(T.setor('ADM Rede').cor, 'amarelo');
  assert.equal(T.setor('Financeiro').cor, 'vermelho');
  assert.equal(T.setor('Tecnologia').cor, 'roxo');
  const wAdm = pagina('dashboard-adm/index.html');
  wAdm.LS.ir('mensagens-de-todos');
  await espera(20);
  assert.ok(wAdm.document.querySelector('.tm-pin-acoes [data-act="adm-setor"]'), 'botão Voltar na senha master');
  wAdm.document.querySelector('#mt-pin').value = '121212';
  wAdm.document.querySelector('[data-act="mt-pin"]').click();
  await espera(20);
  assert.doesNotMatch(wAdm.document.querySelector('.tm-faixa').textContent, /acesso com senha master|Somente leitura/i);
  assert.match(wAdm.document.querySelector('.tm-grade').textContent, /Ver msgs/);
});

test('v4 correções: lembrete canônico, contadores coerentes e Voltar no PIN bloqueado', async () => {
  const wAdv = pagina('app/dashboard/advogados/index.html');
  const T = wAdv.ApiTodasMensagens;
  const API = wAdv.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  const lembrete = T.lembrarTermo('advogados', 'ADV-0105', 'Gestor (ADM)');
  assert.equal(lembrete.ok, true);
  const msgLembrete = T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lembrete.id);
  assert.equal(msgLembrete.titulo, 'LEMBRETE · TERMO AGUARDANDO SEU ACEITE');
  assert.equal(msgLembrete.acao?.rotulo, 'ABRIR TODAS AS MENSAGENS');
  assert.equal(msgLembrete.rodape?.esquerda, 'M — TODAS AS MENSAGENS');
  assert.match(msgLembrete.rodape?.direita || '', /^P1 · COD /);
  wAdv.LS.ir('todas-mensagens');
  await espera(20);
  const totalReal = T.listar('advogados', 'ADV-0105').todas.length;
  wAdv.document.querySelector('[data-act="tm-aba"][data-v="termos"]').click();
  await espera(10);
  assert.match(wAdv.document.querySelector('.tm-faixa').textContent, new RegExp('Total: ' + totalReal + ' mensagens'));
  wAdv.document.querySelector('[data-act="tm-aba"][data-v="todas"]').click();
  await espera(10);
  const ultima = [...wAdv.document.querySelectorAll('[data-act="tm-abrir"]')].at(-1);
  ultima.click();
  await espera(10);
  assert.match(wAdv.document.querySelector('#modal .tm-ler-pos').textContent, /^Mensagem 50 de 50 · código /);
  // ADM bloqueada mantém botão Voltar visível.
  const wAdm = pagina('dashboard-adm/index.html', w => {
    w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ bloqueadoAte: Date.now() + 600000, erros: 0 }));
  });
  wAdm.LS.ir('mensagens-de-todos');
  await espera(20);
  assert.ok(wAdm.document.querySelector('.erro-geral'));
  assert.ok(wAdm.document.querySelector('.tm-pin-acoes [data-act="adm-setor"]'), 'Voltar visível no bloqueio');
});

test('v4 integração: migração v2→v3, termo V2 sincroniza texto/aceite e lembrete ignora template PAUSADA', async () => {
  // 1) Migração v2 -> v3 preenche m.termo.origem em bases já gravadas.
  const w0 = pagina('app/dashboard/advogados/index.html');
  w0.ApiTodasMensagens.listar('advogados', 'ADV-0105');
  const v2 = JSON.parse(w0.localStorage.getItem('ls-todas-mensagens-v1:base'));
  v2.versao = 2;
  v2.mensagens.forEach(m => { if (m.termo) delete m.termo.origem; });
  // 2) Termo oficial COD 0005 editado para V2 no Controle de Termos.
  const termosDb = {
    termos: {
      '0005': {
        cod: '0005',
        origem: 'cadastro:advogados:lgpd',
        versoes: [
          { versao: 1, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO V1' } },
          { versao: 2, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO OFICIAL V2 DO GESTOR' } }
        ]
      }
    }
  };
  // 3) Controle de Mensagens: 0005 PAUSADA (deve ser ignorada) e 0006 ATIVA (deve ser usada).
  const msgAdmDb = {
    msgs: {
      '0005': { cod: '0005', status: 'PAUSADA', versoes: [{ versao: 1, dados: { nome: 'Lembrete de termo pausado', conteudo: 'NÃO USAR PAUSADA' } }] },
      '0006': { cod: '0006', status: 'ATIVA', versoes: [{ versao: 1, dados: { nome: 'Lembrete · termo aguardando seu aceite', conteudo: 'TEXTO REAL DO CONTROLE 0006' } }] }
    }
  };
  const w = pagina('app/dashboard/advogados/index.html', win => {
    win.localStorage.setItem('ls-todas-mensagens-v1:base', JSON.stringify(v2));
    win.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb));
    win.localStorage.setItem('lovesale_previa_msgadm_dados_v1', JSON.stringify(msgAdmDb));
  });
  const T = w.ApiTodasMensagens;
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  const migrada = T.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  assert.equal(migrada.termo.origem, 'cadastro:advogados:lgpd', 'migração v2→v3 gravou origem');
  assert.match(T.conteudoTermo(migrada), /TEXTO OFICIAL V2 DO GESTOR/);
  w.LS.ir('todas-mensagens');
  await espera(20);
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + migrada.id + '"]').click();
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  const doc = w.document.querySelector('#modal .tm-doc');
  assert.equal(doc.querySelector('.v4-card .v4-pe span:last-child').textContent, 'COD 0005 · V2');
  assert.match(doc.textContent, /TEXTO OFICIAL V2 DO GESTOR/);
  // Aceite grava código/versão oficiais apresentados.
  const aceite = T.aceitarTermo('advogados', 'ADV-0105', migrada.id, 'Helena Castro Machado').aceite;
  assert.equal(aceite.codigo, '0005');
  assert.equal(aceite.versao, 2);
  assert.equal(aceite.referencia, 'COD 0005 · V2');
  // Lembrete usa somente o template ATIVO (0006), ignorando PAUSADA (0005).
  const lem = T.lembrarTermo('advogados', 'ADV-0105', 'Gestor (ADM)');
  const msgLem = T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lem.id);
  assert.match(msgLem.texto, /TEXTO REAL DO CONTROLE 0006/);
  assert.doesNotMatch(msgLem.texto, /NÃO USAR PAUSADA/);
  assert.equal(msgLem.rodape.direita, 'P1 · COD 0006');
  assert.equal(msgLem.acao.rotulo, 'ABRIR TODAS AS MENSAGENS');
  assert.equal(JSON.parse(w.localStorage.getItem('ls-todas-mensagens-v1:base')).versao, 4);
});

test('v4 bordas: bloqueia aceite se versão mudar durante confirmação e ignora template alheio com canônico pausado', async () => {
  const termosDb = {
    termos: {
      '0005': {
        cod: '0005',
        origem: 'cadastro:advogados:lgpd',
        versoes: [
          { versao: 1, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO V1' } },
          { versao: 2, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO V2 LIDO' } }
        ]
      }
    }
  };
  const msgAdmDb = {
    msgs: {
      '0010': { cod: '0010', origem: 'lembrete-termo', status: 'PAUSADA', versoes: [{ versao: 1, dados: { nome: 'Lembrete canônico', conteudo: 'CANONICO PAUSADO' } }] },
      '0011': { cod: '0011', status: 'ATIVA', versoes: [{ versao: 1, dados: { nome: 'Lembrete de termo de outro módulo', conteudo: 'TEXTO ALHEIO 0011' } }] }
    }
  };
  const w = pagina('app/dashboard/advogados/index.html', win => {
    win.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb));
    win.localStorage.setItem('lovesale_previa_msgadm_dados_v1', JSON.stringify(msgAdmDb));
  });
  const T = w.ApiTodasMensagens;
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  const lgpd = T.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + lgpd.id + '"]').click();
  // Abre a confirmação com V2 exibida.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent)).click();
  await espera(10);
  // Em outra aba, ADM publica V3 antes do clique em Confirmar.
  termosDb.termos['0005'].versoes.push({ versao: 3, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO V3 NÃO LIDO' } });
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb));
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Confirmar').click();
  await espera(20);
  const apos = T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id);
  assert.equal(apos.aceite, null, 'não grava aceite da V3 não exibida');
  assert.equal(apos.leituraPendente, 'COD 0005 · V3', 'pendência persistida na base');
  assert.equal(w.document.querySelector('#modal [data-act="tm-ler-doc"]').dataset.ref, 'COD 0005 · V3', 'recarrega com a nova versão V3');
  assert.ok(w.document.querySelector('#modal .tm-aviso-nova-versao'), 'exibe aviso pedindo leitura da nova versão');
  const btnAceitarAntes = [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent));
  assert.equal(btnAceitarAntes.disabled, true, 'aceite bloqueado até abrir Ver termo da V3');
  // Simula recarregamento completo da página: pendência continua bloqueando até abrir Ver termo da V3.
  const basePersistida = w.localStorage.getItem('ls-todas-mensagens-v1:base');
  const wRecarregada = pagina('app/dashboard/advogados/index.html', win => {
    win.localStorage.setItem('ls-todas-mensagens-v1:base', basePersistida);
    win.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb));
    win.localStorage.setItem('lovesale_previa_msgadm_dados_v1', JSON.stringify(msgAdmDb));
  });
  const TR = wRecarregada.ApiTodasMensagens;
  const APIR = wRecarregada.ApiAdvogados;
  APIR.st.gravar('sessao', { email: APIR.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  wRecarregada.LS.ir('todas-mensagens');
  await espera(20);
  wRecarregada.document.querySelector('[data-act="tm-abrir"][data-id="' + lgpd.id + '"]').click();
  assert.ok(wRecarregada.document.querySelector('#modal .tm-aviso-nova-versao'), 'aviso persiste após recarregar');
  const btnBloqReload = [...wRecarregada.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent));
  assert.equal(btnBloqReload.disabled, true, 'botão segue bloqueado após recarregar');
  // Ao abrir Ver termo da V3, limpa a pendência, libera Aceitar termo e permite confirmar a V3.
  wRecarregada.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  assert.equal(wRecarregada.document.querySelector('#modal .tm-aviso-nova-versao'), null, 'aviso removido após abrir V3');
  const btnAceitarDepois = [...wRecarregada.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent));
  assert.equal(btnAceitarDepois.disabled, false, 'aceite liberado após abrir Ver termo');
  btnAceitarDepois.click();
  await espera(10);
  [...wRecarregada.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Confirmar').click();
  await espera(20);
  const final = TR.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id);
  assert.equal(final.aceite?.referencia, 'COD 0005 · V3', 'grava V3 somente após leitura');
  assert.equal(final.leituraPendente, '', 'pendência limpa após aceite');
  // Canônico pausado: não captura template alheio 0011; cai no fallback oficial.
  const lem = TR.lembrarTermo('advogados', 'ADV-0105', 'Gestor (ADM)');
  const msgLem = TR.listar('advogados', 'ADV-0105').todas.find(m => m.id === lem.id);
  assert.doesNotMatch(msgLem.texto, /TEXTO ALHEIO 0011/);
  assert.equal(msgLem.rodape.direita, 'P1 · COD ____');
});

test('Item 50 (Roberto, 21/12/2026): palavra chave, menu da conta leva a Todas as Mensagens com aviso e o antigo Minhas mensagens sumiu', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('area');
  await espera(20);
  const doc = w.document;
  assert.equal(doc.querySelector('.area-card[data-v="mensagens"]'), null, 'sem o card antigo Minhas mensagens');
  const item = doc.querySelector('.um-menu [data-act="ir"][data-v="todas-mensagens"]');
  assert.ok(item, 'Mensagens / Notificações leva a Todas as Mensagens');
  assert.match(item.textContent, /Mensagens \/ Notificações/);
  const n = w.ApiTodasMensagens.naoLidas('advogados', 'ADV-0105');
  assert.ok(n > 0);
  assert.equal(item.querySelector('.um-num').textContent, String(n), 'contador de não lidas no item do menu');
  assert.ok(doc.querySelector('.um-btn .um-sino'), 'sino no avatar da barra de cima');
  // Link antigo #/mensagens abre Todas as Mensagens.
  w.LS.ir('mensagens');
  await espera(20);
  assert.ok(doc.querySelector('.tm-layout[data-tm-usuario]'), '#/mensagens abre Todas as Mensagens');
  assert.doesNotMatch(doc.body.textContent, /Minhas mensagens/);
  assert.match(doc.querySelector('#tm-refs summary').textContent, /Consultar por palavra chave/);
  assert.doesNotMatch(doc.body.textContent, /Consultar por referência/);
  // Suporte com resposta nova: botão em destaque com contador, em Todas as Mensagens.
  const sup = doc.querySelector('[data-act="tm-suporte"]');
  assert.equal(sup.classList.contains('tm-lado-alerta'), w.ApiSuporteArea.naoLidas('advogados', 'ADV-0105') > 0);
});

test('Correção item 50 (Testador): V1 → V2 → V3 antes de ler a V2 avisa, bloqueia e só libera depois de ler a V3', async () => {
  const termosDb = { termos: { '0005': { cod: '0005', origem: 'cadastro:advogados:lgpd', versoes: [
    { versao: 1, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: 'TEXTO V1' } }
  ] } } };
  const w = pagina('app/dashboard/advogados/index.html', win => win.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb)));
  const T = w.ApiTodasMensagens;
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  const doc = w.document;
  const btn = txt => [...doc.querySelectorAll('#modal .mpe .btn')].find(b => txt.test(b.textContent));
  const publicar = (v, texto) => {
    termosDb.termos['0005'].versoes.push({ versao: v, dados: { modulo: 'Cadastros', titulo: 'LGPD', conteudo: texto } });
    w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(termosDb));
  };
  const lgpd = T.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  doc.querySelector('[data-act="tm-abrir"][data-id="' + lgpd.id + '"]').click();
  // Abre a confirmação com a V1; a ADM publica a V2 antes de confirmar: aceite bloqueado e pendência da V2.
  btn(/Aceitar termo/).click();
  await espera(10);
  publicar(2, 'TEXTO V2');
  btn(/^Confirmar$/).click();
  await espera(20);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).leituraPendente, 'COD 0005 · V2');
  // Sai a V3 antes de ler a V2: ao reabrir, aviso da V3 e aceite bloqueado.
  publicar(3, 'TEXTO V3 VIGENTE');
  w.LS.fecharModal();
  doc.querySelector('[data-act="tm-abrir"][data-id="' + lgpd.id + '"]').click();
  assert.match(doc.querySelector('#modal .tm-aviso-nova-versao').textContent, /COD 0005 · V3/, 'avisa a versão vigente');
  assert.equal(btn(/Aceitar termo/).disabled, true, 'aceite bloqueado até ler a V3');
  // Ler a V3 em tela cheia libera o aceite, que abre a confirmação e grava a V3.
  doc.querySelector('#modal [data-act="tm-ler-doc"]').click();
  assert.match(doc.querySelector('#modal .tm-doc').textContent, /TEXTO V3 VIGENTE/);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).leituraPendente, '');
  btn(/Voltar para a mensagem/).click();
  await espera(10);
  assert.equal(doc.querySelector('#modal .tm-aviso-nova-versao'), null);
  assert.equal(btn(/Aceitar termo/).disabled, false, 'aceite liberado depois de ler a V3');
  btn(/Aceitar termo/).click();
  await espera(10);
  btn(/^Confirmar$/).click();
  await espera(20);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).aceite?.referencia, 'COD 0005 · V3');
});

// ---------- todas as roles (pedido do Roberto, 22/12/2026) ----------
const ROLES = {
  advogados: ['ADV-0105', 'ADV-0104'],
  corretores: ['CRT-0001', 'CRT-0002'],
  lideres: ['LID-0001', 'LID-0002'],
  correspondentes: ['COR-0001', 'COR-0002'],
  fotografos: ['FOT-0001', 'FOT-0010'],
  investidores: ['INV-0006', 'INV-0003'],
  locatarios: ['LOC-0005', 'LOC-0015'],
  administradoras: ['ADMI-0009', 'ADMI-0010'],
  compradores: ['CMP-0001', 'CMP-0002']
};
const apiDe = (w, papel) => w['Api' + papel[0].toUpperCase() + papel.slice(1)];
// Entra com a conta e devolve o começo das rotas do módulo (Compradores leva o código na rota).
function entrarNaRole(w, papel, reg) {
  const api = apiDe(w, papel);
  w.LS.store(api.NS || w.LS.modulos.obter(papel).ns).gravar('sessao', papel === 'compradores' ? { id: reg } : { email: api.obter(reg).d.email, reg });
  return papel === 'compradores' ? 'c/' + reg + '/' : '';
}

for (const [papel, regs] of Object.entries(ROLES)) {
  test('Todas as roles · ' + papel + ': cartão na área, grid isolado para 2 usuários, menu e Suporte', async () => {
    const w = pagina('app/dashboard/' + papel + '/index.html');
    const T = w.ApiTodasMensagens;
    const doc = w.document;
    const soDele = reg => T.listar(papel, reg).todas.filter(m => m.para.reg === reg && m.termo);
    for (const [i, reg] of regs.entries()) {
      const outro = regs[1 - i];
      const de = entrarNaRole(w, papel, reg);
      if (papel === 'locatarios') w.ApiLocatarios.st.gravar('bem-vindo-' + reg, true); // já viu a mensagem do coração
      w.LS.ir(de + 'area');
      await espera(80);
      w.LS.fecharModal();
      const cartao = doc.querySelector('.area-card[data-v="' + de + 'todas-mensagens"]');
      assert.ok(cartao, reg + ': cartão TODAS AS MENSAGENS');
      assert.equal(doc.querySelector('.area-card[data-v="mensagens"]'), null, 'sem o antigo Minhas mensagens');
      assert.match(cartao.querySelector('.area-card-sino').textContent, new RegExp('\\b' + T.naoLidas(papel, reg) + '$'));
      assert.ok(doc.querySelector('.um-menu [data-v="' + de + 'todas-mensagens"] .um-num'), 'menu da conta com o número');
      cartao.click();
      await espera(20);
      const grade = doc.querySelector('.tm-layout[data-tm-usuario="' + papel + '|' + reg + '"]');
      assert.ok(grade, reg + ': grid aberto');
      const [meu] = soDele(reg);
      const [alheio] = soDele(outro);
      assert.ok(meu && alheio && meu.cod !== alheio.cod);
      assert.ok(grade.textContent.includes(meu.cod));
      assert.ok(!grade.textContent.includes(alheio.cod), 'não vê o documento de ' + outro);
      assert.ok(T.aceitarTermo(papel, reg, alheio.id, 'Outra pessoa').erro);
      // Endereço antigo e ida e volta do Suporte.
      doc.querySelector('[data-act="tm-suporte"]').click();
      await espera(20);
      assert.equal(w.LS.rota(), de + 'suporte');
      assert.ok(doc.querySelector('[data-act="sa-tipo"]'), 'Suporte dentro da área');
      doc.querySelector('[data-act="sa-voltar"]').click();
      await espera(20);
      assert.equal(w.LS.rota(), de + 'todas-mensagens');
      w.LS.ir(de + 'mensagens');
      await espera(20);
      assert.ok(doc.querySelector('.tm-layout'), '#/mensagens abre Todas as Mensagens');
      doc.querySelector('.tm-voltar').click();
      await espera(20);
      assert.equal(w.LS.rota(), de + 'area');
    }
    // Termo LGPD da role: texto oficial do Controle de Termos, sem campo por preencher, e aceite gravado.
    const reg = regs[0];
    w.LS.ir(entrarNaRole(w, papel, reg) + 'todas-mensagens');
    await espera(20);
    const lgpd = T.listar(papel, reg).todas.find(m => m.cod === 'MSG-000231');
    assert.match(T.termoOficial(lgpd.termo).codigo, /^\d{4}$/, 'termo catalogado');
    doc.querySelector('[data-act="tm-abrir"][data-id="' + lgpd.id + '"]').click();
    doc.querySelector('#modal [data-act="tm-ler-doc"]').click();
    assert.doesNotMatch(doc.querySelector('#modal .tm-doc').textContent, /\[(nome_completo|NOME_INVESTIDOR|CPF_INVESTIDOR)\]/, 'dados da pessoa preenchidos');
    [...doc.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent)).click();
    await espera(10);
    [...doc.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Confirmar').click();
    await espera(20);
    assert.ok(T.listar(papel, reg).todas.find(m => m.id === lgpd.id).aceite.por.endsWith('(' + reg + ')'));
    assert.deepEqual([...(w.LS.acoesDuplicadas || [])], []);
    w.close();
  });
}

test('Todas as roles: mensagem do cadastro entra no grid uma vez só e soma no sino', async () => {
  const w = pagina('app/dashboard/corretores/index.html');
  const T = w.ApiTodasMensagens;
  entrarNaRole(w, 'corretores', 'CRT-0002');
  const antes = T.naoLidas('corretores', 'CRT-0002');
  w.ApiCorretores.st.gravar('mensagens', [{ id: 'm-teste-1', ts: Date.now(), cod: 'CR-99', tag: 'AVISOS', titulo: 'Aviso de teste', texto: 'Texto.', para: 'Corretor', reg: 'CRT-0002', lida: false }]);
  w.LS.ir('todas-mensagens');
  await espera(20);
  w.LS.render();
  assert.equal(T.listar('corretores', 'CRT-0002').todas.filter(m => m.cod === 'CR-99').length, 1);
  assert.equal(T.naoLidas('corretores', 'CRT-0002'), antes + 1);
  assert.equal(T.listar('corretores', 'CRT-0001').todas.filter(m => m.cod === 'CR-99').length, 0);
});

test('Compradores: a equipe que abre o cadastro não vê as mensagens do comprador (LGPD)', async () => {
  const w = pagina('app/dashboard/compradores/index.html');
  w.LS.ir('c/CMP-0001/area');
  await espera(20);
  assert.equal(w.document.querySelector('.area-card[data-v$="todas-mensagens"]'), null);
  for (const tela of ['todas-mensagens', 'mensagens', 'suporte']) {
    w.LS.ir('c/CMP-0001/' + tela);
    await espera(20);
    assert.equal(w.document.querySelector('.tm-layout'), null, tela);
  }
});

test('ADM: abre as mensagens de cada role só para leitura; quem só recebeu convite fica fora e quem está preenchendo entra', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  const lista = T.usuarios();
  assert.ok(lista.some(u => u.reg === 'CRT-0028'), 'criou a conta e ainda preenche: já recebe mensagens');
  for (const fora of ['LID-0008', 'ADMI-0001', 'ADMI-0002']) assert.ok(!lista.some(u => u.reg === fora), fora);
  for (const [papel, [reg]] of Object.entries(ROLES)) {
    w.LS.ir('mensagens-de-todos/' + papel + '/' + reg);
    await espera(20);
    assert.ok(w.document.querySelector('.tm-layout[data-tm-usuario="' + papel + '|' + reg + '"]'), papel);
    assert.equal(T.acessos()[0].reg, reg, 'acesso registrado');
    assert.ok([...w.document.querySelectorAll('[data-act="tm-lido"]')].every(c => c.disabled), papel + ' só leitura');
    assert.equal(T.lembrarTermo(papel, reg, 'Gestor (ADM)').ok, true, papel + ' recebe lembrete');
  }
});

test('Migração v3 → v4: quem já usava a prévia ganha os exemplos das outras roles sem perder nada', () => {
  const w1 = pagina('app/dashboard/advogados/index.html');
  w1.ApiTodasMensagens.listar('advogados', 'ADV-0105');
  const v3 = JSON.parse(w1.localStorage.getItem('ls-todas-mensagens-v1:base'));
  v3.versao = 3;
  v3.seq = 240;
  v3.mensagens = v3.mensagens.filter(m => m.para.papel === 'advogados');
  v3.estado = { 'advogados|ADV-0105': v3.estado['advogados|ADV-0105'] };
  v3.usuarios = { 'advogados|ADV-0105': { ultimoAcesso: '20/12/2026 08:00' } };
  const w2 = pagina('app/dashboard/corretores/index.html', w => w.localStorage.setItem('ls-todas-mensagens-v1:base', JSON.stringify(v3)));
  const T = w2.ApiTodasMensagens;
  assert.equal(T.listar('advogados', 'ADV-0105').todas.length, v3.mensagens.filter(m => !m.para.reg || m.para.reg === 'ADV-0105').length);
  const crt = T.listar('corretores', 'CRT-0001').todas;
  assert.equal(crt.length, 7);
  assert.equal(crt.filter(m => m.lida).length, 2);
  const salvo = JSON.parse(w2.localStorage.getItem('ls-todas-mensagens-v1:base'));
  assert.equal(salvo.seq, 240);
  assert.equal(salvo.usuarios['advogados|ADV-0105'].ultimoAcesso, '20/12/2026 08:00');
  assert.equal(new Set(salvo.mensagens.map(m => m.id)).size, salvo.mensagens.length, 'ids únicos');
});
