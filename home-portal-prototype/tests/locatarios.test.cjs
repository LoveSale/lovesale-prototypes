/* Teste local de fluxo DOM. Depende do jsdom em ../../love-sale/frontend/node_modules (PC de desenvolvimento).
  Rode na raiz: node Cadastros/tests/locatarios.test.cjs. Não substitui o teste visual no navegador. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const raiz = path.resolve(__dirname, '..'), erros = [];
const tick = () => new Promise(resolve => setTimeout(resolve, 25));
function pagina(rel) {
  const file = path.join(raiz, rel), html = fs.readFileSync(file, 'utf8'), vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => { };
  dom.window.HTMLElement.prototype.scrollIntoView = () => { };
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g))
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  return dom;
}
const click = (w, act, extra = '') => { const el = w.document.querySelector('[data-act="' + act + '"]' + extra); assert.ok(el, act + extra); el.click(); };
const D6 = d => d.nome_completo && d.cidade_busca && d.tipo_garantia && d.rg && d.ref_pessoal_nome && d.canais;
async function main() {
  const dom = pagina('app/dashboard/locatarios/index.html'), w = dom.window;
  await tick();
  click(w, 'bv-criar');
  await tick();
  w.LS.app.preencher();
  click(w, 'aceitar-convite');
  await tick();
  click(w, 'lsm-fechar');
  const API = w.ApiLocatarios, A = API.acoes, S = w.LocatariosDados.ST, V = w.ValidacaoLocatarios;
  assert.equal(w.LocatariosMensagens.length, 28);
  assert.ok(!w.LocatariosMensagens.find(m => m.id === 'LS-0226').texto.endsWith('?'));
  const msgAntiga = w.LS.ui.mensagens({ categorias: [], formatar: true,
    itens: [{ titulo: 'Teste', texto: '*SEU CORRETOR DE LOCAÇÃO:*', tag: 'AVISOS' }] });
  assert.match(msgAntiga, /<b>SEU CORRETOR DE LOCAÇÃO:<\/b>/);
  assert.equal(w.LS.mascara('rg', '457218903'), '45.721.890-3');
  assert.match(w.location.hash, /locatario/);
  click(w, 'avancar');
  assert.ok(w.document.querySelector('.tem-erro'), 'básico vazio não avança');
  for (const slug of ['locatario', 'imovel', 'garantia']) {
    assert.match(w.location.hash, new RegExp(slug));
    if (slug === 'imovel') {
      // Cadastro básico unificado (18/12/2026): renda e moradores ficam na etapa Imóvel.
      click(w, 'avancar');
      assert.match(w.document.body.textContent, /RL-08/);
      assert.match(w.document.body.textContent, /Renda do titular/);
      assert.match(w.document.body.textContent, /Renda do cônjuge ou parceiro\(a\)/);
      assert.doesNotMatch(w.document.body.textContent, /Profissão do marido|Profissão da esposa/);
    }
    w.LS.app.preencher();
    if (slug === 'imovel') {
      assert.ok(w.document.querySelector('.linha [data-act="loc-mor-add"]'));
      click(w, 'loc-mor-add');
      assert.equal(w.document.querySelectorAll('.linha-repetivel').length, 2);
      assert.ok(w.document.querySelector('.linha-repetivel [data-loc-mor="idade"]'));
      w.document.querySelector('[data-act="loc-mor-del"][data-i="1"]').click();
    }
    if (slug === 'imovel') {
      assert.ok(w.document.querySelector('.valor-calculado[data-loc-pct]'));
      const selecionar = (campo, valor) => {
        w.document.querySelector('[data-act="dd"][data-f="' + campo + '"]').click();
        w.document.querySelector('[data-act="dd-op"][data-f="' + campo + '"][data-v="' + valor + '"]').click();
      };
      selecionar('cidade_busca', 'Guarujá');
      // Bairros (22/12/2026): uma lista só, com busca, que continua aberta para escolher os três.
      const bairros = () => Object.values(w.ApiLocatarios.st.ler('rascunhos', {}))[0].d.bairros_busca;
      const marcar = b => w.document.querySelector('[data-act="dd-varias"][data-f="bairros_busca"][data-v="' + b + '"]').click();
      w.document.querySelector('[data-act="dd"][data-f="bairros_busca"]').click();
      marcar('Enseada');
      marcar('Tombo');
      const busca = w.document.querySelector('[data-dd-busca="bairros_busca"]');
      busca.value = 'Bairro Novo';
      busca.dispatchEvent(new w.Event('input', { bubbles: true }));
      marcar('Bairro Novo');
      assert.deepEqual([...bairros()], ['Enseada', 'Tombo', 'Bairro Novo'], 'escolhe vários e adiciona o que não está na lista');
      marcar('Astúrias');
      assert.equal(bairros().length, 3, 'o 4º bairro é bloqueado');
      w.document.querySelector('[data-act="dd-tirar"][data-v="Tombo"]').click();
      assert.deepEqual([...bairros()], ['Enseada', 'Bairro Novo']);
      selecionar('cidade_busca', 'Santos');
      assert.equal(bairros().length, 0, 'trocar a cidade limpa os bairros');
      w.LS.app.preencher();
    }
    if (slug === 'garantia') {
      const titulos = [...w.document.querySelectorAll('.sec-t')].map(x => x.textContent);
      assert.ok(titulos.some(x => x.startsWith('PARTE 2 · INFORMAÇÕES')));
      // Os aceites da rede e do SPC vieram do básico (cadastro básico unificado, 18/12/2026).
      assert.ok(titulos.some(x => x.startsWith('PARTE 3 · ACEITES')));
      assert.ok(!titulos.some(x => x.startsWith('PARTE 4')));
    }
    click(w, 'avancar');
    await tick();
    if (slug === 'locatario') {
      // Fim do Cadastro Básico (18/12/2026): mensagem padrão › coração do fundador › etapa seguinte.
      assert.match(w.document.body.textContent, /Recebemos seu cadastro básico/);
      click(w, 'lsm-fechar');
      assert.match(w.document.body.textContent, /FICAMOS MUITO CONTENTES/);
      click(w, 'cor-continuar');
      await tick();
    }
  }
  // Padrão de 17/12/2026: sem parada no básico, o locatário segue direto para as etapas 4 a 6.
  assert.equal(API.st.ler('sessao', {}).reg, undefined, 'nada é enviado antes das seis etapas');
  for (const slug of ['pessoais', 'referencias', 'comunicacao']) {
    assert.match(w.location.hash, new RegExp(slug));
    w.LS.app.preencher();
    if (slug === 'pessoais') {
      assert.equal(w.document.querySelectorAll('.campo.trav .ast').length, 0);
      w.fetch = async () => ({ ok: true, json: async () => ({ logradouro: 'Rua de Teste', bairro: 'Gonzaga', localidade: 'Santos', uf: 'SP' }) });
      const cep = w.document.querySelector('[data-f="cep"]'); cep.value = '11060003';
      cep.dispatchEvent(new w.Event('input', { bubbles: true })); await tick();
      assert.equal(w.document.querySelector('[data-f="logradouro"]').value, 'Rua de Teste');
    }
    if (slug === 'comunicacao') {
      const escolher = (campo, valor) => w.document.querySelector('[data-f="' + campo + '"][data-v="' + valor + '"]').click();
      escolher('ofertas_zap', 'Não'); assert.equal(w.document.querySelector('[data-f="frequencia_ofertas"]'), null);
      escolher('decisor', 'Sim'); assert.ok(w.document.querySelector('[data-f="decisor_whatsapp"]'));
      w.LS.app.preencher(); escolher('decisor', 'Não'); assert.equal(w.document.querySelector('[data-f="decisor_whatsapp"]'), null);
    }
    click(w, 'avancar');
    await tick();
  }
  assert.match(w.location.hash, /resumo/);
  assert.equal(w.document.querySelector('.rs-guia-fim, .rs-topo'), null);
  for (const id of ['aceite_lgpd', 'aceite_termos_rede', 'autoriza_consulta_spc'])
    assert.ok(w.document.querySelector('[data-f="' + id + '"]').checked, id + ' vem marcado da etapa');
  click(w, 'loc-enviar-perfil');
  await tick();
  assert.equal(w.location.hash, '#/area');
  const id = API.st.ler('sessao', {}).reg;
  assert.ok(id);
  const reg = () => API.obter(id);
  assert.equal(reg().status, S.NOVO);
  assert.equal(reg().completo, true);
  assert.ok(D6(reg().d), 'as seis etapas chegam juntas');
  assert.ok(w.document.querySelector('#app > .mensagem-cadastro .lsm-carta'));
  click(w, 'lsm-fechar');
  assert.ok(w.document.querySelector('.area-trabalho-pessoal .area-hero'));
  assert.ok(w.document.querySelector('main [data-v="ver-cadastro"]'));
  assert.equal(w.document.querySelector('[data-act="loc-retomar"]'), null);
  assert.equal(A.aprovarBasico(id).ok, false);
  assert.equal(A.liberar(id).ok, false);
  assert.equal(A.enviarVerificacao(id, 'Sérgio Almeida').ok, true);
  assert.equal(A.resultadoSPC(id, 'Nada consta').ok, true);
  assert.equal(A.aprovarBasico(id).ok, false);
  assert.equal(A.resultadoRenda(id, 'Conferida').ok, true);
  assert.equal(A.aprovarBasico(id).ok, true);
  assert.equal(reg().status, S.AGU);
  assert.equal(A.atribuir(id, 'CRT-0002', 'A').ok, false);
  assert.equal(A.atribuir(id, 'CRT-0001', 'A').ok, true);
  assert.ok(!API.mensagens().find(m => m.cod === 'LS-0211' && m.reg === id).texto.includes('*'));
  assert.equal(API.mensagens().some(m => m.cod === 'LS-0212' && m.reg === id), false, 'sem pedido para completar o perfil');
  assert.equal(reg().status, S.COMPLETO, 'com o corretor indicado, segue direto para a conferência da garantia');
  w.LS.render();
  await tick();
  assert.ok(w.document.querySelector('.coracao, .lsm-coracao, [data-act="cor-continuar"]'), 'coração do fundador na primeira visita');
  click(w, 'cor-continuar');
  await tick();
  assert.match(w.document.querySelector('.aviso-cadastro').textContent, /escolher um imóvel para locação/);
  assert.equal(A.atribuir(id, 'CRT-0001', 'A').ok, false);
  assert.equal(A.liberar(id).ok, false);
  assert.equal(A.conferirGarantia(id).ok, true);
  assert.equal(A.liberar(id).ok, true);
  assert.equal(reg().status, S.LOC);
  w.LS.render();
  assert.equal(w.document.querySelector('.statusbox'), null, 'aprovado não mostra a barra de status');
  assert.equal(w.document.querySelector('.aviso-cadastro'), null);
  assert.ok(reg().venc > Date.now());
  assert.equal(A.proposta(id, 'IMV-0350').ok, false);
  assert.equal(A.aceitar(id).ok, true);
  assert.equal(A.proposta(id, 'IMV-0350').ok, true);
  assert.ok(V.etapa(2, { ...reg().d, autoriza_consulta_spc: false }).autoriza_consulta_spc, 'autorização SPC em Garantia');
  assert.equal(A.enviarBasico(reg().d).ok, false);
  assert.ok(V.etapa(1, { ...reg().d, cidade_busca: 'Campinas' }).cidade_busca);
  const adm = pagina('dashboard-adm/index.html'), a = adm.window;
  await tick();
  for (let i = 0; i < w.localStorage.length; i++) {
    const k = w.localStorage.key(i);
    a.localStorage.setItem(k, w.localStorage.getItem(k));
  }
  assert.ok(a.LocatariosDados.cidades.every(c => a.ApiLocatarios.corretores.some(x => x.cidade === c)));
  a.LS.ir('locatarios/completos'); await tick();
  const linhaPerfil = a.document.querySelector('[data-act="loc-garantia"][data-id="LOC-0004"]').closest('tr');
  assert.equal(linhaPerfil.querySelectorAll('.gb.proxima').length, 0);
  assert.equal(linhaPerfil.querySelector('[data-act="loc-garantia"]').dataset.act, 'loc-garantia');
  assert.equal(linhaPerfil.querySelector('[data-acao="loc-atribuir"]').dataset.act, 'g-bloq');
  assert.match(linhaPerfil.querySelector('[data-acao="loc-atribuir"]').dataset.motivo, /garantia/i);
  assert.equal(linhaPerfil.querySelectorAll('.gb').length, 12);
  assert.equal(linhaPerfil.querySelector('.loc-imovel').children.length, 3, 'imóvel em tipo, dormitórios e valor');
  assert.equal(linhaPerfil.querySelector('.loc-renda').children.length, 3, 'renda em resultado, percentual e valor');
  assert.equal(a.ApiLocatarios.acoes.conferirGarantia('LOC-0004').ok, true);
  a.LS.render();
  const linhaConferida = a.document.querySelector('[data-act="loc-atribuir"][data-id="LOC-0004"]').closest('tr');
  assert.equal(linhaConferida.querySelectorAll('.gb').length, 12);
  assert.equal(linhaConferida.querySelector('[data-acao="loc-garantia"]').dataset.act, 'g-bloq');
  assert.ok(!linhaConferida.querySelector('[data-acao="loc-garantia"]').classList.contains('feito'), 'azul suave só depois do clique do gestor');
  assert.equal(linhaConferida.querySelectorAll('.gb.proxima').length, 0);
  assert.equal(a.ApiLocatarios.acoes.aprovarBasico('LOC-0003').ok, true);
  a.LS.ir('locatarios/escolher-corretor');
  await tick();
  a.document.querySelector('[data-act="loc-atribuir"][data-id="LOC-0003"]').click();
  assert.ok(a.document.querySelector('#modal.modal-formulario .mc-largo'));
  assert.doesNotMatch(a.document.querySelector('#modal').textContent, /Informe o registro fictício/);
  const chip = v => a.document.querySelector('[data-f="loc_opcao"][data-v="' + v + '"]').click();
  const abrirLista = () => a.document.querySelector('[data-act="dd"][data-f="loc_corretor"]').click();
  chip('Corretor de locação da área');
  abrirLista();
  assert.ok(a.document.querySelectorAll('[data-act="dd-op"][data-f="loc_corretor"]').length >= 1);
  a.document.querySelector('[data-act="dd-op"][data-f="loc_corretor"]').click();
  chip('Corretor da rede');
  abrirLista();
  assert.ok(a.document.querySelectorAll('[data-act="dd-op"][data-f="loc_corretor"]').length >= 16);
  chip('Rede Love Sale · Armando Ferrari Neto');
  abrirLista();
  assert.equal(a.document.querySelectorAll('[data-act="dd-op"][data-f="loc_corretor"]').length, 1);
  a.document.querySelector('[data-act="dd-op"][data-f="loc_corretor"]').click();
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(a.ApiLocatarios.obter('LOC-0003').corretor.id, 'CRT-FUNDADOR');
  for (const rota of ['locatarios', 'locatarios/novos', 'locatarios/verificacoes', 'locatarios/completos', 'locatarios/corretor',
    'locatarios/ficha/' + id, 'locatarios/corretor-ficha/' + id, 'locatarios/mensagens', 'locatarios/mensagens-padrao']) {
    a.LS.ir(rota);
    await tick();
    assert.ok(a.document.querySelector('#app').textContent.trim(), rota);
    if (rota === 'locatarios/ficha/' + id) {
      const ficha = a.document.querySelector('#app');
      const cpf = reg().d.cpf;
      assert.ok(ficha.textContent.includes(a.LS.mascarar('cpf', cpf)));
      assert.ok(!ficha.textContent.includes(cpf));
      click(a, 'ficha-dados');
      assert.ok(ficha.textContent.includes(cpf));
    }
    if (rota.includes('corretor-ficha'))
      assert.doesNotMatch(a.document.querySelector('#app').textContent, /Renda do titular|Renda do cônjuge|CPF do fiador|Consulta SPC/);
    if (rota.includes('corretor-ficha')) {
      assert.ok(!a.document.querySelector('#app').textContent.includes(reg().d.cpf));
      assert.equal(a.document.querySelector('[data-act="ficha-dados"], [data-act="ficha-documentos"]'), null);
    }
  }
  // ---------- Fase 3 · Líderes elegíveis (Líder também é CORRETOR), sugestão do indicador ?ref= e SPC pela fila ----------
  const LA = a.ApiLocatarios, LI = a.ApiLideres, Q = a.ApiCorrespondentes.consultas, cor = a.ApiCorrespondentes.vitrine()[0];
  const elegiveis = LA.corretores.map(c => c.id);
  assert.ok(elegiveis.includes('LID-0001') && elegiveis.includes('LID-0002'), 'Líderes VERIFICADO/ATIVO elegíveis');
  assert.ok(!elegiveis.includes('LID-0003') && !elegiveis.includes('LID-0004'), 'Líder em ajuste/análise fora');
  LI.atualizar('LID-0002', x => { x.d.cidade_atuacao = 'Santos'; });
  const lid2 = LA.corretores.find(c => c.id === 'LID-0002');
  assert.ok(lid2.lider && lid2.especialidades.includes('Locação'), 'matriz de Locação do Líder vira especialidade Locação');
  assert.ok(LA.locacaoDaArea(lid2, 'Santos'), 'Líder de locação da área entra na opção A');
  const basicoDe = (n, extra) => {
    const ex = LA.exemplo(n), d = {};
    for (const f of [0, 1, 2].flatMap(i => a.ValidacaoLocatarios.campos(i))) if (ex[f.id] !== undefined) d[f.id] = ex[f.id];
    return { ...d, ...ex, cpf: a.LS.cpfTeste(478699000 + n), email: 'fase3-' + n + '@example.invalid', ...extra };
  };
  const conv = { origem_cadastro: a.LS.convite.ORIGEM, origem_ref: true };
  const viaLid = LA.acoes.enviarBasico(basicoDe(7, { ...conv, indicador_codigo: 'LID-0002' }));
  assert.equal(viaLid.ok, true, viaLid.erro);
  let sug = LA.sugestao(LA.obter(viaLid.id));
  assert.equal(sug.id, 'LID-0002');
  assert.equal(sug.opcao, 'A');
  // CRT do convite sem especialidade Locação: sugerido na opção B
  const crtSemLoc = LA.corretores.find(c => !c.lider && c.id !== 'CRT-FUNDADOR' && !c.especialidades.includes('Locação'));
  const viaCrt = LA.acoes.enviarBasico(basicoDe(8, { ...conv, indicador_codigo: crtSemLoc.id }));
  assert.equal(LA.sugestao(LA.obter(viaCrt.id)).opcao, 'B');
  // indicador não elegível (Líder em análise): sem sugestão
  const viaLid4 = LA.acoes.enviarBasico(basicoDe(9, { ...conv, indicador_codigo: 'LID-0004' }));
  assert.equal(LA.sugestao(LA.obter(viaLid4.id)), null);
  // SPC pela fila do Correspondente (consentimento do Básico)
  assert.equal(LA.acoes.enviarVerificacao(viaLid.id, cor.nome).ok, true);
  const spc = Q.daOrigem('locatarios', viaLid.id);
  assert.ok(spc && spc.tipo === 'SPC' && spc.status === 'aguardando', 'pedido SPC na fila');
  assert.equal(Q.responderSPC(spc.id, { resultado: 'SEM_RESTRICOES', correspondente_id: cor.id }).ok, true);
  assert.equal(LA.obter(viaLid.id).spc, 'Nada consta', 'resposta da fila devolvida ao locatário');
  assert.equal(LA.acoes.resultadoRenda(viaLid.id, 'Conferida').ok, true);
  assert.equal(LA.acoes.aprovarBasico(viaLid.id).ok, true);
  // ADM: modal já vem com a opção A e o Líder do convite
  a.LS.ir('locatarios/escolher-corretor');
  await tick();
  a.document.querySelector('[data-act="loc-atribuir"][data-id="' + viaLid.id + '"]').click();
  assert.match(a.document.querySelector('#modal').textContent, /Sugestão: indicador do convite LID-0002 \(Líder\)/);
  assert.ok(a.document.querySelector('[data-f="loc_opcao"][data-v="Corretor de locação da área"]').classList.contains('on'));
  abrirLista();
  const opsA = [...a.document.querySelectorAll('[data-act="dd-op"][data-f="loc_corretor"]')].map(x => x.textContent);
  assert.match(opsA[0], /LID-0002 · Líder/, 'indicador no topo');
  a.document.querySelector('[data-act="dd-op"][data-f="loc_corretor"]').click();
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter(viaLid.id).corretor.id, 'LID-0002');
  assert.equal(LA.obter(viaLid.id).corretor.lider, true);
  // Grid 4: ver como o Líder
  a.LS.ir('locatarios/corretor');
  await tick();
  assert.ok([...a.document.querySelectorAll('[data-loc-corretor] option')].some(o => o.value === 'LID-0002' && /Líder/.test(o.textContent)));
  a.LS.adm.estado('locatarios').verComo = 'LID-0002';
  a.LS.render();
  assert.ok(a.document.querySelector('[data-id="' + viaLid.id + '"]'), 'Grid 4 do Líder mostra o locatário');
  a.LS.adm.estado('locatarios').verComo = '';
  const novo = 'LOC-0001', ativo = 'LOC-0005', atraso = 'LOC-0007', rede = 'LOC-0008', vencido = 'LOC-0012';
  const acoes = LA.acoes;
  const botao = (acao, codigo = novo) => a.document.querySelector('[data-act="loc-' + acao + '"][data-id="' + codigo + '"], ' +
    '[data-acao="loc-' + acao + '"][data-id="' + codigo + '"]');
  const modal = () => a.document.getElementById('modal');
  a.LS.ir('locatarios/novos');
  await tick();
  assert.equal(botao('enviar-spc').dataset.act, 'loc-enviar-spc');
  assert.equal(botao('analisar-renda').dataset.act, 'loc-analisar-renda');
  // Botão SPC (11/12/2026): primeiro a escolha entre registrar pela ADM ou encaminhar ao correspondente.
  botao('enviar-spc').click();
  assert.match(modal().textContent, /Encaminhar ao correspondente.*Registrar resultado \(ADM\)/);
  modal().querySelector('[data-act="mbotao"][data-i="1"]').click();
  await tick();
  assert.equal(modal().querySelector('[data-f="loc_verificacao"], [data-f="loc_renda"]'), null);
  modal().querySelector('[data-act="dd"][data-f="loc_correspondente"]').click();
  const superadmin = modal().querySelector('[data-act="dd-op"][data-f="loc_correspondente"]');
  assert.match(superadmin.textContent, /^SUPERADMIN · Superadmin/);
  superadmin.click();
  click(a, 'mbotao', '[data-i="0"]');
  const consulta = Q.daOrigem('locatarios', novo);
  assert.equal(consulta.correspondente_id, 'SUPERADMIN');
  a.LS.ir('locatarios/verificacoes');
  await tick();
  assert.equal(botao('resultado-spc'), null);
  assert.match(botao('analisar-renda').closest('tr').textContent, /AguardandoSuperadmin/);
  assert.equal(botao('analisar-renda').dataset.act, 'loc-analisar-renda');
  LA.atualizar(novo, r => { r.d.profissao_esposa = 'Arquiteta'; r.d.renda_bruta_esposa = 'R$ 3.500,00'; });
  botao('analisar-renda').click();
  const resumo = modal().querySelector('.fc-campos');
  const dados = LA.obter(novo).d, camposLoc = a.LocatariosCampos;
  for (const valor of [novo, dados.nome_completo, dados.profissao_marido, dados.renda_bruta_marido, dados.profissao_esposa,
    dados.renda_bruta_esposa, LA.moeda(camposLoc.renda(dados)), dados.tipo_imovel, dados.cidade_busca, dados.valor_total_max,
    dados.moradores[0].nome, dados.moradores[0].parentesco, dados.moradores[0].idade + ' anos', dados.tipo_garantia])
    assert.ok(resumo.textContent.includes(valor), valor);
  assert.equal(resumo.querySelector('.s-' + camposLoc.cor(dados)).textContent, camposLoc.percentual(dados));
  modal().querySelector('[data-f="loc_renda"][data-v="Conferida"]').click();
  click(a, 'mbotao', '[data-i="0"]');
  // A ADM aprova direto com a renda conferida, sem esperar o SPC do correspondente (decisão de 11/12/2026).
  assert.equal(botao('aprovar').dataset.act, 'loc-aprovar');
  assert.equal(Q.responderSPC(consulta.id, { resultado: 'SEM_RESTRICOES', correspondente_id: 'SUPERADMIN' }).ok, true);
  assert.equal(LA.obter(novo).spc, 'Nada consta');
  a.LS.render();
  assert.equal(botao('aprovar').dataset.act, 'loc-aprovar');
  // O fluxo anterior permitia registrar a renda antes de encaminhar a consulta.
  LA.atualizar(novo, r => { r.status = S.VERIF; r.spc = ''; r.correspondente = ''; });
  a.LS.render();
  assert.equal(botao('enviar-spc').dataset.act, 'loc-enviar-spc');
  a.LS.ir('locatarios/ficha/' + novo);
  await tick();
  assert.equal(botao('enviar-spc').dataset.act, 'loc-enviar-spc');
  assert.equal(botao('resultado-spc'), null);
  assert.equal(acoes.prorrogar(rede).ok, false);
  assert.equal(LA.obter(rede).prazo ?? null, null);
  assert.equal(acoes.prorrogar(atraso).ok, true);
  assert.ok(LA.obter(atraso).prazo > Date.now());
  assert.equal(acoes.prorrogar(atraso).ok, false);
  assert.equal(acoes.recusar(atraso, 'Renda').ok, true);
  assert.equal(acoes.aceitar(atraso).ok, false);
  assert.equal(acoes.reabrir(atraso, 'Renda esclarecida.').r.status, S.COMPLETO, 'cadastro completo volta à conferência da garantia');
  // Escolher corretor também tem saída; motivos fora de SPC/Renda/Garantia exigem explicação.
  assert.equal(acoes.recusar('LOC-0006', 'Desistência do locatário').ok, false);
  assert.equal(acoes.recusar('LOC-0006', 'Desistência do locatário', 'Alugou por outra imobiliária.').ok, true);
  assert.match(LA.obter('LOC-0006').motivo, /Desistência.*outra imobiliária/);
  // Abrir em Meus locatários não aceita o atendimento; Aceitar é um botão próprio.
  const semAceite = 'LOC-0013';
  a.LS.ir('locatarios/corretor');
  await tick();
  botao('abrir-corretor', semAceite).click();
  await tick();
  assert.equal(LA.obter(semAceite).aceitoEm ?? null, null);
  botao('aceitar', semAceite).click();
  click(a, 'mbotao', '[data-i="0"]');
  assert.ok(LA.obter(semAceite).aceitoEm);
  assert.ok(!LA.obter(novo).hist.some(([, t]) => t.includes('cartão de contato')));
  a.LS.ir('locatarios/ficha/' + novo);
  await tick();
  botao('zap').click();
  assert.ok(LA.obter(novo).hist.some(([, t]) => t.includes('cartão de contato')));
  assert.ok(LA.obter(novo).hist.some(([, t]) => t.includes('análise de renda')));
  assert.ok(LA.obter(novo).hist.some(([, t]) => t.includes('abriu a ficha')));
  a.LS.fecharModal();
  assert.equal(acoes.inativar(ativo, ' ').ok, false);
  assert.equal(acoes.inativar(ativo, 'Locação suspensa a pedido do titular.').ok, true);
  assert.equal(LA.grupoCadastro(LA.obter(ativo)), 'recusados');
  assert.equal(acoes.proposta(ativo, 'IMV-1234').ok, false);
  assert.equal(acoes.reabrir(ativo, '').ok, false);
  assert.equal(acoes.reabrir(ativo, 'Titular retomou a busca.').r.status, S.COMPLETO);
  assert.equal(acoes.liberar(ativo).ok, false);
  assert.match(LA.obter(ativo).hist.at(-1)[1], /Armando \(ADM\).*reabriu.*Titular retomou/);
  assert.equal(acoes.reabrir(vencido, 'Solicitou nova conferência.').r.status, S.COMPLETO);

  // Armazenamento anterior com um cadastro manual ocupando o código de um novo exemplo.
  const antigos = LA.lista().filter(r => Number(r.id.slice(4)) <= 5);
  const manual = { ...LA.obter(viaLid.id), id: 'LOC-0006', exemplo: undefined };
  LA.gravarLista([...antigos, manual]);
  LA.sincronizarExemplos();
  const migrados = LA.lista();
  assert.equal(JSON.stringify(LA.obter(manual.id)), JSON.stringify(manual));
  assert.equal(new Set(migrados.map(r => r.id)).size, migrados.length);
  assert.ok(migrados.some(r => r.id !== manual.id && r.exemplo === manual.id));
  LA.sincronizarExemplos();
  assert.equal(JSON.stringify(LA.lista()), JSON.stringify(migrados));

  // SuperADM sem depender do Correspondente (decisão de 11/12/2026).
  const SL = a.LocatariosDados.ST;
  // Dois exemplos voltam a NOVO, sem verificações, para simular cadastros recém-chegados.
  const recemChegado = id => LA.atualizar(id, r => Object.assign(r, { status: SL.NOVO, fase: 'basico', spc: '', renda: '', correspondente: '',
    consultaId: '', d: { ...r.d, autoriza_consulta_spc: true } }));
  const [idSem, idCom] = LA.lista().slice(-2).map(r => r.id);
  recemChegado(idSem);
  recemChegado(idCom);
  const semSpc = LA.obter(idSem);
  assert.equal(LA.acoes.aprovarBasico(semSpc.id).ok, false, 'sem renda conferida não aprova');
  assert.equal(LA.acoes.resultadoRenda(semSpc.id, 'Conferida').ok, true);
  assert.equal(LA.acoes.aprovarBasico(semSpc.id).ok, true, 'renda conferida: aprova sem SPC');
  assert.equal(LA.obter(semSpc.id).aprovadoSemSpc, true);
  assert.match(LA.obter(semSpc.id).hist.at(-1)[1], /aprovado sem consulta SPC/);
  const comSpc = LA.obter(idCom);
  assert.equal(LA.acoes.resultadoSPC(comSpc.id, 'Restrição').ok, true, 'a ADM registra o SPC sem correspondente');
  assert.equal(LA.obter(comSpc.id).correspondente, 'ADM (consulta direta)');
  assert.equal(LA.acoes.resultadoRenda(comSpc.id, 'Conferida').ok, true);
  assert.equal(LA.acoes.aprovarBasico(comSpc.id).ok, false, 'SPC com restrição bloqueia a aprovação');
  assert.deepEqual(erros, []);
  dom.window.close();
  adm.window.close();
  console.log('OK · Locatários: seis etapas, verificações, corretor, garantia, validade, grids, restrição de campos e Fase 3 (Líderes elegíveis A/B/Grid 4, ' +
    'sugestão do indicador ?ref=, SPC pela fila do Correspondente).');
}
main().catch(e => { console.error(e); process.exit(1); });
