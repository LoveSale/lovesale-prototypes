// ===== TELAS: grid, abrir, histórico (espelho do Controle de Mensagens, no módulo Controle de Termos) =====
const TRILHA_BASE = '<span>Área de trabalho da ADM</span><i>›</i><span>Controle de Termos</span><i>›</i>';
const trilha = (resto) => TRILHA_BASE + (resto ? `<button class="link" data-act="nav-grid">${esc(NOME_DOCS)}</button><i>›</i><b>${resto}</b>` : `<b>${esc(NOME_DOCS)}</b>`);
const voltarGrid = () => '<button class="btn contorno voltar-grid" data-act="nav-grid">← Voltar ao grid de termos</button>';
const resumoTexto = (t, n) => { const s = semNegrito(t).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const conteudoLido = (t) => linhasHTML(t, esc).join('<br>');

function acoesHTML(cod) {
  return `<div class="g-acoes">
    <button class="gb prim" data-act="nav-abrir" data-cod="${cod}" title="Mostra o termo completo, só para leitura"><span aria-hidden="true">📂</span>Abrir</button>
    <button class="gb" data-act="grid-previa" data-cod="${cod}" title="Mostra o termo no padrão visual Love Sale"><span aria-hidden="true">👁️</span>Prévia</button>
    <button class="gb" data-act="grid-editar" data-cod="${cod}" title="Abre para edição · pede a senha de demonstração"><span aria-hidden="true">✏️</span>Editar</button>
    <button class="gb" data-act="nav-hist" data-cod="${cod}" title="Versões, quem editou, quando e o que mudou"><span aria-hidden="true">🕘</span>Histórico</button></div>`;
}
// linhas do grid (todas ou só as achadas pela lupa · js/5b-busca.js)
function gridLinhasHTML(cods) {
  if (!cods.length) return buscaAtiva() ? buscaVazioHTML() : '<tr><td colspan="5" class="vazio-t">Nenhum termo cadastrado.</td></tr>';
  return cods.map((cod) => {
    const m = termoPorCod(cod); const d = dadosAtuais(m);
    return `<tr class="${S.destaque === cod ? 'nova' : ''}">
      <td><b class="g-cod">${cod}</b></td>
      <td><span class="g-nome tm-g-tit">${esc(d.titulo)}</span><small class="g-trecho">“${esc(resumoTexto(d.conteudo, 60))}”</small>${m.versoes.length > 1 ? `<span class="tag">v${versaoAtual(m).versao}</span>` : ''}</td>
      <td class="tm-g-fin">${cadastroAntigo(d) ? `${esc(d.finalidade)}<small>formulário anterior</small>` : `${esc(d.modulo)}<small>${esc((d.destinatarios || []).join(', '))}</small>`}</td>
      <td><b class="tm-g-data">${esc(m.data_cadastro)}</b><small>por ${esc(m.versoes[0].por)}</small></td>
      <td>${acoesHTML(cod)}</td></tr>`;
  }).join('');
}
// lupa do grid: o que cada termo oferece para a busca (termo do formulário anterior não tem módulo)
const BUSCA_CFG = {
  nome: 'termo', nomes: 'termos', nenhum: 'Nenhum termo encontrado', colunas: 5, linhas: gridLinhasHTML,
  itens: () => codigos().map((cod) => { const d = dadosAtuais(termoPorCod(cod)); return { cod, modulo: d.modulo || '', titulo: d.titulo || '', texto: semNegrito(d.conteudo) }; })
};
function gridHTML() {
  return `${cabecalho(trilha())}
  <main class="adm-pag">
    <div class="pag-topo"><div><h2>${esc(NOME_DOCS.toUpperCase())}</h2><p>Cadastro e edição dos termos que a Love Sale pede para as pessoas aceitarem. Cada termo ganha um código próprio, usado depois pelos outros módulos.</p></div>
      <div class="pag-bts"><button class="btn azul" data-act="nova">+ Novo termo</button></div></div>
    <section class="g-box" aria-label="Grid de termos">
      ${buscaTopoHTML(`GRID PADRÃO LOVE SALE · ${esc(NOME_DOCS.toUpperCase())}`)}
      <div class="tabwrap"><table class="gadv g-tab tm-tab"><thead><tr><th>CÓDIGO</th><th>TÍTULO</th><th>MÓDULO · QUEM RECEBE</th><th>DATA DE CADASTRO</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
      <tbody>${gridLinhasHTML(buscaFiltrar(codigos()))}</tbody></table></div>
    </section>
    <p class="ct-mini">Textos fictícios, só para demonstrar a tela: não são textos jurídicos.</p>
  </main>`;
}

// ----- ABRIR: termo completo (somente leitura) -----
function abrirHTML(cod) {
  const m = termoPorCod(cod); if (!m) { S.view = { t: 'grid' }; return gridHTML(); }
  const v = versaoAtual(m); const d = v.dados;
  return `${cabecalho(trilha('Abrir ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="pag-topo ab-topo"><div><h2>Termo ${cod} · ${esc(d.titulo)}</h2><p><span class="sub-info">Versão ${v.versao} · ${esc(v.motivo)} por ${esc(v.por)} em ${esc(v.em)}</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="grid-previa" data-cod="${cod}">👁️ Prévia</button><button class="btn contorno" data-act="nav-hist" data-cod="${cod}">🕘 Histórico</button><button class="btn azul" data-act="grid-editar" data-cod="${cod}">✏️ Editar (senha)</button></div></div>
    <section class="card cad-box"><h3 class="g-tit">CADASTRO DO TERMO</h3>${fichaTermo(cod, m, d)}</section>
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}
// Ficha (somente leitura) na ordem do formulário, como a ficha de Abrir mensagem.
// Termo do formulário anterior: mostra os campos que ele tem (título, finalidade, conteúdo), como antes.
function fichaTermo(cod, m, d) {
  const topo = `<div><small>1. Código do termo</small><b>${cod}</b><i>automático · não pode ser alterado</i></div>
      <div><small>Data de cadastro</small><b>${esc(m.data_cadastro)}</b><i>automática · nunca muda</i></div>`;
  if (cadastroAntigo(d)) return `<div class="ficha">${topo}
      <div class="larga"><small>2. Título</small><b>${esc(d.titulo)}</b></div>
      <div class="larga"><small>3. Finalidade / onde será usado</small><b>${esc(d.finalidade)}</b></div>
      <div class="larga"><small>4. Conteúdo do termo</small><div class="conteudo-lido">${conteudoLido(d.conteudo)}</div></div>
      <div class="larga"><i>Cadastrado no formulário anterior. Para preencher módulo e quem recebe, use Editar.</i></div></div>`;
  return `<div class="ficha">${topo}
      <div><small>2. Módulo e título do termo</small><b>${esc(d.modulo)}</b><i>Título: ${esc(d.titulo)}</i></div>
      <div><small>3. Feito por quem?</small><b>${esc(d.feito_por)}</b></div>
      <div class="larga"><small>4. Quem recebe o termo?</small><div class="chips-l">${(d.destinatarios || []).map((x) => `<span class="tag dest-chip">${esc(x)}</span>`).join('')}</div></div>
      <div class="larga"><small>5. Qual o conteúdo?</small><div class="conteudo-lido">${conteudoLido(d.conteudo)}</div></div>
      ${d.finalidade ? `<div><small>Finalidade / onde será usado</small><b>${esc(d.finalidade)}</b><i>do formulário anterior · mantida</i></div>` : ''}</div>`;
}

// ----- HISTÓRICO: versões, quem, quando, o que mudou; prévia e volta para uma versão anterior -----
function histHTML(cod) {
  const m = termoPorCod(cod); if (!m) { S.view = { t: 'grid' }; return gridHTML(); }
  const atual = versaoAtual(m).versao;
  const itens = m.versoes.slice().reverse().map((v) => {
    const ant = m.versoes.find((x) => x.versao === v.versao - 1);
    const mud = oQueMudou(ant && ant.dados, v.dados);
    return `<div class="h-item ${v.versao === atual ? 'atual' : ''}">
      <div class="h-v">v${v.versao}${v.versao === atual ? '<small>ATUAL</small>' : ''}</div>
      <div class="h-txt"><b>${esc(v.motivo)}</b><span>por <b>${esc(v.por)}</b> em ${esc(v.em)}</span>
        <span class="h-mud">O que mudou: ${mud.map((x) => `<em>${esc(x)}</em>`).join(' ') || '<em>nada</em>'}</span>
        <details><summary>Ver texto desta versão</summary><div class="tm-h-tit"><b>${esc(v.dados.titulo)}</b> · ${cadastroAntigo(v.dados) ? esc(v.dados.finalidade) : `${esc(v.dados.modulo)} · feito por ${esc(v.dados.feito_por)} · quem recebe: ${esc((v.dados.destinatarios || []).join(', ') || '—')}${(v.dados.canais || []).length ? ` · enviar por (campo retirado em 07/12): ${esc(canaisTxt(v.dados.canais))}` : ''}`}</div><div class="conteudo-lido">${conteudoLido(v.dados.conteudo)}</div></details></div>
      <div class="h-bts"><button class="btn contorno" data-act="hist-previa" data-cod="${cod}" data-v="${v.versao}">👁️ Prévia</button>
        ${v.versao !== atual ? `<button class="btn azul" data-act="hist-restaurar" data-cod="${cod}" data-v="${v.versao}">↺ Voltar para esta versão</button>` : ''}</div></div>`;
  }).join('');
  return `${cabecalho(trilha('Histórico ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="pag-topo"><div><h2>Histórico do termo ${cod} · ${esc(dadosAtuais(m).titulo)}</h2><p><span class="sub-info">${m.versoes.length} versão(ões). Voltar para uma versão cria uma versão nova; nenhuma versão é apagada. O código ${cod} e a data de cadastro ${esc(m.data_cadastro)} nunca mudam.</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="nav-abrir" data-cod="${cod}">📂 Abrir</button></div></div>
    <section class="card cad-box"><h3 class="g-tit">VERSÕES</h3><div class="h-lista">${itens}</div></section>
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}

// ----- barra da demonstração -----
function demoBar() {
  return `<div class="aviso azulbox demo-bar"><b>PRÉVIA</b><span>Dados fictícios · grava só neste navegador · nenhum aceite é coletado</span><button class="mini" data-act="demo-reset">Restaurar termos de exemplo</button></div>`;
}

// ----- render e navegação -----
function render() {
  // Entrada do módulo (js/8b-entrada.js): sem o PIN, só a tela de entrada é montada.
  if (typeof entradaBloqueada === 'function' && entradaBloqueada()) {
    document.getElementById('app').innerHTML = `<div class="adm-site ent-site">${entradaHTML()}</div>` + (typeof testesHTML === 'function' ? testesHTML() : '');
    if (typeof testesInfo === 'function') testesInfo();
    return;
  }
  const v = S.view; let h;
  if (v.t === 'abrir') h = abrirHTML(v.cod);
  else if (v.t === 'hist') h = histHTML(v.cod);
  else if (v.t === 'form' && S.rasc) h = formHTML();
  else { S.view = { t: 'grid' }; h = gridHTML(); }
  // coluna de botões à direita: Notas (componente do Roberto ainda não recebido) → Testes → Mensagens padrão
  document.getElementById('app').innerHTML = `<div class="adm-site">${h}</div>` + demoBar() + (typeof testesHTML === 'function' ? testesHTML() : '') + (typeof padraoFabHTML === 'function' ? padraoFabHTML() : '');
  if (typeof testesInfo === 'function') testesInfo();
  if (S.view.t === 'form') formMontar();
}
function ir(view, depois) {
  const vai = () => { if (S.view.t === 'form') S.rasc = null; fecharModal(); if (depois) { depois(); return; } S.view = view; salvarTela(); render(); window.scrollTo(0, 0); };
  if (S.view.t === 'form' && formMudou()) {
    modal('Sair sem salvar?', '<p class="mp">Você preencheu ou mudou o termo e ainda não salvou. Se sair agora, o que foi feito nesta tela será perdido.</p>',
      [{ n: 'Sair sem salvar', cls: 'verm', fn: () => { setTimeout(vai, 0); } }], 'Continuar no cadastro');
    return;
  }
  vai();
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const cod = el.dataset.cod;
  switch (a) {
    case 'nav-grid': ir({ t: 'grid' }); break;
    case 'nav-abrir': ir({ t: 'abrir', cod }); break;
    case 'nav-hist': ir({ t: 'hist', cod }); break;
    case 'grid-previa': abrirPreviaPop(cod); break;
    case 'hist-previa': abrirPreviaPop(cod, el.dataset.v); break;
    case 'grid-editar': pedirSenha({ acao: 'editar', cod }); break;
    case 'hist-restaurar': pedirSenha({ acao: 'restaurar', cod, versao: el.dataset.v }); break;
    case 'nova': ir(null, () => iniciarNova()); break;
    case 'pop-fechar': fecharModal(); break;
    case 'demo-reset': modal('Restaurar termos de exemplo?', '<p class="mp">Apaga, <b>só neste navegador</b>, os termos e versões criados nos testes e volta para os termos de exemplo dos cadastros. Os testes do Armando (botão Testes) não são apagados.</p>', [{ n: 'Restaurar', cls: 'verm', fn: () => { setTimeout(restaurarDemonstracao, 0); } }]); break;
  }
});

// ----- chave de cada página, para os Testes do Armando (BT-12, BT-13, BT-14) · chaves próprias de Termos -----
function paginaAtual() {
  if (typeof entradaBloqueada === 'function' && entradaBloqueada()) return ['termos-entrada', 'Entrada · PIN do Controle de Termos'];
  const p = S.pop && S.pop.t;
  if (p === 'previa') return ['termos-pop-previa', 'Pop-up · Prévia do termo'];
  if (p === 'visualizar') return ['termos-pop-visualizar', 'Pop-up · Visualizar termo (cadastro)'];
  if (p === 'senha') return ['termos-pop-senha', 'Pop-up · Senha de edição'];
  if (p === 'padrao') return S.pop.aba === 'pdf' ? ['termos-pop-mensagens-padrao-pdf', 'Pop-up · Mensagens padrão · PDF completo v5'] : ['termos-pop-mensagens-padrao', 'Pop-up · Mensagens padrão'];
  const v = S.view;
  if (v.t === 'abrir') return ['termos-abrir', 'Termos · Abrir termo'];
  if (v.t === 'hist') return ['termos-historico', 'Termos · Histórico'];
  if (v.t === 'form' && S.rasc) {
    const modo = S.rasc.modo === 'nova' ? 'novo' : S.rasc.modo === 'restaurar' ? 'restaurar' : 'editar';
    const passo = S.rasc.passo === 'previa' ? 'previa' : 'cadastro';
    const nomeModo = { novo: 'Novo termo', editar: 'Editar termo', restaurar: 'Voltar versão' }[modo];
    return ['termos-' + modo + '-' + passo, 'Termos · ' + nomeModo + ' · ' + (passo === 'previa' ? 'Prévia e salvar' : 'Cadastro')];
  }
  return ['termos-grid', 'Termos · Grid de termos'];
}
// BT-14: ?tela=<chave> abre direto a página certa (com o termo 0003 de exemplo)
function irParaPagina(k) {
  fecharModal(); S.rasc = null;
  const cod = termoPorCod('0003') ? '0003' : codigos()[0];
  if (k === 'termos-abrir') S.view = { t: 'abrir', cod };
  else if (k === 'termos-historico') S.view = { t: 'hist', cod };
  else if (k.startsWith('termos-novo')) { S.view = { t: 'grid' }; iniciarNova(); return; }
  else if (k.startsWith('termos-editar') || k.startsWith('termos-restaurar') || k === 'termos-pop-senha') { S.view = { t: 'grid' }; salvarTela(); render(); pedirSenha({ acao: 'editar', cod }); return; }
  else if (k === 'termos-pop-visualizar') { S.view = { t: 'grid' }; iniciarNova(); const d = dadosAtuais(termoPorCod(cod)); S.rasc.dados.titulo = d.titulo; S.rasc.dados.conteudo = d.conteudo; if (!cadastroAntigo(d)) ['modulo', 'feito_por', 'destinatarios'].forEach((x) => { S.rasc.dados[x] = copia(d[x]); }); salvarTela(); render(); abrirVisualizar(); return; }
  else if (k.startsWith('termos-pop-mensagens-padrao')) { S.view = { t: 'grid' }; salvarTela(); render(); abrirMensagemPadrao(k.endsWith('-pdf') ? 'pdf' : ''); return; }
  else if (k === 'termos-pop-previa') { S.view = { t: 'grid' }; salvarTela(); render(); abrirPreviaPop(cod); return; }
  else S.view = { t: 'grid' };
  salvarTela();
}
