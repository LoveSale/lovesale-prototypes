// ===== MÓDULO SUPORTE v2 · ÁREAS DE TRABALHO NA ADM (líder, T.I., gestor, principal gestor) =====
// Entrada protegida pelo mesmo PIN 121212 dos módulos ADM (mesma sessão: lovesale_previa_adm_entrada_v1).
'use strict';

// ---- PIN (mesmas regras dos módulos: 3 erros bloqueiam 15 min; sessão de 15 min sem uso) ----
const CHAVE_ENTRADA = 'lovesale_previa_adm_entrada_v1';
const PIN_DEMO = '121212', PIN_TENTATIVAS = 3, PIN_BLOQUEIO_MIN = 15, PIN_SESSAO_MIN = 15;
let PIN_ERRO = '';
const entrada = () => { try { return JSON.parse(localStorage.getItem(CHAVE_ENTRADA)) || {}; } catch (e) { return {}; } };
const entradaGravar = (o) => { try { localStorage.setItem(CHAVE_ENTRADA, JSON.stringify(o)); return true; } catch (e) { return false; } };
const pinValido = () => { const st = entrada(); return !!(st.ate && Date.now() < st.ate); };
function pinRenovar() { const st = entrada(); if (st.ate && Date.now() < st.ate) { st.ate = Date.now() + PIN_SESSAO_MIN * 60000; entradaGravar(st); } }
function telaPin() {
  const st = entrada(); const bloq = st.bloqueadoAte && Date.now() < st.bloqueadoAte;
  // mesma tela de Mensagens, Termos e Contratos (styles/modulos-adm/senha-master.css); o voltar é a seta do cabeçalho
  return `<main class="pagina ent-pag">
    <div class="card senha-card ent-card" role="region" aria-label="Senha master">
      <div class="senha-ico" aria-hidden="true">🔐</div><h3>SENHA MASTER</h3>
      <p>Para responder pedidos de suporte, digite a senha master da ADM.</p>
      ${bloq ? `<div class="erro-geral" role="alert">Acesso bloqueado depois de ${PIN_TENTATIVAS} erros. Tente de novo em ${Math.ceil((st.bloqueadoAte - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</div>` : `
      <label class="rot senha-rot" for="pin">Senha master <span class="ast">*</span></label>
      <div class="senha-campo"><input class="inp" id="pin" type="password" value="${PIN_DEMO}" inputmode="numeric" autocomplete="off" maxlength="6" aria-describedby="pin-dica${PIN_ERRO ? ' pin-erro' : ''}"><button type="button" class="senha-olho" data-act="pin-olho" aria-label="Mostrar senha">👁️</button></div>
      <small id="pin-dica" class="ent-dica">PIN de 6 dígitos · na prévia, o PIN de demonstração já vem preenchido: é só clicar no botão abaixo</small>
      ${PIN_ERRO ? `<div class="erro-geral" id="pin-erro" role="alert">${esc(PIN_ERRO)}</div>` : ''}
      <button type="button" class="btn azul grande senha-bt" data-act="pin-ok">Entrar</button>`}
      <p class="senha-pe">Tentativas restantes: <b>${bloq ? 0 : PIN_TENTATIVAS - (st.erros || 0)}</b>. Sem uso por ${PIN_SESSAO_MIN} minutos, pede a senha de novo. A mesma senha vale para Mensagens, Termos e Contratos.</p>
    </div></main>`;
}
function pinConferir() {
  const st = entrada(); if (st.bloqueadoAte && Date.now() < st.bloqueadoAte) { render(); return; }
  const v = (document.getElementById('pin')?.value || '').trim();
  if (!/^\d{6}$/.test(v)) { PIN_ERRO = 'Digite os 6 dígitos da senha master.'; render(); document.getElementById('pin')?.focus(); return; }
  if (v === PIN_DEMO) {
    if (!entradaGravar({ ate: Date.now() + PIN_SESSAO_MIN * 60000, erros: 0 })) { PIN_ERRO = `${NAO_GRAVOU} A área continua fechada: tente de novo.`; render(); return; }
    PIN_ERRO = ''; render(); irAoCampoDaResposta(); toast('Senha master confirmada (simulação).'); return;
  }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= PIN_TENTATIVAS) { st.bloqueadoAte = Date.now() + PIN_BLOQUEIO_MIN * 60000; st.erros = 0; PIN_ERRO = ''; } else PIN_ERRO = 'Senha master errada. A área continua fechada.';
  entradaGravar(st); render(); document.getElementById('pin')?.focus();
}

// ---- perfil simulado e permissões ----
const perfil = () => PERFIS_ADM[S.perfil_adm] || PERFIS_ADM.principal;
const pode = (grid) => ACESSO[grid].includes(perfil().papel);
const negado = (grid, voltar = '#/adm') => restrito(`O perfil "${perfil().nome}" não abre esta lista`,
  grid === 'grid4' ? 'A ouvidoria é sigilosa: só o principal gestor vê. Nem a ADM nem o líder têm acesso.' : `Quem abre: ${ACESSO[grid].map((p) => ({ lider: 'líder de vendas', ti: 'T.I.', gestor: 'gestor da ADM', principal: 'principal gestor' }[p])).join(', ')}. Troque o perfil em "Ver como" (simulação).`, voltar);
// pedidos do grid 1 que o perfil vê: líder só a própria equipe; principal gestor, todos
const doLider = (p) => p.tipo === 'lider' && (perfil().papel === 'principal' || p.lider_id === perfil().lider);
const nomeQuem = () => ({ lider: 'Líder ' + (LIDERES[perfil().lider] || {}).nome, ti: 'T.I.', gestor: 'Gestor da ADM', principal: 'Armando Ferrari Neto' }[perfil().papel]);
const papelResposta = () => ({ lider: 'Líder', ti: 'T.I.', gestor: 'Gestor', principal: 'Gestor' }[perfil().papel]);

// ---- conversa do chamado (29/12/2026) ----
const GRID_DO_TIPO = { lider: 'grid1', tecnico: 'grid2', sugestao: 'grid3', ouvidoria: 'grid4' };
const ehAdmin = () => ['gestor', 'principal'].includes(perfil().papel);
// quem está na área da ADM, com a senha, e pode ver o pedido
const podeAtender = (p) => rota().area === 'ADM' && pinValido() && pode(GRID_DO_TIPO[p.tipo]) && (p.tipo !== 'lider' || doLider(p));
// quem vê os atrasados sem atender o suporte técnico (o gestor) abre só os protocolos dessa lista, e só para ler:
// não responde, não conclui e não entra na lista do suporte técnico
const soLe = (p) => !podeAtender(p) && p.tipo === 'tecnico' && rota().area === 'ADM' && pinValido() && pode('grid6') && atrasado(p);
// só ADMIN e T.I. concluem, cada um no que já pode ver; corretor e líder, nunca
const podeConcluir = (p) => podeAtender(p) && (ehAdmin() || perfil().papel === 'ti');
const concluir = (p) => gravarOuDesfazer(() => {
  if (!podeConcluir(p) || ApiSuporteArea.concluido(p)) return false;
  p.status = ApiSuporteArea.CONCLUIDO;
  p.concluido_ts = agora();
  p.concluido_por = nomeQuem();
  p.historico.push({ ts: p.concluido_ts, quem: p.concluido_por, acao: 'Chamado concluído' });
  return true;
});
// Texto que este perfil escreveu no chamado e ainda não enviou: ao concluir, ele se perde (a janela avisa antes).
const K_RESPOSTA = { lider: 't6-', tecnico: 't8-', sugestao: 'rg-', ouvidoria: 'rg-' };
const escrito = (k, campo) => obrigatorio((S.rascunhos[chaveRasc(k)] || {})[campo]);
function textoNaoEnviado(p) {
  const resposta = escrito(K_RESPOSTA[p.tipo] + p.id, 'resposta'); const lider = escrito('fl-' + p.id, 'mensagem');
  if (resposta && lider) return 'Há uma resposta e uma mensagem ao líder escritas e não enviadas. Se você concluir agora, elas serão perdidas.';
  if (resposta) return 'Há uma resposta escrita e não enviada. Se você concluir agora, ela será perdida.';
  return lider ? 'Há uma mensagem ao líder escrita e não enviada. Se você concluir agora, ela será perdida.' : '';
}
function concluirADM(id) {
  const p = pedido(id);
  const feito = !!p && gravarOuDesfazer(() => {
    if (!concluir(p)) return false;
    tirarRascunho(K_RESPOSTA[p.tipo] + id); tirarRascunho('fl-' + id);
    return true;
  });
  if (feito) { clearTimeout(salvarTimer); FALA_LIDER = ''; ERROS = {}; ApiSuporteArea.ignorarSegundoClique(); toast('Chamado concluído.'); ApiSuporteArea.mostrarMensagemNova(); }
  else if (feito === null) toast(`${NAO_GRAVOU} O chamado não foi concluído: tente de novo.`);
  else toast('Este chamado não pode ser concluído por este perfil ou já foi concluído.');
  render();
}
// ADMIN → líder responsável: fica em p.mensagens_lider, fora das respostas, do histórico e dos avisos, e não muda o status.
// lib/api/suporte-area.js tira esta lista do que entrega a quem pediu.
let FALA_LIDER = ''; // id do pedido com o campo aberto
const podeFalarComLider = (p) => p.tipo === 'lider' && ehAdmin() && podeAtender(p);
const mensagemAoLider = (p, texto) => gravarOuDesfazer(() => {
  if (!podeFalarComLider(p) || !LIDERES[p.lider_id] || ApiSuporteArea.concluido(p)) return false;
  (p.mensagens_lider = p.mensagens_lider || []).push({ ts: ApiSuporteArea.horaNaConversa(p, agora()), quem: nomeQuem(), papel: papelResposta(), texto });
  return true;
});
function abrirFalaLider(id) {
  const p = pedido(id);
  if (!p) return;
  if (!LIDERES[p.lider_id]) { toast('Este pedido não tem líder responsável cadastrado.'); return; }
  FALA_LIDER = id; ERROS = {}; render();
  setTimeout(() => ApiSuporteArea.levarAoCampo(document.getElementById(`f-fl-${id}-mensagem`)), 0);
}
function blocoLider(p) {
  if (p.tipo !== 'lider' || !(ehAdmin() || perfil().papel === 'lider')) return '';
  const msgs = p.mensagens_lider || [];
  const aberto = FALA_LIDER === p.id && podeFalarComLider(p) && !ApiSuporteArea.concluido(p);
  if (!msgs.length && !aberto) return '';
  const lista = msgs.length ? ApiSuporteArea.conversaHTML(msgs.map((m) => ({ ...m, equipe: true })), 'Mensagens ao líder') : '';
  const campo = aberto ? `${campoTexto('fl-' + p.id, 'mensagem', `Mensagem ao líder ${esc(LIDERES[p.lider_id].nome)}`, { obrig: true, linhas: 4, ph: 'Escreva aqui a sua mensagem...' })}
    <div class="sa-acoes"><button type="button" class="btn contorno" data-act="cancelar-lider">Cancelar</button><button type="button" class="btn azul" data-act="enviar-lider" data-id="${p.id}">Enviar ao líder</button></div>` : '';
  return cartaoSecao('🔒 Mensagens ao líder', `<p class="sa-nota">Só a ADM e o líder veem. O corretor não recebe nem vê.</p>${lista}${campo}`);
}
// Chamado aberto na ADM: a mesma tela nos quatro tipos e a mesma estrutura da tela de quem pediu (topoChamado, em 2-telas.js).
// k: rascunho da resposta; act: envio; topo: o que cada tipo acrescenta em cima.
function telaChamado(p, { k, act, voltar, rotulo = 'Resposta ao corretor', nota = '', topo = {} }) {
  const c = corretor(p.corretor_id);
  const quem = p.tipo === 'ouvidoria' ? 'Quem pediu (sigiloso · só você vê)' : 'Quem pediu · cidade';
  let fim = avisoConcluido();
  if (soLe(p)) fim = '<div class="aviso">Você pode ler este chamado. Quem responde é a T.I.</div>';
  else if (!ApiSuporteArea.concluido(p)) fim = `${campoTexto(k, 'resposta', rotulo, { obrig: true, ph: 'Escreva aqui a sua resposta...' })}
    ${nota ? `<p class="sa-nota">${nota}</p>` : ''}
    <div class="sa-acoes sup-acoes">${podeConcluir(p) ? `<button type="button" class="btn verde" data-act="concluir" data-id="${p.id}">✓ Concluir</button>` : ''}
      <div class="sup-barra-bts">${podeFalarComLider(p) ? `<button type="button" class="btn contorno" data-act="falar-lider" data-id="${p.id}">Falar com o líder</button>` : ''}<button type="button" class="btn azul grande" data-act="${act}" data-id="${p.id}">📨 Enviar resposta</button></div></div>`;
  return `<main class="pagina sup-pagina sup-chamado">
    <div class="sup-barra">${seletorPerfil()}<div class="sup-barra-bts">${botoesModulo()}</div></div>
    ${topoChamado(p, { ...topo, adm: true, antes: [[quem, `${c.nome} · ${c.cidade}`]] })}
    ${cartaoSecao('💬 Conversa', conversaDoPedido(p, true) + fim)}
    ${blocoLider(p)}
    ${cartaoSecao('🕘 Histórico', blocoHistorico(p))}
    <div><a class="btn contorno" href="${voltar}" data-voltar data-balao="voltar">← Voltar</a></div></main>`;
}
// Botões das listas: Abrir é sempre o primeiro, em qualquer status, e mostra o chamado do começo. Responder abre a mesma tela no campo.
const botaoAbrir = endereco => `<a class="gb prim" href="#/adm/${endereco}" data-balao="abrir-pedido"><span aria-hidden="true">📂</span>Abrir</a>`;
const botaoResponder = (p, tela) => (ApiSuporteArea.concluido(p) ? '' : `<a class="gb" href="#/adm/${tela}/${p.id}?responder=1" data-balao="responder-pedido"><span aria-hidden="true">✉️</span>Responder</a>`);
function irAoCampoDaResposta() {
  const r = rota();
  if (r.area === 'ADM' && r.q.get('responder') === '1') setTimeout(() => ApiSuporteArea.levarAoCampo(document.querySelector('.sup-chamado textarea[name="resposta"]')), 0);
}

function relogioBarra() {
  return `<span class="selo s-amarelo">🕒 Relógio da prévia: ${S.horas_extra ? '+' + S.horas_extra + ' h' : 'hora real'}</span>
    <button type="button" class="mini" data-act="mais24">⏩ Simular +24 h</button>
    ${S.horas_extra ? '<button type="button" class="mini" data-act="zerar-relogio">Voltar à hora real</button>' : ''}`;
}
function tabela(cab, linhas, vazio) {
  return `<div class="tabwrap"><table class="gadv"><thead><tr>${cab.map((c) => `<th${c === 'Ações' ? ' class="acoes"' : ''}>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.join('') || `<tr><td colspan="${cab.length}" class="vazio-t">${vazio}</td></tr>`}</tbody></table></div>`;
}

// ---- visão geral (item "Visão geral" do grupo Suporte) ----
function telaHub() {
  const ouv = pode('grid4');
  const cards = [
    ['grid6', '#/adm/atrasados', 'Protocolos atrasados (+48 h)', 'T.I. e ADM interna', S.pedidos.filter(atrasado).length],
    ['grid1', '#/adm/lider', 'Falar com o líder', 'Pedidos da equipe de cada líder de vendas', S.pedidos.filter((p) => p.tipo === 'lider' && emAberto(p) && (perfil().papel !== 'lider' || p.lider_id === perfil().lider)).length],
    ['grid2', '#/adm/ti', 'Problema técnico', 'Protocolos SUP da T.I. e prazo de 48 h', S.pedidos.filter(tecnicoEmAberto).length],
    ['grid3', '#/adm/sugestoes', 'Sugestões de melhorias', 'Ideias enviadas ao gestor', S.pedidos.filter((p) => p.tipo === 'sugestao' && /NOVA|ANÁLISE/.test(p.status)).length],
    ['grid4', '#/adm/ouvidoria', 'Denúncias de condutas', 'Sigiloso · só o principal gestor', ouv ? S.pedidos.filter((p) => p.tipo === 'ouvidoria' && /NOVA|ANÁLISE/.test(p.status)).length : '🔒'],
  ];
  return cartao({ titulo: 'Visão geral', sub: `Suporte · áreas de trabalho · perfil: ${esc(perfil().nome)}`, largo: true, voltar: RAIZ_PORTAL + 'dashboard-adm/index.html#/setor/suporte',
    corpo: `<div class="sup-barra"><span class="sa-nota sup-origem">Os números mostram os pedidos em aberto.</span>${relogioBarra()}</div>
      <div class="sup-hub">${cards.map(([g, href, t, d, n]) => `<div class="sa-meta sup-card${pode(g) ? '' : ' restrito'}"><h3>${t}</h3><p class="mp">${d}</p><span class="sup-num">${n}</span>
        ${pode(g) ? `<a class="btn azul" href="${href}" data-balao="abrir-grid">Abrir</a>` : '<span class="selo s-cinza">sem acesso neste perfil</span>'}</div>`).join('')}
        <div class="sa-meta sup-card"><h3>Caixa de avisos</h3><p class="mp">Mensagens SU-02, 05, 07, 09, 10 e 11 que o módulo Mensagens ADM enviaria. Nada sai de verdade.</p><span class="sup-num">${avisosVisiveis().length}</span><a class="btn azul" href="#/adm/avisos" data-balao="abrir-avisos">Abrir</a></div>
      </div>
      <div class="aviso azulbox sup-previa"><b>PRÉVIA</b><span>Dados fictícios · grava só neste navegador · nada é enviado</span><button type="button" class="mini" data-act="restaurar">Restaurar dados de exemplo</button></div>` });
}

// ---- GRID 1 · líder ----
function grid1() {
  if (!pode('grid1')) return negado('grid1');
  const itens = S.pedidos.filter(doLider).sort((a, b) => b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id);
    return `<tr><td>${dataCurta(p.criado_ts)}</td><td>${esc(c.nome)}</td><td>${esc(c.cidade)}</td>
      <td>${esc(resumo(p.campos.pedido))}</td><td><div class="sa-status">${pill(p)}${p.encaminhado_para ? `<small>${esc(pedido(p.encaminhado_para).protocolo)}</small>` : ''}${(p.mensagens_lider || []).length ? '<span class="selo s-amarelo">Mensagem da ADM</span>' : ''}</div></td>
      <td class="acoes"><div class="g-acoes">${botaoAbrir('t6/' + p.id)}${botaoResponder(p, 't6')}${podeIrTI(p) ? `<a class="gb" href="#/adm/t7/${p.id}" data-balao="enviar-suporte-tecnico"><span aria-hidden="true">🛠️</span>Enviar ao suporte técnico</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: 'Falar com o líder', sub: `Pedidos da equipe · ${esc(perfil().nome)}`, largo: true, voltar: '#/adm',
    corpo: `${tabela(['Data', 'Corretor', 'Cidade', 'Pedido', 'Status', 'Ações'], linhas, 'Nenhum pedido da equipe.')}` });
}
// ---- TELA 6 · resposta do líder ----
function tela6(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só responde os pedidos dos corretores da própria equipe.', '#/adm/lider');
  const enc = pedido(p.encaminhado_para);
  return telaChamado(p, { k: 't6-' + p.id, act: 'enviar-t6', voltar: '#/adm/lider', nota: 'O corretor recebe aviso de que a resposta chegou.',
    topo: { aviso: enc ? `Encaminhado à T.I. · protocolo ${esc(enc.protocolo)} (${esc(ApiSuporteArea.statusVisivel(enc))})` : '' } });
}
// ---- TELA 7 · líder envia ao suporte técnico (29/12/2026: só o pedido RESPONDIDO, pelo botão da lista) ----
function tela7(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só encaminha pedidos dos corretores da própria equipe.', '#/adm/lider');
  if (!podeIrTI(p)) return restrito('Este pedido não pode ser enviado agora', `Só o pedido respondido vai ao suporte técnico, um protocolo por vez. Status atual: ${ApiSuporteArea.statusVisivel(p)}.`, '#/adm/lider');
  const k = 't7-' + p.id;
  return cartao({ titulo: 'Enviar ao suporte técnico', sub: 'Suporte · só o pedido já respondido, um protocolo por vez', voltar: '#/adm/lider',
    corpo: `${info()}${trava('Pedido do corretor', `${esc(corretor(p.corretor_id).nome)} · ${esc(resumo(p.campos.pedido, 90))}`)}
      ${campoOpcoes(k, 'modulo', 'Qual módulo?', atendimento('tecnico').opcoes, { obrig: true, outro: atendimento('tecnico').outro, emColunas: true })}
      ${campoTexto(k, 'problema', 'Qual o problema?', { obrig: true, linhas: 2, max: LIM.linhas2, ph: 'Escreva aqui qual é o problema...' })}
      ${campoTexto(k, 'obs', 'Mais observações', { linhas: 2, max: LIM.linhas2, ph: 'Escreva aqui a observação...' })}
      <p class="sa-nota">Gera protocolo SUP-${String(S.seq_sup + 1).padStart(4, '0')} e vai à área de tecnologia.</p>
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-t7" data-id="${p.id}">🛠️ Enviar ao suporte técnico</button></div>` });
}
// ---- GRID 2 · suporte técnico (grid padrão) ----
function grid2() {
  if (!pode('grid2')) return negado('grid2');
  const itens = S.pedidos.filter((p) => p.tipo === 'tecnico').sort((a, b) => (tecnicoEmAberto(b) - tecnicoEmAberto(a)) || b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id);
    return `<tr><td><b>${esc(p.protocolo)}</b>${p.origem_id ? ' <small>via líder</small>' : p.sugestao_id ? ' <small>via sugestão</small>' : ''}</td><td>${esc(p.campos.modulo)}</td>
      <td>${esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.')}</td>
      <td>${tecnicoEmAberto(p) ? `${horasAberto(p)} h${atrasado(p) ? ' <span class="selo s-vermelho">+48 h</span>' : ''}` : '—'}</td>
      <td>${pill(p)}</td>
      <td class="acoes"><div class="g-acoes">${botaoAbrir('t8/' + p.id)}${botaoResponder(p, 't8')}</div></td></tr>`; });
  return cartao({ titulo: 'Problema técnico', sub: 'Suporte · protocolos SUP da T.I. e prazo de 48 h', largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${relogioBarra()}</div>
      ${tabela(['Protocolo', 'Módulo', 'Corretor', 'Aberto há', 'Status', 'Ações'], linhas, 'Nenhum protocolo.')}` });
}
// ---- TELA 8 · resposta da T.I. ----
function tela8(id) {
  const p = pedido(id);
  const leitura = !!p && soLe(p);
  if (!pode('grid2') && !leitura) return negado('grid2', pode('grid6') ? '#/adm/atrasados' : '#/adm');
  if (!p || p.tipo !== 'tecnico') return restrito('Protocolo não encontrado', 'Volte à lista Problema técnico.', '#/adm/ti');
  const k = 't8-' + p.id;
  const situacao = (p.origem_id ? ' · veio do líder ' + esc((liderDe(p.corretor_id) || {}).nome || '') : p.sugestao_id ? ' · veio de uma sugestão' : '')
    + (tecnicoEmAberto(p) ? ` · aberto há ${horasAberto(p)} h${atrasado(p) ? ' · passou de 48 h (SU-11 enviada)' : ''}` : '');
  return telaChamado(p, { k, act: 'enviar-t8', voltar: leitura || rota().q.get('de') === 'atrasados' ? '#/adm/atrasados' : '#/adm/ti',
    rotulo: 'Resposta ao corretor (e ao líder, se veio dele)',
    topo: { situacao, depois: p.sugestao_id && p.campos.obs ? trava('Observação do gestor', esc(p.campos.obs)) : '' } });
}
// ---- GRID 3 · sugestões / GRID 4 · ouvidoria ----
function grid34(tipo) {
  const g = tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const itens = S.pedidos.filter((p) => p.tipo === tipo).sort((a, b) => b.criado_ts - a.criado_ts);
  const sug = tipo === 'sugestao';
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id);
    return `<tr><td>${dataCurta(p.criado_ts)}</td><td>${sug ? esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.') : '(sigiloso)'}</td>
      ${sug ? `<td>${esc(p.campos.parte || '—')}</td><td>${esc(resumo(p.campos.sugestao))}</td>` : `<td>${esc(resumo(p.campos.relato, 30))}</td><td>${esc(p.campos.retorno)}</td>`}
      <td>${pill(p)}</td>
      <td class="acoes"><div class="g-acoes">${botaoAbrir('resp/' + p.id + '?ver=1')}${botaoResponder(p, 'resp')}${sug && podeIrTI(p) ? `<a class="gb" href="#/adm/resolver/${p.id}" data-balao="resolver-sugestao"><span aria-hidden="true">🛠️</span>Resolver</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: sug ? 'Sugestões de melhorias' : 'Denúncias de condutas', sub: `Suporte · ${sug ? 'gestor' : 'sigiloso · somente o principal gestor'}`, largo: true, voltar: '#/adm',
    corpo: `${tabela(sug ? ['Data', 'Corretor', 'Área', 'Sugestão', 'Status', 'Ações'] : ['Data', 'Corretor', 'Relato', 'Retorno', 'Status', 'Ações'], linhas, 'Nada por aqui.')}` });
}
// chamado do gestor (sugestão) ou do principal gestor (ouvidoria)
function telaRespGestor(id) {
  const p = pedido(id);
  if (!p || (p.tipo !== 'sugestao' && p.tipo !== 'ouvidoria')) return restrito('Pedido não encontrado', 'Volte à visão geral.', '#/adm');
  const g = p.tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const enc = pedido(p.encaminhado_para);
  return telaChamado(p, { k: 'rg-' + p.id, act: 'enviar-rg', voltar: p.tipo === 'sugestao' ? '#/adm/sugestoes' : '#/adm/ouvidoria',
    nota: `O corretor recebe aviso de que a resposta chegou (${esc(p.campos.retorno || 'área de trabalho')}).`,
    topo: { aviso: enc ? `Enviada ao setor técnico · protocolo ${esc(enc.protocolo)} (${esc(ApiSuporteArea.statusVisivel(enc))})` : '' } });
}
// ---- RESOLVER (28/12/2026) · sugestão já respondida vai ao setor técnico, com a observação do gestor ----
function telaResolver(id) {
  if (!pode('grid3')) return negado('grid3');
  const p = pedido(id);
  if (!p || p.tipo !== 'sugestao') return restrito('Sugestão não encontrada', 'Volte à lista Sugestões de melhorias.', '#/adm/sugestoes');
  if (!podeIrTI(p)) return restrito('Esta sugestão não pode ser enviada agora', `Status atual: ${ApiSuporteArea.statusVisivel(p)}.`, '#/adm/sugestoes');
  // mesmo desenho do chamado aberto (telaChamado): dados lado a lado, conversa em cartão e o campo no cartão da ação
  const c = corretor(p.corretor_id); const k = 'rs-' + p.id;
  return `<main class="pagina sup-pagina sup-chamado">
    <div class="sup-barra">${seletorPerfil()}<div class="sup-barra-bts">${botoesModulo()}</div></div>
    ${topoChamado(p, { adm: true, trilha: 'Resolver sugestão', antes: [['Quem pediu · cidade', `${c.nome} · ${c.cidade}`]] })}
    ${cartaoSecao('💬 Conversa', conversaDoPedido(p, true))}
    ${cartaoSecao('🛠️ Resolver sugestão', `${campoTexto(k, 'obs', 'Observação para o suporte técnico', { obrig: true, linhas: 15, max: LIM.linhas15, ph: 'Escreva aqui a observação...' })}
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-rs" data-id="${p.id}">🛠️ Enviar ao suporte técnico</button></div>`)}
    ${cartaoSecao('🕘 Histórico', blocoHistorico(p))}
    <div><a class="btn contorno" href="#/adm/sugestoes" data-voltar data-balao="voltar">← Voltar</a></div></main>`;
}
// ---- GRID 6 · protocolos atrasados ----
function grid6() {
  if (!pode('grid6')) return negado('grid6');
  const itens = S.pedidos.filter(atrasado).sort((a, b) => horasAberto(b) - horasAberto(a));
  const linhas = itens.map((p) => `<tr><td><b>${esc(p.protocolo)}</b></td><td>${esc(p.campos.modulo)}</td><td>T.I.</td>
    <td><span class="selo s-vermelho">${horasAberto(p) - PRAZO_TI_H} h</span></td><td>${pill(p)}</td>
    <td class="acoes"><div class="g-acoes">${botaoAbrir('t8/' + p.id + '?de=atrasados')}<button type="button" class="gb" data-act="cobrar" data-id="${p.id}"><span aria-hidden="true">🔔</span>Cobrar</button></div></td></tr>`);
  return cartao({ titulo: 'Protocolos atrasados (+48 h)', sub: 'Suporte · T.I. e ADM', largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${relogioBarra()}</div>
      ${tabela(['Protocolo', 'Módulo', 'Responsável', 'Atraso', 'Status', 'Ações'], linhas, `Nenhum protocolo passou de ${PRAZO_TI_H} h. Use "Simular +24 h" para testar.`)}
      <p class="sa-nota">Ao passar de ${PRAZO_TI_H} h, o protocolo entra aqui e a SU-11 vai à T.I. e à ADM uma vez. "Cobrar" manda a SU-11 de novo.</p>` });
}
// ---- caixa de avisos simulados ----
function avisosVisiveis() {
  const pa = perfil();
  return S.avisos.filter((a) => {
    if (a.sigilo && pa.papel !== 'principal') return false; // regra 9
    if (pa.papel === 'principal') return true;
    if (pa.papel === 'lider') return a.para_id === pa.lider;
    if (pa.papel === 'ti') return a.para_id === 'ti' || a.para_id === 'ti+adm';
    if (pa.papel === 'gestor') return a.para_id === 'gestor' || a.para_id === 'ti+adm';
    return false;
  }).sort((a, b) => b.ts - a.ts);
}
function telaAvisos() {
  const pa = perfil();
  const linhas = avisosVisiveis().map((a) => `<tr><td>${dataHora(a.ts)}</td><td><b>CÓD ${esc(MSG[a.codigo] ? MSG[a.codigo].atual.codigo : a.codigo)}</b> · ${esc(a.titulo)}</td>
    <td>${esc(a.para)}</td><td>${esc(a.canal)} <small>(simulado)</small></td><td class="sup-quebras">${esc(a.texto)}</td></tr>`);
  return cartao({ titulo: 'Caixa de avisos', sub: `Suporte · simulação · mensagens vindas do módulo Mensagens ADM · perfil: ${esc(pa.nome)}`, largo: true, voltar: '#/adm',
    corpo: `<div class="aviso">Nada foi enviado por WhatsApp, e-mail ou outro serviço. Aqui fica o que o módulo Mensagens ADM enviaria. ${pa.papel === 'principal' ? 'Você vê todos, inclusive os da ouvidoria.' : 'Os avisos da ouvidoria não aparecem para este perfil.'}</div>
      ${tabela(['Quando', 'Mensagem', 'Para', 'Canal', 'Texto'], linhas, 'Nenhum aviso para este perfil.')}` });
}

// ---- envios da ADM ----
// Clique duplo: o segundo clique no mesmo botão, logo depois do envio, é ignorado e o aviso de sucesso continua na tela.
// Aba antiga ou pedido já respondido por outra pessoa continuam mostrando a recusa.
let ULTIMO_ENVIO = { chave: '', em: 0 };
function envioFeito(acao, id) {
  clearTimeout(salvarTimer); // o texto enviado não volta a ser gravado como rascunho
  ULTIMO_ENVIO = { chave: acao + '|' + id, em: Date.now() };
  ApiSuporteArea.ignorarSegundoClique();
}
// Tira o rascunho antes de gravar o envio: gravado depois, outra aba aberta podia devolver o texto já enviado ao campo.
function tirarRascunho(k) {
  const r = rasc(k);
  delete S.rascunhos[chaveRasc(k)];
  return r;
}
// Cada envio só vale para o tipo de pedido dele: endereço ou botão trocado não responde nem encaminha outro tipo.
const TIPOS_DO_ENVIO = { 'enviar-t6': ['lider'], 'enviar-t7': ['lider'], 'enviar-t8': ['tecnico'], 'enviar-rs': ['sugestao'], 'enviar-rg': ['sugestao', 'ouvidoria'], 'enviar-lider': ['lider'] };
// Faz o envio com o texto digitado (r). Se o navegador não gravar, nada muda, o texto volta ao campo e o erro aparece nele.
function gravarEnvio(acao, id, k, campo, enviar) {
  ENVIANDO = true;
  let feito;
  try { feito = gravarOuDesfazer(() => enviar(tirarRascunho(k))); } finally { ENVIANDO = false; }
  if (feito) { envioFeito(acao, id); return feito; }
  if (feito === null) { ERROS = { [campo]: `${NAO_GRAVOU} Nada foi enviado. O seu texto continua na tela: tente de novo.` }; mostrarErros(); }
  return feito;
}
function enviarADM(acao, id) {
  if (ENVIANDO || (ULTIMO_ENVIO.chave === acao + '|' + id && Date.now() - ULTIMO_ENVIO.em < 1500)) return;
  const p = pedido(id); if (!p) return;
  if (!podeAtender(p)) { toast('Este perfil não atende este pedido.'); render(); return; }
  if (!TIPOS_DO_ENVIO[acao].includes(p.tipo)) { toast('Este envio não é deste tipo de pedido. Abra o chamado pela lista dele.'); render(); return; }
  if (ApiSuporteArea.concluido(p)) { toast(ApiSuporteArea.ERRO_CONCLUIDO); render(); return; }
  if (acao === 'enviar-t6') {
    const k = 't6-' + p.id;
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { mostrarErros(); return; }
    if (!gravarEnvio(acao, id, k, 'resposta', (r) => responder(p, papelResposta(), nomeQuem(), r.resposta.trim()))) return;
    toast('Resposta enviada. SU-10 ao corretor (simulação).'); render(); ApiSuporteArea.mostrarMensagemNova();
  }
  if (acao === 'enviar-t7') {
    const k = 't7-' + p.id;
    if (!podeIrTI(p)) { toast('Só o pedido respondido vai ao suporte técnico.'); location.hash = '#/adm/lider'; return; }
    if (!validar(k, [['modulo', 'Escolha o módulo.'], ...regraOutro(rasc(k), 'modulo', atendimento('tecnico').outro), ['problema', 'Escreva qual é o problema.']])) { mostrarErros(); return; }
    const t = gravarEnvio(acao, id, k, 'problema', (r) => encaminharTI(p, { modulo: valorOpcao(r, 'modulo', atendimento('tecnico').outro), problema: r.problema.trim(), obs: (r.obs || '').trim() }, nomeQuem()));
    if (!t) return;
    toast(`Protocolo ${t.protocolo} aberto na T.I. (SU-05, simulação).`); location.hash = '#/adm/lider';
  }
  if (acao === 'enviar-t8') {
    const k = 't8-' + p.id;
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { mostrarErros(); return; }
    if (!gravarEnvio(acao, id, k, 'resposta', (r) => responder(p, papelResposta(), nomeQuem(), r.resposta.trim()))) return;
    toast(`Resposta enviada · ${p.protocolo} RESPONDIDO. SU-10 ao corretor${p.origem_id ? ' e ao líder' : ''} (simulação).`); render(); ApiSuporteArea.mostrarMensagemNova();
  }
  if (acao === 'enviar-rs') {
    const k = 'rs-' + p.id;
    if (p.tipo !== 'sugestao' || !podeIrTI(p)) { toast('Esta sugestão já foi enviada ou mudou de situação.'); location.hash = '#/adm/sugestoes'; return; }
    if (!validar(k, [['obs', 'Escreva a observação para o suporte técnico.']])) { mostrarErros(); return; }
    const t = gravarEnvio(acao, id, k, 'obs', (r) => sugestaoParaTI(p, r.obs.trim(), nomeQuem()));
    if (!t) return;
    toast(`Enviada ao suporte técnico · protocolo ${t.protocolo} (simulação).`); location.hash = '#/adm/sugestoes';
  }
  if (acao === 'enviar-rg') {
    const k = 'rg-' + p.id;
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { mostrarErros(); return; }
    if (!gravarEnvio(acao, id, k, 'resposta', (r) => responder(p, papelResposta(), nomeQuem(), r.resposta.trim()))) return;
    toast('Resposta enviada. SU-10 ao corretor (simulação).'); render(); ApiSuporteArea.mostrarMensagemNova();
  }
  if (acao === 'enviar-lider') {
    const k = 'fl-' + p.id;
    if (!validar(k, [['mensagem', 'Escreva a mensagem ao líder.']])) { mostrarErros(); return; }
    const feito = gravarEnvio(acao, id, k, 'mensagem', (r) => mensagemAoLider(p, r.mensagem.trim()));
    if (feito === false) toast('Este perfil não pode falar com o líder neste pedido.');
    if (!feito) return;
    FALA_LIDER = '';
    toast('Mensagem enviada ao líder. O corretor não vê.'); render();
  }
}
// "Abrir" e "Responder" marcam EM ANÁLISE na primeira abertura. Se não gravar, o chamado abre como NOVA e o aviso aparece uma vez por abertura
// (a tela é redesenhada várias vezes e cada uma tenta de novo).
let ANALISE_AVISADA = '';
function marcarEmAnalise(p) {
  if (p && p.status === 'NOVA' && ((p.tipo === 'sugestao' && pode('grid3')) || (p.tipo === 'ouvidoria' && pode('grid4')))) {
    const feito = gravarOuDesfazer(() => { p.status = 'EM ANÁLISE'; p.historico.push({ ts: agora(), quem: nomeQuem(), acao: 'Aberto para análise · EM ANÁLISE' }); return true; });
    if (!feito && ANALISE_AVISADA !== p.id) { ANALISE_AVISADA = p.id; toast(`${NAO_GRAVOU} O chamado não foi marcado como EM ANÁLISE.`); }
  }
}
// Pedido ao líder (30/12/2026) e problema técnico: ABERTO vira EM ATENDIMENTO quando quem pode responder abre o chamado, por qualquer
// botão. Quem só lê não marca.
// O prazo de 48 h, que só o técnico tem, não muda aqui: só conta de novo depois de uma resposta. Vale uma vez por abertura: se a resposta de quem pediu
// chegar com o chamado já aberto na tela, ele fica ABERTO até alguém abrir de novo.
let ABERTURA = '';
function marcarEmAtendimento(p) {
  if (!p || (p.tipo !== 'tecnico' && p.tipo !== 'lider') || !podeAtender(p)) return;
  const abertura = p.id + '|' + S.perfil_adm;
  if (ABERTURA === abertura) return;
  if (p.status === 'ABERTO') {
    const feito = gravarOuDesfazer(() => { p.status = 'EM ATENDIMENTO'; p.historico.push({ ts: agora(), quem: nomeQuem(), acao: 'Aberto para atendimento · EM ATENDIMENTO' }); return true; });
    if (!feito) {
      if (ANALISE_AVISADA !== p.id) { ANALISE_AVISADA = p.id; toast(`${NAO_GRAVOU} O chamado não foi marcado como EM ATENDIMENTO.`); }
      return;
    }
  }
  ABERTURA = abertura;
}
function cobrar(id) {
  const p = pedido(id); if (!p || !atrasado(p)) return;
  const feito = gravarOuAvisar(`${p.protocolo} não foi cobrado: tente de novo.`, () => {
    aviso('SU-11', p); p.su11_ts = agora(); p.historico.push({ ts: agora(), quem: nomeQuem(), acao: 'Cobrar · SU-11 de novo à T.I. e ADM' });
  });
  if (feito) toast(`SU-11 reenviada para ${p.protocolo} (simulação).`);
  render();
}
