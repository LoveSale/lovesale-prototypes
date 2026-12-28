// ===== EDIÇÕES IGUAIS EM TODOS OS COMPUTADORES (28/12/2026) =====
// Ao salvar, a mensagem vai para api/mensagens.mjs e o portal inteiro passa a mostrar o texto novo (lib/mensagens-sincronia.js).
// Edição que não foi (feita antes disto, sem internet ou ao mesmo tempo que outra pessoa) aparece na faixa do grid, para a ADM decidir.
const SINC = window.MensagensSincronia;
const EXEMPLOS_ADM = seedMensagens();
let RETRATO = null; // id → { marca, base } da última gravação: diz o que mudou agora
let ENVIO = Promise.resolve(); // um envio de cada vez
let ENVIANDO_IDS = new Set();

function tirarRetrato() {
  const s = SINC.lerSincronia();
  RETRATO = Object.fromEntries(Object.values(DB.msgs).map((m) => [SINC.idDe(m), { marca: SINC.marca(m), base: s[SINC.idDe(m)]?.versao || '' }]));
}
// Mensagens deste navegador que ainda não estão valendo para todos.
function pendentesDeEnvio() {
  if (SINC.ligada() !== true) return [];
  return SINC.mudadas(DB, EXEMPLOS_ADM).filter((m) => !ENVIANDO_IDS.has(SINC.idDe(m)));
}
function gravarSemEnviar() {
  try { localStorage.setItem(CHAVE_DB, JSON.stringify(DB)); } catch (e) { /* sem espaço: a faixa continua mostrando a pendência */ }
  tirarRetrato();
}
const telaLivre = () => S.view.t !== 'form' && document.getElementById('modal').hidden && !entradaBloqueada();
const redesenharSePuder = () => { if (telaLivre()) render(); };

// chamada por gravarDB: envia só o que mudou nesta gravação
function compartilharMudancas() {
  const antes = RETRATO; tirarRetrato();
  if (!antes) return;
  const mudadas = SINC.mudadas(DB, EXEMPLOS_ADM).filter((m) => antes[SINC.idDe(m)]?.marca !== SINC.marca(m));
  mudadas.forEach((m) => enfileirar(m, antes[SINC.idDe(m)]?.base || ''));
}
function enfileirar(m, base) {
  const id = SINC.idDe(m); ENVIANDO_IDS.add(id);
  ENVIO = ENVIO.then(() => enviarUma(m.cod, base))
    .catch(() => toast('Sem conexão: a edição ficou só neste navegador. Envie pela faixa do grid.'))
    .then(() => { ENVIANDO_IDS.delete(id); redesenharSePuder(); });
  return ENVIO;
}
async function enviarUma(cod, base) {
  const m = msgPorCod(cod); if (!m) return;
  const id = SINC.idDe(m); const s = SINC.lerSincronia();
  // duas edições seguidas: a segunda parte da versão que a primeira gravou
  const atual = s[id]?.versao || ''; const minha = s[id]?.enviada === true;
  const { estado, item } = await SINC.enviar(id, minha ? atual : base, copia(m));
  if (estado === 'local') return;
  if (estado === 'salvo') { s[id] = { versao: item.versao, marca: SINC.marca(item.registro), enviada: true }; SINC.guardarSincronia(s); return; }
  // outro computador criou uma mensagem com o mesmo número: a daqui pega o próximo livre
  if (!m.chave && !base && !EXEMPLOS_ADM[cod] && !s[id]) { await trocarNumero(m, id, item); return; }
  await SINC.receber({ exemplos: EXEMPLOS_ADM });
  toast(`A mensagem ${cod} foi editada por outra pessoa ao mesmo tempo. Escolha qual vale na faixa do grid.`);
}
async function trocarNumero(m, id, item) {
  await SINC.receber({ exemplos: EXEMPLOS_ADM }); // enche a lista com as mensagens do outro computador
  const antes = m.cod; const s = SINC.lerSincronia(); const novos = JSON.parse(localStorage.getItem(CHAVE_DB)).msgs;
  delete DB.msgs[antes];
  SINC.guardarRecebida(DB, s, id, item); SINC.guardarSincronia(s);
  m.cod = MensagensCodigos.proximoDaAdm({ ...novos, ...DB.msgs });
  m.eventos.push({ em: agoraTxt(), por: 'sistema', txt: `Código ${antes} já era de outra mensagem: esta ficou com o ${m.cod}.` });
  DB.msgs = { ...novos, ...DB.msgs, [m.cod]: m };
  if (S.destaque === antes) S.destaque = m.cod;
  if (S.view.cod === antes) S.view.cod = m.cod;
  gravarSemEnviar(); salvarTela();
  toast(`O código ${antes} já era de outra mensagem. A sua ficou com o ${m.cod}.`);
  await enviarUma(m.cod, '');
}

// ----- faixa do grid -----
function faixaPendentesHTML() {
  const l = pendentesDeEnvio(); if (!l.length) return '';
  const uma = l.length === 1;
  return `<div class="aviso azulbox faixa-envio" role="status"><p><b>${uma ? '1 edição está' : l.length + ' edições estão'} só neste navegador.</b> As outras pessoas ainda veem o texto anterior.</p>
    <ul>${l.map((m) => `<li><button class="link" data-act="nav-abrir" data-cod="${m.cod}">${m.cod}</button> · ${esc(dadosAtuais(m).nome)}${SINC.remota(SINC.idDe(m)) ? ' · <b>outra pessoa também editou</b>' : ''}</li>`).join('')}</ul>
    <div class="pag-bts"><button class="btn contorno" data-act="envio-descartar">Descartar as minhas</button><button class="btn azul" data-act="envio-enviar">Enviar para todos</button></div></div>`;
}
// A minha passa a valer: entra como versão nova depois da que está valendo, sem apagar o histórico de ninguém.
function juntarComRemota(m, remota) {
  const v = versaoAtual(m); const r = copia(remota.registro);
  if (JSON.stringify(versaoAtual(r).dados) !== JSON.stringify(v.dados)) r.versoes.push({ ...copia(v), versao: versaoAtual(r).versao + 1 });
  DB.msgs[m.cod] = { ...r, cod: m.cod, status: m.status };
  return DB.msgs[m.cod];
}
async function enviarPendentes() {
  await SINC.receber({ exemplos: EXEMPLOS_ADM }); DB = carregarDB();
  const s = SINC.lerSincronia();
  // criada aqui com o número de outra mensagem: são duas mensagens diferentes, então não junta (enviarUma troca o número da daqui)
  const mesma = (m) => m.chave || EXEMPLOS_ADM[m.cod] || s[SINC.idDe(m)];
  const l = pendentesDeEnvio().map((m) => { const r = mesma(m) && SINC.remota(SINC.idDe(m)); return [r ? juntarComRemota(m, r) : m, r ? r.versao : '']; });
  gravarSemEnviar();
  let ok = 0;
  for (const [m, base] of l) {
    const antes = SINC.lerSincronia(); const id = SINC.idDe(m);
    if (antes[id]) { antes[id].enviada = false; SINC.guardarSincronia(antes); }
    try { await enviarUma(m.cod, base); if (SINC.lerSincronia()[id]?.enviada) ok++; } catch (e) { /* continua na faixa */ }
  }
  toast(ok === l.length ? (ok === 1 ? 'Edição enviada: já vale para todos.' : `${ok} edições enviadas: já valem para todos.`) : 'Parte das edições não foi enviada. Tente de novo.');
  redesenharSePuder();
}
function descartarPendentes() {
  const s = SINC.lerSincronia();
  pendentesDeEnvio().forEach((m) => {
    const id = SINC.idDe(m); const r = SINC.remota(id);
    if (r) SINC.guardarRecebida(DB, s, id, r);
    else if (m.chave) DB.msgs[m.cod] = { ...m, status: 'ATIVA', versoes: m.versoes.slice(0, 1), eventos: [] }; // texto original do portal
    else if (EXEMPLOS_ADM[m.cod]) DB.msgs[m.cod] = copia(EXEMPLOS_ADM[m.cod]);
    else delete DB.msgs[m.cod];
  });
  SINC.guardarSincronia(s); gravarSemEnviar(); toast('Edições descartadas. Vale o texto que todos veem.'); render();
}
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-act]')?.dataset.act;
  if (a === 'envio-enviar') { ev.target.closest('button').disabled = true; enviarPendentes(); }
  if (a === 'envio-descartar') modal('Descartar as edições?', '<p>As edições que estão só neste navegador serão apagadas. Não dá para desfazer.</p>', [{ n: 'Descartar', cls: 'verm', fn: descartarPendentes }], 'Voltar');
});

// ----- receber: ao abrir, ao voltar para a aba e quando outra aba deste navegador grava -----
async function atualizarDaApi() {
  await ENVIO;
  const mudou = await SINC.receber({ exemplos: EXEMPLOS_ADM });
  if (S.view.t === 'form') return; // com edição aberta, nada muda por baixo
  if (mudou) { DB = carregarDB(); tirarRetrato(); }
  if (mudou || pendentesDeEnvio().length) redesenharSePuder();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizarDaApi(); });
window.addEventListener('storage', (ev) => { if (ev.key === CHAVE_DB && S.view.t !== 'form') { DB = carregarDB(); tirarRetrato(); redesenharSePuder(); } });
