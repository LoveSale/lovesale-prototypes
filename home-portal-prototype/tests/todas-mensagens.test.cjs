/* Todas as Mensagens (job v3, 17/12/2026) · fase 1: Advogados + MENSAGENS DE TODOS na ADM.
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
  // Role ainda não liberada não lista nada e não é aceita.
  assert.equal(T.liberado('corretores'), false);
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
    const cartao = [...w.document.querySelectorAll('[data-act="ir"][data-v="todas-mensagens"]')][0];
    if (w.ApiTodasMensagens.oculto) {
      // Oculto por enquanto (Roberto, 17/12/2026): sem cartão; a rota continua.
      assert.equal(cartao, undefined, 'cartão oculto na área de ' + nome);
      w.LS.ir('todas-mensagens');
    } else {
      assert.ok(cartao, 'cartão na área de trabalho de ' + nome);
      assert.equal(cartao.querySelector('strong').textContent, 'TODAS AS MENSAGENS (' + n + ')');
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
  assert.match(w.document.querySelector('#modal').textContent, /aguardando seu aceite/);
  assert.match(w.document.querySelector('#modal').textContent, /Para: todos os advogados da rede/);
  // Já li: marca e mantém a mensagem aberta, sem aceitar.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Já li/.test(b.textContent)).click();
  assert.ok(botoes().includes('✓ Já lida'));
  assert.ok(botoes().includes('✍ Aceitar termo'), 'aceite continua disponível');
  // Aceitar termo pede confirmação e grava.
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar termo/.test(b.textContent)).click();
  await espera(10);
  assert.match(w.document.querySelector('#modal').textContent, /não pode ser desfeito/);
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Aceitar/.test(b.textContent)).click();
  await espera(20);
  assert.ok(!botoes().includes('✍ Aceitar termo'), 'sem botão de aceite depois do aceite');
  assert.match(w.document.querySelector('#modal').textContent, /aceito ✓/);
});

test('ADM: MENSAGENS DE TODOS pede a senha master e lista os usuários', async () => {
  const w = pagina('dashboard-adm/index.html');
  w.LS.ir('mensagens-de-todos');
  await espera(30);
  assert.ok(w.document.querySelector('#mt-pin'), 'tela da senha master');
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
  assert.ok(pm.porChave['mensagens-adm'].href.endsWith('app/adm/mensagens/'));
  // Filtro "Com termo pendente".
  w.document.querySelector('[data-act="mt-aba"][data-v="pendente"]').click();
  const linhas = [...w.document.querySelectorAll('.tm-grade tbody tr')];
  assert.ok(linhas.length && linhas.every(tr => !tr.querySelector('.tm-num.tp.zero')));
  // Corretores ainda não liberados (fase 1).
  w.document.querySelector('.chip[data-act="mt-aba"][data-v="corretores"]').click();
  assert.match(w.document.querySelector('.tm-grade').textContent, /depois do OK do gestor/);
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
  assert.ok(w.document.querySelector('.tm-somente-leitura'));
  const checks = [...w.document.querySelectorAll('[data-act="tm-lido"]')];
  assert.ok(checks.length && checks.every(c => c.disabled), 'checkbox travado para a ADM');
  const termo = T.listar('advogados', 'ADV-0105').todas.find(m => m.termoPendente);
  w.document.querySelector('[data-act="tm-abrir"][data-id="' + termo.id + '"]').click();
  const botoes = [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  assert.deepEqual(botoes, ['◀ Anterior', 'Próxima ▶'], 'ADM não marca Já li nem aceita');
  assert.match(w.document.querySelector('#modal').textContent, /aguardando o aceite do usuário/);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === termo.id).abertaEm, '', 'abrir pela ADM não conta como aberta pelo usuário');
  // Reenviar: a mensagem volta como não lida.
  const lida = T.listar('advogados', 'ADV-0105').todas.find(m => m.lida && !m.termo);
  assert.equal(T.reenviar('advogados', 'ADV-0105', lida.id, 'Gestor (ADM)').ok, true);
  assert.equal(T.listar('advogados', 'ADV-0105').todas.find(m => m.id === lida.id).lida, false);
  // Lembrete de termo pendente: nova mensagem só para o usuário.
  const l = T.lembrarTermo('advogados', 'ADV-0105', 'Gestor (ADM)');
  assert.equal(l.ok, true);
  assert.ok(T.listar('advogados', 'ADV-0105').todas.some(m => m.cod === l.cod && m.ref === 'Lembrete de termo'));
  assert.ok(!T.listar('advogados', 'ADV-0104').todas.some(m => m.cod === l.cod), 'lembrete não vai para outro advogado');
  assert.ok(T.relatorio([{ papel: 'advogados', reg: 'ADV-0105' }]).length > 0);
});

test('Design Kit: sem hex, sem <dialog>, sem base64 e sem CJK nos arquivos novos; plugado só em Advogados', () => {
  const arquivos = ['lib/api/todas-mensagens.js', 'lib/kit/ls-todas-mensagens.js', 'dashboard-adm/mensagens-todos.js', 'styles/kit/componentes/todas-mensagens.css'];
  for (const rel of arquivos) {
    const texto = ler(rel);
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(texto.replace(/#\/[a-z]/g, '')), rel + ' sem cor hex');
    assert.ok(!/<dialog/i.test(texto), rel + ' sem <dialog>');
    assert.ok(!/base64/i.test(texto), rel + ' sem base64');
    assert.ok(!/[぀-ヿ㐀-鿿가-힯]/.test(texto), rel + ' sem CJK');
  }
  assert.match(ler('styles/kit/kit.css'), /componentes\/todas-mensagens\.css/);
  assert.match(ler('app/dashboard/advogados/index.html'), /ls-todas-mensagens\.js/);
  for (const m of ['corretores', 'correspondentes', 'locatarios', 'lideres', 'fotografos', 'investidores', 'administradoras'])
    assert.doesNotMatch(ler('app/dashboard/' + m + '/index.html'), /todas-mensagens/, m + ' só depois do OK do gestor');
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
  const doc = w.document.querySelector('#modal .tm-doc');
  assert.ok(doc && doc.hidden, 'texto do termo pronto, fechado');
  w.document.querySelector('#modal [data-act="tm-ler-doc"]').click();
  assert.equal(doc.hidden, false, 'Ler o termo abre o texto dentro da janela');
  assert.match(doc.textContent, /POLÍTICA DE PRIVACIDADE/);
  const botoes = () => [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent);
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => /Já li/.test(b.textContent)).click();
  await espera(10);
  assert.ok(botoes().includes('✓ Já lida'), 'janela mostra a mensagem já lida');
  assert.match(w.document.querySelector('#modal .tm-ler-pos').textContent, /✓ lida/);
  // Contrato sem texto próprio também abre um resumo.
  const contrato = w.ApiTodasMensagens.listar('advogados', 'ADV-0105').todas.find(m => m.cod === 'MSG-000230');
  assert.match(w.ApiTodasMensagens.conteudoTermo(contrato, 'Helena'), /CONTRATO DE PARCERIA/);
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
  assert.equal(salvo.versao, 2);
  assert.ok(salvo.seq >= v1.seq, 'sequência de códigos não volta');
});
