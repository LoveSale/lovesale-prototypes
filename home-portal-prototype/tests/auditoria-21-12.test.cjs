/* Correções da auditoria de 21/12/2026 (autorizadas pelo Roberto em 22/12/2026): caminhos sem volta, telas de encerramento,
   recuperação de senha simulada, reabertura de administradora e convites de cadastros encerrados. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
function abrir(t, rel, { busca = '', guardado = {}, adm = false } = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + busca, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const w = dom.window;
  t.after(() => w.close());
  if (adm) autenticarAdm(w);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [k, v] of Object.entries(guardado)) w.localStorage.setItem(k, v);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    if (/^https?:/.test(s[1])) continue;
    w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return w;
}
const modulo = (t, m, extra) => abrir(t, 'app/dashboard/' + m + '/index.html', extra);
const ir = (w, rota) => {
  w.LS.ir(rota);
  w.LS.render();
  return w.document;
};
const clicar = el => {
  assert.ok(el, 'elemento para clicar');
  el.click();
};
function administradora(t, id) {
  const w = modulo(t, 'administradoras');
  const r = w.ApiAdministradoras.obter(id);
  w.LS.store(w.LS.modulos.obter('administradoras').ns).gravar('sessao', { email: r.d.email, reg: id });
  return w;
}

test('administradoras: todo status aberto tem área de trabalho e volta para ela', t => {
  for (const id of ['ADMI-0003', 'ADMI-0008', 'ADMI-0009', 'ADMI-0011', 'ADMI-0012']) {
    const w = administradora(t, id);
    let doc = ir(w, '');
    assert.ok(doc.querySelector('.area-trabalho-pessoal'), id + ': área de trabalho');
    assert.equal(!!doc.querySelector('a[href="#/diretorio/' + id + '"]'), id === 'ADMI-0009', id + ': Diretório só para ativa');
    for (const rota of ['acompanhamento', 'ver-cadastro']) {
      doc = ir(w, rota);
      clicar(doc.querySelector('main [data-act="ir"][data-v="area"]'));
      w.LS.render();
      assert.ok(doc.querySelector('.area-trabalho-pessoal'), id + ': volta de ' + rota);
    }
  }
  const suspensa = ir(administradora(t, 'ADMI-0011'), 'area');
  assert.match(suspensa.querySelector('main').textContent, /Motivo: CNPJ \(Receita Federal\): SUSPENSA/);
});

test('administradoras: recusada vê o motivo, o suporte e a saída', t => {
  const doc = ir(administradora(t, 'ADMI-0013'), 'area');
  assert.match(doc.querySelector('.espera-cadastro').textContent, /CNPJ sem atividade de administração/);
  assert.ok(doc.querySelector('.espera-cadastro a[href$="app/suporte/index.html"]'));
  assert.ok(doc.querySelector('.espera-cadastro [data-act="sair"]'));
});

test('administradoras: reabrir exige motivo, refaz a análise e recusa duplicada', t => {
  const w = modulo(t, 'administradoras');
  const { acoes: A, obter, bloqueio } = w.ApiAdministradoras;
  const ST = w.AdministradorasDados.ST;
  assert.equal(A.reabrir('ADMI-0013', ' ').ok, false);
  assert.ok(bloqueio.reabrir(obter('ADMI-0009')), 'ativa não reabre');
  assert.equal(A.reabrir('ADMI-0013', 'CNPJ atualizado.').ok, true);
  assert.equal(obter('ADMI-0013').status, ST.PENDENTE);
  assert.equal(obter('ADMI-0013').recusa, undefined);
  assert.match(obter('ADMI-0013').hist.map(h => h[1]).join(' '), /reaberto.*CNPJ atualizado/);
  for (const [id, volta] of [['ADMI-0001', ST.INDICADA], ['ADMI-0002', ST.CONVIDADA], ['ADMI-0007', ST.PERFIL_INCOMPLETO], ['ADMI-0005', ST.PENDENTE]]) {
    assert.equal(A.recusar(id, 'Arquivar.').ok, true, id);
    assert.equal(A.reabrir(id, 'Voltou a responder.').ok, true, id);
    assert.equal(obter(id).status, volta, id);
  }
  assert.ok(new Date(obter('ADMI-0007').perfilPrazo) > new Date(), 'novo prazo');
  assert.equal(obter('ADMI-0005').verificacao, undefined, 'verificação refeita');
  A.recusar('ADMI-0001', 'Arquivar.');
  const d = obter('ADMI-0001').d;
  assert.equal(A.indicar({ ind_nome_fantasia: d.ind_nome_fantasia, ind_cidade: d.ind_cidade, ind_whatsapp: d.ind_whatsapp }, 'CRT-0001').ok, true);
  assert.match(A.reabrir('ADMI-0001', 'De novo.').erro, /Já existe outro cadastro/);
});

test('ADM · administradoras: botão Reabrir abre o motivo e devolve o cadastro para a fila', t => {
  const w = abrir(t, 'dashboard-adm/index.html', { adm: true });
  const doc = ir(w, 'administradoras/ficha/ADMI-0013');
  clicar(doc.querySelector('[data-act="admi-reabrir"]'));
  doc.querySelector('#admi-texto').value = 'Documento corrigido.';
  clicar([...doc.querySelectorAll('#modal .mpe button')].find(b => b.textContent.trim() === 'Reabrir'));
  assert.equal(w.ApiAdministradoras.obter('ADMI-0013').status, w.AdministradorasDados.ST.PENDENTE);
});

test('mensagens: o botão Voltar leva para a área de trabalho', t => {
  for (const m of ['corretores', 'lideres', 'locatarios', 'administradoras', 'investidores']) {
    const w = modulo(t, m);
    assert.equal(typeof w.LS.acoes.voltar, 'function', m);
    w.LS.ir('mensagens');
    w.LS.acoes.voltar();
    assert.equal(w.LS.rota(), 'area', m);
    assert.deepEqual([...(w.LS.acoesDuplicadas || [])], [], m);
  }
});

test('telas de encerramento: suporte no kit só quando é alerta', t => {
  const w = modulo(t, 'advogados');
  const base = { nome: 'Ana', codigo: 'ADV-0001' };
  assert.match(w.LS.ui.espera({ ...base, alerta: true }), /href="[^"]*app\/suporte\/index\.html"/);
  assert.doesNotMatch(w.LS.ui.espera(base), /app\/suporte/);
});

test('login dos 8 cadastros: Esqueci minha senha simulado e Criar conta clicável', t => {
  for (const m of ['administradoras', 'advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres', 'locatarios']) {
    const w = modulo(t, m);
    const doc = ir(w, 'entrar');
    doc.getElementById('l_email').value = 'errado';
    clicar(doc.querySelector('[data-act="esqueci-senha"]'));
    const enviar = () => clicar([...doc.querySelectorAll('#modal .mpe button')].find(b => /Enviar/.test(b.textContent)));
    enviar();
    assert.match(doc.getElementById('rec_erro').textContent, /e-mail válido/, m);
    doc.getElementById('rec_email').value = 'pessoa@example.invalid';
    enviar();
    assert.equal(doc.getElementById('modal').hidden, false, m);
    assert.match(doc.getElementById('modal').textContent, /Enviamos instruções de redefinição/, m);
    w.LS.fecharModal?.();
    clicar(doc.querySelector('main [data-act="bv-criar"]'));
    w.LS.render();
    assert.ok(doc.getElementById('c_email'), m + ': criar conta');
  }
});

test('investidores: rascunho novo continua na etapa em que parou', t => {
  const w = modulo(t, 'investidores');
  const js = fs.readFileSync(path.join(raiz, 'components/dashboard/investidores/app.js'), 'utf8');
  assert.match(js, /const novo = \(\) => \(\{ v: 3,/);
  const API = w.ApiInvestidores;
  API.st.gravar('rascunhos', { 'a@example.invalid': { v: 3, d: {}, etapa: 2, erros: {}, lembretes: [], ultimoAvanco: Date.now() } });
  const q = modulo(t, 'investidores', { guardado: { ...w.localStorage } });
  assert.equal(q.ApiInvestidores.st.ler('rascunhos', {})['a@example.invalid'].etapa, 2);
});

test('aviso de etapa não ocupa a área de trabalho', t => {
  const w = modulo(t, 'lideres');
  const aviso = { titulo: 'Etapa', texto: 'Texto' };
  w.LS.ir('area');
  assert.equal(w.LS.ui.avisoEtapaCadastro(aviso, 'x@example.invalid', 'etapa'), '');
  w.LS.ir('cadastro/etapa');
  assert.match(w.LS.ui.avisoEtapaCadastro(aviso, 'x@example.invalid', 'etapa'), /continuar-aviso-etapa/);
});

test('contrato do correspondente mostra a versão do termo', () => {
  const js = fs.readFileSync(path.join(raiz, 'components/dashboard/correspondentes/contrato.js'), 'utf8');
  assert.doesNotMatch(js, /\[versao_termo\]/);
});

test('ADM · locatários: abas trocam também nas rotas de estação', t => {
  const w = abrir(t, 'dashboard-adm/index.html', { adm: true });
  const doc = ir(w, 'locatarios/novos');
  const ligada = () => doc.querySelector('.loc-grid .on[data-act="aba"]').dataset.v;
  assert.equal(ligada(), 'pendentes');
  for (const v of ['todos', 'cadastrados', 'recusados', 'pendentes']) {
    clicar(doc.querySelector('.loc-grid [data-act="aba"][data-v="' + v + '"]'));
    assert.equal(ligada(), v);
  }
});

test('convites: corretor recusado ou inativo e líder bloqueado não convidam mais', t => {
  const guardado = {
    'ls-corretores-v1:cadastros': JSON.stringify([
      { id: 'CRT-0801', status: 'recusado', d: { nome_completo: 'Recusado Teste' } },
      { id: 'CRT-0802', status: 'inativo', d: { nome_completo: 'Inativo Teste' } },
      { id: 'CRT-0803', status: 'ativo', d: { nome_completo: 'Ativo Teste' } }
    ])
  };
  const texto = ref => {
    const conteudo = ir(modulo(t, 'locatarios', { busca: '?ref=' + ref, guardado }), '').body.textContent;
    assert.match(conteudo, /Faça seu pedido de imóvel/, ref + ': tela de entrada aberta');
    return conteudo;
  };
  assert.doesNotMatch(texto('CRT-0801'), /Código do convite/);
  assert.doesNotMatch(texto('CRT-0802'), /Código do convite/);
  assert.match(texto('CRT-0803'), /Código do convite: CRT-0803/);
  assert.match(texto('CRT-0899'), /Código do convite: CRT-0899/, 'código fora deste navegador continua aceito');
  const w = modulo(t, 'locatarios', { guardado });
  const ns = w.LS.modulos.obter('lideres').ns;
  w.LS.store(ns).gravar('cadastros', [{ id: 'LID-0801', status: 'bloqueado', d: {} }, { id: 'LID-0802', status: 'ativo', d: {} }]);
  assert.equal(w.LS.roles.podeConvidar('LID-0801', 'locatarios'), false);
  assert.equal(w.LS.roles.podeConvidar('LID-0802', 'locatarios'), true);
});

test('boas-vindas de aprovação não abrem para locatário vencido nem fotógrafo inativo', () => {
  const ler = m => fs.readFileSync(path.join(raiz, 'components/dashboard', m, 'app.js'), 'utf8');
  assert.match(ler('locatarios'), /liberado\(r\) && r\.status !== S\.VENC && !st\.ler\('bem-vindo-/);
  assert.match(ler('fotografos'), /if \(r\.status === ST\.ATIVO && !r\.coracaoVisto\)/);
});

test('indicar administradora: visitante precisa entrar e a indicação fica no código de quem entrou', t => {
  const w = modulo(t, 'administradoras', { busca: '?ref=CRT-0002' });
  const API = w.ApiAdministradoras;
  const total = API.lista().length;
  let doc = ir(w, 'indicar');
  assert.doesNotMatch(doc.querySelector('main').textContent, /CRT-\d{4}/, 'sem código de exemplo nem o do link');
  assert.equal(doc.querySelector('[data-act="admi-indicar"]'), null);
  for (const m of ['corretores', 'lideres']) assert.ok(doc.querySelector('main a[href$="' + m + '/index.html?depois=indicar#/entrar"]'), m);
  const dados = { ind_nome_fantasia: 'Farol Imóveis', ind_cidade: 'Santos', ind_whatsapp: '(13) 99711-7788' };
  assert.match(API.acoes.indicar(dados, '').erro, /Entre com a sua conta/);
  assert.equal(API.lista().length, total, 'nada gravado sem login');

  const entrar = (m, id, status) => {
    const loja = w.LS.store(w.LS.modulos.obter(m).ns);
    loja.gravar('cadastros', [{ id, status, d: { email: id + '@example.invalid' } }]);
    loja.gravar('sessao', { email: id + '@example.invalid', reg: id });
    return ir(w, 'indicar');
  };
  doc = entrar('corretores', 'CRT-0805', 'pendente');
  assert.match(doc.querySelector('main').textContent, /ainda não está liberado/);
  doc = entrar('lideres', 'LID-0805', 'verificado');
  assert.match(doc.querySelector('main').textContent, /Você indica como LID-0805/);
  doc = entrar('corretores', 'CRT-0806', 'ativo');
  assert.match(doc.querySelector('main').textContent, /Você indica como CRT-0806/);
  w.LS.app.preencher();
  clicar(doc.querySelector('[data-act="admi-indicar"]'));
  assert.equal(API.lista().length, total + 1);
  assert.equal(API.lista()[0].indicacao.por, 'CRT-0806');
});

test('depois de entrar: só volta para destinos conhecidos', t => {
  const destino = busca => modulo(t, 'corretores', { busca }).LS.ui.depoisDeEntrar();
  assert.match(destino('?depois=indicar'), /app\/dashboard\/administradoras\/index\.html#\/indicar$/);
  assert.match(destino('?depois=diretorio'), /#\/diretorio$/);
  for (const busca of ['', '?depois=https://exemplo.invalid', '?depois=constructor']) assert.equal(destino(busca), '', busca);
});

test('Meus dados e Ver cadastro: volta para a área de trabalho em todos os cadastros', t => {
  for (const m of ['administradoras', 'advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres', 'locatarios']) {
    const w = modulo(t, m);
    const API = Object.entries(w).find(([k, v]) => k.toLowerCase() === 'api' + m && v?.lista)[1];
    const loja = w.LS.store(w.LS.modulos.obter(m).ns);
    let viuDados = false;
    for (const r of API.lista().filter(x => x.d?.email)) {
      loja.gravar('sessao', { email: r.d.email, reg: r.id });
      for (const rota of ['meus-dados', 'ver-cadastro']) {
        const doc = ir(w, rota);
        const titulo = w.LS.app.tela().nome;
        if (!/^Meus dados|^Meu cadastro/.test(titulo)) continue;
        if (rota === 'meus-dados') viuDados = true;
        assert.equal(doc.querySelectorAll('main .linha > [data-act="ir"][data-v="area"]').length, 1, m + ' ' + r.id + ' ' + rota);
      }
    }
    assert.ok(viuDados, m + ': Meus dados conferido');
  }
});

test('corretor com a conta recém-criada: etapas fechadas têm cadeado e aviso', t => {
  const w = modulo(t, 'corretores');
  w.LS.store(w.LS.modulos.obter('corretores').ns).gravar('sessao', { email: 'novo.corretor@example.invalid' });
  const doc = ir(w, 'cadastro/basico');
  const passos = [...doc.querySelectorAll('.passos-l .passo')];
  assert.ok(passos.length > 1);
  assert.equal(passos.filter(p => p.classList.contains('bloq')).length, passos.length - 1);
  clicar(passos[2]);
  assert.match(doc.getElementById('toast').textContent, /Conclua as etapas anteriores/);
});

test('advogados: Completar meu cadastro abre a etapa em que a pessoa parou', t => {
  const w = modulo(t, 'advogados');
  const API = w.ApiAdvogados;
  const D = w.AdvogadosDados;
  const r = API.lista().find(x => x.status === D.ST.APROV && !x.falta);
  API.atualizar(r.id, x => {
    x.coracaoVisto = true;
  });
  const guardar = etapa => {
    API.st.gravar('sessao', { email: r.d.email, reg: r.id });
    API.st.gravar('rascunho', { d: r.d, etapa, erros: {}, voltaResumo: false });
    return modulo(t, 'advogados', { guardado: { ...w.localStorage } });
  };
  const destino = q => ir(q, 'area').querySelector('main .card.form [data-act="ir"]').dataset.v;
  assert.equal(destino(guardar(2)), 'cadastro/' + D.etapas[2].slug, 'parou na etapa 3');
  const q = guardar(0);
  const falta = D.etapas.findIndex((_, k) => k > 0 && !q.ValidacaoAdvogados.completa(k, r.d, () => ''));
  assert.equal(destino(q), 'cadastro/' + D.etapas[falta > 0 ? falta : D.etapas.length - 1].slug, 'novo login: primeira incompleta');
});

test('ADM: ficha, página ou setor que não existe avisa em vez de abrir o início', t => {
  const w = abrir(t, 'dashboard-adm/index.html', { adm: true });
  for (const m of w.LS.adm.modulos()) {
    const doc = ir(w, m.codigo + '/ficha/' + m.sigla + '-9999');
    assert.match(doc.querySelector('.db-setor-vazio').textContent, new RegExp('Cadastro não encontrado.*' + m.sigla + '-9999'), m.codigo);
    assert.ok(doc.querySelector('.db-setor-vazio [data-act="ir"][data-v="' + m.codigo + '"]'));
    assert.match(ir(w, m.codigo + '/nao-existe').querySelector('.db-setor-vazio').textContent, /Página não encontrada/, m.codigo);
  }
  assert.match(ir(w, 'setor/nao-existe').querySelector('.db-setor-vazio').textContent, /Setor não encontrado/);
  assert.match(ir(w, 'qualquer').querySelector('.db-setor-vazio').textContent, /Setor não encontrado/);
  assert.doesNotMatch(ir(w, '').getElementById('app').textContent, /não encontrad/);
});

test('reportar problema: visitante precisa entrar e o relato fica no código de quem está logado', t => {
  const w = modulo(t, 'administradoras', { busca: '?ref=CRT-0002' });
  const API = w.ApiAdministradoras;
  const doc = ir(w, 'diretorio');
  const alvo = API.diretorio()[0].id;
  const relatos = () => API.obter(alvo).reportes;
  const antes = relatos().length;
  const abrirRelato = () => {
    w.LS.fecharModal();
    clicar(doc.querySelector('[data-act="admi-dir-reportar"][data-id="' + alvo + '"]'));
    return doc.getElementById('modal');
  };
  const entrar = (m, id, status) => {
    const loja = w.LS.store(w.LS.modulos.obter(m).ns);
    loja.gravar('cadastros', [{ id, status, d: { email: id + '@example.invalid' } }]);
    loja.gravar('sessao', { email: id + '@example.invalid', reg: id });
  };
  const enviar = texto => {
    doc.getElementById('admi-rp-texto').value = texto;
    clicar([...doc.querySelectorAll('#modal .mpe button')].find(b => b.textContent.trim() === 'Enviar à ADM'));
  };
  assert.match(abrirRelato().textContent, /Entre para reportar/);
  assert.equal(doc.getElementById('admi-rp-texto'), null);
  for (const m of ['corretores', 'lideres']) assert.ok(doc.querySelector('#modal a[href$="' + m + '/index.html?depois=diretorio#/entrar"]'), m);
  assert.match(API.acoes.reportar(alvo, 'Não respondeu a indicação em 72 h.', '').erro, /Entre com a sua conta/);
  entrar('corretores', 'CRT-0805', 'pendente');
  assert.match(abrirRelato().textContent, /poderá reportar assim/);
  assert.equal(relatos().length, antes, 'nada gravado sem conta liberada');
  entrar('lideres', 'LID-0805', 'ativo');
  assert.match(abrirRelato().textContent, /Você reporta como LID-0805/);
  enviar('Não respondeu a indicação em 72 h.');
  entrar('corretores', 'CRT-0806', 'ativo');
  abrirRelato();
  enviar('Procurou o proprietário diretamente.');
  assert.equal(relatos().slice(antes).map(x => x.por).join(), 'LID-0805,CRT-0806');
});
