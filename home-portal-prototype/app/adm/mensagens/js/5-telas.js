// ===== TELAS: grid, abrir, histórico (PDF v8 · Botão 1 · Mensagens) =====
const TRILHA_BASE = '<span>Área de trabalho da ADM</span><i>›</i><span>Módulo de Mensagens ADM Interno</span><i>›</i>';
const trilha = (resto) => TRILHA_BASE + (resto ? `<button class="link" data-act="nav-grid">1 · Mensagens</button><i>›</i><b>${resto}</b>` : '<b>1 · Mensagens</b>');
const voltarGrid = (pos) => `<button class="btn contorno voltar-grid" data-act="nav-grid">← Voltar ao grid de mensagens</button>`;
const resumoTexto = (t, n) => { const s = semNegrito(t).replace(/\n/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// conteúdo lido (Abrir, Histórico): variável marcada só se a mensagem a tem cadastrada; nesta rodada, colchete novo é texto comum
const realcarVars = (t, vars) => linhasHTML(t, (x) => esc(x).replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (!VARIAVEIS_ATIVAS && !(vars && vars[n]) ? m : `<span class="var-chip ${varConhecida(n) ? '' : 'bad'}">[${esc(n)}]</span>`))).join('<br>');
function quemRecebe(d) { const l = d.destinatarios || []; return l.length <= 2 ? esc(l.join(' · ')) : `${esc(l.slice(0, 2).join(' · '))}<small>+ ${esc(l.slice(2).join(' · '))}</small>`; }

function acoesHTML(cod) {
  return `<div class="g-acoes">
    <button class="gb prim" data-act="nav-abrir" data-cod="${cod}" title="Mostra o cadastro completo da mensagem"><span aria-hidden="true">📂</span>Abrir</button>
    <button class="gb" data-act="grid-previa" data-cod="${cod}" title="Mostra a mensagem no padrão visual Love Sale"><span aria-hidden="true">👁️</span>Prévia</button>
    <button class="gb" data-act="grid-editar" data-cod="${cod}" title="Abre para edição · pede a senha master"><span aria-hidden="true">✏️</span>Editar</button>
    <button class="gb" data-act="nav-hist" data-cod="${cod}" title="Versões, quem editou, quando e o que mudou"><span aria-hidden="true">🕘</span>Histórico</button></div>`;
}
// linhas do grid (todas ou só as achadas pela lupa · js/5b-busca.js), incluindo as de Envio em massa
function gridLinhasHTML(cods) {
  if (!cods.length) return buscaAtiva() ? buscaVazioHTML() : '<tr><td colspan="6" class="vazio-t">Nenhuma mensagem cadastrada.</td></tr>';
  return cods.map((cod) => {
    const m = msgPorCod(cod); const d = dadosAtuais(m);
    return `<tr class="${S.destaque === cod ? 'nova' : ''}">
      <td><b class="g-cod">${cod}</b><small>${esc(m.data_cadastro)}</small></td>
      <td><b class="g-mod">${esc(d.modulo)}</b><small>feito por ${esc(d.feito_por)}</small></td>
      <td><span class="g-nome">${esc(d.nome)}</span><small class="g-trecho">“${esc(resumoTexto(d.conteudo, 46))}”</small>${m.origem === 'IMPORTADA' ? '<span class="tag">IMPORTADA</span>' : ''}${m.origem === 'MASSA' ? '<span class="tag massa">📣 Envio em massa</span>' : ''}${m.versoes.length > 1 ? `<span class="tag">v${versaoAtual(m).versao}</span>` : ''}</td>
      <td class="g-quem">${quemRecebe(d)}</td>
      <td>${STATUS_SELO(m.status)}${m.status === 'ENVIO SIMULADO' && m.simulacao ? `<small class="g-simulado">simulado em ${esc(m.simulacao.em)}</small>` : ''}</td>
      <td>${acoesHTML(cod)}</td></tr>`;
  }).join('');
}
// lupa do grid: o que cada mensagem oferece para a busca (Envio em massa entra com o módulo "Envio em massa")
const BUSCA_CFG = {
  nome: 'mensagem', nomes: 'mensagens', nenhum: 'Nenhuma mensagem encontrada', colunas: 6, linhas: gridLinhasHTML,
  itens: () => codigos().map((cod) => { const m = msgPorCod(cod); const d = dadosAtuais(m); return { cod, modulo: d.modulo || (m.origem === 'MASSA' ? 'Envio em massa' : ''), titulo: d.nome || '', texto: semNegrito(d.conteudo) }; })
};
function gridHTML() {
  return `${cabecalho(trilha())}
  <main class="adm-pag">
    <div class="pag-topo"><div><h2>1 · MENSAGENS</h2><p>Cadastro e edição das mensagens de todos os módulos. O programador liga cada código ao momento do envio uma única vez; depois a ADM muda o texto sozinha.</p></div>
      <div class="pag-bts"><button class="btn verm-cont" data-act="massa" title="Envia um aviso para grupos inteiros de usuários · nesta prévia o envio é só simulado">📣 Enviar para todos</button><button class="btn contorno" data-act="importar">⬆ Importar mensagem</button><button class="btn azul" data-act="nova">+ Nova mensagem</button></div></div>
    ${faixaPendentesHTML()}
    <section class="g-box" aria-label="Grid de mensagens">
      ${buscaTopoHTML('GRID PADRÃO LOVE SALE · MENSAGENS DO APLICATIVO')}
      <div class="tabwrap"><table class="gadv g-tab"><thead><tr><th>CÓDIGO</th><th>MÓDULO</th><th>MENSAGEM</th><th>QUEM RECEBE</th><th>STATUS</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
      <tbody>${gridLinhasHTML(buscaFiltrar(codigos()))}</tbody></table></div>
    </section>
    <div class="legenda">${Object.entries(STATUS).map(([s, x]) => `<span>${STATUS_SELO(s)} ${esc(x[1])}</span>`).join('')}</div>
  </main>`;
}

// ----- ABRIR: cadastro completo (somente leitura) -----
function fichaCampos(cod, m, d) {
  const sn = (o, tab) => (o && o.sim ? `Sim · ${esc(tab[o.id] || 'não escolhido')}` : 'Não');
  return `<div class="ficha">
    <div><small>1. Código da mensagem</small><b>${cod}</b><i>automático · não pode ser alterado</i></div>
    <div><small>Data de cadastro</small><b>${esc(m ? m.data_cadastro : hojeTxt())}</b><i>automática · nunca muda</i></div>
    <div><small>2. Módulo e título da mensagem</small><b>${esc(d.modulo)}</b><i>Título: ${esc(d.nome)}</i></div>
    <div><small>3. Feito por quem?</small><b>${esc(d.feito_por)}</b></div>
    <div class="larga"><small>4. Quem recebe a mensagem?</small><div class="chips-l">${d.destinatarios.map((x) => `<span class="tag dest-chip">${esc(x)}</span>`).join('')}</div></div>
    <div class="larga"><small>5. Qual o conteúdo?</small><div class="conteudo-lido">${realcarVars(d.conteudo, d.vars)}</div></div>
    <div><small>6. Enviar por</small><b>${esc(d.canais.map((c) => CANAIS[c]).join(' + ') || '—')}</b></div>
    <div><small>7. Link do termo de aceitação?</small><b>${sn(d.termo, TERMOS)}</b></div>
    <div><small>8. Contrato de assinatura digital?</small><b>${sn(d.contrato, CONTRATOS)}</b></div>
  </div>`;
}
function varsLidasHTML(d) {
  const nomes = varsDoTexto(d.conteudo);
  if (!nomes.length) return '<p class="ct-mini">Esta mensagem não usa variáveis.</p>';
  return `<div class="tabwrap"><table class="gadv v-tab"><thead><tr><th>VARIÁVEL</th><th>DE ONDE VEM</th><th>EXEMPLO</th><th>LIGAÇÃO</th></tr></thead><tbody>
    ${nomes.map((n) => { const v = d.vars[n] || varPadrao(n); return `<tr><td><b class="v-nome">[${esc(n)}]</b></td><td>${esc(v.origem)}</td><td class="v-ex">${esc(v.exemplo)}</td><td><span class="selo lig ${v.ligacao === 'LIGADA' ? 'ok' : ''}">${esc(v.ligacao)}</span></td></tr>`; }).join('')}
  </tbody></table></div>${d.obs ? `<p class="ct-mini"><b>Observação para o programador:</b> ${esc(d.obs)}</p>` : ''}`;
}
function simulacaoHTML(cod, m) {
  const d = dadosAtuais(m); const falta = Object.values(d.vars).some((v) => v.ligacao !== 'LIGADA');
  const b = [];
  if (falta) b.push(`<button class="mini" data-act="sim-ligar" data-cod="${cod}">🔗 Programador ligou as variáveis</button>`);
  if (m.status === 'RASCUNHO') b.push(`<button class="mini" data-act="sim-ativar" data-cod="${cod}">▶ Ativar mensagem</button>`);
  if (m.status === 'EM APROVAÇÃO') b.push(`<button class="mini" data-act="sim-meta" data-cod="${cod}">✔ Meta aprovou o texto</button>`);
  if (m.status !== 'PAUSADA') b.push(`<button class="mini" data-act="sim-pausar" data-cod="${cod}">⏸ Pausar mensagem</button>`);
  else b.push(`<button class="mini" data-act="sim-reativar" data-cod="${cod}">▶ Reativar mensagem</button>`);
  return `<div class="sim-box"><b>SIMULAÇÃO · só nesta prévia</b><span>Para testar os status sem programador, sem Meta e sem enviar nada.</span><div class="sim-bts">${b.join('')}</div></div>`;
}
// envio em massa: último envio simulado (grupos, canais, horário) e as simulações anteriores
function envioSimuladoHTML(m) {
  const s = m.simulacao;
  const ajuda = `<div class="aviso azulbox">${m.status === 'ENVIO SIMULADO' ? 'Envio simulado na prévia: nada foi disparado. Para mudar o texto e simular de novo, use <b>Editar</b>.' : 'Rascunho de <b>envio em massa</b>: use <b>Editar</b> para continuar, conferir e simular o envio. Nada é enviado nesta prévia.'}</div>`;
  if (!s) return ajuda;
  const ant = (m.simulacoes || []).slice(0, -1).reverse();
  return `<section class="card cad-box"><h3 class="g-tit">ENVIO SIMULADO</h3><div class="ficha">
    <div><small>Horário da simulação</small><b>${esc(s.em)}</b><i>por ${esc(s.por)} · versão v${esc(s.versao)}</i></div>
    <div><small>Alcance (fictício)</small><b>${Number(s.alcance).toLocaleString('pt-BR')} usuários</b><i>nada foi disparado</i></div>
    <div class="larga"><small>Grupos</small><div class="chips-l">${s.grupos.map((x) => `<span class="tag dest-chip">${esc(x)}</span>`).join('')}</div><i>Abrange: ${esc(s.tipos.join(', '))}</i></div>
    <div class="larga"><small>Canais</small><div class="chips-l">${s.canais.map((x) => `<span class="tag dest-chip">${esc(x)}</span>`).join('')}</div></div>
  </div>${ant.length ? `<details class="g-sim-ant"><summary>Simulações anteriores (${ant.length})</summary><ul class="h-ev">${ant.map((x) => `<li><b>${esc(x.em)}</b> · v${esc(x.versao)} · ${esc(x.grupos.join(', '))} · ${esc(x.canais.join(' + '))} · ${Number(x.alcance).toLocaleString('pt-BR')} usuários</li>`).join('')}</ul></details>` : ''}</section>${ajuda}`;
}
function abrirHTML(cod) {
  const m = msgPorCod(cod); if (!m) { S.view = { t: 'grid' }; return gridHTML(); }
  const v = versaoAtual(m); const d = v.dados;
  return `${cabecalho(trilha('Abrir ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="pag-topo ab-topo"><div><h2>Mensagem ${cod} · ${esc(d.nome)}</h2><p>${STATUS_SELO(m.status)} <span class="sub-info">Versão ${v.versao} · ${esc(v.motivo)} por ${esc(v.por)} em ${esc(v.em)} · origem ${m.origem === 'MASSA' ? 'ENVIO EM MASSA' : esc(m.origem)}</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="grid-previa" data-cod="${cod}">👁️ Prévia</button><button class="btn contorno" data-act="nav-hist" data-cod="${cod}">🕘 Histórico</button><button class="btn azul" data-act="grid-editar" data-cod="${cod}">✏️ Editar (senha master)</button></div></div>
    <section class="card cad-box"><h3 class="g-tit">CADASTRO DA MENSAGEM</h3>${fichaCampos(cod, m, d)}</section>
    ${VARIAVEIS_ATIVAS || Object.keys(d.vars || {}).length ? `<section class="card cad-box"><h3 class="g-tit">VARIÁVEIS DA MENSAGEM ${cod}</h3>${varsLidasHTML(d)}</section>` : ''}
    ${m.status === 'EM APROVAÇÃO' && m.versoes.length > 1 ? `<div class="aviso">WhatsApp oficial: enquanto a Meta não aprova o texto novo, o aplicativo segue enviando a última versão aprovada (RM-15).</div>` : ''}
    ${m.origem === 'MASSA' ? envioSimuladoHTML(m) : simulacaoHTML(cod, m)}
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}

// ----- HISTÓRICO: versões, quem, quando, o que mudou; voltar para versão anterior -----
function histHTML(cod) {
  const m = msgPorCod(cod); if (!m) { S.view = { t: 'grid' }; return gridHTML(); }
  const atual = versaoAtual(m).versao;
  const itens = m.versoes.slice().reverse().map((v) => {
    const ant = m.versoes.find((x) => x.versao === v.versao - 1);
    const mud = oQueMudou(ant && ant.dados, v.dados);
    return `<div class="h-item ${v.versao === atual ? 'atual' : ''}">
      <div class="h-v">v${v.versao}${v.versao === atual ? '<small>ATUAL</small>' : ''}</div>
      <div class="h-txt"><b>${esc(v.motivo)}</b><span>por <b>${esc(v.por)}</b> em ${esc(v.em)}</span>
        <span class="h-mud">O que mudou: ${mud.map((x) => `<em>${esc(x)}</em>`).join(' ') || '<em>nada</em>'}</span>
        <details><summary>Ver mensagem desta versão</summary>${previaCartao(v.dados, cod)}</details></div>
      <div class="h-bts"><button class="btn contorno" data-act="hist-previa" data-cod="${cod}" data-v="${v.versao}">👁️ Prévia</button>
        ${v.versao !== atual ? `<button class="btn azul" data-act="hist-restaurar" data-cod="${cod}" data-v="${v.versao}">↺ Voltar para esta versão</button>` : ''}</div></div>`;
  }).join('');
  const ev = (m.eventos || []).slice().reverse().map((e) => `<li><b>${esc(e.em)}</b> · ${esc(e.por)} · ${esc(e.txt)}</li>`).join('');
  return `${cabecalho(trilha('Histórico ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="pag-topo"><div><h2>Histórico da mensagem ${cod} · ${esc(dadosAtuais(m).nome)}</h2><p>${STATUS_SELO(m.status)} <span class="sub-info">${m.versoes.length} versão(ões). Voltar para uma versão cria uma versão nova; nenhuma versão é apagada. O código ${cod} e a data de cadastro ${esc(m.data_cadastro)} nunca mudam.</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="nav-abrir" data-cod="${cod}">📂 Abrir</button></div></div>
    <section class="card cad-box"><h3 class="g-tit">VERSÕES</h3><div class="h-lista">${itens}</div></section>
    ${ev ? `<section class="card cad-box"><h3 class="g-tit">MUDANÇAS DE STATUS</h3><ul class="h-ev">${ev}</ul></section>` : ''}
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}

// ----- barra da demonstração -----
function demoBar() {
  return `<div class="aviso azulbox demo-bar"><b>PRÉVIA</b><span>Dados fictícios · grava só neste navegador · nada é enviado</span><button class="mini" data-act="demo-reset">Restaurar dados de exemplo</button></div>`;
}

// ----- render e navegação -----
function render() {
  // Entrada do módulo (js/8b-entrada.js): sem a senha master, só a tela de PIN é montada.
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
  // coluna de botões à direita, de cima para baixo: Notas (componente do Roberto ainda não recebido) → Testes → Mensagens padrão
  document.getElementById('app').innerHTML = `<div class="adm-site">${h}</div>` + demoBar() + (typeof testesHTML === 'function' ? testesHTML() : '') + padraoFabHTML();
  if (typeof testesInfo === 'function') testesInfo();
  if (S.view.t === 'form') formMontar();
}
function ir(view, depois) {
  const vai = () => { if (S.view.t === 'form') S.rasc = null; fecharModal(); if (depois) { depois(); return; } S.view = view; salvarTela(); render(); window.scrollTo(0, 0); };
  if (S.view.t === 'form' && formMudou()) {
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
    case 'nav-grid': ir({ t: 'grid' }); break;
    case 'nav-abrir': ir({ t: 'abrir', cod }); break;
    case 'nav-hist': ir({ t: 'hist', cod }); break;
    case 'grid-previa': abrirPreviaPop(cod); break;
    case 'hist-previa': abrirPreviaPop(cod, el.dataset.v); break;
    case 'grid-editar': pedirSenha({ acao: 'editar', cod }); break;
    case 'hist-restaurar': pedirSenha({ acao: 'restaurar', cod, versao: el.dataset.v }); break;
    case 'nova': ir(null, () => iniciarNova()); break;
    case 'massa': ir(null, () => iniciarMassa()); break;
    case 'importar': abrirImportar(); break;
    case 'pop-fechar': if (S.pop && S.pop.t === 'importar' && importarMudou()) { confirmarSairImport(); break; } fecharModal(); break;
    case 'demo-reset': modal('Restaurar dados de exemplo?', '<p class="mp">Apaga, <b>só neste navegador</b>, as mensagens e versões criadas nos testes e volta para as 5 mensagens de exemplo. Os testes do Armando (botão Testes) não são apagados.</p>', [{ n: 'Restaurar', cls: 'verm', fn: () => { setTimeout(restaurarDemonstracao, 0); } }]); break;
    case 'sim-ligar': { const m = msgPorCod(cod); Object.values(dadosAtuais(m).vars).forEach((v) => { v.ligacao = 'LIGADA'; }); m.eventos.push({ em: agoraTxt(), por: 'programador (simulação)', txt: 'Todas as variáveis foram LIGADAS.' }); if (m.status === 'AGUARDANDO LIGAÇÃO') mudarStatus(cod, 'RASCUNHO'); else gravarDB(); render(); toast('Variáveis LIGADAS (simulação).'); break; }
    case 'sim-ativar': { const m = msgPorCod(cod); if (Object.values(dadosAtuais(m).vars).some((v) => v.ligacao !== 'LIGADA')) { toast('RM-10: a mensagem só fica ATIVA quando todas as variáveis estão LIGADAS.'); break; }
      if (dadosAtuais(m).canais.includes('whatsapp')) { mudarStatus(cod, 'EM APROVAÇÃO', 'Enviada para aprovação da Meta (WhatsApp oficial).'); toast('WhatsApp oficial: a mensagem foi para EM APROVAÇÃO (simulação).'); } else { mudarStatus(cod, 'ATIVA'); toast('Mensagem ATIVA (simulação).'); } render(); break; }
    case 'sim-meta': mudarStatus(cod, 'ATIVA', 'Meta aprovou o texto (simulação). Status: EM APROVAÇÃO → ATIVA.'); render(); toast('Mensagem ATIVA (simulação).'); break;
    case 'sim-pausar': mudarStatus(cod, 'PAUSADA', 'Mensagem PAUSADA pela ADM (nunca apagada · RM-13).'); render(); toast('Mensagem PAUSADA. Ela não é apagada (RM-13).'); break;
    case 'sim-reativar': { const m = msgPorCod(cod); const falta = Object.values(dadosAtuais(m).vars).some((v) => v.ligacao !== 'LIGADA'); mudarStatus(cod, falta ? 'AGUARDANDO LIGAÇÃO' : 'ATIVA', 'Mensagem reativada pela ADM.'); render(); break; }
  }
});

// ----- chave de cada página, para os Testes do Armando (BT-12, BT-13, BT-14) -----
function paginaAtual() {
  if (typeof entradaBloqueada === 'function' && entradaBloqueada()) return ['entrada-senha-master', 'Entrada · Senha master'];
  const p = S.pop && S.pop.t;
  if (p === 'previa') return ['pop-previa', 'Pop-up · Prévia da mensagem'];
  if (p === 'visualizar') return ['pop-visualizar', 'Pop-up · Visualizar mensagem (cadastro)'];
  if (p === 'padrao') return S.pop.aba === 'pdf' ? ['pop-mensagem-padrao-pdf', 'Pop-up · Mensagens padrão · PDF completo v5'] : ['pop-mensagem-padrao', 'Pop-up · Mensagens padrão'];
  if (p === 'senha') return ['pop-senha-master', 'Pop-up · Senha master'];
  if (p === 'importar') return ['pop-importar', 'Pop-up · Importar mensagem'];
  if (p === 'massa-confirma') return ['pop-enviar-todos-confirmar', 'Pop-up · Enviar para todos · Confirmação'];
  const v = S.view;
  if (v.t === 'abrir') return ['msg-abrir', 'Botão 1 · Abrir mensagem'];
  if (v.t === 'hist') return ['msg-historico', 'Botão 1 · Histórico'];
  if (v.t === 'form' && S.rasc) {
    if (S.rasc.modo === 'massa') return ['msg-massa', 'Botão 1 · Enviar para todos'];
    if (S.rasc.tela === 'termos') { const m = S.rasc.modo === 'nova' ? 'nova' : 'editar'; return ['msg-' + m + '-termos', 'Botão 1 · ' + (m === 'nova' ? 'Nova' : 'Editar') + ' mensagem · Escolher termo']; }
    const modo = S.rasc.modo === 'nova' ? 'nova' : S.rasc.modo === 'restaurar' ? 'restaurar' : 'editar';
    const passo = S.rasc.passo || 'cadastro';
    const nomeModo = { nova: 'Nova mensagem', editar: 'Editar mensagem', restaurar: 'Voltar versão' }[modo];
    const nomePasso = { cadastro: 'Cadastro', variaveis: 'Variáveis', previa: 'Prévia antes de salvar' }[passo];
    return ['msg-' + modo + '-' + passo, 'Botão 1 · ' + nomeModo + ' · ' + nomePasso];
  }
  return ['msg-grid', 'Botão 1 · Grid de mensagens'];
}
function irParaPagina(k) {
  fecharModal(); S.rasc = null;
  const cod = msgPorCod('0003') ? '0003' : codigos()[0];
  if (k === 'msg-abrir') S.view = { t: 'abrir', cod };
  else if (k === 'msg-historico') S.view = { t: 'hist', cod };
  else if (k === 'msg-massa-confirmar' || k === 'pop-enviar-todos-confirmar') { // confirmação com dados fictícios de exemplo
    S.view = { t: 'grid' }; iniciarMassa(); Object.assign(S.rasc.dados, { nome: 'Plantão de fim de ano', conteudo: ['Olá!', 'O plantão de fim de ano começa dia 20/12.', 'Confira a escala na sua área de trabalho.'].join('\n'), grupos: ['corretores'], canais: ['whatsapp', 'email'] });
    salvarTela(); render(); confirmarEnvioMassa(); return; }
  else if (k.startsWith('msg-massa')) { S.view = { t: 'grid' }; iniciarMassa(); return; }
  else if (k.startsWith('msg-nova')) { S.view = { t: 'grid' }; iniciarNova(); if (k === 'msg-nova-termos') { S.rasc.dados.termo = { sim: true, id: '' }; S.rasc.tela = 'termos'; S.rasc.termoSel = ''; salvarTela(); render(); } return; }
  else if (k.startsWith('msg-editar') || k.startsWith('msg-restaurar') || k === 'pop-senha-master') { S.view = { t: 'grid' }; salvarTela(); render(); pedirSenha({ acao: 'editar', cod }); return; }
  else if (k === 'pop-visualizar') { S.view = { t: 'grid' }; iniciarNova(); S.rasc.dados.nome = MENSAGEM_PADRAO.dados.nome; S.rasc.dados.conteudo = MENSAGEM_PADRAO.dados.conteudo; salvarTela(); render(); abrirVisualizar(); return; }
  else if (k.startsWith('pop-mensagem-padrao')) { S.view = { t: 'grid' }; salvarTela(); render(); abrirMensagemPadrao(k.endsWith('-pdf') ? 'pdf' : ''); return; }
  else if (k === 'pop-previa') { S.view = { t: 'grid' }; salvarTela(); render(); abrirPreviaPop(cod); return; }
  else if (k === 'pop-importar') { S.view = { t: 'grid' }; salvarTela(); render(); abrirImportar(); return; }
  else S.view = { t: 'grid' };
  salvarTela();
}
