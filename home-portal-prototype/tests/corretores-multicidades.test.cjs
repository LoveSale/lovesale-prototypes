/* Teste de fluxo DOM: Corretores pode atuar em até 3 cidades (a 2ª e a 3ª só aparecem após a pergunta "Deseja adicionar uma nova cidade?").
  Usa os mesmos auxiliares de corretores.test.cjs. Rode na raiz: node tests/corretores-multicidades.test.cjs. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const raiz = path.resolve(__dirname, '..');
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));

function pagina(rel) {
  const file = path.join(raiz, rel),
    html = fs.readFileSync(file, 'utf8'),
    vc = new VirtualConsole();
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g))
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  return dom;
}
const acao = (w, act, extra = '') => {
  const el = w.document.querySelector('[data-act="' + act + '"]' + extra);
  assert.ok(el, act + extra);
  el.click();
};
const campo = (w, f) => w.document.querySelector('[data-f="' + f + '"]');
const escolher = async (w, f, v) => {
  acao(w, 'dd', '[data-f="' + f + '"]');
  await tick();
  acao(w, 'dd-op', '[data-f="' + f + '"][data-v="' + v + '"]');
  await tick();
};
// Botões "Adicionar outra cidade" e "Remover cidade n" (pedido do Roberto, 18/12/2026: sem a pergunta Sim/Não).
const adicionar = async (w, n) => {
  acao(w, 'cr-mais-cidade', '[data-n="' + n + '"]');
  await tick();
};
const remover = async (w, n) => {
  acao(w, 'cr-remover-cidade', '[data-n="' + n + '"]');
  await tick();
};
const perguntaCidade = (w, n) => w.document.querySelector('[data-act="cr-mais-cidade"][data-n="' + n + '"]');

async function main() {
  const dom = pagina('app/dashboard/corretores/index.html'),
    w = dom.window;
  await tick();
  const API = w.ApiCorretores;
  acao(w, 'bv-criar');
  await tick();
  w.LS.app.preencher();
  acao(w, 'aceitar-convite');
  await tick();
  assert.match(w.location.hash, /cadastro\/basico/);
  // Cadastro básico unificado (18/12/2026): a área de atuação fica na etapa Profissional.
  w.LS.app.preencher();
  acao(w, 'avancar');
  await tick();
  // Fim do Cadastro Básico: mensagem padrão › coração do fundador › etapa seguinte.
  assert.match(w.document.body.textContent, /Recebemos seu cadastro básico/);
  acao(w, 'lsm-fechar');
  assert.match(w.document.body.textContent, /FICAMOS MUITO CONTENTES/);
  acao(w, 'cor-continuar');
  await tick();
  assert.match(w.location.hash, /cadastro\/profissional/);
  const id = API.st.ler('sessao', {}).reg;
  const rasc = () => API.st.ler('rascunhos', {})[API.obter(id).d.email].d;

  // 1ª cidade: a pergunta só aparece depois que os bairros dela foram escolhidos
  assert.equal(perguntaCidade(w, 2), null, 'sem pergunta antes da 1ª cidade');
  await escolher(w, 'estado_desejado', 'SP');
  await escolher(w, 'cidade_desejada', 'Campinas');
  assert.ok(campo(w, 'cidade_desejada'), 'cidade da lista de SP');
  assert.equal(perguntaCidade(w, 2), null, 'sem pergunta com bairros vazios');
  acao(w, 'cr-bairro-todos', '[data-f="bairros_desejados"]');
  await tick();
  assert.ok(perguntaCidade(w, 2), 'botão da 2ª cidade após os bairros');
  assert.match(perguntaCidade(w, 2).textContent, /Adicionar outra cidade/);
  assert.doesNotMatch(w.document.body.textContent, /Deseja adicionar uma nova cidade/);
  assert.equal(campo(w, 'estado_desejado_2'), null, 'a 2ª cidade ainda não aparece');

  // sem clicar no botão fica só uma cidade
  assert.equal(perguntaCidade(w, 3), null);

  // o botão abre a 2ª cidade com seletor de bairros próprio
  await adicionar(w, 2);
  assert.ok(campo(w, 'estado_desejado_2'), 'estado da 2ª cidade');
  assert.equal(perguntaCidade(w, 2), null, 'o botão da 2ª some depois de aberta');
  await escolher(w, 'estado_desejado_2', 'RJ');
  await escolher(w, 'cidade_desejada_2', 'Niterói');
  assert.equal(perguntaCidade(w, 3), null, 'sem pergunta da 3ª antes de escolher bairros');
  acao(w, 'cr-bairro-add', '[data-f="bairros_desejados_2"]');
  await tick();
  assert.ok(rasc().bairros_desejados_2 === undefined || rasc().bairros_desejados_2.length === 0, 'botão + sem bairro não adiciona');
  await escolher(w, 'bairro_add_2', 'Icaraí');
  acao(w, 'cr-bairro-add', '[data-f="bairros_desejados_2"]');
  await tick();
  assert.equal(JSON.stringify(rasc().bairros_desejados_2), '["Icaraí"]', 'bairro da 2ª cidade guardado no próprio campo');
  assert.equal(JSON.stringify(rasc().bairros_desejados), '[]', 'bairros da 1ª cidade intactos');
  assert.equal(rasc().cidade_desejada, 'Campinas');

  // com a 2ª completa aparece a pergunta da 3ª; "Sim" abre a 3ª
  assert.ok(perguntaCidade(w, 3), 'botão da 3ª cidade após a 2ª completa');
  await adicionar(w, 3);
  assert.ok(campo(w, 'estado_desejado_3'), 'estado da 3ª cidade');

  // trocar o estado da 2ª limpa só a 2ª; remover a 2ª apaga a 3ª também
  await escolher(w, 'estado_desejado_2', 'MG');
  assert.equal(rasc().cidade_desejada_2, '', 'trocar o estado limpa a cidade da 2ª');
  assert.equal(JSON.stringify(rasc().bairros_desejados_2), '[]', 'e os bairros dela');
  assert.equal(rasc().cidade_desejada, 'Campinas', 'a 1ª cidade não muda');
  await remover(w, 2);
  assert.equal(rasc().mais_cidade_3, '', 'remover a 2ª apaga a 3ª');
  assert.equal(rasc().estado_desejado_2, '', 'e a própria 2ª');
  assert.equal(rasc().estado_desejado_3, '', 'e a 3ª cidade');
  assert.equal(campo(w, 'estado_desejado_3'), null);
  console.log('OK · Corretores: 1 a 3 cidades de atuação, botão Adicionar outra cidade e bairros por cidade.');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
