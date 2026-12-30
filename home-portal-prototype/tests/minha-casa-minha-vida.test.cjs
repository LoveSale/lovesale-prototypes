/* Minha Casa, Minha Vida (29/12/2026): cartão na Área de trabalho, 10 perguntas, respostas do PDF v4, volta à área certa e links. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const PAGINA = 'app/minha-casa-minha-vida/index.html';
const PERFIS = ['administradoras', 'advogados', 'compradores', 'correspondentes', 'corretores', 'despachantes', 'escreventes',
  'fotografos', 'investidores', 'lideres', 'locatarios'];
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));

function pagina(rel, fim = '', dados = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => erros.push(e.message));
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + fim, runScripts: 'outside-only', virtualConsole }).window;
  abertas.push(w);
  w.erros = erros;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [chave, valor] of Object.entries(dados)) w.localStorage.setItem(chave, valor);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    if (!/^(\.\.\/)*prototipo\//.test(s[1])) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return w;
}
const espera = () => new Promise(ok => setTimeout(ok, 20));
const limpo = el => el.textContent.replace(/\s+/g, ' ').trim();
const area = w => w.document.querySelector('[data-balao="voltar-area"]').href;

// Conta demo de cada cadastro ("Quem sou eu"): devolve o que ficou gravado no navegador.
async function entrar(codigo) {
  const w = pagina('dashboard-adm/index.html');
  w.eval(fs.readFileSync(path.join(raiz, 'prototipo/contas-demo.js'), 'utf8'));
  await w.LS.contasDemo.entrar(codigo);
  return { dados: { ...w.localStorage }, reg: w.LS.contasDemo.atual().reg };
}

for (const codigo of PERFIS) {
  test('Área de ' + codigo + ': o cartão fecha a Minha rotina, abre a página e os dois Voltar trazem de volta', async () => {
    const { dados, reg } = await entrar(codigo);
    const caminho = 'app/dashboard/' + codigo + '/index.html';
    const rota = codigo === 'compradores' ? '#/c/' + reg + '/area' : '#/area';
    const w = pagina(caminho, rota, dados);
    await espera();
    const cartoes = [...w.document.querySelectorAll('[aria-labelledby="area-rotina"] .area-card')];
    const cartao = cartoes.at(-1);
    assert.equal(cartao?.querySelector('strong').textContent, 'MINHA CASA, MINHA VIDA');
    assert.equal(w.document.querySelectorAll('a[href*="minha-casa-minha-vida"]').length, 1);

    const url = new URL(cartao.href);
    assert.equal(url.pathname, '/' + PAGINA);
    const esperado = 'http://localhost/' + caminho + rota;
    const mcmv = pagina(PAGINA, url.search, dados);
    assert.equal(area(mcmv), esperado);
    assert.equal(mcmv.document.querySelector('.topo-voltar').href, esperado);
    // A resposta, aberta direto ou com F5, guarda o mesmo caminho.
    assert.equal(area(pagina(PAGINA, url.search + '#/pergunta-7', dados)), esperado);
    assert.deepEqual([...mcmv.erros], []);
  });
}

test('Home, ADM e a área do proprietário não mostram o cartão', async () => {
  const paginas = [['index.html', 'corretores'], ['dashboard-adm/index.html', 'adm'], ['app/area-trabalho/index.html', 'proprietario']];
  for (const [rel, codigo] of paginas) {
    const w = pagina(rel, '', (await entrar(codigo)).dados);
    await espera();
    assert.equal(w.document.querySelectorAll('a[href*="minha-casa-minha-vida"]').length, 0, rel);
    if (codigo === 'proprietario') assert.ok(w.document.querySelector('.area-trabalho-pessoal'));
  }
});

test('Volta: origem desconhecida não leva para fora do portal', () => {
  const padrao = 'http://localhost/app/area-trabalho/index.html';
  for (const de of ['', '?de=', '?de=https://exemplo.invalid', '?de=nao-existe', '?de=compradores', '?de=compradores:../../x', '?de=__proto__']) {
    assert.equal(area(pagina(PAGINA, de)), padrao, de);
  }
});

const TITULOS = ['O que muda em 2027', 'Em qual faixa o comprador entra?', 'Qual é o juro? (Sul, Sudeste e Centro-Oeste)',
  'Como funciona o subsídio?', 'Como conseguir aprovar o subsídio?', 'Regras que valem para o financiamento',
  'O que deve ser digitado no simulador?', 'Como a renda pode ser provada para a Caixa?', 'Confirmar no simulador da Caixa',
  'Quais as fontes de informação?'];

test('Perguntas: título, mensagem e os 10 botões na ordem; cada um abre a resposta e volta', async () => {
  const w = pagina(PAGINA, '?de=corretores');
  const d = w.document;
  assert.equal(d.querySelector('.topo h1').textContent, 'MINHA CASA, MINHA VIDA');
  assert.equal(d.querySelector('.trilha').textContent, '');
  assert.equal(d.querySelector('.mcmv h2').textContent, 'Selecione o conteúdo de seu interesse.');
  assert.equal(d.querySelector('.mcmv-mensagem').textContent, 'Selecione o conteúdo de seu interesse.');
  assert.deepEqual([...d.querySelectorAll('.mcmv-pergunta')].map(limpo), TITULOS.map((t, i) => i + 1 + ' ' + t));
  for (const [i, titulo] of TITULOS.entries()) {
    d.querySelectorAll('.mcmv-pergunta')[i].click();
    await espera();
    assert.equal(w.location.hash, '#/pergunta-' + (i + 1));
    assert.equal(limpo(d.querySelector('.mcmv h2')), i + 1 + ' ' + titulo);
    assert.equal(d.activeElement, d.querySelector('.mcmv h2'));
    assert.equal(d.querySelector('.trilha').textContent, 'Pergunta ' + (i + 1));
    assert.equal(d.querySelector('.topo-voltar').getAttribute('href'), '#/');
    assert.deepEqual([...d.querySelectorAll('.mcmv-saida > *')].map(limpo), ['Voltar às perguntas', 'Voltar para minha área de serviço']);
    assert.equal(d.querySelectorAll('.mcmv :is(input, select, textarea, form)').length, 0);
    d.querySelector('[data-act="mcmv-perguntas"]').click();
    await espera();
    assert.equal(d.querySelectorAll('.mcmv-pergunta').length, 10);
  }
  assert.deepEqual([...w.erros], []);
});

test('Perguntas: endereço que não existe mostra a lista', () => {
  for (const rota of ['#/pergunta-0', '#/pergunta-11', '#/pergunta-x', '#/qualquer']) {
    assert.equal(pagina(PAGINA, rota).document.querySelectorAll('.mcmv-pergunta').length, 10, rota);
  }
});

test('Respostas: números das tabelas iguais aos do PDF', () => {
  const linhas = n => [...pagina(PAGINA, '#/pergunta-' + n).document.querySelectorAll('.mcmv tbody tr')]
    .map(tr => [...tr.cells].map(limpo).join(' | '));
  assert.deepEqual([...pagina(PAGINA, '#/pergunta-1').document.querySelectorAll('.mcmv-comparar li')].map(limpo), [
    'Renda de R$ 5.000,01 a R$ 7.600, cotistaHoje 7,66%2027 7,00%',
    'Renda de R$ 5.000,01 a R$ 7.600, não cotistaHoje 8,16%2027 7,50%',
    'Classe Média com renda de até R$ 11.600Hoje 10,00%2027 9,00%',
    'Teto do imóvel nas Faixas 1 e 2Hoje até R$ 275 mil2027 até R$ 290 mil'
  ]);
  assert.deepEqual(linhas(3), [
    'até R$ 2.160 | 4,25% ao ano | 4,75% ao ano',
    'R$ 2.160,01 a R$ 2.850 | 4,50% | 5,00%',
    'R$ 2.850,01 a R$ 3.200 | 4,75% | 5,25%',
    'R$ 3.200,01 a R$ 3.500 | 5,00% | 5,50%',
    'R$ 3.500,01 a R$ 4.000 | 5,50% | 6,00%',
    'R$ 4.000,01 a R$ 5.000 | 6,50% | 7,00%',
    'R$ 5.000,01 a R$ 9.600 | 7,66% | 8,16%',
    'Classe Média, até R$ 13.000 | 10,00% | 10,00%'
  ]);
  assert.equal(linhas(7).length, 8 + 9 + 3);
  assert.equal(linhas(8).length, 6);
});

test('Pergunta 10: os 15 links na ordem do PDF, em outra aba', () => {
  const linhas = [...pagina(PAGINA, '#/pergunta-10').document.querySelectorAll('.mcmv tbody tr')];
  const caixa = 'https://www.caixa.gov.br/';
  const programa = 'https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/habitacao/programa-minha-casa-minha-vida/';
  assert.deepEqual(linhas.map(tr => [limpo(tr.cells[0]), limpo(tr.cells[1]), tr.querySelector('a').href]), [
    ['Caixa', 'Renda e juros de 4% a 10%', caixa + 'voce/habitacao/minha-casa-minha-vida/urbana/Paginas/default.aspx'],
    ['Caixa', 'Classe Média: valor, juro, prazo e entrada', caixa + 'voce/habitacao/minha-casa-minha-vida/classe-media/Paginas/default.aspx'],
    ['Caixa', 'Parcela de até 30% e nome limpo', caixa + 'Downloads/habitacao-documentos-gerais/Cond_financ_FGTS.pdf'],
    ['Caixa', 'Idade + prazo (página de lotes)', caixa + 'voce/habitacao/lote-urbanizado/Paginas/default.aspx'],
    ['Caixa', 'Teto do imóvel por cidade', caixa + 'Downloads/fgts-tabela-municipios/TABELA_MUNICIPIOS_VIGENCIA_01JAN2026.xlsx'],
    ['Caixa', 'Comprovante de renda e documentos', caixa + 'Downloads/habitacao-documentos-gerais/Docbas-solicit-Cred-Imob_v02.pdf'],
    ['Caixa', 'Somar renda e lista da proposta', caixa + 'voce/habitacao/perguntas-frequentes-novos-financiamentos/Paginas/default.aspx'],
    ['Caixa', 'Simulador oficial', 'https://simuladorhabitacao.caixa.gov.br/'],
    ['Ministério das Cidades', 'Juros por renda, tetos e subsídio', programa + 'mcmv-fgts'],
    ['Ministério das Cidades', 'Ajuda extra de estados e municípios',
      programa + 'minha-casa-minha-vida-cidades/sobre-minha-casa-minha-vida-cidades/'],
    ['Ministério das Cidades', 'Mudanças de 2027', 'https://www.gov.br/cidades/pt-br/assuntos/noticias-1/noticia-mcid-n-2469'],
    ['Ministério do Trabalho', 'Mudanças de 2027', 'https://www.gov.br/trabalho-e-emprego/pt-br/noticias-e-conteudo/2026/dezembro/' +
      'conselho-curador-do-fgts-aprova-reducao-de-juros-e-ampliacao-dos-limites-de-financiamento-do-minha-casa-minha-vida'],
    ['N8 não oficial', 'Campos do simulador', 'https://n8incorporadora.com/blog/simulador-financiamento-caixa'],
    ['Meu Apê em SP não oficial', 'Renda de MEI, autônomo e informal',
      'https://www.meuapeemsp.com.br/blog/minha-casa-minha-vida-para-mei-e-autonomos-como-comprovar-renda-em-2026'],
    ['Vem pro Juca não oficial', 'Renda por tipo de trabalhador', 'https://vemprojuca.com/blog/comprovante-de-renda-por-tipo-de-trabalhador/']
  ]);
  for (const a of linhas.map(tr => tr.querySelector('a'))) {
    assert.equal(a.textContent, 'Abrir');
    assert.equal(a.target, '_blank');
    assert.equal(a.rel, 'noopener noreferrer');
  }
});

test('Tutorial: o coração do topo mostra o texto de uso de cada tela', () => {
  const texto = rota => {
    const w = pagina(PAGINA, rota);
    w.document.querySelector('.topo [data-act="tutorial"]').click();
    return limpo(w.document.getElementById('modal'));
  };
  const fim = 'Use Voltar às perguntas para escolher outra ou Voltar para minha área de serviço para sair.';
  assert.ok(texto('').includes('Escolha uma das 10 perguntas para ler a resposta. ' + fim));
  assert.ok(texto('#/pergunta-4').includes(fim));
  assert.ok(texto('#/pergunta-10').includes('Clique em Abrir para ver a fonte em outra aba.'));
});

test('Balões: todo botão da página tem texto', () => {
  for (const rota of ['', '#/pergunta-2', '#/pergunta-10']) {
    const w = pagina(PAGINA, rota);
    const botoes = [...w.document.querySelectorAll('.mcmv :is(a, button), .topo-voltar, .topo [data-act]')];
    assert.ok(botoes.length > 3);
    for (const el of botoes) assert.ok(w.LS.baloes.texto(w.LS.baloes.chave(el)), rota + ' ' + limpo(el));
  }
});
