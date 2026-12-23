// ===== CADASTRO DA MENSAGEM: nova, editar e voltar versão (PDF v8 p. 4–7 · RM-07 a RM-12) =====
// Passos: 1 Cadastro → 2 Variáveis → 3 Prévia antes de salvar. O rascunho é salvo a cada campo (neste navegador).
// Nesta rodada (VARIAVEIS_ATIVAS = false): 1 Cadastro → 2 Prévia e salvar. Corpo sempre em negrito e azul-escuro (padrão Love Sale).
const dadosVazios = () => ({ modulo: '', nome: '', feito_por: ADM_NOME, destinatarios: [], conteudo: '', canais: [], termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {}, obs: '' });
function novoRasc(modo, extra) { const r = { modo, passo: 'cadastro', origem: 'CADASTRADA', novas: [], erros: {}, erro: '', salvoEm: '', ...extra }; r.inicial = JSON.stringify(r.dados); return r; }
function iniciarNova(dados, origem) {
  S.rasc = novoRasc('nova', { dados: dados || dadosVazios(), origem: origem || 'CADASTRADA' });
  if (dados) S.rasc.inicial = JSON.stringify(dadosVazios()); // texto importado conta como alteração
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
function iniciarEdicao(cod) {
  const m = msgPorCod(cod); if (!m) return;
  if (m.origem === 'MASSA') { iniciarMassa(cod); return; } // rascunho de envio em massa: reabre o formulário de envio
  S.rasc = novoRasc('editar', { cod, dados: copia(dadosAtuais(m)), antes: copia(dadosAtuais(m)), versaoAntes: versaoAtual(m).versao, origem: m.origem });
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
function iniciarRestaurar(cod, versao) {
  const m = msgPorCod(cod); if (!m) return; const v = m.versoes.find((x) => String(x.versao) === String(versao)); if (!v) return;
  const atual = dadosAtuais(m); const dados = copia(v.dados);
  // a ligação feita pelo programador continua valendo para a mesma variável com a mesma origem
  Object.entries(dados.vars).forEach(([n, x]) => { const a = atual.vars[n]; if (a && a.origem === x.origem && a.ligacao === 'LIGADA') x.ligacao = 'LIGADA'; });
  S.rasc = novoRasc('restaurar', { cod, dados, antes: copia(atual), versaoAntes: versaoAtual(m).versao, versaoRest: v.versao, origem: m.origem });
  S.rasc.passo = 'previa';
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
// ---------- ENVIAR PARA TODOS (envio em massa) · mesmo formulário: título, conteúdo e Visualizar mensagem ----------
// Passos: 1 Mensagem e destinatários → 2 Confirmar e simular envio. Nada é salvo no grid e nada é disparado.
const dadosMassa = () => ({ nome: '', conteudo: '', feito_por: ADM_NOME, grupos: [], canais: [] });
// cod = rascunho já salvo no grid (Editar reabre aqui, com os dados preenchidos)
function iniciarMassa(cod) {
  const m = cod ? msgPorCod(cod) : null;
  const dados = m ? (({ nome, conteudo, feito_por, grupos, canais }) => copia({ nome, conteudo, feito_por, grupos: grupos || [], canais }))(dadosAtuais(m)) : dadosMassa();
  S.rasc = novoRasc('massa', { dados, origem: 'MASSA', cod: m ? m.cod : '' });
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
const ehMassa = () => !!(S.rasc && S.rasc.modo === 'massa');
const grupoDe = (k) => GRUPOS_MASSA.find((x) => x.k === k);
// tipos de usuário abrangidos pelos grupos marcados, na ordem da tabela
function tiposDosGrupos(g) { const s = new Set(); (g || []).forEach((k) => { const x = grupoDe(k); if (x) x.inclui.forEach((t) => s.add(t)); }); return DESTINATARIOS.filter((t) => s.has(t)); }
const alcanceFicticio = (g) => tiposDosGrupos(g).reduce((n, t) => n + (USUARIOS_FICTICIOS[t] || 0), 0);
const nomesGrupos = (g) => (g || []).map((k) => (grupoDe(k) || { n: k }).n);
// por quem um grupo já está abrangido ("Todos os usuários" abrange todos; "Todos os corretores" abrange os dois tipos de corretor)
function abrangidoPor(k, g) {
  if (g.includes(k)) return '';
  if (g.includes('todos')) return 'Todos os usuários';
  const amplo = GRUPOS_MASSA.find((x) => x.amplo && x.k !== k && g.includes(x.k) && grupoDe(k).inclui.every((t) => x.inclui.includes(t)));
  return amplo ? amplo.n : '';
}
// Rascunho de envio em massa (salvo no grid ou em andamento) com grupo que saiu das opções (Cliente, 15/12/2026): o grupo é
// desmarcado no formulário e o campo pede outro grupo. A linha salva no grid só muda se a ADM salvar ou enviar de novo.
function limparGruposFora() {
  const r = S.rasc; const fora = (r.dados.grupos || []).filter((k) => GRUPOS_FORA.includes(k)); if (!fora.length) return;
  r.dados.grupos = r.dados.grupos.filter((k) => !GRUPOS_FORA.includes(k));
  r.erros.grupos = `O grupo ${nomesGrupos(fora).join(', ')} saiu das opções do Enviar para todos e foi desmarcado. ${r.dados.grupos.length ? 'Confira os grupos que ficaram ou escolha outro.' : 'Escolha outro grupo.'}`;
  salvarTela(); setTimeout(() => toast(r.erros.grupos), 0);
}
function campoGruposHTML() {
  const d = S.rasc.dados; const g = d.grupos;
  const item = (x) => { const por = abrangidoPor(x.k, g); const on = g.includes(x.k) || !!por;
    const sub = x.k === 'todos' ? 'abrange todos os grupos abaixo' : x.amplo ? x.inclui.join(' + ') : '';
    return `<button class="chip opc gm ${on ? 'on' : ''} ${por ? 'incl' : ''}" data-act="grupo" data-v="${esc(x.k)}" role="checkbox" aria-checked="${on}" ${por ? 'aria-disabled="true"' : ''}><span>${esc(x.n)}${sub ? `<small>${esc(sub)}</small>` : ''}${por ? `<small class="gm-por">já incluído em ${esc(por)}</small>` : ''}</span></button>`; };
  const tipos = tiposDosGrupos(g);
  return `<div class="campo f-campo ${S.rasc.erros.grupos ? 'tem-erro' : ''}" id="campo-grupos"><div class="rot f-rot" id="rot-grupos">3. Para quais grupos? <span class="ast">*</span> <span class="f-rot-extra">(marque pelo menos um · pode combinar grupos)</span></div>
    <div class="gm-sub">Grupos gerais</div><div class="chips opc-l" role="group" aria-labelledby="rot-grupos">${GRUPOS_MASSA.filter((x) => x.amplo && !x.fora).map(item).join('')}</div>
    ${g.includes('todos') ? '<div class="aviso azulbox gm-aviso" role="status"><b>Todos os usuários</b> já abrange todos os demais grupos: ADM interna, corretores, líderes, compradores, vendedores, locatários, fiadores, investidores e parceiros. Clientes não entram neste envio. Não é preciso marcar outro grupo.</div>' : ''}
    <div class="gm-sub">Grupos específicos · tabela de tipos de usuário</div><div class="chips opc-l" role="group" aria-label="Grupos específicos">${GRUPOS_MASSA.filter((x) => !x.amplo && !x.fora).map(item).join('')}</div>
    <div class="det f-ajuda" id="gm-alcance">${tipos.length ? `Vai para ${tipos.length} tipo(s) de usuário: ${esc(tipos.join(', '))} · cerca de ${alcanceFicticio(g).toLocaleString('pt-BR')} usuários (número fictício).` : 'Nenhum grupo marcado ainda.'}</div>${erroDe('grupos')}</div>`;
}
function campoCanaisMassaHTML() {
  const d = S.rasc.dados;
  return `<div class="campo f-campo ${S.rasc.erros.canais ? 'tem-erro' : ''}" id="campo-canais"><div class="rot f-rot" id="rot-canais">4. Enviar por <span class="ast">*</span> <span class="f-rot-extra">(marque pelo menos um · pode combinar canais)</span></div>
    <div class="chips opc-l" role="group" aria-labelledby="rot-canais">${Object.keys(CANAIS_MASSA).map((k) => `<button class="chip opc ${d.canais.includes(k) ? 'on' : ''}" data-act="canal" data-v="${k}" role="checkbox" aria-checked="${d.canais.includes(k)}">${esc(CANAIS_MASSA[k])}</button>`).join('')}</div>
    <div class="det f-ajuda">Nenhum canal vem marcado. Nesta prévia o envio é só simulado: nada é disparado.</div>${erroDe('canais')}</div>`;
}
function massaHTML() {
  limparGruposFora();
  const r = S.rasc; const d = r.dados; const temTexto = !!String(d.conteudo || '').trim();
  return `<div class="f-head"><h2>Enviar para todos${r.cod ? ` · rascunho ${esc(r.cod)}` : ''}</h2><p>Escreva o aviso e escolha os grupos e os canais. A mensagem sai inteira em negrito e azul-escuro, no padrão Love Sale.</p>
    <div class="aviso azulbox">Prévia: envio simulado com dados fictícios. Nenhum WhatsApp, e-mail ou aviso é disparado. Ao confirmar, a mensagem fica no grid com o status ENVIO SIMULADO.</div></div>
  <div class="f-form">
    <div class="campo f-campo ${r.erros.nome ? 'tem-erro' : ''}"><div class="rot f-rot">1. Título da mensagem <span class="ast">*</span></div><input class="inp ${d.nome ? 'ok' : 'vazio'}" data-f="nome" maxlength="40" placeholder="ex.: Plantão de fim de ano" value="${esc(d.nome)}" autocomplete="off" aria-label="Título da mensagem">
      <div class="det f-ajuda">Aparece em destaque na mensagem. Feito por ${esc(d.feito_por)}.</div>${erroDe('nome')}</div>
    <div class="campo f-campo ${r.erros.conteudo ? 'tem-erro' : ''}"><div class="rot f-rot">2. Qual o conteúdo? <span class="ast">*</span></div>
      <div class="ed-barra"><button type="button" id="bt-visualizar" class="btn contorno ed-vis" data-act="f-visualizar" ${temTexto ? '' : 'disabled'} aria-describedby="vis-ajuda">👁️ Visualizar mensagem</button><span id="vis-ajuda">${temTexto ? 'Abre a mensagem pronta, no padrão Love Sale. Não salva nem envia.' : 'Escreva ou cole o conteúdo para visualizar a mensagem pronta.'}</span></div>
      <div id="ed-conteudo" class="ed-txt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Conteúdo da mensagem" spellcheck="true"></div>
      <div class="det f-ajuda">Escreva aqui ou cole um texto pronto. Parágrafos e quebras de linha são mantidos. A 1ª linha aparece em destaque ao lado do logo. Pode usar colchetes [ ] normalmente.</div>${erroDe('conteudo')}</div>
    ${campoGruposHTML()}${campoCanaisMassaHTML()}
    ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
    <div class="f-pe"><span id="rasc-salvo" class="salvo">${r.salvoEm ? '✓ Rascunho salvo neste navegador às ' + esc(r.salvoEm) : 'O rascunho é salvo a cada campo, neste navegador.'}</span></div>
    <div class="f-bts gm-bts"><button class="btn contorno gm-rasc" data-act="f-rascunho">💾 Salvar rascunho</button><button class="btn grande azul" id="bt-enviar-todos" data-act="f-enviar-todos">📣 Enviar para todos</button></div>
    <div class="det f-ajuda">Enviar para todos pede uma confirmação antes de simular o envio. Salvar rascunho guarda a mensagem no grid como RASCUNHO, com a indicação "Envio em massa", sem enviar. Para continuar depois, use Editar no grid.</div>
  </div>`;
}
const dadosVisMassa = (d) => ({ modulo: 'Envio em massa', nome: d.nome, conteudo: d.conteudo, grupos: d.grupos, destinatarios: nomesGrupos(d.grupos), canais: d.canais, termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {} });
function validarMassa() {
  const d = S.rasc.dados; const e = {};
  if (!d.nome.trim()) e.nome = 'Escreva o título da mensagem.';
  if (!d.conteudo.trim()) e.conteudo = 'Escreva o conteúdo da mensagem.';
  if (!d.grupos.length) e.grupos = 'Escolha pelo menos um grupo de usuários.';
  else if (d.grupos.some((k) => GRUPOS_FORA.includes(k))) e.grupos = 'O grupo Cliente saiu das opções do Enviar para todos. Escolha outro grupo.';
  if (!d.canais.length) e.canais = 'Marque pelo menos um canal: WhatsApp, E-mail ou Área de trabalho.';
  return e;
}
// Salvar rascunho: grava no grid (status RASCUNHO, origem MASSA = "Envio em massa"). Editar o mesmo rascunho grava
// uma versão nova da MESMA linha (mesmo código), nunca uma linha nova. Não envia nada.
function dadosGridMassa(d) {
  return { modulo: 'Envio em massa', nome: d.nome.trim(), feito_por: d.feito_por || ADM_NOME, destinatarios: nomesGrupos(d.grupos), conteudo: d.conteudo,
    canais: Object.keys(CANAIS).filter((k) => d.canais.includes(k)), termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {}, obs: 'Rascunho de envio em massa (Enviar para todos).', grupos: d.grupos.slice() };
}
function salvarRascunhoMassa() {
  const r = S.rasc; const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
  const d = r.dados; r.erro = '';
  if (!d.nome.trim()) { r.erros = { nome: 'Escreva o título para salvar o rascunho.' }; r.passo = 'cadastro'; r.erro = 'O rascunho precisa de um título para aparecer no grid.'; salvarTela(); render(); const c = document.querySelector('.tem-erro'); if (c) c.scrollIntoView({ block: 'center' }); return; }
  const dados = dadosGridMassa(d);
  const atual = r.cod ? msgPorCod(r.cod) : null;
  if (atual && !oQueMudou(dadosAtuais(atual), dados).length) { S.rasc = null; S.destaque = atual.cod; S.view = { t: 'grid' }; salvarTela(); render(); window.scrollTo(0, 0); toast(`Rascunho ${atual.cod}: nada mudou desde o último salvamento.`); return; }
  const m = atual ? gravarMensagem({ cod: atual.cod, dados, motivo: 'Rascunho de envio em massa alterado' }) : gravarMensagem({ dados, origem: 'MASSA' });
  if (!m) return;
  if (m.status === 'ENVIO SIMULADO') { m.status = 'RASCUNHO'; m.eventos.push({ em: agoraTxt(), por: ADM_NOME, txt: 'Alterado depois da simulação e salvo como rascunho. Status: ENVIO SIMULADO → RASCUNHO. A simulação anterior continua registrada.' }); }
  if (!atual) m.versoes[0].motivo = 'Rascunho de envio em massa'; gravarDB();
  S.rasc = null; S.destaque = m.cod; S.view = { t: 'grid' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`Rascunho ${m.cod} salvo ✓ · status RASCUNHO · Envio em massa. Nada foi enviado.`);
}
// ---------- Enviar para todos: UMA confirmação (pedido do Armando) ----------
// Com título, conteúdo, grupo e canal: abre o pop-up "Tem certeza que a mensagem em massa está correta e deseja enviar?",
// com o resumo da mensagem, dos grupos e dos canais. "Sim, enviar" conclui a simulação na hora; "Cancelar" (botão, ✕ ou Esc)
// volta ao formulário preenchido, sem registrar nada. O fundo escuro não fecha: um 2º clique rápido no botão que abriu
// a confirmação caía no fundo e fechava o pop-up sem enviar (bug encontrado ao reproduzir o relato do Armando).
// Mensagem nova: cria a linha. Rascunho já salvo (r.cod): atualiza a MESMA linha (versão nova só se o texto/dados mudaram).
function voltarComErros() {
  const r = S.rasc; r.passo = 'cadastro'; r.erro = 'Corrija os campos marcados em vermelho.'; salvarTela(); render();
  const c = document.querySelector('.tem-erro'); if (c) c.scrollIntoView({ block: 'center' });
}
const FRASE_MASSA = 'Tem certeza que a mensagem em massa está correta e deseja enviar?';
function confirmarEnvioMassa() {
  const r = S.rasc; if (!r || !ehMassa()) return; const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
  r.erros = validarMassa(); if (Object.keys(r.erros).length) { voltarComErros(); return; }
  r.erro = ''; const d = r.dados; const tipos = tiposDosGrupos(d.grupos);
  S.pop = { t: 'massa-confirma' }; S._enviando = false;
  // 14/12/2026 (reunião): a faixa amarela "ENVIO SIMULADO" saiu desta confirmação. O envio da prévia continua simulado
  // (simularEnvio: nada é disparado; o grid e o Histórico registram ENVIO SIMULADO).
  popup(`<div class="mcaixa pop-caixa larga gm-conf" role="alertdialog" aria-modal="true" aria-labelledby="gm-conf-t">
    <div class="mhead pop-top"><div><small>ENVIAR PARA TODOS · CONFIRMAÇÃO</small><b id="gm-conf-t">${esc(FRASE_MASSA)}</b></div><button class="x" data-act="massa-cancelar" aria-label="Cancelar e voltar ao formulário">✕</button></div>
    <div class="mcorpo pop-corpo">
      <div class="gm-resumo">
        <div><small>MENSAGEM</small><b class="gm-msg">${esc(d.nome.trim())}</b>${r.cod ? `<span class="gm-tipos">Rascunho ${esc(r.cod)}: atualiza a mesma linha do grid</span>` : '<span class="gm-tipos">Mensagem nova: entra no grid</span>'}</div>
        <div><small>GRUPOS</small><div class="chips-l">${nomesGrupos(d.grupos).map((n) => `<span class="tag dest-chip">${esc(n)}</span>`).join('')}</div><span class="gm-tipos">Abrange: ${esc(tipos.join(', '))} · cerca de ${alcanceFicticio(d.grupos).toLocaleString('pt-BR')} usuários (fictício)</span></div>
        <div><small>CANAIS</small><div class="chips-l">${d.canais.map((k) => `<span class="tag dest-chip">${esc(CANAIS_MASSA[k])}</span>`).join('')}</div></div></div>
      ${previaCartao(dadosVisMassa(d), r.cod || 'ENVIO')}</div>
    <div class="mpe pop-pe"><button class="btn contorno" data-act="massa-cancelar">Cancelar</button><button class="btn azul" id="bt-sim-enviar" data-act="massa-sim">Sim, enviar</button></div></div>`, 'pop-gm');
  const fundo = document.querySelector('#modal .mfundo'); if (fundo) fundo.removeAttribute('data-act');
  setTimeout(() => { const b = document.getElementById('bt-sim-enviar'); if (b) b.focus(); }, 0);
}
function cancelarEnvioMassa() {
  if (!S.pop || S.pop.t !== 'massa-confirma') return; fecharModal();
  setTimeout(() => { const b = document.getElementById('bt-enviar-todos'); if (b) b.focus({ preventScroll: true }); }, 0);
}
// "Sim, enviar": trava na hora (clique duplo registra uma só simulação) e ignora cliques por um instante,
// para o 2º clique não cair no grid que aparece por baixo.
function simEnviarMassa() {
  if (S._enviando || !S.pop || S.pop.t !== 'massa-confirma') return;
  S._enviando = true; S._travaCliqueAte = Date.now() + 700;
  const b = document.getElementById('bt-sim-enviar'); if (b) { b.disabled = true; b.textContent = 'Enviando (simulação)…'; }
  fecharModal(); simularEnvio(); S._enviando = false;
}
document.addEventListener('click', (ev) => { if (S._travaCliqueAte && Date.now() < S._travaCliqueAte) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
document.addEventListener('dblclick', (ev) => { if (S._travaCliqueAte && Date.now() < S._travaCliqueAte) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'massa-sim') simEnviarMassa();
  else if (el.dataset.act === 'massa-cancelar') cancelarEnvioMassa();
});
function simularEnvio() {
  const r = S.rasc; if (!r || !ehMassa()) return;
  r.erros = validarMassa(); if (Object.keys(r.erros).length) { voltarComErros(); return; }
  const d = r.dados; const dados = dadosGridMassa(d);
  const atual = r.cod ? msgPorCod(r.cod) : null;
  let m = atual;
  if (!atual) { m = gravarMensagem({ dados, origem: 'MASSA' }); if (!m) return; m.versoes[0].motivo = 'Envio em massa (simulado)'; }
  else if (oQueMudou(dadosAtuais(atual), dados).length) { m = gravarMensagem({ cod: atual.cod, dados, motivo: 'Envio em massa alterado e simulado' }); if (!m) return; }
  const em = agoraTxt();
  m.simulacao = { em, por: ADM_NOME, versao: versaoAtual(m).versao, grupos: nomesGrupos(d.grupos), tipos: tiposDosGrupos(d.grupos), canais: d.canais.map((k) => CANAIS_MASSA[k]), alcance: alcanceFicticio(d.grupos) };
  m.simulacoes = [...(m.simulacoes || []), m.simulacao];
  const antes = m.status; m.status = 'ENVIO SIMULADO';
  m.eventos.push({ em, por: ADM_NOME + ' (simulação)', txt: `Envio simulado para ${m.simulacao.grupos.join(', ')} por ${m.simulacao.canais.join(' + ')} · alcance fictício ${m.simulacao.alcance.toLocaleString('pt-BR')} usuários. Nada foi disparado.${antes !== m.status ? ` Status: ${antes} → ENVIO SIMULADO.` : ''}` });
  gravarDB();
  S.rasc = null; S.destaque = m.cod; S.view = { t: 'grid' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`ENVIO SIMULADO ✓ · mensagem ${m.cod} registrada no grid e no Histórico. Nada foi disparado (prévia).`);
}

const formMudou = () => !!(S.rasc && S.rasc.modo !== 'restaurar' && JSON.stringify(S.rasc.dados) !== S.rasc.inicial);
const conhecida = (n) => varConhecida(n) || !!(S.rasc && S.rasc.novas.includes(n));
const codDoRasc = () => (S.rasc.modo === 'massa' ? 'ENVIO' : S.rasc.cod ? S.rasc.cod : proximoCodigo());
function autoSalvar() { S.rasc.salvoEm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); salvarTela(); const el = document.getElementById('rasc-salvo'); if (el) el.textContent = '✓ Rascunho salvo neste navegador às ' + S.rasc.salvoEm; }

// ---------- HTML ----------
function passosHTML() {
  const p = S.rasc.passo; const ordem = VARIAVEIS_ATIVAS && S.rasc.modo !== 'massa' ? ['cadastro', 'variaveis', 'previa'] : ['cadastro', 'previa'];
  const nomes = S.rasc.modo === 'massa' ? { cadastro: '1 · Mensagem, grupos e canais', previa: '2 · Confirmar e simular envio' } : { cadastro: '1 · Cadastro', variaveis: '2 · Variáveis', previa: (VARIAVEIS_ATIVAS ? '3' : '2') + ' · Prévia e salvar' };
  if (S.rasc.modo === 'restaurar' || S.rasc.modo === 'massa') return '';
  return `<ol class="passos-f">${ordem.map((k, i) => `<li class="${k === p ? 'on' : ordem.indexOf(p) > i ? 'ok' : ''}">${nomes[k]}</li>`).join('')}</ol>`;
}
function erroDe(c) { const e = S.rasc.erros[c]; return e ? `<div class="erro">${esc(e)}</div>` : ''; }
// Campo 4: todos os tipos visíveis, marcados como caixas (seleção múltipla). 1ª linha: os 4 principais (DEST_PRINCIPAIS);
// abaixo, os demais (DEST_DEMAIS), que quebram de linha quando a tela é estreita. Mesma ordem no cadastro e na edição.
// Tipo gravado numa mensagem antiga e que não está mais na tabela continua marcado no fim, para não se perder.
function campoDestHTML() {
  const d = S.rasc.dados; const sel = d.destinatarios;
  const extras = sel.filter((x) => !DESTINATARIOS.includes(x));
  // Tipo fora do seletor só aparece se a mensagem aberta já o tinha: fica no lugar dele e pode ser desmarcado e marcado de novo.
  if (!S.rasc._destAntigos) S.rasc._destAntigos = sel.filter((x) => DEST_FORA_DO_SELETOR.includes(x));
  const visivel = (x) => !DEST_FORA_DO_SELETOR.includes(x) || sel.includes(x) || S.rasc._destAntigos.includes(x);
  const item = (x) => { const on = sel.includes(x); return `<button class="chip opc dest-opc ${on ? 'on' : ''}" data-act="dest" data-v="${esc(x)}" role="checkbox" aria-checked="${on}"><span>${esc(x)}</span></button>`; };
  return `<div class="campo f-campo ${S.rasc.erros.destinatarios ? 'tem-erro' : ''}" id="campo-dest"><div class="rot f-rot" id="rot-dest">4. Quem recebe a mensagem? <span class="ast">*</span> <span class="f-rot-extra">(marque um ou mais)</span></div>
    <div class="dest-grade" role="group" aria-labelledby="rot-dest">
      <div class="chips opc-l dest-linha dest-principais">${DEST_PRINCIPAIS.filter(visivel).map(item).join('')}</div>
      <div class="chips opc-l dest-linha dest-demais">${[...DEST_DEMAIS.filter(visivel), ...extras].map(item).join('')}</div></div>
    <div class="det f-ajuda" id="dest-resumo">${sel.length ? `${sel.length} marcado(s): ${esc(sel.join(', '))}` : 'Nenhum tipo marcado ainda.'}</div>
    ${erroDe('destinatarios')}</div>`;
}
function campoCanaisHTML() {
  if (ehMassa()) return campoCanaisMassaHTML();
  const d = S.rasc.dados;
  return `<div class="campo f-campo ${S.rasc.erros.canais ? 'tem-erro' : ''}" id="campo-canais"><div class="rot f-rot" id="rot-canais">6. Enviar por <span class="ast">*</span> <span class="f-rot-extra">(marque pelo menos uma opção · pode marcar mais de uma)</span></div>
    <div class="chips opc-l" role="group" aria-labelledby="rot-canais">${Object.keys(CANAIS).map((k) => `<button class="chip opc ${d.canais.includes(k) ? 'on' : ''}" data-act="canal" data-v="${k}" role="checkbox" aria-checked="${d.canais.includes(k)}">${esc(CANAIS_ROTULO[k] || CANAIS[k])}</button>`).join('')}</div>
    ${d.canais.includes('whatsapp') ? '<div class="det f-ajuda">WhatsApp oficial: texto novo ou alterado passa pela aprovação da Meta antes de ser usado (RM-15).</div>' : ''}
    ${d.canais.includes('area') ? '<div class="det f-ajuda">Área de trabalho: a mensagem aparece na área de trabalho de cada destinatário escolhido no campo 4. Nesta prévia nada é enviado.</div>' : ''}${erroDe('canais')}</div>`;
}
function campoSimNaoHTML(k) {
  const d = S.rasc.dados; const o = d[k]; const tab = k === 'termo' ? TERMOS : CONTRATOS;
  const rot = k === 'termo' ? '7. Link do termo de aceitação?' : '8. Link para abrir contrato de assinatura digital?';
  const ajuda = k === 'termo' ? 'Sim = a mensagem leva o link do termo e o botão LI E ACEITO O TERMO. Nesta prévia nenhum aceite é coletado.' : 'Sim = a mensagem leva o link para abrir o contrato de assinatura digital. Nesta prévia nenhum contrato é aberto nem assinado.';
  return `<div class="campo f-campo ${S.rasc.erros[k] ? 'tem-erro' : ''}" id="campo-${k}"><div class="rot f-rot">${rot} <span class="ast">*</span></div>
    <div class="chips opc-l"><button class="chip opc ${o.sim ? 'on' : ''}" data-act="simnao" data-k="${k}" data-v="1" role="radio" aria-checked="${o.sim}">Sim</button><button class="chip opc ${!o.sim ? 'on' : ''}" data-act="simnao" data-k="${k}" data-v="0" role="radio" aria-checked="${!o.sim}">Não</button>
    ${o.sim && k === 'contrato' ? `<select class="inp ok f-sel" data-f="${k}_id" aria-label="Contrato"><option value="">Escolha na tabela de contratos…</option>${Object.entries(tab).map(([id, n]) => `<option value="${id}" ${o.id === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>
    ${o.sim && k === 'termo' ? `<div class="tm-vinc ${o.id ? 'ok' : ''}">${o.id ? `<span>📄 Termo vinculado: <b>${esc(TERMOS[o.id] || o.id)}</b> <small>${esc(termoCanon(o.id))}</small></span>` : '<span>Nenhum termo vinculado ainda.</span>'}<button class="btn ${o.id ? 'contorno' : 'azul'}" data-act="termo-escolher">${o.id ? 'Trocar termo' : 'Escolher termo no Módulo de Termos'}</button></div>` : ''}
    <div class="det f-ajuda">${ajuda}</div>${erroDe(k)}</div>`;
}
function varsUsadasHTML() {
  const usadas = varsDoTexto(S.rasc.dados.conteudo);
  const ruins = usadas.filter((n) => !conhecida(n));
  return `<div class="vars-l" id="vars-usadas"><b>Variáveis:</b>${usadas.map((n) => `<button class="mini var-bt ${conhecida(n) ? '' : 'bad'}" data-act="var-por" data-v="${esc(n)}" title="Inserir de novo onde está o cursor">[${esc(n)}]</button>`).join('')}<button class="mini var-bt mais" data-act="var-lista" aria-expanded="${!!S._lista}">+ inserir</button>${ruins.length ? `<div class="errbox var-aviso" role="alert">⚠ Variável desconhecida: <b>[${ruins.map(esc).join('], [')}]</b>. Clique no × dela no texto e insira a certa em <b>+ inserir</b>, ou cadastre como nova. O resto do texto fica como está.</div>` : ''}</div>
    ${S._lista ? listaVarsHTML() : ''}`;
}
function listaVarsHTML() {
  const f = (S._filtro || '').toLowerCase();
  const nomes = [...todasVariaveis(), ...S.rasc.novas.filter((n) => !varConhecida(n))].filter((n) => !f || n.includes(f) || varPadrao(n).exemplo.toLowerCase().includes(f));
  return `<div class="card var-lista" id="var-lista"><div class="vl-top"><input class="inp ok" id="var-filtro" placeholder="Procurar variável…" value="${esc(S._filtro || '')}" autocomplete="off"><button class="x" data-act="var-lista" aria-label="Fechar lista">✕</button></div>
    <div class="vl-itens">${nomes.map((n) => { const v = varPadrao(n); return `<button data-act="var-por" data-v="${esc(n)}"><b>[${esc(n)}]</b><span>${esc(v.origem)}${v.exemplo ? ' · ex.: ' + esc(v.exemplo) : ''}</span>${VARIAVEIS_SISTEMA[n] ? '' : '<em>nova</em>'}</button>`; }).join('') || '<p class="ct-mini">Nenhuma variável encontrada.</p>'}</div>
    <div class="vl-nova"><span>Não achou? Cadastre uma variável nova (vai para o Cadastro das variáveis, como A LIGAR):</span><div><input class="inp ok" id="var-nova" placeholder="ex.: nome_fotografo" maxlength="40" autocomplete="off"><button class="btn contorno" data-act="var-cadastrar">Cadastrar e inserir</button></div></div></div>`;
}
function cadastroHTML() {
  if (ehMassa()) return massaHTML();
  const r = S.rasc; const d = r.dados; const cod = codDoRasc();
  const titulo = r.modo === 'nova' ? (r.origem === 'IMPORTADA' ? 'Nova mensagem · texto importado' : 'Nova mensagem') : `Editar mensagem ${cod}`;
  const temTexto = !!String(d.conteudo || '').trim();
  return `<div class="f-head"><h2>${titulo}</h2><p>${VARIAVEIS_ATIVAS ? 'Escreva o texto e use as variáveis travadas em azul.' : 'Escreva ou cole o texto: a mensagem sai inteira em negrito e azul-escuro, no padrão Love Sale.'} O código é gerado pelo sistema.</p>${r.origem === 'IMPORTADA' && r.modo === 'nova' ? `<div class="aviso azulbox">Texto importado: confira os campos${VARIAVEIS_ATIVAS ? ', as variáveis' : ''} e a prévia. Ao salvar, a mensagem fica como RASCUNHO com origem IMPORTADA (RM-14).</div>` : ''}</div>
  <div class="f-form">
    <div class="campo f-campo"><div class="rot f-rot">1. Código da mensagem</div><input class="inp inp-trava f-cod" value="${cod} · ${r.modo === 'nova' ? 'gerado automaticamente' : 'não pode ser alterado'}" disabled aria-label="Código da mensagem"></div>
    <div class="campo f-campo ${r.erros.modulo || r.erros.nome ? 'tem-erro' : ''}"><div class="rot f-rot">2. Módulo e título da mensagem <span class="ast">*</span></div>
      <div class="f-dupla"><label class="f-sub">Módulo<select class="inp ${d.modulo ? 'ok' : 'vazio'}" data-f="modulo"><option value="">Escolha o módulo…</option>${MODULOS.map((x) => `<option ${d.modulo === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <label class="f-sub">Título da mensagem<input class="inp ${d.nome ? 'ok' : 'vazio'}" data-f="nome" maxlength="40" placeholder="ex.: Preço alterado" value="${esc(d.nome)}" autocomplete="off"></label></div>
      <div class="det f-ajuda">O título aparece no grid (coluna Mensagem), em destaque na prévia e no Histórico. O código da mensagem é outro: gerado pelo sistema, não muda.</div>${erroDe('modulo')}${erroDe('nome')}</div>
    <div class="campo f-campo ${r.erros.feito_por ? 'tem-erro' : ''}"><div class="rot f-rot">3. Feito por quem? <span class="ast">*</span></div><input class="inp ${d.feito_por ? 'ok' : 'vazio'}" data-f="feito_por" maxlength="60" placeholder="Nome de quem escreveu a mensagem" value="${esc(d.feito_por)}" autocomplete="off" aria-label="Feito por quem">
      <div class="det f-ajuda">Data de cadastro automática: ${esc(r.modo === 'nova' ? hojeTxt() : msgPorCod(r.cod).data_cadastro)}</div>${erroDe('feito_por')}</div>
    ${campoDestHTML()}
    <div class="campo f-campo ${r.erros.conteudo ? 'tem-erro' : ''}"><div class="rot f-rot">5. Qual o conteúdo? <span class="ast">*</span></div>
      <div class="ed-barra"><button type="button" id="bt-visualizar" class="btn contorno ed-vis" data-act="f-visualizar" ${temTexto ? '' : 'disabled'} aria-describedby="vis-ajuda">👁️ Visualizar mensagem</button><span id="vis-ajuda">${temTexto ? 'Abre a mensagem pronta, no padrão Love Sale. Não salva nem envia.' : 'Escreva ou cole o conteúdo para visualizar a mensagem pronta.'}</span></div>
      <div id="ed-conteudo" class="ed-txt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Conteúdo da mensagem" spellcheck="true"></div>
      <div class="det f-ajuda">${VARIAVEIS_ATIVAS
        ? 'Escreva aqui ou cole um texto pronto (da IA, do Word ou de outro editor): parágrafos e quebras de linha são mantidos; a formatação de origem vira o padrão Love Sale. A 1ª linha aparece em destaque ao lado do logo (ex.: Olá, [nome_cliente]!). Variáveis conhecidas coladas entre colchetes viram marcadores azuis; as desconhecidas ficam em vermelho até serem corrigidas. Os marcadores não podem ser apagados pelo teclado: para tirar um, clique no × dele.'
        : 'Escreva aqui ou cole um texto pronto (da IA, do Word ou de outro editor). Parágrafos e quebras de linha são mantidos; fonte, cores e estilos de origem viram o padrão Love Sale, com a mensagem inteira em negrito. A 1ª linha aparece em destaque ao lado do logo. Pode usar colchetes [ ] normalmente.'}</div>${erroDe('conteudo')}</div>
    ${campoCanaisHTML()}${campoSimNaoHTML('termo')}${campoSimNaoHTML('contrato')}
    ${r.erro ? `<div class="erro-geral">${esc(r.erro)}</div>` : ''}
    <div class="f-pe"><span id="rasc-salvo" class="salvo">${r.salvoEm ? '✓ Rascunho salvo neste navegador às ' + esc(r.salvoEm) : 'O rascunho é salvo a cada campo, neste navegador.'}</span></div>
    <button class="btn grande azul f-continuar" data-act="f-ir-vars">${VARIAVEIS_ATIVAS ? 'Salvar e abrir as variáveis' : 'Continuar para a prévia'}</button>
  </div>`;
}
function variaveisHTML() {
  const r = S.rasc; const d = r.dados; const cod = codDoRasc(); const nomes = varsDoTexto(d.conteudo);
  const falta = nomes.some((n) => d.vars[n].ligacao !== 'LIGADA');
  const linhas = nomes.map((n) => { const v = d.vars[n]; return `<tr><td><b class="v-nome">[${esc(n)}]</b>${conhecida(n) && !VARIAVEIS_SISTEMA[n] ? '<small>nova</small>' : ''}</td>
    <td><select class="inp ok" data-var-f="origem" data-v="${esc(n)}" aria-label="De onde vem ${esc(n)}">${ORIGENS.map((o) => `<option ${v.origem === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></td>
    <td><input class="inp ok" data-var-f="exemplo" data-v="${esc(n)}" value="${esc(v.exemplo)}" maxlength="60" placeholder="valor de exemplo para a prévia" aria-label="Exemplo de ${esc(n)}" autocomplete="off"></td>
    <td><span class="selo lig ${v.ligacao === 'LIGADA' ? 'ok' : ''}" data-lig="${esc(n)}">${esc(v.ligacao)}</span></td></tr>`; }).join('');
  return `<div class="f-head"><h2>Variáveis da mensagem ${cod}</h2><p>O sistema encontrou as variáveis abaixo. Diga de onde vem cada uma para o programador ligar.</p></div>
  ${nomes.length ? `<div class="tabwrap"><table class="gadv v-tab edit"><thead><tr><th>VARIÁVEL</th><th>DE ONDE VEM <span class="ast-b">*</span></th><th>EXEMPLO</th><th>LIGAÇÃO</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="ct-mini">A ligação é marcada pelo programador: <span class="selo lig">A LIGAR</span> amarelo, <span class="selo lig ok">LIGADA</span> verde. Se mudar a origem de uma variável já LIGADA, ela volta para A LIGAR.</p>`
    : '<div class="aviso azulbox">Esta mensagem não usa variáveis. Pode seguir para a prévia.</div>'}
  <div class="campo f-campo"><div class="rot f-rot">Observação para o programador</div><textarea class="inp ok" data-f="obs" rows="2" maxlength="300" placeholder="Quando enviar e para quem (ex.: enviar quando o preço do imóvel mudar, para quem favoritou o imóvel).">${esc(d.obs)}</textarea></div>
  <div class="f-pe"><span id="rasc-salvo" class="salvo">${r.salvoEm ? '✓ Rascunho salvo neste navegador às ' + esc(r.salvoEm) : ''}</span></div>
  <button class="btn grande azul f-continuar" data-act="f-ir-previa">${falta ? 'Enviar para o programador ligar' : 'Continuar para a prévia'}</button>
  <div class="f-voltar"><button class="btn contorno" data-act="f-passo" data-v="cadastro">← Voltar ao cadastro</button></div>`;
}
function previaPassoHTML() {
  if (ehMassa()) return massaHTML(); // envio em massa não tem mais etapa de confirmação em tela: é o pop-up único
  const r = S.rasc; const d = r.dados; const cod = codDoRasc(); const m = r.cod ? msgPorCod(r.cod) : null;
  const st = statusDepois(m, d, r.origem);
  if (r.modo === 'nova') {
    return `<div class="f-head"><h2>Prévia antes de salvar · mensagem ${cod}</h2><p>Confira exatamente o que o usuário vai receber (RM-11).${VARIAVEIS_ATIVAS ? ' Os valores em azul são os exemplos das variáveis.' : ''}</p></div>
    ${previaInfo(d)}${previaCartao(d, cod)}
    <div class="aviso azulbox">Ao salvar: código <b>${cod}</b>, status ${STATUS_SELO(st)} ${r.origem === 'IMPORTADA' ? 'e origem <b>IMPORTADA</b> no histórico' : ''}. ${esc(STATUS[st][1])}</div>
    ${r.erro ? `<div class="erro-geral">${esc(r.erro)}</div>` : ''}
    <div class="f-bts"><button class="btn contorno" data-act="f-passo" data-v="cadastro">← Voltar ao cadastro</button>${VARIAVEIS_ATIVAS ? '<button class="btn contorno" data-act="f-passo" data-v="variaveis">← Voltar às variáveis</button>' : ''}<button class="btn grande azul" data-act="f-salvar">✔ Salvar mensagem</button></div>`;
  }
  const mud = oQueMudou(r.antes, d);
  const nova = r.versaoAntes + 1;
  const titulo = r.modo === 'restaurar' ? `Voltar a mensagem ${cod} para a versão ${r.versaoRest}` : `Prévia antes de salvar · mensagem ${cod}`;
  return `<div class="f-head"><h2>${titulo}</h2><p>${r.modo === 'restaurar' ? `O texto da versão ${r.versaoRest} vira a versão nova v${nova}. Nenhuma versão é apagada.` : 'Confira o antes e o depois. Ao confirmar, o sistema grava uma versão nova no Histórico (RM-12).'}</p></div>
  <div class="ad-grade"><div><div class="ad-t antes">ANTES · como está hoje (v${r.versaoAntes})</div>${previaInfo(r.antes)}${previaCartao(r.antes, cod)}</div>
    <div><div class="ad-t depois">DEPOIS · como vai ficar (v${nova})</div>${previaInfo(d)}${previaCartao(d, cod)}</div></div>
  <div class="aviso azulbox"><b>O que muda:</b> ${mud.length ? mud.map((x) => `<em class="mud">${esc(x)}</em>`).join(' ') : 'nada'} · status depois de salvar: ${STATUS_SELO(st)}${st === 'EM APROVAÇÃO' && m.status === 'ATIVA' ? ' · o WhatsApp segue com a versão aprovada até a Meta aprovar o texto novo (RM-15).' : ''}</div>
  ${r.erro ? `<div class="erro-geral">${esc(r.erro)}</div>` : ''}
  <div class="f-bts">${r.modo === 'restaurar' ? `<button class="btn contorno" data-act="nav-hist" data-cod="${cod}">Cancelar</button>` : `<button class="btn contorno" data-act="f-passo" data-v="cadastro">← Voltar e continuar editando</button>${VARIAVEIS_ATIVAS ? '<button class="btn contorno" data-act="f-passo" data-v="variaveis">← Voltar às variáveis</button>' : ''}`}<button class="btn grande verde" data-act="f-salvar">✔ Confirmar e salvar v${nova}</button></div>`;
}
// ---------- Visualizar mensagem: abre o que a ADM está escrevendo, no padrão Love Sale ----------
// Não salva nem envia e não pede destinatário, canal ou termo: essas validações continuam no "Continuar" e no "Salvar".
// Usa o título e o corpo atuais; o termo e o contrato só aparecem se já foram escolhidos. Fechar volta ao formulário como estava.
function abrirVisualizar() {
  const r = S.rasc; if (!r) return;
  const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
  const d = r.dados; if (!d.conteudo.trim()) { estadoVisualizar(); toast('Escreva ou cole o conteúdo para visualizar a mensagem.'); return; }
  const escolhido = (o) => (o && o.sim && o.id ? o : { sim: false, id: '' });
  const dv = ehMassa() ? dadosVisMassa(d) : { ...d, termo: escolhido(d.termo), contrato: escolhido(d.contrato) };
  const cod = codDoRasc();
  S.pop = { t: 'visualizar' }; S._visVolta = true;
  popup(`<div class="mcaixa pop-caixa larga" role="dialog" aria-modal="true" aria-label="Visualizar mensagem">
    <div class="mhead pop-top"><div><small>VISUALIZAR MENSAGEM · COMO ESTÁ AGORA NO FORMULÁRIO</small><b>${esc(cod)} · ${esc(d.nome.trim() || 'sem título ainda')}</b></div><button class="x" data-act="pop-fechar" aria-label="Fechar e continuar editando">✕</button></div>
    <div class="mcorpo pop-corpo"><div class="pv-info"><span class="selo s-amarelo">Só visualização · nada é salvo nem enviado</span><span>${ehMassa() ? 'Grupos e canais são conferidos na confirmação do envio.' : 'Destinatários, canal e termo são conferidos quando você continuar o cadastro.'}</span></div>${previaCartao(dv, cod)}</div>
    <div class="mpe pop-pe"><button class="btn azul" data-act="pop-fechar">← Fechar e continuar editando</button></div></div>`);
  const f = document.querySelector('#modal .pop-pe .btn'); if (f) f.focus();
}
// depois de fechar (botão, ✕, fundo ou Esc), o foco volta para o botão Visualizar, no mesmo ponto do formulário
function visVoltarFoco() { setTimeout(() => { if (!S._visVolta || S.pop) return; S._visVolta = false; const b = document.getElementById('bt-visualizar'); if (b) b.focus({ preventScroll: true }); }, 0); }
document.addEventListener('click', (ev) => { if (ev.target.closest('[data-act="pop-fechar"]')) visVoltarFoco(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') visVoltarFoco(); });

// ---------- seletor de termo (simula o Módulo de Termos da Love Sale · termos fictícios) ----------
function termosHTML() {
  const r = S.rasc; const sel = termoCanon(r.termoSel); const atual = termoCanon(r.dados.termo.id);
  const itens = Object.entries(TERMOS).map(([id, n]) => { const i = TERMOS_INFO[id] || {}; const on = sel === id;
    return `<button class="tm-item ${on ? 'on' : ''}" data-act="termo-sel" data-v="${id}" role="radio" aria-checked="${on}"><i aria-hidden="true"></i>
      <span class="tm-txt"><b>${esc(n)}</b><span>${esc(id)} · ${esc(i.area || '')} · atualizado em ${esc(i.atualizado || '')}</span><small>${esc(i.resumo || '')}</small></span>
      ${atual === id ? '<em>vinculado</em>' : ''}</button>`; }).join('');
  return `<div class="f-head"><small class="tm-sim">MÓDULO DE TERMOS · SIMULAÇÃO</small><h2>Escolher o termo de aceitação · mensagem ${codDoRasc()}</h2>
    <p>Escolha o termo que vai junto com a mensagem e clique em Confirmar termo, no alto. Você volta para o formulário com tudo o que já preencheu.</p></div>
    ${r.erroTermo ? `<div class="erro-geral" role="alert">${esc(r.erroTermo)}</div>` : ''}
    <div class="aviso azulbox">Prévia: termos fictícios. A lista e os códigos são os do Controle de Termos; no sistema real, vêm do Módulo de Termos da Love Sale.</div>
    <div class="tm-lista" role="radiogroup" aria-label="Termos de aceitação">${itens}</div>`;
}
// 14/12/2026 · "Criar termo": abre direto o cadastro de um termo novo no Controle de Termos. O rascunho da mensagem fica
// guardado (S.rasc, neste navegador) e continua nesta seleção. Ao salvar o termo, o Controle de Termos volta para cá com o
// termo novo já marcado; ao cancelar, volta para cá sem mudar nada.
const BT_CRIAR_TERMO = '<button class="btn azul" data-act="termo-criar" title="Abre o cadastro de um termo novo no Controle de Termos · o que já foi preenchido na mensagem fica guardado">＋ Criar termo</button>';
function criarTermoNoControle() {
  const r = S.rasc; if (!r) return;
  r.tela = 'termos'; r.erroTermo = ''; salvarTela();
  try { localStorage.setItem(PONTE_TERMO, JSON.stringify({ de: 'mensagens', msg: codDoRasc(), rotulo: (r.dados.nome || '').trim(), em: Date.now() })); } catch (e) { /* sem armazenamento */ }
  location.href = RAIZ_PORTAL + 'app/adm/termos/index.html?criar=mensagens';
}
// volta do Controle de Termos: termo salvo (novo) já vem marcado na seleção; cancelado, a seleção fica como estava
function voltaDoControleDeTermos() {
  let p = null; try { p = JSON.parse(localStorage.getItem(PONTE_TERMO)); } catch (e) { p = null; }
  if (!p || p.de !== 'mensagens' || !p.volta) return;
  try { localStorage.removeItem(PONTE_TERMO); } catch (e) { /* sem armazenamento */ }
  if (!S.rasc) return;
  S.rasc.tela = 'termos'; S.rasc.erroTermo = '';
  if (p.volta === 'salvo' && p.novo && TERMOS[p.novo]) {
    S.rasc.termoSel = p.novo; salvarTela();
    setTimeout(() => toast(`Termo ${p.novo} criado no Controle de Termos ✓. Ele já está marcado: confira e clique em Confirmar termo.`), 0);
  } else { salvarTela(); setTimeout(() => toast('Criação do termo cancelada. A mensagem continua como você deixou.'), 0); }
}
function voltarAoTermo() { setTimeout(() => { const c = document.getElementById('campo-termo'); if (c) { c.scrollIntoView({ block: 'center' }); const b = c.querySelector('[data-act="termo-escolher"]'); if (b) b.focus({ preventScroll: true }); } }, 0); }
function formHTML() {
  const r = S.rasc; const cod = codDoRasc();
  if (!VARIAVEIS_ATIVAS && r.passo === 'variaveis') r.passo = 'cadastro'; // rascunho antigo, parado na etapa retirada
  if (r.modo === 'massa' && r.passo !== 'cadastro') r.passo = 'cadastro'; // envio em massa parado na antiga tela de confirmação
  const rot = r.modo === 'massa' ? 'Enviar para todos' : r.modo === 'nova' ? 'Nova mensagem' : r.modo === 'restaurar' ? 'Voltar versão ' + cod : 'Editar ' + cod;
  if (r.tela === 'termos') return `${cabecalho(trilha(rot + ' › Escolher termo'))}
  <main class="adm-pag estreita"><div class="pag-voltar tm-topo"><button class="btn contorno" data-act="termo-cancelar">← Cancelar e voltar ao formulário</button>${BT_CRIAR_TERMO}<button class="btn grande azul" data-act="termo-confirmar">✔ Confirmar termo</button></div><section class="f-box">${termosHTML()}</section></main>`;
  const corpo = r.passo === 'variaveis' ? variaveisHTML() : r.passo === 'previa' ? previaPassoHTML() : cadastroHTML();
  return `${cabecalho(trilha(rot))}
  <main class="adm-pag estreita">
    <div class="pag-voltar">${voltarGrid()}</div>
    ${passosHTML()}
    <section class="f-box">${corpo}</section>
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}

// ---------- editor do conteúdo com variáveis travadas (RM-09) ----------
function chipHTML(n) { return `<span class="var-chip ${conhecida(n) ? '' : 'bad'}" contenteditable="false" data-var="${esc(n)}" title="${conhecida(n) ? 'Variável travada' : 'Variável desconhecida: troque pela lista ou cadastre'}">[${esc(n)}]<i class="vx" data-act="var-tirar" title="Tirar esta variável" aria-label="Tirar a variável ${esc(n)}">×</i></span>`; }
function trechoParaHTML(s) {
  if (!VARIAVEIS_ATIVAS) return esc(s); // colchetes são texto comum: nada é travado
  let h = '', i = 0;
  for (const x of s.matchAll(RX_VAR)) { h += esc(s.slice(i, x.index)); h += chipHTML(x[1]); i = x.index + x[0].length; }
  return h + esc(s.slice(i));
}
function conteudoParaHTML(t) {
  const h = linhasHTML(t, trechoParaHTML).join('<br>');
  return h + (h.endsWith('<br>') ? '<br>' : '');
}
function lerEditor(el) { return tokensParaConteudo(lerPedacos(el, false)); }
// texto colado (entrada externa: IA, Word, outro editor): fica só o texto, os parágrafos e as quebras de linha.
// Fonte, cor, tamanho e negrito/itálico de origem são descartados: a mensagem inteira já sai no padrão Love Sale
// (negrito e azul-escuro). Nada do HTML colado vai para a tela.
function coladoParaConteudo(cd) {
  const html = cd.getData('text/html'); let t = '';
  if (html) { const doc = new DOMParser().parseFromString(html, 'text/html'); t = semNegrito(tokensParaConteudo(lerPedacos(doc.body, true))); }
  if (!t.trim()) t = (cd.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
  if (!VARIAVEIS_ATIVAS) return t;
  // [Nome_Cliente] ou [nome cliente] viram a variável conhecida [nome_cliente]
  return t.replace(RX_VAR, (m, n) => { const nn = normalizarVar(n); return !conhecida(n) && conhecida(nn) ? '[' + nn + ']' : m; });
}
const avisoPadrao = () => toast('A mensagem inteira já sai em negrito e azul-escuro, no padrão Love Sale. Não há outra formatação.');
function estadoVisualizar() {
  const b = document.getElementById('bt-visualizar'); if (!b || !S.rasc) return;
  const tem = !!S.rasc.dados.conteudo.trim(); b.disabled = !tem;
  const a = document.getElementById('vis-ajuda'); if (a) a.textContent = tem ? 'Abre a mensagem pronta, no padrão Love Sale. Não salva nem envia.' : 'Escreva ou cole o conteúdo para visualizar a mensagem pronta.';
}
const editor = () => document.getElementById('ed-conteudo');
function piscar(el) { el.classList.remove('pisca'); void el.offsetWidth; el.classList.add('pisca'); }
function sincronizar() {
  const ed = editor(); if (!ed || !S.rasc) return;
  S.rasc.dados.conteudo = lerEditor(ed);
  if (S.rasc.erros.conteudo) { delete S.rasc.erros.conteudo; const c = ed.closest('.f-campo'); if (c) { c.classList.remove('tem-erro'); const e = c.querySelector(':scope > .erro'); if (e) e.remove(); } }
  estadoVisualizar();
  autoSalvar();
}
function guardarCursor() { const ed = editor(); const sel = getSelection(); if (ed && sel.rangeCount && ed.contains(sel.anchorNode)) S._rng = sel.getRangeAt(0).cloneRange(); }
function inserirVar(n) {
  const ed = editor(); if (!ed) return;
  ed.focus();
  const sel = getSelection(); let r = S._rng && ed.contains(S._rng.startContainer) ? S._rng : null;
  if (!r) { r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); }
  if (!r.collapsed) r.collapse(false);
  const tmp = document.createElement('span'); tmp.innerHTML = chipHTML(n); const chip = tmp.firstChild;
  r.insertNode(chip);
  const depois = document.createTextNode('​'); chip.after(depois); // ponto de apoio invisível para o cursor depois da variável
  const nr = document.createRange(); nr.setStart(depois, 1); nr.collapse(true); sel.removeAllRanges(); sel.addRange(nr); S._rng = nr.cloneRange();
  sincronizar();
}
function formMontar() {
  const ed = editor(); if (!ed) return;
  ed.innerHTML = conteudoParaHTML(S.rasc.dados.conteudo);
  const avisoTravada = () => toast('Variável travada em azul: não pode ser apagada nem alterada pelo teclado. Para tirar, clique no × da variável.');
  ed.addEventListener('beforeinput', (e) => {
    const t = e.inputType || '';
    if (t === 'insertFromDrop' || t === 'deleteByDrag') { e.preventDefault(); return; }
    if (t.startsWith('format')) { e.preventDefault(); avisoPadrao(); return; } // padrão Love Sale: sem formatação manual
    if (VARIAVEIS_ATIVAS && t.startsWith('insert') && e.data && /[\[\]]/.test(e.data)) { e.preventDefault(); toast('Variáveis entram só pela lista (+ inserir). Os colchetes [ ] não podem ser digitados.'); return; }
    const rs = e.getTargetRanges ? e.getTargetRanges() : [];
    for (const sr of rs) {
      if (sr.collapsed) continue;
      const r = document.createRange(); r.setStart(sr.startContainer, sr.startOffset); r.setEnd(sr.endContainer, sr.endOffset);
      const chips = [...ed.querySelectorAll('[data-var]')].filter((c) => r.intersectsNode(c));
      if (chips.length) { e.preventDefault(); chips.forEach(piscar); avisoTravada(); return; }
    }
  });
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[biu]$/i.test(e.key)) { e.preventDefault(); avisoPadrao(); }
  });
  ed.addEventListener('cut', (e) => { const sel = getSelection(); if (sel.rangeCount && [...ed.querySelectorAll('[data-var]')].some((c) => sel.getRangeAt(0).intersectsNode(c))) { e.preventDefault(); avisoTravada(); } });
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    const txt = coladoParaConteudo(e.clipboardData || window.clipboardData); if (!txt) return;
    const sel = getSelection(); if (!sel.rangeCount) return; const r = sel.getRangeAt(0);
    if ([...ed.querySelectorAll('[data-var]')].some((c) => r.intersectsNode(c))) r.collapse(false); else r.deleteContents();
    const tmp = document.createElement('div'); tmp.innerHTML = conteudoParaHTML(txt);
    const frag = document.createDocumentFragment(); let ultimo = null; while (tmp.firstChild) { ultimo = tmp.firstChild; frag.appendChild(ultimo); }
    r.insertNode(frag); if (ultimo) { const nr = document.createRange(); nr.setStartAfter(ultimo); nr.collapse(true); sel.removeAllRanges(); sel.addRange(nr); }
    sincronizar();
    const ruins = VARIAVEIS_ATIVAS ? varsDoTexto(txt).filter((n) => !conhecida(n)) : [];
    if (ruins.length) toast('Variável desconhecida em vermelho: [' + ruins.join('], [') + ']. Troque pela lista (+ inserir) ou cadastre como nova.');
  });
  ed.addEventListener('drop', (e) => e.preventDefault());
  ed.addEventListener('input', sincronizar);
  ed.addEventListener('keyup', guardarCursor); ed.addEventListener('mouseup', guardarCursor); ed.addEventListener('focus', () => setTimeout(guardarCursor, 0));
}
document.addEventListener('selectionchange', () => { if (S.view.t === 'form') { guardarCursor(); } });

// ---------- validação e passos ----------
function validarCadastro() {
  if (ehMassa()) return validarMassa();
  const d = S.rasc.dados; const e = {};
  if (!d.modulo) e.modulo = 'Escolha o módulo na tabela.';
  if (!d.nome.trim()) e.nome = 'Escreva o título da mensagem.';
  if (!d.feito_por.trim()) e.feito_por = 'Diga quem escreveu a mensagem.';
  if (!d.destinatarios.length) e.destinatarios = 'Escolha pelo menos um destinatário.';
  if (!d.conteudo.trim()) e.conteudo = 'Escreva o conteúdo da mensagem.';
  else if (VARIAVEIS_ATIVAS) { const ruins = varsDoTexto(d.conteudo).filter((n) => !conhecida(n)); if (ruins.length) e.conteudo = 'Variável desconhecida: [' + ruins.join('], [') + ']. Tire pelo × e insira pela lista, ou cadastre como nova em + inserir.'; }
  if (!d.canais.length) e.canais = 'Marque pelo menos uma opção de envio: WhatsApp, E-mail ou área de trabalho dos destinatários.';
  if (d.termo.sim && !d.termo.id) e.termo = 'Falta escolher o termo: clique em "Escolher termo no Módulo de Termos".';
  if (d.contrato.sim && !d.contrato.id) e.contrato = 'Escolha o contrato na tabela de contratos.';
  return e;
}
function ajustarVars() {
  const d = S.rasc.dados; const nomes = varsDoTexto(d.conteudo); const novo = {};
  // sem a etapa Variáveis: guarda só as que a mensagem já tinha (compatibilidade); colchete novo é texto comum
  nomes.forEach((n) => { const v = d.vars[n] || (S.rasc.antes && S.rasc.antes.vars[n]) || (VARIAVEIS_ATIVAS ? varPadrao(n) : null); if (v) novo[n] = v; });
  d.vars = novo;
}
function irPasso(p) {
  const r = S.rasc; r.erro = '';
  if (p !== 'cadastro' && r.passo === 'cadastro') {
    const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
    r.erros = validarCadastro();
    if (Object.keys(r.erros).length) { r.erro = 'Corrija os campos marcados em vermelho.'; render(); const c = document.querySelector('.tem-erro'); if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!ehMassa()) ajustarVars();
  }
  if (p === 'previa' && r.passo === 'variaveis') { const d = r.dados; d.obs = d.obs.trim(); }
  r.passo = p; S._lista = false; S._destAberto = false; salvarTela(); render(); window.scrollTo(0, 0);
}
function salvarFinal() {
  const r = S.rasc; const d = copia(r.dados);
  if (r.modo !== 'nova' && !oQueMudou(r.antes, d).length) { r.erro = 'Nada foi alterado. Volte e mude o cadastro, ou clique em Voltar ao grid.'; render(); return; }
  r.novas.forEach((n) => cadastrarVarNova(n, ADM_NOME));
  let m;
  if (r.modo === 'nova') m = gravarMensagem({ dados: d, origem: r.origem });
  else m = gravarMensagem({ cod: r.cod, dados: d, motivo: r.modo === 'restaurar' ? `Volta para a versão ${r.versaoRest}` : 'Edição' });
  if (!m) return;
  const v = versaoAtual(m).versao; S.rasc = null; S.destaque = m.cod;
  if (r.modo === 'nova') { S.view = { t: 'grid' }; toast(`Mensagem ${m.cod} salva ✓ · status ${m.status}. Ela já aparece no grid.`); }
  else { S.view = { t: 'hist', cod: m.cod }; toast(`Mensagem ${m.cod} salva ✓ · versão ${v} gravada no Histórico.`); }
  salvarTela(); render(); window.scrollTo(0, 0);
}

// ---------- eventos do formulário ----------
function trocar(id, html) { const el = document.getElementById(id); if (el) el.outerHTML = html; }
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!S.rasc || S.view.t !== 'form') return;
  if (el.id === 'var-filtro') { S._filtro = el.value; const l = document.querySelector('.vl-itens'); if (l) { const tmp = document.createElement('div'); tmp.innerHTML = listaVarsHTML(); l.replaceWith(tmp.querySelector('.vl-itens')); } return; }
  if (el.dataset.f && !el.dataset.f.endsWith('_id')) {
    S.rasc.dados[el.dataset.f] = el.value; el.classList.toggle('vazio', !el.value); el.classList.toggle('ok', !!el.value);
    const c = el.closest('.f-campo'); if (c && c.classList.contains('tem-erro') && el.value) { delete S.rasc.erros[el.dataset.f]; }
    autoSalvar();
  }
  if (el.dataset.varF) { const v = S.rasc.dados.vars[el.dataset.v]; if (!v) return; if (el.dataset.varF === 'exemplo') { v.exemplo = el.value; autoSalvar(); } }
});
document.addEventListener('change', (ev) => {
  const el = ev.target; if (!S.rasc || S.view.t !== 'form') return;
  if (el.dataset.f === 'termo_id' || el.dataset.f === 'contrato_id') { S.rasc.dados[el.dataset.f.replace('_id', '')].id = el.value; delete S.rasc.erros[el.dataset.f.replace('_id', '')]; autoSalvar(); trocar('campo-' + el.dataset.f.replace('_id', ''), campoSimNaoHTML(el.dataset.f.replace('_id', ''))); return; }
  if (el.dataset.f === 'modulo') { delete S.rasc.erros.modulo; autoSalvar(); }
  if (el.dataset.varF === 'origem') {
    const n = el.dataset.v; const v = S.rasc.dados.vars[n]; if (!v) return;
    const eraLigada = v.ligacao === 'LIGADA'; v.origem = el.value;
    if (eraLigada) { v.ligacao = 'A LIGAR'; toast(`[${n}] estava LIGADA e mudou de origem: voltou para A LIGAR.`); }
    autoSalvar(); render();
  }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'var-nova') { ev.preventDefault(); document.querySelector('[data-act="var-cadastrar"]').click(); }
  if (ev.key === 'Escape' && (S._lista || S._destAberto) && document.getElementById('modal').hidden) { S._lista = false; S._destAberto = false; render(); }
});
document.addEventListener('mousedown', (ev) => { if (ev.target.closest('[data-act="var-por"], [data-act="var-lista"]')) ev.preventDefault(); }); // não tira o cursor do texto
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || !S.rasc || S.view.t !== 'form') return;
  const d = S.rasc.dados; const a = el.dataset.act;
  switch (a) {
    case 'dest': { const k = el.dataset.v;
      if (d.destinatarios.includes(k)) d.destinatarios = d.destinatarios.filter((x) => x !== k);
      else { const todos = [...DESTINATARIOS, ...d.destinatarios.filter((x) => !DESTINATARIOS.includes(x))]; d.destinatarios = todos.filter((x) => x === k || d.destinatarios.includes(x)); }
      if (d.destinatarios.length) delete S.rasc.erros.destinatarios; autoSalvar(); trocar('campo-dest', campoDestHTML());
      { const b = document.querySelector(`[data-act="dest"][data-v="${CSS.escape(k)}"]`); if (b) b.focus({ preventScroll: true }); } break; }
    case 'canal': { const k = el.dataset.v; d.canais = d.canais.includes(k) ? d.canais.filter((x) => x !== k) : Object.keys(CANAIS).filter((x) => x === k || d.canais.includes(x)); if (d.canais.length) delete S.rasc.erros.canais; autoSalvar(); trocar('campo-canais', campoCanaisHTML()); break; }
    case 'simnao': { const k = el.dataset.k; d[k].sim = el.dataset.v === '1'; if (!d[k].sim) { d[k].id = ''; delete S.rasc.erros[k]; } autoSalvar(); trocar('campo-' + k, campoSimNaoHTML(k)); break; }
    case 'var-lista': S._lista = !S._lista; S._filtro = ''; { const vl = document.getElementById('vars-usadas'); const lista = document.getElementById('var-lista'); if (lista) lista.remove(); if (vl) vl.outerHTML = varsUsadasHTML(); if (S._lista) setTimeout(() => { const f = document.getElementById('var-filtro'); if (f) f.focus({ preventScroll: true }); }, 0); } break;
    case 'var-por': { const daLista = !!el.closest('#var-lista'); if (daLista) { S._lista = false; const l = document.getElementById('var-lista'); if (l) l.remove(); } inserirVar(el.dataset.v); break; }
    case 'var-tirar': { const chip = el.closest('[data-var]'); if (chip) { const n = chip.dataset.var; chip.remove(); sincronizar(); toast(`Variável [${n}] retirada do texto.`); } break; }
    case 'var-cadastrar': {
      const bruto = mval('var-nova').trim(); const n = bruto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(n)) { toast('Use letras e números, sem espaço (ex.: nome_fotografo).'); break; }
      if (!conhecida(n)) S.rasc.novas.push(n);
      S._lista = false; inserirVar(n); const lista = document.getElementById('var-lista'); if (lista) lista.remove(); toast(`[${n}] cadastrada como nova variável (A LIGAR). Diga de onde ela vem no passo Variáveis.`); break;
    }
    case 'termo-escolher': { const ed = editor(); if (ed) d.conteudo = lerEditor(ed); S.rasc.tela = 'termos'; S.rasc.termoSel = termoCanon(d.termo.id); S.rasc.erroTermo = ''; S._lista = false; S._destAberto = false; salvarTela(); render(); window.scrollTo(0, 0); break; }
    case 'termo-sel': S.rasc.termoSel = el.dataset.v; S.rasc.erroTermo = ''; salvarTela(); render(); { const b = document.querySelector(`[data-act="termo-sel"][data-v="${el.dataset.v}"]`); if (b) b.focus(); } break;
    case 'termo-confirmar': if (!S.rasc.termoSel) { S.rasc.erroTermo = 'Escolha um termo da lista antes de confirmar.'; render(); break; }
      d.termo = { sim: true, id: S.rasc.termoSel }; delete S.rasc.erros.termo; if (!Object.keys(S.rasc.erros).length) S.rasc.erro = ''; S.rasc.tela = ''; autoSalvar(); render(); voltarAoTermo(); toast('Termo vinculado: ' + (TERMOS[d.termo.id] || d.termo.id) + '.'); break;
    case 'termo-cancelar': S.rasc.tela = ''; S.rasc.erroTermo = ''; salvarTela(); render(); voltarAoTermo(); break;
    case 'termo-criar': criarTermoNoControle(); break;
    case 'f-ir-vars': irPasso(VARIAVEIS_ATIVAS ? 'variaveis' : 'previa'); break;
    case 'f-visualizar': abrirVisualizar(); break;
    case 'f-ir-previa': {
      const semOrigem = Object.entries(d.vars).filter(([, v]) => !v.origem).map(([n]) => n);
      if (semOrigem.length) { toast('Diga de onde vem: [' + semOrigem.join('], [') + '].'); break; }
      const falta = Object.values(d.vars).some((v) => v.ligacao !== 'LIGADA');
      if (falta) toast('Prévia: as variáveis A LIGAR ficam na lista do programador quando a mensagem for salva.');
      irPasso('previa'); break;
    }
    case 'f-passo': irPasso(el.dataset.v); break;
    case 'f-salvar': salvarFinal(); break;
    case 'f-enviar-todos': confirmarEnvioMassa(); break;
    case 'f-rascunho': if (ehMassa()) salvarRascunhoMassa(); break;
    case 'grupo': {
      const k = el.dataset.v; const por = abrangidoPor(k, d.grupos);
      if (por) { toast(`Já incluído em ${por}. Desmarque ${por} para escolher só este grupo.`); break; }
      if (d.grupos.includes(k)) d.grupos = d.grupos.filter((x) => x !== k);
      else if (k === 'todos') d.grupos = ['todos'];
      else { const x = grupoDe(k); d.grupos = [...d.grupos.filter((y) => !(x.amplo && grupoDe(y).inclui.every((t) => x.inclui.includes(t)))), k]; }
      d.grupos = GRUPOS_MASSA.map((x) => x.k).filter((y) => d.grupos.includes(y));
      if (d.grupos.length) delete S.rasc.erros.grupos; autoSalvar(); trocar('campo-grupos', campoGruposHTML());
      { const b = document.querySelector(`[data-act="grupo"][data-v="${CSS.escape(k)}"]`); if (b) b.focus({ preventScroll: true }); } break;
    }
  }
});
