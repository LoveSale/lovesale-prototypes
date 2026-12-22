/* Catálogo de mensagens (LS.mensagensPadrao), edição pela ADM e consultas de SPC na área do correspondente (Roberto, 22/12/2026).
   Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));
const espera = () => new Promise(r => setTimeout(r, 30));
function pagina(rel, copiarDe) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const w = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' }).window;
  abertas.push(w);
  if (rel.startsWith('dashboard-adm')) autenticarAdm(w);
  if (copiarDe) for (let i = 0; i < copiarDe.localStorage.length; i++) w.localStorage.setItem(copiarDe.localStorage.key(i), copiarDe.localStorage.getItem(copiarDe.localStorage.key(i)));
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  return w;
}
const adm = () => pagina('dashboard-adm/index.html');
const clicar = (w, sel) => {
  const el = w.document.querySelector(sel);
  assert.ok(el, 'existe ' + sel);
  el.click();
};
const botao = (w, txt) => [...w.document.querySelectorAll('#modal button')].find(b => b.textContent.includes(txt));

const BANCO = 'lovesale_previa_msgadm_dados_v1';
const banco = w => JSON.parse(w.localStorage.getItem(BANCO));
// O módulo Mensagens ADM Interno de verdade (app/adm/mensagens), no mesmo navegador de outra página.
const moduloAdm = copiarDe => {
  const w = new JSDOM('<div id="app"></div><div id="modal"></div><div id="toast"></div>', { url: 'http://localhost/app/adm/mensagens/index.html', runScripts: 'outside-only' }).window;
  abertas.push(w);
  for (let i = 0; i < copiarDe.localStorage.length; i++) w.localStorage.setItem(copiarDe.localStorage.key(i), copiarDe.localStorage.getItem(copiarDe.localStorage.key(i)));
  const js = ['1-dados', '2-base', '3-armazenamento'].map(n => fs.readFileSync(path.join(raiz, 'app/adm/mensagens/js', n + '.js'), 'utf8')).join('\n');
  Object.defineProperty(w.document, 'currentScript', { value: { src: 'http://localhost/app/adm/mensagens/js/2-base.js' } });
  w.eval(js + '\nwindow.LER = f => eval(f);\ngravarDB();');
  return w;
};

test('todas as mensagens entram sozinhas em Mensagens ADM Interno, com número em sequência e sem repetir', async () => {
  const w = adm();
  await espera();
  const { msgs } = banco(w);
  const l = w.LS.mensagensPadrao.lista();
  assert.ok(l.length > 180, 'mensagens: ' + l.length);
  assert.deepEqual(Array.from(l, m => m.codigo), Array.from(l, (_, i) => String(i + 6).padStart(4, '0')), 'de 0006 em diante, sem buraco nem faixa');
  for (const m of l) {
    assert.equal(msgs[m.codigo].chave, m.chave);
    assert.equal(msgs[m.codigo].status, 'ATIVA');
    assert.ok(msgs[m.codigo].versoes[0].dados.nome, m.chave + ' tem título no grid');
    for (const c of ['titulo', 'texto', 'destaque']) assert.equal(m[c], m.original[c] || '', m.chave + ' · ' + c);
  }
  assert.equal(w.LS.mensagensPadrao.FAIXAS, undefined);
});

test('o módulo Mensagens ADM Interno mostra as do portal junto com os exemplos dele; a próxima dele segue a sequência', async () => {
  const w = adm();
  await espera();
  const total = w.LS.mensagensPadrao.lista().length;
  const m = moduloAdm(w);
  const cods = m.LER('codigos()');
  assert.equal(cods.length, total + 5);
  assert.ok(cods.includes('0001') && cods.includes('0006'));
  const nova = m.LER("gravarMensagem({ dados: { modulo: 'Marketing', nome: 'Aviso', feito_por: 'ADM', destinatarios: [], conteudo: 'x', canais: ['area'], vars: {} } }).cod");
  assert.equal(nova, String(total + 6).padStart(4, '0'));
  // Mensagem nova no código, depois disso: pega o número seguinte e não mexe em nenhuma outra.
  const p = pagina('app/dashboard/compradores/index.html', m);
  const antes = banco(p).msgs;
  const [x] = p.LS.mensagensPadrao.catalogar('modulo-novo', [{ id: 'boas-vindas', para: 'Comprador', quando: 'Teste.', titulo: 'Nova', texto: 'Olá, [nome].' }]);
  await espera();
  assert.equal(x.codigo, String(total + 7).padStart(4, '0'));
  const { [x.codigo]: criada, ...resto } = banco(p).msgs;
  assert.equal(criada.versoes[0].dados.conteudo, 'Olá, [nome].');
  assert.deepEqual(resto, antes);
});

test('editar em Mensagens ADM Interno muda a próxima mensagem do portal', async () => {
  const w = adm();
  await espera();
  const cod = w.CompradoresDados.AVISOS.analise.codigo;
  const m = moduloAdm(w);
  m.LER(`(() => { const d = JSON.parse(JSON.stringify(dadosAtuais(msgPorCod('${cod}')))); d.nome = 'Título da ADM'; d.conteudo = '[nome], texto **novo**.'; gravarMensagem({ cod: '${cod}', dados: d, motivo: 'Edição' }); })()`);
  assert.equal(banco(m).msgs[cod].status, 'ATIVA');
  const p = pagina('app/dashboard/compradores/index.html', m);
  await espera();
  const a = p.CompradoresDados.AVISOS.analise;
  assert.equal(a.codigo, cod);
  assert.equal(a.titulo, 'Título da ADM');
  assert.equal(a.texto, '[nome], texto *novo*.');
  assert.equal(p.LS.mensagensPadrao.obter(cod).editada, true);
});

test('o número não muda se o banco for restaurado, e texto novo no código atualiza a mensagem que a ADM não editou', async () => {
  const w = adm();
  await espera();
  const cod = w.CompradoresDados.AVISOS.lider.codigo;
  w.localStorage.removeItem(BANCO);
  assert.equal(w.CompradoresDados.AVISOS.lider.codigo, cod);
  assert.equal(banco(w).msgs[cod].chave, 'compradores:lider');
  const b = banco(w);
  b.msgs[cod].versoes[0].dados.conteudo = 'Texto de uma versão antiga do código.';
  w.localStorage.setItem(BANCO, JSON.stringify(b));
  assert.match(w.CompradoresDados.AVISOS.lider.texto, /A ADM enviou para você/);
  assert.equal(banco(w).msgs[cod].versoes.length, 2);
});

test('id repetido ou sem id é recusado', () => {
  const C = adm().LS.mensagensPadrao;
  assert.throws(() => C.catalogar('advogados', [{ id: 'LS-0102', titulo: 'x', texto: 'x' }]), /repetido/);
  assert.throws(() => C.catalogar('advogados', [{ titulo: 'x', texto: 'x' }]), /sem id/);
});

test('id do código vira número na tela e "0000" nunca aparece', () => {
  const { LS } = adm();
  const e = LS.mensagensPadrao.exibir;
  const n = ref => LS.mensagensPadrao.obter(ref).codigo;
  assert.equal(e('corretores', 'CR-03'), n('corretores:CR-03'));
  assert.equal(e('lideres', 'Cód. 5'), n('lideres:Cód. 5'));
  assert.equal(e('administradoras', 'AI-02'), n('administradoras:AI-02'));
  assert.equal(e('compradores', 'P1.3'), n('compradores:P1.3'));
  assert.equal(e('compradores', 'LS-0942', 'Análise de crédito'), n('compradores:analise'), 'mensagem antiga, gravada com faixa');
  assert.equal(e('corretores', 'MSG-000231'), 'MSG-000231');
  assert.equal(e('corretores', '0000'), '');
  assert.doesNotMatch(LS.mensagemHTML({ titulo: 'Sem código', texto: 'x' }), /0000/);
});

test('as mensagens entregues às pessoas saem com o número de Mensagens ADM Interno', () => {
  const w = adm();
  for (const m of w.ApiTodasMensagens.entregar().mensagens) assert.match(m.cod, /^(\d{4}|MSG-\d{6})$/, m.cod + ' · ' + m.titulo);
});

test('ADM: busca, edita, vale para a próxima mensagem e volta ao original', () => {
  const w = adm();
  const { LS } = w;
  w.ApiTodasMensagens.pin.conferir(w.ApiTodasMensagens.pin.valorDemonstracao);
  w.location.hash = '#/mensagens-de-todos/catalogo';
  LS.render();
  clicar(w, '[data-act="mt-cat-cadastro"][data-v="compradores"]');
  assert.equal(w.document.querySelectorAll('[data-act="mt-cat-editar"]').length, LS.mensagensPadrao.lista().filter(m => m.modulo === 'compradores').length);
  const cod = w.CompradoresDados.AVISOS.analise.codigo;
  clicar(w, '[data-act="mt-cat-editar"][data-id="' + cod + '"]');
  const texto = w.document.getElementById('mt-cat-texto');
  assert.equal(texto.value, '[nome], o seu corretor vai falar com você sobre a análise de crédito.');
  texto.value = '[nome], ligue para [fulano].';
  botao(w, 'Salvar texto').click();
  assert.match(w.document.getElementById('mt-cat-erro').textContent, /\[fulano\]/, 'campo automático desconhecido é recusado');
  texto.value = '[nome], texto novo da ADM.';
  botao(w, 'Salvar texto').click();
  assert.equal(LS.mensagensPadrao.obter(cod).versao, 2);
  assert.equal(w.CompradoresDados.AVISOS.analise.texto, '[nome], texto novo da ADM.');
  // Outra página, mesmo navegador: já usa o texto novo.
  const outra = pagina('app/dashboard/compradores/index.html', w);
  assert.equal(outra.CompradoresDados.AVISOS.analise.texto, '[nome], texto novo da ADM.');
  clicar(w, '[data-act="mt-cat-hist"][data-id="' + cod + '"]');
  assert.match(w.document.getElementById('modal').textContent, /Texto original/);
  LS.fecharModal();
  clicar(w, '[data-act="mt-cat-editar"][data-id="' + cod + '"]');
  botao(w, 'Voltar ao original').click();
  assert.match(w.CompradoresDados.AVISOS.analise.texto, /o seu corretor vai falar/);
});

test('o catálogo fica atrás da senha master', () => {
  const w = adm();
  w.location.hash = '#/mensagens-de-todos/catalogo';
  w.LS.render();
  assert.ok(w.document.getElementById('mt-pin'));
  assert.equal(w.document.querySelector('[data-act="mt-cat-editar"]'), null);
});

test('texto editado não vira HTML', () => {
  const w = adm();
  assert.equal(w.LS.mensagensPadrao.salvar('conta-criada', { titulo: '<img src=x>', texto: '<script>x</script>' }).ok, true);
  const html = w.LS.mensagemHTML(w.LS.mensagensPadrao.usar('conta-criada'));
  assert.doesNotMatch(html, /<script>|<img src=x>/);
});

test('Correspondente: responde na própria área em até 24 horas; só vê o que é dele e o CPF abre com registro', async () => {
  const a = adm();
  const Q = a.ApiCorrespondentes.consultas;
  assert.equal(Q.SLA_H, 24);
  const [dele, outro] = a.ApiCorrespondentes.vitrine().map(c => c.id);
  const comprador = a.ApiCompradores.lista()[0];
  const cpf = a.LS.mascara('cpf', a.LS.cpfTeste(123456789));
  const pedido = Q.solicitar({ tipo: 'SPC', modulo: 'compradores', ref_id: comprador.id, nome: 'Pessoa Fictícia', cpf, consentimento: true });
  assert.equal(pedido.ok, true, pedido.erro);
  assert.equal(Q.definirResponsavel(pedido.id, dele).ok, true);
  assert.ok(a.ApiTodasMensagens.listar('correspondentes', dele).todas.some(m => m.cod === a.CorrespondentesDados.AVISOS.paraVoce.codigo && m.titulo.includes(pedido.id)), 'a pessoa é avisada');
  assert.equal(Q.minhas(outro).some(x => x.id === pedido.id), false);
  assert.equal(Q.abrirMinha(pedido.id, outro).ok, false);
  assert.equal(Q.responderMinha(pedido.id, outro, { resultado: 'SEM_RESTRICOES' }).ok, false);
  assert.equal(JSON.stringify(Q.minhas(dele)).includes(cpf), false, 'a lista não leva o CPF completo');
  assert.equal(Q.prazo(Q.obter(pedido.id), Date.now() + 23 * 3600000).atrasada, false);
  assert.equal(Q.prazo(Q.obter(pedido.id), Date.now() + 25 * 3600000).atrasada, true);

  a.localStorage.setItem('x', '1');
  const st = a.LS.store(a.LS.modulos.obter('correspondentes').ns);
  st.gravar('sessao', { email: a.ApiCorrespondentes.obter(dele).d.email, reg: dele });
  const w = pagina('app/dashboard/correspondentes/index.html', a);
  w.location.hash = '#/area';
  w.LS.render();
  clicar(w, '.area-card[data-v="consultas"]');
  await espera();
  w.LS.render();
  assert.equal(w.document.body.textContent.includes(cpf), false);
  clicar(w, '[data-act="spc-responder"][data-id="' + pedido.id + '"]');
  assert.ok(w.document.getElementById('modal').textContent.includes(cpf));
  const fila = w.ApiCorrespondentes.consultas;
  assert.match(fila.obter(pedido.id).hist.at(-1)[1], /CPF completo exibido/);
  w.document.querySelector('input[value="COM_RESTRICOES"]').checked = true;
  botao(w, 'Enviar resposta').click();
  assert.match(w.document.getElementById('spc-erro').textContent, /pendências/);
  w.document.getElementById('spc-pend').value = 'Pendência fictícia';
  botao(w, 'Enviar resposta').click();
  assert.equal(fila.obter(pedido.id).status, 'respondida');
  assert.equal(fila.obter(pedido.id).correspondente_id, dele);
  assert.ok(w.ApiCorrespondentes.mensagens().some(m => m.cod === w.CorrespondentesDados.AVISOS.respondida.codigo && m.para === 'ADM interna'), 'a ADM é avisada');
  assert.equal(fila.responderMinha(pedido.id, dele, { resultado: 'SEM_RESTRICOES' }).ok, false, 'não responde duas vezes');
});
