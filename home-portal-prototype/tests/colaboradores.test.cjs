/* Colaboradores da Rede (COL-0000 · v8): fluxo por link (P13/M1/P14), 9 botões laterais, P15, P12, P8 e modais P7/P9/P10/P11.
   Fonte das regras: docs/modulos/colaboradores.md. Rode na raiz: node --test tests/colaboradores.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const PAGINA = 'dashboard-adm/index.html';
const copia = v => JSON.parse(JSON.stringify(v));

const bancoDeArquivos = () => {
  const itens = new Map();
  const store = {
    add: (file, ref) => itens.set(ref, file) && { result: ref },
    get: ref => ({ result: itens.get(ref) })
  };
  return {
    itens,
    open() {
      const pedido = {};
      const transaction = () => {
        const tx = { objectStore: () => store };
        setTimeout(() => tx.oncomplete());
        return tx;
      };
      pedido.result = { transaction, close() {} };
      setTimeout(() => pedido.onsuccess());
      return pedido;
    }
  };
};

function abrir(t, anterior) {
  const arquivo = path.join(RAIZ, PAGINA);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + PAGINA, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  if (anterior) for (const [k, v] of Object.entries(anterior.localStorage)) dom.window.localStorage.setItem(k, v);
  dom.window.indexedDB = anterior?.indexedDB || bancoDeArquivos();
  dom.window.crypto.randomUUID ||= () => require('node:crypto').randomUUID();
  dom.window.URL.createObjectURL = file => 'blob:' + file.name;
  dom.window.URL.revokeObjectURL = () => {};
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  }
  dom.window.erros = erros;
  return dom.window;
}
const ir = (w, rota) => {
  w.location.hash = '#/colaboradores' + (rota ? '/' + rota : '');
  w.LS.render();
  return w.document;
};
const clicar = (w, seletor) => {
  const el = w.document.querySelector(seletor);
  assert.ok(el, 'não achei ' + seletor);
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
};
const digitar = (w, id, valor) => {
  const el = w.document.querySelector('[data-f="' + id + '"]');
  assert.ok(el, 'não achei o campo ' + id);
  el.value = valor;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const noModal = (w, texto) => {
  const bt = [...w.document.querySelectorAll('#modal .mpe button')].find(b => b.textContent.trim() === texto);
  assert.ok(bt, 'pop-up sem o botão ' + texto);
  bt.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
};
const esperar = async (condicao, texto) => {
  for (let i = 0; i < 100; i += 1) {
    if (condicao()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail(texto);
};
const navegar = () => new Promise(resolve => setTimeout(resolve, 20));
async function anexar(w, campo, nome, tipo) {
  await navegar();
  clicar(w, '[data-act="up-anexar"][data-f="' + campo + '"]');
  const entrada = w.document.querySelector('#modal .anexo-input');
  Object.defineProperty(entrada, 'files', { value: [new w.File(['conteúdo de teste'], nome, { type: tipo })] });
  entrada.dispatchEvent(new w.Event('change'));
  noModal(w, 'Enviar');
  await esperar(() => !w.document.querySelector('#modal .anexo-input'), 'o anexo não foi guardado');
}
async function verAnexo(w, seletor) {
  await navegar();
  clicar(w, seletor);
  await esperar(() => w.document.querySelector('#modal .anexo-visual'), 'a janela do anexo não abriu');
  const midia = w.document.querySelector('#modal .anexo-preview iframe, #modal .anexo-preview img');
  return midia?.getAttribute('src') || '';
}
const novos = w => ({
  ...copia(w.ApiColaboradores.obter('COL-0001').d),
  nome_completo: 'Elisa Exemplo Prado',
  cpf: w.LS.cpfTeste(655400999),
  cnpj: '00.000.000/0099-00',
  email: 'elisa@example.invalid'
});

test('módulo interno: na ADM funciona como os outros e fica fora do cadastro público', t => {
  const w = abrir(t);
  assert.equal(w.LS.modulos.obter('colaboradores').sigla, 'COL');
  assert.ok(!w.LS.modulos.lista.some(m => m.codigo === 'colaboradores'));
  assert.ok(w.LS.adm.modulos().some(m => m.codigo === 'colaboradores'));
  w.location.hash = '#/setor/cadastros';
  w.LS.render();
  assert.equal(w.document.querySelector('.dbq [data-v="colaboradores"]'), null, 'fora da grade de Cadastros');
  w.location.hash = '#/setor/pessoas-e-contratacao';
  w.LS.render();
  assert.ok(w.document.querySelector('.db-setor[data-v="colaboradores"]'), 'item próprio em Pessoas & contratação');
  assert.deepEqual(w.erros, []);
});

test('P1 (v8): 9 botões ao lado, Cadastrar colaborador e o tutorial, sem o menu do módulo na barra da ADM, filtro por setor ao lado da busca, abas e ações', t => {
  const w = abrir(t);
  const doc = ir(w, '');
  assert.equal(doc.querySelector('.db-modulo'), null, 'o menu do módulo saiu da barra da ADM');
  for (const rota of ['', 'pendentes', 'enviar', 'contrato', 'modelo-contrato', 'valores', 'pagamentos', 'ficha/COL-0001', 'cadastro/novo/basico']) {
    assert.equal(ir(w, rota).querySelectorAll('.lado-pagina > .lado-botoes .lado-bt').length, 11, 'botões ao lado em ' + (rota || 'grid'));
  }
  ir(w, 'enviar');
  assert.equal(w.document.querySelector('.lado-bt.on').textContent, 'Enviar cadastro');
  for (const b of w.document.querySelectorAll('.lado-ajuda')) assert.ok(w.LS.baloes.texto(b.dataset.balao), b.dataset.balao + ' tem balão');
  clicar(w, '.lado-bt[data-v="colaboradores/pagamentos"]');
  assert.match(w.location.hash, /colaboradores\/pagamentos$/);
  ir(w, '');
  assert.deepEqual([...w.document.querySelectorAll('.lado-bt')].map(b => b.textContent.replace('EM CONSTRUÇÃO', '').trim()), [
    'Enviar cadastro',
    'Cadastrar colaborador',
    'Aprovação de contratação',
    'Modelo de contrato',
    'Valores de contratação',
    'Pagamentos',
    'Recibo / Nota fiscal',
    'Bônus de produtividade',
    'Módulos',
    'Senhas de acesso',
    'Tutorial do módulo'
  ]);
  assert.ok(doc.querySelector('.g-busca-linha > .g-busca-caixa + #col-filtros'), 'botão Filtro logo depois da busca');
  assert.equal(doc.querySelector('[data-col-q], [data-act="col-consultar"]'), null, 'a faixa de consulta saiu');
  assert.deepEqual([...doc.querySelectorAll('.abas button')].map(b => b.textContent.trim()), ['Pendentes 1', 'Cadastrados 3', 'Recusados 0']);
  assert.equal(doc.querySelectorAll('.gadv tbody tr').length, 3);
  clicar(w, '[data-act="col-filtro"][data-g="setor"][data-v="Marketing"]');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 1);
  assert.deepEqual([...w.document.querySelectorAll('.filtro-nome')].map(x => x.textContent), ['Setor', 'Função', 'Contrato', 'Acesso ao sistema', 'Pagamento das entregas']);
  assert.equal(w.document.querySelectorAll('.filtro-painel [data-g="setor"]').length, w.ColaboradoresDados.SETORES.length, 'todos os setores, mesmo sem ninguém');
  assert.equal(w.document.querySelectorAll('.filtro-painel [data-g="funcao"]').length, w.ColaboradoresDados.FUNCOES.length);
  for (const r of w.ApiColaboradores.lista()) for (const s of w.ApiColaboradores.situacoesPagamento(r)) if (w.ApiColaboradores.grupoCadastro(r) === 'cadastrados') assert.ok(w.document.querySelector('[data-opcao="pagamento:' + s + '"]'), s);
  assert.match(w.document.querySelector('[data-opcao="contrato:Contrato assinado"]').closest('label').querySelector('.cnt').textContent, /^0$/, 'a quantidade considera o setor escolhido');
  clicar(w, '[data-opcao="contrato:Contrato assinado"]');
  assert.match(w.document.querySelector('.gadv tbody').textContent, /Nenhum colaborador encontrado com este filtro/);
  assert.equal(w.document.querySelector('.filtro-n').textContent, '2');
  clicar(w, '[data-opcao="contrato:Contrato assinado"]');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 1, 'clicar de novo desliga');
  clicar(w, '[data-opcao="setor:Tecnologia"]');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 2, 'duas opções da mesma categoria somam pessoas');
  assert.equal(w.document.querySelectorAll('.filtro-painel input:checked').length, 2);
  assert.equal(w.document.querySelector('[data-grupo="setor"] .filtro-n').textContent, '2', 'a categoria mostra só quantos estão marcados');
  assert.equal(w.document.querySelector('.filtro-nome small'), null);
  clicar(w, '[data-opcao="limpar"]');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 3);
  const digitar = texto => {
    const campo = w.document.querySelector('[data-gbusca]');
    campo.value = texto;
    campo.dispatchEvent(new w.Event('input', { bubbles: true }));
    return [...w.document.querySelectorAll('.g-sugestoes button')].map(b => b.textContent);
  };
  assert.deepEqual(digitar('aná'), ['Ana Exemplo Souza · COL-0001Atendimento'], 'completa com nome, código e função, sem ligar para acento');
  clicar(w, '.g-sugestoes button');
  assert.equal(w.document.querySelector('[data-gbusca]').value, 'Ana Exemplo Souza · COL-0001');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 1);
  assert.equal(w.document.querySelector('.g-sugestoes'), null, 'escolhida, a lista fecha');
  assert.deepEqual(digitar('davi'), ['Davi Exemplo Moura · COL-0004' + (w.ApiColaboradores.obter('COL-0004').d.funcao || 'Sem função')], 'acha também quem está em outra aba');
  clicar(w, '.g-sugestoes button');
  assert.match(w.location.hash, /colaboradores\/pendentes$/);
  ir(w, 'pendentes');
  assert.deepEqual([...w.document.querySelectorAll('.filtro-nome')].map(x => x.textContent), ['Situação', 'Setor', 'Função']);
  assert.match(w.document.querySelector('.gadv tbody').textContent, /COL-0004/);
  digitar('');
  ir(w, '');
  assert.deepEqual([...w.document.querySelectorAll('.gadv th')].map(x => x.textContent), ['Código', 'Nome', 'Função / Setor', 'Contrato', 'Ações'], 'código em coluna própria');
  const API = w.ApiColaboradores;
  assert.equal(API.acoes.suspender('COL-0001', 'Férias.').ok, true);
  const linha = [...ir(w, '').querySelectorAll('.gadv tbody tr')].find(x => /COL-0001/.test(x.textContent));
  const selos = [...linha.querySelectorAll('.selo-dica')];
  assert.deepEqual(selos.map(x => x.textContent), ['Contrato assinado', 'Acesso suspenso'], 'a suspensão continua à vista');
  assert.match(selos[1].dataset.dica, /Motivo: Férias\. Para devolver, use Liberar acesso\./);
  for (const r of API.lista()) assert.ok(API.explicaSituacao(r).length > 40, r.id + ' tem explicação');
  assert.equal(w.document.querySelector('.gadv-cab [data-act="col-novo"], .g-convidar'), null, 'sem o botão + Novo colaborador em cima da grade');
  clicar(w, '.lado-botoes [data-act="col-novo"]');
  assert.match(w.location.hash, /cadastro\/novo\/basico$/);
  w.LS.render();
  assert.equal(w.document.querySelector('.lado-botoes [data-act="col-novo"]').getAttribute('aria-current'), 'page', 'o botão lateral fica marcado no cadastro novo');
});

test('v8 convite (P13 → M1 → link com 4 etapas → P14 → Aprovar → Cadastrados)', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const D = w.ColaboradoresDados;
  assert.equal(D.CAPACIDADES.length, 9, '9 capacidades independentes na v8');

  const conv = API.acoes.enviarConvite({
    nome_convite: 'Lucas Exemplo Ferreira',
    celular_convite: '(13) 99700-4455',
    email_convite: 'lucas.convite@example.invalid',
    canal_convite: 'Zap'
  });
  assert.equal(conv.ok, true, conv.erro);
  const id = conv.cadastro.id;
  assert.equal(id, 'COL-0005');
  assert.equal(API.situacaoPendente(API.obter(id)), 'Link enviado');
  assert.equal(conv.mensagem.titulo, 'PREENCHA O SEU CADASTRO');
  assert.ok(API.bloqueio.continuar(API.obter(id)), 'Continuar travado em Link enviado');
  assert.ok(API.bloqueio.aprovar(API.obter(id)), 'Aprovar travado em Link enviado');
  assert.equal(API.acoes.reenviarLink(id).ok, true);

  // Tela pelo link não tem menu lateral esquerdo nem campos exclusivos da ADM.
  const docConv = ir(w, 'convite/' + id + '/basico');
  assert.equal(docConv.querySelector('.lado-botoes'), null, 'sem menu lateral no preenchimento pelo link');
  assert.equal(docConv.querySelector('[data-f="funcao"]'), null, 'sem campo exclusivo da ADM');

  // Duplicidade de CPF/CNPJ mostra o código COL-0001 existente.
  const ana = API.obter('COL-0001').d;
  const dup = API.acoes.enviarPeloLink(id, { ...novos(w), cpf: ana.cpf, cnpj: ana.cnpj });
  assert.equal(dup.ok, false);
  assert.match(dup.erros.cpf, /COL-0001/);
  assert.match(dup.erros.cnpj, /COL-0001/);

  // Envio válido pelo link move para Cadastro recebido.
  const baseDados = { ...novos(w), email: 'lucas.convite@example.invalid' };
  const envio = API.acoes.enviarPeloLink(id, baseDados);
  assert.equal(envio.ok, true, envio.erro);
  assert.equal(API.situacaoPendente(API.obter(id)), 'Cadastro recebido');

  // Depois do envio, o link só mostra que o cadastro chegou: nada muda por ele.
  assert.equal(API.acoes.enviarPeloLink(id, baseDados).ok, false);
  assert.equal(API.acoes.salvarParte(id, 0, baseDados, { convite: true }).ok, false);
  const docEnviado = ir(w, 'convite/' + id + '/basico');
  assert.equal(docEnviado.querySelector('[data-f]'), null, 'sem campos depois do envio');
  assert.match(docEnviado.body.textContent, /Cadastro recebido/);

  // ADM completa as 4 etapas via Continuar contratação (abre em Empresa e rede) e aprova.
  assert.equal(API.parteQueFalta(API.obter(id)), 1, 'falta só o que é da ADM');
  assert.equal(API.acoes.salvarParte(id, 0, baseDados).ok, true);
  assert.equal(API.acoes.salvarParte(id, 1, baseDados).ok, true);
  assert.equal(API.acoes.salvarParte(id, 2, baseDados).ok, true);
  assert.equal(API.acoes.salvarParte(id, 3, baseDados).ok, true);
  assert.equal(API.grupoCadastro(API.obter(id)), 'pendentes', 'aguarda clique em Aprovar no fluxo de convite');
  assert.equal(API.acoes.aprovar(id).ok, true);
  assert.equal(API.grupoCadastro(API.obter(id)), 'cadastrados');
  assert.deepEqual(w.erros, []);
});

test('v8 telas novas: P12 (Modelo), P8 (Pagamentos), P15 (Ficha completa) e modais P9/P7/P10/P11', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;

  // P12: Modelo de contrato (Quadro Inicial 1-12 e Cláusulas 1ª-16ª)
  const docMod = ir(w, 'modelo-contrato');
  assert.match(docMod.body.textContent, /Quadro Inicial \(Itens 1 a 12\)/);
  assert.match(docMod.body.textContent, /Cláusula 16ª/);

  // P8: Pagamentos
  const docPg = ir(w, 'pagamentos');
  assert.match(docPg.body.textContent, /Dia do pagamento/);
  assert.match(docPg.body.textContent, /Valor quinzenal/);

  // P15: Ficha completa com as 5 seções e dados à mostra (29/12/2026)
  const docFicha = ir(w, 'ficha/COL-0001');
  const txtFicha = docFicha.getElementById('app').textContent;
  for (const sec of ['DADOS BÁSICOS', 'EMPRESA (PJ)', 'NA REDE', 'CAPACIDADES TÉCNICAS', 'PERFIL DE CONHECIMENTO', 'CONTRATO']) {
    assert.ok(txtFicha.includes(sec), 'P15 contém ' + sec);
  }
  const { d } = API.obter('COL-0001');
  for (const dado of [d.cpf, d.celular, d.email, d.cnpj, d.conta_pix_pj]) {
    assert.ok(txtFicha.includes(dado), 'à mostra na ficha: ' + dado);
  }
  assert.ok(docFicha.querySelector('[data-act="col-abrir-doc"][data-f="curriculo"]'));
  assert.ok(docFicha.querySelector('[data-act="col-ver-contrato"]'));

  // Modais P9, P7 (salva observação de 10 linhas), P10 e P11
  ir(w, '');
  clicar(w, '[data-act="col-modal-recibo"]');
  assert.match(w.document.getElementById('modal').textContent, /Quero fazer recibo de pagamento/);
  noModal(w, 'Voltar');

  clicar(w, '[data-act="col-modal-bonus"]');
  const obs = w.document.getElementById('col-bonus-obs');
  assert.equal(obs.getAttribute('rows'), '10');
  obs.value = 'Regra fictícia de bônus por resultado.';
  noModal(w, 'Salvar');
  assert.equal(API.obterObsBonus(), 'Regra fictícia de bônus por resultado.');

  clicar(w, '[data-act="col-modal-modulos"]');
  assert.match(w.document.getElementById('modal').textContent, /Módulo em construção/);
  noModal(w, 'Fechar');

  clicar(w, '[data-act="col-modal-senhas"]');
  assert.match(w.document.getElementById('modal').textContent, /Módulo de senhas em construção/);
  noModal(w, 'Fechar');
  assert.deepEqual(w.erros, []);
});

test('cadastro direto (+ Novo): 4 etapas levam a Cadastrado e bloqueiam duplicidade', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const d = novos(w);
  assert.equal(API.acoes.salvarParte('', 1, d).ok, false);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, aceite_lgpd: false }).erros.aceite_lgpd);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, origem: '' }).erros.origem);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, cpf: API.obter('COL-0001').d.cpf }).erros.cpf);
  const { cadastro } = API.acoes.salvarParte('', 0, d);
  assert.equal(cadastro.id, 'COL-0005');
  assert.equal(API.grupoCadastro(cadastro), 'pendentes');
  assert.ok(API.acoes.salvarParte(cadastro.id, 1, { ...d, data_termino: d.data_inicio }).erros.data_termino);
  assert.equal(API.acoes.salvarParte(cadastro.id, 1, d).ok, true);
  assert.ok(API.acoes.salvarParte(cadastro.id, 2, { capacidades: [] }).erros.capacidades);
  assert.ok(API.acoes.salvarParte(cadastro.id, 2, { capacidades: ['Design'] }).erros.nivel_design);
  assert.equal(API.acoes.salvarParte(cadastro.id, 2, { capacidades: ['Design'], nivel_design: 'Médio', nivel_marketing: 'Básico' }).ok, true);
  assert.equal(API.obter(cadastro.id).d.nivel_marketing, '');
  const res = API.acoes.salvarParte(cadastro.id, 3, { ...d, capacidades: ['Design'], nota_design: '4', creci: '' });
  assert.equal(res.ok, true, res.erro);
  assert.equal(API.grupoCadastro(res.cadastro), 'cadastrados');
});

test('contrato, entregas, bônus, encerramento e renovação (sem loops)', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const dados = API.contrato(API.obter('COL-0002'));
  assert.equal(API.acoes.salvarContrato('COL-0004', dados).ok, false);
  assert.equal(API.acoes.enviarContrato('COL-0002', { ...copia(dados), condicoes: ['Sem horário fixo'] }).ok, false);
  assert.equal(API.acoes.salvarContrato('COL-0002', copia(dados)).ok, true);
  assert.equal(API.acoes.registrarAssinatura('COL-0002').ok, false);
  assert.equal(API.acoes.enviarContrato('COL-0002', copia(dados)).ok, true);
  assert.equal(API.acoes.registrarAssinatura('COL-0002').ok, true);
  assert.equal(API.situacaoContrato(API.obter('COL-0002')), 'Contrato assinado');

  const lista = copia(API.obter('COL-0001').entregas);
  assert.equal(API.total(lista), 'R$ 1.450,00');
  assert.equal(API.acoes.salvarEntregas('COL-0001', lista.map(x => ({ ...x, pagamento: 'Pago' }))).ok, false);
  assert.equal(API.acoes.salvarEntregas('COL-0001', [{ ...lista[0], valor: 'R$ 9,00' }, { ...lista[1], nota: 'Recebida', pagamento: 'Pago' }]).ok, true);
  assert.deepEqual(copia(API.obter('COL-0001').entregas.map(x => [x.valor, x.pagamento])), [['R$ 800,00', 'Pago'], ['R$ 650,00', 'Pago']]);

  const premio = { k: 1, nome: 'Campanha', resultado: 'Entregar em 24 horas', alcancado: 'Alcançado', valor: 'R$ 90,00', nota: 'Recebida', situacao: 'Aguardando ADM' };
  for (const resultado of ['13º salário', 'Férias', 'Valor fixo por mês', 'Horas trabalhadas', 'Presença diária']) {
    assert.ok(API.acoes.salvarPremios('COL-0002', [{ ...premio, resultado }]).erros.resultado_1, resultado);
  }
  assert.equal(API.acoes.aprovarPremio('COL-0003', 1).ok, true);

  assert.equal(API.acoes.suspender('COL-0003', 'Pausa').ok, true);
  assert.equal(API.acesso(API.obter('COL-0003')), 'Suspenso');
  assert.equal(API.acoes.liberar('COL-0003').ok, true);
  assert.equal(API.acoes.encerrar('COL-0003', 'Fim do projeto').ok, true);
  assert.equal(API.grupoCadastro(API.obter('COL-0003')), 'recusados');
  assert.equal(API.acoes.renovar('COL-0003').ok, true, 'pode renovar contrato encerrado em P5');
  assert.equal(API.grupoCadastro(API.obter('COL-0003')), 'cadastrados');
  assert.equal(API.situacaoContrato(API.obter('COL-0003')), 'Aguardando assinatura');
});

test('P3: currículo e comprovante anexados persistem após recarregar', async t => {
  const w = abrir(t);
  ir(w, 'cadastro/COL-0004/capacidades');
  clicar(w, '[data-f="capacidades"][data-v="Atendimento"]');
  await anexar(w, 'comprovante_atendimento', 'certificado.pdf', 'application/pdf');
  await anexar(w, 'curriculo', 'curriculo.pdf', 'application/pdf');
  clicar(w, '[data-f="nivel_atendimento"][data-v="Médio"]');
  clicar(w, '[data-act="col-salvar-parte"]');

  const salvo = abrir(t, w);
  const { d } = salvo.ApiColaboradores.obter('COL-0004');
  assert.equal(d.comprovante_atendimento, 'certificado.pdf');
  assert.equal(d.curriculo, 'curriculo.pdf');
  ir(salvo, 'cadastro/COL-0004/capacidades');
  assert.equal(await verAnexo(salvo, '[data-act="up-ver"][data-f="curriculo"]'), 'blob:curriculo.pdf');
  assert.deepEqual([...w.erros, ...salvo.erros], []);
});

test('correções item 56: convite sem sessão ADM, Continuar contratação, Acessos e prévia M1', async t => {
  // 1. Prévia M1 preserva nome e canal (Zap) após envio e remove "Área de trabalho"
  const w = abrir(t);
  let zapAberto = '';
  w.open = url => { zapAberto = url; return null; };
  ir(w, 'enviar');
  assert.equal(w.document.querySelector('[data-f="canal_convite"][data-v="Área de trabalho"]'), null, 'sem opção Área de trabalho');
  digitar(w, 'nome_convite', 'Mariana Exemplo Rocha');
  digitar(w, 'celular_convite', '13997008899');
  digitar(w, 'email_convite', 'mariana.convite@example.invalid');
  clicar(w, '[data-f="canal_convite"][data-v="Zap"]');
  clicar(w, '[data-act="col-enviar-convite"]');
  const id = 'COL-0005';
  const previaTxt = w.document.querySelector('.v4-card').textContent;
  assert.match(previaTxt, /Olá, Mariana!/);
  assert.match(previaTxt, /Canal selecionado:\s*Zap/);
  assert.match(zapAberto, /^https:\/\/wa\.me\/5513997008899\?text=/, 'abre WhatsApp com telefone e mensagem');
  assert.ok(w.document.querySelector('a[href^="https://wa.me/5513997008899"]'), 'botão Abrir no WhatsApp visível');

  // 2. Link de convite abre sem sessão da ADM (sem menu lateral e sem campos da ADM)
  const publico = abrir(t, w);
  publico.localStorage.removeItem('ls-homepage-sessao-v2');
  const docPub = ir(publico, 'convite/' + id + '/basico');
  assert.ok(docPub.querySelector('[data-f="nome_completo"]'), 'abre formulário sem sessão ADM');
  assert.equal(docPub.querySelector('.lado-botoes'), null, 'sem menu lateral ADM');
  assert.equal(docPub.querySelector('[data-f="funcao"]'), null, 'sem campo exclusivo da ADM');

  // Preenche P2, P3 (com currículo) e P4 pelo link e envia
  const baseDados = {
    ...novos(publico),
    nome_completo: 'Mariana Exemplo Rocha',
    email: 'mariana.convite@example.invalid'
  };
  const digitarTudo = () => {
    for (const [k, v] of Object.entries(baseDados)) {
      const el = publico.document.querySelector('[data-f="' + k + '"]');
      if (!el || !['INPUT', 'TEXTAREA'].includes(el.tagName) || ['checkbox', 'radio'].includes(el.type)) continue;
      el.value = v;
      el.dispatchEvent(new publico.Event('input', { bubbles: true }));
    }
  };
  digitarTudo();
  clicar(publico, '[data-f="origem"][data-v="Instagram"]');
  clicar(publico, '[data-f="aceite_lgpd"]');
  clicar(publico, '[data-f="aceite_whatsapp"]');
  clicar(publico, '[data-act="col-salvar-link"]');
  await navegar();
  assert.match(publico.location.hash, /\/empresa$/, 'depois do básico, Empresa e rede');
  assert.equal(publico.document.querySelector('[data-f="funcao"]'), null, 'NA REDE fica escondida no convite');
  assert.doesNotMatch(publico.document.getElementById('app').textContent, /NA REDE/);
  digitarTudo();
  clicar(publico, '[data-act="col-salvar-link"]');
  await navegar();
  clicar(publico, '[data-f="capacidades"][data-v="Atendimento"]');
  await anexar(publico, 'curriculo', 'curriculo-mariana.pdf', 'application/pdf');
  clicar(publico, '[data-f="nivel_atendimento"][data-v="Avançado"]');
  clicar(publico, '[data-act="col-salvar-link"]');
  await navegar();
  const selEsc = publico.document.querySelector('[data-act="dd"][data-f="escolaridade"]');
  if (selEsc) {
    selEsc.click();
    publico.document.querySelector('[data-act="dd-op"][data-f="escolaridade"][data-v="Superior completo"]').click();
  }
  digitar(publico, 'cursos', 'Curso de exemplo');
  digitar(publico, 'tempo_ramo', '4 anos');
  digitar(publico, 'sistemas', 'Planilhas');
  clicar(publico, '[data-f="nota_atendimento"][data-v="5"]');
  clicar(publico, '[data-act="col-enviar-link"]');
  await navegar();
  assert.equal(publico.ApiColaboradores.situacaoPendente(publico.ApiColaboradores.obter(id)), 'Cadastro recebido');

  // 3. Continuar contratação na ADM preserva todos os dados e anexos preenchidos pelo link
  const adm = abrir(t, publico);
  const docAdmP2 = ir(adm, 'cadastro/' + id + '/basico');
  assert.equal(docAdmP2.querySelector('[data-f="nome_completo"]').value, 'Mariana Exemplo Rocha');
  assert.equal(docAdmP2.querySelector('[data-f="cpf"]').value, baseDados.cpf);
  const docAdmEmpresa = ir(adm, 'cadastro/' + id + '/empresa');
  assert.equal(docAdmEmpresa.querySelector('[data-f="cnpj"]').value, baseDados.cnpj);
  assert.match(docAdmEmpresa.getElementById('app').textContent, /NA REDE/, 'a ADM completa função, setor e datas');
  const docAdmP3 = ir(adm, 'cadastro/' + id + '/capacidades');
  assert.match(docAdmP3.body.textContent, /curriculo-mariana\.pdf/);

  // 4. Acessos bloqueado ("Aguardando assinatura") antes da assinatura do contrato, e "Liberado" depois
  const API = adm.ApiColaboradores;
  assert.equal(API.acesso(API.obter('COL-0002')), 'Aguardando assinatura', 'contrato ainda não assinado');
  assert.equal(API.acesso(API.obter('COL-0001')), 'Liberado', 'contrato assinado libera acesso');
  API.acoes.encerrar('COL-0001', 'Teste');
  assert.equal(API.acesso(API.obter('COL-0001')), 'Encerrado');
  API.acoes.renovar('COL-0001');
  assert.equal(API.acesso(API.obter('COL-0001')), 'Aguardando assinatura', 'após renovar, aguarda nova assinatura');
  assert.deepEqual([...w.erros, ...publico.erros, ...adm.erros], []);
});

test('perfil totalmente limpo: link opaco (sem PII na URL) abre P2 alinhado sem sessão nem localStorage prévio', t => {
  const adm = abrir(t);
  const conv = adm.ApiColaboradores.acoes.enviarConvite({
    nome_convite: 'Rafael Exemplo Costa',
    celular_convite: '(13) 99700-1122',
    email_convite: 'rafael.limpo@example.invalid',
    canal_convite: 'E-mail'
  });
  assert.equal(conv.ok, true);
  const link = adm.ApiColaboradores.linkConvite(conv.cadastro);
  assert.match(link, /\?token=[a-z0-9]+$/i, 'link opaco com token');
  assert.doesNotMatch(link, /Rafael|rafael|99700|nome=|email=|celular=/i, 'zero dados pessoais na URL');

  // Perfil totalmente limpo: sem sessão ADM e sem nenhum registro prévio no localStorage.
  const limpo = abrir(t);
  limpo.localStorage.clear();
  limpo.location.hash = link;
  limpo.LS.render();
  assert.ok(limpo.document.querySelector('.principal.cheia'), 'layout em largura total (.principal.cheia)');
  assert.ok(limpo.document.querySelector('[data-f="nome_completo"]'), 'renderiza P2 no perfil limpo');
  assert.equal(limpo.document.querySelector('.lado-botoes'), null, 'sem menu lateral ADM');
  assert.equal(limpo.document.querySelector('[data-f="funcao"]'), null, 'sem campo exclusivo da ADM');
  assert.equal(limpo.ApiColaboradores.situacaoPendente(limpo.ApiColaboradores.obter(conv.cadastro.id)), 'Link enviado');

  // Link inválido sem token exibe tela de erro pública sem TypeError.
  limpo.location.hash = '#/colaboradores/convite/COL-9999/basico';
  limpo.LS.render();
  assert.match(limpo.document.body.textContent, /Convite não encontrado/);
  assert.deepEqual(limpo.erros, []);
});

test('etapa 1 é o cadastro básico do kit, com o e-mail livre; empresa e rede ficam na etapa 2 (28/12/2026)', t => {
  const w = abrir(t);
  const D = w.ColaboradoresDados;
  assert.deepEqual(copia(D.etapas.map(e => e.slug)), ['basico', 'empresa', 'capacidades', 'conhecimento']);
  const ids = i => copia(D.etapas[i].secoes.flatMap(s => s.campos).map(campo => campo.id));
  const padrao = copia(w.LS.cadastroBasico.secoes({ modulo: 'colaboradores', ids: { whatsapp: 'celular' } }).flatMap(s => s.campos).map(campo => campo.id));
  assert.deepEqual(ids(0), padrao);
  assert.deepEqual(ids(1), ['endereco', 'cnpj', 'razao_social', 'conta_pix_pj', 'funcao', 'setor', 'nivel_acesso', 'data_inicio', 'data_termino']);
  const doc = ir(w, 'cadastro/novo/basico');
  const txt = doc.getElementById('app').textContent;
  assert.match(txt, /Cadastro básico Love Sale/);
  assert.match(txt, /Etapa 1 de 4/);
  assert.equal(doc.querySelector('[data-f="email"]').disabled || doc.querySelector('[data-f="email"]').readOnly, false, 'a ADM digita o e-mail');
  assert.ok(doc.querySelector('[data-termo="colaboradores:lgpd"]'), 'VER TERMO no aceite');
  assert.deepEqual(w.erros, []);
});

test('Preencher (01/01/2027): nunca repete CPF, CNPJ ou e-mail de outro colaborador, mesmo com o e-mail vindo do convite', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const convite = n => API.acoes.enviarConvite({ nome_convite: 'Pessoa Exemplo ' + n, celular_convite: '(13) 99700-44' + n, email_convite: 'convite' + n + '@example.invalid', canal_convite: 'Zap' }).cadastro.id;
  const primeiro = convite(55);
  const envio = API.acoes.enviarPeloLink(primeiro, { ...novos(w), cpf: w.LS.cpfTeste(731400055), cnpj: '00.000.000/0055-00', email: 'convite55@example.invalid' });
  assert.equal(envio.ok, true, envio.erro);
  const segundo = convite(56);
  ir(w, 'convite/' + segundo + '/basico');
  clicar(w, '[data-act="pt-preencher"]');
  const valor = id => w.document.querySelector('[data-f="' + id + '"]')?.value;
  assert.ok(valor('cpf'), 'o Preencher pôs um CPF');
  assert.equal(API.usado(segundo)('cpf', valor('cpf')), '', 'CPF livre: ' + valor('cpf'));
  assert.equal(w.document.querySelector('.tem-erro'), null, 'nenhum campo com erro depois do Preencher');
});
