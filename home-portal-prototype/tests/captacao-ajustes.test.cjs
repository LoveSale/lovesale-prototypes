/* Ajustes do gestor de 28/12/2026 nos tipos com telas em captacao/ (Lojas tem os seus em lojas.test.cjs). */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar, TIPOS } = require('./captacao-fixture.cjs');

const tem = (p, c) => !!p.$('[data-f="' + c + '"]');
const abrirEditando = (p, id, slug) => {
  p.ir('imovel/' + id + '/' + slug);
  if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
};
const campo = (p, slug, id) => p.V.campos(slug, { n: 1, existe: 'Sim', tipos: [], finalidade: 'Venda' }).find(f => f.id === id);

for (const tipo of TIPOS) {
  test(tipo + ': ordem, nomes, Chaves e Meus Anúncios fora da conta', t => {
    const p = abrirTipo(t, tipo);
    const nomes = [...p.D.etapas].map(e => e.nome);
    assert.deepEqual([nomes[0], nomes[1], nomes[3], nomes.at(-1)], ['Proprietários', 'Imóvel', 'Chaves', 'Meus Anúncios']);
    assert.ok(nomes.includes('Foto & Vídeo') && !nomes.includes('Fotos') && !nomes.includes('Inicial'));
    const { id } = p.api.acoes.criar();
    p.api.SLUGS.filter(s => s !== 'anuncios').forEach(s => p.api.acoes.salvar(id, s, p.api.exemplo(s, 777)));
    assert.equal(p.api.percentual(p.api.obter(id)), 100, 'Meus Anúncios não conta');
    assert.deepEqual([...p.api.pendencias(p.api.obter(id))], []);
  });

  test(tipo + ': captação antiga, sem os cadastros novos, abre e salva', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    p.api.atualizar?.(id, r => { delete r.dados.chaves; delete r.dados.anuncios; delete r.disponivel; r.etapasSalvas = r.etapasSalvas.filter(s => !['chaves', 'anuncios'].includes(s)); });
    const lista = p.api.lista();
    const r = lista.find(x => x.id === id);
    delete r.dados.chaves;
    delete r.dados.anuncios;
    for (const rota of ['', ...p.D.etapas.map(e => 'imovel/' + id + '/' + e.slug), 'imovel/' + id + '/final']) assert.doesNotMatch(p.ir(rota), /undefined|NaN/, rota);
    assert.deepEqual(p.erros, []);
  });

  test(tipo + ': declarações no cadastro 3, só CPF e confissão de dívidas', t => {
    const p = abrirTipo(t, tipo);
    const { slug } = p.D.etapas[2];
    const erros = p.V.etapa(slug, { ...p.api.exemplo(slug, 5), decl_verdade: false, decl_lgpd: false });
    assert.ok(erros.decl_verdade && erros.decl_lgpd, 'sem marcar não salva');
    assert.match(campo(p, slug, 'decl_lgpd').html, /VER TERMO/);
    assert.match(campo(p, 'proprietarios', 'p1_doc').l, /^\d+\. CPF$/);
    assert.equal(campo(p, 'proprietarios', 'p1_rep_nome'), undefined);
    assert.match(campo(p, 'financeiro', 'confissao').l, /confissão de dívidas\?$/);
    assert.equal(campo(p, 'financeiro', 'confissao_obs').linhas, 2);
    assert.ok(!p.V.campos('dividas', { existe: 'Sim', n: 1, tipos: ['Outra'], d1_tipo: 'Outra' }).some(f => /situacao$/.test(f.id)), 'dívida sem situação');
    assert.doesNotMatch(JSON.stringify([p.D.MENSAGENS, p.D.TERMOS, p.D.GRADES, p.D.TUTORIAL]), /CNPJ/);
  });

  test(tipo + ': o link do proprietário é gerado e copiado só no cadastro 1, e o corretor segue enquanto espera', async t => {
    const p = abrirTipo(t, tipo);
    const copiados = [];
    Object.defineProperty(p.w.navigator, 'clipboard', { value: { writeText: async v => copiados.push(v) } });
    const { id } = p.api.acoes.criar();
    p.ir('imovel/' + id + '/proprietarios');
    if (p.carta()) p.clicar('#modal .lsm-carta-btn');
    p.clicar('.lj-link-dono .btn.azul');
    await esperar(20);
    assert.match(copiados[0], /#\/proprietario\//);
    p.clicar('[data-act="cp-salvar"]');
    await esperar(20);
    assert.equal(p.rota(), 'imovel/' + id + '/inicial');
    assert.ok(!p.api.salva(p.api.obter(id), 'proprietarios'), 'continua pendente');
    assert.equal(p.$('.lj-link-dono'), null, 'sem o link no cadastro 2');
    p.ir('imovel/' + id + '/proprietarios');
    p.w.LS.fecharModal();
    p.clicar('.lj-link-dono .btn.azul');
    await esperar(20);
    assert.equal(copiados[1], copiados[0], 'reaproveita o mesmo link');
    assert.equal(p.$('#prototipo') && p.api.podeEscolherEquipe(p.api.obter(id)), false);
    const dono = p.ir('proprietario/' + p.api.obter(id).link.token, '');
    assert.doesNotMatch(dono, /lj-link-dono/, 'quem abre pelo link não vê o botão');
    assert.equal(p.carta(), 0, 'nem a mensagem do corretor');
  });

  test(tipo + ': pelo link, o proprietário preenche os cadastros 1 e 2 e o corretor confere', async t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.api.acoes.gerarLink(id);
    const rota = 'proprietario/' + p.api.obter(id).link.token;
    p.ir(rota, '');
    p.w.LS.app.preencher();
    p.clicar('[data-act="cp-prop-salvar"]');
    assert.ok(tem(p, 'cep') && !tem(p, 'p1_nome'), 'abre o cadastro do imóvel');
    assert.ok(!p.api.obter(id).link.preenchido && !p.api.obter(id).dados.inicial.cep, 'o corretor ainda não recebe nada');
    p.clicar('[data-act="cp-prop-salvar"]');
    assert.ok(p.$('.tem-erro'), 'os obrigatórios do imóvel também são cobrados');
    p.clicar('[data-act="voltar-etapa"]');
    assert.equal(p.$('[data-f="p1_nome"]').value, 'Roberto Faria (fictício)', 'voltar mantém o que foi preenchido');
    p.clicar('[data-act="cp-prop-salvar"]');
    p.w.LS.app.preencher();
    p.clicar('[data-act="cp-prop-salvar"]');
    await esperar(20);
    assert.match(p.$('#app').textContent, /Obrigado/);
    const r = p.api.obter(id);
    assert.ok(r.link.preenchido && r.dados.proprietarios.p1_nome && r.dados.inicial.cep);
    assert.ok(!p.api.salva(r, 'proprietarios') && !p.api.salva(r, 'inicial'), 'o corretor confere e salva');
    assert.match(p.ir('imovel/' + id + '/proprietarios', 'CRT-0001'), /preencheu os cadastros 1 e 2 pelo link/);
    p.clicar('[data-act="cp-salvar"]');
    await esperar(20);
    assert.equal(p.$('[data-f="cep"]').value, r.dados.inicial.cep);
    assert.deepEqual(p.erros, []);
  });

  test(tipo + ': pelo link, endereço que já é de outra captação não é enviado nem mostra quem é o captador', t => {
    const p = abrirTipo(t, tipo);
    const { id: outra } = p.completa(777);
    p.publicar(outra);
    const { id } = p.api.acoes.criar();
    p.api.acoes.gerarLink(id);
    p.ir('proprietario/' + p.api.obter(id).link.token, '');
    p.w.LS.app.preencher();
    p.clicar('[data-act="cp-prop-salvar"]');
    p.w.LS.app.preencher();
    const { inicial } = p.api.obter(outra).dados;
    ['cep', 'numero', 'complemento'].forEach(c => { if (tem(p, c)) p.digitar(c, inicial[c] || ''); });
    p.clicar('[data-act="cp-prop-salvar"]');
    assert.ok(!p.api.obter(id).link.preenchido);
    assert.match(p.$('#cp-repetido').textContent, /já está cadastrado em nossa rede/);
    assert.ok(!p.$('#cp-repetido').textContent.includes(outra));
    assert.equal(p.carta(), 0);
  });

  test(tipo + ': só com a equipe não entra na rede até o prazo acabar; para a rede entra na hora', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa(501);
    p.api.acoes.escolherEquipe(id, { tipo: 'EQUIPE', dias: 5 });
    p.publicar(id);
    const r = () => p.api.obter(id);
    assert.ok(p.api.aprovada(r()) && !p.api.naRede(r()));
    assert.equal(p.api.situacao(r()).tipo, 'SO_EQUIPE');
    assert.match(p.ir('imovel/' + id + '/final', 'CRT-0001'), /Só com a equipe até/);
    p.api.acoes.adiantarRelogio(5 * 24 + 1);
    assert.ok(p.api.naRede(r()));
    const outra = p.completa(502);
    p.api.acoes.escolherEquipe(outra.id, { tipo: 'REDE' });
    assert.ok(p.api.naRede(p.publicar(outra.id)));
  });
}

test('casas: área construída antes do terreno, vaga na escritura, Razoável, sem Continuar e o botão Ver da carta', t => {
  const p = abrirTipo(t, 'casas');
  const ids = p.V.campos('especificacoes', {}).map(f => f.id);
  assert.ok(ids.indexOf('area_construida') < ids.indexOf('area_terreno'));
  assert.equal(ids.indexOf('vaga_escritura'), ids.indexOf('garagem') + 1);
  assert.ok(p.V.campos('especificacoes', {}).some(f => (f.opcoes || []).join() === 'Bastante,Razoável,Poucas,Não sei'));
  assert.ok(p.V.secoes('especificacoes', {}).some(s => /DESCRIÇÃO INTERNA DA CASA/.test(s.titulo)));
  const { id } = p.completa();
  p.api.acoes.salvar(id, 'especificacoes', { ...p.api.exemplo('especificacoes', 777), situacao: 'Alugada' });
  abrirEditando(p, id, 'especificacoes');
  assert.equal(p.$('[data-act="cp-atencao"]'), null);
  p.clicar('[data-act="cp-carta-locatario"]');
  const txt = p.$('#modal').textContent;
  assert.match(txt, /Art\. 27/);
  assert.match(txt, /Art\. 28/);
  assert.match(txt, /30 dias/);
  assert.doesNotMatch(txt, /undefined/);
});

test('permuta: pergunta com Sim e Não, e só o Sim abre os campos, em todos os tipos', t => {
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    abrirEditando(p, id, 'financeiro');
    assert.ok(!tem(p, 'permuta_cidade'), tipo);
    p.clicar('.chip[data-f="permuta"][data-v="Sim"]');
    assert.ok(tem(p, 'permuta_cidade') && tem(p, 'permuta_valor'), tipo);
    p.clicar('.chip[data-f="permuta"][data-v="Não"]');
    assert.ok(!tem(p, 'permuta_cidade') && !tem(p, 'permuta_valor'), tipo);
  }
});

test('terrenos: termos do potencial, prestação ao lado do saldo e comissão em reais ao lado do bônus', t => {
  const p = abrirTipo(t, 'terrenos');
  const pot = [...p.V.campos('potencial', {})].map(f => f.id);
  assert.deepEqual([...pot.slice(-2)], ['termo_dono', 'termo_aprovacao']);
  const fin = p.V.campos('financeiro', { quitado: 'Não' }).map(f => f.id);
  assert.equal(fin.indexOf('prestacao'), fin.indexOf('saldo') + 1);
  assert.equal(fin.indexOf('comissao_valor'), fin.findIndex(x => /bonus/.test(x)) + 1);
});
