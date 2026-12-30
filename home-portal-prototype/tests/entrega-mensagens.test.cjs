/* Minhas Mensagens · envio e recebimento em todas as roles (22/12/2026).
   1. toda mensagem do catálogo de cada cadastro chega ao dono, e a ADM vê sem a pessoa abrir a área;
   2. avisos entre roles chegam a quem deve receber (corretor, líder e correspondente) e a mais ninguém;
   3. lembretes automáticos de Fotógrafos e mensagens de Compradores;
   4. Suporte: cada role envia, a ADM responde e a resposta volta só para quem pediu.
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
function pagina(rel, copiarDe) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const w = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' }).window;
  abertas.push(w);
  autenticarAdm(w);
  if (copiarDe) for (let i = 0; i < copiarDe.localStorage.length; i++) w.localStorage.setItem(copiarDe.localStorage.key(i), copiarDe.localStorage.getItem(copiarDe.localStorage.key(i)));
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  return w;
}
const adm = () => pagina('dashboard-adm/index.html');
const DONO = { advogados: 'advogado', corretores: 'Corretor', lideres: 'Líder', correspondentes: 'Correspondente', fotografos: 'fotografo', investidores: 'Investidor', locatarios: 'Locatário', administradoras: 'usuario' };
const nomeApi = papel => papel[0].toUpperCase() + papel.slice(1);
const api = (w, papel) => w['Api' + nomeApi(papel)];
const catalogo = (w, papel) => (papel === 'locatarios' ? w.LocatariosMensagens : w[nomeApi(papel) + 'Dados'].MENSAGENS);
const doGrid = (w, papel, reg) => w.ApiTodasMensagens.listar(papel, reg).todas;
// ref: 'módulo:id' da mensagem no código. O número (0042) é o do módulo Mensagens ADM Interno.
const numero = (w, ref) => w.LS.mensagensPadrao.obter(ref)?.codigo || ref;
const tem = (w, papel, reg, ref) => doGrid(w, papel, reg).some(m => m.cod === numero(w, ref));

for (const [papel, dono] of Object.entries(DONO)) {
  test('Catálogo de ' + papel + ': toda mensagem ao usuário chega ao grid dele e à ADM, uma vez só', () => {
    const w = adm();
    const A = api(w, papel);
    const T = w.ApiTodasMensagens;
    const [dele, outro] = T.usuarios().filter(u => u.papel === papel);
    const doUsuario = catalogo(w, papel).filter(m => [].concat(m.para).includes(dono));
    assert.ok(doUsuario.length >= 8, papel + ' tem mensagens ao usuário');
    const total = () => T.resumoUsuarios([dele])[0].mensagens;
    const antes = total();
    // Correspondentes não expõe registrarMensagem: grava pela mesma base do kit.
    const registrar = A.registrarMensagem || (m => A.st.gravar('mensagens', [{ id: 'm-' + m.cod, ts: Date.now(), lida: false, ...m }, ...A.st.ler('mensagens', [])]));
    for (const m of doUsuario) registrar({ cod: 'MSG-T-' + m.id, tag: m.tag, titulo: m.titulo, texto: [].concat(m.texto).join('\n'), destaque: m.destaque || '', para: dono, reg: dele.reg });
    assert.equal(total(), antes + doUsuario.length, 'a ADM conta sem a pessoa abrir a área');
    for (const m of doUsuario) {
      assert.equal(doGrid(w, papel, dele.reg).filter(x => x.cod === 'MSG-T-' + m.id).length, 1, m.id);
      assert.ok(!tem(w, papel, outro.reg, 'MSG-T-' + m.id), m.id + ' não aparece para ' + outro.reg);
      if (m.destaque) assert.ok(doGrid(w, papel, dele.reg).find(x => x.cod === 'MSG-T-' + m.id).texto.includes(m.destaque), m.id + ' leva o destaque');
    }
  });
}

test('Catálogos: todo destinatário tem para onde ir (usuário, outra role, ADM ou mural da rede)', () => {
  const w = adm();
  const entreRoles = ['Líder', 'líder', 'corretor', 'CORRETOR', 'Correspondente', 'CORRESPONDENTE', 'Responsável'];
  for (const [papel, dono] of Object.entries(DONO)) {
    for (const m of catalogo(w, papel)) {
      for (const para of [].concat(m.para)) assert.ok(para === dono || /^ADM/.test(para) || entreRoles.includes(para) || (para === 'Rede' && m.id === 'CR-11'), papel + ' ' + m.id + ' → ' + para);
    }
  }
});

test('Locatários: o corretor e o correspondente recebem os avisos deles', () => {
  const w = adm();
  const L = w.ApiLocatarios;
  const correspondente = L.correspondentesSpc().find(c => /^COR-/.test(c.id));
  const novo = L.lista().find(r => r.status === 'NOVO LOCATÁRIO – PENDENTE' && !r.correspondente);
  L.atualizar(novo.id, r => { r.d.autoriza_consulta_spc = r.d.autoriza_consulta_spc || true; });
  const envio = Object.entries(L.acoes).find(([, fn]) => /autoriza_consulta_spc/.test(String(fn)) && /\[5\]/.test(String(fn)))[1];
  const ret = envio(novo.id, correspondente.id);
  assert.equal(ret.ok, true, ret.erro);
  assert.ok(tem(w, 'correspondentes', correspondente.id, 'locatarios:LS-0205'));
  const aguarda = L.lista().find(r => r.status === 'APROVADO – AGUARDANDO CORRETOR');
  const corretor = L.corretores.find(c => /^CRT-\d/.test(c.id));
  const a = L.acoes.atribuir(aguarda.id, corretor.id, 'B', 'Nota fictícia');
  assert.equal(a.ok, true, a.erro);
  assert.ok(tem(w, 'corretores', corretor.id, 'locatarios:LS-0213'));
  assert.ok(tem(w, 'locatarios', aguarda.id, 'locatarios:LS-0211'), 'o locatário também recebe');
  const outro = L.corretores.find(c => /^CRT-\d/.test(c.id) && c.id !== corretor.id);
  assert.ok(!tem(w, 'corretores', outro.id, 'locatarios:LS-0213'), 'outro corretor não recebe');
  // O corretor abre a própria área e encontra a mensagem.
  const usuario = pagina('app/dashboard/corretores/index.html', w);
  assert.ok(doGrid(usuario, 'corretores', corretor.id).some(m => m.cod === numero(w, 'locatarios:LS-0213')), 'o número é o mesmo na área dele');
});

test('Corretores: consulta SPC e lembrete chegam ao correspondente; realocação chega ao líder', () => {
  const w = adm();
  const C = w.ApiCorretores;
  const correspondente = w.ApiLocatarios.correspondentesSpc().find(c => /^COR-/.test(c.id)).id;
  const pendente = C.lista().find(r => r.status === 'pendente');
  const enviarSpc = Object.values(C.acoes).find(fn => /'CR-03'/.test(String(fn)));
  const r = enviarSpc(pendente.id, correspondente);
  assert.equal(r.ok, true, r.erro);
  assert.ok(tem(w, 'correspondentes', correspondente, 'corretores:CR-03'));
  C.acoes.verificarPrazos(Date.now() + 25 * 3600000);
  assert.ok(tem(w, 'correspondentes', correspondente, 'corretores:CR-04'), 'lembrete depois de 24 h');
  const lider = w.ApiLideres.lista().find(l => l.status === 'ativo').id;
  C.registrarMensagem({ cod: 'CR-10', titulo: 'Teste', texto: 'Texto', para: 'Líder', reg: pendente.id, lider });
  assert.ok(tem(w, 'lideres', lider, 'corretores:CR-10'));
  assert.ok(!tem(w, 'corretores', pendente.id, 'corretores:CR-10'), 'o corretor não vê o aviso do líder');
});

test('Investidores: o responsável recebe o aviso, seja corretor ou líder', () => {
  const w = adm();
  const I = w.ApiInvestidores;
  const inv = I.lista().find(r => r.status === 'novo');
  const crt = w.ApiCorretores.lista().find(r => r.status === 'ativo' && r.id !== inv.responsavel.id).id;
  const lid = w.ApiLideres.lista().find(r => ['verificado', 'ativo'].includes(r.status) && r.id !== inv.responsavel.id).id;
  for (const [papel, reg] of [['corretores', crt], ['lideres', lid]]) {
    const ret = I.acoes.atribuir(inv.id, reg);
    assert.equal(ret.ok, true, ret.erro);
    assert.ok(tem(w, papel, reg, 'investidores:Cód. 9'), reg);
  }
});

test('Fotógrafos: líder e corretores da cidade recebem; os quatro lembretes automáticos saem uma vez só', () => {
  const w = adm();
  const F = w.ApiFotografos;
  const ST = w.FotografosDados.ST;
  const comLider = F.lista().find(r => r.status === ST.LIDER);
  const ativo = F.lista().find(r => r.status === ST.ATIVO);
  const pendente = F.lista().find(r => r.status === ST.PEND);
  const futuro = Date.now() + 200 * 86400000;
  F.acoes.verificarPrazos(futuro);
  const total = F.mensagens().length;
  F.acoes.verificarPrazos(futuro);
  assert.equal(F.mensagens().length, total, 'não repete');
  assert.ok(tem(w, 'lideres', comLider.lider_id, 'fotografos:LS-0311'));
  assert.ok(tem(w, 'fotografos', pendente.id, 'fotografos:LS-0313'));
  assert.ok(tem(w, 'fotografos', ativo.id, 'fotografos:LS-0320'));
  assert.ok(F.mensagens().some(m => m.cod === 'LS-0309' && m.para === 'ADM'));
  assert.ok(!F.mensagens().some(m => /\{[a-z_]+\}/.test(m.titulo + m.texto)), 'sem campo por preencher');
  // Aprovação: só os corretores ativos das cidades do fotógrafo.
  const corretor = w.ApiCorretores.lista().find(c => c.status === 'ativo');
  const outro = w.ApiCorretores.lista().find(c => c.status === 'ativo' && c.d.cidade_desejada !== corretor.d.cidade_desejada);
  F.atualizar(comLider.id, r => { r.d.cidades_atuacao = [corretor.d.cidade_desejada]; });
  const ret = F.acoes.aprovar(comLider.id, 'Líder ' + comLider.lider);
  assert.ok(!ret.erro, ret.erro);
  assert.ok(tem(w, 'corretores', corretor.id, 'fotografos:LS-0319'));
  assert.ok(!tem(w, 'corretores', outro.id, 'fotografos:LS-0319'));
  assert.ok(tem(w, 'fotografos', comLider.id, 'fotografos:LS-0317'));
});

test('Compradores: comprador, líder e corretor recebem os avisos do cadastro', () => {
  const w = adm();
  const C = w.ApiCompradores;
  const lider = C.lideres().find(l => C.liderados(l.id).length).id;
  const corretor = C.liderados(lider)[0].id;
  const r = C.lista().find(x => x.lider?.id !== lider);
  assert.equal(C.acoes.enviarResumo(r.id, 'Apartamento de 2 quartos', 'Santos').ok, true);
  assert.ok(tem(w, 'compradores', r.id, 'compradores:P1.3'));
  C.acoes.precisaVender(r.id);
  C.acoes.precisaVender(r.id);
  assert.equal(doGrid(w, 'compradores', r.id).filter(m => m.cod === numero(w, 'compradores:P1.5')).length, 1);
  assert.equal(C.acoes.enviarParaLider(r.id, lider).ok, true);
  assert.equal(C.acoes.enviarParaLiderado(r.id, corretor, lider).ok, true);
  assert.ok(tem(w, 'lideres', lider, 'compradores:lider'));
  assert.ok(tem(w, 'corretores', corretor, 'compradores:corretor'));
  assert.ok(!C.mensagens().some(m => /\[[a-z]+\]/.test(m.texto)), 'sem campo por preencher');
});

test('Mensagem lida no cadastro chega lida; quem desmarca no grid continua com ela não lida', () => {
  const w = adm();
  const T = w.ApiTodasMensagens;
  const A = w.ApiAdvogados;
  A.registrarMensagem({ cod: 'T-LIDA', titulo: 'Teste', texto: 'Texto', para: 'advogado', reg: 'ADV-0105' });
  const msg = () => doGrid(w, 'advogados', 'ADV-0105').find(m => m.cod === 'T-LIDA');
  assert.equal(msg().lida, false);
  A.marcarLidas(m => m.cod === 'T-LIDA');
  assert.equal(msg().lida, true);
  T.marcarLida('advogados', 'ADV-0105', msg().id, false);
  assert.equal(msg().lida, false);
});

test('Suporte: as 9 roles enviam, a resposta da ADM volta só para quem pediu', () => {
  const CHAVE = 'lovesale_previa_suporte_v1';
  for (const papel of [...Object.keys(DONO), 'compradores']) {
    const w = pagina('app/dashboard/' + papel + '/index.html');
    const S = w.ApiSuporteArea;
    const [dele, outro] = w.ApiTodasMensagens.usuarios().filter(u => u.papel === papel);
    const pedidos = [['lider', 'E-mail'], ['tecnico', 'Cadastre-se'], ['sugestao', 'Regras'], ['ouvidoria', 'Zap']].map(([tipo, opcao]) => {
      const ret = S.enviar(papel, dele.reg, { tipo, opcao, assunto: 'Assunto', texto: 'Texto', nome: dele.nome });
      assert.ok(ret.pedido, papel + ' ' + tipo + ': ' + ret.erro);
      return ret.pedido;
    });
    // O módulo Suporte da ADM roda com o mesmo estado e responde.
    const a = new JSDOM('<div id="app"></div>', { url: 'http://localhost/app/suporte/index.html', runScripts: 'outside-only' }).window;
    abertas.push(a);
    a.localStorage.setItem(CHAVE, w.localStorage.getItem(CHAVE));
    Object.defineProperty(a.document, 'currentScript', { get: () => ({ src: 'http://localhost/app/suporte/js/1-dados.js' }) });
    const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
    a.eval(['lib/mensagens-codigos.js', 'lib/api/suporte-area.js', 'app/suporte/js/mensagens.js', 'app/suporte/js/1-dados.js'].map(ler).join(';\n') + ';carregar(); window.__s = { S, responder };');
    for (const p of pedidos) {
      const x = a.__s.S.pedidos.find(y => y.id === p.id);
      assert.ok(x, papel + ': a ADM recebe ' + p.tipo);
      a.__s.responder(x, 'ADM', 'Armando', 'Resposta da ADM', ['sugestao', 'ouvidoria'].includes(p.tipo) ? 'RESPONDIDA' : 'RESPONDIDO');
    }
    w.localStorage.setItem(CHAVE, JSON.stringify(a.__s.S));
    assert.equal(S.naoLidas(papel, dele.reg), 4, papel + ': 4 respostas novas');
    assert.equal(S.obter(papel, dele.reg, pedidos[0].id).respostas[0].texto, 'Resposta da ADM');
    assert.equal(S.naoLidas(papel, outro.reg), 0, papel + ': outro usuário não recebe');
  }
});
