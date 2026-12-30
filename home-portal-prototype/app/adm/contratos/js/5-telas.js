// ===== TELAS · CONTRATOS DE ASSINATURA DIGITAL (tarefa v3 · passos 2, 3, 8, 10 · grids 1 e 2 · botões 2, 3, 18–25) =====
const TRILHA_BASE = '<span>Área de trabalho da ADM</span><i>›</i><button class="link" data-act="nav-inicio">Contratos Digitáveis</button><i>›</i>';
const trilha = (botao, resto) => TRILHA_BASE + (resto ? `<button class="link" data-act="${botao === 2 ? 'nav-enviados' : 'nav-grid'}">${botao === 2 ? 'Enviados pelo D4SIGN' : 'Todos os contratos'}</button><i>›</i><b>${resto}</b>` : `<b>${botao === 2 ? 'Enviados pelo D4SIGN' : botao === 1 ? 'Todos os contratos' : 'Tela principal'}</b>`);
const voltarGrid = () => '<button class="btn contorno voltar-grid" data-act="nav-grid">← Voltar ao grid de contratos</button>';
const voltarInicio = () => '<button class="btn contorno" data-act="nav-inicio">← Tela principal do módulo</button>';
const resumoTexto = (t, n) => { const s = String(t || '').replace(/\n+/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function quemRecebe(l) { l = l || []; return !l.length ? '<small>a definir</small>' : l.length <= 2 ? esc(l.join(' · ')) : `${esc(l.slice(0, 2).join(' · '))}<small>+ ${esc(l.slice(2).join(' · '))}</small>`; }

// ----- PASSO 2 · TELA PRINCIPAL · 2 BOTÕES -----
function inicioHTML() {
  const n = codigos().length; const ativos = codigos().filter((c) => ctrPorCod(c).status === 'ATIVO').length;
  return `${cabecalho(trilha(0))}
  <main class="adm-pag">
    <div class="pag-topo"><div><h2>CONTRATOS DE ASSINATURA DIGITAL ADM INTERNO</h2><p>A ADM cria e edita os contratos de assinatura digital de todos os módulos, sem programador. Botão 1 cria e edita os textos (EDITAR com senha master); Botão 2 é só consulta dos envios.</p></div></div>
    <nav class="ct-inicio" aria-label="Botões do módulo">
      <button class="ct-botao" data-act="nav-grid"><span class="ct-bn">1</span><span><b>CONTRATOS DE ASSINATURA DIGITAL</b><small>Criar, importar e editar os textos dos contratos · ${n} contrato(s), ${ativos} ativo(s)</small></span><span class="ct-abrir">ABRIR →</span></button>
      <button class="ct-botao" data-act="nav-enviados"><span class="ct-bn">2</span><span><b>CONTRATOS ENVIADOS</b><small>Somente consulta: cada envio do aplicativo · ${DB.enviados.length} envio(s) fictício(s)</small></span><span class="ct-abrir">ABRIR →</span></button>
    </nav>
    <div class="aviso">Decisão do gestor (tarefa v3): este módulo <b>não tem termo de aceite</b>; é somente o contrato para assinatura digital (D4Sign). Nesta prévia o envio e a assinatura são <b>simulados</b>.</div>
  </main>`;
}

// ----- GRID 1 · CONTRATOS DE ASSINATURA DIGITAL DO APLICATIVO -----
function acoesHTML(cod) {
  return `<div class="g-acoes">
    <button class="gb prim" data-act="nav-abrir" data-cod="${cod}" title="Mostra o cadastro completo do contrato"><span aria-hidden="true">📂</span>Abrir</button>
    <button class="gb" data-act="grid-previa" data-cod="${cod}" title="Mostra o contrato no padrão visual Love Sale"><span aria-hidden="true">👁️</span>Prévia</button>
    <button class="gb" data-act="grid-editar" data-cod="${cod}" title="Abre para edição · pede a senha master"><span aria-hidden="true">✏️</span>Editar</button>
    <button class="gb" data-act="nav-hist" data-cod="${cod}" title="Versões, quem editou, quando e o que mudou"><span aria-hidden="true">🕘</span>Histórico</button></div>`;
}
function gridLinhasHTML(cods) {
  if (!cods.length) return buscaAtiva() ? buscaVazioHTML() : '<tr><td colspan="6" class="vazio-t">Nenhum contrato cadastrado.</td></tr>';
  return cods.map((cod) => {
    const c = ctrPorCod(cod); const d = dadosAtuais(c);
    return `<tr class="${S.destaque === cod ? 'nova' : ''}">
      <td><b class="g-cod">${cod}</b><small>${esc(c.data_cadastro)}</small></td>
      <td><b class="g-mod">${esc(d.modulo || '—')}</b><small>feito por ${esc(d.feito_por || '—')}</small></td>
      <td><span class="g-nome">${esc(d.titulo || 'sem título')}</span><small class="g-trecho">“${esc(resumoTexto(d.conteudo, 46))}”</small>${c.origem === 'IMPORTADO' ? '<span class="tag">IMPORTADO</span>' : ''}${c.versoes.length > 1 ? `<span class="tag">v${versaoAtual(c).versao}</span>` : ''}</td>
      <td class="g-quem">${quemRecebe(d.destinatarios)}</td>
      <td>${STATUS_SELO(c.status)}</td>
      <td>${acoesHTML(cod)}</td></tr>`;
  }).join('');
}
// lupa do grid 1 (mesmo componente de Mensagens e Termos · js/5b-busca.js)
const BUSCA_CFG = {
  nome: 'contrato', nomes: 'contratos', um: 'um contrato', nenhum: 'Nenhum contrato encontrado', colunas: 6, linhas: gridLinhasHTML,
  itens: () => codigos().map((cod) => { const d = dadosAtuais(ctrPorCod(cod)); return { cod, modulo: d.modulo, titulo: d.titulo || '', texto: d.conteudo || '' }; })
};
function gridHTML() {
  return `${cabecalho(trilha(1))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarInicio()}</div>
    <div class="pag-topo"><div><h2>1 · CONTRATOS DE ASSINATURA DIGITAL</h2><p>Cadastro e edição dos contratos de todos os módulos. O programador liga cada código ao momento do envio uma única vez; depois a ADM muda o texto sozinha.</p></div>
      <div class="pag-bts"><button class="btn imp" data-act="nav-importar">📥 IMPORTAR CONTRATO</button><button class="btn navy" data-act="nova">+ NOVO CONTRATO</button></div></div>
    <section class="g-box" aria-label="Grid de contratos">
      ${buscaTopoHTML('GRID PADRÃO LOVE SALE · CONTRATOS DE ASSINATURA DIGITAL DO APLICATIVO')}
      <div class="tabwrap"><table class="g-tab"><thead><tr><th>CÓDIGO</th><th>MÓDULO</th><th>CONTRATO</th><th>QUEM RECEBE</th><th>STATUS</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
      <tbody>${gridLinhasHTML(buscaFiltrar(codigos()))}</tbody></table></div>
    </section>
    <div class="legenda">${Object.entries(STATUS).map(([s, x]) => `<span>${STATUS_SELO(s)} ${esc(x[1])}</span>`).join('')}</div>
  </main>`;
}

// ----- ABRIR: cadastro 2 em modo leitura -----
function fichaCampos(cod, c, d) {
  const fora = String(d.fora || '').trim();
  return `<div class="ficha">
    <div><small>3. Código do contrato</small><b>${cod}</b><i>automático e sequencial · não pode ser alterado</i></div>
    <div><small>Data de cadastro</small><b>${esc(c ? c.data_cadastro : hojeTxt())}</b><i>automática · nunca muda</i></div>
    <div><small>4. Módulo do contrato</small><b>${esc(d.modulo || '—')}</b><i>Título: ${esc(d.titulo || '—')}</i></div>
    <div><small>5. Feito por quem?</small><b>${esc(d.feito_por || '—')}</b></div>
    <div class="larga"><small>6. Quem recebe o contrato?</small><div class="chips-l">${(d.destinatarios || []).map((x) => `<span class="dest-chip lido">${esc(x)}</span>`).join('') || '—'}</div></div>
    <div class="larga"><small>7. Contrato anexado</small><b>${d.anexo ? `📎 ${esc(d.anexo.nome)}` : '—'}</b>${d.anexo && d.anexo.tamanho ? `<i>${Math.max(1, Math.round(d.anexo.tamanho / 1024))} KB · lido pelo sistema</i>` : ''}</div>
    <div class="larga"><small>8. Variáveis escolhidas</small><div class="chips-l">${(d.escolhidas || []).map((n) => `<span class="var-chip">[${esc(n)}]</span>`).join('') || '—'}</div></div>
    <div class="larga"><small>9. Variáveis que não estão no sistema</small>${fora ? `<div class="conteudo-lido ct-pre">${esc(fora)}</div>` : '<b>—</b>'}</div>
    <div class="larga"><small>10. Qual o conteúdo?</small><div class="conteudo-lido ct-pre">${realcarVars(d)}</div></div>
    <div><small>11. Enviar por</small><b>${esc((d.canais || []).map((x) => CANAIS[x]).join(' + ') || '—')}</b></div>
    <div class="larga"><small>12. Link para abrir contrato de assinatura digital?</small><b>${d.link && d.link.sim ? 'Sim · ' + esc(CONTRATOS_VINCULO[d.link.id] || 'contrato não escolhido') : 'Não'}</b>${d.link && d.link.sim ? '<i>Origem da tabela de contratos: pendente de definição (Controle de Termos ou este módulo)</i>' : ''}</div>
  </div>`;
}
const realcarVars = (d) => esc(d.conteudo || '').replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => `<span class="var-chip ${varConhecida(n.trim()) ? '' : 'bad'}">${m}</span>`);
function varsLidasHTML(d) {
  const nomes = d.escolhidas || [];
  if (!nomes.length) return '<p class="ct-mini">Este contrato ainda não tem variáveis escolhidas.</p>';
  return `<div class="tabwrap"><table class="v-tab"><thead><tr><th>VARIÁVEL</th><th>DE ONDE VEM</th><th>EXEMPLO</th><th>LIGAÇÃO</th></tr></thead><tbody>
    ${nomes.map((n) => { const v = d.vars[n] || varPadrao(n); return `<tr><td><b class="v-nome">[${esc(n)}]</b></td><td>${esc(v.origem)}${v.detalhe ? ' · ' + esc(v.detalhe) : ''}</td><td class="v-ex">${esc(v.exemplo || '—')}</td><td><span class="lig ${v.ligacao === 'LIGADA' ? 'ok' : ''}">${esc(v.ligacao)}</span></td></tr>`; }).join('')}
  </tbody></table></div>${d.obs ? `<p class="ct-mini"><b>Observação para o programador:</b> ${esc(d.obs)}</p>` : ''}`;
}
function simulacaoHTML(cod, c) {
  const d = dadosAtuais(c); const falta = faltaLigar(d); const b = [];
  if (falta) b.push(`<button class="btn-sim2" data-act="nav-vars" data-cod="${cod}">🔗 Abrir as variáveis (cadastro 4)</button>`);
  if (c.status === 'RASCUNHO' && !falta) b.push(`<button class="btn-sim2" data-act="sim-ativar" data-cod="${cod}">▶ ATIVAR CONTRATO</button>`);
  if (c.status === 'EM APROVAÇÃO') b.push(`<button class="btn-sim2" data-act="sim-meta" data-cod="${cod}">✔ Meta aprovou o texto</button>`);
  if (c.status === 'ATIVO') b.push(`<button class="btn-sim2" data-act="sim-enviar" data-cod="${cod}">📤 Simular envio pelo aplicativo</button>`);
  if (c.status !== 'PAUSADO') b.push(`<button class="btn-sim2" data-act="sim-pausar" data-cod="${cod}">⏸ PAUSAR</button>`);
  else b.push(`<button class="btn-sim2" data-act="sim-reativar" data-cod="${cod}">▶ Reativar contrato</button>`);
  return `<div class="sim-box"><b>SIMULAÇÃO · só nesta prévia</b><span>Para testar os status e o envio sem programador, sem Meta e sem D4Sign. Nada é enviado nem assinado.</span><div class="sim-bts">${b.join('')}</div></div>`;
}
function abrirHTML(cod) {
  const c = ctrPorCod(cod); if (!c) { S.view = { t: 'grid' }; return gridHTML(); }
  const v = versaoAtual(c); const d = v.dados; const env = DB.enviados.filter((e) => e.cod === cod).length;
  return `${cabecalho(trilha(1, 'Abrir ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="pag-topo ab-topo"><div><h2>Contrato ${cod} · ${esc(d.titulo || 'sem título')}</h2><p>${STATUS_SELO(c.status)} <span class="sub-info">Versão ${v.versao} · ${esc(v.motivo)} por ${esc(v.por)} em ${esc(v.em)} · origem ${esc(c.origem)} · ${env} envio(s) no Botão 2</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="grid-previa" data-cod="${cod}">👁️ Prévia</button><button class="btn contorno" data-act="nav-hist" data-cod="${cod}">🕘 Histórico</button><button class="btn navy" data-act="grid-editar" data-cod="${cod}">✏️ EDITAR (senha master)</button></div></div>
    <section class="cad-box"><h3 class="g-tit">CADASTRO 2 · CONTRATO ${cod}</h3>${fichaCampos(cod, c, d)}</section>
    <section class="cad-box"><h3 class="g-tit">CADASTRO 4 · VARIÁVEIS DO CONTRATO ${cod}</h3>${varsLidasHTML(d)}<div class="ct-linha-bts"><button class="btn contorno" data-act="nav-vars" data-cod="${cod}">🔗 Abrir as variáveis</button></div></section>
    ${c.status === 'EM APROVAÇÃO' && c.versoes.length > 1 ? '<div class="aviso">WhatsApp oficial: enquanto a Meta não aprova o texto novo, o aplicativo segue enviando a última versão aprovada.</div>' : ''}
    ${simulacaoHTML(cod, c)}
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}

// ----- HISTÓRICO: versões, quem, quando, o que mudou; voltar à versão anterior (com senha master) -----
function histHTML(cod) {
  const c = ctrPorCod(cod); if (!c) { S.view = { t: 'grid' }; return gridHTML(); }
  const atual = versaoAtual(c).versao;
  const itens = c.versoes.slice().reverse().map((v) => {
    const ant = c.versoes.find((x) => x.versao === v.versao - 1); const mud = [...oQueMudou(ant && ant.dados, v.dados), ...(ant ? cvValoresMudados(cod, ant, v) : [])];
    return `<div class="h-item ${v.versao === atual ? 'atual' : ''}">
      <div class="h-v">v${v.versao}${v.versao === atual ? '<small>ATUAL</small>' : ''}</div>
      <div class="h-txt"><b>${esc(v.motivo)}</b><span>por <b>${esc(v.por)}</b> em ${esc(v.em)}${cvSeloAssinada(cod, v.versao)}</span>
        <span class="h-mud">O que mudou: ${mud.map((x) => `<em>${esc(x)}</em>`).join(' ') || '<em>nada</em>'}</span>
        ${cvAssinaturasTxt(cod, v.versao)}</div>
      <div class="h-bts"><button class="btn contorno" data-act="hist-previa" data-cod="${cod}" data-v="${v.versao}">👁️ Prévia</button>
        ${v.versao !== atual ? `<button class="btn navy" data-act="hist-restaurar" data-cod="${cod}" data-v="${v.versao}">↩ VOLTAR À VERSÃO ANTERIOR</button>` : ''}</div></div>`;
  }).join('');
  const ev = (c.eventos || []).slice().reverse().map((e) => `<li><b>${esc(e.em)}</b> · ${esc(e.por)} · ${esc(e.txt)}</li>`).join('');
  const voltarVer = `<button class="btn contorno voltar-grid" data-act="cv-ir" data-v="s-ver" data-cod="${cod}">← Voltar ao Histórico de versões</button>`;
  return `${cabecalho(trilha(1, 'Histórico ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarVer}</div>
    <div class="pag-topo"><div><h2>Histórico do contrato ${cod} · ${esc(dadosAtuais(c).titulo || 'sem título')}</h2><p>${STATUS_SELO(c.status)} <span class="sub-info">${c.versoes.length} versão(ões). Voltar à versão anterior cria uma versão nova; nenhuma versão é apagada. O código ${cod} e a data de cadastro ${esc(c.data_cadastro)} não podem ser editados.</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="nav-abrir" data-cod="${cod}">📂 Abrir</button></div></div>
    <section class="cad-box"><h3 class="g-tit">VERSÕES</h3><div class="h-lista">${itens}</div></section>
    ${ev ? `<section class="cad-box"><h3 class="g-tit">MUDANÇAS DE STATUS E ENVIOS</h3><ul class="h-ev">${ev}</ul></section>` : ''}
    <div class="pag-voltar">${voltarVer}</div>
  </main>`;
}

// ----- barra da demonstração -----
const demoBar = () => '<div class="demo-bar"><b>PRÉVIA</b><span>Dados fictícios · grava só neste navegador · nada é enviado nem assinado</span><button data-act="demo-reset">Restaurar dados de exemplo</button></div>';

// ----- render e navegação -----
function render() {
  // linha amarela do contrato recém-salvo: some ao trocar de tela; não é gravada, então some também ao recarregar
  if (S.view.t !== 's-todos') S.recemSalvo = '';
  if (typeof entradaBloqueada === 'function' && entradaBloqueada()) {
    document.getElementById('app').innerHTML = `<div class="adm-site ent-site">${entradaHTML()}</div>` + (typeof testesHTML === 'function' ? testesHTML() : '');
    if (typeof testesInfo === 'function') testesInfo();
    return;
  }
  const v = S.view; let h;
  if (v.t === 'grid') h = gridHTML();
  else if (v.t === 'abrir') h = abrirHTML(v.cod);
  else if (v.t === 'hist') h = histHTML(v.cod);
  else if (v.t === 'vars') h = varsHTML(v.cod);
  else if (v.t === 'importar') h = importarHTML();
  else if (v.t === 'enviados') h = enviadosHTML();
  else if (v.t === 'form' && S.rasc) h = formHTML();
  else if (typeof cvRender === 'function' && (h = cvRender(v.t))) { /* tela do site v3 (js/11-site-v3.js) */ }
  else { S.view = { t: 's-todos' }; h = cvRender('s-todos'); } // PDF v3: a antiga tela principal de 2 botões deu lugar aos 6 botões
  document.getElementById('app').innerHTML = `<div class="adm-site">${h}</div>` + demoBar() + (typeof testesHTML === 'function' ? testesHTML() : '');
  if (typeof testesInfo === 'function') testesInfo();
}
function ir(view, depois) {
  const ant = S.view;
  const vai = () => { if (S.view.t === 'form' || S.view.t === 's-cad') S.rasc = null; if (S.view.t === 'importar') IMP = null; fecharModal(); if (cvValido(ant.cod)) S.destaque = ant.cod; if (/^s-/.test(ant.t)) S.cvAnt = ant; if (depois) { depois(); return; } S.view = view; if (cvValido(view.cod)) S.destaque = view.cod; salvarTela(); render(); window.scrollTo(0, 0); };
  if (cveSemGuardar()) { cvePerguntarSaida(vai); return; }
  if ((S.view.t === 's-cad' && cvMudou()) || (S.view.t === 'form' && formMudou()) || (S.view.t === 'importar' && importarMudou()) || (S.view.t === 'vars' && varsMudou())) {
    modal('Sair sem salvar?', '<p class="mp">Você preencheu ou mudou o cadastro e ainda não salvou. Se sair agora, o que foi feito nesta tela será perdido.</p>',
      [{ n: 'Sair sem salvar', cls: 'verm', fn: () => { setTimeout(vai, 0); } }], 'Continuar no cadastro');
    return;
  }
  vai();
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const cod = el.dataset.cod;
  switch (a) {
    case 'nav-inicio': ir({ t: 's-todos' }); break; // PDF v3: tela inicial = 6 botões
    case 'nav-grid': ir({ t: 's-todos' }); break;
    case 'nav-enviados': ir({ t: 'enviados' }); break;
    case 'nav-abrir': cvAbrir(cod); break;
    case 'nav-hist': ir({ t: 'hist', cod }); break;
    case 'nav-vars': ir({ t: 's-vars', cod }); break;
    case 'nav-importar': ir(null, () => iniciarImportar()); break;
    case 'grid-previa': abrirPreviaPop(cod); break;
    case 'hist-previa': cvAbrirVersao(cod, el.dataset.v); break;
    case 'grid-editar': cvPedirEdicao(cod); break; // PDF v3: alerta do EDITAR antes da senha master
    case 'hist-restaurar': pedirSenha({ acao: 'restaurar', cod, versao: el.dataset.v }); break;
    case 'nova': cvIr('s-cad'); break;
    case 'pop-fechar': if (el.classList.contains('mfundo') && Date.now() - POP_ABRIU_EM < 600) break; fecharModal(); break;
    case 'demo-reset': modal('Restaurar dados de exemplo?', '<p class="mp">Apaga, <b>só neste navegador</b>, os contratos, versões e envios criados nos testes e volta para os exemplos (3 contratos e 8 envios fictícios). Os testes do Armando (botão Testes) não são apagados.</p>', [{ n: 'Restaurar', cls: 'verm', fn: () => { setTimeout(restaurarDemonstracao, 0); } }]); break;
    case 'sim-ativar': { const c = ctrPorCod(cod); if (faltaLigar(dadosAtuais(c))) { toast('O contrato só fica ATIVO com todas as variáveis LIGADAS.'); break; }
      if (dadosAtuais(c).canais.includes('whatsapp')) { mudarStatus(cod, 'EM APROVAÇÃO', 'Enviado para aprovação da Meta (WhatsApp oficial). Status: RASCUNHO → EM APROVAÇÃO.'); toast('WhatsApp oficial: o contrato foi para EM APROVAÇÃO (simulação).'); }
      else { mudarStatus(cod, 'ATIVO', 'Status: RASCUNHO → ATIVO.'); toast('Contrato ATIVO (simulação).'); } render(); break; }
    case 'sim-meta': mudarStatus(cod, 'ATIVO', 'Meta aprovou o texto (simulação · COD 5). Status: EM APROVAÇÃO → ATIVO.'); render(); toast('Contrato ATIVO (simulação).'); break;
    case 'sim-pausar': mudarStatus(cod, 'PAUSADO', 'Contrato PAUSADO pela ADM (nunca apagado).'); render(); toast('Contrato PAUSADO. Ele não é apagado.'); break;
    case 'sim-reativar': { const c = ctrPorCod(cod); const st = faltaLigar(dadosAtuais(c)) ? 'RASCUNHO' : 'ATIVO'; mudarStatus(cod, st, `Contrato reativado pela ADM. Status: PAUSADO → ${st}.`); render(); break; }
    case 'sim-enviar': simularEnvio(cod); break;
  }
});

// ----- chave de cada página, para os Testes do Armando (BT-12, BT-13, BT-14) -----
function paginaAtual() {
  if (typeof entradaBloqueada === 'function' && entradaBloqueada()) return ['entrada-senha-master', 'Entrada · PIN da área da ADM'];
  const p = S.pop && S.pop.t;
  if (p === 'previa') return ['pop-previa', 'Pop-up · Prévia do contrato'];
  if (p === 'visualizar') return ['pop-visualizar', 'Pop-up · Visualizar contrato (cadastro)'];
  if (p === 'senha') return ['pop-senha-master', 'Pop-up · Senha master (EDITAR)'];
  if (p === 'envio-ver') return ['pop-envio-ver', 'Pop-up · Botão 2 · Ver envio'];
  if (p === 'comprovante') return ['pop-comprovante', 'Pop-up · Botão 2 · Comprovante (demonstrativo)'];
  if (p === 'envio-hist') return ['pop-envio-historico', 'Pop-up · Botão 2 · Histórico da pessoa'];
  const CV_POPS = { 'cv-previa': 'Pop-up · Pré-visualizar contrato', 'cv-abrir': 'Pop-up · Abrir contrato', 'cv-editar': 'Pop-up · Editar contrato · Atenção',
    'cv-sem-email-envio': 'Pop-up · Contrato sem e-mail das partes (assinatura)',
    'cv-enviar': 'Pop-up · Enviar para assinatura', 'cv-imp-vars': 'Pop-up · Variáveis do arquivo' };
  if (CV_POPS[p]) return ['pop-' + p, CV_POPS[p]];
  const v = S.view;
  const CV_TELAS = { 's-todos': ['cv-todos', '1 · Todos os contratos'], 's-mod': ['cv-por-modulo', '2 · Contratos por módulo'], 's-vars': ['cv-variaveis', 'Variáveis do contrato'],
    's-ver': ['cv-versoes', '3 · Histórico de versões'], 's-fmt': ['cv-formatacao', '4 · Padrão de formatação'], 's-ass': ['cv-assinatura', '5 · Assinatura digital'] };
  if (CV_TELAS[v.t]) return CV_TELAS[v.t];
  if (v.t === 's-cad') return S.rasc && S.rasc.modo === 'editar' ? ['cv-editar', 'Editar contrato'] : ['cv-cadastrar', 'Cadastrar contrato'];
  if (v.t === 'grid') return ['ctr-grid', 'Botão 1 · Grid de contratos'];
  if (v.t === 'abrir') return ['ctr-abrir', 'Botão 1 · Abrir contrato'];
  if (v.t === 'hist') return ['ctr-historico', 'Botão 1 · Histórico'];
  if (v.t === 'vars') return ['ctr-variaveis', 'Cadastro 4 · Variáveis do contrato'];
  if (v.t === 'importar') return ['ctr-importar', 'Cadastro 3 · Importar contrato'];
  if (v.t === 'enviados') return ['ctr-enviados', 'Botão 2 · Contratos enviados'];
  if (v.t === 'form' && S.rasc) {
    const modo = S.rasc.modo === 'nova' ? 'novo' : 'editar'; const passo = S.rasc.passo === 'previa' ? 'previa' : 'cadastro';
    return ['ctr-' + modo + '-' + passo, (modo === 'novo' ? 'Cadastro 2 · Novo contrato' : 'Cadastro 2 · Editar contrato') + (passo === 'previa' ? ' · Prévia e salvar' : '')];
  }
  return ['cv-todos', '1 · Todos os contratos'];
}
function irParaPagina(k) {
  fecharModal(); S.rasc = null; IMP = null;
  const ex = (DB.cv && DB.cv.numeros && DB.cv.numeros.para['0003']) || '0003'; // exemplo com envios registrados
  const cod = ctrPorCod(ex) ? ex : codigos()[0];
  const cvMapa = { 'cv-todos': 's-todos', 'cv-por-modulo': 's-mod', 'cv-variaveis': 's-vars', 'cv-assinatura': 's-ass', 'cv-versoes': 's-ver', 'cv-formatacao': 's-fmt' };
  if (cvMapa[k]) { S.view = { t: cvMapa[k] }; if (k === 'cv-por-modulo') S.view.modulo = 'Love Repasse de Imóveis'; salvarTela(); return; }
  if (k === 'cv-cadastrar') { cvNova(); return; }
  if (k === 'cv-editar') { S.view = { t: 's-todos' }; salvarTela(); render(); pedirSenha({ acao: 'editar-v3', cod: cvCodPadrao() }); return; }
  if (k.startsWith('pop-cv-')) {
    const c0 = cvCodPadrao(); const p = k.slice(4);
    if (p === 'cv-previa') { // cadastro novo com um exemplo curto (sem e-mail das partes)
      cvNova(); Object.assign(S.rasc.dados, { modulo: 'Love Repasse de Imóveis', titulo: 'Contrato de exemplo', resumo: 'Exemplo para conferir a tela.', conteudo: 'Contrato entre [NOME DO VENDEDOR] e [NOME DO COMPRADOR].' });
      salvarTela(); render(); cvPrevia(); return; }
    if (p === 'cv-imp-vars' || p === 'cv-msg-envio') { cvNova(); render(); return; } // VARIÁVEIS só abre depois de escolher um arquivo; cv-msg-envio é janela retirada em 29/12/2026: testes antigos abrem o cadastro
    if (p === 'cv-nova-var') { S.view = { t: 's-vars', cod: c0 }; salvarTela(); render(); return; } // janela retirada em 23/12/2026: testes antigos abrem VARIÁVEIS
    if (p === 'cv-sem-email-envio') { S.view = { t: 's-ass', cod }; salvarTela(); render(); cvAssEnviar(cod); return; }
    if (p === 'cv-enviar') { S.view = { t: 's-ass', cod: c0 }; salvarTela(); render(); cvAssEnviar(c0); return; }
    S.view = { t: 's-todos' }; salvarTela(); render(); if (p === 'cv-abrir') cvAbrir(c0); else cvPedirEdicao(c0); return;
  }
  if (k === 'ctr-grid') S.view = { t: 'grid' };
  else if (k === 'ctr-abrir') S.view = { t: 'abrir', cod };
  else if (k === 'ctr-historico') S.view = { t: 'hist', cod };
  else if (k === 'ctr-enviados') S.view = { t: 'enviados' };
  else if (k === 'ctr-variaveis') { iniciarVars(cod); return; }
  else if (k === 'ctr-importar') { iniciarImportar(); return; }
  else if (k === 'ctr-novo-cadastro' || k === 'ctr-novo-previa') { S.view = { t: 'grid' }; iniciarNova(); if (k.endsWith('previa')) { lerAnexoFicticio(); S.rasc.dados.modulo = 'Imóveis'; S.rasc.dados.titulo = 'Intermediação (exemplo)'; S.rasc.dados.destinatarios = ['Cliente']; irPasso('previa', true); } return; }
  else if (k.startsWith('ctr-editar') || k === 'pop-senha-master') { S.view = { t: 'grid' }; salvarTela(); render(); pedirSenha({ acao: 'editar', cod }); return; }
  else if (k === 'pop-previa') { S.view = { t: 'grid' }; salvarTela(); render(); abrirPreviaPop(cod); return; }
  else if (k === 'pop-visualizar') { S.view = { t: 'grid' }; iniciarNova(); lerAnexoFicticio(); abrirVisualizar(); return; }
  else if (k === 'pop-envio-ver' || k === 'pop-comprovante' || k === 'pop-envio-historico') { S.view = { t: 'enviados' }; salvarTela(); render(); const id = DB.enviados[DB.enviados.length - 1].id; if (k === 'pop-envio-ver') abrirEnvio(id); else if (k === 'pop-comprovante') abrirComprovante(id); else abrirHistPessoa(id); return; }
  else S.view = { t: 's-todos' };
  salvarTela();
}
