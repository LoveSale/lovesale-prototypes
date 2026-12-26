/* Teste de fluxo de Investidores de Leilão v3 em DOM (jsdom).
   ATENÇÃO: só roda no PC de desenvolvimento, porque usa o jsdom instalado em ../../love-sale/frontend/node_modules.
   Rode na raiz de Cadastros: node tests/investidores.test.cjs. Não substitui o teste no navegador.
   Cobre: entrada aberta (Cód. 1) e ?ref= só com código; 5 etapas na ordem v3 (Básico sem endereço, cidades da Etapa 2
   pré-preenchendo a Etapa 3, Cód. 3 da parceria, Cód. 2 pulando ou preenchendo bancários); 100% + Cód. 4/5; roteamento
   CRT → Corretor, LID → Líder, sem indicação → Rede (com realocação); 24 h; crédito Não → fila CRD do Correspondente;
   captação com captador = responsável; bancários mascarados; migração v2 → v3; grades da ADM. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm, simularEntrada } = require('./sessao-fixture.cjs');
// Total de cadastros vem do catálogo: um módulo novo plugado não quebra este teste.
const catalogo = require('../lib/modulos.js');
const totalCadastros = catalogo.lista.length + catalogo.internos.length;
const raiz = path.resolve(__dirname, '..');
const errors = [];
// Arrays e objetos do jsdom vêm de outro realm: comparar pelo JSON.
const igual = (x, y, msg) => assert.equal(JSON.stringify(x), JSON.stringify(y), msg);
const tick = () => new Promise(resolve => setTimeout(resolve, 15));
// antes(w): roda antes dos scripts (ex.: copiar ou semear o localStorage).
function pagina(rel, { query = '', antes = null } = {}) {
  const arquivo = path.join(raiz, rel),
    html = fs.readFileSync(arquivo, 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + query, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  if (antes) antes(dom.window);
  simularEntrada(dom.window, rel);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  return dom;
}
const copiar = (de, para) => {
  for (let i = 0; i < de.localStorage.length; i++) {
    const k = de.localStorage.key(i);
    para.localStorage.setItem(k, de.localStorage.getItem(k));
  }
};
const clicar = (w, act, extra = '') => {
  const el = w.document.querySelector('[data-act="' + act + '"]' + extra);
  assert.ok(el, act + extra);
  el.click();
};
const mensagemBotao = (w, txt) => {
  const b = [...w.document.querySelectorAll('#app > .mensagem-cadastro button')]
    .find(x => x.textContent.includes(txt));
  assert.ok(b, 'botão da mensagem: ' + txt);
  b.click();
};
async function main() {
  // ---------- 1. Entrada aberta (Cód. 1) ----------
  const aberto = pagina('app/dashboard/investidores/index.html');
  await aberto.window.LS.render();
  await tick();
  assert.match(aberto.window.document.body.textContent, /CADASTRO ABERTO/);
  assert.match(aberto.window.document.body.textContent, /Cód\. 1/);
  assert.ok(aberto.window.document.querySelector('[data-act="bv-criar"]').textContent.includes('INICIAR CADASTRO'));
  aberto.window.close();

  // ---------- 2. Convite ?ref=CRT-0001: só o código aparece, travado no Básico ----------
  const u = pagina('app/dashboard/investidores/index.html', { query: '?ref=CRT-0001' }),
    w = u.window;
  await tick();
  const API = w.ApiInvestidores,
    D = w.InvestidoresDados,
    V = w.ValidacaoInvestidores;
  const nomeCrt = w.ApiCorretores.obter('CRT-0001').d.nome_completo;
  assert.match(w.document.body.textContent, /Código do convite: CRT-0001/);
  assert.equal(w.document.body.textContent.includes(nomeCrt), false, 'nunca o nome do convidante na tela pública');
  clicar(w, 'bv-criar');
  await tick();
  w.LS.app.preencher();
  clicar(w, 'aceitar-convite');
  await tick();
  assert.match(w.location.hash, /basico/);
  // Básico v3: sem endereço, CEP, RG ou cidade de atuação
  for (const id of ['endereco', 'cep', 'rg', 'cidade_atuacao']) assert.equal(w.document.querySelector('[data-f="' + id + '"]'), null, id + ' saiu do Básico');
  assert.match(w.document.body.textContent, /CRT-0001/);
  assert.equal(w.document.querySelector('[data-f="indicador_codigo"]'), null, 'código travado (não editável)');
  assert.equal(w.document.querySelector('.inp-trav.sem-quebra').parentElement.style.gridColumn, 'span 2');
  clicar(w, 'ler-termo');
  assert.equal(w.document.querySelector('[data-f="aceite_lgpd"]').checked, false);
  clicar(w, 'mfechar');
  clicar(w, 'avancar');
  assert.match(w.document.body.textContent, /Marque para continuar/);

  // ---------- 3. Etapas na ordem v3 ----------
  w.LS.app.preencher();
  clicar(w, 'avancar');
  await tick();
  // Fim do Cadastro Básico (18/12/2026): mensagem padrão › coração do fundador › etapa seguinte (uma vez só).
  assert.match(w.document.body.textContent, /Recebemos seu cadastro básico/);
  clicar(w, 'lsm-fechar');
  assert.match(w.document.body.textContent, /FICAMOS MUITO CONTENTES/);
  clicar(w, 'cor-continuar');
  await tick();
  assert.match(w.location.hash, /atividade/);
  assert.ok(w.document.querySelector('[data-f="cidades_investimento"]'));
  // Cidades numa lista com busca (22/12/2026): marca várias sem fechar; "Outras" saiu, qualquer cidade do Brasil está na lista.
  clicar(w, 'dd', '[data-f="cidades_investimento"]');
  assert.ok(w.document.querySelector('[data-act="dd-varias"][data-v="Qualquer cidade aonde leilão seja lucrativo."]'));
  assert.equal(w.document.querySelector('[data-act="dd-varias"][data-v="Outras"]'), null);
  assert.equal(w.document.querySelector('[data-f="cidades_outra"]'), null, 'campo antigo não aparece em cadastro novo');
  w.LS.app.preencher();
  const rascunho = () => Object.values(API.st.ler('rascunhos', {})).find(x => x.d.indicador_codigo === 'CRT-0001' && !/^andamento/.test(x.d.email));
  clicar(w, 'dd-todas', '[data-f="cidades_investimento"]');
  igual(rascunho().d.cidades_investimento, D.cidades, 'Todas marca as principais cidades');
  assert.ok(V.etapa(1, { ...rascunho().d, cidades_investimento: ['Outras'] }).cidades_outra, 'cadastro antigo com Outras ainda pede o nome');
  const marcar = v => clicar(w, 'dd-varias', '[data-f="cidades_investimento"][data-v="' + v + '"]');
  // Etapa 2: escolhe 3 cidades; a Etapa 3 vem pré-preenchida com elas.
  marcar(D.cidades[0]);
  marcar(D.cidades[2]);
  igual(rascunho().d.cidades_investimento, [D.cidades[0], D.cidades[2]]);
  const busca = w.document.querySelector('[data-dd-busca="cidades_investimento"]');
  busca.value = 'recife';
  busca.dispatchEvent(new w.Event('input', { bubbles: true }));
  marcar('Recife – PE');
  clicar(w, 'avancar');
  await tick();
  assert.match(w.location.hash, /busca/);
  igual(rascunho().d.cidades_compra, [D.cidades[0], D.cidades[2], 'Recife – PE'], 'a busca começa com as cidades da etapa anterior');
  assert.equal(w.document.querySelector('[data-f="leilao_bancos"]'), null, 'campo de leilão de bancos saiu da Busca');
  assert.equal(w.document.body.textContent.includes('Selecione os tipos de imóvel e as cidades da compra.'), false);
  assert.equal(w.document.body.textContent.includes('Informe a finalidade da compra.'), false);
  assert.equal(w.document.body.textContent.includes('Já vem com as cidades da etapa Atividade. Ajuste se quiser.'), false);
  assert.equal(w.document.body.textContent.includes('Preencha os campos para continuar.'), false);
  w.LS.app.preencher();
  clicar(w, 'avancar');
  await tick();
  assert.match(w.location.hash, /financeiro/);
  w.LS.app.preencher();
  assert.equal(w.document.body.textContent.includes('Marque todas as formas que você considera.'), false);
  assert.equal(w.document.body.textContent.includes('Responda para direcionarmos o atendimento.'), false);
  assert.match(w.document.body.textContent, /Você tem interesse em receber os novos imóveis que se encontram dentro do seu perfil financeiro\?/);
  assert.match(w.document.body.textContent, /descontos de até 50% sobre o valor de mercado/);
  assert.ok(V.campos(3).find(f => f.id === 'valor_fgts').opcoes.includes('R$ 5.000'));
  assert.ok(V.campos(3).find(f => f.id === 'valor_fgts').opcoes.includes('R$ 15.000'));
  assert.ok(V.campos(3).find(f => f.id === 'valor_dinheiro').opcoes.includes('R$ 60.000'));
  // Campo de dinheiro com a largura padrão (igual ao FGTS) e crédito aprovado na linha toda:
  // assim o dinheiro não é jogado para a direita quando todas as formas de compra são marcadas.
  assert.equal(w.document.querySelector('[data-f="valor_dinheiro"]').closest('.campo').style.gridColumn, 'span 1');
  assert.equal(w.document.querySelector('[data-f="valor_fgts"]').closest('.campo').style.gridColumn, 'span 1');
  assert.equal(w.document.querySelector('[data-f="credito_aprovado"]').closest('.campo').style.gridColumn, 'span 3');
  // Financiado abre credito_aprovado
  assert.ok(w.document.querySelector('[data-f="credito_aprovado"]'));
  // Compra com até 3 parceiros virou pergunta (22/12/2026): "Sim, mas quero mais informações" abre o Cód. 3.
  igual(V.campos(3).find(f => f.id === 'parceiros').opcoes, ['Sim', 'Sim, mas quero mais informações', 'Quero comprar sozinho']);
  clicar(w, 'chip', '[data-f="parceiros"][data-v="' + D.PARCERIA.SIM + '"]');
  assert.equal(w.document.querySelector('.mensagem-cadastro .lsm-carta'), null, 'Sim não abre mensagem');
  clicar(w, 'chip', '[data-f="parceiros"][data-v="' + D.PARCERIA.INFO + '"]');
  const cartaParceria = w.document.querySelector('.mensagem-cadastro .lsm-carta');
  assert.match(cartaParceria.textContent, /CÓD \d{4}/);
  mensagemBotao(w, 'Quero comprar sozinho');
  assert.equal(rascunho().d.parceiros, D.PARCERIA.SOZINHO);
  clicar(w, 'chip', '[data-f="parceiros"][data-v="' + D.PARCERIA.INFO + '"]');
  mensagemBotao(w, 'Continuar');
  assert.equal(rascunho().d.parceiros, D.PARCERIA.INFO);
  // Aviso de captação ao informar imóvel para venda (mensagem padrão Love Sale).
  clicar(w, 'chip', '[data-f="imovel_para_venda"][data-v="Sim"]');
  const cartaVenda = w.document.querySelector('.mensagem-cadastro .lsm-carta');
  assert.ok(cartaVenda);
  assert.match(cartaVenda.textContent, /Após o envio do cadastro, o corretor responsável pela captação entrará em contato/);
  assert.equal(cartaVenda.querySelectorAll('.lsm-carta-att').length, 0, 'sem "Att: Equipe Love Sale" (17/12/2026)');
  mensagemBotao(w, 'Continuar');
  clicar(w, 'chip', '[data-f="imovel_para_venda"][data-v="Não"]');
  assert.equal(V.campos(3).some(f => f.id === 'aviso_fgts'), false, 'sem a faixa amarela da regra da Caixa (22/12/2026)');
  clicar(w, 'avancar');
  await tick();
  // Cód. 2 antes da etapa opcional: a ação de continuar pula os dados bancários.
  const cartaBancaria = w.document.querySelector('.mensagem-cadastro .lsm-carta');
  assert.ok(cartaBancaria);
  assert.match(cartaBancaria.textContent, /CÓD \d{4}/);
  const botaoPreencher = cartaBancaria.querySelector('[data-act="inv-bancarios"][data-v="preencher"]');
  assert.ok(botaoPreencher.classList.contains('lsm-carta-btn'), 'botão azul padrão da mensagem Love Sale');
  const pularBancarios = cartaBancaria.querySelector('[data-act="inv-bancarios"][data-v="pular"]');
  assert.ok(pularBancarios.classList.contains('link') && pularBancarios.closest('.lsm-carta-link'), 'pular é texto de link abaixo do botão');
  mensagemBotao(w, 'Continuar sem preencher');
  await tick();
  assert.match(w.location.hash, /resumo/);
  assert.equal(rascunho().d.bancarios_opcao, 'pular');
  assert.match(w.document.body.textContent, /Não informados agora \(opcional\)/);
  // Resumo de 22/12/2026: termos no fim (LGPD já marcado), sem balão e sem botão no topo.
  assert.equal(w.document.querySelector('.rs-guia-fim, .rs-topo'), null);
  const lgpd = w.document.querySelector('[data-f="aceite_lgpd"]');
  assert.ok(lgpd.checked && !lgpd.disabled, 'aceite do básico vem marcado e pode ser desmarcado');
  assert.equal(w.document.querySelector('[data-f="autoriza_consulta_spc"]').checked, false);
  clicar(w, 'enviar-cadastro');
  assert.match(w.location.hash, /resumo/, 'sem a autorização SPC/Serasa não envia');
  assert.ok(w.document.querySelector('.tem-erro [data-f="autoriza_consulta_spc"], .tem-erro'));
  w.LS.app.preencher();
  assert.equal(w.document.querySelector('[data-f="autoriza_consulta_spc"]').checked, true);
  assert.equal(rascunho().d.aceite_lgpd, true);
  assert.equal(w.document.querySelector('[data-f="autorizou_consulta"]').checked, false);
  assert.equal(w.document.querySelector('[data-f="autoriza_oportunidades"]').checked, false);
  w.document.querySelector('[data-f="autorizou_consulta"]').click();
  const ids = API.lista().map(r => r.id);
  clicar(w, 'enviar-cadastro');
  await tick();

  // ---------- 4. 100% + Cód. 4 + Cód. 5 · roteado para o Corretor do convite ----------
  assert.equal(w.location.hash, '#/area');
  assert.equal(w.document.querySelector('.area-trabalho-pessoal'), null);
  const confirmacao = w.document.querySelector('.mensagem-cadastro .lsm-carta');
  assert.match(confirmacao.textContent, /PARABÉNS ❤️/);
  assert.match(confirmacao.textContent, /100% CONCLUÍDO/);
  assert.match(confirmacao.textContent, /CÓD \d{4}/);
  assert.equal(confirmacao.querySelector('[data-act="sair"]'), null);
  mensagemBotao(w, 'Continuar para a área de trabalho');
  assert.ok(w.document.querySelector('.area-trabalho-pessoal .area-hero'));
  assert.equal(w.document.getElementById('modal').hidden, true);
  assert.ok(w.document.querySelector('.um-menu [data-v="acompanhar"]'));
  assert.ok(w.document.querySelector('.um-menu [data-v="todas-mensagens"] .um-num'));
  assert.ok(w.document.querySelector('.um-menu [data-v="area"]'));
  const r = API.lista().find(x => !ids.includes(x.id));
  assert.ok(r);
  assert.equal(r.responsavel.id, 'CRT-0001', 'indicado por Corretor → fila do Corretor');
  assert.equal(r.responsavel.tipo, 'CRT');
  assert.equal(r.status, 'novo');
  assert.equal(r.d.banco, undefined, 'bancários pulados não são gravados');
  assert.equal(r.d.indicador_codigo, 'CRT-0001');
  const msgsDe = id => API.mensagens().filter(m => m.reg === id).map(m => m.cod);
  for (const c of ['Cód. 4', 'Cód. 5', 'Cód. 7', 'Cód. 9']) assert.ok(msgsDe(r.id).includes(c), c);
  assert.equal(API.mensagens().find(m => m.reg === r.id && m.cod === 'Cód. 9').resp, 'CRT-0001');
  // Financiado sem crédito + autorização marcada → pré-análise na fila do Correspondente
  assert.equal(r.d.credito_aprovado, 'Não');
  assert.ok(r.fin && /^CRD-\d{4}$/.test(r.fin.consultaId), 'CRD aberto na fila');
  assert.ok(r.cap, 'precisa vender antes → captação');
  assert.equal(API.captadorDe(r).id, 'CRT-0001', 'captador = responsável do investidor');
  assert.equal(API.acoes.enviarCadastro(r.d).ok, false, 'sem duplicidade');

  // ---------- 5. Roteamento pela API ----------
  const L = w.ApiLideres,
    Q = w.ApiCorrespondentes.consultas,
    cor = w.ApiCorrespondentes.vitrine()[0];
  assert.ok(cor, 'há correspondente ATIVO');
  let seq = 0;
  const novoInv = (extra = {}) => {
    seq++;
    const d = {
      ...API.exemplo(1),
      nome_completo: 'Investidor Cenário ' + seq + ' Teste',
      whatsapp: API.whatsappTeste(),
      cpf: w.LS.cpfTeste(871236000 + seq),
      email: 'cenario' + seq + '@example.invalid',
      email_confirmacao: 'cenario' + seq + '@example.invalid',
      bancarios_opcao: 'pular',
      formas_compra: [D.formas[0]],
      credito_aprovado: '',
      vender_antes: 'Não',
      imovel_para_venda: 'Não',
      ...extra
    };
    d.cpf_cnpj_favorecido = d.cpf;
    const ret = API.acoes.enviarCadastro(d);
    assert.equal(ret.ok, true, ret.erro);
    return API.obter(ret.id);
  };
  const lid = L.obter('LID-0002');
  assert.equal(lid.status, 'verificado');
  const viaLider = novoInv({ indicador_codigo: 'LID-0002', origem: w.LS.convite.ORIGEM, origem_ref: true });
  assert.equal(viaLider.responsavel.id, 'LID-0002', 'indicado por Líder → fila do Líder');
  assert.equal(viaLider.responsavel.tipo, 'LID');
  const organico = novoInv();
  assert.equal(organico.responsavel.id, 'ADM', 'sem indicação → Rede Love Sale');
  assert.match(organico.origem_roteamento, /Sem indicação/);
  assert.equal(msgsDe(organico.id).includes('Cód. 9'), false, 'Rede recebe pelo Cód. 7 da ADM');
  const liderEmAnalise = novoInv({ indicador_codigo: 'LID-0004' });
  assert.equal(liderEmAnalise.responsavel.id, 'ADM', 'Líder em análise não recebe');
  assert.match(liderEmAnalise.origem_roteamento, /não está ativo/);
  const crtInativo = w.ApiCorretores.lista().find(c => c.status !== 'ativo');
  assert.equal(novoInv({ indicador_codigo: crtInativo.id }).responsavel.id, 'ADM', 'Corretor não ATIVO → Rede');
  // Rede pode ficar ou realocar para Corretor ou Líder
  assert.equal(API.acoes.atribuir(organico.id, 'Código inexistente').ok, false);
  assert.equal(API.acoes.atribuir(organico.id, 'LID-0004').ok, false, 'Líder em análise não é elegível');
  assert.equal(API.acoes.atribuir(organico.id, 'LID-0001').ok, true);
  assert.equal(API.obter(organico.id).responsavel.tipo, 'LID');
  assert.equal(API.acoes.atribuir(organico.id, 'CRT-0002').ok, true);
  assert.equal(API.obter(organico.id).responsavel.id, 'CRT-0002');
  assert.equal(API.acoes.atribuir(organico.id, 'ADM').ok, true, 'volta para a Rede');
  // Início do atendimento e 24 h
  assert.equal(API.acoes.compra(organico.id, 'IMV-1').ok, false, 'sem atendimento iniciado');
  assert.equal(API.acoes.iniciarAtendimento(organico.id).ok, true);
  assert.equal(API.obter(organico.id).status, 'atendimento');
  assert.equal(API.acoes.iniciarAtendimento(organico.id).ok, false);
  // Pendentes × Cadastrados e as ações do responsável
  assert.equal(API.grupoCadastro({ status: 'novo' }), 'pendentes');
  for (const s of ['atendimento', 'aguardando', 'compra']) assert.equal(API.grupoCadastro({ status: s }), 'cadastrados');
  const imovel = codigo => ({ codigo, tipo: 'Apartamento', cidade: D.cidades[0], finalidade: 'Moradia', valor: 'R$ 200.000,00' });
  assert.equal(API.acoes.oportunidade(viaLider.id, imovel('IMV-0')).ok, false, 'novo não recebe oferta');
  assert.equal(API.acoes.aguardarImovel(viaLider.id).ok, false, 'novo não aguarda');
  assert.equal(API.acoes.oportunidade(organico.id, imovel('IMV-1')).ok, true);
  assert.equal(API.obter(organico.id).status, 'atendimento');
  assert.equal(API.acoes.aguardarImovel(organico.id).ok, true);
  assert.equal(API.acoes.aguardarImovel(organico.id).ok, false);
  assert.equal(API.acoes.compra(organico.id, 'IMV-1').ok, false, 'compra só em atendimento');
  assert.equal(API.acoes.oportunidade(organico.id, imovel('imv-1')).ok, false, 'imóvel repetido');
  assert.equal(API.obter(organico.id).status, 'aguardando', 'oferta repetida não muda o status');
  assert.equal(API.acoes.oportunidade(organico.id, imovel('IMV-2')).ok, true);
  assert.equal(API.obter(organico.id).status, 'atendimento', 'imóvel novo retoma o atendimento');
  assert.match(API.obter(organico.id).hist.at(-1)[1], /IMV-2 ofertado.*aguardando → atendimento/);
  assert.ok(msgsDe(organico.id).includes('Cód. 8'));
  API.atualizar(viaLider.id, x => (x.atribuidoEm = Date.now() - 25 * API.HORA));
  assert.ok(API.acoes.verificarPrazos().includes(viaLider.id));
  assert.ok(msgsDe(viaLider.id).includes('Cód. 20'), 'alerta de 24 h à ADM');
  assert.equal(API.acoes.verificarPrazos().length, API.acoes.verificarPrazos().length, 'sem duplicar alerta');
  assert.equal(API.mensagens().filter(m => m.reg === viaLider.id && m.cod === 'Cód. 20').length, 1);

  // ---------- 6. Crédito: com autorização abre a fila. Sem autorização, a análise pode ser solicitada depois. ----------
  const comCred = novoInv({ formas_compra: [D.FINANCIADO], credito_aprovado: 'Não', autorizou_consulta: true });
  const crd = Q.obter(comCred.fin.consultaId);
  assert.equal(crd.tipo, 'CREDITO');
  assert.equal(crd.modulo, 'investidores');
  assert.equal(crd.cpf.includes('•'), false);
  assert.equal(Q.enviarAoBanco(crd.id, { banco: 'Banco fictício', correspondente_id: cor.id }).ok, true);
  assert.equal(Q.resultadoCredito(crd.id, { aprovado: true, valor: 'R$ 300.000,00' }).ok, true);
  assert.equal(API.obter(comCred.id).fin.status, 'aprovado', 'resposta do correspondente devolvida ao investidor');
  assert.equal(API.obter(comCred.id).fin.valor_aprovado, 'R$ 300.000,00');
  assert.ok(msgsDe(comCred.id).includes('Cód. 12'));
  const pendCredito = novoInv({
    formas_compra: [D.FINANCIADO],
    credito_aprovado: 'Não',
    autorizou_consulta: false,
    autoriza_oportunidades: false
  });
  assert.equal(Q.daOrigem('investidores', pendCredito.id), null, 'nenhum envio antes do opt-in');
  assert.ok(API.acoes.solicitarAnaliseCredito(pendCredito.id).ok);
  assert.ok(Q.obter(API.obter(pendCredito.id).fin.consultaId));
  assert.equal(API.acoes.solicitarAnaliseCredito(pendCredito.id).ok, false, 'pedido único');
  assert.ok(API.acoes.preferenciaOportunidades(pendCredito.id, true).ok);
  assert.equal(API.obter(pendCredito.id).d.autoriza_oportunidades, true);
  assert.ok(API.acoes.preferenciaOportunidades(pendCredito.id, false).ok);
  assert.equal(novoInv({ formas_compra: [D.FINANCIADO], credito_aprovado: 'Sim' }).fin, null, 'crédito aprovado não abre pré-análise');
  assert.equal(API.acoes.banco(comCred.id, 'Banco').ok, false, 'sem pedido duplicado');
  const semLocal = novoInv({ cidades_compra: [D.QUALQUER_COMPRA], formas_compra: [D.formas[0]], autorizou_consulta: true, autoriza_oportunidades: false });
  assert.equal(semLocal.d.autorizou_consulta, false, 'compra à vista descarta consentimento de crédito antigo');
  assert.equal(Q.daOrigem('investidores', semLocal.id), null);
  assert.ok(API.acoes.iniciarAtendimento(semLocal.id).ok);
  assert.ok(API.acoes.oportunidade(semLocal.id, { ...imovel('IMV-RECIFE'), cidade: 'Recife – PE' }).ok);
  assert.equal(msgsDe(semLocal.id).includes('Cód. 16'), false, 'sem alerta de oportunidades por padrão');

  // ---------- 7. Captação: imóvel para venda → captador = responsável; ADM pode alocar captador ----------
  const capInv = novoInv({ imovel_para_venda: 'Sim', indicador_codigo: 'LID-0001' });
  assert.equal(capInv.cap.status, 'contato');
  assert.equal(API.captadorDe(capInv).id, 'LID-0001');
  assert.ok(msgsDe(capInv.id).includes('Cód. 14'));
  assert.equal(API.acoes.atribuirCaptador(capInv.id, 'CRT-0003').ok, true);
  assert.equal(API.captadorDe(API.obter(capInv.id)).id, 'CRT-0003');
  assert.equal(API.acoes.atribuirCaptador(capInv.id, '').ok, true, 'volta a seguir o responsável');
  assert.equal(API.captadorDe(API.obter(capInv.id)).id, 'LID-0001');
  assert.equal(API.acoes.agendar(capInv.id, { tipo: 'Casa', endereco: 'Rua fictícia', data: '10/12/2026' }).ok, true);
  assert.equal(API.acoes.captar(capInv.id, 'IMO-001').ok, true);
  // interesses (Grids 5, 6 e 8)
  const inter = novoInv({ info_leiloes: 'Sim', imovel_outro_corretor: 'Apto no Gonzaga', parceiros: D.PARCERIA.SIM });
  igual(API.interesses(inter.d).sort(), ['leiloes', 'outro_corretor', 'parceiros']);
  assert.ok(V.etapa(3, { ...inter.d, parceiros: '' }).parceiros, 'a pergunta dos parceiros é obrigatória');

  // ---------- 8. Validações ----------
  assert.ok(V.etapa(1, { ...r.d, cidades_investimento: D.cidades.slice(0, 4) }).cidades_investimento);
  assert.equal(V.etapa(1, { ...r.d, cidades_investimento: [...D.cidades] }).cidades_investimento, undefined, 'Todas antes e depois das opções especiais');
  assert.equal(V.etapa(1, { ...r.d,
    cidades_investimento: [D.cidades[0], 'Qualquer cidade aonde leilão seja lucrativo.', 'Outras'],
    cidades_outra: 'Recife' }).cidades_investimento, undefined, 'opções especiais da Etapa 2');
  assert.equal(V.campos(2).some(f => f.id === 'leilao_bancos'), false, 'campo removido da Busca');
  assert.ok(V.etapa(2, { ...r.d, cidades_compra: [] }).cidades_compra);
  assert.ok(V.etapa(1, { ...r.d, data_nascimento: '01/01/2015' }).data_nascimento, 'menor de 18 (data em Atividade desde 18/12/2026)');
  igual(V.etapa(D.OPCIONAL, { bancarios_opcao: 'pular' }), {}, 'bancários pulados não validam');
  // Modelo padrão de dados bancários (Corretores, 18/12/2026): a chave Pix é opcional; desde 22/12/2026 os outros também.
  assert.equal(V.etapa(D.OPCIONAL, { ...API.exemplo(1), bancarios_opcao: 'preencher', pix: '' }).pix, undefined, 'preenchendo, PIX opcional');
  igual(V.etapa(D.OPCIONAL, { bancarios_opcao: 'preencher' }), {}, 'nenhum dado bancário é obrigatório (22/12/2026)');

  // ---------- 9. Acompanhamento / Minha área / Meus dados ----------
  w.LS.ir('area');
  await tick();
  assert.ok(w.document.querySelector('.area-trabalho-pessoal'), 'a área abre já com o status Novo');
  assert.equal(w.document.getElementById('modal').hidden, true, 'a confirmação não se repete');
  w.LS.ir('acompanhar');
  await tick();
  assert.match(w.document.body.textContent, /100% preenchido/);
  assert.ok(w.document.querySelector('.rs-bloco').textContent.includes('Corretor · ' + nomeCrt), 'responsável no acompanhamento');
  assert.match(w.document.querySelector('.rs-bloco').textContent, /NOVO.*Imóveis ofertados \(0\)/);
  // As mensagens do cadastro entram em Minhas Mensagens (22/12/2026).
  w.LS.ir('mensagens');
  await tick();
  const doCadastro = API.mensagens().filter(m => m.para === 'Investidor' && m.reg === r.id);
  const noGrid = w.ApiTodasMensagens.listar('investidores', r.id).todas;
  assert.ok(doCadastro.length && doCadastro.every(m => noGrid.filter(x => x.origem === m.id).length === 1));
  w.LS.ir('meus-dados');
  await tick();
  assert.match(w.document.body.textContent, /Somente consulta/);
  assert.equal(w.document.querySelector('[data-act="rs-editar"]'), null);

  // ---------- 10. Caminho "QUERO PREENCHER AGORA" (bancários salvos e mascarados) ----------
  // Sair da conta leva para a Home (o jsdom não navega); o novo cadastro recomeça pelo convite.
  let foiParaHome = 0;
  w.LS.irHome = () => foiParaHome++;
  clicar(w, 'sair');
  assert.equal(foiParaHome, 1);
  w.LS.ir('convite');
  await tick();
  clicar(w, 'bv-criar');
  await tick();
  w.LS.app.preencher();
  clicar(w, 'aceitar-convite');
  await tick();
  for (const slug of ['basico', 'atividade', 'busca', 'financeiro']) {
    assert.match(w.location.hash, new RegExp(slug));
    w.LS.app.preencher();
    clicar(w, 'avancar');
    await tick();
    if (slug === 'basico') {
      clicar(w, 'lsm-fechar');
      clicar(w, 'cor-continuar');
      await tick();
    }
  }
  assert.match(w.document.querySelector('.mensagem-cadastro').textContent, /informar seus dados bancários depois, quando for necessário/);
  mensagemBotao(w, 'Quero preencher agora');
  await tick();
  assert.match(w.location.hash, /bancarios/);
  assert.match(w.document.body.textContent, /Proteção dos seus dados bancários \(LGPD\)/);
  assert.doesNotMatch(w.document.body.textContent, /salvos e mascarados/);
  assert.equal(w.document.querySelector('[data-f="favorecido"]').value, '', 'o nome do favorecido não vem sozinho (22/12/2026)');
  assert.equal(w.document.querySelectorAll('.card.form .campo .ast').length, 0, 'nenhum campo obrigatório');
  w.LS.app.preencher();
  // Chave Pix é opcional no modelo padrão: o Preencher não a completa, então o teste informa uma.
  const pixInp = w.document.querySelector('[data-f="pix"]');
  pixInp.value = 'investidor.teste@example.invalid';
  pixInp.dispatchEvent(new w.Event('input', { bubbles: true }));
  clicar(w, 'avancar');
  await tick();
  assert.match(w.location.hash, /resumo/);
  w.LS.app.preencher();
  const ids2 = API.lista().map(x => x.id);
  clicar(w, 'enviar-cadastro');
  await tick();
  mensagemBotao(w, 'Continuar para a área de trabalho');
  const comBanco = API.lista().find(x => !ids2.includes(x.id));
  assert.ok(comBanco.d.conta && comBanco.d.pix);
  assert.ok(w.LS.valido.cpf(comBanco.d.cpf_cnpj_favorecido), 'documento do titular informado na etapa');
  w.LS.ir('meus-dados');
  await tick();
  assert.equal(w.document.body.textContent.includes(comBanco.d.conta), false, 'conta mascarada em Meus dados');
  assert.match(w.document.body.textContent, /Chave cadastrada \(mascarada\)/);

  // ---------- 11. ADM ----------
  const adm = pagina('dashboard-adm/index.html', { antes: a => copiar(w, a) }),
    a = adm.window;
  await tick();
  a.LS.render();
  assert.equal(a.LS.adm.modulos().length, totalCadastros);
  a.LS.ir('setor/cadastros');
  await tick();
  assert.equal(a.document.querySelectorAll('.dbq').length, totalCadastros + 1, 'Compradores, os cadastros (menos Colaboradores, que tem item próprio) e Dependências');
  assert.equal(a.LS.adm.modulos().find(m => m.codigo === 'investidores').icone, 'leilao');
  a.LS.ir('investidores');
  await tick();
  assert.equal(a.document.querySelector('.db-voltar').dataset.v, 'setor/cadastros');
  assert.ok(a.document.querySelector('.gadv td .cod'));
  assert.match(a.document.querySelector('.gadv').textContent, /Rede Love Sale/);
  assert.match(a.document.querySelector('.gadv').textContent, /Cód\. 4/);
  const abasInv = () => [...a.document.querySelectorAll('.abas button')].map(b => b.dataset.v);
  igual(abasInv(), ['todos', 'preenchendo', 'pendentes', 'cadastrados', 'recusados']);
  assert.equal(a.document.querySelectorAll('.adv-producao').length, 0, 'sem Linha de Produção');
  assert.equal(a.document.querySelector('[data-act="inv-ofertar"], [data-act="inv-aguardar"], [data-act="inv-compra"]'), null);
  // Quem ainda está preenchendo já aparece com as opções escolhidas (22/12/2026).
  const parciais = a.ApiInvestidores.emPreenchimento();
  assert.ok(parciais.length >= 2);
  assert.match(a.document.querySelector('.gadv tbody').textContent, /Otávio Ramos Bittencourt.*PREENCHENDO/);
  assert.equal(parciais.some(p => 'cpf' in p.d || 'banco' in p.d), false, 'sem CPF nem banco no andamento');
  a.ApiInvestidores.st.gravar('rascunhos', {});
  a.LS.render();
  const linhaInv = id => [...a.document.querySelectorAll('.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === id);
  const btnInv = (tr, txt) => [...tr.querySelectorAll('.gb')].find(b => b.lastChild.textContent.trim() === txt);
  const botoesInv = tr => [...tr.querySelectorAll('.gb')].map(b => b.lastChild.textContent.trim());
  const inv8 = linhaInv('INV-0008');
  igual(botoesInv(inv8), ['Abrir', 'Zap', 'Ver bancários', 'Atender', 'Realocar', 'Desativar', 'Histórico']);
  assert.equal(inv8.querySelectorAll('.gb.proxima').length, 0, 'sem pulso');
  assert.equal(inv8.querySelectorAll('.gb.off').length, 0, 'sem cinza');
  assert.match(btnInv(inv8, 'Atender').dataset.motivo, /atendimento está com/);
  assert.ok(!btnInv(linhaInv('INV-0006'), 'Atender').classList.contains('feito'), 'azul suave só depois do clique do gestor');
  igual(botoesInv(linhaInv('INV-0007')), ['Abrir', 'Zap', 'Ver bancários', 'Atender', 'Realocar', 'Reabrir', 'Histórico']);
  btnInv(inv8, 'Ver bancários').click();
  await tick();
  assert.match(a.location.hash, /investidores\/ficha\/INV-0008/);
  assert.ok(a.document.getElementById('fc-et-' + D.OPCIONAL), 'ficha na seção de dados bancários');
  a.LS.ir('investidores/investidores');
  await tick();
  assert.ok(a.document.querySelector('.gadv td .cod'));
  a.LS.ir('investidores/pendentes');
  await tick();
  igual(abasInv(), ['todos', 'preenchendo', 'pendentes', 'cadastrados', 'recusados']);
  assert.equal(a.document.querySelector('.abas button.on').dataset.v, 'pendentes');
  assert.equal(a.document.querySelector('[data-act="inv-ofertar"]'), null, 'ADM não oferta imóveis');
  assert.ok(a.document.querySelector('[data-act="inv-desativar"]'));
  // modal de responsável: Rede + elegíveis (Corretores ATIVOS e Líderes verificados)
  a.document.querySelector('[data-act="inv-corretor"][data-id="' + viaLider.id + '"]').click();
  const opcoes = [...a.document.querySelectorAll('input[name="inv-resp"]')].map(x => x.value);
  assert.equal(opcoes[0], 'ADM');
  assert.ok(opcoes.includes('LID-0001') && opcoes.includes('CRT-0001'));
  assert.equal(opcoes.includes('LID-0004'), false);
  a.document.querySelector('input[name="inv-resp"][value="CRT-0001"]').click();
  clicar(a, 'mbotao', '[data-i="0"]');
  assert.equal(a.ApiInvestidores.obter(viaLider.id).responsavel.id, 'CRT-0001');
  // filtro de interesse
  const sel = a.document.querySelector('[data-inv-interesse]');
  sel.value = 'parceiros';
  sel.dispatchEvent(new a.Event('change', { bubbles: true }));
  await tick();
  const linhas = [...a.document.querySelectorAll('.gadv tbody tr .cod')].map(c => c.textContent);
  assert.ok(linhas.length >= 1 && linhas.every(id => a.ApiInvestidores.interesses(a.ApiInvestidores.obter(id).d).includes('parceiros')),
    'filtro Compra com até 3 parceiros');
  assert.ok(linhas.includes(inter.id));
  a.LS.adm.estado('investidores').interesse = '';
  // visão do responsável: ver como LID-0001
  a.LS.ir('investidores/responsavel');
  await tick();
  const ver = a.document.querySelector('[data-inv-ver-como]');
  ver.value = 'LID-0001';
  ver.dispatchEvent(new a.Event('change', { bubbles: true }));
  await tick();
  assert.ok(a.document.querySelector('[data-act="inv-iniciar"][data-id="' + capInv.id + '"]'));
  assert.equal(a.document.querySelector('[data-id="' + viaLider.id + '"]'), null, 'só os investidores do responsável');
  a.document.querySelector('[data-act="inv-iniciar"][data-id="' + capInv.id + '"]').click();
  assert.equal(a.ApiInvestidores.obter(capInv.id).status, 'atendimento');
  // quatro botões, uma ação cada: Aguardar → Ofertar (com a lista no topo) → compra
  const botaoResp = act => a.document.querySelector('[data-act="inv-' + act + '"][data-id="' + capInv.id + '"]');
  assert.equal(a.ApiInvestidores.acoes.oportunidade(capInv.id, imovel('IMV-R1')).ok, true);
  botaoResp('aguardar').click();
  assert.equal(a.ApiInvestidores.obter(capInv.id).status, 'aguardando');
  assert.equal(botaoResp('compra'), null, 'compra bloqueada enquanto aguarda');
  botaoResp('ofertar').click();
  assert.match(a.document.querySelector('#modal').textContent, /Imóveis já ofertados \(1\).*IMV-R1/);
  clicar(a, 'mfechar');
  // ficha restrita (sem CPF) e ficha da ADM (bancários mascarados)
  a.LS.ir('investidores/resp-ficha/' + capInv.id);
  await tick();
  assert.equal(a.document.body.textContent.includes(w.LS.mascarar('cpf', capInv.d.cpf)), false);
  assert.match(a.document.body.textContent, /IMÓVEIS OFERTADOS \(1\).*IMV-R1/);
  a.LS.ir('investidores/ficha/' + comBanco.id);
  await tick();
  assert.match(a.document.body.textContent, /Roteamento e responsável/);
  assert.match(a.document.body.textContent, /CRT-0001 · /, 'tela interna resolve o código do indicador');
  assert.equal(a.document.body.textContent.includes(comBanco.d.conta), false, 'conta mascarada na ficha');
  assert.equal(a.document.querySelector('[data-act="inv-fin-dados"]'), null, 'sem fluxo do Setor Financeiro');
  clicar(a, 'ficha-dados');
  assert.ok(a.document.body.textContent.includes(comBanco.d.cpf));
  assert.equal(a.document.body.textContent.includes(comBanco.d.conta), false);
  assert.match(a.ApiInvestidores.obter(comBanco.id).hist.at(-1)[1], /consultou dados pessoais/i);
  // financiamentos mostram a fila
  a.LS.ir('investidores/financiamentos');
  await tick();
  assert.match(a.document.querySelector('.gadv').textContent, /CRD-\d{4}/);
  for (const rota of [
    'investidores',
    'investidores/investidores',
    'investidores/responsavel',
    'investidores/financiamentos',
    'investidores/captacao',
    'investidores/mensagens',
    'investidores/mensagens-padrao',
    'correspondentes/consultas',
    'locatarios',
    'lideres'
  ]) {
    a.LS.ir(rota);
    await tick();
    assert.ok(a.document.querySelector('#app').textContent.trim(), rota);
  }
  a.LS.ir('investidores/captacao');
  await tick();
  assert.match(a.document.querySelector('.gadv').textContent, /Captador alocado|Responsável do investidor/);

  // ---------- 12. Migração v2 → v3 (registro e rascunho legados) ----------
  const legado = {
    id: 'INV-0090',
    status: 'atendimento',
    corretor: { id: 'CR-0002', nome: 'Corretor Legado', whatsapp: '(13) 99999-0000' },
    fin: null,
    cap: null,
    criado: '01/12/2026',
    hist: [],
    d: {
      nome_completo: 'Investidor Legado Teste',
      cpf: w.LS.cpfTeste(871299001),
      email: 'legado@example.invalid',
      rg: '12.345.678-9',
      endereco: 'Rua Antiga, 10',
      cidade_atuacao: 'Santos – SP',
      tipos: ['Casa'],
      cidades: ['Santos – SP'],
      forma_compra: D.formas[0],
      experiencia: 'Sim',
      doc_favorecido: '000',
      banco: 'Itaú'
    }
  };
  const mig = pagina('app/dashboard/investidores/index.html', {
    antes: m => {
      m.localStorage.setItem('ls-investidores-v1:cadastros', JSON.stringify([legado]));
      m.localStorage.setItem('ls-investidores-v1:rascunhos', JSON.stringify({
        'x@example.invalid': { d: { tipos: ['Casa'], cidades: [] }, etapa: 3 },
        'todas@example.invalid': { d: { cidades_investimento: ['Qualquer cidade aonde leilão seja lucrativo.', ...D.cidades, 'Outras'] }, etapa: 2, v: 3 }
      }));
    }
  });
  await tick();
  const M = mig.window.ApiInvestidores,
    lg = M.obter('INV-0090');
  igual(M.st.ler('rascunhos', {})['todas@example.invalid'].d.cidades_investimento, D.cidades);
  if (lg) {
    igual(lg.d.tipos_imovel, ['Casa']);
    igual(lg.d.cidades_compra, ['Santos – SP']);
    igual(lg.d.cidades_investimento, ['Santos – SP']);
    igual(lg.d.formas_compra, [D.formas[0]]);
    igual(lg.d.experiencia, [D.EXPERIENCIAS[0]]);
    assert.equal(lg.d.cpf_cnpj_favorecido, '000');
    assert.equal(lg.d.bancarios_opcao, 'preencher');
    assert.equal(lg.d.rg, '12.345.678-9', 'dado antigo preservado no registro');
    assert.equal(lg.responsavel.id, 'CRT-0002');
    assert.ok(lg.inicioEm);
    assert.equal(lg.corretor, undefined);
    const rs = M.st.ler('rascunhos', {})['x@example.invalid'];
    assert.equal(rs.v, 3);
    assert.equal(rs.etapa, 0);
    igual(rs.d.tipos_imovel, ['Casa']);
  } else assert.fail('chave de armazenamento do registro legado mudou');
  const antiga = M.lista().filter(x => Number(x.id.slice(4)) <= 3);
  const manual = { ...lg, id: 'INV-0004' };
  M.gravarLista([...antiga, manual]);
  M.sincronizarExemplos();
  igual(M.obter(manual.id), manual);
  antiga.forEach(x => igual(M.obter(x.id), x));
  assert.equal(M.lista().filter(x => x.exemplo === 'investidor-4').length, 1);
  const atual = M.lista();
  M.sincronizarExemplos();
  igual(M.lista(), atual);
  const tardio = atual.find(x => x.exemplo === 'investidor-8');
  assert.equal(M.estacaoAdm(tardio, tardio.atribuidoEm + 24 * M.HORA), 'novo');
  assert.equal(M.estacaoAdm(tardio, tardio.atribuidoEm + 24 * M.HORA + 1), 'atrasado');
  assert.equal(M.acoes.desativar(tardio.id, ' ').ok, false);
  assert.ok(M.acoes.desativar(tardio.id, 'Pausa na busca.').ok);
  assert.match(M.obter(tardio.id).hist.at(-1)[1], /Pausa na busca/);
  assert.equal(M.acoes.reabrir(tardio.id, ' ').ok, false);
  const reaberto = M.acoes.reabrir(tardio.id, 'Busca retomada.');
  assert.equal(M.estacaoAdm(reaberto.r), 'novo');
  assert.match(reaberto.r.hist.at(-1)[1], /Busca retomada/);
  mig.window.close();

  // Crédito: a ADM registra o resultado direto depois da simulação, sem banco/correspondente (decisão de 11/12/2026).
  const IA = a.ApiInvestidores;
  const credito = IA.lista().find(r => IA.ativo ? IA.ativo(r) && r.fin : r.fin);
  if (credito) {
    IA.atualizar(credito.id, r => { r.fin = { status: 'simulacao' }; });
    assert.equal(IA.acoes.resultado(credito.id, true, 'R$ 100.000,00').ok, false, 'sem simulação não registra o resultado');
    assert.ok(IA.acoes.simular(credito.id, { valor: 'R$ 200.000,00', prazo: '360', parcela: 'R$ 1.900,00' }).ok);
    assert.ok(IA.acoes.resultado(credito.id, true, 'R$ 150.000,00').ok, 'resultado direto pela ADM');
    assert.equal(IA.obter(credito.id).fin.status, 'aprovado');
  } else assert.fail('há um investidor com financiamento');

  igual(errors, []);
  u.window.close();
  adm.window.close();
  console.log('OK · Investidores v3: entrada aberta e ?ref= só com código, 5 etapas (bancários opcionais · Cód. 2), Cód. 3, 100% + Cód. 4/5, ' +
    'roteamento CRT/LID/Rede com realocação e 24 h, crédito → fila CRD, captação com captador, interesses, bancários mascarados, migração v2 → v3 e ADM.');
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
