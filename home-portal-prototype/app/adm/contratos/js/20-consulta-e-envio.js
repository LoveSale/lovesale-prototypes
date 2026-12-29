/* Contratos Digitáveis · consulta de contratos, mensagem antes do arquivo e VARIÁVEIS do arquivo lido (28/12/2026).
   A consulta serve à Assinatura digital (abre vazia) e ao Histórico de versões (abre com tudo e também filtra por data). */

// ----- consulta -----
const CV_Q_VAZIA = { modulo: '', titulo: '', num: '', corretor: '', comprador: '', proprietario: '', data: '' };
const CV_Q_TEXTOS = [['num', 'Nº do contrato', 'Ex.: 0016'], ['corretor', 'Corretor', 'Nome'],
  ['comprador', 'Comprador', 'Nome'], ['proprietario', 'Proprietário', 'Nome']];
// campos do contrato em que está o nome de cada pessoa; vale a primeira parte citada no nome do campo
const CV_Q_PAPEIS = [['corretor', /corretor/], ['comprador', /comprador|cessionari|adquirente/],
  ['proprietario', /proprietari|vendedor|locador|cedente/], ['', /locatari|fiador|testemunha/]];

function cvQ(tela) {
  S.cvQ = S.cvQ || {};
  // histórico aberto a partir de um contrato (ou recarregado nele): começa com o número preenchido
  if (!S.cvQ[tela]) S.cvQ[tela] = { ...CV_Q_VAZIA, num: tela === 'ver' && S.view.cod && DB.ctrs[S.view.cod] ? S.view.cod : '' };
  return S.cvQ[tela];
}
const cvQAtiva = (q) => Object.values(q).some((v) => String(v).trim());
// entrada pelo menu: campos limpos. Voltando dos detalhes de uma versão, a consulta feita antes continua.
function cvQPreparar(v, cod) {
  if (v === 's-ass' && !cod) S.cvQ = { ...S.cvQ, ass: { ...CV_Q_VAZIA } };
  if (v !== 's-ver') return;
  if (S.view.t === 'hist' && S.cvQ && S.cvQ.ver && cvQAtiva(S.cvQ.ver)) return;
  S.cvQ = { ...S.cvQ, ver: { ...CV_Q_VAZIA, num: cod || '' } };
}

function cvPessoas(cod) {
  const r = { corretor: [], comprador: [], proprietario: [] };
  Object.entries(cvValoresAtuais(cod)).forEach(([campo, valor]) => {
    const nome = semAcento(campo);
    const texto = String(valor || '').trim();
    if (!texto || !/nome|qualificacao|razao social/.test(nome)) return;
    const papel = CV_Q_PAPEIS.map(([p, rx]) => [p, nome.search(rx)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])[0];
    if (papel && papel[0] && !r[papel[0]].includes(texto)) r[papel[0]].push(texto);
  });
  return r;
}
function cvConsultar(q, cods) {
  const tem = (texto, busca) => semAcento(texto).includes(semAcento(busca.trim()));
  return cods.filter((cod) => {
    const d = dadosAtuais(DB.ctrs[cod]);
    if (q.modulo && d.modulo !== q.modulo) return false;
    if (q.titulo && (d.titulo || '') !== q.titulo) return false;
    if (!cod.includes(q.num.trim())) return false;
    const pessoas = cvPessoas(cod);
    return ['corretor', 'comprador', 'proprietario'].every((p) => !q[p].trim() || pessoas[p].some((nome) => tem(nome, q[p])));
  });
}

const cvQCods = (tela) => (tela === 'ver' ? cvCods(true) : cvCods());
function cvQTitulos(tela) {
  const q = cvQ(tela);
  const titulos = [...new Set(cvQCods(tela).map((k) => dadosAtuais(DB.ctrs[k])).filter((d) => !q.modulo || d.modulo === q.modulo).map((d) => d.titulo).filter(Boolean))];
  return titulos.sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
const cvQOpcoes = (tela, lista, atual) => `<option value="">${tela === 'ver' ? 'Todos' : 'Nenhum'}</option>${lista.map((x) => `<option value="${esc(x)}" ${x === atual ? 'selected' : ''}>${esc(x)}</option>`).join('')}`;
function cvFiltrosHTML(tela) {
  const q = cvQ(tela);
  const modulos = [...new Set(cvQCods(tela).map((k) => dadosAtuais(DB.ctrs[k]).modulo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const texto = ([campo, rotulo, dica]) => `<label class="f-campo"><span class="f-rot">${rotulo}</span><input class="inp" data-cvq="${campo}" data-tela="${tela}" value="${esc(q[campo])}" placeholder="${dica}" maxlength="80" autocomplete="off"></label>`;
  return `<section class="cv-q" role="search" aria-label="Consultar contratos">
    <h3 class="cv-q-t"><span aria-hidden="true">🔍</span> CONSULTAR</h3>
    <div class="cv-q-campos">
      <label class="f-campo cv-q-l"><span class="f-rot">Módulo</span><select class="inp" data-cvq="modulo" data-tela="${tela}">${cvQOpcoes(tela, modulos, q.modulo)}</select></label>
      <label class="f-campo cv-q-l"><span class="f-rot">Título</span><select class="inp" id="cv-q-titulo" data-cvq="titulo" data-tela="${tela}">${cvQOpcoes(tela, cvQTitulos(tela), q.titulo)}</select></label>
      ${CV_Q_TEXTOS.map(texto).join('')}
      ${tela === 'ver' ? `<label class="f-campo"><span class="f-rot">Data</span><input class="inp" type="date" data-cvq="data" data-tela="ver" value="${esc(q.data)}"></label>` : ''}
      <button type="button" class="btn contorno cv-q-limpar" data-act="cv-q-limpar" data-tela="${tela}">LIMPAR</button>
    </div></section>`;
}

function cvConsultaLinhas() {
  const q = cvQ('ass');
  if (!cvQAtiva(q)) return '<p class="cv-vazio">Preencha um dos campos acima para consultar.</p>';
  const cods = cvConsultar(q, cvCodsRecentes());
  if (!cods.length) return '<p class="cv-vazio">Nenhum contrato encontrado.</p>';
  const linha = (cod) => {
    const d = dadosAtuais(ctrPorCod(cod));
    const p = cvPessoas(cod);
    const gente = [['Corretor', p.corretor], ['Comprador', p.comprador], ['Proprietário', p.proprietario]].filter(([, l]) => l.length)
      .map(([r, l]) => `${r}: ${esc(l.filter((n) => !l.some((x) => x !== n && n.startsWith(x))).map((n) => resumoTexto(n, 60)).join(', '))}`).join(' · '); // a qualificação que só repete o nome não aparece
    return `<tr><td data-r="Módulo">${esc(d.modulo || '—')}</td>
      <td data-r="Título"><span class="g-nome">${esc(d.titulo || 'sem título')}</span>${gente ? `<small class="cv-mini cv-q-gente">${gente}</small>` : ''}</td>
      <td data-r="Nº contrato"><b class="g-cod">${cod}</b></td>
      <td><div class="g-acoes"><button class="gb prim" data-act="cv-abrir" data-cod="${cod}"><span aria-hidden="true">📂</span>Abrir</button>
        <button class="gb" data-act="cv-ir" data-v="s-ass" data-cod="${cod}"><span aria-hidden="true">✍️</span>Enviar D4Sign</button></div></td></tr>`;
  };
  return `<p class="cv-sub"><b>${cods.length}</b> ${cods.length === 1 ? 'contrato encontrado' : 'contratos encontrados'}</p>
    <div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>MÓDULO</th><th>TÍTULO</th><th>Nº CONTRATO</th><th class="g-th-acoes">AÇÕES</th></tr></thead><tbody>${cods.map(linha).join('')}</tbody></table></div>`;
}
function cvConsultaHTML() {
  return cvPagina('s-ass', '✍️', 'ASSINATURA DIGITAL · D4SIGN', 'Consulte o contrato para abrir ou enviar para assinatura',
    `${cvFiltrosHTML('ass')}<div class="cv-q-res" id="cv-q-res" aria-live="polite">${cvConsultaLinhas()}</div><div class="cv-bts">${cvVoltar()}</div>`);
}
// contrato escolhido na consulta, no alto da tela de envio
function cvContratoLinha(cod) {
  const d = dadosAtuais(ctrPorCod(cod));
  return `<div class="cv-linha cv-q-escolhido"><span class="cv-sub"><b>Nº ${esc(cod)} · ${esc(d.titulo || 'sem título')}</b><small class="cv-mini cv-q-gente">${esc(d.modulo || '—')}</small></span>
    <button type="button" class="btn contorno" data-act="cv-q-voltar"><span aria-hidden="true">🔍</span> OUTRA CONSULTA</button></div>`;
}
// troca só as linhas: o foco continua no campo que a pessoa está usando
function cvQMudou(el) {
  const tela = el.dataset.tela;
  const q = cvQ(tela);
  q[el.dataset.cvq] = el.value;
  if (el.dataset.cvq === 'modulo') {
    const titulos = cvQTitulos(tela);
    if (!titulos.includes(q.titulo)) q.titulo = '';
    document.getElementById('cv-q-titulo').innerHTML = cvQOpcoes(tela, titulos, q.titulo);
  }
  document.getElementById('cv-q-res').innerHTML = tela === 'ver' ? cvVerLinhas() : cvConsultaLinhas();
}

// ----- mensagem antes de ENVIAR ARQUIVO DO CONTRATO: começa em branco e o gestor escreve -----
// O texto é guardado junto com os balões (prototipo/edicao-baloes.js), por isso aparece para todos.
const CV_MSG_CHAVE = 'mensagem-enviar-arquivo';
let CV_MSG = null; // rascunho enquanto edita
const cvMsgTexto = () => (window.LS && LS.baloes ? LS.baloes.texto(CV_MSG_CHAVE) : '');
const cvMsgPodeEditar = () => !!(window.LS && LS.edicaoBaloes && LS.edicaoBaloes.gravar);
function cvMsgEnvio(editando, erro) {
  const texto = cvMsgTexto();
  if (editando && CV_MSG === null) CV_MSG = texto;
  S.pop = { t: 'cv-msg-envio' };
  const corpo = editando
    ? `<label class="f-campo"><span class="f-rot">Mensagem</span><textarea class="inp cv-msg-campo" id="cv-msg-campo" rows="8" maxlength="${LS.baloesTextos.limiteDe(CV_MSG_CHAVE)}">${esc(CV_MSG)}</textarea></label>${erro ? `<div class="erro" role="alert">${esc(erro)}</div>` : ''}`
    : `<div class="cv-msg-texto">${esc(texto)}</div>`;
  const botoes = editando
    ? '<button type="button" class="btn contorno" data-act="cv-msg-cancelar">CANCELAR</button><button type="button" class="btn navy" data-act="cv-msg-salvar">SALVAR MENSAGEM</button>'
    : `${cvMsgPodeEditar() ? '<button type="button" class="btn contorno" data-act="cv-msg-editar"><span aria-hidden="true">✏️</span> EDITAR MENSAGEM</button>' : ''}<button type="button" class="btn navy" data-act="cv-msg-arquivo"><span aria-hidden="true">📁</span> ESCOLHER ARQUIVO</button>`;
  popup(cvCaixa('ENVIAR ARQUIVO DO CONTRATO', 'azul', corpo, botoes), 'cv-pop');
  const foco = document.querySelector(editando ? '#cv-msg-campo' : '[data-act="cv-msg-arquivo"]');
  if (foco) foco.focus();
}
async function cvMsgSalvar(botao) {
  botao.disabled = true;
  document.getElementById('cv-msg-campo').readOnly = true; // o que for digitado durante a gravação se perderia
  const texto = CV_MSG.trim();
  const naJanela = () => S.pop && S.pop.t === 'cv-msg-envio';
  try {
    const { estado, item } = await LS.edicaoBaloes.gravar(CV_MSG_CHAVE, texto);
    if (estado === 'conflito') { if (naJanela()) cvMsgEnvio(true, `Outra pessoa mudou esta mensagem para: “${(item && item.texto) || 'em branco'}”. Salve de novo para trocar pela sua.`); return; }
    if (estado === 'travado') { if (naJanela()) cvMsgEnvio(true, 'A edição desta página está bloqueada. A mensagem não foi salva.'); return; }
    CV_MSG = null;
    if (naJanela()) cvMsgEnvio();
    toast(estado === 'local' ? 'Mensagem salva só neste navegador.' : 'Mensagem salva.');
  } catch (e) {
    if (naJanela()) cvMsgEnvio(true, 'Não foi possível salvar. Seu texto continua aqui: tente de novo.');
  }
}

// ----- VARIÁVEIS do arquivo lido, antes de salvar: os mesmos campos de Editar variáveis -----
const cvImpExtenso = (n) => { const r = S.rasc; return cvExtensoTxt(n, r.dados.conteudo, r.det.valores || {}) || ''; };
function cvImpVars() {
  const r = S.rasc;
  if (!r || !r.det || cvImpZero(r)) return;
  const vals = r.det.valores || {};
  const todas = Object.keys(r.det.detectadas);
  const base = (n) => cvBaseCalculada(n, todas, r.dados.conteudo);
  const ordem = cvOrdemVars(todas.filter((n) => !base(n)), r.det, vals);
  const ruim = (n) => cvImpRuim(n, vals[n], r.dados.conteudo);
  const cartao = (n) => `<div class="cv-var${ruim(n) ? ' email-ruim' : ''}"><b>[${esc(n)}]</b>${cvAvisoHTML(n, r.dados.conteudo, ruim(n))}<label class="cv-var-val"><span>Valor</span><input class="inp ok" data-cvimpval="${esc(n)}" value="${esc(vals[n] || '')}" maxlength="200" autocomplete="off" placeholder="vazio" aria-label="${esc(cvRotuloClaro(n, todas))}"${ruim(n) ? ' aria-invalid="true"' : ''}></label></div>`;
  const calculada = (n) => `<div class="cv-var calc"><b>[${esc(n)}]</b><label class="cv-var-val"><span>Valor</span><input class="inp ok" data-cvimpcalc="${esc(n)}" value="${esc(cvImpExtenso(n))}" placeholder="preenchido pelo sistema" readonly></label></div>`;
  S.pop = { t: 'cv-imp-vars' };
  popup(cvCaixa('🔤 VARIÁVEIS DO CONTRATO', 'azul', `<p><b>${todas.length === 1 ? '1 campo' : todas.length + ' campos'} neste arquivo.</b> O que você preencher aqui é salvo junto com o contrato.</p>
    <div class="cv-vars">${ordem.map((n) => cartao(n) + todas.filter((x) => base(x) === n).map(calculada).join('')).join('')}</div>`,
  '<button type="button" class="btn navy" data-act="pop-fechar">PRONTO</button>'), 'cv-pop');
}
// a tela de trás acompanha o que é digitado na janela
function cvImpVarsMudou() {
  document.querySelectorAll('[data-cvimpcalc]').forEach((x) => { x.value = cvImpExtenso(x.dataset.cvimpcalc); });
  clearTimeout(cvImpVarsMudou.espera);
  cvImpVarsMudou.espera = setTimeout(() => { if (S.view.t === 's-cad' && S.rasc && S.rasc.det) render(); }, 250);
}

// ----- eventos -----
document.addEventListener('input', (ev) => {
  if (ev.target.dataset && ev.target.dataset.cvq) cvQMudou(ev.target);
  if (ev.target.id === 'cv-msg-campo') CV_MSG = ev.target.value;
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  switch (el.dataset.act) {
    case 'cv-q-limpar': S.cvQ[el.dataset.tela] = { ...CV_Q_VAZIA }; render(); break;
    case 'cv-q-voltar': ir({ t: 's-ass' }); break;
    case 'cv-msg-editar': cvMsgEnvio(true); break;
    case 'cv-msg-cancelar': CV_MSG = null; cvMsgEnvio(); break;
    case 'cv-msg-salvar': cvMsgSalvar(el); break;
    case 'cv-msg-arquivo': fecharModal(); cvEscolherArquivo(); break;
    case 'cv-imp-vars': cvImpVars(); break;
  }
});
