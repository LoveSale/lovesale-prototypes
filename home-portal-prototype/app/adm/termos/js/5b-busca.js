// ===== LUPA DO GRID: busca por código, por módulo ou por palavra-chave =====
// Anotação do Armando (07/12/2026): "No topo da tela de mensagens, termos, etc. deve ter uma lupa para consultar e achar o termo".
// Mesmo arquivo em Controle de Termos e em Mensagens ADM. O que muda entre os módulos fica em BUSCA_CFG (js/5-telas.js):
//   nome / nomes · como chamar um registro ("termo" / "termos"), nenhum · aviso sem resultado ("Nenhum termo encontrado"), itens() · registros do grid {cod, modulo, titulo, texto},
//   linhas(cods) · linhas do grid já filtradas, colunas · número de colunas da tabela.
// Só filtra as linhas que aparecem no grid, neste navegador: nenhum dado é alterado ou gravado.
const BUSCA_MODOS = { codigo: 'Por código', modulo: 'Por módulo', palavra: 'Por palavra-chave' };
const BUSCA_SEM_MODULO = 'Sem módulo (formulário anterior)';
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
S.busca = { aberta: false, modo: 'codigo', valor: '' };
const buscaAtiva = () => !!String(S.busca.valor || '').trim();
const LUPA_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

const buscaItens = () => BUSCA_CFG.itens().map((x) => ({ ...x, modulo: x.modulo || BUSCA_SEM_MODULO }));
// módulos presentes no grid (em ordem alfabética; "sem módulo" por último)
function buscaModulos() {
  const l = [...new Set(buscaItens().map((x) => x.modulo))];
  return l.filter((x) => x !== BUSCA_SEM_MODULO).sort((a, b) => a.localeCompare(b, 'pt-BR')).concat(l.includes(BUSCA_SEM_MODULO) ? [BUSCA_SEM_MODULO] : []);
}
// código: só números; 0005 e 5 são o mesmo código
const buscaCodigoValido = (v) => /^\d{1,9}$/.test(String(v).trim());
function buscaConfere(x) {
  const v = String(S.busca.valor || '').trim();
  if (S.busca.modo === 'codigo') return buscaCodigoValido(v) && Number(v) === Number(x.cod);
  if (S.busca.modo === 'modulo') return x.modulo === v;
  // palavra-chave: no título e no conteúdo, sem diferenciar maiúsculas, minúsculas e acentos; com várias palavras, todas precisam aparecer
  const onde = semAcento(x.titulo + ' ' + x.texto);
  return semAcento(v).split(/\s+/).filter(Boolean).every((p) => onde.includes(p));
}
function buscaFiltrar(cods) {
  if (!buscaAtiva()) return cods;
  const achados = new Set(buscaItens().filter(buscaConfere).map((x) => x.cod));
  return cods.filter((c) => achados.has(c));
}
function buscaDescricao() {
  const v = String(S.busca.valor || '').trim();
  if (S.busca.modo === 'codigo') return `código ${buscaCodigoValido(v) ? String(Number(v)).padStart(4, '0') : v}`;
  if (S.busca.modo === 'modulo') return `módulo ${v}`;
  return `palavra-chave “${v}”`;
}

// ---------- HTML ----------
// botão da lupa, no topo do grid (ao lado do título do grid)
function buscaTopoHTML(tituloGrid) {
  // módulo que saiu do grid (ex.: depois de restaurar os exemplos): a busca volta para a lista completa
  if (S.busca.modo === 'modulo' && buscaAtiva() && !buscaModulos().includes(S.busca.valor)) S.busca.valor = '';
  const ab = S.busca.aberta;
  return `<div class="lp-topo"><h3 class="g-tit">${tituloGrid}</h3>
    <button class="btn contorno lp-bt ${ab ? 'on' : ''} ${buscaAtiva() ? 'filtrando' : ''}" data-act="busca-lupa" aria-expanded="${ab}" aria-controls="lp-painel" title="Consultar e achar ${esc(BUSCA_CFG.um || (BUSCA_CFG.nome === 'termo' ? 'um termo' : 'uma mensagem'))}">${LUPA_SVG}<span>Buscar</span></button></div>
    ${ab ? buscaPainelHTML() : buscaAtiva() ? buscaResultadoHTML(buscaFiltrar(codigos()).length) : ''}`;
}
function buscaCampoHTML() {
  const m = S.busca.modo; const v = S.busca.valor;
  if (m === 'modulo') {
    const mods = buscaModulos();
    return `<select id="lp-valor" class="inp lp-inp" data-busca="valor" aria-label="Módulo"><option value="">Escolha o módulo…</option>${mods.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  }
  const cod = m === 'codigo';
  return `<input id="lp-valor" class="inp lp-inp" data-busca="valor" type="search" value="${esc(v)}" autocomplete="off" ${cod ? 'inputmode="numeric" maxlength="9" placeholder="ex.: 0005 ou 5"' : `maxlength="80" placeholder="Palavra do título ou do conteúdo"`} aria-label="${cod ? 'Código' : 'Palavra-chave'}">`;
}
function buscaPainelHTML() {
  const m = S.busca.modo;
  const ajuda = { codigo: 'Digite o código. 0005 e 5 acham o mesmo registro.', modulo: 'Só aparecem os módulos que estão no grid.', palavra: 'Procura no título e no conteúdo. Maiúsculas, minúsculas e acentos não fazem diferença.' }[m];
  return `<div class="card lp-painel" id="lp-painel" role="search" aria-label="Buscar no grid de ${esc(BUSCA_CFG.nomes)}">
    <div class="lp-modos" role="radiogroup" aria-label="Como buscar">${Object.keys(BUSCA_MODOS).map((k) => `<button class="chip lp-modo ${k === m ? 'on' : ''}" data-act="busca-modo" data-v="${k}" role="radio" aria-checked="${k === m}">${BUSCA_MODOS[k]}</button>`).join('')}</div>
    <div class="lp-linha">${buscaCampoHTML()}<button class="btn contorno lp-limpar" data-act="busca-limpar" ${buscaAtiva() ? '' : 'disabled'}>✕ Limpar busca</button></div>
    <div class="lp-ajuda">${ajuda}</div>
    ${buscaResultadoHTML(buscaFiltrar(codigos()).length)}</div>`;
}
function buscaResultadoHTML(n) {
  if (!buscaAtiva()) return '<div id="lp-res" class="lp-res" aria-live="polite"></div>';
  const v = String(S.busca.valor).trim();
  if (S.busca.modo === 'codigo' && !buscaCodigoValido(v)) return `<div id="lp-res" class="lp-res erro" aria-live="polite">O código tem só números (ex.: 0005 ou 5).</div>`;
  const total = codigos().length;
  return `<div id="lp-res" class="lp-res ${n ? '' : 'nada'}" aria-live="polite"><span>${n ? `Mostrando <b>${n}</b> de ${total} ${esc(BUSCA_CFG.nomes)} · ${esc(buscaDescricao())}` : `${esc(BUSCA_CFG.nenhum)} · ${esc(buscaDescricao())}`}</span>${S.busca.aberta ? '' : '<button class="link lp-link" data-act="busca-limpar">✕ Limpar busca</button>'}</div>`;
}
// linha da tabela quando a busca não acha nada
const buscaVazioHTML = () => `<tr><td colspan="${BUSCA_CFG.colunas}" class="vazio-t lp-vazio"><b>${esc(BUSCA_CFG.nenhum)}</b> para ${esc(buscaDescricao())}.<br>Confira o que foi digitado ou <button class="link lp-link" data-act="busca-limpar">limpe a busca</button> para ver a lista completa.</td></tr>`;

// ---------- atualização ----------
// enquanto digita: troca só as linhas e o resultado, sem redesenhar a página (o foco e o teclado do celular ficam no campo)
function buscaAtualizar() {
  const tb = document.querySelector('.g-box .g-tab tbody'); if (!tb) { render(); return; }
  const cods = buscaFiltrar(codigos());
  tb.innerHTML = BUSCA_CFG.linhas(cods);
  const r = document.getElementById('lp-res'); if (r) r.outerHTML = buscaResultadoHTML(cods.length);
  const lb = document.querySelector('.lp-limpar'); if (lb) lb.disabled = !buscaAtiva();
  const bt = document.querySelector('.lp-bt'); if (bt) bt.classList.toggle('filtrando', buscaAtiva());
}
function buscaFocar() { const i = document.getElementById('lp-valor'); if (i) i.focus({ preventScroll: true }); }
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'busca-lupa') { S.busca.aberta = !S.busca.aberta; render(); if (S.busca.aberta) buscaFocar(); else { const b = document.querySelector('.lp-bt'); if (b) b.focus(); } }
  else if (a === 'busca-modo') { if (S.busca.modo !== el.dataset.v) { S.busca.modo = el.dataset.v; S.busca.valor = ''; } render(); buscaFocar(); }
  else if (a === 'busca-limpar') { S.busca.valor = ''; render(); if (S.busca.aberta) buscaFocar(); else { const b = document.querySelector('.lp-bt'); if (b) b.focus(); } }
});
document.addEventListener('input', (ev) => { if (ev.target.dataset && ev.target.dataset.busca === 'valor') { S.busca.valor = ev.target.value; buscaAtualizar(); } });
document.addEventListener('change', (ev) => { if (ev.target.tagName === 'SELECT' && ev.target.dataset && ev.target.dataset.busca === 'valor') { S.busca.valor = ev.target.value; buscaAtualizar(); } });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ev.target.dataset && ev.target.dataset.busca === 'valor' && ev.target.value) { ev.preventDefault(); S.busca.valor = ''; ev.target.value = ''; buscaAtualizar(); } });
