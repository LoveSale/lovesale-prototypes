/* Colaboradores da Rede (COL-0000): módulo interno da ADM, cadastro em 3 partes, contrato PJ, entregas e bônus.
   Fonte das regras: documenta??o interna do m?dulo em docs/modulos/colaboradores.md. Rode na raiz: node --test tests/colaboradores.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const PAGINA = 'dashboard-adm/index.html';
const copia = v => JSON.parse(JSON.stringify(v));

// Banco de arquivos do navegador (IndexedDB), que o jsdom não tem: só o que LS.campos usa.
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
// anterior: a mesma página recarregada (mesmo armazenamento e mesmos arquivos, memória nova).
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
// O hashchange chega depois do clique e redesenha a tela: espera a navegação terminar.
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
const novos = w => ({ ...copia(w.ApiColaboradores.obter('COL-0001').d), nome_completo: 'Elisa Exemplo Prado', cpf: w.LS.cpfTeste(655400999), email: 'elisa@example.invalid', confirmacao_email: 'elisa@example.invalid' });

test('módulo interno: na ADM funciona como os outros e fica fora do cadastro público', t => {
  const w = abrir(t);
  assert.equal(w.LS.modulos.obter('colaboradores').sigla, 'COL');
  assert.ok(!w.LS.modulos.lista.some(m => m.codigo === 'colaboradores'), 'não aparece no Cadastre-se, no login nem nos convites');
  assert.ok(w.LS.adm.modulos().some(m => m.codigo === 'colaboradores'));
  w.location.hash = '#/setor/cadastros';
  w.LS.render();
  assert.ok(w.document.querySelector('.dbq [data-v="colaboradores"]'));
  assert.deepEqual(w.erros, []);
});

test('P1: menu lateral, abas com contador, colunas e os 9 botões na ordem do documento', t => {
  const w = abrir(t);
  const doc = ir(w, '');
  assert.deepEqual([...doc.querySelectorAll('.db-modulo .db-setor')].map(b => b.textContent.trim()),
    ['Colaboradores', 'Contratação / Contrato', 'Valores de contratação', 'Bônus de produtividade', 'Tutorial do módulo']);
  assert.deepEqual([...doc.querySelectorAll('.abas button')].map(b => b.textContent.trim()), ['Pendentes 1', 'Cadastrados 3', 'Recusados 0']);
  assert.equal(doc.querySelectorAll('.gadv tbody tr').length, 3);
  const botoes = [...doc.querySelector('.gadv tbody tr').querySelectorAll('.g-acoes button')].map(b => b.dataset.act + '|' + (b.dataset.acao || ''));
  assert.match(botoes[0], /col-abrir/);
  for (const act of ['entregas', 'acessos', 'notas']) assert.ok(botoes.some(b => b.includes('col-' + act)), act);
  assert.match(doc.querySelector('.gadv').textContent, /Aguardando assinatura/);
  clicar(w, '[data-act="col-novo"]');
  assert.match(w.location.hash, /cadastro\/novo\/basico$/);
});

test('cadastro: a parte 1 cria o código como Pendente e as 3 partes levam a Cadastrado', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const d = novos(w);
  assert.equal(API.acoes.salvarParte('', 1, d).ok, false, 'começa pelos dados básicos');
  assert.ok(API.acoes.salvarParte('', 0, { ...d, confirmacao_email: 'outro@example.invalid' }).erros.confirmacao_email);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, cpf: API.obter('COL-0001').d.cpf }).erros.cpf);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, email: 'ANA@example.invalid', confirmacao_email: 'ANA@example.invalid' }).erros.email);
  assert.ok(API.acoes.salvarParte('', 0, { ...d, data_termino: d.data_inicio }).erros.data_termino);
  const { cadastro } = API.acoes.salvarParte('', 0, d);
  assert.equal(cadastro.id, 'COL-0005');
  assert.equal(API.grupoCadastro(cadastro), 'pendentes');
  assert.ok(API.acoes.salvarParte(cadastro.id, 1, { capacidades: [] }).erros.capacidades);
  assert.ok(API.acoes.salvarParte(cadastro.id, 1, { capacidades: ['Design'] }).erros.nivel_design, 'cada capacidade marcada pede o nível');
  assert.equal(API.acoes.salvarParte(cadastro.id, 1, { capacidades: ['Design'], nivel_design: 'Médio', nivel_marketing: 'Básico' }).ok, true);
  assert.equal(API.obter(cadastro.id).d.nivel_marketing, '', 'capacidade desmarcada não guarda nível');
  assert.equal(API.obter(cadastro.id).status, 'pendente');
  const res = API.acoes.salvarParte(cadastro.id, 2, { ...d, capacidades: ['Design'], nota_design: '4', creci: '' });
  assert.equal(res.ok, true, res.erro);
  assert.equal(API.grupoCadastro(res.cadastro), 'cadastrados', 'CRECI, comprovante e nota da ADM não travam');
});

test('contrato: as 5 condições para enviar, simulação da assinatura e dados travados depois', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const dados = API.contrato(API.obter('COL-0002'));
  assert.equal(API.acoes.salvarContrato('COL-0004', dados).ok, false, 'pendente não tem contrato');
  assert.equal(API.acoes.enviarContrato('COL-0002', { ...copia(dados), condicoes: ['Sem horário fixo'] }).ok, false);
  assert.equal(API.acoes.salvarContrato('COL-0002', copia(dados)).ok, true);
  assert.equal(API.acoes.registrarAssinatura('COL-0002').ok, false, 'contrato alterado volta a precisar do envio');
  assert.equal(API.acoes.enviarContrato('COL-0002', copia(dados)).ok, true);
  assert.equal(API.acoes.registrarAssinatura('COL-0002').ok, true);
  assert.equal(API.situacaoContrato(API.obter('COL-0002')), 'Contrato assinado');
  assert.equal(API.acoes.salvarContrato('COL-0002', copia(dados)).ok, false);
  const d = { ...copia(API.obter('COL-0002').d), cnpj: '11.111.111/1111-11', endereco: 'Rua Nova de Exemplo, 1' };
  assert.equal(API.acoes.salvarParte('COL-0002', 0, d).ok, true);
  assert.equal(API.obter('COL-0002').d.cnpj, '00.000.000/0002-00', 'CNPJ do contrato assinado não muda');
  assert.equal(API.obter('COL-0002').d.endereco, 'Rua Nova de Exemplo, 1');
});

test('entregas: sem a nota da PJ não existe pagamento e linha paga não muda', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const lista = copia(API.obter('COL-0001').entregas);
  assert.equal(API.total(lista), 'R$ 1.450,00');
  assert.equal(API.acoes.salvarEntregas('COL-0001', lista.map(x => ({ ...x, pagamento: 'Pago' }))).ok, false);
  assert.ok(API.acoes.salvarEntregas('COL-0001', [{ ...lista[1], valor: 'R$ 0,00' }]).erros.valor_2);
  const res = API.acoes.salvarEntregas('COL-0001', [{ ...lista[0], valor: 'R$ 9,00' }, { ...lista[1], nota: 'Recebida', pagamento: 'Pago' }]);
  assert.equal(res.ok, true, res.erro);
  assert.deepEqual(copia(API.obter('COL-0001').entregas.map(x => [x.valor, x.pagamento])), [['R$ 800,00', 'Pago'], ['R$ 650,00', 'Pago']]);
  assert.equal(API.acoes.salvarEntregas('COL-0001', []).ok, true);
  assert.equal(API.obter('COL-0001').entregas.length, 2, 'linha paga não some');
  assert.equal(API.acoes.salvarEntregas('COL-0004', []).ok, false);
});

test('bônus: recusa fixo, 13º, férias, horas e presença; aprova só com contrato, resultado e nota', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const premio = { k: 1, nome: 'Campanha', resultado: 'Entregar em 24 horas', alcancado: 'Alcançado', valor: 'R$ 90,00', nota: 'Recebida', situacao: 'Aguardando ADM' };
  for (const resultado of ['13º salário', 'Férias', 'Valor fixo por mês', 'Horas trabalhadas', 'Presença diária']) {
    assert.ok(API.acoes.salvarPremios('COL-0002', [{ ...premio, resultado }]).erros.resultado_1, resultado);
  }
  assert.equal(API.acoes.salvarPremios('COL-0002', [{ ...premio, situacao: 'Pago' }]).ok, false);
  assert.equal(API.acoes.salvarPremios('COL-0002', [premio]).ok, true);
  assert.match(API.acoes.aprovarPremio('COL-0002', 1).erro, /contrato/);
  assert.match(API.acoes.aprovarPremio('COL-0001', 2).erro, /análise/);
  assert.equal(API.acoes.aprovarPremio('COL-0003', 1).ok, true);
  assert.equal(API.acoes.aprovarPremio('COL-0003', 1).ok, false);
});

test('acesso e encerramento: motivo obrigatório, volta do acesso e linha em Recusados', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  assert.equal(API.acoes.suspender('COL-0003', ' ').ok, false);
  assert.equal(API.acoes.suspender('COL-0003', 'Pausa').ok, true);
  assert.equal(API.acesso(API.obter('COL-0003')), 'Suspenso');
  assert.equal(API.grupoCadastro(API.obter('COL-0003')), 'cadastrados');
  assert.equal(API.acoes.liberar('COL-0003').ok, true);
  assert.equal(API.acoes.encerrar('COL-0004', 'x').ok, false, 'pendente não tem contrato para encerrar');
  assert.equal(API.acoes.encerrar('COL-0003', 'Fim do projeto').ok, true);
  assert.equal(API.grupoCadastro(API.obter('COL-0003')), 'recusados');
  assert.equal(API.acoes.encerrar('COL-0003', 'De novo').ok, false);
  assert.match(ir(w, 'recusados').querySelector('.gadv').textContent, /Contrato encerrado/);
});

test('telas: cadastro pela interface com Preencher, rascunho guardado e Reiniciar', t => {
  const w = abrir(t);
  let doc = ir(w, 'cadastro/novo/basico');
  clicar(w, '[data-act="col-salvar-parte"]');
  assert.ok(doc.querySelectorAll('.tem-erro').length >= 12, 'todo campo obrigatório vazio fica marcado');
  digitar(w, 'nome_completo', 'Fábio Exemplo Reis');
  ir(w, '');
  doc = ir(w, 'cadastro/novo/basico');
  assert.equal(doc.querySelector('[data-f="nome_completo"]').value, 'Fábio Exemplo Reis');
  assert.ok(doc.querySelector('[data-act="pt-preencher"]') && doc.querySelector('[data-act="pt-reiniciar"]'));
  for (const parte of ['basico', 'capacidades', 'conhecimento']) {
    assert.match(w.location.hash, new RegExp(parte + '$'));
    w.LS.render();
    clicar(w, '[data-act="pt-preencher"]');
    clicar(w, '[data-act="col-salvar-parte"]');
  }
  assert.match(w.location.hash, /cadastrados$/);
  assert.equal(w.ApiColaboradores.obter('COL-0005').d.nome_completo, 'Fábio Exemplo Reis');
  assert.equal(w.ApiColaboradores.obter('COL-0005').status, 'cadastrado');
  clicar(w, '[data-act="pt-reiniciar"]');
  noModal(w, 'Reiniciar');
  assert.equal(w.ApiColaboradores.lista().length, 4);
  assert.deepEqual(w.erros, []);
});

test('telas de gestão: total ao digitar, nota libera pagamento, confirmação e aprovação do prêmio', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  let doc = ir(w, 'valores/COL-0001');
  assert.equal(doc.querySelector('[data-f="valor_1"]'), null, 'linha paga só mostra');
  assert.ok(doc.querySelector('[data-act="col-novo-item"] + [data-act="col-salvar-itens"]'), 'Salvar ao lado de + Nova entrega');
  assert.equal(doc.querySelector('.rodape [data-act="col-salvar-itens"]'), null);
  const [linhaPaga, linhaAberta] = doc.querySelectorAll('.esc-edita tbody tr');
  assert.equal(linhaPaga.children.length, linhaAberta.children.length, 'mesmas colunas em todas as linhas');
  assert.ok(linhaAberta.lastElementChild.matches('.esc-acao') && linhaAberta.lastElementChild.querySelector('[data-act="col-remover-item"]'));
  digitar(w, 'valor_2', '70000');
  assert.equal(doc.querySelector('[data-col-total]').textContent, 'R$ 1.500,00');
  assert.equal(doc.querySelector('[data-f="pagamento_2"][data-v="Pago"]'), null);
  clicar(w, '[data-f="nota_2"][data-v="Recebida"]');
  clicar(w, '[data-f="pagamento_2"][data-v="Pago"]');
  clicar(w, '[data-act="col-salvar-itens"]');
  assert.equal(API.obter('COL-0001').entregas[1].pagamento, 'Aguardando nota', 'só paga depois de confirmar');
  noModal(w, 'Confirmar e salvar');
  assert.equal(API.obter('COL-0001').entregas[1].pagamento, 'Pago');
  doc = ir(w, 'bonus/COL-0003');
  assert.ok(doc.querySelector('[data-act="col-novo-item"] + [data-act="col-salvar-itens"]'), 'Salvar ao lado de + Novo prêmio');
  clicar(w, '[data-act="col-aprovar"]');
  doc.querySelector('[name="col_premio"]').checked = true;
  noModal(w, 'Aprovar');
  assert.equal(API.obter('COL-0003').premios[0].situacao, 'Pago');
  assert.match(ir(w, 'contrato').querySelector('.card.form').textContent, /Escolha o colaborador/);
  doc = ir(w, 'contrato/COL-0002');
  assert.match(doc.querySelector('.card.form').textContent, /Bruno Exemplo Design Ltda/);
  clicar(w, '[data-act="col-ver-contrato"]');
  assert.match(doc.getElementById('modal').textContent, /sem vínculo empregatício/);
  noModal(w, 'Simular assinatura');
  assert.equal(API.situacaoContrato(API.obter('COL-0002')), 'Contrato assinado');
  assert.deepEqual(w.erros, []);
});

test('LGPD: ficha mascara CPF, contato, CNPJ e conta; tela de valores registra a consulta uma vez', t => {
  const w = abrir(t);
  const API = w.ApiColaboradores;
  const texto = ir(w, 'ficha/COL-0001').getElementById('app').textContent;
  const { d } = API.obter('COL-0001');
  for (const dado of [d.cpf, d.celular, d.email, d.cnpj, d.conta_pix_pj]) assert.equal(texto.includes(dado), false, dado);
  ir(w, 'valores/COL-0001');
  w.LS.render();
  assert.equal(API.obter('COL-0001').hist.filter(h => /dados bancários/.test(h[1])).length, 1);
});

test('P3: o anexo reabre com o arquivo original depois de recarregar, no rascunho e depois de salvo', async t => {
  const w = abrir(t);
  ir(w, 'cadastro/COL-0004/capacidades');
  clicar(w, '[data-f="capacidades"][data-v="Atendimento"]');
  await anexar(w, 'comprovante_atendimento', 'curriculo.png', 'image/png');
  const ver = '[data-act="up-ver"][data-f="comprovante_atendimento"]';

  const rascunho = abrir(t, w);
  ir(rascunho, 'cadastro/COL-0004/capacidades');
  assert.equal(await verAnexo(rascunho, ver), 'blob:curriculo.png');
  noModal(rascunho, 'Fechar');
  await anexar(rascunho, 'comprovante_atendimento', 'curriculo.pdf', 'application/pdf');
  clicar(rascunho, '[data-f="nivel_atendimento"][data-v="Médio"]');
  clicar(rascunho, '[data-act="col-salvar-parte"]');
  assert.match(rascunho.location.hash, /conhecimento$/);

  const salvo = abrir(t, rascunho);
  const { d } = salvo.ApiColaboradores.obter('COL-0004');
  assert.equal(d.comprovante_atendimento, 'curriculo.pdf');
  assert.equal(w.indexedDB.itens.get(d.anexos.comprovante_atendimento).name, 'curriculo.pdf');
  ir(salvo, 'cadastro/COL-0004/capacidades');
  assert.equal(await verAnexo(salvo, ver), 'blob:curriculo.pdf');
  noModal(salvo, 'Fechar');
  clicar(salvo, '[data-act="up-remover"][data-f="comprovante_atendimento"]');
  clicar(salvo, '[data-act="col-salvar-parte"]');
  assert.equal(salvo.ApiColaboradores.obter('COL-0004').d.anexos.comprovante_atendimento, undefined, 'a referência sai com o arquivo');
  assert.deepEqual([...w.erros, ...rascunho.erros, ...salvo.erros], []);
});

test('ficha: abre o arquivo anexado pela ADM e o exemplo nos cadastros fictícios', async t => {
  const w = abrir(t);
  const abrirDocumento = async id => {
    ir(w, 'ficha/' + id);
    await navegar();
    clicar(w, '[data-act="ficha-documentos"]');
    return verAnexo(w, '#modal .fot-doc-lista button');
  };
  assert.match(await abrirDocumento('COL-0001'), /^data:image/);
  w.LS.fecharModal();
  ir(w, 'cadastro/COL-0001/capacidades');
  await anexar(w, 'comprovante_atendimento', 'certificado.pdf', 'application/pdf');
  clicar(w, '[data-act="col-salvar-parte"]');
  assert.equal(await abrirDocumento('COL-0001'), 'blob:certificado.pdf');
});

test('rascunho: salvar P2 mantém o que foi preenchido em P3 e P4, também depois de recarregar', async t => {
  const w = abrir(t);
  ir(w, 'cadastro/COL-0004/capacidades');
  clicar(w, '[data-f="capacidades"][data-v="Atendimento"]');
  await anexar(w, 'comprovante_atendimento', 'curriculo.pdf', 'application/pdf');
  ir(w, 'cadastro/COL-0004/conhecimento');
  digitar(w, 'cursos', 'Curso de exemplo');
  ir(w, 'cadastro/COL-0002/basico');
  digitar(w, 'endereco', 'Rua do Bruno, 2');
  ir(w, 'cadastro/COL-0004/basico');
  digitar(w, 'endereco', 'Rua Nova de Exemplo, 9');
  clicar(w, '[data-act="col-salvar-parte"]');
  assert.match(w.location.hash, /COL-0004\/capacidades$/);
  assert.equal(w.ApiColaboradores.obter('COL-0004').d.endereco, 'Rua Nova de Exemplo, 9');

  for (const pagina of [w, abrir(t, w)]) {
    let doc = ir(pagina, 'cadastro/COL-0004/capacidades');
    assert.ok(doc.querySelector('[data-f="capacidades"][data-v="Atendimento"]').matches(':checked, .on, [aria-pressed="true"]'));
    assert.match(doc.querySelector('.fot-doc-status').textContent, /curriculo\.pdf/);
    assert.equal(await verAnexo(pagina, '[data-act="up-ver"]'), 'blob:curriculo.pdf');
    pagina.LS.fecharModal();
    doc = ir(pagina, 'cadastro/COL-0004/conhecimento');
    assert.equal(doc.querySelector('[data-f="cursos"]').value, 'Curso de exemplo');
    doc = ir(pagina, 'cadastro/COL-0002/basico');
    assert.equal(doc.querySelector('[data-f="endereco"]').value, 'Rua do Bruno, 2', 'cada pessoa tem o seu rascunho');
  }
});
