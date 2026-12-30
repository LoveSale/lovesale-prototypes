/* Contas e Contratos: toda mensagem e todo pop-up de texto fixo fica em Mensagens ADM Interno, e a edição da ADM aparece na tela (30/12/2026).
   Se um aviso sair do cadastro, estes testes falham. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const { CHAVE_BANCO } = require('../lib/mensagens-codigos.js');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = (ms = 40) => new Promise(r => setTimeout(r, ms));
const CONTAS = 'app/dashboard/contas/index.html';
const CONTRATOS = 'app/adm/contratos/index.html';

// Todos os scripts da página num só bloco, para as peças de um arquivo valerem no outro, como no navegador.
async function abrir(t, rel, guardado = {}, rota = '') {
  const html = ler(rel);
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + rota, runScripts: 'outside-only', virtualConsole: new VirtualConsole() }).window;
  t.after(() => w.close());
  if (rel.startsWith('dashboard-adm')) autenticarAdm(w);
  Object.entries(guardado).forEach(([k, v]) => w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
  w.fetch = async () => new Response('', { status: 404 });
  w.structuredClone = v => w.JSON.parse(JSON.stringify(v));
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const scripts = [...html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)].map(s => path.join(path.dirname(rel), s[1]));
  if (rel === CONTRATOS) {
    Object.defineProperty(w.document, 'currentScript', { configurable: true, get: () => ({ src: 'http://localhost/app/adm/contratos/js/x.js', dataset: {} }) });
    w.eval(scripts.map(ler).join('\n;\n') + '\n;window.LER = f => eval(f);');
  } else scripts.forEach(s => w.eval(ler(s)));
  await espera();
  return w;
}
// O que Mensagens ADM Interno grava ao editar: uma versão nova no mesmo banco.
function editar(w, chave, mudar) {
  const db = JSON.parse(w.localStorage.getItem(CHAVE_BANCO));
  const m = Object.values(db.msgs).find(x => x.chave === chave);
  const v = m.versoes.at(-1);
  m.versoes.push({ versao: v.versao + 1, em: '30/12/2026 10:00', por: 'Gestor', motivo: 'Edição', dados: { ...v.dados, ...mudar } });
  w.localStorage.setItem(CHAVE_BANCO, JSON.stringify(db));
  return m.cod;
}
const ANA = {
  'ls-advogados-v2:cadastros': [{ id: 'ADV-9001', status: 'APROVADO', d: { nome: 'Ana Exemplo', email: 'ana@example.invalid' } }],
  'ls-advogados-v2:sessao': { email: 'ana@example.invalid', reg: 'ADV-9001' }
};

const DE_CONTAS = {
  'contas:vence-pagar': 'ATENÇÃO! NÃO PAGUE MULTAS', 'contas:vence-receber': 'ATENÇÃO! CONTA A RECEBER HOJE', 'contas:tres-anos': 'CONTA COM 3 ANOS NO SISTEMA',
  'contas:termo': 'TERMOS DE ACEITE', 'contas:cuidado': 'Cuidado!', 'contas:nao-encontrada': 'Conta não encontrada', 'contas:entrar': 'Entre na sua conta',
  'contas:entrar-de-novo': 'Entre de novo na sua conta', 'popups:contas-paguei': 'Você já pagou esta conta?', 'popups:contas-recebi': 'Você já recebeu esta conta?',
  'popups:contas-desfazer': 'Desfazer [registro]', 'popups:contas-desfazer-cancelada': 'Desfazer [registro]', 'popups:contas-cancelar': 'Cancelar conta a [tipo]?',
  'popups:contas-cancelar-registrada': 'Cancelar conta a [tipo]?', 'popups:contas-cancelar-recorrente': 'Cancelar conta a [tipo]?',
  'popups:contas-cancelar-recorrente-registrada': 'Cancelar conta a [tipo]?', 'popups:contas-tirar-documento': 'Tirar documento',
  'popups:contas-site-de-fora': 'Abrir site de fora', 'popups:contas-copiar': 'Copie a mensagem', 'popups:contas-termo': 'Termos de aceite'
};
const DE_CONTRATOS = {
  'contratos:editar-atencao': 'EDITAR CONTRATO · ATENÇÃO', 'contratos:rascunho-outra-versao': 'Há um rascunho de outra versão', 'contratos:sair-perder-texto': 'Sair e perder o texto?',
  'contratos:sair-sem-salvar': 'Sair sem salvar?', 'contratos:sem-campos': 'Nenhum campo encontrado em “[arquivo]”', 'contratos:salvar-sem-campos': 'Salvar contrato sem campos?',
  'contratos:word-sem-pdf': 'Este Word não virou PDF', 'contratos:word-sem-pdf-simples': 'Este Word não virou PDF', 'contratos:trocar-arquivo': 'Trocar o arquivo?',
  'contratos:bloqueado-editar': 'Este contrato já foi para assinatura', 'contratos:bloqueado-trocar': 'Este contrato já foi para assinatura',
  'contratos:voltar-versao': 'Voltar o contrato [numero] para a versão [versao]?', 'contratos:tirar-do-grid': 'Tirar o contrato [numero] do grid?', 'contratos:sem-email': '',
  'contratos:envio-bloqueado': 'ENVIO BLOQUEADO:', 'contratos:envio-bloqueado-janela': 'ENVIO BLOQUEADO · FALTA E-MAIL', 'contratos:enviar-assinatura': 'ENVIAR PARA ASSINATURA',
  'contratos:cancelar-envio': 'CANCELAR ENVIO', 'contratos:envio-cancelado': 'ENVIO CANCELADO'
};

test('a ADM vê todas as mensagens de Contas e de Contratos, cada uma com o seu número', async t => {
  const w = await abrir(t, 'dashboard-adm/index.html');
  const lista = w.LS.mensagensPadrao.lista();
  const achadas = Object.fromEntries(lista.filter(m => /^(contas:|popups:contas-|contratos:)/.test(m.chave)).map(m => [m.chave, m.titulo]));
  assert.deepEqual(achadas, { ...DE_CONTAS, ...DE_CONTRATOS });
  const banco = Object.values(JSON.parse(w.localStorage.getItem(CHAVE_BANCO)).msgs);
  const numeros = Object.keys(achadas).map(chave => banco.find(m => m.chave === chave));
  assert.ok(numeros.every(m => /^\d{4}$/.test(m.cod) && ['Financeiro', 'Jurídico'].includes(m.versoes[0].dados.modulo) && m.versoes[0].dados.conteudo.trim()));
  assert.equal(new Set(numeros.map(m => m.cod)).size, numeros.length);
});

test('nenhum pop-up de texto fixo escrito direto na tela', () => {
  const contas = ler('components/dashboard/contas/app.js');
  assert.doesNotMatch(contas, /LS\.(modal|confirmar)\(\{\s*titulo:/);
  assert.deepEqual([...contas.matchAll(/LS\.modal\((\{\s*\.\.\.\w+|LS\.popup)/g)].length, contas.split('LS.modal(').length - 1);
  const usadas = [...new Set([...contas.matchAll(/LS\.popup\([^)]*?'(contas-[a-z-]+)'/g)].map(m => 'popups:' + m[1]))];
  assert.ok(usadas.length >= 5 && usadas.every(id => id in DE_CONTAS), usadas.join());

  // Em Contratos, só as exceções: janela do PDF, formulário, lista de dados e ferramenta da prévia.
  const pasta = path.join(raiz, 'app/adm/contratos/js');
  const js = fs.readdirSync(pasta).filter(n => !/^9-testes|^mensagens/.test(n)).map(n => fs.readFileSync(path.join(pasta, n), 'utf8')).join('\n');
  const fixos = [...js.matchAll(/\b(?:modal|cvCaixa)\(\s*(['`])(.*?)\1/g)].map(m => m[2]);
  assert.deepEqual([...new Set(fixos)].filter(x => /\p{L}/u.test(x) && !/PRÉ-VISUALIZAR CONTRATO|📂 CONTRATO Nº|VARIÁVEIS DO CONTRATO/.test(x)).sort(), ['Envio simulado', 'Restaurar dados de exemplo?']);
  const ids = [...new Set([...js.matchAll(/ctMsg\(([^)]*?)[,)]/g)].flatMap(m => [...m[1].matchAll(/'([a-z-]+)'/g)].map(x => 'contratos:' + x[1])))];
  assert.deepEqual(ids.sort(), Object.keys(DE_CONTRATOS).sort());
});

test('Contas: o texto que a ADM mudou aparece na carta, no pop-up e na mensagem entregue', async t => {
  const a = await abrir(t, CONTAS, ANA);
  const cod = editar(a, 'contas:vence-pagar', { nome: 'PAGUE HOJE', titulo_portal: 'PAGUE HOJE', conteudo: 'Texto novo da **ADM** <img src=x onerror=alert(1)>.' });
  editar(a, 'popups:contas-paguei', { conteudo: 'Confira antes de responder.' });
  const banco = a.localStorage.getItem(CHAVE_BANCO);
  const w = await abrir(t, CONTAS, { ...ANA, [CHAVE_BANCO]: banco });
  w.ApiContas.aceitarTermo(true);
  const tela = rota => { w.history.replaceState(null, '', '#/' + rota); w.LS.render(); return w.document.getElementById('app'); };
  const carta = tela('pagar/avisos').querySelector('.ct-avisos .lsmsg');
  assert.match(carta.textContent, /PAGUE HOJE[\s\S]*Texto novo da ADM <img src=x onerror=alert\(1\)>\./);
  assert.equal(carta.querySelector('b').textContent, 'ADM');
  assert.equal(carta.querySelector('.lsm-cod b').textContent, cod);
  assert.equal(carta.querySelector('img[src="x"]'), null);
  const entregue = Object.entries(w.localStorage).filter(([k]) => k !== CHAVE_BANCO).map(([, v]) => v).join();
  assert.match(entregue, /PAGUE HOJE/);
  assert.doesNotMatch(entregue, /NÃO PAGUE MULTAS/);
  const item = w.ApiContas.periodo('pagar', 'hoje').itens[0];
  tela('pagar/cadastro/' + item.id + '/' + item.venc).querySelector('[data-act="ct-baixar"]').click();
  const modal = w.document.getElementById('modal');
  assert.match(modal.textContent, /Você já pagou esta conta\?[\s\S]*Vencimento:[\s\S]*Confira antes de responder\.[\s\S]*CÓD/);
});

test('Contratos: o texto que a ADM mudou aparece no pop-up, e os botões continuam os do módulo', async t => {
  const a = await abrir(t, CONTRATOS);
  a.LER("modal('Outro', 'x', []); cvePerguntarSaida(() => {})");
  const modal = w => w.document.getElementById('modal');
  assert.match(modal(a).textContent, /Sair e perder o texto\?[\s\S]*Para não perder, continue no editor e copie o texto\.[\s\S]*CÓD \d{4}/);
  const cod = editar(a, 'contratos:sair-perder-texto', { nome: 'Quer mesmo sair?', titulo_portal: 'Quer mesmo sair?', conteudo: 'Copie **antes** <img src=x>.' });
  const w = await abrir(t, CONTRATOS, { [CHAVE_BANCO]: a.localStorage.getItem(CHAVE_BANCO) });
  w.saiu = 0;
  w.LER('cvePerguntarSaida(() => { window.saiu++; })');
  assert.match(modal(w).textContent, /Quer mesmo sair\?[\s\S]*Copie antes <img src=x>\./);
  assert.equal(modal(w).querySelector('.mcodigo b').textContent, cod);
  assert.equal(modal(w).querySelector('img'), null);
  modal(w).querySelector('[data-act="mbotao"]').click();
  await espera();
  assert.equal(w.saiu, 1, 'o botão roda uma vez só');
  assert.equal(modal(w).hidden, true);
});

test('Contratos: nome do arquivo e lista entram como dados, sem virar formatação', async t => {
  const w = await abrir(t, CONTRATOS);
  const r = w.ctMsg('trocar-arquivo', { arquivo: '<b>*a*.pdf [formato]' }, { classe: 'mp', listaHTML: '<ul><li>um</li></ul>' });
  assert.equal(r.corpo.split('</p>')[0], '<p class="mp">Você já mexeu nesta importação de <b>&lt;b&gt;*a*.pdf [formato]</b>:');
  assert.match(r.corpo, /:<\/p><ul><li>um<\/li><\/ul><p class="mp">Se escolher outro arquivo, <b>essas/);
  editar(w, 'contratos:trocar-arquivo', { conteudo: 'Sem a lista no texto.' });
  assert.equal(w.ctMsg('trocar-arquivo', {}, { listaHTML: '<ul></ul>' }).corpo, '<p>Sem a lista no texto.</p><ul></ul>', 'a lista continua aparecendo');
});
