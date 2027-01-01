/* Teste local de fluxo DOM do módulo Corretores v5 (CRT-0000) e das integrações (Líderes, Correspondentes, Locatários, Investidores).
  Depende do jsdom em ../../love-sale/frontend/node_modules (PC de desenvolvimento), como os outros testes desta pasta.
  Rode na raiz: node tests/corretores.test.cjs. Não substitui o teste visual no navegador. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm, simularEntrada } = require('./sessao-fixture.cjs');
const raiz = path.resolve(__dirname, '..'),
  erros = [];
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
const dataHora = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;
function pagina(rel, armazenado = null, busca = '') {
  const file = path.join(raiz, rel),
    html = fs.readFileSync(file, 'utf8'),
    vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + busca, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  // copia o localStorage de outra página antes dos scripts (as páginas reais compartilham a origem)
  if (armazenado) for (const [k, v] of Object.entries(armazenado)) dom.window.localStorage.setItem(k, v);
  simularEntrada(dom.window, rel);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) dom.window.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  return dom;
}
const copiar = w =>
  Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => w.localStorage.key(i)).map(k => [k, w.localStorage.getItem(k)]));
const click = (w, act, extra = '') => {
  const el = w.document.querySelector('[data-act="' + act + '"]' + extra);
  assert.ok(el, act + extra);
  el.click();
};
const fecharAvisos = async w => {
  for (let i = 0; i < 4; i++) {
    await tick(80);
    const b = w.document.querySelector('[data-act="lsm-fechar"]');
    if (!b) return;
    b.click();
  }
};

async function main() {
  // ---------- 1. Especificação v5 e sementes compatíveis ----------
  const dom = pagina('app/dashboard/corretores/index.html'),
    w = dom.window;
  await tick();
  const API = w.ApiCorretores,
    A = API.acoes,
    D = w.CorretoresDados,
    V = w.ValidacaoCorretores,
    L = w.ApiLideres,
    Q = w.ApiCorrespondentes.consultas;
  assert.equal(D.MENSAGENS.length, 26);
  // Ajustes de layout pedidos em 18/12/2026.
  const etapaDe = slug => D.etapas.find(e => e.slug === slug);
  const campoDe = (slug, id) => etapaDe(slug).secoes.flatMap(s => s.campos).find(f => f.id === id);
  assert.equal(campoDe('profissional', 'veiculo').novaLinha, true, 'Veículo na linha de baixo');
  assert.equal(etapaDe('bancarios').sub, '', 'sem o texto da conta de comissões');
  assert.equal(campoDe('bancarios', 'cpf_cnpj_titular').dica, undefined, 'sem a dica do CPF');
  const escolaridade = etapaDe('formacao').secoes[0];
  assert.equal(escolaridade.fluxo, true, 'Escolaridade com 1 item por linha');
  assert.equal(escolaridade.campos.filter(f => f.novaLinha).map(f => f.id).join(','), 'segundo_grau,faculdade_situacao,pos_graduacao');
  assert.ok(campoDe('formacao', 'faculdade_curso') && campoDe('formacao', 'faculdade_nome'), 'curso e faculdade separados');
  assert.equal(campoDe('formacao', 'idioma_outro').novaLinha, true, 'Outro idioma na linha de baixo');
  assert.equal(campoDe('disponibilidade', 'trabalha_domingo_feriado').novaLinha, true, 'Domingos e feriados na linha de baixo');
  assert.deepEqual(
    [...D.MENSAGENS.map(m => m.id)],
    Array.from({ length: 26 }, (_, i) => 'CR-' + String(i + 1).padStart(2, '0'))
  );
  assert.equal(D.etapas.length, 9, 'Básico + 8.1 a 8.8');
  assert.ok(D.etapas.every(e => e.secoes.every((s, i) => s.titulo.startsWith('PARTE ' + (i + 1) + ' · '))));
  assert.equal(Object.keys(D.ST).filter(k => !['inativo', 'escolher_lider'].includes(k)).length, 9, 'os status oficiais, sem AGUARDANDO LÍDER (+ ESCOLHER LIDERANÇA e INATIVO)');
  assert.ok(V.campos(5).some(f => f.id === 'especialidades' && f.max === 3), '8.5 mantém especialidades (até 3)');
  assert.ok(V.campos(5).some(f => f.id === 'especialidade_filtro'));
  // Cadastro básico unificado (18/12/2026): LGPD e WhatsApp no Básico; a autorização SPC/CRECI segue em Profissional.
  assert.ok(['aceite_lgpd', 'aceite_whatsapp'].every(k => V.campos(0).some(f => f.id === k && f.req !== false)), 'aceites no Básico');
  assert.ok(V.campos(1).some(f => f.id === 'autoriza_consulta_cpf_creci' && f.req !== false), 'autorização SPC/CRECI em Profissional');
  assert.ok(API.lista().every(r => /^CRT-\d{4}$/.test(r.id)), 'código oficial CRT-0000');
  assert.equal(API.ativos().length, 17);
  assert.equal(API.ativos().filter(c => c.d.especialidades.includes('Leilões de imóveis')).length, 3);
  assert.equal(API.equipe('LID-0001').length, 9, 'até 10 por líder: sobra uma vaga');
  assert.deepEqual([...API.equipe('LID-0002').map(c => c.id)], ['CRT-0025']);
  assert.equal(w.LS.convite.idCorretor('CR-0005'), 'CRT-0005', 'legado CR-0005 vira CRT-0005');

  // ---------- 2. Entrada aberta › conta (CONVIDADO · CR-01) › Básico com bairros em chips ----------
  click(w, 'bv-criar');
  await tick();
  w.LS.app.preencher();
  click(w, 'aceitar-convite');
  await tick();
  assert.match(w.location.hash, /cadastro\/basico/);
  const id = API.st.ler('sessao', {}).reg,
    reg = () => API.obter(id);
  assert.match(id, /^CRT-\d{4}$/);
  assert.equal(reg().status, 'convidado');
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-01'));
  // 17/12/2026: nenhuma etapa espera a ADM. 22/12/2026: a etapa seguinte tem cadeado só até a anterior ser concluída.
  const travas = [...w.document.querySelectorAll('.passo.bloq')].map(p => p.dataset.msg);
  assert.ok(travas.length && travas.every(msg => msg === 'Conclua as etapas anteriores.'), 'cadastro completo de uma vez: nada espera a ADM');
  click(w, 'avancar');
  assert.ok(w.document.querySelector('.erro-geral'), 'básico vazio não avança');
  w.LS.app.preencher();
  const rasc = () => API.st.ler('rascunhos', {})[reg().d.email].d;
  assert.equal(w.document.querySelectorAll('.campo.trav .ast').length, 0);
  assert.doesNotMatch(w.document.body.textContent, /Convite \/ Indicação da rede/, 'opção de convite fora do básico');
  click(w, 'avancar');
  await tick();
  // Fim do Cadastro Básico (18/12/2026): mensagem padrão › coração do fundador, uma vez só.
  assert.match(w.document.body.textContent, /Recebemos seu cadastro básico/);
  click(w, 'lsm-fechar');
  assert.match(w.document.body.textContent, /FICAMOS MUITO CONTENTES/);
  click(w, 'cor-continuar');
  await tick();
  // Padrão de 17/12/2026: segue direto para as etapas 2 a 9, com os avisos CR-19 a CR-25, antes de enviar.
  assert.match(w.location.hash, /cadastro\/profissional/);
  w.LS.app.preencher();
  // bairros: até 5 em chips com ✕, o 6º é bloqueado; "Todos os bairros" limpa a lista
  click(w, 'dd', '[data-f="bairros_desejados"]');
  click(w, 'dd-todas', '[data-f="bairros_desejados"]');
  assert.equal(rasc().todos_bairros, true);
  assert.equal(rasc().bairros_desejados.length, 0);
  click(w, 'dd-todas', '[data-f="bairros_desejados"]');
  assert.equal(rasc().todos_bairros, false);
  for (let i = 0; i < 6; i++) {
    const op = w.document.querySelector('[data-act="dd-varias"][data-f="bairros_desejados"][aria-selected="false"]');
    if (!op) break;
    op.click();
  }
  assert.equal(rasc().bairros_desejados.length, 5, 'no máximo 5 bairros');
  click(w, 'dd-tirar', '[data-v="' + rasc().bairros_desejados[0] + '"]');
  assert.equal(rasc().bairros_desejados.length, 4);
  assert.ok(V.etapa(1, { ...rasc(), autoriza_consulta_cpf_creci: false }).autoriza_consulta_cpf_creci, 'autorização SPC/CRECI obrigatória');
  assert.equal(reg().status, 'convidado', 'nada é enviado antes das 9 etapas');
  const vistos = [];
  for (let passo = 0; passo < 40 && !/resumo-cadastro/.test(w.location.hash); passo++) {
    const aviso = w.document.querySelector('.lsm-cod b');
    if (aviso) {
      vistos.push(aviso.textContent);
      click(w, 'lsm-fechar');
      await tick();
      continue;
    }
    if (/conhecimentos/.test(w.location.hash)) {
      const ch = v => w.document.querySelector('[data-act="chip"][data-f="especialidades"][data-v="' + v + '"]').click();
      ['Residencial', 'Comercial', 'Rural', 'Industrial'].forEach(ch);
      assert.equal(rasc().especialidades.length, 3, 'a 4ª especialidade é bloqueada');
    }
    if (/bancarios/.test(w.location.hash)) assert.equal(rasc().cpf_cnpj_titular, rasc().cpf, 'Bancários com o CPF do corretor');
    w.LS.app.preencher();
    click(w, 'avancar');
    await tick();
  }
  ['CR-19', 'CR-21', 'CR-22', 'CR-23', 'CR-24', 'CR-25'].forEach(c => assert.ok(vistos.includes(w.LS.mensagensPadrao.obter('corretores:' + c).codigo), 'aviso ' + c));
  assert.match(w.location.hash, /resumo-cadastro/);
  assert.equal(w.document.querySelectorAll('.rs-bloco').length, 9, 'resumo com as 9 etapas');
  click(w, 'cr-enviar-cadastro');
  await tick();
  assert.equal(w.location.hash, '#/area');
  assert.equal(reg().status, 'pendente');
  assert.equal(reg().completo, true);
  assert.equal(API.pct(reg().d), 100, 'perfil 100% já no envio');
  assert.ok(reg().d.aceite_termos_rede && reg().aceiteRede?.versao, 'termos da rede aceitos no envio');
  assert.match(w.document.querySelector('#app > .mensagem-cadastro').textContent, /Cadastro concluído/);
  assert.equal(API.st.ler('sessao', {}).reg, id, 'o mesmo registro do CONVIDADO');
  assert.ok(reg().autorizacao_spc_creci?.em);
  click(w, 'lsm-fechar');
  assert.ok(w.document.querySelector('.area-trabalho-pessoal .area-hero'));
  assert.ok(w.document.querySelector('.aviso-cadastro'));
  assert.equal(w.document.querySelector('.statusbox'), null);
  assert.ok(w.document.querySelector('main [data-v="ver-cadastro"]'));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-02' && m.para === 'Corretor'));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-02' && m.para === 'ADM interna'));
  assert.equal(A.enviarBasico(reg().d).ok, false, 'CPF/CRECI/e-mail não se repetem');
  const pjUsado = API.lista().find(r => r.d.creci_pj_numero).d;
  const outroCorretor = {
    ...reg().d, cpf: w.LS.cpfTeste(741902031), email: 'outro.corretor@example.invalid', creci_pf_numero: '873.241',
    whatsapp: '(13) 99991-7112',
    creci_pj_numero: pjUsado.creci_pj_numero, creci_pj_uf: pjUsado.creci_pj_uf
  };
  assert.match(A.enviarBasico(outroCorretor).erro || '', /Já existe/, 'CRECI PJ já usado na UF é recusado');

  // ---------- 3. Verificações paralelas: SPC pela fila real de Correspondentes + CRECI ----------
  assert.equal(A.aprovar(id).ok, false, 'sem verificação não aprova');
  const cor = w.ApiCorrespondentes.vitrine()[0];
  assert.ok(cor, 'há correspondente ATIVO');
  assert.equal(A.enviarCpf(id, cor.id).ok, true);
  assert.equal(reg().status, 'verificacao');
  const pedido = Q.obter(reg().spc.pedido);
  assert.ok(pedido && pedido.modulo === 'corretores' && pedido.ref_id === id && /^SPC-\d{4}$/.test(pedido.id));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-03' && m.para === 'Correspondente'));
  assert.equal(A.enviarCpf(id, cor.id).ok, false, 'sem pedido duplicado');
  assert.equal(A.enviarCreci(id).ok, true);
  // Sem comprovante (11/12/2026): fica só quem consultou (usuário da sessão ADM) e quando.
  assert.equal(A.resultadoCreci(id, 'INATIVO').ok, true);
  assert.equal(reg().creciVer.por, w.LS.quemAdm());
  assert.equal(reg().creciVer.anexo, '', 'a consulta do CRECI não guarda anexo');
  assert.match(reg().creciVer.em, dataHora);
  assert.equal(reg().status, 'verificacao', 'ainda falta o SPC');
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-05'));
  // SLA 24 h → CR-04 espelhado da fila
  A.verificarPrazos(pedido.solicitadoEm + 24.2 * 3600000);
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-04'));
  assert.equal(Q.responderSPC(pedido.id, { resultado: 'SEM_RESTRICOES', correspondente_id: cor.id }).ok, true);
  assert.equal(reg().status, 'verificado', 'SPC + CRECI → VERIFICADO');
  assert.equal(reg().spc.resultado, 'SEM_RESTRICOES');
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-06' && m.para === 'ADM interna'));
  // LGPD: sem autorização registrada o CPF não sai
  API.atualizar('CRT-0018', x => (x.d.autoriza_consulta_cpf_creci = false));
  assert.equal(A.enviarCpf('CRT-0018', cor.id).ok, false);
  API.atualizar('CRT-0018', x => (x.d.autoriza_consulta_cpf_creci = true));

  // A Estação 2 mantém o SPC e permite substituir um resultado irregular antes da aprovação.
  const spcRespondido = JSON.stringify(reg().spc);
  assert.match(A.aprovar(id).erro, /CRECI ATIVO.*INATIVO/);
  assert.equal(A.resultadoCreci(id, 'NÃO ENCONTRADO').ok, true);
  assert.match(A.aprovar(id).erro, /CRECI ATIVO.*NÃO ENCONTRADO/);
  assert.equal(A.resultadoCreci(id, 'ATIVO').ok, true);
  assert.equal(reg().status, 'verificado');
  assert.equal(JSON.stringify(reg().spc), spcRespondido);

  const conferirTudo = cod => A.conferirDocs(cod, Object.fromEntries(API.docsAConferir(API.obter(cod)).map(k => [k, { st: 'ok', ref: API.refDocumento(API.obter(cod), k) }])));
  // ---------- 3B. SuperADM aprova sem depender do Correspondente (decisão de 11/12/2026) ----------
  // A lista é restaurada no fim do bloco: os passos seguintes usam os exemplos originais.
  const listaAntes3B = JSON.stringify(API.lista());
  const direto = API.lista().find(r => r.status === 'pendente' && r.id !== id && r.d.autoriza_consulta_cpf_creci);
  assert.ok(direto, 'há um corretor pendente para a aprovação direta');
  assert.match(A.aprovar(direto.id).erro || '', /CRECI ATIVO/, 'sem CRECI ATIVO não aprova');
  assert.equal(A.resultadoCreci(direto.id, 'ATIVO').ok, true);
  assert.equal(API.obter(direto.id).status, 'verificacao', 'CRECI sem SPC continua em verificação');
  assert.match(A.aprovar(direto.id).erro || '', /Confira todos os documentos antes de aprovar/);
  assert.equal(conferirTudo(direto.id).ok, true, 'documentos conferidos antes da aprovação (31/12/2026)');
  assert.equal(A.aprovar(direto.id).ok, true, 'a ADM aprova com CRECI ATIVO e documentos conferidos, sem SPC');
  assert.equal(API.obter(direto.id).status, 'escolher_lider');
  assert.equal(API.obter(direto.id).basicoAprovado.semSpc, true);
  assert.match(API.obter(direto.id).hist.at(-1)[1], /aprovado pela ADM sem consulta SPC/);
  // SPC registrado pela própria ADM: sem fila e cancelando o pedido aberto.
  // Volta um exemplo para pendente, sem SPC, para simular um cadastro recém-chegado (restaurado no fim do bloco).
  API.atualizar('CRT-0018', x => Object.assign(x, { status: 'pendente', spc: null, creciVer: null }));
  const comFila = API.obter('CRT-0018');
  assert.equal(A.enviarCpf(comFila.id, cor.id).ok, true);
  const pedidoAberto = API.obter(comFila.id).spc.pedido;
  assert.match(A.registrarSpcAdm(comFila.id, 'COM_RESTRICOES', '').erro || '', /pendências/);
  assert.equal(A.registrarSpcAdm(comFila.id, 'SEM_RESTRICOES').ok, true);
  assert.equal(API.obter(comFila.id).spc.status, 'respondida');
  assert.equal(API.obter(comFila.id).spc.origem, 'ADM');
  assert.equal(Q.obter(pedidoAberto).status, 'cancelada', 'o pedido da fila é cancelado');
  assert.equal(A.registrarSpcAdm(comFila.id, 'SEM_RESTRICOES').ok, false, 'SPC já registrado');
  API.gravarLista(JSON.parse(listaAntes3B));

  // ---------- 4. Aprovação com as 3 opções oficiais de liderança (CR-15) ----------
  assert.equal(A.escolherLideranca(id, { vinculo: 'SEM_LIDER' }).ok, false, 'a liderança só depois de aprovar o básico');
  // Documentos antes da aprovação: o recusado volta para o corretor e trava o Aprovar.
  assert.match(A.aprovar(id).erro, /Confira todos os documentos/);
  assert.equal(A.conferirDocs(id, {
    doc_cpf_cnh: { st: 'ok', ref: 'exemplo' },
    doc_creci_pf: { st: 'erro', motivo: 'Ilegível', ref: 'exemplo' }
  }).ok, true);
  assert.equal(reg().status, 'verificado', 'SPC e CRECI continuam valendo');
  assert.match(A.aprovar(id).erro, /Aguarde o corretor reenviar/);
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-07' && /Ilegível/.test(m.texto)));
  w.LS.ir('correcao');
  await tick();
  assert.match(w.document.body.textContent, /REENVIO DE DOCUMENTO/);
  assert.match(w.document.body.textContent, /Ilegível/);
  assert.ok(!w.document.querySelector('#app').textContent.includes(reg().d.conta), 'conta fora da correção');
  assert.equal(A.reenviarDoc(id, 'doc_cpf_cnh', 'novo.pdf').ok, false, 'só o documento apontado');
  const arquivoCreci = reg().d.doc_creci_pf;
  assert.equal(A.reenviarDoc(id, 'doc_creci_pf', arquivoCreci, 'versao-reenvio-teste').ok, true);
  assert.equal(A.conferirDocs(id, { doc_creci_pf: { st: 'ok', arquivo: arquivoCreci, ref: 'exemplo' } }).ok, false);
  assert.match(A.aprovar(id).erro, /Confira todos os documentos/, 'o reenviado também precisa ser conferido');
  assert.equal(conferirTudo(id).ok, true);
  assert.equal(reg().docsPor, w.LS.quemAdm());
  assert.match(reg().docsEm, dataHora);
  assert.equal(A.aprovar(id).ok, true);
  assert.equal(reg().status, 'escolher_lider');
  assert.equal(API.estacao(reg()), 'lideranca');
  assert.equal(A.escolherLideranca(id, { vinculo: 'CORRETOR_LIDERA' }).ok, false);
  assert.equal(A.escolherLideranca(id, { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0004' }).ok, false, 'líder EM ANÁLISE não aparece');
  const ops = API.lideresDisponiveis(reg());
  assert.ok(ops.length >= 2 && ops.every(o => ['verificado', 'ativo'].includes(o.status)));
  assert.ok(ops[0].sugerido, 'sugestão no topo');
  // RN-19: equipe cheia não recebe corretor
  L.atualizar('LID-0001', x => (x.d.capacidade_supervisao_opcao = '3'));
  assert.equal(A.escolherLideranca(id, { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0001' }).ok, false);
  L.atualizar('LID-0001', x => (x.d.capacidade_supervisao_opcao = '20'));
  assert.equal(A.escolherLideranca(id, { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002', nota_adm: '1\n2\n3\n4\n5\n6' }).ok, false, 'nota até 5 linhas');
  const antesVagas = API.ocupadas('LID-0002');
  assert.equal(A.escolherLideranca(id, { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002', nota_adm: 'Boa carteira na região.' }).ok, true);
  // Entra direto na equipe: o líder não aceita nem devolve (31/12/2026). Aprovado, espera só a liberação do início.
  assert.equal(reg().status, 'completo');
  assert.ok(!('liderAceitar' in A) && !('liderDevolver' in A));
  assert.equal(API.ocupadas('LID-0002'), antesVagas + 1, 'ocupa a vaga (RN-19)');
  assert.equal(L.obter('LID-0002').status, 'verificado', 'RN-20: sem corretor ATIVO o líder continua VERIFICADO');
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-15' && m.para === 'ADM interna'));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-10' && m.para === 'Líder' && m.lider === 'LID-0002'));
  // Cadastro incompleto não entra em equipe de líder
  API.atualizar('CRT-0029', x => (x.d.dias_semana = ''));
  assert.match(A.escolherLideranca('CRT-0029', { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002' }).erro, /incompleto.*Disponibilidade/);
  assert.equal(API.obter('CRT-0029').status, 'escolher_lider');
  assert.equal(A.realocar('CRT-0020', { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002' }).ok, false, 'ainda não aprovado');
  assert.equal(API.ocupadas('LID-0002'), antesVagas + 1);
  // CR-09, mural CR-11 e CR-14
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-09' && m.para === 'Corretor' && /documentos já foram conferidos/.test(m.texto)));
  assert.equal(API.mensagens().some(m => m.reg === id && m.cod === 'CR-12'), false, 'sem pedido para completar o perfil');
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-11' && m.para === 'Rede'));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-14' && m.para === 'ADM interna'));
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-14' && m.para === 'Líder' && m.lider === 'LID-0002'));
  // Rede Love Sale e sem líder: direto para a liberação do início
  assert.equal(A.aprovar('CRT-0024').ok, true);
  assert.equal(A.escolherLideranca('CRT-0024', { vinculo: 'SUBALTERNO_REDE' }).ok, true);
  assert.equal(API.obter('CRT-0024').status, 'completo');
  assert.equal(API.nomeLider(API.obter('CRT-0024')), D.REDE.nome);

  // ---------- 5. Primeira entrada depois da aprovação: CR-09 › coração › área (sem a escolha de completar o perfil) ----------
  w.LS.ir('area');
  await tick(150); // a CR-09 abre 60 ms depois da tela
  click(w, 'lsm-fechar');
  click(w, 'cor-continuar');
  await tick();
  assert.equal(w.document.querySelector('[data-act="esc-op"]'), null, 'sem a escolha do perfil');
  assert.equal(w.location.hash, '#/area');
  assert.ok(w.document.querySelector('.aviso-cadastro'), 'área com o aviso da liberação');
  await fecharAvisos(w);

  // ---------- 6. Grid 7: "Aprovar início de trabalhos" (CR-18, RN-20) ----------
  assert.equal(A.faltaInfo(id, 'Correção depois da aprovação.').ok, false, 'a correção é pedida antes de aprovar');
  assert.match(API.bloqueio.falta(reg()), /antes da aprovação/);
  assert.equal(A.aprovarInicio(id).ok, true);
  assert.equal(reg().status, 'ativo');
  assert.ok(reg().data_ingresso);
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-18'));
  assert.equal(L.obter('LID-0002').status, 'ativo', 'RN-20: primeiro corretor ATIVO → ATIVO COM EQUIPE');
  assert.ok(L.mensagens().some(m => m.reg === 'LID-0002' && m.cod === 'Cód. 10'));
  await fecharAvisos(w);
  w.LS.ir('area');
  await tick();
  assert.match(w.document.body.textContent, /CORRESPONDENTES BANCÁRIOS DA REDE/);
  assert.match(w.document.body.textContent, /MURAL DA REDE/);
  assert.ok(w.document.querySelector('[data-act="copiar-link"]'), 'links de convite ?ref=CRT');
  assert.ok(!w.document.querySelector('#app').textContent.includes(reg().d.cpf), 'área sem CPF completo');

  // ---------- 7. Regras de status, realocação, observação sigilosa e lembretes ----------
  assert.equal(A.recusar('CRT-0001', 'teste').ok, false, 'ATIVO não é recusado pela linha');
  assert.equal(A.inativar(id, '').ok, false);
  assert.equal(A.inativar(id, 'Afastamento (teste).').ok, true);
  assert.equal(L.obter('LID-0002').status, 'verificado', 'RN-20: sem corretor ATIVO volta a VERIFICADO');
  assert.equal(A.reativar(id, ' ').ok, false, 'reativar exige motivo');
  assert.equal(A.reativar(id, 'Retornou do afastamento.').ok, true);
  assert.equal(L.obter('LID-0002').status, 'ativo');
  assert.equal(A.realocar(id, { vinculo: 'SUBALTERNO_REDE' }).ok, true);
  assert.equal(L.obter('LID-0002').status, 'verificado');
  assert.equal(A.realocar(id, { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002' }).ok, true);
  assert.equal(L.obter('LID-0002').status, 'ativo');
  assert.equal(A.observacaoSigilosa(id, '', 'LID-0001').ok, false);
  assert.equal(A.observacaoSigilosa(id, 'Observação fictícia de teste.', 'LID-0001 · Marcelo').ok, true);
  assert.ok(API.mensagens().some(m => m.reg === id && m.cod === 'CR-16' && m.para === 'ADM interna'));
  assert.ok(!API.mensagens().some(m => m.reg === id && m.cod === 'CR-16' && m.para !== 'ADM interna'), 'observação só para a ADM');
  const liderPerfil = API.obter('CRT-0026').lider_id;
  const vagasAntesDoAjuste = API.ocupadas(liderPerfil);
  assert.equal(A.faltaInfo('CRT-0026', 'Envie o comprovante de residência atualizado.').ok, false, 'já aprovado');
  assert.equal(A.faltaInfo('CRT-0027', 'Confira a conta bancária.').ok, true);
  assert.equal(API.obter('CRT-0027').por, w.LS.quemAdm());
  assert.match(API.obter('CRT-0027').em, dataHora);
  assert.equal(A.aprovar('CRT-0027').ok, false, 'em correção não aprova');
  // Registro antigo, em correção do perfil depois da aprovação: a vaga continua com ele.
  API.atualizar('CRT-0026', x => Object.assign(x, { status: 'falta', faltaDe: 'perfil' }));
  assert.equal(API.ocupadas(liderPerfil), vagasAntesDoAjuste, 'a correção do perfil reserva a vaga');
  assert.equal(API.estacao(API.obter('CRT-0026')), 'liberacao');
  assert.equal(API.obter('CRT-0026').faltaDe, 'perfil');
  // reabrir confere a unicidade de novo
  const cpf22 = API.obter('CRT-0022').d.cpf;
  API.atualizar('CRT-0021', x => (x.d.cpf = cpf22));
  assert.equal(A.reabrir('CRT-0022', 'Nova análise.').ok, false);
  API.atualizar('CRT-0021', x => (x.d.cpf = w.LS.cpfTeste(731250000 + 21 * 53)));
  assert.equal(A.reabrir('CRT-0022').ok, false, 'reabrir exige motivo');
  assert.equal(A.reabrir('CRT-0022', 'Regularizou o CRECI.').ok, true);
  assert.match(API.obter('CRT-0022').hist.at(-1)[1], /ADM Love Sale.*Regularizou o CRECI/);
  // CONVIDADO que nunca enviou o básico pode ser encerrado e volta a CONVIDADO se reaberto
  assert.equal(A.recusar('CRT-0028', 'Sem retorno ao convite.').ok, true);
  assert.equal(API.grupoCadastro(API.obter('CRT-0028')), 'recusados');
  assert.equal(A.reabrir('CRT-0028', 'Voltou a responder.').ok, true);
  assert.equal(API.obter('CRT-0028').status, 'convidado');
  assert.equal(API.obter('CRT-0022').status, 'pendente');
  // CR-13 (só registros antigos, aprovados incompletos): lembrete diário por 5 dias e aviso à ADM depois do 5º dia
  API.atualizar('CRT-0027', x => {
    Object.assign(x, { status: 'aprovado', lider_id: 'REDE', vinculo: 'SUBALTERNO_REDE', aprovadoEm: Date.now() - 6 * 86400000 });
    x.d.dias_semana = '';
  });
  A.verificarPrazos();
  assert.equal(API.mensagens().filter(m => m.reg === 'CRT-0027' && m.cod === 'CR-13' && m.para === 'Corretor').length, 5);
  assert.ok(API.mensagens().some(m => m.reg === 'CRT-0027' && m.cod === 'CR-13' && m.para === 'ADM interna'));
  assert.ok(API.atrasos(API.obter('CRT-0027')).includes('Perfil incompleto há mais de 5 dias'));

  // ---------- 8. ADM: quadros, Grids 1/3/7/8, ficha com LGPD, Promover a Líder ----------
  const adm = pagina('dashboard-adm/index.html', copiar(w)),
    a = adm.window;
  await tick();
  a.LS.ir('corretores');
  await tick();
  assert.ok(a.document.querySelector('table.gadv'), 'Corretores abre direto no grid único');
  assert.equal(a.document.querySelectorAll('.dbq-grade').length, 0, 'sem cards intermediários');
  const abas = [...a.document.querySelectorAll('.abas button')].map(b => b.textContent.replace(/\s*\d+\s*$/, '').trim());
  assert.deepEqual(abas, ['Todos', 'Preenchendo', 'Pendentes', 'Cadastrados', 'Recusados']);
  assert.match(a.document.querySelector('.crt-cadastros').textContent, /Todos os corretores no mesmo grid/);
  a.LS.ir('corretores/pendentes');
  await tick();
  const linhas = () => [...a.document.querySelectorAll('table.gadv tbody tr')];
  assert.ok(linhas().length >= 2);
  linhas().forEach(tr => {
    assert.equal(tr.cells.length, 7, 'A grade tem sete colunas (Código+Nome juntos)');
    // Conferir docs saiu do grid (16/12/2026): fica só na ficha.
    assert.equal(tr.querySelectorAll('.gb').length, 12, 'A linha mantém as ações fixas');
    assert.equal(tr.querySelectorAll('.gb.proxima').length, 0, 'sem pulso amarelo');
    assert.ok(tr.querySelector('.gb .ls-icone-zap'), 'Zap usa o ícone do kit, inclusive quando bloqueado');
  });
  const linha = cod => a.document.querySelector('[data-act="cr-abrir"][data-id="' + cod + '"]').closest('tr');
  assert.match(linha('CRT-0021').cells[5].textContent, /Travado · corrigir cadastro/);
  click(a, 'cr-status', '[data-id="CRT-0021"]');
  assert.match(a.document.querySelector('#modal').textContent, /Armando \(ADM\)/);
  a.LS.fecharModal();
  assert.ok(linha('CRT-0018').querySelector('[data-act="cr-cpf"]'), 'Enviar CPF disponível no básico');
  assert.ok(linha('CRT-0019').querySelector('[data-act="cr-cpf"]'), 'CRECI já enviado: Enviar CPF continua disponível');
  const textoGrid = a.document.querySelector('table.gadv').textContent;
  assert.ok(!a.ApiCorretores.lista().some(r => r.d.cpf && textoGrid.includes(r.d.cpf)), 'grid nunca mostra CPF');
  assert.equal(a.document.querySelectorAll('[data-cr-filtro]').length, 4);
  // Botão SPC: escolha entre registrar (ADM) ou encaminhar ao correspondente (opcional).
  a.document.querySelector('[data-act="cr-cpf"][data-id="CRT-0018"]').click();
  assert.match(a.document.querySelector('#modal').textContent, /Encaminhar ao correspondente.*Registrar resultado \(ADM\)/);
  a.document.querySelector('#modal [data-act="mbotao"][data-i="1"]').click();
  await tick();
  assert.match(a.document.querySelector('#modal').textContent, /Correspondente bancário/);
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  assert.equal(a.ApiCorretores.obter('CRT-0018').status, 'verificacao');
  assert.ok(a.ApiCorrespondentes.consultas.daOrigem('corretores', 'CRT-0018'));
  a.ApiCorretores.atualizar('CRT-0025', x => { x.status = 'verificado'; });
  a.LS.render();
  click(a, 'cr-creci-ver', '[data-id="CRT-0025"]');
  assert.match(a.document.querySelector('#modal').textContent, /Situação:\s*ATIVO/);
  assert.ok(a.document.querySelector('#modal').textContent.includes(API.obter('CRT-0025').creciVer.em));
  a.LS.fecharModal();
  assert.ok(linha('CRT-0025').querySelector('[data-act="cr-aprovar"]'), 'Aprovar disponível no verificado');
  assert.equal(linha('CRT-0025').querySelectorAll('.gb.proxima').length, 0, 'Aprovar sem pulso');
  // pop-up das 3 opções de liderança
  a.document.querySelector('[data-act="cr-aprovar"][data-id="CRT-0025"]').click();
  assert.equal(a.document.querySelector('#modal [data-f="cr_vinculo"]'), null, 'Aprovar não escolhe a liderança');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(a.ApiCorretores.obter('CRT-0025').status, 'escolher_lider');
  assert.ok(linha('CRT-0025').querySelector('[data-act="cr-escolher-lider"]'), 'Escolher liderança na linha');
  click(a, 'cr-escolher-lider', '[data-id="CRT-0025"]');
  assert.equal(a.document.querySelectorAll('#modal [data-act="chip"][data-f="cr_vinculo"]').length, 3);
  a.LS.fecharModal();
  assert.match(linha('CRT-0027').cells[4].textContent, /Perfil \d+%/);
  assert.match(linha('CRT-0020').cells[5].textContent, /Travado · reenviar documento/);
  assert.ok(linhas().some(tr => tr.textContent.includes('CRT-0026')), 'Ajuste de perfil permanece no grid único');
  // Conferir docs abre a ficha na seção de documentos, um item por linha.
  a.ApiCorretores.atualizar('CRT-0026', x => {
    x.status = 'completo';
    x.docs = {};
    x.docsPor = '';
    x.docsEm = '';
  });
  // Conferir docs saiu do grid (16/12/2026): o botão fica na ficha do corretor.
  a.LS.ir('corretores/ficha/CRT-0026');
  await tick();
  const conferirDocs = a.document.querySelector('[data-act="cr-conferir"][data-id="CRT-0026"]');
  assert.ok(conferirDocs, 'Conferir docs disponível quando há documentos');
  conferirDocs.click();
  await tick();
  assert.match(a.LS.rota(), /corretores\/ficha\/CRT-0026/);
  const docPendente = a.ApiCorretores.docsAConferir(a.ApiCorretores.obter('CRT-0026'))[0];
  assert.ok(docPendente, 'documento pendente');
  assert.ok(a.document.querySelector('[data-act="cr-doc-ok"][data-k="' + docPendente + '"]'), 'Confirmar por linha');
  assert.ok(a.document.querySelector('[data-act="cr-doc-erro"][data-k="' + docPendente + '"]'), 'Recusar por linha');
  a.document.querySelector('[data-act="cr-doc-ok"][data-k="' + docPendente + '"]').click();
  await tick();
  assert.match(a.document.querySelector('#app').textContent, /Correto ✓/);
  a.ApiCorretores.atualizar('CRT-0026', x => { x.status = 'falta'; x.faltaDe = 'perfil'; });
  a.LS.ir('corretores/ficha/CRT-0026');
  await tick();
  assert.ok(a.document.querySelector('.fc-acoes [data-act="cr-recusar"]'));
  const vagasAntesDaRecusa = a.ApiCorretores.ocupadas(liderPerfil);
  assert.equal(a.ApiCorretores.acoes.recusar('CRT-0026', 'Perfil sem retorno após o ajuste.').ok, true);
  assert.equal(a.ApiCorretores.ocupadas(liderPerfil), vagasAntesDaRecusa - 1);
  a.LS.ir('corretores/pendentes');
  await tick();
  const filtroAtraso = a.document.querySelector('[data-cr-filtro="atraso"]');
  filtroAtraso.value = 'Atrasados';
  filtroAtraso.dispatchEvent(new a.Event('change', { bubbles: true }));
  await tick();
  assert.ok(linhas().some(tr => /Perfil incompleto há mais de 5 dias/.test(tr.textContent)), 'filtro de atrasados');
  const filtroAtraso2 = a.document.querySelector('[data-cr-filtro="atraso"]');
  filtroAtraso2.value = '';
  filtroAtraso2.dispatchEvent(new a.Event('change', { bubbles: true }));
  await tick();
  const recusa = a.ApiCorretores.acoes.recusar('CRT-0025', 'A consulta apresentou uma divergência no registro.');
  assert.equal(recusa.r.por, 'Armando (ADM)');
  assert.match(recusa.r.em, dataHora);
  a.LS.ir('corretores/recusados');
  await tick();
  assert.equal(a.document.querySelector('.crt-cadastros h2').textContent, 'Corretores');
  click(a, 'cr-status', '[data-id="CRT-0025"]');
  assert.match(a.document.querySelector('#modal').textContent, /A consulta apresentou uma divergência no registro.*Armando \(ADM\)/);
  a.LS.fecharModal();
  a.LS.ir('corretores/cadastrados');
  await tick();
  assert.ok(!a.document.querySelector('[data-act="cr-abrir"][data-id="CRT-0021"]'));
  assert.ok(linhas().every(tr => tr.querySelector('.selo')?.textContent === 'ATIVO'));
  assert.ok(a.document.querySelector('[data-act="cr-promover"][data-id="CRT-0003"]:not(.bloq)'), 'Promover a Líder no ATIVO');
  a.LS.ir('corretores/ficha/' + id);
  await tick();
  const app = () => a.document.querySelector('#app').textContent;
  const r = a.ApiCorretores.obter(id);
  assert.ok(app().includes(r.d.cpf), 'CPF à mostra na ficha (29/12/2026)');
  assert.equal(a.document.querySelector('[data-act="cr-ver-cpf"], [data-act="cr-ver-docs"]'), null);
  assert.ok(app().includes(r.d.conta), 'conta à mostra na ficha');
  assert.equal(a.document.querySelector('[data-act="ficha-dados"]'), null, 'sem Mostrar dados');
  assert.doesNotMatch(app(), /Histórico do cadastro/);
  assert.match(app(), /OBSERVAÇÕES SIGILOSAS/);
  assert.match(app(), /Observação fictícia de teste/);
  const consultas = () => a.ApiCorretores.obter(id).hist.filter(([, evento]) => evento.includes('consultou dados pessoais completos'));
  click(a, 'ficha-documentos');
  assert.ok(a.document.querySelector('#modal').textContent.includes(r.d.cpf));
  assert.match(consultas().at(-1)[1], /Armando \(ADM\).*dados pessoais completos.*lista de documentos/);
  click(a, 'ficha-doc-abrir');
  await tick();
  assert.ok(a.document.querySelector('#modal .fc-comparacao').textContent.includes(r.d.cpf));
  assert.ok(a.document.querySelector('#modal .anexo-preview'));
  assert.ok(a.ApiCorretores.obter(id).hist.some(([, evento]) => evento === 'Armando (ADM) · consultou documentos do cadastro'));
  a.LS.fecharModal();
  // ficha antiga pelo código legado (CR-00NN) ainda abre
  a.LS.ir('corretores/ficha/CR-0001');
  await tick();
  assert.match(app(), /CRT-0001/);
  for (const rota of ['corretores/mensagens', 'corretores/mensagens-padrao', 'lideres/ficha/LID-0002']) {
    a.LS.ir(rota);
    await tick();
    assert.ok(app().trim(), rota);
  }
  assert.ok(app().includes(id), 'ficha do líder mostra a equipe real');
  // Promover a Líder (ADM) → processo de líder com os dados do corretor
  a.LS.ir('corretores/cadastrados');
  await tick();
  a.document.querySelector('[data-act="cr-promover"][data-id="CRT-0003"]').click();
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  const promo = a.ApiLideres.daPromocao('CRT-0003');
  assert.ok(promo && promo.status === 'promocao');
  assert.equal(promo.d.cpf, a.ApiCorretores.obter('CRT-0003').d.cpf);
  assert.equal(promo.d.creci_fisico, a.ApiCorretores.obter('CRT-0003').d.creci_pf_numero);
  assert.equal(promo.d.cep, a.ApiCorretores.obter('CRT-0003').d.cep);
  assert.ok(promo.d.banco && promo.d.conta, 'bancários reaproveitados');
  assert.equal(a.ApiLideres.acoes.promoverCorretor('CRT-0003').ok, false, 'sem processo duplicado');
  assert.equal(a.ApiLideres.acoes.promoverCorretor('CRT-0018').ok, false, 'só Corretor ATIVO');
  assert.deepEqual([...a.ApiCorretores.roles(a.ApiCorretores.obter('CRT-0003'))], ['CORRETOR'], 'LIDER só depois da verificação');

  // ---------- 9. Integrações: Locatários (A/B), Investidores (leilões) e Correspondentes (vitrine) ----------
  const locs = a.ApiLocatarios.corretores();
  assert.ok(locs.some(c => c.id === id), 'corretor ATIVO novo disponível para Locatários');
  assert.ok(a.ApiLocatarios.locacaoDaArea(locs.find(c => c.id === 'CRT-0001'), 'Santos'));
  assert.ok(!a.ApiLocatarios.locacaoDaArea(locs.find(c => c.id === 'CRT-0004'), 'Santos'), 'opção A exige Locação');
  assert.ok(a.ApiLocatarios.paraAtender(a.ApiLocatarios.obter('LOC-0002'), 'rede').some(c => c.id === id), 'a ADM escolhe entre os corretores ATIVOS');
  // Investidores v3: Corretores ATIVOS + Líderes verificados; especialistas em investimento/leilões primeiro.
  assert.ok(a.ApiInvestidores.corretores()[0].leilao);
  assert.ok(a.ApiInvestidores.corretores().some(c => c.tipo === 'LID'), 'Líder verificado também é elegível');
  const inv = { d: { cidades_compra: ['Cubatão – SP'], cidades_investimento: ['Cubatão – SP'] } };
  assert.equal(a.ApiInvestidores.corretoresPara(inv)[0].id, 'CRT-0009', 'primeiro quem atende a cidade da busca');
  const vit = a.ApiCorrespondentes.vitrine();
  assert.ok(vit.length >= 1 && vit.every(c => !('cpf_cnpj' in c) && !('banco' in c)));

  // ---------- 10. Migração de registros legados (v2 · CR-00NN) ----------
  const legado = [
    {
      id: 'CR-0005',
      status: 'ativo',
      lider_id: 'LID-0001',
      criado: '01/12/2026',
      docs: { doc_cpf: { st: 'ok', motivo: '' } },
      hist: [],
      d: {
        nome: 'Corretor Legado Teste',
        celular: '(13) 90000-0005',
        email: 'legado@example.invalid',
        cpf: w.LS.cpfTeste(123456789),
        creci_fisico: '123.456',
        creci_fisico_uf: 'SP',
        estado_atuacao: 'SP',
        cidade_atuacao: 'Santos',
        origem: 'Indicação de corretor',
        indicador_codigo: 'CR-0001',
        doc_cpf: 'cpf.pdf',
        especialidades: ['Locação']
      }
    }
  ];
  const mig = pagina('app/dashboard/corretores/index.html', {
    'ls-corretores-v1:cadastros': JSON.stringify(legado),
    'ls-corretores-v1:sessao': JSON.stringify({ email: 'legado@example.invalid', reg: 'CR-0005' })
  });
  await tick();
  const m = mig.window.ApiCorretores.obter('CRT-0005');
  assert.ok(m, 'CR-0005 → CRT-0005');
  assert.equal(m.d.nome_completo, 'Corretor Legado Teste');
  assert.equal(m.d.whatsapp, '(13) 90000-0005');
  assert.equal(m.d.creci_pf_numero, '123.456');
  assert.equal(m.d.cidade_desejada, 'Santos');
  assert.equal(m.d.origem, 'Convite / Indicação da rede');
  assert.equal(m.d.indicador_codigo, 'CRT-0001');
  assert.equal(m.d.doc_cpf_cnh, 'cpf.pdf');
  assert.equal(m.vinculo, 'SUBALTERNO_REDE', 'incompleto não fica na equipe de um líder (31/12/2026)');
  assert.ok(!m.d.autoriza_consulta_cpf_creci, 'autorização de consulta não é inventada');
  assert.equal(mig.window.ApiCorretores.st.ler('sessao', {}).reg, 'CRT-0005');
  assert.ok(mig.window.ApiCorretores.ativos().some(c => c.id === 'CRT-0005'), 'continua ATIVO para Locatários/Investidores');

  assert.deepEqual(erros, []);
  [dom, adm, mig].forEach(x => x.window.close());
  console.log('OK · Corretores v5: CRT-0000, entrada aberta, Básico com bairros e aceites, SPC (fila) + CRECI, 3 lideranças, Meu Perfil 8.1–8.8, ' +
    'Grid 7 → ATIVO, RN-19/RN-20, promoção a Líder, migração CR → CRT e integrações.');
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
