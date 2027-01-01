/* Locatários · cadastro de uma tela (PDF de 01/01/2027, P1 a P7). Usa o jsdom local; não substitui a conferência no navegador.
   Rode na raiz: node --test tests/locatarios.test.cjs. Dados fictícios. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const USUARIO = 'app/dashboard/locatarios/index.html';
const ADM = { papel: 'adm', nome: 'ADM interna' };
const espera = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));

function abrir(t, rel, { guardado = {}, busca = '', hash = '', adm = false } = {}) {
  const arquivo = path.join(RAIZ, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/not implemented/i.test(e.message)) erros.push(e.message); });
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + busca + hash, runScripts: 'outside-only', virtualConsole: vc }).window;
  t.after(() => {
    w.close();
    assert.deepEqual(erros, []);
  });
  for (const [k, v] of Object.entries(guardado)) w.localStorage.setItem(k, v);
  if (adm) autenticarAdm(w);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  const d = w.document;
  const $ = s => d.querySelector(s);
  const todos = s => [...d.querySelectorAll(s)];
  return {
    w, $, todos, L: w.ApiLocatarios, D: w.LocatariosDados, S: w.LocatariosDados.ST, guardar: () => ({ ...w.localStorage }),
    async ir(rota) {
      w.LS.ir(rota);
      await espera();
      w.LS.render();
    },
    async clicar(seletor) {
      const el = $(seletor);
      assert.ok(el, 'na tela: ' + seletor);
      el.click();
      await espera();
    },
    digitar(seletor, valor) {
      const el = $(seletor);
      assert.ok(el, 'na tela: ' + seletor);
      el.value = valor;
      el.dispatchEvent(new w.Event('input', { bubbles: true }));
    },
    modal: () => (d.getElementById('modal').hidden ? '' : d.getElementById('modal').textContent),
    botaoModal: txt => todos('#modal .mpe button').find(b => b.textContent.trim() === txt)
  };
}
const entrar = (p, papel, reg) => {
  const api = p.w['Api' + papel[0].toUpperCase() + papel.slice(1)];
  api.st.gravar('sessao', { email: api.obter(reg).d.email, reg });
};
const ACEITES = ['aceite_lgpd', 'aceite_termos_rede', 'autoriza_consulta_spc'];
const minimo = (p, extra = {}) => ({ email: 'novo.locatario@example.invalid', whatsapp: '(13) 98800-1122', ...Object.fromEntries(ACEITES.map(a => [a, true])), ...extra });
const completo = (p, extra = {}) => ({ ...p.L.exemplo(7), cpf: p.w.LS.cpfTeste(478637777), ...minimo(p), ...extra });
const titulos = (p, reg) => p.L.mensagens().filter(m => m.reg === reg).map(m => m.para + ' · ' + m.titulo);

test('P1: 15 perguntas na ordem do PDF, três aceites e as listas fechadas', t => {
  const p = abrir(t, USUARIO);
  const { D } = p;
  assert.deepEqual([...D.CAMPOS].filter(f => f.n).map(f => f.n), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.deepEqual([...D.ACEITES].map(a => a.id), ACEITES);
  const op = id => [...D.CAMPOS.find(f => f.id === id).opcoes];
  assert.equal(op('cidade_busca').length, 16);
  assert.deepEqual(op('qtd_moradores'), ['1', '2', '3', '4', '5', 'Mais de 5']);
  assert.deepEqual(op('tipo_imovel'), ['Casa', 'Apartamento', 'Loja comercial']);
  assert.deepEqual(op('dormitorios'), ['1', '2', '3', '4+']);
  assert.deepEqual(op('mobilias'), ['Sem mobílias', 'Somente com mobílias', 'Tanto faz']);
  assert.deepEqual(op('tipo_garantia'), ['Fiador com escritura', 'Fiador sem escritura', '3 meses depósito', 'Seguro fiança']);
  const bairros = [...D.bairrosDaCidade('Santos')];
  assert.equal(bairros[0], 'Qualquer um');
  assert.deepEqual(bairros.slice(1), bairros.slice(1).sort((a, b) => a.localeCompare(b, 'pt-BR')), 'ordem alfabética');
  const visivel = (id, d) => p.w.LS.campos.visivel(D.CAMPOS.find(f => f.id === id), d);
  assert.equal(visivel('animais', { tem_animais: 'Não' }), false);
  assert.equal(visivel('animais_outros', { tem_animais: 'Sim', animais: ['Gato', 'Outros'] }), true);
  assert.equal(visivel('garagem_outro', { tipo_garagem: 'Outro' }), true);
  assert.equal(visivel('dormitorios', { tipo_imovel: 'Loja comercial' }), false);
});

test('P1: só o WhatsApp e os três aceites são obrigatórios; resposta errada não passa', t => {
  const p = abrir(t, USUARIO);
  const A = p.L.acoes;
  for (const falta of ['whatsapp', ...ACEITES]) assert.equal(A.enviar(minimo(p, { [falta]: falta === 'whatsapp' ? '' : false })).ok, false, 'sem ' + falta);
  const V = p.w.ValidacaoLocatarios;
  assert.deepEqual(Object.keys(V.envio({})).sort(), ['whatsapp', ...ACEITES].sort());
  assert.ok(V.envio(minimo(p, { cpf: '123' })).cpf, 'CPF incompleto');
  assert.ok(V.envio(minimo(p, { cidade_busca: 'Santos', bairros_busca: ['Enseada do Guarujá'] })).bairros_busca, 'bairro de outra cidade');
  assert.ok(V.envio(minimo(p, { nome_completo: 'Ana' })).nome_completo);
  const ret = A.enviar(minimo(p));
  assert.equal(ret.ok, true, ret.erro);
  assert.equal(ret.completo, false);
  assert.equal(ret.r.status, p.S.NOVO);
  assert.equal(ret.r.aceites.length, 3);
  assert.ok(ret.r.aceites.every(a => a.em && a.ip), 'data, hora e IP de cada aceite');
  assert.ok(titulos(p, ret.id).includes('Locatário · CADASTRO INCOMPLETO'));
  assert.ok(titulos(p, ret.id).some(x => x.startsWith('ADM · Novo locatário')));
});

test('P1 completo: mensagem de cadastro recebido e CPF sem repetir', t => {
  const p = abrir(t, USUARIO);
  const ret = p.L.acoes.enviar(completo(p));
  assert.equal(ret.ok, true, ret.erro);
  assert.equal(ret.completo, true);
  assert.ok(titulos(p, ret.id).includes('Locatário · Cadastro recebido'));
  const outro = p.L.acoes.enviar(completo(p, { email: 'outro@example.invalid', whatsapp: '(13) 98800-3344' }));
  assert.match(outro.erro, /CPF já tem cadastro/);
});

test('P2, P5, P1 e P7 pela tela: do link do corretor ao cadastro completo', async t => {
  const c = abrir(t, USUARIO);
  entrar(c, 'corretores', 'CRT-0001');
  await c.ir('meus/enviar-link');
  assert.match(c.$('#app').textContent, /Para enviar o link de pedido de locação, favor colocar o nome e zap do locatário\./);
  assert.equal(c.todos('#app input').length, 2, 'somente dois campos');
  await c.clicar('[data-act="loc-link-enviar"]');
  assert.equal(c.todos('.tem-erro').length, 2);
  c.digitar('[data-f="loc_nome"]', 'Beatriz Nunes Prado');
  c.digitar('[data-f="loc_zap"]', '13991234567');
  await c.clicar('[data-act="loc-link-enviar"]');
  assert.match(c.modal(), /CADASTRO DE LOCATÁRIO/);
  assert.match(c.modal(), /Olá, Beatriz! ❤️\s+Faça o seu cadastro/);
  const endereco = new URL(c.$('.previa-zap').textContent.match(/http\S+/)[0]);
  assert.doesNotMatch(endereco.href, /Beatriz|99123/, 'o link não leva dados pessoais');
  assert.match(c.$('#modal a.btn').href, /^https:\/\/wa\.me\/5513991234567\?text=/);

  // P5: a abertura do link.
  const l = abrir(t, USUARIO, { guardado: c.guardar(), busca: endereco.search });
  l.L.st.gravar('sessao', {});
  await l.ir('');
  assert.match(l.$('#app').textContent, /FAZER MEU CADASTRO/);
  assert.match(l.$('#app').textContent, /Para: LOCATÁRIO — Beatriz Nunes Prado/);
  // A assinatura fica no corpo da mensagem, antes do botão; o link vem centralizado depois dele.
  assert.match(l.$('.lsm-carta-conteudo').textContent, /zap\.att\.\. Equipe Love Sale.*FAZER MEU CADASTRO.*Já tenho cadastro/s);
  assert.ok(l.$('.lsm-carta-link > [data-act="entrar"]'));
  await l.clicar('[data-act="bv-criar"]');
  l.digitar('#c_email', 'beatriz@example.invalid');
  l.digitar('#c_senha', 'TesteLocatario1!');
  l.digitar('#c_senha2', 'TesteLocatario1!');
  await l.clicar('[data-act="aceitar-convite"]');
  await espera(60);
  assert.equal(l.w.LS.rota(), 'cadastro', 'do login direto para o cadastro');
  assert.equal(l.$('[data-f="nome_completo"]').value, 'Beatriz Nunes Prado');
  assert.equal(l.$('[data-f="whatsapp"]').value, '(13) 99123-4567');
  const perguntas = () => l.todos('.fnum .rot').map(x => parseInt(x.textContent, 10)).filter(Boolean);
  assert.deepEqual(l.todos('.passo').map(x => x.lastChild.textContent), ['Cadastro', 'Termos de aceite'], 'barra de etapas do kit');
  assert.match(l.$('.form-top').textContent, /1 · Cadastro do locatário.*Etapa 1 de 2/);
  assert.equal(l.$('.fnum .rot').textContent.replace(/\s/g, ' '), '1. Nome completo *');
  assert.deepEqual(perguntas(), Array.from({ length: 15 }, (_, i) => i + 1), 'uma pergunta por linha, na ordem');
  assert.equal(l.todos('.fnum-op[data-f="cidade_busca"]').length, 16);
  await l.clicar('[data-act="chip"][data-f="tem_animais"][data-v="Sim"]');
  l.digitar('[data-f="whatsapp"]', '');
  await l.ir('cadastro/termos');
  assert.ok(l.$('.passo.bloq'), 'sem WhatsApp, os termos ficam com cadeado');
  await l.clicar('[data-act="avancar"]');
  assert.equal(l.todos('.tem-erro').length, 1, 'só o WhatsApp prende a etapa');
  l.digitar('[data-f="whatsapp"]', '13991234567');
  await l.clicar('[data-act="avancar"]');
  await espera();
  assert.equal(l.w.LS.rota(), 'cadastro/termos');
  assert.deepEqual(perguntas(), [16]);
  assert.equal(l.todos('.fnum-aceite .btn').length, 3);
  await l.clicar('[data-act="loc-enviar"]');
  assert.equal(l.todos('.tem-erro').length, 3, 'só os aceites faltam');
  for (const a of ACEITES) l.$('[data-f="' + a + '"]').click();
  await l.clicar('[data-act="loc-enviar"]');
  await espera(60);

  // P7: só o que ficou em aberto.
  assert.equal(l.w.LS.rota(), 'incompleto');
  assert.match(l.$('#app').textContent, /CADASTRO INCOMPLETO/);
  assert.match(l.$('#app').textContent, /De: CORRETOR — Mariana Alves Ribeiro/);
  await l.clicar('[data-act="loc-completar"]');
  for (const id of ['nome_completo', 'whatsapp', 'tem_animais', ...ACEITES]) assert.equal(l.$('#app [data-f="' + id + '"]'), null, id + ' já respondido');
  for (const id of ['cpf', 'animais', 'cidade_busca', 'renda_bruta']) assert.ok(l.$('#app [data-f="' + id + '"]'), id + ' em aberto');
  l.w.LS.app.preencher();
  await l.clicar('[data-act="loc-enviar"]');
  await espera(60);
  const r = l.L.lista()[0];
  assert.equal(r.d.nome_completo, 'Beatriz Nunes Prado');
  assert.equal(r.remetente.id, 'CRT-0001', 'fica com o corretor que enviou o link');
  assert.equal(l.L.abertas(r).length, 0);
  assert.equal(r.status, l.S.NOVO);
  assert.ok(titulos(l, r.id).includes('Corretor · Seu locatário completou o cadastro'));
  assert.match(l.$('#app').textContent, /CADASTRO ENVIADO · Protocolo LOC-0004/);
  await l.clicar('.lsm-carta-btn');
  await l.ir('area');
  assert.ok(l.$('.area-trabalho-pessoal'));
  await l.ir('completar');
  assert.equal(l.$('[data-act="loc-enviar"]'), null, 'completo não abre o formulário de novo');
});

test('bairros: até três ou "Qualquer um", e trocar a cidade limpa a escolha', async t => {
  const p = abrir(t, USUARIO);
  await p.L.criarConta('bairros@example.invalid', 'TesteLocatario1!');
  p.L.st.gravar('sessao', { email: 'bairros@example.invalid' });
  const q = abrir(t, USUARIO, { guardado: p.guardar() });
  await q.ir('cadastro');
  const d = () => q.L.st.ler('rascunhos', {})['bairros@example.invalid'].d;
  const marcar = (f, v) => q.clicar('.fnum-op[data-f="' + f + '"][data-v="' + v + '"]');
  assert.equal(q.todos('[data-f="bairros_busca"]').length, 0, 'sem cidade, sem bairros');
  await marcar('cidade_busca', 'Santos');
  assert.equal(q.todos('.fnum-op[data-f="bairros_busca"]').pop().textContent, 'Qualquer um', 'no fim da lista');
  for (const b of ['Boqueirão', 'Embaré', 'Gonzaga', 'Aparecida']) await marcar('bairros_busca', b);
  assert.deepEqual([...d().bairros_busca], ['Boqueirão', 'Embaré', 'Gonzaga'], 'o 4º não entra');
  await marcar('bairros_busca', 'Qualquer um');
  assert.deepEqual([...d().bairros_busca], ['Qualquer um']);
  await marcar('cidade_busca', 'Guarujá');
  assert.equal(d().bairros_busca.length, 0);
  // Outro: e Outros? abrem a linha de escrever dentro da própria opção.
  await marcar('tipo_garagem', 'Outro');
  q.digitar('.fnum-escreve input[data-f="garagem_outro"]', 'Uma moto');
  assert.equal(d().garagem_outro, 'Uma moto');
});

test('P3: só o Abrir na linha, mais novos no topo e cada perfil vê os seus', async t => {
  const p = abrir(t, 'dashboard-adm/index.html', { adm: true });
  await p.ir('locatarios');
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent.trim()), ['Código', 'Locatário', 'Cidade', 'Garantia', 'Recebido em', 'Status', 'Ações']);
  assert.deepEqual(p.todos('.gadv tbody .cod').map(x => x.textContent), ['LOC-0003', 'LOC-0002', 'LOC-0001']);
  for (const tr of p.todos('.gadv tbody tr')) assert.deepEqual([...tr.querySelectorAll('button')].map(b => b.dataset.act), ['loc-abrir']);
  assert.match(p.$('[data-loc="LOC-0001"]').textContent, /SPC: Sem restrições/);
  assert.match(p.$('[data-loc="LOC-0002"]').textContent, /Renda: Compatível/);
  assert.deepEqual(['LOC-0001', 'LOC-0002', 'LOC-0003'].map(id => p.L.obter(id).status), [p.S.OK, p.S.VERIF, p.S.NOVO]);
  await p.ir('setor/locatarios');
  assert.equal(p.w.location.hash, '#/locatarios', 'Clientes e negócios abre o mesmo grid');

  const c = abrir(t, USUARIO);
  entrar(c, 'corretores', 'CRT-0001');
  await c.ir('meus');
  assert.deepEqual(c.todos('.gadv tbody .cod').map(x => x.textContent), ['LOC-0003', 'LOC-0001']);
  await c.ir('meus/ficha/LOC-0002');
  assert.match(c.$('#app').textContent, /Não existe locatário com esse código entre os seus/);
  assert.equal(c.L.acoes.falta('LOC-0002', 'x', { papel: 'corretor', id: 'CRT-0001' }).ok, false, 'a regra vale também na API');
  const l = abrir(t, USUARIO);
  entrar(l, 'lideres', 'LID-0001');
  await l.ir('lider');
  assert.ok(l.todos('.gadv tbody .cod').some(x => x.textContent === 'LOC-0002'));
  const semConta = abrir(t, USUARIO);
  await semConta.ir('meus');
  assert.match(semConta.$('#app').textContent, /Entre na sua conta de corretor/);
});

test('P4: 16 itens, data do cadastro, 11 botões com "?" e balão, sem histórico', async t => {
  const p = abrir(t, 'dashboard-adm/index.html', { adm: true });
  const textos = p.w.LS.baloesTextos.areas;
  await p.ir('locatarios/ficha/LOC-0003');
  const app = p.$('#app').textContent;
  assert.match(app, /CADASTRO RECEBIDO EM 31\/12\/2026/);
  const itens = p.todos('.fnum-resposta dt').map(x => parseInt(x.textContent, 10)).filter(Boolean);
  assert.deepEqual(itens, Array.from({ length: 16 }, (_, i) => i + 1));
  assert.match(app, /478\.635\.103-\d\d/, 'CPF à mostra');
  assert.doesNotMatch(app, /Histórico do cadastro|Ocultar dados|Exibir dados/);
  const botoes = p.todos('.lado-bt');
  assert.deepEqual(botoes.map(b => b.querySelector('.lado-txt').firstChild.textContent.trim()), [
    'Enviar link análise completa aos locatários?', 'Imóveis compatíveis', 'Pedido imóvel na rede', 'Enviar para correspondente', 'Enviar para análise de renda',
    'Enviar para seguro fiança', 'Falta informações', 'Falar com locatário', 'Google Contatos', 'Dicas de atendimento', 'Aprovar'
  ]);
  assert.equal(p.todos('.lado-ajuda').length, 11);
  for (const b of botoes) for (const area of ['adm', 'locatarios']) assert.ok(textos[area].textos[b.dataset.balao], area + ': ' + b.dataset.balao);
  for (const act of ['loc-imoveis', 'loc-pedido-rede', 'loc-seguro', 'loc-google', 'loc-dicas', 'loc-aprovar']) {
    await p.clicar('.lado-bt[data-act="' + act + '"]');
    assert.match(p.modal(), /constru/i, act);
    p.w.LS.fecharModal();
  }
  await p.clicar('.lado-bt[data-act="loc-google"]');
  assert.match(p.modal(), /Fernanda Lima Barbosa Santos Novo locatário/);
  p.w.LS.fecharModal();
  await p.clicar('.lado-bt[data-act="loc-analise"]');
  assert.match(p.modal(), /LOCATÁRIOS · ANÁLISE DE CRÉDITO/);
  assert.match(p.modal(), /att\.\. Corretor Mariana Alves Ribeiro/);
});

test('análise de renda: pelo menos 3 vezes o valor máximo; sem os valores, explica', t => {
  const p = abrir(t, USUARIO);
  const A = p.L.acoes;
  assert.match(A.analisarRenda('LOC-0003', ADM).erro, /Falta a renda ou o valor máximo/);
  const analisar = renda => {
    p.L.atualizar('LOC-0003', r => {
      r.renda = null;
      Object.assign(r.d, { valor_total_max: 'R$ 2.500,00', renda_bruta: renda });
    });
    return A.analisarRenda('LOC-0003', ADM).r;
  };
  assert.equal(analisar('R$ 7.499,99').renda.resultado, 'abaixo');
  assert.equal(analisar('R$ 7.500,00').renda.resultado, 'ok', 'exatamente 3 vezes');
  assert.equal(p.L.obter('LOC-0003').status, p.S.VERIF);
  assert.match(A.analisarRenda('LOC-0003', ADM).erro, /já foi analisada/);
  // Valor novo no P7 pede outra análise.
  A.falta('LOC-0003', 'Confira o valor máximo.', ADM);
  assert.equal(A.completar('LOC-0003', { ...p.L.obter('LOC-0003').d, tipo_garagem: 'Não preciso', mobilias: 'Tanto faz', valor_total_max: 'R$ 4.000,00' }).ok, true);
  assert.equal(p.L.obter('LOC-0003').renda, null);
});

test('P6: vai para a fila do correspondente e a resposta volta para o grid e a ficha', async t => {
  const p = abrir(t, 'dashboard-adm/index.html', { adm: true });
  await p.ir('locatarios/correspondente/LOC-0002');
  assert.equal(p.todos('.lado-bt').length, 11, 'mantém os botões');
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent), ['Nome completo', 'CPF', 'Cidade', 'Valor máximo de aluguel']);
  await p.clicar('[data-act="loc-correspondente-enviar"]');
  assert.match(p.$('#app').textContent, /Selecione o correspondente/);
  await p.clicar('[data-act="dd"][data-f="loc_correspondente"]');
  await p.clicar('[data-act="dd-op"][data-f="loc_correspondente"]');
  await p.clicar('[data-act="loc-correspondente-enviar"]');
  assert.equal(p.w.location.hash, '#/locatarios/ficha/LOC-0002');
  const fila = p.w.ApiCorrespondentes.consultas;
  const q = fila.daOrigem('locatarios', 'LOC-0002');
  assert.equal(q.status, 'aguardando');
  assert.equal(fila.responderSPC(q.id, { resultado: 'SEM_RESTRICOES', correspondente_id: q.correspondente_id }).ok, true);
  const r = p.L.obter('LOC-0002');
  assert.equal(r.status, p.S.OK, 'SPC e renda com resultado: verificado');
  await p.ir('locatarios');
  assert.match(p.$('[data-loc="LOC-0002"]').textContent, /VERIFICADO.*SPC: Sem restrições/);
  assert.ok(!p.L.correspondentes({ papel: 'corretor' }).some(c => c.id === 'SUPERADMIN'), 'a consulta direta é só da ADM');
  assert.equal(p.L.acoes.enviarCorrespondente('LOC-0002', q.correspondente_id, ADM).ok, false, 'já respondido');
});

test('Falta informações: até 5 linhas, volta ao locatário e o P7 mostra o que foi pedido', async t => {
  const p = abrir(t, 'dashboard-adm/index.html', { adm: true });
  await p.ir('locatarios/ficha/LOC-0001');
  await p.clicar('.lado-bt[data-act="loc-falta"]');
  const enviar = texto => {
    p.$('#loc-falta-texto').value = texto;
    p.botaoModal('Enviar').click();
  };
  enviar('');
  assert.match(p.$('#loc-falta-erro').textContent, /Escreva o que falta/);
  enviar('1\n2\n3\n4\n5\n6');
  assert.match(p.$('#loc-falta-erro').textContent, /até 5 linhas/);
  enviar('Confirme a renda.\n<img src=x>\n3\n4\n5');
  await espera();
  assert.equal(p.L.obter('LOC-0001').status, p.S.FALTA);
  assert.match(p.L.acoes.falta('LOC-0001', 'de novo', ADM).erro, /já voltou/);
  const l = abrir(t, USUARIO, { guardado: p.guardar() });
  entrar(l, 'locatarios', 'LOC-0001');
  await l.ir('incompleto');
  assert.match(l.$('#app').textContent, /Confirme a renda\./);
  assert.equal(l.$('#app .lsm-carta img[src="x"]'), null, 'o texto da equipe não vira HTML');
  await l.clicar('[data-act="loc-completar"]');
  assert.ok(l.$('#app [data-f="renda_bruta"]'), 'sem pergunta em aberto, abre o cadastro para corrigir');
  await l.clicar('[data-act="loc-enviar"]');
  await espera(60);
  assert.equal(l.L.obter('LOC-0001').status, l.S.OK, 'nada mudou: SPC e renda continuam valendo');
});

test('quem atende: corretor da área, da rede ou a Rede Love Sale, escolhido só pela ADM', t => {
  const p = abrir(t, USUARIO);
  const A = p.L.acoes;
  assert.equal(A.atribuir('LOC-0003', 'lovesale', '', { papel: 'corretor', id: 'CRT-0001' }).ok, false);
  const area = p.L.paraAtender(p.L.obter('LOC-0003'), 'area');
  assert.ok(area.every(c => c.cidade === 'Santos' && c.especialidades.includes('Locação')));
  assert.equal(A.atribuir('LOC-0003', 'area', 'CRT-9999', ADM).ok, false);
  const ret = A.atribuir('LOC-0003', 'lovesale', '', ADM);
  assert.equal(ret.ok, true);
  assert.equal(p.L.assinatura(ret.r), 'Equipe Love Sale');
  const outro = p.L.paraAtender(ret.r, 'rede').find(c => /^CRT-/.test(c.id) && c.id !== 'CRT-0001');
  assert.equal(A.atribuir('LOC-0003', 'rede', outro.id, ADM).ok, true);
  assert.ok(p.L.visivel(p.L.obter('LOC-0003'), { papel: 'corretor', id: outro.id }));
  assert.ok(p.L.visivel(p.L.obter('LOC-0003'), { papel: 'corretor', id: 'CRT-0001' }), 'quem enviou o link continua vendo');
});

test('nada da versão anterior e regras do Design Kit', () => {
  const arquivos = ['components/dashboard/locatarios/app.js', 'components/dashboard/locatarios/dados.js', 'components/dashboard/locatarios/grade.js',
    'components/dashboard/locatarios/mensagens.js', 'lib/api/locatarios.js', 'lib/validation/locatarios.js', 'dashboard-adm/modulos/locatarios.js', 'styles/kit/componentes/botoes-lado.css', 'styles/kit/componentes/formulario-numerado.css'];
  for (const a of arquivos) {
    const texto = ler(a);
    assert.doesNotMatch(texto, /(color|background|border)[^;\n]{0,20}#[0-9a-fA-F]{3,8}\b|<dialog|base64|animation|[぀-ヿ㐀-鿿가-힯]/, a);
    assert.doesNotMatch(texto, /ls-locatarios-v1|PERFIL INCOMPLETO|AGUARDANDO CORRETOR|aprovarBasico|conferirGarantia|referencias|estado_civil|LS-02\d\d/, a);
  }
  assert.ok(!fs.existsSync(path.join(RAIZ, 'components/dashboard/locatarios/campos.js')));
  assert.doesNotMatch(ler('dashboard-adm/estilo-adm.css'), /\.loc-/);
  assert.doesNotMatch(ler('components/fluxo-cadastros/dados.js'), /Meus locatários|locatarios\/(corretor|novos|completos|cadastrados)/);
});
