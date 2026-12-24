/* Mensagens em chat: miolo de Minhas Mensagens nas 9 roles (22/12/2026). Contatos por setor e por pessoa, conversa em
   balões, filtros que somam e janela de leitura. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');

// A tela tem uma conversa de exemplo só (advogado e líder). Filtros e ordem são testados com mais estas: a outra pessoa, se a última
// fala dela está por ler e as falas [quem, dia de dezembro, texto].
const EU = 'advogados|ADV-0105';
const conversa = (outra, porLer, falas) => ({
  id: [EU, outra].sort().join('~'),
  pessoas: [EU, outra],
  nomes: { [outra]: 'Pessoa ' + outra.split('|')[1] },
  mensagens: falas.map(([de, dia, texto], i) => ({ id: 'x-' + i, de: de === 'eu' ? EU : outra, ts: new Date(2026, 11, dia, 10, i).getTime(), texto, lida: !porLer || i < falas.length - porLer }))
});
const OUTRAS = [
  conversa('corretores|CRT-0001', 2, [['eu', 18, 'Já existe minuta?'], ['ela', 21, 'Existe.'], ['ela', 21, 'Podemos conversar?']]),
  conversa('correspondentes|COR-0001', 0, [['eu', 19, 'O banco pediu a averbação.'], ['ela', 19, 'Certo.']]),
  conversa('compradores|CMP-0001', 1, [['eu', 20, 'Bom dia!'], ['ela', 21, 'Quem paga o ITBI?']]),
  conversa('investidores|INV-0006', 0, [['ela', 17, 'O imóvel está ocupado.']]),
  conversa('locatarios|LOC-0005', 0, [['ela', 18, 'Posso sair antes do fim do contrato?']])
];

async function abrir({ papel = 'advogados', reg = 'ADV-0105', outras = [] } = {}) {
  const rel = 'app/dashboard/' + papel + '/index.html';
  const arquivo = path.join(raiz, rel);
  const html = ler(rel);
  const w = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' }).window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  const api = w['Api' + papel[0].toUpperCase() + papel.slice(1)];
  api.st.gravar('sessao', { email: api.obter(reg).d.email, reg });
  if (outras.length) w.ApiMensagensChat.st.gravar('conversas', outras);
  w.LS.ir('todas-mensagens');
  await new Promise(r => setTimeout(r, 30));
  return w;
}
const $$ = (w, s) => [...w.document.querySelectorAll(s)];
// Setores da rede; as pessoas têm código com "|".
const contatos = w => $$(w, 'li .chat-contato').map(b => b.dataset.v).filter(v => !v.includes('|'));
const pessoas = w => $$(w, 'li .chat-contato').map(b => b.dataset.v).filter(v => v.includes('|'));
const contato = (w, nome) => $$(w, 'li .chat-contato').find(b => b.dataset.v === nome);

test('agrupamento: um contato por setor, última mensagem mais nova em cima, conversa da mais antiga para a mais nova', async () => {
  const w = await abrir();
  const C = w.ApiMensagensChat;
  const m = (id, setor, ts, lida, extra) => ({ id, cod: id, setor, ts, lida, ...extra });
  const lista = [m('a', 'Suporte', 9, true), m('b', 'Contratos', 5, true, { termo: {}, termoPendente: true }), m('c', 'ADM Rede', 7, false), m('d', 'ADM Rede', 3, true)];
  const r = C.conversas(lista);
  assert.equal(r.map(c => c.id).join(), 'Suporte,ADM Rede,Contratos');
  assert.equal(r[1].mensagens.map(x => x.id).join(), 'd,c');
  assert.equal(r[1].naoLidas, 1);
  assert.equal(r[2].termosPendentes, 1);
  const longas = Array.from({ length: 70 }, (_, i) => m('m' + i, 'ADM Rede', i, true));
  const [conversa] = C.conversas(longas);
  assert.equal(C.trecho(conversa).mensagens.length, 50);
  assert.equal(C.trecho(conversa).anteriores, 20);
  // Uma mensagem pendente antiga nunca fica escondida atrás de "Ver mensagens anteriores".
  longas[5].lida = false;
  assert.equal(C.trecho(C.conversas(longas)[0]).anteriores, 5);
});

test('tela: contatos, conversa, "Já li" e filtros da tela oficial', async () => {
  const w = await abrir();
  assert.ok(!w.document.querySelector('.tm-grade'), 'sem o grid');
  assert.equal(contatos(w)[0], 'Jurídico');
  // Correções (22/12/2026): sem menu lateral nem palavra chave; o nome fica só no menu da conta.
  assert.ok(!w.document.querySelector('.tm-lado, #tm-refs, [data-act="tm-ultimas10"]'));
  assert.equal(w.document.querySelector('.tm-faixa'), null, 'sem a faixa azul (22/12/2026)');
  assert.match(w.document.querySelector('.topo').textContent, /Helena Castro Machado/);
  assert.match(w.document.querySelector('.chat-consultas [data-act="tm-periodo"]').textContent, /Consultar por período/);
  assert.equal(w.document.querySelector('[data-tm-busca]').placeholder, 'Buscar por código ou palavra chave');
  contato(w, 'Jurídico').click();
  assert.ok(w.document.querySelector('.chat-pe [data-act="tm-suporte"]'), 'o suporte fica no botão da conversa');
  contato(w, 'Tecnologia').click();
  assert.equal($$(w, '.chat-item').length, 1);
  assert.match(w.document.querySelector('.chat-item').textContent, /Olá, Helena Castro Machado\./);
  w.document.querySelector('.chat-jali').click();
  assert.ok(w.document.querySelector('.chat-item .ld'), 'ficou lida');
  assert.ok(w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000226').lida, 'vale na tela oficial');
  contato(w, 'ADM Rede').click();
  assert.equal($$(w, '.chat-item').length, 50);
  w.document.querySelector('.chat-anteriores').click();
  assert.equal($$(w, '.chat-item').length, 54);
  const busca = w.document.querySelector('[data-tm-busca]');
  busca.value = 'plantao';
  busca.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(contatos(w).join(), 'ADM Rede');
  assert.equal($$(w, '.chat-item').length, 1);
});

const grupo = (w, v) => w.document.querySelector('.chat-grupos [data-v="' + v + '"]');
const buscar = (w, texto) => {
  const campo = w.document.querySelector('[data-tm-busca]');
  campo.value = texto;
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
};

test('seletor: Mensagens mostra as pessoas e Avisos da Rede mostra sistema, ADM e suporte', async () => {
  const w = await abrir({ outras: OUTRAS });
  assert.ok(w.document.getElementById('tm-cargos') && !w.document.getElementById('tm-setores'), 'Mensagens: só a lista de cargos');
  assert.equal(grupo(w, 'pessoas').getAttribute('aria-pressed'), 'true', 'abre em Mensagens quando há conversa não lida');
  assert.match(grupo(w, 'pessoas').textContent, /^💬Mensagens\d+$/);
  assert.equal(contatos(w).length, 0);
  assert.equal(pessoas(w).length, 6);
  grupo(w, 'rede').click();
  assert.match(grupo(w, 'rede').textContent, /^📢Avisos da Rede\d+$/);
  assert.ok(w.document.getElementById('tm-setores') && !w.document.getElementById('tm-cargos'), 'Avisos da Rede: só a lista de setores');
  assert.equal(contatos(w).length, 6);
  assert.equal(pessoas(w).length, 0);
  // Termo só existe nos avisos: Com termo leva para lá e Mensagens sai desse filtro.
  grupo(w, 'pessoas').click();
  w.document.querySelector('[data-act="tm-aba"][data-v="termos"]').click();
  assert.equal(grupo(w, 'rede').getAttribute('aria-pressed'), 'true');
  grupo(w, 'pessoas').click();
  assert.equal(w.document.querySelector('[data-act="tm-aba"][data-v="todas"]').getAttribute('aria-pressed'), 'true');
  // Resultado no outro botão: a tela mostra o atalho.
  buscar(w, 'MSG-000226');
  const atalho = w.document.querySelector('.chat-vazio [data-act="tm-grupo"]');
  assert.equal(atalho.textContent, 'Ver em Avisos da Rede (1)');
  atalho.click();
  assert.equal(contatos(w).join(), 'Tecnologia');
  buscar(w, 'zzzz');
  assert.equal(w.document.querySelector('.chat-vazio button'), null);
  assert.ok(w.document.querySelector('.chat > .chat-conversa .chat-topo'), 'sem resultado, a conversa vazia continua à direita');
  assert.ok(grupo(w, 'rede'), 'sem resultado, o seletor continua na tela');
});

test('seletor: sem conversa não lida, abre em Avisos da Rede', async () => {
  const w = await abrir();
  assert.equal(grupo(w, 'rede').getAttribute('aria-pressed'), 'true');
  const C = w.ApiMensagensChat;
  const eu = { papel: 'advogados', reg: 'ADV-0105' };
  assert.equal(C.grupoInicial(eu, 0), 'pessoas', 'tudo lido: as conversas');
  assert.equal(C.grupoInicial({ papel: 'advogados', reg: 'ADV-0104' }, 0), 'rede', 'sem nenhuma conversa: os avisos');
});

test('sem conversa nenhuma: a mesma tela, com contatos e conversa vazios', async () => {
  const w = await abrir();
  w.ApiMensagensChat.st.gravar('conversas', [{ id: 'advogados|ADV-0105~lideres|LID-0001', pessoas: ['advogados|ADV-0105', 'lideres|LID-0001'], mensagens: [] }]);
  w.LS.render();
  grupo(w, 'pessoas').click();
  assert.equal(pessoas(w).length, 0);
  assert.equal(w.document.querySelector('.chat-vazio').textContent, 'Nenhuma conversa ainda');
  assert.ok(w.document.querySelector('.chat-conversa .chat-escrever textarea').disabled);
  assert.match(w.document.querySelector('.chat-rolagem').textContent, /a conversa aparece aqui/);
});

test('listas: cargo filtra Mensagens, setor filtra Avisos da Rede e trocar de botão limpa', async () => {
  const w = await abrir({ outras: OUTRAS });
  const marcar = (id, valor) => $$(w, '#' + id + ' input').find(i => i.value === valor).click();
  assert.equal($$(w, '#tm-cargos .chat-setor').length, 7, 'Todos os cargos e os 6 com conversa');
  marcar('tm-cargos', 'Corretor');
  assert.equal(pessoas(w).join(), 'advogados|ADV-0105~corretores|CRT-0001');
  assert.equal(w.document.getElementById('tm-cargos').open, true, 'continua aberta para marcar outro');
  assert.match(w.document.querySelector('.tm-emuso').textContent, /Cargos: Corretor/);
  grupo(w, 'rede').click();
  assert.equal(w.document.querySelector('.tm-emuso'), null);
  marcar('tm-setores', 'Financeiro');
  marcar('tm-setores', 'Suporte');
  assert.equal(contatos(w).join(), 'Financeiro,Suporte');
  w.document.querySelector('#tm-setores [data-act="tm-escolher"]').click();
  assert.equal(contatos(w).length, 6);
  grupo(w, 'pessoas').click();
  assert.equal(pessoas(w).length, 6);
});

test('Não lidas: abrir o termo já conta como lida e o número baixa depois de passar por Todas', async () => {
  const w = await abrir({ outras: OUTRAS });
  const chip = v => w.document.querySelector('[data-act="tm-aba"][data-v="' + v + '"]');
  const numero = () => Number(chip('naolidas').textContent.match(/\d+/)[0]);
  grupo(w, 'rede').click();
  chip('naolidas').click();
  const antes = numero();
  contato(w, 'Jurídico').click();
  const abrirTermo = w.document.querySelector('.chat-atencao [data-act="tm-abrir"]');
  const id = abrirTermo.dataset.id;
  abrirTermo.click();
  w.LS.fecharModal();
  assert.equal(numero(), antes - 1);
  assert.ok(w.document.querySelector('.chat-item[data-id="' + id + '"]'), 'continua na tela até trocar de filtro');
  chip('todas').click();
  chip('naolidas').click();
  assert.equal(numero(), antes - 1);
  const m = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(x => x.id === id);
  assert.ok(m.lida && m.termoPendente && !m.aceite, 'lida não vale como aceite');
});

test('Não lidas: o que acabou de ser lido fica até trocar de filtro ou sair da tela', async () => {
  const w = await abrir({ outras: OUTRAS });
  const aba = v => w.document.querySelector('[data-act="tm-aba"][data-v="' + v + '"]').click();
  const espera = () => new Promise(r => setTimeout(r, 20));
  grupo(w, 'rede').click();
  aba('naolidas');
  const numero = () => Number(w.document.querySelector('[data-act="tm-aba"][data-v="naolidas"]').textContent.match(/\d+/)[0]);
  const antes = numero();
  contato(w, 'Tecnologia').click();
  w.document.querySelector('.chat-jali').click();
  assert.ok(contato(w, 'Tecnologia'), 'continua na lista depois de Já li');
  assert.ok(w.document.querySelector('.chat-item .chat-visto'), 'com a marca de lida');
  assert.equal(numero(), antes - 1, 'o número já desce');
  contato(w, 'Financeiro').click();
  w.document.querySelector('.chat-jali').click();
  assert.ok(contato(w, 'Tecnologia') && contato(w, 'Financeiro'), 'uma leitura não tira a outra');
  aba('todas');
  aba('naolidas');
  assert.ok(!contato(w, 'Tecnologia') && !contato(w, 'Financeiro'), 'trocou de filtro: saem de Não lidas');
  // Conversa com pessoa: abrir já marca como lida, e ela também fica.
  grupo(w, 'pessoas').click();
  const [primeira, segunda] = pessoas(w);
  contato(w, primeira).click();
  contato(w, segunda).click();
  assert.equal(pessoas(w).join(), [primeira, segunda].join());
  w.LS.ir('area');
  await espera();
  w.LS.ir('todas-mensagens');
  await espera();
  aba('naolidas');
  assert.equal(pessoas(w).length, 0, 'saiu da tela: não volta para Não lidas');
});

test('mensagem lida: dois certos embaixo do coração com a dica "Foi lido"', async () => {
  const w = await abrir();
  contato(w, 'Tecnologia').click();
  assert.equal(w.document.querySelector('.chat-visto'), null, 'não lida: só o coração');
  w.document.querySelector('.chat-jali').click();
  const visto = w.document.querySelector('.chat-item .chat-visto');
  assert.equal(visto.dataset.dica, 'Foi lido');
  assert.ok(visto.querySelector('.tl-ico'));
  assert.equal(visto.lastElementChild.textContent, '✓✓');
});

test('contrato e termo continuam na janela Abrir, com aceite', async () => {
  const w = await abrir();
  contato(w, 'Contratos').click();
  assert.ok(!w.document.querySelector('.chat-jali'), 'sem atalho de leitura no contrato');
  w.document.querySelector('.chat-item [data-act="tm-abrir"]').click();
  const modal = w.document.getElementById('modal');
  assert.equal(modal.hidden, false);
  assert.match(modal.className, /tm-modal/);
  assert.match(modal.textContent, /Ver termo/);
  assert.match(modal.textContent, /Mensagem 1 de 1/, 'Anterior e Próxima seguem a conversa');
  // O aceite existe só na tela Ver termo (22/12/2026).
  const aceitar = () => $$(w, '#modal button').find(b => /Aceitar termo/.test(b.textContent));
  assert.ok(!aceitar(), 'sem Aceitar termo na mensagem');
  modal.querySelector('[data-act="tm-ler-doc"]').click();
  assert.ok(aceitar(), 'Aceitar termo na tela do termo');
  aceitar().click();
  await new Promise(r => setTimeout(r, 20));
  $$(w, '#modal button').find(b => b.textContent === 'Confirmar').click();
  await new Promise(r => setTimeout(r, 20));
  assert.ok(w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000230').aceite);
});

test('pessoas: conversa com outras roles, envio pelo chat e resposta vista pela outra conta', async () => {
  const w = await abrir({ outras: OUTRAS });
  const C = w.ApiMensagensChat;
  const id = 'advogados|ADV-0105~corretores|CRT-0001';
  assert.ok(pessoas(w).includes(id));
  assert.ok(pessoas(w).length >= 3);
  assert.match(contato(w, id).textContent, /Corretor/);
  assert.equal(contato(w, id).querySelector('.chat-num').textContent, '2');
  contato(w, id).click();
  assert.equal(contato(w, id).querySelector('.chat-num'), null, 'abrir a conversa marca como lida');
  assert.equal(pessoas(w)[0], id, 'a conversa aberta não desce na lista');
  assert.ok($$(w, '.chat-minha').length && $$(w, '.chat-fala:not(.chat-minha)').length, 'falas dos dois lados');
  const escrever = txt => {
    const campo = w.document.getElementById('chat-texto');
    campo.value = txt;
    campo.dispatchEvent(new w.Event('input', { bubbles: true }));
    campo.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  };
  const total = $$(w, '.chat-fala').length;
  escrever('   ');
  assert.equal($$(w, '.chat-fala').length, total, 'mensagem vazia não vai');
  escrever('Pode ser às 15h. <b>Combinado</b>');
  const ultima = $$(w, '.chat-fala').at(-1);
  assert.equal($$(w, '.chat-fala').length, total + 1);
  assert.match(ultima.textContent, /<b>Combinado<\/b>/, 'texto da pessoa nunca vira HTML');
  assert.match(ultima.textContent, /✓ Enviada/);
  assert.equal(w.document.getElementById('chat-texto').value, '');
  // Do outro lado: o corretor recebe como não lida; ao abrir, quem enviou vê "Lida".
  const corretor = { papel: 'corretores', reg: 'CRT-0001' };
  const dele = () => C.pessoas(corretor).find(c => c.id === id);
  assert.equal(dele().naoLidas, 1);
  C.marcarLidas(corretor, id);
  w.LS.render();
  assert.match($$(w, '.chat-fala').at(-1).textContent, /✓✓ Lida/);
  // Só quem participa vê ou escreve.
  const outra = { papel: 'advogados', reg: 'ADV-0104' };
  assert.equal(C.pessoas(outra).length, 0);
  assert.ok(C.enviar(outra, id, 'oi').erro);
  assert.ok(!w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.some(m => /Combinado/.test(m.texto)), 'não entra na tela oficial');
});

test('pessoas: busca, cargo, período, termo e não lidas também filtram', async () => {
  const w = await abrir({ outras: OUTRAS });
  const C = w.ApiMensagensChat;
  const eu = { papel: 'advogados', reg: 'ADV-0105' };
  const f = x => C.filtrar(C.pessoas(eu), { nomeCargo: p => w.ApiTodasMensagens.PAPEIS[p].nome.replace('(a)', ''), ...x }).map(c => c.pessoa.papel).join();
  assert.equal(f({ busca: 'averbacao' }), 'correspondentes');
  assert.equal(f({ busca: 'LID-0001' }), 'lideres');
  assert.equal(f({ busca: 'corretor' }).split(',')[0], 'corretores', 'a busca também acha pelo cargo');
  assert.equal(f({ aba: 'termos' }), '');
  assert.equal(f({ aba: 'naolidas' }), 'corretores,compradores');
  assert.equal(f({ de: '2026-12-21', ate: '2026-12-21' }), 'corretores,compradores');
});

test('contatos: ordem pela última mensagem; clicar não muda o lugar e enviar leva para o topo', async () => {
  const w = await abrir({ outras: OUTRAS });
  const ordem = () => $$(w, 'li .chat-contato').map(b => b.dataset.v);
  const inicio = ordem();
  assert.equal(inicio.length, 6);
  for (const id of [...inicio].reverse()) {
    $$(w, 'li .chat-contato').find(b => b.dataset.v === id).click();
    assert.equal(ordem().join(), inicio.join(), 'clicou em ' + id);
  }
  const f = (id, ts, lida) => ({ id, ultima: { ts }, mensagens: [{ lida }] });
  assert.equal(w.ApiMensagensChat.ordenar([f('a', 1, false), f('b', 3, true), f('c', 2, false)]).map(c => c.id).join(), 'b,c,a');
  const ultimo = [...inicio].reverse().find(id => id.includes('~'));
  $$(w, 'li .chat-contato').find(b => b.dataset.v === ultimo).click();
  const campo = w.document.querySelector('.chat textarea');
  campo.value = 'Olá';
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
  w.document.querySelector('[data-act="chat-enviar"]').click();
  assert.equal(ordem()[0], ultimo);
});

test('exemplo: só a conversa do advogado com o líder de vendas, vista pelos dois', async () => {
  const id = 'advogados|ADV-0105~lideres|LID-0001';
  const w = await abrir();
  const C = w.ApiMensagensChat;
  grupo(w, 'pessoas').click();
  assert.equal(pessoas(w).join(), id);
  assert.match(contato(w, id).textContent, /Marcelo Tavares Lima.*Líder de vendas/);
  assert.equal(C.pessoas({ papel: 'advogados', reg: 'ADV-0104' }).length, 0, 'outra conta não ganha conversa');
  const lider = await abrir({ papel: 'lideres', reg: 'LID-0001' });
  grupo(lider, 'pessoas').click();
  assert.equal(pessoas(lider).join(), id);
  assert.match(contato(lider, id).textContent, /Helena Castro Machado.*Advogado/);
  contato(lider, id).click();
  assert.ok(lider.document.getElementById('chat-texto'), 'o líder responde');
});

test('sino da role soma a mensagem de pessoa; trocar de conta fecha a conversa', async () => {
  const w = await abrir();
  const C = w.ApiMensagensChat;
  const id = 'advogados|ADV-0105~lideres|LID-0001';
  const sino = () => Number(w.document.querySelector('.um-menu [data-v="todas-mensagens"] .um-num').textContent);
  const antes = sino();
  assert.ok(C.enviar({ papel: 'lideres', reg: 'LID-0001', nome: 'Marcelo Tavares Lima' }, id, 'Combinado?').ok);
  w.LS.render();
  assert.equal(C.naoLidas('advogados', 'ADV-0105'), 1);
  assert.equal(sino(), antes + 1);
  assert.equal(grupo(w, 'pessoas').querySelector('.chat-num').textContent, '1');
  assert.equal(Number(grupo(w, 'rede').querySelector('.chat-num').textContent), w.ApiTodasMensagens.naoLidas('advogados', 'ADV-0105'));
  grupo(w, 'pessoas').click();
  assert.match($$(w, '.tm-filtros .chip')[1].textContent, /\(1\)/, 'Não lidas conta o botão escolhido');
  contato(w, id).click();
  assert.equal(sino(), antes, 'abrir marca como lida');
  w.ApiAdvogados.st.gravar('sessao', { email: w.ApiAdvogados.obter('ADV-0104').d.email, reg: 'ADV-0104' });
  w.LS.render();
  assert.equal(pessoas(w).length, 0);
  assert.equal(grupo(w, 'rede').getAttribute('aria-pressed'), 'true', 'outra conta recomeça os filtros');
  assert.equal(w.document.querySelector('.chat-lendo'), null);
});

test('página temporária da prévia removida', () => {
  assert.ok(!fs.existsSync(path.join(raiz, 'app/mensagens-chat')));
  for (const rel of ['prototipo/dados-testes.js', 'api/testes.mjs']) assert.doesNotMatch(ler(rel), /mensagens-chat/, rel);
});

test('Design Kit: guia Mensagens em chat com regras e amostras da própria tela', () => {
  const rel = 'app/kit/index.html';
  const html = ler(rel);
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + '?secao=mensagens-chat', runScripts: 'outside-only' }).window;
  w.scrollTo = () => {};
  for (const [, src, codigo] of html.matchAll(/<script(?: src="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)) {
    w.eval(src ? fs.readFileSync(path.resolve(raiz, 'app/kit', src), 'utf8') : codigo);
  }
  w.LS.render();
  for (const id of ['mensagens-chat', 'chat-contatos', 'chat-consultas', 'chat-conversa', 'chat-cores']) assert.ok(w.document.getElementById(id), id);
  assert.equal($$(w, '#chat-contatos .chat-contato').length, 3);
  assert.equal($$(w, '#chat-consultas .chat-consulta').length, 4);
  assert.equal($$(w, '#chat-consultas .chat-grupos button').length, 4);
  assert.equal($$(w, '#chat-conversa .chat-visto').length, 1);
  assert.equal($$(w, '#chat-conversa .chat-minha').length, 2);
  assert.equal($$(w, '#chat-cores .chat-setor').length, w.ApiTodasMensagens.SETORES.length + Object.keys(w.ApiTodasMensagens.PAPEIS).length);
  assert.ok($$(w, '.chat-amostra, .chat-amostra-pe, #chat-conversa .chat-rolagem').every(e => e.hasAttribute('inert')));
});
