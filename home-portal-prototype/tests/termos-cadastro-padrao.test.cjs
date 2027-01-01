/* Termos de Aceite · padrão visual único e catálogo oficial (8 cadastros <-> app/adm/termos).
   Dados fictícios (@example.invalid). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const CADASTROS = ['advogados', 'correspondentes', 'fotografos', 'investidores', 'locatarios', 'lideres', 'corretores', 'administradoras', 'escreventes', 'despachantes'];
const espera = () => new Promise(resolve => setTimeout(resolve, 40));

function pagina(rel, armazenado = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  for (const [chave, valor] of Object.entries(armazenado)) dom.window.localStorage.setItem(chave, valor);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    const origem = new URL(s[1], 'http://localhost/' + rel).href;
    Object.defineProperty(dom.window.document, 'currentScript', { configurable: true, value: { src: origem } });
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}

function bancoAdmin(armazenado = {}) {
  const w = new JSDOM('<!doctype html><body><div id="modal" hidden></div><div id="toast"></div></body>', {
    url: 'http://localhost/',
    runScripts: 'outside-only'
  }).window;
  w.scrollTo = () => {};
  for (const [chave, valor] of Object.entries(armazenado)) w.localStorage.setItem(chave, valor);
  const base = 'const agoraTxt = () => "19/12/2026 10:00"; const hojeTxt = () => "19/12/2026"; const toast = () => {};\n';
  const codigo = ['lib/termos-cadastros.js', 'app/adm/termos/js/1-dados.js', 'app/adm/termos/js/3-armazenamento.js'].map(ler).join('\n');
  w.eval(base + codigo + '\nwindow.__DB = DB; window.__carregar = carregarDB;');
  return w;
}

test('catálogo-base cobre os 54 termos dos 10 cadastros, de Compradores e de Colaboradores, com códigos únicos e versão 1', () => {
  const w = bancoAdmin();
  const base = w.TERMOS_CADASTROS;
  assert.equal(base.length, 54); // em 01/01/2027 saiu a autorização de oportunidades de Locatários
  // Compradores (job v11, 20/12/2026): LGPD e Declaração do perfil financeiro.
  assert.deepEqual([...new Set(base.map(t => t.origem.split(':')[1]))].sort(), [...CADASTROS, 'compradores', 'colaboradores'].sort());
  assert.equal(new Set(base.map(t => t.origem)).size, 54);
  assert.equal(new Set(base.map(t => t.codigo)).size, 54);
  for (const t of base) {
    assert.match(t.codigo, /^\d{4}$/);
    assert.ok(t.titulo && t.conteudo.trim().length > 20, t.origem);
  }
  const db = w.__DB;
  assert.equal(Object.keys(db.termos).length, 58, '4 exemplos + 54 termos dos cadastros');
  for (const item of base) {
    const registros = Object.values(db.termos).filter(t => t.origem === item.origem);
    assert.equal(registros.length, 1, 'um registro por origem: ' + item.origem);
    const r = registros[0];
    assert.equal(r.cod, item.codigo);
    assert.equal(r.versoes.length, 1);
    assert.equal(r.versoes[0].versao, 1);
    assert.equal(r.versoes[0].dados.titulo, item.titulo);
    assert.equal(r.versoes[0].dados.conteudo, item.conteudo);
    assert.equal(r.versoes[0].dados.modulo, 'Cadastros');
  }
});

test('banco existente do Controle de Termos ganha os termos faltantes sem sobrescrever o texto oficial nem duplicar código', () => {
  const base = bancoAdmin().TERMOS_CADASTROS;
  const antigo = {
    termos: {
      '0001': { cod: '0001', data_cadastro: '04/11/2026', versoes: [{ versao: 1, dados: { titulo: 'Exemplo', conteudo: 'Exemplo' } }], eventos: [] },
      '0005': { cod: '0005', origem: 'cadastro:advogados:lgpd', data_cadastro: '01/12/2026',
        versoes: [{ versao: 2, dados: { modulo: 'Cadastros', titulo: 'Texto oficial editado', conteudo: 'TEXTO OFICIAL DO GESTOR' } }], eventos: [] },
      '0006': { cod: '0006', origem: 'cadastro:manual:x', data_cadastro: '01/12/2026',
        versoes: [{ versao: 1, dados: { modulo: 'Cadastros', titulo: 'Manual', conteudo: 'Manual' } }], eventos: [] }
    }
  };
  const w = bancoAdmin({ lovesale_previa_termos_dados_v1: JSON.stringify(antigo) });
  const db = w.__DB;
  const editado = db.termos['0005'];
  assert.equal(editado.versoes.at(-1).dados.conteudo, 'TEXTO OFICIAL DO GESTOR', 'o que já estava no Controle de Termos prevalece');
  assert.equal(editado.versoes.length, 1, 'versão existente preservada');
  assert.equal(db.termos['0006'].origem, 'cadastro:manual:x', 'registro manual preservado');
  const origens = Object.values(db.termos).map(t => t.origem).filter(Boolean);
  assert.equal(origens.length, new Set(origens).size, 'sem origens duplicadas');
  const codigos = Object.keys(db.termos);
  assert.equal(codigos.length, new Set(codigos).size, 'sem códigos duplicados');
  for (const item of base) {
    if (item.origem === 'cadastro:advogados:lgpd') continue;
    const achado = Object.values(db.termos).find(t => t.origem === item.origem);
    assert.ok(achado, 'faltante catalogado: ' + item.origem);
    assert.equal(achado.versoes[0].dados.conteudo, item.conteudo);
  }
  const parceria = Object.values(db.termos).find(t => t.origem === 'cadastro:advogados:parceria');
  assert.notEqual(parceria.cod, '0006', 'código em conflito é renumerado');
});

test('termo que entrou com número qualquer vai para o código oficial; o criado à mão não muda', () => {
  const termo = (cod, origem, titulo) => ({ cod, ...(origem ? { origem } : {}), data_cadastro: '01/12/2026', versoes: [{ versao: 1, dados: { modulo: 'Cadastros', titulo, destinatarios: ['ADM interna'], conteudo: 'TEXTO ' + titulo } }], eventos: [] });
  const w0 = bancoAdmin();
  const oficial = o => w0.TERMOS_CADASTROS.find(t => t.origem === o).codigo;
  const spcAdv = 'cadastro:advogados:spc', spcCor = 'cadastro:corretores:spc', spcCmp = 'cadastro:compradores:spc';
  // Advogados e Corretores trocados de lugar; Compradores com título errado e o código oficial dele ocupado por um termo manual.
  const termos = {
    [oficial(spcCor)]: termo(oficial(spcCor), spcAdv, 'A'),
    [oficial(spcAdv)]: termo(oficial(spcAdv), spcCor, 'B'),
    '0090': termo('0090', spcCmp, 'compradores · SPC'),
    [oficial(spcCmp)]: termo(oficial(spcCmp), '', 'Feito à mão')
  };
  const msgs = { msgs: { '0001': { versoes: [{ dados: { termo: { sim: true, id: oficial(spcCor) } } }] } } };
  const w = bancoAdmin({ lovesale_previa_termos_dados_v1: JSON.stringify({ termos }), lovesale_previa_msgadm_dados_v1: JSON.stringify(msgs) });
  const db = w.__DB.termos;
  assert.equal(db[oficial(spcAdv)].versoes[0].dados.conteudo, 'TEXTO A');
  assert.equal(db[oficial(spcCor)].versoes[0].dados.conteudo, 'TEXTO B');
  assert.equal(db[oficial(spcCmp)].versoes[0].dados.titulo, 'Feito à mão');
  assert.equal(db['0090'].versoes[0].dados.titulo, 'Compradores · Autorização de consulta ao SPC e à Serasa');
  assert.ok(Object.entries(db).every(([k, t]) => k === t.cod && /^\d{4}$/.test(k) && k !== '0000'));
  assert.equal(JSON.parse(w.localStorage.getItem('lovesale_previa_msgadm_dados_v1')).msgs['0001'].versoes[0].dados.termo.id, oficial(spcAdv));
});

test('todo termo que os cadastros mandam para a ADM já tem código fixo no catálogo-base', async () => {
  const origens = new Set(bancoAdmin().TERMOS_CADASTROS.map(t => t.origem));
  for (const m of [...CADASTROS, 'compradores']) {
    const w = pagina('app/dashboard/' + m + '/index.html');
    await espera();
    for (const t of JSON.parse(w.localStorage.getItem('lovesale_termos_entrada_v1') || '[]')) assert.ok(origens.has(t.origem), 'sem código fixo: ' + t.origem);
    w.close();
  }
});

test('VER TERMO dos 8 cadastros abre o cartão padrão com Att acima da logo e rodapé do Controle de Termos', async () => {
  for (const modulo of CADASTROS) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    await espera();
    const base = w.TERMOS_CADASTROS.filter(t => t.origem.startsWith('cadastro:' + modulo + ':'));
    assert.equal(base.length > 0, true, modulo);
    for (const item of base) {
      const chave = item.origem.split(':')[2];
      w.document.body.insertAdjacentHTML('beforeend', '<div id="t-termo">' + w.LS.termos.rotulo('Li e aceito', modulo, chave, { act: 'ver-termo', v: chave }) + '</div>');
      const origem = w.document.querySelector('#t-termo [data-termo]');
      origem.focus();
      origem.click();
      const card = w.document.querySelector('#modal .v4-card');
      assert.ok(card, modulo + ':' + chave + ' abre o cartão');
      assert.equal(w.document.querySelector('#modal .mcaixa'), null, modulo + ':' + chave + ' sem janela externa');
      assert.equal(w.document.querySelector('#modal .mhead'), null, modulo + ':' + chave + ' sem cabeçalho duplicado');
      assert.equal(w.document.querySelector('#modal .mpe'), null, modulo + ':' + chave + ' sem rodapé externo');
      assert.ok(card.querySelector('.v4-x[data-act="mfechar"]'), modulo + ':' + chave + ' botão fechar integrado no cartão');
      const classes = [...card.children].map(e => e.className);
      assert.deepEqual(classes.slice(0, 5), ['v4-tit', 'v4-sep', 'v4-corpo', 'v4-att', 'v4-logo'], modulo + ':' + chave);
      assert.equal(card.querySelector('.v4-tit').textContent, item.titulo);
      assert.equal(card.querySelector('.v4-att').textContent, 'Att: Equipe Love Sale');
      assert.equal(card.querySelector('.v4-pe span:first-child').textContent, 'CONTROLE DE TERMOS');
      assert.equal(card.querySelector('.v4-pe span:last-child').textContent, 'COD ' + item.codigo + ' · V1');
      assert.equal(card.querySelector('.v4-protocolo'), null, 'sem protocolo não mostra linha abaixo da logo');
      assert.ok(card.querySelector('.v4-logo img'), 'logo no cartão');
      assert.ok(card.querySelector('.v4-corpo').textContent.trim().length > 20, modulo + ':' + chave + ' corpo do termo');
      const fechar = card.querySelector('.v4-x');
      assert.equal(w.document.activeElement, fechar, 'foco inicial no botão fechar');
      fechar.click();
      assert.equal(w.document.activeElement, origem, 'fechar restaura o foco de origem');
      w.document.getElementById('t-termo').remove();
    }
    w.close();
  }
});

test('texto oficial editado no Controle de Termos prevalece no VER TERMO, com código/versão do catálogo e protocolo opcional', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  await espera();
  const original = JSON.parse(JSON.stringify(w.TERMOS_CADASTROS.find(t => t.origem === 'cadastro:advogados:parceria')));
  const banco = {
    termos: {
      '0777': {
        cod: '0777',
        origem: 'cadastro:advogados:parceria',
        versao: 2,
        versoes: [{ versao: 2, dados: { modulo: 'Cadastros', titulo: 'Parceria oficial editada', conteudo: 'TEXTO OFICIAL DO GESTOR\n**Cláusula** especial.', protocolo: 'CADASTRO ENVIADO · Protocolo ADV-0127' } }],
        eventos: []
      }
    }
  };
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(banco));
  w.document.body.insertAdjacentHTML('beforeend', '<div id="t-oficial">' + w.LS.termos.rotulo('Li', 'advogados', 'parceria', { act: 'ver-termo' }) + '</div>');
  w.document.querySelector('#t-oficial [data-termo]').click();
  const card = w.document.querySelector('#modal .v4-card');
  assert.ok(card);
  assert.equal(w.document.querySelector('#modal .mcaixa'), null, 'sem janela externa');
  assert.equal(card.querySelector('.v4-tit').textContent, 'Parceria oficial editada');
  assert.match(card.querySelector('.v4-corpo').textContent, /TEXTO OFICIAL DO GESTOR/);
  assert.ok(card.querySelector('.v4-corpo b'), 'negrito do Controle de Termos');
  assert.equal(card.querySelector('.v4-pe span:last-child').textContent, 'COD 0777 · V2');
  const ordem = [...card.children].map(e => e.className);
  assert.ok(ordem.indexOf('v4-att') < ordem.indexOf('v4-logo'));
  assert.ok(ordem.indexOf('v4-logo') < ordem.indexOf('v4-protocolo'));
  assert.equal(card.querySelector('.v4-protocolo').textContent, 'CADASTRO ENVIADO · Protocolo ADV-0127');
  assert.ok(original.origem, 'origem conferida');
  w.close();
});

test('ordem de abertura não muda códigos: catálogo-base vem antes da fila dos cadastros', async () => {
  for (const modulo of ['correspondentes', 'investidores', 'fotografos', 'administradoras']) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    await espera();
    const fila = JSON.parse(w.localStorage.getItem('lovesale_termos_entrada_v1') || '[]');
    const meus = fila.filter(t => t.origem && t.origem.startsWith('cadastro:' + modulo + ':'));
    const base = w.TERMOS_CADASTROS.filter(t => t.origem.startsWith('cadastro:' + modulo + ':'));
    assert.ok(meus.length > 0, modulo);
    assert.ok(base.length > 0, modulo);
    const adm = bancoAdmin({ lovesale_termos_entrada_v1: JSON.stringify(meus) });
    const db = adm.__DB;
    for (const item of base) {
      const registros = Object.values(db.termos).filter(t => t.origem === item.origem);
      assert.equal(registros.length, 1, modulo + ' sem duplicar ' + item.origem);
      assert.equal(registros[0].cod, item.codigo, modulo + ' código estável ' + item.origem);
      assert.equal(registros[0].versoes[0].dados.conteudo, item.conteudo, modulo + ' texto oficial ' + item.origem);
    }
    const origens = Object.values(db.termos).map(t => t.origem).filter(Boolean);
    assert.equal(origens.length, new Set(origens).size, modulo + ' origens únicas');
    w.close();
    adm.close();
  }
});

test('termo manual sem origem, com mesmo título e destinatário, é reaproveitado sem duplicar', () => {
  const baseItem = bancoAdmin().TERMOS_CADASTROS.find(t => t.origem === 'cadastro:advogados:lgpd');
  const manual = {
    cod: '0005',
    data_cadastro: '01/12/2026',
    versoes: [
      { versao: 1, em: '01/12/2026 09:00', por: 'Armando', motivo: 'Criação', dados: { modulo: 'Cadastros', titulo: baseItem.titulo, feito_por: 'Equipe Love Sale', destinatarios: ['Advogado'], conteudo: 'Texto antigo.' } },
      { versao: 3, em: '10/12/2026 11:00', por: 'Armando', motivo: 'Edição', dados: { modulo: 'Cadastros', titulo: baseItem.titulo, feito_por: 'Equipe Love Sale', destinatarios: ['Advogado'], conteudo: 'POLÍTICA OFICIAL DO GESTOR' } }
    ],
    eventos: []
  };
  const w = bancoAdmin({ lovesale_previa_termos_dados_v1: JSON.stringify({ termos: { '0005': manual } }) });
  const db = w.__DB;
  const achados = Object.values(db.termos).filter(t => t.origem === 'cadastro:advogados:lgpd');
  assert.equal(achados.length, 1, 'não criou segunda entrada');
  assert.equal(achados[0].cod, '0005', 'código oficial já salvo preservado');
  assert.equal(achados[0].versoes.at(-1).versao, 3);
  assert.equal(achados[0].versoes.at(-1).dados.conteudo, 'POLÍTICA OFICIAL DO GESTOR');
  assert.equal(Object.values(db.termos).filter(t => t.origem === baseItem.origem).length, 1);
  const user = pagina('app/dashboard/advogados/index.html', { lovesale_previa_termos_dados_v1: JSON.stringify(db) });
  user.document.body.insertAdjacentHTML('beforeend', '<div id="t-legado">' + user.LS.termos.rotulo('Li', 'advogados', 'lgpd') + '</div>');
  user.document.querySelector('#t-legado [data-termo]').click();
  const card = user.document.querySelector('#modal .v4-card');
  assert.ok(card);
  assert.match(card.querySelector('.v4-corpo').textContent, /POLÍTICA OFICIAL DO GESTOR/);
  assert.equal(card.querySelector('.v4-pe span:last-child').textContent, 'COD 0005 · V3');
  w.close();
  user.close();
});

test('Fotógrafos: contrato oficial parametrizado, com código/versão do catálogo e texto preservado no aceite', async () => {
  const d = {
    email: 'fotografa@example.invalid',
    nome_completo: 'Fotógrafa de Teste',
    tipo_pessoa: 'Pessoa física (CPF)',
    cpf_cnpj: '987.650.000-72',
    logradouro: 'Rua de Exemplo',
    numero: '100',
    bairro: 'Centro',
    cidade: 'Santos',
    estado: 'SP',
    cep: '11000-000',
    servicos: ['Fotografia'],
    prazo_entrega_dias: '3 dias úteis',
    precos_categorias: [
      { tipo: 'kit', fotos: 'R$ 250,00' },
      { tipo: 'd1', fotos: 'R$ 350,00' },
      { tipo: 'd2', fotos: 'R$ 450,00' },
      { tipo: 'd3', fotos: 'R$ 550,00' }
    ]
  };
  const w = pagina('app/dashboard/fotografos/index.html', {
    'ls-fotografos-v1:rascunho': JSON.stringify({ d, etapa: 6, erros: {}, voltaResumo: false, basico: true })
  });
  await espera();
  const K = w.FotografosContrato;
  const textoV1 = K.textoOficial(d);
  assert.equal(typeof textoV1, 'string');
  assert.match(textoV1, /Fotógrafa de Teste/);
  assert.match(textoV1, /987\.650\.000-72/);
  assert.match(textoV1, /Rua de Exemplo, 100/);
  assert.match(textoV1, /R\$ 250,00/);
  assert.doesNotMatch(textoV1, /Não informado/);
  assert.equal(textoV1.split('\n\n').length, K.clausulas(d).length, 'mantém os blocos do texto oficial');
  const refV1 = K.referenciaOficial();
  assert.deepEqual({ codigo: refV1.codigo, versao: refV1.versao, rotulo: refV1.rotulo }, { codigo: '0013', versao: 1, rotulo: 'COD 0013 · V1' });
  w.document.body.insertAdjacentHTML('beforeend', '<div id="t-contrato">' + w.LS.termos.rotulo('Li', 'fotografos', 'contrato', { act: 'ver-termo', v: 'contrato' }) + '</div>');
  w.document.querySelector('#t-contrato [data-termo]').click();
  const card = w.document.querySelector('#modal .v4-card');
  assert.ok(card);
  const texto = card.querySelector('.v4-corpo').textContent;
  assert.match(texto, /Fotógrafa de Teste/);
  assert.match(texto, /987\.650\.000-72/);
  assert.match(texto, /Rua de Exemplo, 100/);
  assert.match(texto, /R\$ 250,00/);
  assert.doesNotMatch(texto, /Não informado/);
  assert.equal(card.querySelector('.v4-pe span:last-child').textContent, 'COD 0013 · V1');
  w.LS.fecharModal();
  const baseContrato = w.TERMOS_CADASTROS.find(t => t.origem === 'cadastro:fotografos:contrato');
  const oficial = {
    cod: '0013',
    origem: 'cadastro:fotografos:contrato',
    versoes: [{ versao: 1, dados: { modulo: 'Cadastros', titulo: baseContrato.titulo, destinatarios: ['Fotógrafo'], conteudo: baseContrato.conteudo } }],
    eventos: []
  };
  const banco = { termos: { '0013': oficial } };
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(banco));
  const aceito = { ...d };
  K.registrarAceite(aceito);
  assert.equal(aceito.contrato_versao, 'COD 0013 · V1');
  assert.equal(aceito.contrato_texto, textoV1);
  assert.equal(aceito.contrato_aceite.usuario, d.email);
  assert.equal(aceito.contrato_aceite.codigo, '0013');
  assert.equal(aceito.contrato_aceite.versao, 'COD 0013 · V1');
  assert.ok(aceito.contrato_em);
  assert.equal(K.atual(aceito), true);
  const legado = { ...d, contrato_em: '19/12/2026 10:00', contrato_versao: '1.0', contrato_texto: K.clausulas(d, '1.0') };
  assert.equal(K.atual(legado, true), true, 'aceite legado 1.0 continua válido');
  const textoEditado =
    'CONTRATO OFICIAL EDITADO\n\n6.1 Partes:\nContrato do gestor para [fotografo_nome].\nCPF: [fotografo_documento]\n\n\nCláusula final?';
  oficial.versoes.push({
    versao: 2,
    dados: { ...oficial.versoes[0].dados, conteudo: textoEditado }
  });
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(banco));
  assert.equal(K.atual(aceito), false, 'edição no Controle de Termos exige novo aceite');
  const textoEsperadoV2 =
    'CONTRATO OFICIAL EDITADO\n\n6.1 Partes:\nContrato do gestor para Fotógrafa de Teste.\nCPF: CPF 987.650.000-72\n\n\nCláusula final?';
  const textoV2 = K.textoOficial(d);
  assert.equal(textoV2, textoEsperadoV2, 'texto interpolado preserva quebras de linha e pontuação originais');
  const refV2 = K.referenciaOficial();
  assert.deepEqual({ codigo: refV2.codigo, versao: refV2.versao, rotulo: refV2.rotulo }, { codigo: '0013', versao: 2, rotulo: 'COD 0013 · V2' });
  K.abrir({ d, cl: textoV2, versao: refV2.rotulo, paraAceite: true, aoAceitar: () => {} });
  const modal = w.document.querySelector('#modal .contrato-fot-modal');
  assert.ok(modal);
  const cabecalho = modal.querySelector('.contrato-fot-papel header small').textContent;
  assert.equal(cabecalho, 'COD 0013 · V2 · Fotógrafo parceiro');
  assert.doesNotMatch(cabecalho, /Versão 1\.1/);
  const papelHtml = modal.querySelector('.contrato-fot-papel').innerHTML;
  assert.ok(papelHtml.includes('<p>CONTRATO OFICIAL EDITADO</p>'));
  assert.ok(papelHtml.includes('<p>6.1 Partes:<br>Contrato do gestor para Fotógrafa de Teste.<br>CPF: CPF 987.650.000-72</p>'));
  assert.ok(papelHtml.includes('</p><br><p>Cláusula final?</p>'));
  assert.ok(!papelHtml.includes('Partes:.'));
  w.LS.fecharModal();
  const aceitoV2 = { ...d };
  K.registrarAceite(aceitoV2, { texto: textoV2, referencia: refV2 });
  assert.equal(aceitoV2.contrato_versao, 'COD 0013 · V2');
  assert.equal(aceitoV2.contrato_texto, textoEsperadoV2);
  assert.equal(aceitoV2.contrato_aceite.codigo, '0013');
  assert.equal(aceitoV2.contrato_aceite.versao, 'COD 0013 · V2');
  assert.equal(K.atual(aceitoV2), true);
  K.abrir({ d: aceitoV2, cl: aceitoV2.contrato_texto });
  assert.equal(w.document.querySelector('#modal .contrato-fot-papel header small').textContent, 'COD 0013 · V2 · Fotógrafo parceiro');
  assert.ok(w.document.querySelector('#modal .contrato-fot-papel').innerHTML.includes('<p>6.1 Partes:<br>Contrato do gestor para Fotógrafa de Teste.<br>CPF: CPF 987.650.000-72</p>'));
  w.LS.fecharModal();
  oficial.versoes.push({ versao: 3, dados: { ...oficial.versoes[0].dados, conteudo: 'CONTRATO V3' } });
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(banco));
  assert.equal(K.atual(aceitoV2), false, 'nova versão do catálogo invalida o aceite anterior');
  w.close();
});

test('contrato antigo de Fotógrafos no catálogo (automático, sem marcadores) é atualizado para o modelo parametrizado', () => {
  const base = bancoAdmin().TERMOS_CADASTROS.find(t => t.origem === 'cadastro:fotografos:contrato');
  const antigo = {
    termos: {
      '0009': {
        cod: '0009',
        origem: 'cadastro:fotografos:contrato',
        data_cadastro: '16/12/2026',
        versoes: [{ versao: 1, em: '16/12/2026 10:00', por: 'Cadastros (catalogado)', motivo: 'Catalogado do cadastro de pessoas', dados: { modulo: 'Cadastros', titulo: base.titulo, feito_por: 'Equipe Love Sale', destinatarios: ['Fotógrafo'], conteudo: '6.1 Partes\nREDE LOVE SALE... fotógrafo Não informado.' } }],
        eventos: []
      },
      '0010': {
        cod: '0010',
        origem: 'cadastro:fotografos:contrato',
        data_cadastro: '16/12/2026',
        versoes: [{ versao: 2, em: '17/12/2026 10:00', por: 'Armando', motivo: 'Edição', dados: { modulo: 'Cadastros', titulo: base.titulo, feito_por: 'Equipe Love Sale', destinatarios: ['Fotógrafo'], conteudo: 'CONTRATO EDITADO PELO GESTOR' } }],
        eventos: []
      }
    }
  };
  // Só o primeiro registro tem a origem; o teste valida a atualização do automático e a preservação do editado.
  delete antigo.termos['0010'].origem;
  const w = bancoAdmin({ lovesale_previa_termos_dados_v1: JSON.stringify(antigo) });
  const db = w.__DB;
  const migrado = db.termos[base.codigo]; // também passou para o código oficial
  assert.equal(migrado.cod, base.codigo);
  assert.match(migrado.versoes[0].dados.conteudo, /\[fotografo_nome\]/);
  assert.equal(migrado.versoes[0].dados.conteudo, base.conteudo);
  const editado = Object.values(db.termos).find(t => t.versoes.at(-1).dados.conteudo === 'CONTRATO EDITADO PELO GESTOR');
  assert.ok(editado, 'registro editado pelo gestor não é sobrescrito');
  assert.equal(editado.versoes.length, 1);
  w.close();
});

test('Administradoras usa o texto oficial do Controle de Termos no campo e na ficha', () => {
  const banco = {
    termos: {
      '0888': {
        cod: '0888',
        origem: 'cadastro:administradoras:final',
        versoes: [{ versao: 2, dados: { modulo: 'Cadastros', titulo: 'Declaração oficial', conteudo: 'Declaro pela [razao_social], CNPJ [cnpj], texto oficial do gestor.' } }],
        eventos: []
      }
    }
  };
  const w = pagina('app/dashboard/administradoras/index.html', { lovesale_previa_termos_dados_v1: JSON.stringify(banco) });
  assert.equal(
    w.AdministradorasCampos.textoTermo({ razao_social: 'Empresa Fictícia Ltda', cnpj: '12.345.678/0001-00' }),
    'Declaro pela Empresa Fictícia Ltda, CNPJ 12.345.678/0001-00, texto oficial do gestor.'
  );
  w.close();
});

test('prévia do Controle de Termos e mensagens padrão: sem Att, logo após o corpo e protocolo abaixo da logo', async () => {
  assert.equal(ler('app/dashboard/advogados/index.html').includes('lib/termos-cadastros.js'), true);
  assert.equal(ler('dashboard-adm/index.html').includes('lib/termos-cadastros.js'), true);
  assert.equal(ler('app/adm/termos/index.html').includes('lib/termos-cadastros.js'), true);
  const dom = new JSDOM('<!doctype html><body><div id="modal" hidden></div><div id="toast"></div></body>', {
    url: 'http://localhost/app/adm/termos/index.html',
    runScripts: 'outside-only'
  });
  const w = dom.window;
  Object.defineProperty(w.document, 'currentScript', {
    configurable: true,
    value: { src: 'http://localhost/app/adm/termos/js/2-base.js' }
  });
  const codigo = [
    'lib/termos-cadastros.js',
    'app/adm/termos/js/1-dados.js',
    'app/adm/termos/js/2-base.js',
    'app/adm/termos/js/3-armazenamento.js',
    'app/adm/termos/js/4-previa.js'
  ].map(ler).join('\n');
  w.eval(codigo + '\nwindow.__previa = previaTermo;');
  const html = w.__previa({ titulo: 'Termo de teste', modulo: 'Cadastros', destinatarios: ['Advogado'], conteudo: 'Linha 1\n\n**Linha 2**' }, '0031', 1);
  const caixa = w.document.createElement('div');
  caixa.innerHTML = html;
  const card = caixa.querySelector('.v4-card');
  assert.ok(card);
  const ordem = [...card.children].map(e => e.className);
  // 21/12/2026: sem a assinatura padrão "Att: Equipe Love Sale" na prévia do Controle de Termos; a logo vem logo após o corpo.
  assert.equal(ordem.indexOf('v4-corpo') + 1, ordem.indexOf('v4-logo'));
  assert.equal(card.querySelector('.v4-att'), null);
  assert.doesNotMatch(card.textContent, /Att: Equipe Love Sale/);
  assert.equal(card.querySelector('.v4-protocolo'), null);
  assert.equal(card.querySelector('.v4-pe span:first-child').textContent, 'CONTROLE DE TERMOS');
  assert.equal(card.querySelector('.v4-pe span:last-child').textContent, 'COD 0031 · V1');
  const comProtocolo = w.document.createElement('div');
  comProtocolo.innerHTML = w.__previa({ titulo: 'Termo com protocolo', modulo: 'Cadastros', conteudo: 'Linha', protocolo: 'CADASTRO ENVIADO · Protocolo ADV-0127' }, '0032', 1);
  const c2 = comProtocolo.querySelector('.v4-card');
  const ordem2 = [...c2.children].map(e => e.className);
  assert.ok(ordem2.indexOf('v4-logo') < ordem2.indexOf('v4-protocolo'));
  assert.equal(c2.querySelector('.v4-protocolo').textContent, 'CADASTRO ENVIADO · Protocolo ADV-0127');
  w.close();
});
