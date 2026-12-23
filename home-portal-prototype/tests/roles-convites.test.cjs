/* Teste local (Fase 1 da reestruturação de roles): helper de roles e convites do kit (?ref=CODIGO),
   entrada aberta nos módulos não exclusivos e fila compartilhada de consultas SPC/crédito em Correspondentes.
   Depende do jsdom em ../../love-sale/frontend/node_modules (PC de desenvolvimento). Não substitui o teste no navegador. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const raiz = path.resolve(__dirname, '..'), erros = [];
const tick = () => new Promise(resolve => setTimeout(resolve, 25));
function pagina(rel, busca = '') {
  const file = path.join(raiz, rel), html = fs.readFileSync(file, 'utf8'), vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + busca, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => { };
  dom.window.HTMLElement.prototype.scrollIntoView = () => { };
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g))
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  return dom;
}
const click = (w, act) => { const el = w.document.querySelector('[data-act="' + act + '"]'); assert.ok(el, act); el.click(); };
async function criarConta(w) {
  click(w, 'bv-criar');
  await tick();
  w.document.getElementById('c_email').value = 'convidado.teste@example.invalid';
  w.document.getElementById('c_senha').value = 'senha-teste-1';
  w.document.getElementById('c_senha2').value = 'senha-teste-1';
  click(w, 'aceitar-convite');
  await tick();
}
async function main() {
  // ---------- 1. helper do kit ----------
  const adm = pagina('dashboard-adm/index.html'), a = adm.window, LS = a.LS;
  await tick();
  assert.deepEqual([...LS.roles.deCodigo('LID-0001')], ['CORRETOR', 'LIDER']);
  assert.deepEqual([...LS.roles.deCodigo('crt-5')], ['CORRETOR']);
  assert.equal(LS.convite.normalizar('CR-0005'), 'CRT-0005');
  assert.equal(LS.convite.normalizar('Fulano'), '');
  assert.equal(LS.roles.podeConvidar('ADM', 'lideres'), true);
  assert.equal(LS.roles.podeConvidar('LID-0001', 'lideres'), false);
  assert.equal(LS.roles.podeConvidar('CRT-0001', 'advogados'), false);
  assert.equal(LS.roles.podeConvidar('CRT-0001', 'corretores'), true);
  assert.match(LS.convite.link('LID-0001', 'corretores'), /app\/dashboard\/corretores\/index\.html\?ref=LID-0001$/);
  assert.equal(LS.convite.link('CRT-0001', 'lideres'), '');
  assert.equal(LS.roles.resolver('LID-0001').ativo, true);
  assert.ok(LS.roles.resolver('CRT-0001').nome);
  assert.equal(LS.roles.resolver('LID-9999'), null);
  // o link nunca leva o nome de quem convida
  assert.doesNotMatch(LS.convite.link('LID-0001', 'corretores'), new RegExp(LS.roles.resolver('LID-0001').nome.split(' ')[0]));

  // ---------- 2. entrada aberta (sem convite) ----------
  for (const mod of ['advogados', 'correspondentes', 'fotografos', 'locatarios', 'investidores', 'corretores']) {
    const p = pagina('app/dashboard/' + mod + '/index.html'), w = p.window;
    await tick();
    assert.match(w.document.body.textContent, /CADASTRO ABERTO/, mod + ': entrada aberta');
    assert.ok(w.document.querySelector('[data-act="bv-criar"]'), mod + ': botão para começar');
  }
  const lid = pagina('app/dashboard/lideres/index.html');
  await tick();
  assert.doesNotMatch(lid.window.document.body.textContent, /CADASTRO ABERTO/, 'Líderes continua só por convite');

  // ---------- 3. ?ref= preenche origem + indicador_codigo travado (só o código) ----------
  const cr = pagina('app/dashboard/corretores/index.html', '?ref=LID-0001'), cw = cr.window;
  await tick();
  assert.match(cw.document.body.textContent, /Código do convite: LID-0001/);
  await criarConta(cw);
  const d = JSON.parse(cw.localStorage.getItem('ls-corretores-v1:rascunhos'))['convidado.teste@example.invalid'].d;
  assert.equal(d.origem, 'Convite / Indicação da rede');
  assert.equal(d.indicador_codigo, 'LID-0001');
  assert.equal(d.origem_ref, true);
  assert.ok(cw.document.querySelector('.campo.trav'), 'código travado na tela');
  assert.match(cw.document.body.textContent, /LID-0001/);
  const nomeLider = LS.roles.resolver('LID-0001').nome;
  assert.doesNotMatch(cw.document.body.textContent, new RegExp(nomeLider), 'tela pública sem o nome do convidante');
  // código que não pode convidar o módulo é ignorado (Corretor não convida Advogado)
  const adv = pagina('app/dashboard/advogados/index.html', '?ref=CRT-0001');
  await tick();
  assert.match(adv.window.document.body.textContent, /CADASTRO ABERTO/);
  // validação do campo digitável
  const campos = LS.convite.campos({ modulo: 'locatarios' }), cod = campos.find(f => f.id === 'indicador_codigo');
  assert.equal(cod.valida('LID-0001'), '');
  assert.ok(cod.valida('ABC'));
  assert.equal(LS.mascara('ref', 'lid-0001 x'), 'LID-0001');
  // "Outro" abre o campo de texto obrigatório (origem_outro); some quando veio por convite
  const outro = campos.find(f => f.id === 'origem_outro');
  assert.ok(outro.se({ origem: 'Outro' }) && !outro.se({ origem: 'Corretor' }) && !outro.se({ origem: 'Outro', origem_ref: true }));
  assert.ok(LS.campos.validar(campos, { origem: 'Outro' }).origem_outro, 'Outro sem texto é erro');
  assert.equal(LS.campos.validar(campos, { origem: 'Outro', origem_outro: 'Feira de imóveis' }).origem_outro, undefined);

  // ---------- 4. fila compartilhada: SPC de Locatários ----------
  const Q = a.ApiCorrespondentes.consultas, L = a.ApiLocatarios, S = a.LocatariosDados.ST;
  const cor = a.ApiCorrespondentes.vitrine()[0];
  assert.ok(cor, 'há correspondente ATIVO');
  const loc = L.lista().find(r => r.status === S.NOVO && r.d.autoriza_consulta_spc && !r.correspondente);
  assert.ok(loc, 'locatário novo com aceite SPC');
  const pedido = consentimento => ({ tipo: 'SPC', modulo: 'locatarios', ref_id: loc.id, nome: 'X', cpf: loc.d.cpf, consentimento });
  assert.equal(Q.solicitar(pedido(false)).ok, false, 'sem consentimento');
  assert.equal(L.acoes.enviarVerificacao(loc.id, cor.nome).ok, true);
  const spc = Q.daOrigem('locatarios', loc.id);
  assert.ok(spc && /^SPC-\d{4}$/.test(spc.id) && spc.status === 'aguardando');
  assert.equal(Q.solicitar(pedido(true)).ok, false, 'sem duplicar');
  // SLA: 24 h → 1º lembrete; +2 h → 2º
  Q.verificarPrazos(spc.solicitadoEm + 23.9 * 3600000);
  assert.equal(Q.obter(spc.id).lembretes, 0);
  Q.verificarPrazos(spc.solicitadoEm + 24.1 * 3600000);
  assert.equal(Q.obter(spc.id).lembretes, 1);
  Q.verificarPrazos(spc.solicitadoEm + 26.2 * 3600000);
  assert.equal(Q.obter(spc.id).lembretes, 2);
  assert.ok(Q.prazo(Q.obter(spc.id), spc.solicitadoEm + 25 * 3600000).atrasada);
  // com restrições: texto obrigatório; o comprovante é opcional
  const resp = (pendencias_texto, anexo, correspondente_id = cor.id) =>
    Q.responderSPC(spc.id, { resultado: 'COM_RESTRICOES', pendencias_texto, anexo, correspondente_id });
  assert.equal(resp('', '').ok, false);
  assert.equal(resp('Pendência fictícia', 'consulta.pdf', 'COR-0004').ok, false, 'só correspondente ativo');
  assert.equal(resp('Pendência fictícia', 'consulta.pdf').ok, true);
  assert.equal(L.obter(loc.id).spc, 'Restrição', 'resposta devolvida a Locatários');
  assert.equal(Q.obter(spc.id).entregue, true);
  // caminho antigo (nome fictício) continua aceito e o resultado manual fecha o pedido
  const loc2 = L.lista().find(r => r.status === S.NOVO && r.d.autoriza_consulta_spc && !r.correspondente);
  if (loc2) {
    assert.equal(L.acoes.enviarVerificacao(loc2.id, 'Sérgio Almeida').ok, true);
    assert.equal(L.acoes.resultadoSPC(loc2.id, 'Nada consta').ok, true);
    assert.equal(Q.daOrigem('locatarios', loc2.id).status, 'respondida');
  }
  assert.ok(L.acoes.falta(loc.id, 'Confira o CPF.').ok);
  assert.ok(L.acoes.reenviar(loc.id, loc.d).ok);
  assert.ok(L.acoes.enviarVerificacao(loc.id, cor.id).ok);
  const anterior = Q.daOrigem('locatarios', loc.id);
  assert.ok(L.acoes.falta(loc.id, 'O CPF precisa de nova correção.').ok);
  assert.equal(Q.obter(anterior.id).status, 'cancelada');
  assert.ok(L.acoes.reenviar(loc.id, loc.d).ok);
  assert.ok(L.acoes.enviarVerificacao(loc.id, cor.id).ok);
  const novo = Q.daOrigem('locatarios', loc.id);
  assert.notEqual(novo.id, anterior.id);
  assert.equal(L.acoes.resultadoSPC(loc.id, 'Nada consta', anterior.id).ok, false);
  assert.ok(Q.responderSPC(novo.id, { resultado: 'SEM_RESTRICOES', correspondente_id: cor.id }).ok);
  assert.equal(L.obter(loc.id).spc, 'Nada consta');

  // ---------- 5. fila compartilhada: pré-análise de crédito de Investidores ----------
  const I = a.ApiInvestidores, inv = I.obter('INV-0001');
  assert.equal(I.acoes.simular(inv.id, { valor: '100000', prazo: '120', parcela: '1000' }).ok, true);
  assert.equal(I.acoes.banco(inv.id, 'Banco fictício').ok, true);
  const crd = Q.daOrigem('investidores', inv.id);
  assert.ok(crd && /^CRD-\d{4}$/.test(crd.id));
  assert.equal(Q.resultadoCredito(crd.id, { aprovado: true, valor: 'R$ 1,00' }).ok, false, 'precisa passar pelo banco');
  assert.equal(Q.enviarAoBanco(crd.id, { banco: 'Banco fictício', correspondente_id: cor.id }).ok, true);
  assert.equal(Q.resultadoCredito(crd.id, { aprovado: true, valor: 'R$ 250.000,00' }).ok, true);
  assert.equal(I.obter(inv.id).fin.status, 'aprovado', 'resultado devolvido a Investidores');

  // ---------- 6. tela da fila na ADM ----------
  a.LS.ir('correspondentes/consultas');
  await tick();
  assert.match(a.document.body.textContent, /Fila de consultas/);
  a.LS.ir('correspondentes');
  await tick();
  assert.doesNotMatch(a.document.querySelector('.gadv').textContent, /Fila de consultas/);
  await conferirQuadros(a);
  assert.equal(erros.length, 0, erros.join('\n'));
  console.log('OK · Roles e convites: helper do kit, entrada aberta, ?ref= só com código, fila SPC/crédito com SLA e devolução à origem.');
}
async function conferirQuadros(a) {
  const { AdvogadosDados: adv, FotografosDados: fot, LocatariosDados: loc } = a;
  const grupos = ['pendentes', 'cadastrados', 'recusados'];
  const cenarios = [
    ['advogados', a.ApiAdvogados, [
      [adv.ST.NOVO, adv.ST.VERIF, adv.ST.FALTA, adv.ST.OK, adv.ST.COMPLETO, adv.ST.RENOV],
      [adv.ST.ATIVO], [adv.ST.REC, adv.ST.NAOREN]
    ]],
    ['correspondentes', a.ApiCorrespondentes, [['concluido', 'corrigir', 'verificado'], ['ativo'], ['recusado']]],
    ['fotografos', a.ApiFotografos, [[fot.ST.AGUARD, fot.ST.ANALISE, fot.ST.LIDER, fot.ST.PEND], [fot.ST.ATIVO], [fot.ST.REC, fot.ST.INATIVO]]],
    ['investidores', a.ApiInvestidores, [['novo'], ['atendimento', 'aguardando', 'compra'], ['inativo']]],
    ['locatarios', a.ApiLocatarios, [
      [loc.ST.NOVO, loc.ST.VERIF, loc.ST.OK, loc.ST.FALTA, loc.ST.AGU, loc.ST.APROV, loc.ST.COMPLETO],
      [loc.ST.LOC], [loc.ST.REC, loc.ST.VENC, loc.ST.SEMINT]
    ]],
    ['lideres', a.ApiLideres, [['analise', 'ajuste', 'promocao'], ['verificado', 'ativo'], ['bloqueado']]],
    ['corretores', a.ApiCorretores, [
      ['pendente', 'verificacao', 'verificado', 'falta', 'aguardando_lider', 'aprovado', 'completo'], ['ativo'], ['recusado', 'inativo']
    ]]
  ];
  const ir = async rota => { a.LS.ir(rota); await tick(); };
  assert.equal(a.ApiCorrespondentes.grupoCadastro({ status: 'ativo', contrato: null }), 'pendentes');
  assert.equal(a.ApiCorrespondentes.grupoCadastro({ status: 'inativo' }), 'recusados');
  assert.equal(a.ApiCorrespondentes.visao({ status: 'inativo' }), 'inativos', 'Correspondentes tem grid próprio de Inativos');
  for (const [modulo, api, estados] of cenarios) {
    const base = api.lista()[0];
    const prefixo = base.id.split('-')[0];
    let id = 9000;
    const porGrupo = estados.map((valores, i) => valores.map(status => {
      const r = { ...base, id: prefixo + '-' + id++, status };
      if (modulo === 'locatarios') {
        r.fase = status === loc.ST.COMPLETO ? 'perfil' : 'basico';
        r.venc = Date.now() + 86400000;
      }
      if (modulo === 'correspondentes') r.contrato = { em: '01/12/2026', versao: 'teste' };
      assert.equal(api.grupoCadastro(r), grupos[i], modulo + ' · ' + status);
      return r;
    }));
    const dadosOriginais = api.lista();
    api.gravarLista(porGrupo.flat());
    await ir(modulo);
    if (['advogados', 'fotografos', 'investidores', 'correspondentes', 'locatarios', 'corretores', 'lideres'].includes(modulo)) {
      // Grades únicas abrem direto no grid, sem os três cards e sem a Linha de Produção.
      assert.ok(a.document.querySelector('table.gadv'), modulo + ' abre o grid único');
      assert.equal(a.document.querySelectorAll('.dbq-grade').length, 0, modulo + ' sem cards intermediários');
      // Correspondentes voltou a ter Linha de Produção em Pendentes (PDF v13, 23/12/2026).
      assert.equal(a.document.querySelectorAll('.adv-producao').length, modulo === 'correspondentes' ? 1 : 0, modulo + ' · Linha de Produção');
    } else {
      const cards = [...a.document.querySelectorAll('.dbq-tit')].map(el => el.textContent);
      assert.deepEqual(cards, ['Pendentes', 'Cadastrados', 'Recusados'], modulo);
    }
    for (const [i, grupo] of grupos.entries()) {
      await ir(modulo + '/' + grupo);
      if (grupo === 'pendentes') {
        const convite = a.document.querySelector('[data-act$="-convidar"]');
        // Desde 11/12/2026 nenhum módulo mostra botão de convite (Líder tem cadastro aberto pelo site).
        assert.equal(convite, null, modulo + ' sem botão de convite');
      }
      if (['advogados', 'fotografos', 'investidores', 'correspondentes', 'locatarios', 'corretores', 'lideres'].includes(modulo)) {
        // As rotas por grupo continuam abrindo o mesmo grid, já filtrado.
        const visiveis = [...a.document.querySelectorAll('.gadv tbody .cod')].map(el => el.textContent);
        assert.deepEqual(visiveis.sort(), porGrupo[i].map(r => r.id).sort(), modulo + ' · ' + grupo);
        continue;
      }
      const visiveis = new Set();
      const abas = [...a.document.querySelectorAll('.abas button')].map(el => el.dataset.v).filter(v => v !== 'convites');
      for (const aba of abas) {
        const botao = [...a.document.querySelectorAll('.abas button')].find(el => el.dataset.v === aba);
        botao.click();
        for (const el of a.document.querySelectorAll('.gadv tbody .cod')) visiveis.add(el.textContent);
      }
      assert.deepEqual([...visiveis].sort(), porGrupo[i].map(r => r.id).sort(), modulo + ' · ' + grupo);
    }
    api.gravarLista(dadosOriginais);
  }
  await ir('setor/cadastros');
  a.document.querySelector('.dbq [data-v="dependencias"]').click();
  await tick();
  const rotas = [
    'correspondentes/financeiro', 'correspondentes/consultas', 'investidores/financiamentos',
    'investidores/captacao', 'investidores/responsavel', 'locatarios/corretor'
  ];
  assert.deepEqual([...a.document.querySelectorAll('.dbq-abrir')].map(b => b.dataset.v), rotas);
  for (const rota of rotas) {
    a.document.querySelector('button[data-act="dependencia-info"][data-v="' + rota + '"]').click();
    const secoes = [...a.document.querySelectorAll('#modal .mcorpo .mp')];
    assert.deepEqual(secoes.map(p => p.querySelector('b').textContent), ['Onde deve ficar', 'Por que está aqui']);
    assert.ok(secoes.every(p => p.lastChild.textContent.trim().length > 0), rota);
    assert.equal(a.LS.rota(), 'dependencias');
    a.LS.fecharModal();
    a.document.querySelector('.dbq-abrir[data-v="' + rota + '"]').click();
    await tick();
    assert.equal(a.LS.rota(), rota);
    assert.ok(a.document.querySelector('.gadv'));
    a.document.querySelector('.db-voltar').click();
    await tick();
    assert.equal(a.LS.rota(), 'dependencias');
  }
}
main().catch(e => { console.error(e); process.exit(1); });
