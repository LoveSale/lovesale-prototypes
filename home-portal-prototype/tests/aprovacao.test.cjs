/* Aprovação da ADM em todos os tipos de imóvel e as regras novas: 72 horas, 12 meses, grids do líder e do proprietário. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar, TIPOS } = require('./captacao-fixture.cjs');

const NOVOS = ['terrenos', 'casas', 'salas', 'sitios'];
const botaoDoModal = (p, txt) => [...p.w.document.querySelectorAll('#modal button')].find(b => b.textContent.trim() === txt);
const aba = (p, id) => 'adm/' + (p.D.GRADES.findIndex(g => g.id === id) + 1);

for (const tipo of TIPOS) {
  test(tipo + ': a ADM aprova pela grade; sem a aprovação o imóvel não entra na rede nem é anunciado', async t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    const anuncio = p.D.ACOES.find(a => a.anuncio).v;
    assert.equal(p.api.acoes.aprovar(id), null, 'sem o envio não há o que aprovar');
    p.api.acoes.finalizar(id);
    assert.equal(p.api.situacao(p.api.obter(id)).txt, 'Em análise na ADM');
    assert.ok(!p.api.naRede(p.api.obter(id)));
    assert.equal(p.api.acoes.pedir(id, anuncio), null);
    p.api.acoes.vender?.(id);
    assert.ok(!p.api.obter(id).vendidoEm);
    p.ir(aba(p, 'pendentes'), 'ADM');
    p.clicar('[data-act="cp-aprovar"][data-id="' + id + '"]');
    p.clicar(botaoDoModal(p, 'Confirmar'));
    await esperar();
    const r = p.api.obter(id);
    assert.ok(r.aprovadoEm);
    assert.equal(p.api.naRede(r), !NOVOS.includes(tipo), 'nas regras novas, o proprietário ainda autoriza');
    if (NOVOS.includes(tipo)) assert.match(p.ir(aba(p, 'pendentes')), new RegExp(id), 'espera o proprietário em Pendentes');
    assert.equal(p.api.naRede(p.autorizar(id)), true);
    assert.match(p.ir(aba(p, 'cadastrados')), new RegExp(id));
    assert.ok(p.$('[data-acao="cp-aprovado"][data-id="' + id + '"].feito'), 'Aprovado fica marcado');
    assert.doesNotMatch(p.ir(aba(p, 'pendentes')), new RegExp(id));
    assert.equal(p.api.motivoAcao(p.api.obter(id), anuncio), '');
  });

  test(tipo + ': recusar pede o motivo, avisa o captador e é definitivo', async t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    p.api.acoes.finalizar(id);
    p.ir(aba(p, 'pendentes'), 'ADM');
    p.clicar('[data-act="cp-recusar"][data-id="' + id + '"]');
    p.clicar(botaoDoModal(p, 'Recusar'));
    assert.ok(!p.api.obter(id).recusadoEm, 'sem motivo não recusa');
    p.$('#modal textarea').value = 'Fotos <b> de outro imóvel';
    p.clicar(botaoDoModal(p, 'Recusar'));
    await esperar();
    assert.equal(p.api.obter(id).motivoRecusa, 'Fotos <b> de outro imóvel');
    assert.equal(p.api.acoes.aprovar(id), null);
    assert.match(p.ir(aba(p, 'recusados')), /Fotos &lt;b&gt; de outro imóvel/);
    assert.ok(p.api.mensagens().some(m => m.reg === id && m.cod === 'COD ' + p.D.CODS.recusado));
    assert.match(p.ir('imovel/' + id + '/final', 'CRT-0001'), /Recusad.*Fotos &lt;b&gt;/s);
  });
}

test('lojas: o mesmo caminho de aprovação e recusa', async t => {
  const p = abrirTipo(t, 'lojas');
  const api = p.w.ApiLojas;
  const [pendente] = api.grades.pendentes();
  assert.ok(pendente, 'a prévia traz uma loja em análise');
  p.ir('adm/12', 'ADM');
  p.clicar('[data-act="lj-aprovar"][data-id="' + pendente.codigo + '"]');
  p.clicar(botaoDoModal(p, 'Confirmar'));
  assert.ok(api.grades.cadastrados().some(l => l.codigo === pendente.codigo));
  assert.equal(api.acoes.recusar(pendente.codigo, 'x'), null, 'aprovada não é mais recusada');
  assert.match(p.ir('adm/13'), new RegExp(pendente.codigo));
  assert.match(p.ir('adm/14'), /Recusados/i);
});

for (const tipo of NOVOS) {
  test(tipo + ': 4 fotos ou 1 vídeo em 72 horas seguram a exclusividade, que vale 12 meses depois da autorização', t => {
    const p = abrirTipo(t, tipo);
    const { api, D } = p;
    const { id } = api.acoes.criar();
    const situacao = () => api.situacaoPrazo(api.obter(id));
    ['inicial', 'proprietarios'].forEach(s => api.acoes.salvar(id, s, api.exemplo(s, 640)));
    assert.equal(situacao(), 'SEM_PRAZO');
    api.acoes.salvar(id, D.etapas[2].slug, api.exemplo(D.etapas[2].slug, 640));
    assert.equal(situacao(), 'NO_PRAZO');
    assert.equal(api.acoes.finalizar(id), null, 'sem fotos nem vídeo não envia');
    const { fotos } = api.exemplo('fotos', 640);
    api.acoes.salvar(id, 'fotos', { fotos: fotos.slice(0, 3) });
    assert.equal(situacao(), 'NO_PRAZO');
    api.acoes.salvar(id, 'fotos', { fotos: [], videos: [{ id: 'v1', nome: 'casa.mp4', tamanho: 1 }] });
    assert.equal(situacao(), 'CONCLUIDO', '1 vídeo basta');
    assert.ok(api.naRede(p.publicar(id)));
    api.acoes.adiantarRelogio(24 * 360);
    api.acoes.verificarPrazos();
    assert.ok(api.naRede(api.obter(id)));
    api.acoes.adiantarRelogio(24 * 10);
    api.acoes.verificarPrazos();
    assert.ok(api.obter(id).liberadaEm, 'encerra depois de 12 meses');
  });

  test(tipo + ': vencidas as 72 horas, outro corretor pode captar', t => {
    const { api, D } = abrirTipo(t, tipo);
    const { id } = api.acoes.criar();
    D.EXCLUSIVO_COM.forEach(s => api.acoes.salvar(id, s, api.exemplo(s, 641)));
    const outra = api.acoes.criar({ id: 'CRT-0002', nome: 'Outra pessoa' });
    api.acoes.salvar(outra.id, 'inicial', api.exemplo('inicial', 641));
    assert.equal(api.duplicada(api.obter(outra.id))?.r.id, id);
    api.acoes.adiantarRelogio(73);
    assert.equal(api.duplicada(api.obter(outra.id)), null);
  });

  test(tipo + ': o líder vê a equipe sem os dados do proprietário e avisa o prazo', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.D.EXCLUSIVO_COM.forEach(s => p.api.acoes.salvar(id, s, p.api.exemplo(s, 642)));
    const nome = p.api.obter(id).dados.proprietarios.p1_nome;
    assert.ok(!p.ir('', 'LID-0001').includes(nome));
    const antes = p.api.mensagens().filter(m => m.reg === id).length;
    p.clicar('[data-act="cp-avisar"][data-id="' + id + '"]');
    assert.equal(p.api.mensagens().filter(m => m.reg === id).length, antes + 1);
    for (const rota of [...p.D.etapas.map(e => 'imovel/' + id + '/' + e.slug), 'imovel/' + id + '/final']) assert.ok(!p.ir(rota).includes(nome), rota);
  });

  test(tipo + ': o proprietário vê só os imóveis dele e autoriza ou não a venda', async t => {
    const p = abrirTipo(t, tipo);
    const alheio = p.completa(643);
    const { id } = p.completa(644);
    p.api.acoes.salvar(id, 'proprietarios', { ...p.api.exemplo('proprietarios', 644), p1_email: p.DONO });
    p.api.acoes.finalizar(id);
    p.api.acoes.aprovar(id);
    p.entrarComoDono();
    p.ir('');
    assert.ok(p.$('#app').innerHTML.includes(id));
    assert.ok(!p.$('#app').innerHTML.includes(alheio.id));
    assert.doesNotMatch(p.ir('imovel/' + alheio.id + '/proprietarios'), /p1_nome/);
    assert.doesNotMatch(p.ir('adm/1'), /class="gadv"/);
    p.ir('');
    p.clicar('[data-act="cp-nao-autorizar"][data-id^="' + id + '|"]');
    p.clicar(botaoDoModal(p, 'Confirmar'));
    await esperar();
    assert.equal(p.api.situacao(p.api.obter(id)).txt, 'Não autorizado');
    assert.ok(!p.api.naRede(p.api.obter(id)));
  });
}

const COLUNAS = ['Cód.', 'Tipo', 'Cidade', 'Bairro', 'Endereço', 'Proprietário', 'Status', 'Cadastro', 'Líder', 'Corretor', 'Ações'];
for (const tipo of ['lojas', ...TIPOS]) {
  test(tipo + ': a grade das captações tem as colunas de Lojas e só a ADM vê o botão de aprovação', async t => {
    const p = abrirTipo(t, tipo);
    const lojas = tipo === 'lojas';
    const act = lojas ? 'lj-aprovar' : 'cp-aprovar';
    let id = lojas && p.w.ApiLojas.grades.pendentes()[0].codigo;
    if (!lojas) p.api.acoes.finalizar(id = p.completa(645).id);
    const colunas = () => [...p.$('.gadv').querySelectorAll('th')].map(th => th.textContent);
    const botoes = () => [...p.w.document.querySelectorAll('.gb')].filter(b => [b.dataset.act, b.dataset.acao].includes(act));
    for (const conta of ['CRT-0001', 'LID-0001']) {
      p.ir('', conta);
      assert.deepEqual(colunas(), COLUNAS, conta);
      assert.equal(botoes().length, 0, conta + ' não aprova');
    }
    p.ir('adm/1', 'ADM');
    assert.deepEqual(colunas(), COLUNAS);
    assert.equal(botoes().length, p.$('.gadv').querySelectorAll('tbody tr').length, 'um botão em cada linha');
    p.clicar('[data-act="' + act + '"][data-id="' + id + '"]');
    p.clicar(botaoDoModal(p, 'Confirmar'));
    await esperar();
    assert.ok((lojas ? p.w.ApiLojas : p.api).obter(id).aprovadoEm);
    p.ir('adm/1');
    assert.equal(botoes().find(b => b.dataset.id === id).textContent.replace(/[^A-Za-z]/g, ''), 'Aprovado');
  });
}
