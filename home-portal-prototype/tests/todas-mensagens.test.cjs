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
// Tela em chat (22/12/2026): contatos dos setores, conversa aberta e mensagem.
const contato = (w, setor) => [...w.document.querySelectorAll('li .chat-contato')].find(b => b.dataset.v === setor);
const setoresNaTela = w => [...w.document.querySelectorAll('li .chat-contato')].map(b => b.dataset.v).filter(v => !v.includes('|')).sort();
function lerTudo(w) {
  return setoresNaTela(w).map(setor => {
    contato(w, setor).click();
    while (w.document.querySelector('.chat-anteriores')) w.document.querySelector('.chat-anteriores').click();
    return w.document.querySelector('.chat-conversa').textContent;
  }).join('\n');
}
function abrirMsg(w, m) {
  contato(w, m.setor).click();
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + m.id + '"]').click();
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

test('Advogados: botão MINHAS MENSAGENS (N) na área e tela isolada para 2 advogados', async () => {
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
      // Oculto por enquanto (17/12/2026): sem cartão; a rota continua.
      assert.equal(cartao, undefined, 'cartão oculto na área de ' + nome);
      w.LS.ir('todas-mensagens');
    } else {
      assert.ok(cartao, 'cartão na área de trabalho de ' + nome);
      assert.equal(cartao.querySelector('strong').textContent, 'MINHAS MENSAGENS');
      assert.ok(cartao.querySelector('.area-card-sino'), 'pílula de sino no canto do card');
      assert.match(cartao.querySelector('.area-card-sino').textContent, new RegExp(String(n)));
      cartao.click();
    }
    await espera(20);
    const tela = w.document.querySelector('.tm-layout');
    assert.ok(tela, 'tela aberta');
    const tudo = lerTudo(w);
    assert.match(tudo, new RegExp(ve));
    assert.doesNotMatch(tudo, new RegExp(naoVe), 'não vê mensagem de outro advogado');
    // Já li no balão: fica lida e continua na conversa.
    const nova = w.ApiTodasMensagens.listar('advogados', reg).todas.find(m => !m.lida && !m.termo && !m.acao && !m.rodape);
    contato(w, nova.setor).click();
    w.document.querySelector('.chat-jali[data-id="' + nova.id + '"]').click();
    assert.ok(w.document.querySelector('.chat-item[data-id="' + nova.id + '"] .ld'), 'lida na conversa');
    assert.equal(w.ApiTodasMensagens.naoLidas('advogados', reg), n - 1);
  }
});

test('Advogados: janela de leitura com Anterior, Já lida e Próxima; aceite só na tela Ver termo', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  const termo = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  abrirMsg(w, termo);
  const botoes = () => [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  assert.deepEqual(botoes(), ['◀ Anterior', '✓ Já lida', 'Próxima ▶'], 'abrir já marca como lida');
  assert.match(w.document.querySelector('#modal').textContent, /Para aceitar, clique em Ver termo/);
  assert.match(w.document.querySelector('#modal').textContent, /Termo de aceite – LGPD\.pdf/);
  assert.match(w.document.querySelector('#modal').textContent, /Aguardando aceite/);
  assert.match(w.document.querySelector('#modal').textContent, /Para: todos os advogados da rede/);
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  // Aceitar termo pede confirmação e grava.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent)).click();
  await espera(10);
  assert.match(w.document.querySelector('#modal').textContent, /Confirmar aceite\?/);
  assert.match(w.document.querySelector('#modal').textContent, /não pode ser desfeita/);
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Confirmar').click();
  await espera(20);
  assert.match(w.document.querySelector('#modal').textContent, /aceito ✓/);
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  assert.deepEqual(botoes(), ['◀ Voltar para a mensagem'], 'sem botão de aceite depois do aceite');
});

// Filtrar › setores que enviaram.
function filtrarSetores(w, nomes) {
  w.document.querySelector('[data-act="mt-filtrar"]').click();
  for (const nome of nomes) w.document.querySelector('#modal [data-act="mt-f-setor"][data-v="' + nome + '"]').click();
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Filtrar').click();
}

test('ADM: MENSAGENS DE TODOS pede a senha master e lista os usuários', async () => {
  const w = pagina('dashboard-adm/index.html');
  w.LS.ir('mensagens-de-todos');
  await espera(30);
  assert.equal(w.document.querySelector('#mt-pin').value, '121212', 'senha de demonstração preenchida');
  assert.ok(!w.document.querySelector('.gadv'), 'sem grid antes da senha');
  w.document.querySelector('#mt-pin').value = '000000';
  w.document.querySelector('[data-act="mt-pin"]').click();
  assert.match(w.document.querySelector('#app').textContent, /Senha master errada/);
  assert.equal(w.document.querySelector('.senha-master-pe b').textContent, '2', 'tentativas restantes');
  w.document.querySelector('[data-act="senha-master-ver"]').click();
  assert.equal(w.document.querySelector('#mt-pin').type, 'text', 'o olho mostra a senha');
  w.document.querySelector('#mt-pin').value = '121212';
  w.document.querySelector('[data-act="mt-pin"]').click();
  await espera(20);
  const grade = w.document.querySelector('.hub-card .gadv');
  assert.ok(grade, 'lista de usuários');
  const cab = [...grade.querySelectorAll('th')].map(th => th.textContent);
  assert.deepEqual([...cab], ['Código / Nome', 'Tipo', 'Mensagens', 'Não lidas', 'Termos pendentes', 'Último acesso', 'Ações']);
  assert.match(grade.textContent, /Helena Castro Machado/);
  // Menu Tecnologia ganha o item, sem tocar em Mensagens ADM Interno.
  const pm = w.PREVIA_MODULOS_ADM;
  assert.equal(pm.porChave['mensagens-de-todos'].rota, 'mensagens-de-todos');
  const noMenu = w.LS.moldura.catalogo.some(g => g.setores.some(x => x.chave === 'mensagens-de-todos'));
  assert.equal(noMenu, !w.ApiTodasMensagens.oculto, 'item do menu some enquanto estiver oculto');
  assert.ok(pm.porChave['mensagens-adm'].href.endsWith('app/adm/mensagens/index.html'), 'link direto para a página, também aberta pelo disco (file://)');
  assert.ok(w.document.querySelector('.g-ferramentas [data-gbusca]'), 'busca do GRID padrão');
  assert.equal(w.document.querySelector('.tm-lado, .tm-faixa, .tm-filtros, .tm-grade'), null, 'sem a coluna da esquerda e sem a tabela antiga (24/12/2026)');
  const T = w.ApiTodasMensagens;
  const reg = 'ADV-0105';
  for (const m of T.listar('advogados', reg).todas.filter(x => x.termoPendente)) {
    assert.equal(T.aceitarTermo('advogados', reg, m.id, 'Helena Castro Machado').ok, true);
  }
  w.LS.render();
  const naLista = () => !!w.document.querySelector('[data-act="mt-ver"][data-id="advogados|' + reg + '"]');
  assert.ok(naLista());
  filtrarSetores(w, ['pendente']);
  assert.match(w.document.querySelector('.aviso.azulbox').textContent, /Com termo pendente/);
  assert.ok(!naLista(), 'usuária sem termo pendente saiu da lista');
  const linhas = [...w.document.querySelectorAll('.gadv tbody tr')];
  assert.ok(linhas.length && linhas.every(tr => tr.querySelector('.tm-num.tp:not(.zero)')));
  w.document.querySelector('[data-act="mt-limpar"]').click();
  assert.ok(naLista());
  filtrarSetores(w, ['Contratos']);
  assert.match(w.document.querySelector('.aviso.azulbox').textContent, /Contratos/);
  const previstos = T.resumoUsuarios(T.usuarios()).filter(u => u.setores.includes('Contratos')).map(u => u.papel + '|' + u.reg).sort();
  const exibidos = [...w.document.querySelectorAll('[data-act="mt-ver"]')].map(b => b.dataset.id).sort();
  assert.deepEqual(exibidos, [...previstos]);
  // Botão Por cargo no lugar das abas (24/12/2026): cada opção mostra só os usuários do cargo.
  assert.equal(w.document.querySelector('.abas'), null);
  w.document.querySelector('[data-act="mt-limpar"]').click();
  for (const papel of Object.keys(T.PAPEIS)) {
    w.document.querySelector('#mt-cargos [data-act="mt-cargo"][data-v="' + papel + '"]').click();
    assert.ok(w.document.querySelector('#mt-cargos summary').textContent.includes(T.PAPEIS[papel].plural));
    const ids = [...w.document.querySelectorAll('[data-act="mt-ver"]')].map(b => b.dataset.id);
    assert.equal(ids.length, T.usuarios().filter(u => u.papel === papel).length, papel);
    assert.ok(ids.length > 1 && ids.every(id => id.startsWith(papel + '|')), papel);
  }
});

test('Advogado: Avisos da Rede mostra um contato por setor, com a lista de setores', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const reg = 'ADV-0105';
  const A = w.ApiAdvogados;
  A.st.gravar('sessao', { email: A.obter(reg).d.email, reg });
  w.LS.ir('todas-mensagens');
  await espera(20);
  assert.ok(setoresNaTela(w).length > 2);
  assert.ok(contato(w, 'Jurídico').querySelector('.tm-selo-pendente'), 'aviso de aceite no contato');
  // Telas antigas fora: grid, coluna de botões, faixa azul, palavra chave, Últimas 10; a lista de cargos fica só em Mensagens.
  assert.equal(w.document.querySelector('.tm-grade, .tm-lado, .tm-faixa, #tm-refs, [data-act="tm-ultimas10"], #tm-cargos'), null);
  assert.ok(w.document.getElementById('tm-setores'));
});

test('API: referência aceita lista e texto único', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const T = w.ApiTodasMensagens;
  const reg = 'ADV-0105';
  assert.ok(T.listar('advogados', reg, { ref: ['Plantão', 'Sistema'] }).itens.every(m => ['Plantão', 'Sistema'].includes(m.ref)));
  assert.ok(T.listar('advogados', reg, { ref: 'Plantão' }).itens.every(m => m.ref === 'Plantão'));
});

test('ADM: Filtrar por setor e relatório em página própria, no GRID padrão', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  const total = w.document.querySelectorAll('[data-act="mt-ver"]').length;
  assert.equal(total, T.usuarios().length);
  filtrarSetores(w, ['Contratos']);
  assert.ok(w.document.querySelectorAll('[data-act="mt-ver"]').length < total, 'um setor filtra a lista');
  T.registrarAcessoAdm('Gestor (ADM)', 'advogados', 'ADV-0105');
  w.document.querySelector('[data-act="mt-relatorio"]').click();
  await espera(30);
  assert.equal(w.location.hash, '#/mensagens-de-todos/relatorio');
  assert.ok(w.document.getElementById('modal').hidden, 'sem pop-up');
  const linhas = () => [...w.document.querySelectorAll('.gadv tbody tr')];
  assert.ok(linhas().length && linhas().every(tr => tr.children[1].textContent === 'Contratos'), 'o filtro de setor vale no relatório');
  w.document.querySelector('[data-act="mt-limpar"]').click();
  assert.ok(linhas().some(tr => tr.children[1].textContent !== 'Contratos'));
  const busca = w.document.querySelector('[data-gbusca]');
  busca.value = 'nada com este texto';
  busca.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.match(linhas()[0].textContent, /Nenhuma mensagem com este filtro/);
  w.document.querySelector('[data-act="mt-rel-aba"][data-v="acessos"]').click();
  assert.match(linhas()[0].textContent, /Gestor \(ADM\).*ADV-0105/);
});

test('ADM: Enviar msg chega só para a pessoa escolhida', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  const d = w.document;
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  d.querySelector('[data-act="mt-escrever"][data-id="advogados|ADV-0105"]').click();
  const enviar = () => [...d.querySelectorAll('#modal .mpe .btn')].at(-1).click();
  assert.match(d.querySelector('#modal').textContent, /Helena Castro Machado/);
  enviar();
  assert.equal(d.getElementById('modal').hidden, false, 'vazio não envia');
  assert.equal(d.querySelector('[data-mt-erro="titulo"]').textContent, 'Escreva o título.');
  d.getElementById('mt-e-setor').value = 'Financeiro';
  d.getElementById('mt-e-titulo').value = 'Aviso só para você';
  d.getElementById('mt-e-texto').value = 'Olá, [nome].';
  enviar();
  assert.equal(d.getElementById('modal').hidden, true);
  const com = T.usuarios().filter(u => T.listar(u.papel, u.reg).todas.some(m => m.titulo === 'Aviso só para você'));
  assert.deepEqual([...com.map(u => u.reg)], ['ADV-0105']);
  const m = T.listar('advogados', 'ADV-0105').todas.find(x => x.titulo === 'Aviso só para você');
  assert.deepEqual([m.setor, m.lida], ['Financeiro', false]);
  assert.match(m.por, /\(ADM\)$/);
  assert.equal(T.enviarParaPessoa({ papel: 'advogados', reg: 'ADV-9999', setor: 'Financeiro', titulo: 'a', texto: 'b' }).erro, 'Usuário não encontrado.');
});

test('ADM: Enviar Comunicado abre com todos os cargos, confirma antes e é uma linha no relatório', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  const d = w.document;
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  const total = T.usuarios().length;
  const botao = txt => [...d.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent.includes(txt)).click();
  d.querySelector('.g-direita [data-act="mt-comunicado"]').click();
  d.getElementById('mt-e-titulo').value = 'Recesso da rede';
  d.getElementById('mt-e-texto').value = 'A rede para em 01/01.';
  botao('Continuar');
  assert.ok(d.querySelector('#modal').textContent.includes(total + ' pessoas'));
  const recebidas = () => T.usuarios().filter(u => T.listar(u.papel, u.reg).todas.some(m => m.titulo === 'Recesso da rede')).length;
  assert.equal(recebidas(), 0, 'nada sai antes da confirmação');
  botao('Voltar');
  assert.equal(d.getElementById('mt-e-titulo').value, 'Recesso da rede', 'o texto escrito não se perde');
  botao('Continuar');
  botao('Enviar comunicado');
  assert.equal(recebidas(), total);
  const linhas = T.relatorio(T.usuarios()).filter(l => l.titulo === 'Recesso da rede');
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].destinatarios, total);
});

test('ADM: comunicado só para os cargos escolhidos na lista padrão do kit', async () => {
  const w = pagina('dashboard-adm/index.html', abrirPin);
  const T = w.ApiTodasMensagens;
  const d = w.document;
  w.LS.ir('mensagens-de-todos');
  await espera(20);
  const botao = txt => [...d.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent.includes(txt)).click();
  const marcar = nome => d.querySelector('#modal .dd-varias[data-v="' + nome + '"]').click();
  d.querySelector('[data-act="mt-comunicado"]').click();
  d.getElementById('mt-e-titulo').value = 'Plantão do feriado';
  d.getElementById('mt-e-texto').value = 'Confira a escala.';
  d.querySelector('#modal .dd-btn').click();
  marcar('Todos os cargos');
  d.querySelector('#modal .dd-pe .btn').click();
  botao('Continuar');
  assert.match(d.querySelector('#modal .campo-lista').textContent, /Escolha pelo menos um cargo/);
  d.querySelector('#modal .dd-btn').click();
  marcar('Corretores');
  marcar('Líderes');
  assert.equal(d.getElementById('mt-e-titulo').value, 'Plantão do feriado', 'escolher cargo não apaga o texto');
  botao('Continuar');
  const previstos = T.usuarios().filter(u => ['corretores', 'lideres'].includes(u.papel));
  assert.ok(d.querySelector('#modal').textContent.includes(previstos.length + ' pessoas'));
  assert.match(d.querySelector('#modal').textContent, /Corretores, Líderes/);
  botao('Voltar');
  assert.equal(d.querySelectorAll('#modal .dd-escolhidos .chip').length, 2, 'a escolha não se perde');
  botao('Continuar');
  botao('Enviar comunicado');
  const recebeu = T.usuarios().filter(u => T.listar(u.papel, u.reg).todas.some(m => m.titulo === 'Plantão do feriado'));
  assert.deepEqual([...recebeu.map(u => u.reg)], [...previstos.map(u => u.reg)]);
  assert.equal(T.comunicar({ papeis: [], setor: 'Suporte', titulo: 'a', texto: 'b' }).erro, 'Escolha pelo menos um cargo.');
});

test('Lembrete automático da consulta atrasada: fica só o mais novo e não se multiplica', () => {
  const w = pagina('dashboard-adm/index.html');
  const T = w.ApiTodasMensagens;
  const Q = w.ApiCorrespondentes.consultas;
  const reg = 'COR-0001';
  const pedido = i => ({ tipo: 'SPC', modulo: 'corretores', ref_id: 'CRT-' + (9000 + i), nome: 'Pessoa ' + i, cpf: '529.982.247-25', consentimento: true, correspondente_id: reg });
  for (let i = 0; i < 3; i++) assert.equal(Q.solicitar(pedido(i)).ok, true);
  const atrasadas = () => T.listar('correspondentes', reg).todas.filter(m => /Consulta atrasada/.test(m.titulo));
  // Um cadastro de corretor ligado ao pedido também avisa (CR-04).
  const C = w.ApiCorretores;
  const spc = Q.lista(x => x.modulo === 'corretores')[0];
  C.atualizar?.(C.lista()[0].id, r => (r.spc = { pedido: spc.id, status: 'aguardando', correspondente_id: reg }));
  const tamanhos = [];
  for (const dias of [3, 30, 30, 30, 60, 60]) {
    C.acoes.verificarPrazos(Date.now() + dias * 86400000);
    tamanhos.push(T.listar('correspondentes', reg).todas.length);
  }
  const abertos = Q.lista(x => x.status === 'aguardando' && x.correspondente_id === reg).length;
  assert.equal(atrasadas().length, abertos, 'um lembrete por pedido');
  assert.ok(tamanhos.every(n => n === tamanhos[0]), 'a caixa não cresce com o tempo nem com novas aberturas: ' + tamanhos);
  // Caixa que já estava cheia: os lembretes antigos são recolhidos; o mandado pela ADM fica.
  const b = T.entregar();
  const modelo = b.mensagens.find(m => /Consulta atrasada/.test(m.titulo));
  for (let n = 1; n <= 400; n++) b.mensagens.push({ ...modelo, id: 'velha-' + n, origem: 'velha-' + n, ts: modelo.ts - n * 1000, texto: modelo.texto.replace(/Lembrete \d+/, 'Lembrete ' + n) });
  T.st.gravar('base', b);
  assert.equal(atrasadas().length, abertos);
  assert.ok(atrasadas().some(m => m.id === modelo.id), 'fica o mais novo');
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
  assert.match(w.document.querySelector('.tm-filtros .selo').textContent, /Somente leitura/);
  assert.match(w.document.querySelector('.chat-voltar').textContent, /Voltar para a lista de usuários/);
  lerTudo(w);
  assert.equal(w.document.querySelector('[data-act="tm-lido"], [data-act="tm-suporte"], #chat-texto'), null, 'ADM não marca, não responde');
  assert.equal(w.document.querySelector('li .chat-contato[data-v*="|"], .chat-grupos'), null, 'ADM não vê a conversa entre duas pessoas');
  const termo = T.listar('advogados', 'ADV-0105').todas.find(m => m.termoPendente);
  abrirMsg(w, termo);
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
  const arquivos = ['lib/api/mensagens-chat.js', 'lib/kit/ls-mensagens-chat.js', 'styles/kit/componentes/mensagens-chat.css', 'lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js', 'dashboard-adm/mensagens-todos.js', 'styles/kit/componentes/todas-mensagens.css'];
  for (const rel of arquivos) {
    const texto = ler(rel);
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(texto.replace(/#\/[a-z]/g, '')), rel + ' sem cor hex');
    assert.ok(!/<dialog/i.test(texto), rel + ' sem <dialog>');
    assert.ok(!/base64/i.test(texto), rel + ' sem base64');
    assert.ok(!/[぀-ヿ㐀-鿿가-힯]/.test(texto), rel + ' sem CJK');
  }
  assert.match(ler('styles/kit/kit.css'), /componentes\/todas-mensagens\.css/);
  for (const m of ['advogados', 'corretores', 'correspondentes', 'locatarios', 'lideres', 'fotografos', 'investidores', 'administradoras', 'compradores']) {
    for (const s of ['lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js', 'lib/api/mensagens-chat.js', 'lib/kit/ls-mensagens-chat.js', 'lib/api/suporte-area.js', 'lib/kit/ls-suporte-area.js'])
      assert.equal(ler('app/dashboard/' + m + '/index.html').split(s).length, 2, m + ' carrega ' + s + ' uma vez');
  }
  assert.equal(ler('app/adm/mensagens/index.html').includes('todas-mensagens'), false, 'Mensagens ADM Interno intocado');
});

test('Rechecagem do Testador: ler o termo antes de aceitar e janela já lida no filtro Não lidas', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  w.document.querySelector('[data-act="tm-aba"][data-v="naolidas"]').click();
  const termo = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000231');
  abrirMsg(w, termo);
  assert.equal(w.document.querySelector('#modal .tm-doc'), null, 'o termo não fica espremido dentro da janela da mensagem');
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  // Pedido de 21/12/2026: Ver termo abre em tela cheia, com o aceite e o Voltar para a mensagem.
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
  assert.equal(salvo.versao, 5);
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
  assert.ok(wAdm.document.querySelector('.db-voltar'), 'botão Voltar na senha master');
  wAdm.document.querySelector('#mt-pin').value = '121212';
  wAdm.document.querySelector('[data-act="mt-pin"]').click();
  await espera(20);
  assert.equal(wAdm.document.querySelector('.tm-faixa'), null, 'sem a faixa azul (24/12/2026)');
  assert.doesNotMatch(wAdm.document.querySelector('.hub-card').textContent, /acesso com senha master|Somente leitura/i);
  assert.match(wAdm.document.querySelector('.gadv').textContent, /Ver msgs/);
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
  assert.equal(msgLembrete.acao?.rotulo, 'ABRIR MINHAS MENSAGENS');
  assert.equal(msgLembrete.rodape?.esquerda, 'M — MINHAS MENSAGENS');
  assert.match(msgLembrete.rodape?.direita || '', /^P1 · COD /);
  wAdv.LS.ir('todas-mensagens');
  await espera(20);
  wAdv.document.querySelector('[data-act="tm-aba"][data-v="termos"]').click();
  await espera(10);
  wAdv.document.querySelector('[data-act="tm-aba"][data-v="todas"]').click();
  await espera(10);
  // A janela de leitura segue a conversa aberta: o lembrete é a última das 50 que aparecem.
  abrirMsg(wAdv, msgLembrete);
  await espera(10);
  assert.match(wAdv.document.querySelector('#modal .tm-ler-pos').textContent, /^Mensagem \d+ de \d+ · código /);
  // ADM bloqueada mantém botão Voltar visível.
  const wAdm = pagina('dashboard-adm/index.html', w => {
    w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ bloqueadoAte: Date.now() + 600000, erros: 0 }));
  });
  wAdm.LS.ir('mensagens-de-todos');
  await espera(20);
  assert.ok(wAdm.document.querySelector('.erro-geral'));
  assert.ok(wAdm.document.querySelector('.db-voltar'), 'Voltar visível no bloqueio');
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
  abrirMsg(w, migrada);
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
  assert.equal(msgLem.acao.rotulo, 'ABRIR MINHAS MENSAGENS');
  assert.equal(JSON.parse(w.localStorage.getItem('ls-todas-mensagens-v1:base')).versao, 5);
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
  abrirMsg(w, lgpd);
  // Abre a confirmação com V2 exibida (o aceite fica na tela Ver termo).
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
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
  assert.ok(![...w.document.querySelectorAll('#modal .mpe .btn')].some(b => /Aceitar termo/.test(b.textContent)), 'sem aceite antes de abrir Ver termo da V3');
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
  abrirMsg(wRecarregada, lgpd);
  assert.ok(wRecarregada.document.querySelector('#modal .tm-aviso-nova-versao'), 'aviso persiste após recarregar');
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

test('Item 50 (21/12/2026): menu da conta leva a Minhas Mensagens com aviso e o antigo Minhas mensagens sumiu', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0105').d.email, reg: 'ADV-0105' });
  w.LS.ir('area');
  await espera(20);
  const doc = w.document;
  assert.equal(doc.querySelector('.area-card[data-v="mensagens"]'), null, 'sem o card antigo Minhas mensagens');
  const item = doc.querySelector('.um-menu [data-act="ir"][data-v="todas-mensagens"]');
  assert.ok(item, 'Mensagens / Notificações leva a Minhas Mensagens');
  assert.match(item.textContent, /Mensagens \/ Notificações/);
  const n = w.ApiTodasMensagens.naoLidas('advogados', 'ADV-0105');
  assert.ok(n > 0);
  assert.equal(item.querySelector('.um-num').textContent, String(n), 'contador de não lidas no item do menu');
  assert.ok(doc.querySelector('.um-btn .um-sino'), 'sino no avatar da barra de cima');
  // Link antigo #/mensagens abre Minhas Mensagens.
  w.LS.ir('mensagens');
  await espera(20);
  assert.ok(doc.querySelector('.tm-layout[data-tm-usuario]'), '#/mensagens abre Minhas Mensagens');
  assert.doesNotMatch(doc.body.textContent, /Minhas mensagens/);
  // Suporte com resposta nova: número no botão da conversa com a rede.
  contato(w, 'Jurídico').click();
  const novas = w.ApiSuporteArea.naoLidas('advogados', 'ADV-0105');
  assert.equal(doc.querySelector('[data-act="tm-suporte"] .chat-num')?.textContent || '0', String(novas));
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
  abrirMsg(w, lgpd);
  // Abre a confirmação com a V1; a ADM publica a V2 antes de confirmar: aceite bloqueado e pendência da V2.
  doc.querySelector('#modal [data-act="tm-ler-doc"]').click();
  btn(/Aceitar termo/).click();
  await espera(10);
  publicar(2, 'TEXTO V2');
  btn(/^Confirmar$/).click();
  await espera(20);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).leituraPendente, 'COD 0005 · V2');
  // Sai a V3 antes de ler a V2: ao reabrir, aviso da V3 e aceite bloqueado.
  publicar(3, 'TEXTO V3 VIGENTE');
  w.LS.fecharModal();
  abrirMsg(w, lgpd);
  assert.match(doc.querySelector('#modal .tm-aviso-nova-versao').textContent, /COD 0005 · V3/, 'avisa a versão vigente');
  assert.equal(btn(/Aceitar termo/), undefined, 'sem aceite até ler a V3');
  // Ler a V3 em tela cheia libera o aceite, que abre a confirmação e grava a V3.
  doc.querySelector('#modal [data-act="tm-ler-doc"]').click();
  assert.match(doc.querySelector('#modal .tm-doc').textContent, /TEXTO V3 VIGENTE/);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).leituraPendente, '');
  btn(/Voltar para a mensagem/).click();
  await espera(10);
  assert.equal(doc.querySelector('#modal .tm-aviso-nova-versao'), null);
  doc.querySelector('#modal [data-act="tm-ler-doc"]').click();
  btn(/Aceitar termo/).click();
  await espera(10);
  btn(/^Confirmar$/).click();
  await espera(20);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lgpd.id).aceite?.referencia, 'COD 0005 · V3');
});

// ---------- todas as roles (22/12/2026) ----------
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
  test('Todas as roles · ' + papel + ': cartão na área, tela isolada para 2 usuários, menu e Suporte', async () => {
    const w = pagina('app/dashboard/' + papel + '/index.html');
    const T = w.ApiTodasMensagens;
    const doc = w.document;
    const soDele = reg => T.listar(papel, reg).todas.filter(m => m.para.reg === reg && m.termo);
    for (const [i, reg] of regs.entries()) {
      const outro = regs[1 - i];
      const de = entrarNaRole(w, papel, reg);
      if (papel === 'locatarios') w.ApiLocatarios.st.gravar('bem-vindo-' + reg, true); // já viu a mensagem do coração
      // Fotógrafos: a mesma mensagem abre 300 ms depois da página e podia cobrir a área no meio do teste.
      if (papel === 'fotografos') w.ApiFotografos.atualizar(reg, x => { x.coracaoVisto = true; });
      w.LS.ir(de + 'area');
      await espera(80);
      w.LS.fecharModal();
      const cartao = doc.querySelector('.area-card[data-v="' + de + 'todas-mensagens"]');
      assert.ok(cartao, reg + ': cartão MINHAS MENSAGENS');
      assert.equal(doc.querySelector('.area-card[data-v="mensagens"]'), null, 'sem o antigo Minhas mensagens');
      assert.match(cartao.querySelector('.area-card-sino').textContent, new RegExp('\\b' + T.naoLidas(papel, reg) + '$'));
      assert.ok(doc.querySelector('.um-menu [data-v="' + de + 'todas-mensagens"] .um-num'), 'menu da conta com o número');
      cartao.click();
      await espera(20);
      const grade = doc.querySelector('.tm-layout[data-tm-usuario="' + papel + '|' + reg + '"]');
      assert.ok(grade, reg + ': tela aberta');
      const tudo = lerTudo(w);
      const [meu] = soDele(reg);
      const [alheio] = soDele(outro);
      assert.ok(meu && alheio && meu.cod !== alheio.cod);
      assert.ok(tudo.includes(meu.cod));
      assert.ok(!tudo.includes(alheio.cod), 'não vê o documento de ' + outro);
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
      assert.ok(doc.querySelector('.tm-layout'), '#/mensagens abre Minhas Mensagens');
      doc.querySelector('.chat-voltar').click();
      await espera(20);
      assert.equal(w.LS.rota(), de + 'area');
    }
    // Termo LGPD da role: texto oficial do Controle de Termos, sem campo por preencher, e aceite gravado.
    const reg = regs[0];
    w.LS.ir(entrarNaRole(w, papel, reg) + 'todas-mensagens');
    await espera(20);
    const lgpd = T.listar(papel, reg).todas.find(m => m.cod === 'MSG-000231');
    assert.match(T.termoOficial(lgpd.termo).codigo, /^\d{4}$/, 'termo catalogado');
    abrirMsg(w, lgpd);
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
    lerTudo(w);
    assert.equal(w.document.querySelector('[data-act="tm-lido"], #chat-texto'), null, papel + ' só leitura');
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
