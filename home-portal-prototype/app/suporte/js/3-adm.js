// ===== MÓDULO SUPORTE v2 · ÁREAS DE TRABALHO NA ADM (líder, T.I., gestor, principal gestor) =====
// Entrada protegida pelo mesmo PIN 121212 dos módulos ADM (mesma sessão: lovesale_previa_adm_entrada_v1).
'use strict';

// ---- PIN (mesmas regras dos módulos: 3 erros bloqueiam 15 min; sessão de 15 min sem uso) ----
const CHAVE_ENTRADA = 'lovesale_previa_adm_entrada_v1';
const PIN_DEMO = '121212', PIN_TENTATIVAS = 3, PIN_BLOQUEIO_MIN = 15, PIN_SESSAO_MIN = 15;
let PIN_ERRO = '';
const entrada = () => { try { return JSON.parse(localStorage.getItem(CHAVE_ENTRADA)) || {}; } catch (e) { return {}; } };
const entradaGravar = (o) => { try { localStorage.setItem(CHAVE_ENTRADA, JSON.stringify(o)); } catch (e) {} };
const pinValido = () => { const st = entrada(); return !!(st.ate && Date.now() < st.ate); };
function pinRenovar() { const st = entrada(); if (st.ate && Date.now() < st.ate) { st.ate = Date.now() + PIN_SESSAO_MIN * 60000; entradaGravar(st); } }
function telaPin() {
  const st = entrada(); const bloq = st.bloqueadoAte && Date.now() < st.bloqueadoAte;
  return cartao({ titulo: 'SUPORTE · ÁREA DE TRABALHO ADM', sub: 'Acesso restrito · senha master da ADM', voltar: RAIZ_PORTAL + 'dashboard-adm/index.html#/setor/suporte', semDuo: true,
    corpo: `<div class="restrito-box" style="padding-top:6px"><div class="ico" aria-hidden="true">🔐</div><h2 style="color:var(--azul);margin:4px 0">SENHA MASTER</h2>
      <p>Para responder pedidos de suporte, digite a senha master da ADM.</p></div>
      ${bloq ? `<p class="msg-erro" role="alert">Acesso bloqueado depois de ${PIN_TENTATIVAS} erros. Tente de novo em ${Math.ceil((st.bloqueadoAte - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</p>` : `
      <label class="rot-campo" for="pin">Senha master <span class="ast">*</span></label>
      <input class="campo${PIN_ERRO ? ' erro' : ''}" id="pin" type="password" value="${PIN_DEMO}" inputmode="numeric" autocomplete="off" maxlength="6" aria-describedby="pin-dica${PIN_ERRO ? ' pin-erro' : ''}">
      <small id="pin-dica" class="conta" style="text-align:left">PIN de 6 dígitos · na prévia, o PIN de demonstração já vem preenchido: é só clicar no botão abaixo</small>
      ${PIN_ERRO ? `<p class="msg-erro" id="pin-erro" role="alert">${esc(PIN_ERRO)}</p>` : ''}
      <button type="button" class="bt-principal" data-act="pin-ok">ENTRAR</button>`}
      <p style="font-size:12px;color:var(--apoio)">Tentativas restantes: <b>${bloq ? 0 : PIN_TENTATIVAS - (st.erros || 0)}</b>. Sem uso por ${PIN_SESSAO_MIN} minutos, pede a senha de novo. A mesma senha vale para Mensagens, Termos e Contratos.</p>` });
}
function pinConferir() {
  const st = entrada(); if (st.bloqueadoAte && Date.now() < st.bloqueadoAte) { render(); return; }
  const v = (document.getElementById('pin')?.value || '').trim();
  if (!/^\d{6}$/.test(v)) { PIN_ERRO = 'Digite os 6 dígitos da senha master.'; render(); document.getElementById('pin')?.focus(); return; }
  if (v === PIN_DEMO) { entradaGravar({ ate: Date.now() + PIN_SESSAO_MIN * 60000, erros: 0 }); PIN_ERRO = ''; render(); toast('Senha master confirmada (simulação).'); return; }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= PIN_TENTATIVAS) { st.bloqueadoAte = Date.now() + PIN_BLOQUEIO_MIN * 60000; st.erros = 0; PIN_ERRO = ''; } else PIN_ERRO = 'Senha master errada. A área continua fechada.';
  entradaGravar(st); render(); document.getElementById('pin')?.focus();
}

// ---- perfil simulado e permissões ----
const perfil = () => PERFIS_ADM[S.perfil_adm] || PERFIS_ADM.principal;
const pode = (grid) => ACESSO[grid].includes(perfil().papel);
const negado = (grid, voltar = '#/adm') => restrito(`O perfil "${perfil().nome}" não abre este grid`,
  grid === 'grid4' ? 'A ouvidoria é sigilosa: só o principal gestor vê (regra 9). Nem a ADM nem o líder têm acesso.' : `Quem abre: ${ACESSO[grid].map((p) => ({ lider: 'líder de vendas', ti: 'T.I.', gestor: 'gestor da ADM', principal: 'principal gestor' }[p])).join(', ')}. Troque o perfil na faixa de cima (simulação).`, voltar, 'ADM');
// pedidos do grid 1 que o perfil vê: líder só a própria equipe; principal gestor, todos
const doLider = (p) => p.tipo === 'lider' && (perfil().papel === 'principal' || p.lider_id === perfil().lider);
const nomeQuem = () => ({ lider: 'Líder ' + (LIDERES[perfil().lider] || {}).nome, ti: 'T.I.', gestor: 'Gestor da ADM', principal: 'Armando Ferrari Neto' }[perfil().papel]);
const papelResposta = () => ({ lider: 'Líder', ti: 'T.I.', gestor: 'Gestor', principal: 'Gestor' }[perfil().papel]);

function relogioBarra() {
  return `<span class="relogio">🕒 Relógio da prévia: ${S.horas_extra ? '+' + S.horas_extra + ' h' : 'hora real'}</span>
    <button type="button" class="bt-acao" data-act="mais24">⏩ Simular +24 h</button>
    ${S.horas_extra ? '<button type="button" class="bt-acao" data-act="zerar-relogio">Voltar à hora real</button>' : ''}`;
}
const origemGrid = (origem, destino) => `<span class="origem">ORIGEM DO GRID: ${origem} · ÁREAS DE TRABALHO DE DESTINO: ${destino}</span>`;
function tabela(cab, linhas, vazio) {
  return `<div class="tabela-wrap"><table class="grid"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.join('') || `<tr><td colspan="${cab.length}" class="vazio">${vazio}</td></tr>`}</tbody></table></div>`;
}

// ---- visão geral (item "Suporte · visão geral" do grupo Suporte) ----
function telaHub() {
  const ouv = pode('grid4');
  const cards = [
    ['grid1', '#/adm/lider', 'Grid 1 · Pedidos da minha equipe', 'Líder de vendas · menu: Suporte › Pedidos aos líderes', S.pedidos.filter((p) => p.tipo === 'lider' && /ABERTO/.test(p.status) && (perfil().papel !== 'lider' || p.lider_id === perfil().lider)).length],
    ['grid2', '#/adm/ti', 'Grid 2 · Suporte técnico (grid padrão)', 'T.I. · menu: Suporte › Protocolos técnicos (T.I.)', S.pedidos.filter(tecnicoEmAberto).length],
    ['grid3', '#/adm/sugestoes', 'Grid 3 · Sugestões de melhoria', 'Gestor (e T.I. ???) · menu: Suporte › Sugestões de melhorias', S.pedidos.filter((p) => p.tipo === 'sugestao' && /NOVA|ANÁLISE/.test(p.status)).length],
    ['grid4', '#/adm/ouvidoria', 'Grid 4 · Ouvidoria sigilosa', 'Só o principal gestor · menu: Suporte › Denúncias de condutas', ouv ? S.pedidos.filter((p) => p.tipo === 'ouvidoria' && /NOVA|ANÁLISE/.test(p.status)).length : '🔒'],
    ['grid6', '#/adm/atrasados', 'Grid 6 · Protocolos atrasados', 'ADM interna · menu: Suporte › Protocolos atrasados (+48 h)', S.pedidos.filter(atrasado).length],
  ];
  return cartao({ titulo: 'SUPORTE · RESPOSTAS NA ADM', sub: `Suporte · áreas de trabalho · perfil: ${esc(perfil().nome)}`, largo: true, voltar: RAIZ_PORTAL + 'dashboard-adm/index.html#/setor/suporte', p: 'ADM',
    corpo: `<div class="barra-grid"><span class="origem">Os grids ficam no grupo Suporte do menu ADM, logo abaixo de Marketing (reunião de 14/12/2026). Esta página reúne os atalhos. Números = pedidos em aberto.</span>${relogioBarra()}</div>
      <div class="hub">${cards.map(([g, href, t, d, n]) => `<div class="hub-card${pode(g) ? '' : ' restrito'}"><h3>${t}</h3><p>${d}</p><span class="num">${n}</span>
        ${pode(g) ? `<a class="bt-acao cheio" href="${href}" data-balao="abrir-grid">Abrir</a>` : '<span class="pill fechado">sem acesso neste perfil</span>'}</div>`).join('')}
        <div class="hub-card"><h3>Caixa de avisos (simulação)</h3><p>Mensagens SU-02, 05, 07, 09, 10 e 11 que o módulo Mensagens ADM enviaria. Nada sai de verdade.</p><span class="num">${avisosVisiveis().length}</span><a class="bt-acao cheio" href="#/adm/avisos" data-balao="abrir-avisos">Abrir</a></div>
      </div>
      <div class="barra-grid" style="margin-top:14px"><span class="origem">Dados fictícios, só neste navegador. "Restaurar exemplos" volta aos pedidos de exemplo (não mexe nos Testes do Armando).</span>
        <button type="button" class="bt-acao vermelho-b" data-act="restaurar">Restaurar exemplos</button></div>` });
}

// ---- GRID 1 · líder ----
function grid1() {
  if (!pode('grid1')) return negado('grid1');
  const itens = S.pedidos.filter(doLider).sort((a, b) => b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id); const aberto = /ABERTO/.test(p.status);
    return `<tr><td data-l="Data">${dataCurta(p.criado_ts)}</td><td data-l="Corretor">${esc(c.nome)}</td><td data-l="Cidade">${esc(c.cidade)}</td>
      <td data-l="Pedido">${esc(resumo(p.campos.pedido))}</td><td data-l="Status">${pill(p.status, p)}${p.encaminhado_para ? ` <small>${esc(pedido(p.encaminhado_para).protocolo)}</small>` : ''}</td>
      <td data-l="Ações"><div class="acoes g-acoes">${aberto ? `<a class="gb prim" href="#/adm/t6/${p.id}"><span aria-hidden="true">✉️</span>Responder</a><a class="gb" href="#/adm/t7/${p.id}"><span aria-hidden="true">🛠️</span>Enviar à T.I.</a>` : `<a class="gb" href="#/adm/t6/${p.id}"><span aria-hidden="true">👁️</span>Ver</a>`}</div></td></tr>`; });
  return cartao({ titulo: 'PEDIDOS DE SUPORTE DA MINHA EQUIPE', sub: `Suporte · grid 1 · ${esc(perfil().nome)}`, largo: true, voltar: '#/adm', p: 'Grid 1',
    corpo: `<div class="barra-grid">${origemGrid('Opção 1 (tela 2)', 'Área de trabalho do líder de vendas')}</div>
      ${tabela(['Data', 'Corretor', 'Cidade', 'Pedido', 'Status', 'Ações'], linhas, 'Nenhum pedido da equipe.')}` });
}
// ---- TELA 6 · resposta do líder ----
function tela6(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só responde os pedidos dos corretores da própria equipe.', '#/adm/lider', 'ADM');
  const c = corretor(p.corretor_id); const k = 't6-' + p.id; const aberto = /ABERTO/.test(p.status);
  return cartao({ tela: 6, titulo: 'RESPOSTA DO LÍDER AO CORRETOR', sub: 'Suporte · tela 6 de 8 · Área de trabalho do líder · opções 1 e 2', voltar: '#/adm/lider', p: 'P6',
    corpo: `${info()}${trava('Pedido do corretor', `${esc(c.nome)} · ${esc(c.cidade)} · ${dataHora(p.criado_ts)}<br>${esc(p.campos.pedido)}<small>resposta por: ${esc(p.campos.resposta_por)}</small>`)}
      ${p.respostas.length ? `<span class="rot-campo">Respostas já enviadas</span>${blocoRespostas(p)}` : ''}
      ${aberto ? `${campoTexto(k, 'resposta', 'Resposta ao corretor', { obrig: true })}
      <p class="vermelho">O corretor recebe aviso de que a resposta chegou.</p>
      <a class="opcao" href="#/adm/t7/${p.id}"><b>🛠️ Enviar ao suporte técnico</b><span>quando o líder não souber resolver</span></a>
      <button type="button" class="bt-principal" data-act="enviar-t6" data-id="${p.id}">ENVIAR RESPOSTA</button>`
      : `<div class="aviso-amarelo">Pedido ${esc(p.status)}. ${p.status === 'ENCAMINHADO À T.I.' ? 'A T.I. responde pelo protocolo.' : 'Se o corretor responder NÃO em "Resolveu?", ele volta aberto para você.'}</div>`}
      <span class="rot-campo">Histórico</span>${blocoHistorico(p)}` });
}
// ---- TELA 7 · líder envia ao suporte técnico ----
function tela7(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só encaminha pedidos dos corretores da própria equipe.', '#/adm/lider', 'ADM');
  if (!/ABERTO/.test(p.status)) return restrito('Este pedido não está aberto', `Status atual: ${p.status}.`, '#/adm/t6/' + p.id, 'ADM');
  const k = 't7-' + p.id;
  return cartao({ tela: 7, titulo: 'LÍDER ENVIA AO SUPORTE TÉCNICO', sub: 'Suporte · tela 7 de 8 · Abre quando o líder clica ENVIAR AO SUPORTE TÉCNICO', voltar: '#/adm/t6/' + p.id, p: 'P7',
    corpo: `${info()}${trava('Pedido do corretor', `${esc(corretor(p.corretor_id).nome)} · ${esc(resumo(p.campos.pedido, 90))}`)}
      ${campoRadio(k, 'modulo', 'Qual módulo?', MODULOS_APP, { obrig: true })}
      ${campoTexto(k, 'problema', 'Qual o problema?', { obrig: true, linhas: 2, max: LIM.linhas2 })}
      ${campoTexto(k, 'obs', 'Mais observações', { linhas: 2, max: LIM.linhas2 })}
      <p class="vermelho">Gera protocolo SUP-${String(S.seq_sup + 1).padStart(4, '0')} e vai ao grid padrão da área de tecnologia.</p>
      <button type="button" class="bt-principal" data-act="enviar-t7" data-id="${p.id}">ENVIAR À T.I.</button>` });
}
// ---- GRID 2 · suporte técnico (grid padrão) ----
function grid2() {
  if (!pode('grid2')) return negado('grid2');
  const itens = S.pedidos.filter((p) => p.tipo === 'tecnico').sort((a, b) => (tecnicoEmAberto(b) - tecnicoEmAberto(a)) || b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id);
    return `<tr><td data-l="Protocolo"><b>${esc(p.protocolo)}</b>${p.origem_id ? ' <small>via líder</small>' : ''}</td><td data-l="Módulo">${esc(p.campos.modulo)}</td>
      <td data-l="Corretor">${esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.')}</td>
      <td data-l="Aberto há">${tecnicoEmAberto(p) ? `${horasAberto(p)} h${atrasado(p) ? ' <span class="pill atraso">+48 h</span>' : ''}` : '—'}</td>
      <td data-l="Status">${pill(p.status, p)}</td>
      <td data-l="Ações"><div class="acoes g-acoes"><a class="gb" href="#/adm/t8/${p.id}?ver=1" data-balao="abrir-pedido"><span aria-hidden="true">📂</span>Abrir</a>${tecnicoEmAberto(p) ? `<a class="gb prim" href="#/adm/t8/${p.id}"><span aria-hidden="true">✉️</span>Responder</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: 'SUPORTE TÉCNICO · GRID PADRÃO', sub: 'Suporte · grid 2 · menu: Suporte › Protocolos técnicos (T.I.)', largo: true, voltar: '#/adm', p: 'Grid 2',
    corpo: `<div class="barra-grid">${origemGrid('Opção 2 (tela 3) e envio do líder (tela 7)', 'Área de trabalho de tecnologia · grid que já existe (não criar grid novo)')}${relogioBarra()}</div>
      ${tabela(['Protocolo', 'Módulo', 'Corretor', 'Aberto há', 'Status', 'Ações'], linhas, 'Nenhum protocolo.')}` });
}
// ---- TELA 8 · resposta da T.I. ----
function tela8(id, soVer) {
  const p = pedido(id);
  if (!pode('grid2')) return negado('grid2');
  if (!p || p.tipo !== 'tecnico') return restrito('Protocolo não encontrado', 'Volte ao grid padrão de suporte técnico.', '#/adm/ti', 'ADM');
  const k = 't8-' + p.id; const r = rasc(k); if (!r.status) r.status = p.status === 'ABERTO' ? 'Em atendimento' : (p.status === 'RESPONDIDO' ? 'Respondido' : 'Respondido');
  const c = corretor(p.corretor_id);
  const pedidoTxt = `${esc(p.campos.modulo)} · ${esc(p.campos.problema || p.campos.descricao)}${p.campos.obs ? '<br>Obs.: ' + esc(p.campos.obs) : ''}<small>${(p.anexos || []).length} print(s) · ${esc(p.campos.aparelho ? p.campos.aparelho + ' · ' + p.campos.versao : 'celular não informado (aberto pelo líder)')} · corretor ${esc(c.nome)}${p.origem_id ? ' · veio do líder ' + esc((liderDe(p.corretor_id) || {}).nome || '') : ''}</small>`;
  return cartao({ tela: 8, titulo: 'RESPOSTA DA T.I.', sub: 'Suporte · tela 8 de 8 · Área de trabalho de tecnologia', voltar: '#/adm/ti', p: 'P8',
    corpo: `${info()}${trava('Protocolo · status', `${esc(p.protocolo)} · ${esc(p.status)}${tecnicoEmAberto(p) ? ` <small>aberto há ${horasAberto(p)} h${atrasado(p) ? ' · passou de 48 h (SU-11 enviada)' : ''}</small>` : ''}`)}
      ${trava('Pedido', pedidoTxt)}
      ${(p.anexos || []).length ? listaAnexos(p.anexos) : ''}
      ${p.respostas.length ? `<span class="rot-campo">Respostas já enviadas</span>${blocoRespostas(p)}` : ''}
      ${soVer || !tecnicoEmAberto(p) ? `${!tecnicoEmAberto(p) ? `<div class="aviso-amarelo">Protocolo ${esc(p.status)}. Se o corretor responder NÃO em "Resolveu?", ele volta ABERTO.</div>` : `<a class="bt-principal" href="#/adm/t8/${p.id}">RESPONDER</a>`}`
      : `${campoRadio(k, 'status', 'Status', ['Aberto', 'Em atendimento', 'Respondido'], { obrig: true })}
      ${campoTexto(k, 'resposta', 'Resposta ao corretor (e ao líder, se veio dele)', { obrig: true })}
      <button type="button" class="bt-principal" data-act="enviar-t8" data-id="${p.id}">ENVIAR RESPOSTA</button>`}
      <span class="rot-campo">Histórico</span>${blocoHistorico(p)}` });
}
// ---- GRID 3 · sugestões / GRID 4 · ouvidoria ----
function grid34(tipo) {
  const g = tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const itens = S.pedidos.filter((p) => p.tipo === tipo).sort((a, b) => b.criado_ts - a.criado_ts);
  const sug = tipo === 'sugestao';
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id); const aberto = /NOVA|ANÁLISE/.test(p.status);
    return `<tr><td data-l="Data">${dataCurta(p.criado_ts)}</td><td data-l="Corretor">${sug ? esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.') : '(sigiloso)'}</td>
      ${sug ? `<td data-l="Área">${esc(p.campos.parte || '—')}</td><td data-l="Sugestão">${esc(resumo(p.campos.sugestao))}</td>` : `<td data-l="Relato">${esc(resumo(p.campos.relato, 30))}</td><td data-l="Retorno">${esc(p.campos.retorno)}</td>`}
      <td data-l="Situação">${pill(p.status, p)}</td>
      <td data-l="Ações"><div class="acoes g-acoes"><a class="gb" href="#/adm/resp/${p.id}?ver=1" data-balao="${sug ? 'analisar-sugestao' : 'abrir-denuncia'}"><span aria-hidden="true">${sug ? '🔎' : '📂'}</span>${sug ? 'Analisar' : 'Abrir'}</a>${aberto ? `<a class="gb prim" href="#/adm/resp/${p.id}"><span aria-hidden="true">✉️</span>Responder</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: sug ? 'SUGESTÕES DE MELHORIA' : 'OUVIDORIA · SIGILOSA', sub: `Suporte · grid ${sug ? 3 : 4} · ${sug ? 'gestor' : 'somente o principal gestor'}`, largo: true, voltar: '#/adm', p: sug ? 'Grid 3' : 'Grid 4',
    corpo: `<div class="barra-grid">${sug ? origemGrid('Opção 3 (tela 4)', 'Área de trabalho do gestor (e T.I. ??? · pendência 3)') : origemGrid('Opção 4 (tela 5)', 'Somente o principal gestor')}</div>
      ${tabela(sug ? ['Data', 'Corretor', 'Área', 'Sugestão', 'Situação', 'Ações'] : ['Data', 'Corretor', 'Relato', 'Retorno', 'Situação', 'Ações'], linhas, 'Nada por aqui.')}` });
}
// resposta do gestor (sugestão) ou do principal gestor (ouvidoria): mesmo padrão da tela 6 (5 linhas, SU-10)
function telaRespGestor(id, soVer) {
  const p = pedido(id);
  if (!p || (p.tipo !== 'sugestao' && p.tipo !== 'ouvidoria')) return restrito('Pedido não encontrado', 'Volte à visão geral.', '#/adm', 'ADM');
  const g = p.tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const sug = p.tipo === 'sugestao'; const c = corretor(p.corretor_id); const k = 'rg-' + p.id; const aberto = /NOVA|ANÁLISE/.test(p.status);
  return cartao({ titulo: sug ? 'ANÁLISE DA SUGESTÃO' : 'OUVIDORIA · ABRIR E RESPONDER', sub: `Suporte · grid ${sug ? 3 : 4} · ${sug ? 'resposta do gestor' : 'só o principal gestor vê'}`, voltar: sug ? '#/adm/sugestoes' : '#/adm/ouvidoria', p: sug ? 'Grid 3' : 'Grid 4',
    corpo: `${info()}${trava(sug ? 'Corretor · cidade' : 'Corretor (sigiloso · só você vê)', esc(c.nome + ' · ' + c.cidade) + ` <small>${dataHora(p.criado_ts)}</small>`)}
      ${camposDoPedido(p)}
      ${sug ? '' : `<span class="rot-campo">Provas anexadas</span>${listaAnexos(p.anexos)}`}
      ${p.respostas.length ? `<span class="rot-campo">Respostas já enviadas</span>${blocoRespostas(p)}` : ''}
      ${aberto && !soVer ? `${campoTexto(k, 'resposta', 'Resposta ao corretor', { obrig: true })}
        <p class="vermelho">O corretor recebe aviso de que a resposta chegou (${esc(p.campos.retorno || 'área de trabalho')}).</p>
        <button type="button" class="bt-principal" data-act="enviar-rg" data-id="${p.id}">ENVIAR RESPOSTA</button>`
      : aberto ? `<a class="bt-principal" href="#/adm/resp/${p.id}">RESPONDER</a>` : `<div class="aviso-amarelo">Situação: ${esc(p.status)}.</div>`}
      <span class="rot-campo">Histórico</span>${blocoHistorico(p)}` });
}
// ---- GRID 6 · protocolos atrasados ----
function grid6() {
  if (!pode('grid6')) return negado('grid6');
  const itens = S.pedidos.filter(atrasado).sort((a, b) => horasAberto(b) - horasAberto(a));
  const linhas = itens.map((p) => `<tr><td data-l="Protocolo"><b>${esc(p.protocolo)}</b></td><td data-l="Módulo">${esc(p.campos.modulo)}</td><td data-l="Responsável">T.I.</td>
    <td data-l="Atraso"><span class="pill atraso">${horasAberto(p) - PRAZO_TI_H} h</span></td><td data-l="Status">${pill(p.status, p)}</td>
    <td data-l="Ações"><div class="acoes g-acoes"><button type="button" class="gb" data-act="cobrar" data-id="${p.id}"><span aria-hidden="true">🔔</span>Cobrar</button>${pode('grid2') ? `<a class="gb prim" href="#/adm/t8/${p.id}" data-balao="abrir-pedido"><span aria-hidden="true">📂</span>Abrir</a>` : ''}</div></td></tr>`);
  return cartao({ titulo: 'PROTOCOLOS ATRASADOS', sub: 'Suporte · grid 6 · menu: Suporte › Protocolos atrasados (+48 h)', largo: true, voltar: '#/adm', p: 'Grid 6',
    corpo: `<div class="barra-grid">${origemGrid(`Protocolo com mais de ${PRAZO_TI_H} h (horas corridas, provisório)`, 'ADM interna · setor ???')}${relogioBarra()}</div>
      ${tabela(['Protocolo', 'Módulo', 'Responsável', 'Atraso', 'Status', 'Ações'], linhas, `Nenhum protocolo passou de ${PRAZO_TI_H} h. Use "Simular +24 h" para testar.`)}
      <p style="font-size:12px;color:var(--apoio)">Ao passar de ${PRAZO_TI_H} h, o protocolo entra aqui e a SU-11 vai à T.I. e à ADM uma vez. "Cobrar" manda a SU-11 de novo.</p>` });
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
  const linhas = avisosVisiveis().map((a) => `<tr><td data-l="Quando">${dataHora(a.ts)}</td><td data-l="Mensagem"><b>${a.codigo}</b> · ${esc(a.titulo)}</td>
    <td data-l="Para">${esc(a.para)}</td><td data-l="Canal">${esc(a.canal)} <small>(simulado)</small></td><td data-l="Texto" style="white-space:pre-wrap">${esc(a.texto)}</td></tr>`);
  return cartao({ titulo: 'CAIXA DE AVISOS · SIMULAÇÃO', sub: `Suporte · mensagens SU vindas do módulo Mensagens ADM · perfil: ${esc(pa.nome)}`, largo: true, voltar: '#/adm', p: 'Avisos',
    corpo: `<div class="aviso-amarelo">Nada foi enviado por WhatsApp, e-mail ou outro serviço. Aqui fica o que o módulo Mensagens ADM enviaria. ${pa.papel === 'principal' ? 'Você vê todos, inclusive os da ouvidoria.' : 'Os avisos da ouvidoria não aparecem para este perfil (regra 9).'}</div>
      ${tabela(['Quando', 'Mensagem', 'Para', 'Canal', 'Texto'], linhas, 'Nenhum aviso para este perfil.')}` });
}

// ---- envios da ADM ----
function enviarADM(acao, id) {
  if (ENVIANDO) return;
  const p = pedido(id); if (!p) return;
  if (acao === 'enviar-t6') {
    const k = 't6-' + p.id;
    if (!/ABERTO/.test(p.status)) { toast('Este pedido já foi respondido ou encaminhado.'); render(); return; }
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; responder(p, 'Líder', nomeQuem(), rasc(k).resposta.trim(), 'RESPONDIDO'); delete S.rascunhos[k]; salvar(); ENVIANDO = false;
    toast('Resposta enviada. SU-10 ao corretor (simulação).'); location.hash = '#/adm/lider';
  }
  if (acao === 'enviar-t7') {
    const k = 't7-' + p.id;
    if (!/ABERTO/.test(p.status)) { toast('Este pedido já foi respondido ou encaminhado.'); location.hash = '#/adm/lider'; return; }
    if (!validar(k, [['modulo', 'Escolha o módulo.'], ['problema', 'Escreva qual é o problema.']])) { render(); focarErro(); return; }
    ENVIANDO = true; const r = rasc(k); const t = encaminharTI(p, { modulo: r.modulo, problema: r.problema.trim(), obs: (r.obs || '').trim() }, nomeQuem()); delete S.rascunhos[k]; salvar(); ENVIANDO = false;
    toast(`Protocolo ${t.protocolo} aberto no grid padrão da T.I. (SU-05, simulação).`); location.hash = '#/adm/lider';
  }
  if (acao === 'enviar-t8') {
    const k = 't8-' + p.id;
    if (!tecnicoEmAberto(p)) { toast('Este protocolo já foi respondido.'); location.hash = '#/adm/ti'; return; }
    if (!validar(k, [['status', 'Escolha o status.'], ['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; const r = rasc(k); const st = { 'Aberto': 'ABERTO', 'Em atendimento': 'EM ATENDIMENTO', 'Respondido': 'RESPONDIDO' }[r.status];
    responder(p, 'T.I.', nomeQuem(), r.resposta.trim(), st); delete S.rascunhos[k]; salvar(); ENVIANDO = false;
    toast(`Resposta enviada · ${p.protocolo} ${st}. SU-10 ao corretor${p.origem_id ? ' e ao líder' : ''} (simulação).`); location.hash = '#/adm/ti';
  }
  if (acao === 'enviar-rg') {
    const k = 'rg-' + p.id;
    if (!/NOVA|ANÁLISE/.test(p.status)) { toast('Este pedido já foi respondido.'); render(); return; }
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; responder(p, papelResposta(), nomeQuem(), rasc(k).resposta.trim(), 'RESPONDIDA'); delete S.rascunhos[k]; salvar(); ENVIANDO = false;
    toast('Resposta enviada. SU-10 ao corretor (simulação).'); location.hash = p.tipo === 'sugestao' ? '#/adm/sugestoes' : '#/adm/ouvidoria';
  }
}
// "Analisar" / "Abrir" marcam EM ANÁLISE na primeira abertura
function marcarEmAnalise(p) {
  if (p && p.status === 'NOVA' && ((p.tipo === 'sugestao' && pode('grid3')) || (p.tipo === 'ouvidoria' && pode('grid4')))) {
    p.status = 'EM ANÁLISE'; p.historico.push({ ts: agora(), quem: nomeQuem(), acao: 'Aberto para análise · EM ANÁLISE' }); salvar();
  }
}
function cobrar(id) {
  const p = pedido(id); if (!p || !atrasado(p)) return;
  aviso('SU-11', p); p.su11_ts = agora(); p.historico.push({ ts: agora(), quem: nomeQuem(), acao: 'Cobrar · SU-11 de novo à T.I. e ADM' }); salvar();
  toast(`SU-11 reenviada para ${p.protocolo} (simulação).`); render();
}
