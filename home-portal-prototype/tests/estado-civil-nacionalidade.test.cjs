/* Fotógrafos + estado civil e nacionalidade nas oito roles + chave Pix legada (pedidos do Roberto, 18/12/2026):
   "Você atua como" em linha única com o formulário ao lado, termo do drone no fim, (X) dormitórios dinâmico,
   "Prefere receber os pedidos por" em linha única, estado civil e nacionalidade fora do cadastro básico em
   todas as roles e tipo_chave_pix antigo ignorado na máscara e na validação. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ROLES = [
  ['advogados', 'AdvogadosDados'],
  ['administradoras', 'AdministradorasDados'],
  ['correspondentes', 'CorrespondentesDados'],
  ['corretores', 'CorretoresDados'],
  ['fotografos', 'FotografosDados'],
  ['investidores', 'InvestidoresDados'],
  ['lideres', 'LideresDados'],
  ['locatarios', 'LocatariosDados']
];

function pagina(rel, armazenado = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
  for (const [chave, valor] of Object.entries(armazenado)) dom.window.localStorage.setItem(chave, valor);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}

const camposComEtapa = D =>
  D.etapas.flatMap((e, i) =>
    e.secoes.flatMap(s => s.campos.map(f => ({ f, etapa: i, slug: e.slug })))
  );

test('estado civil e nacionalidade obrigatórios fora do cadastro básico nas oito roles', () => {
  for (const [modulo, global] of ROLES) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    const D = w[global];
    assert.ok(D, global);
    const campos = camposComEtapa(D);
    for (const id of ['estado_civil', 'nacionalidade']) {
      const achado = campos.find(x => x.f.id === id);
      assert.ok(achado, modulo + ' · ' + id + ' existe');
      assert.notEqual(achado.slug, 'basico', modulo + ' · ' + id + ' fora do cadastro básico');
      assert.notEqual(achado.f.req, false, modulo + ' · ' + id + ' é obrigatório');
    }
    assert.match(campos.find(x => x.f.id === 'estado_civil').f.l, /Estado civil/, modulo);
    assert.match(campos.find(x => x.f.id === 'nacionalidade').f.l, /Nacionalidade/, modulo);
    assert.ok(
      campos.find(x => x.f.id === 'estado_civil').f.opcoes.includes('Casado(a)'),
      modulo + ' · opções de estado civil'
    );
    const nacionalidade = campos.find(x => x.f.id === 'nacionalidade');
    assert.deepEqual(
      [...nacionalidade.f.opcoes],
      ['Brasileira', 'Estrangeira'],
      modulo + ' · opções de nacionalidade'
    );
    assert.equal(nacionalidade.f.inline, true, modulo + ' · nacionalidade em linha única');
    assert.equal(nacionalidade.f.largura, '341px', modulo + ' · nacionalidade com largura fixa');
    assert.deepEqual([...nacionalidade.f.larguras], [1, 1], modulo + ' · duas colunas iguais na linha');
    const outra = campos.find(x => x.f.id === 'nacionalidade_outra');
    assert.ok(outra, modulo + ' · campo da nacionalidade estrangeira existe');
    assert.notEqual(outra.f.req, false, modulo + ' · campo da nacionalidade estrangeira é obrigatório');
    assert.equal(outra.f.largura, '341px', modulo + ' · campo da nacionalidade estrangeira com largura fixa');
    const visivel = v => w.LS.campos.visivel(outra.f, { nacionalidade: v });
    assert.equal(visivel('Brasileira'), false, modulo + ' · fechado para brasileira');
    assert.equal(visivel('Estrangeira'), true, modulo + ' · aberto para estrangeira');
    const secao = D.etapas[outra.etapa].secoes.find(s => s.campos.includes(outra.f));
    const visiveis = secao.campos.filter(f => w.LS.campos.visivel(f, { nacionalidade: 'Estrangeira' }));
    const linha = w.LS.campos.linhasSimNao(secao.campos, visiveis, { nacionalidade: 'Estrangeira' });
    const i = linha.findIndex(f => f.id === 'nacionalidade');
    assert.equal(linha[i].novaLinha, true, modulo + ' · pergunta abre a linha');
    assert.equal(linha[i + 1].id, 'nacionalidade_outra', modulo + ' · campo aberto na frente');
    assert.equal(linha[i + 1].novaLinha, false, modulo + ' · mesma linha');
  }
});

test('nacionalidade estrangeira exige o campo livre nas oito roles', () => {
  const validacoes = {
    advogados: 'ValidacaoAdvogados',
    administradoras: 'ValidacaoAdministradoras',
    correspondentes: 'ValidacaoCorrespondentes',
    corretores: 'ValidacaoCorretores',
    fotografos: 'ValidacaoFotografos',
    investidores: 'ValidacaoInvestidores',
    lideres: 'ValidacaoLideres',
    locatarios: 'ValidacaoLocatarios'
  };
  for (const [modulo, global] of ROLES) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    const D = w[global];
    const i = camposComEtapa(D).find(x => x.f.id === 'nacionalidade').etapa;
    const V = w[validacoes[modulo]];
    assert.ok(V, modulo + ' · validação carregada');
    assert.ok(V.etapa(i, { nacionalidade: 'Estrangeira' }, () => false).nacionalidade_outra, modulo + ' · sem o texto a etapa não fecha');
    assert.equal(V.etapa(i, { nacionalidade: 'Estrangeira', nacionalidade_outra: 'Argentina' }, () => false).nacionalidade_outra, undefined, modulo + ' · com o texto fecha');
    assert.equal(V.etapa(i, { nacionalidade: 'Brasileira' }, () => false).nacionalidade_outra, undefined, modulo + ' · brasileira não pede o texto');
  }
});

test('promoção Corretor → Líder reaproveita a nacionalidade estrangeira informada', () => {
  const w = pagina('app/dashboard/lideres/index.html');
  const corretor = w.ApiCorretores.lista().find(r => r.status === 'ativo' &&
    !w.ApiLideres.lista().some(lider => lider.corretor_origem_id === r.id));
  assert.ok(corretor, 'há corretor ativo elegível para promoção');
  w.ApiCorretores.atualizar(corretor.id, x => {
    x.d.nacionalidade = 'Estrangeira';
    x.d.nacionalidade_outra = 'Argentina';
  });
  const resultado = w.ApiLideres.acoes.promoverCorretor(corretor.id);
  assert.equal(resultado.ok, true, resultado.erro || 'promoção criada');
  assert.equal(w.ApiLideres.obter(resultado.id).d.nacionalidade_outra, 'Argentina');
});

test('Fotógrafos: "Você atua como" abre o CPF travado ou o CNPJ ao lado, na mesma linha', () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const D = w.FotografosDados;
  const C = w.LS.campos;
  const etapaEndereco = D.etapas[1];
  const campos = etapaEndereco.secoes[0].campos;
  const tipoPessoa = campos.find(f => f.id === 'tipo_pessoa');
  assert.equal(tipoPessoa.inline, true);
  assert.equal(tipoPessoa.span, 3, 'começa sozinho na linha');
  const cpfTravado = campos.find(f => f.id === 'cpf_pessoa_fisica');
  assert.equal(cpfTravado.travado, true);
  assert.equal(cpfTravado.resumo, false);
  assert.equal(cpfTravado.valorPadrao({ cpf_cnpj: '111.222.333-44' }), '111.222.333-44');
  assert.equal(C.visivel(cpfTravado, { tipo_pessoa: 'Pessoa física (CPF)' }), true);
  assert.equal(C.visivel(cpfTravado, { tipo_pessoa: 'Pessoa jurídica (CNPJ)' }), false);

  // Com CPF escolhido, o campo travado entra ao lado dos pills; com CNPJ, entra o campo do CNPJ.
  const visiveisPF = campos.filter(f => C.visivel(f, { tipo_pessoa: 'Pessoa física (CPF)', cpf_cnpj: '111.222.333-44' }));
  const linhaPF = C.linhasSimNao(campos, visiveisPF, { tipo_pessoa: 'Pessoa física (CPF)' });
  const iTipo = linhaPF.findIndex(f => f.id === 'tipo_pessoa');
  assert.equal(linhaPF[iTipo].novaLinha, true);
  assert.equal(linhaPF[iTipo].span, 2, 'pergunta fica com 2 colunas para os pills não empilharem');
  assert.equal(linhaPF[iTipo + 1].id, 'cpf_pessoa_fisica');
  assert.equal(linhaPF[iTipo + 1].novaLinha, false);
  assert.equal(linhaPF[iTipo + 1].span, 1);
  const visiveisPJ = campos.filter(f => C.visivel(f, { tipo_pessoa: 'Pessoa jurídica (CNPJ)' }));
  const linhaPJ = C.linhasSimNao(campos, visiveisPJ, { tipo_pessoa: 'Pessoa jurídica (CNPJ)' });
  const jTipo = linhaPJ.findIndex(f => f.id === 'tipo_pessoa');
  assert.equal(linhaPJ[jTipo].span, 2);
  assert.equal(linhaPJ[jTipo + 1].id, 'cnpj');
  assert.equal(linhaPJ[jTipo + 1].span, 1);

  // O campo travado mostra o CPF do cadastro básico.
  const htmlTravado = C.html(cpfTravado, { tipo_pessoa: 'Pessoa física (CPF)', cpf_cnpj: '111.222.333-44' }, {});
  assert.match(htmlTravado, /inp-trav/);
  assert.match(htmlTravado, /111\.222\.333-44/);
});

test('Fotógrafos: termo do drone no fim, pedidos por em linha única e (X) dinâmico nos preços', () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const D = w.FotografosDados;
  const campos = camposComEtapa(D);
  const drone = campos.find(x => x.f.id === 'aceite_drone');
  assert.equal(drone.slug, 'contrato', 'o termo de voos com drone fica na etapa final');
  assert.equal(drone.etapa, D.CONTRATO_I);
  assert.ok(!campos.some(x => x.f.id === 'aceite_drone' && x.slug === 'habilidades'));
  assert.match(drone.f.opcoes[0], /Termo de Responsabilidade para Voos com Drone/);
  const canal = campos.find(x => x.f.id === 'canal_pedidos');
  assert.equal(canal.f.span, 3, '"Prefere receber os pedidos por" em linha única');

  const campoPrecos = campos.find(x => x.f.id === 'precos_categorias').f;
  const render = tipo =>
    w.LS.campos.tipos['precos-fot'].html(campoPrecos, {
      servicos: ['Fotografia'],
      precos_categorias: [{ tipo: 'dx', quartos: tipo, fotos: 'R$ 900,00' }]
    }, {});
  assert.match(render(''), /Imóvel com \(X\) dormitórios/, 'sem escolha, mantém o (X)');
  assert.match(render('5'), /Imóvel com 5 dormitórios/, 'escolhida a quantidade, o título muda');
  assert.doesNotMatch(render('5'), /Imóvel com \(X\) dormitórios/);
});

test('Fotógrafos: estado civil e nacionalidade são exigidos na etapa de dados pessoais', () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const d = JSON.parse(JSON.stringify(w.ApiFotografos.obter('FOT-0001').d));
  assert.equal(w.ValidacaoFotografos.etapa(1, d, () => false).estado_civil, undefined);
  delete d.estado_civil;
  delete d.nacionalidade;
  const erros = w.ValidacaoFotografos.etapa(1, d, () => false);
  assert.ok(erros.estado_civil, 'sem estado civil a etapa não fecha');
  assert.ok(erros.nacionalidade, 'sem nacionalidade a etapa não fecha');
});

test('chave Pix legada (tipo_chave_pix) não trava máscara nem validação em Correspondentes e Fotógrafos', () => {
  const wCor = pagina('app/dashboard/correspondentes/index.html');
  const seedCor = wCor.ApiCorrespondentes.lista()[0].d;
  const dCor = { ...seedCor, tipo_chave_pix: 'CPF', chave_pix: 'fulano@example.invalid' };
  assert.equal(wCor.ValidacaoCorrespondentes.mascaraPix(dCor), '');
  const etapaCor = wCor.CorrespondentesDados.etapas.findIndex(e => e.slug === 'banco-e-pix');
  assert.equal(wCor.ValidacaoCorrespondentes.etapa(etapaCor, dCor, () => false).chave_pix, undefined);
  const dCor2 = { ...seedCor, tipo_chave_pix: 'E-mail', chave_pix: wCor.LS.cpfTeste(987650123) };
  assert.equal(wCor.ValidacaoCorrespondentes.etapa(etapaCor, dCor2, () => false).chave_pix, undefined);

  const wFot = pagina('app/dashboard/fotografos/index.html');
  const seedFot = wFot.ApiFotografos.obter('FOT-0001').d;
  const dFot = { ...seedFot, tipo_chave_pix: 'E-mail', chave_pix: seedFot.cpf_cnpj };
  assert.equal(wFot.ValidacaoFotografos.etapa(2, dFot, () => false).chave_pix, undefined);
  const dFot2 = { ...seedFot, tipo_chave_pix: 'Telefone', chave_pix: 'fulano@example.invalid' };
  assert.equal(wFot.ValidacaoFotografos.etapa(2, dFot2, () => false).chave_pix, undefined);
});

test('kit: pergunta marcada com inline abre o condicional ao lado; Sim/Não continua igual', () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const C = w.LS.campos;
  const bool = { id: 'x_bool', l: 'Pergunta', tipo: 'bool' };
  const condBool = { id: 'y_bool', l: 'Detalhe', tipo: 'texto', se: d => d.x_bool === 'Sim' };
  const linhaBool = C.linhasSimNao([bool, condBool], [bool, condBool], { x_bool: 'Sim' });
  assert.equal(linhaBool[0].novaLinha, true);
  assert.equal(linhaBool[0].span, 1);
  assert.equal(linhaBool[1].span, 2);
  const chips = { id: 'x_chips', l: 'Escolha', tipo: 'chips', opcoes: ['Letra A', 'Letra B'] };
  const condChips = { id: 'y_chips', l: 'Detalhe', tipo: 'texto', se: d => d.x_chips === 'Letra B' };
  const linhaChips = C.linhasSimNao([chips, condChips], [chips, condChips], { x_chips: 'Letra B' });
  assert.equal(linhaChips[0], chips, 'sem inline e sem ser Sim/Não, a múltipla escolha não muda');
  const chipsInline = { ...chips, inline: true };
  const linhaInline = C.linhasSimNao([chipsInline, condChips], [chipsInline, condChips], { x_chips: 'Letra B' });
  assert.equal(linhaInline[0].novaLinha, true);
  assert.equal(linhaInline[1].id, 'y_chips');
  assert.equal(linhaInline[1].novaLinha, false);
  // larguras personalizadas: a pergunta larga fica com mais colunas e o campo aberto com menos.
  const chipsLarga = { ...chips, inline: true, larguras: [2, 1] };
  const linhaLarga = C.linhasSimNao([chipsLarga, condChips], [chipsLarga, condChips], { x_chips: 'Letra B' });
  assert.equal(linhaLarga[0].span, 2);
  assert.equal(linhaLarga[1].span, 1);
});

test('Fotógrafos: Preencher com "Indicado pelo corretor" não quebra no select de opções dinâmicas', async () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const tick = () => new Promise(resolve => setTimeout(resolve, 20));
  await w.LS.render();
  await tick();
  w.document.querySelector('[data-act="bv-criar"]')?.click();
  await tick();
  await w.LS.app.preencher();
  w.document.querySelector('[data-act="aceitar-convite"]')?.click();
  await tick();
  await tick();
  const chip = w.document.querySelector('[data-act="chip"][data-f="origem_cadastro"][data-v="Indicado pelo corretor"]');
  assert.ok(chip, 'chip da origem visível no básico');
  chip.click();
  await new Promise(resolve => setTimeout(resolve, 30));
  await w.LS.app.preencher();
  const campo = w.document.querySelector('[data-f="corretor_indicacao"]');
  assert.ok(campo, 'select do corretor que indicou aparece e foi preenchido sem TypeError');
  assert.ok(!campo.textContent.includes('Selecione'), 'select ficou com a primeira opção do corretor que indicou');
});
