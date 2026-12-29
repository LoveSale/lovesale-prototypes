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
  if (v === PIN_DEMO) { entradaGravar({ ate: Date.now() + PIN_SESSAO_MIN * 60000, erros: 0 }); PIN_ERRO = ''; render(); toast('Senha master confirmada (simulação).'); return; }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= PIN_TENTATIVAS) { st.bloqueadoAte = Date.now() + PIN_BLOQUEIO_MIN * 60000; st.erros = 0; PIN_ERRO = ''; } else PIN_ERRO = 'Senha master errada. A área continua fechada.';
  entradaGravar(st); render(); document.getElementById('pin')?.focus();
}

// ---- perfil simulado e permissões ----
const perfil = () => PERFIS_ADM[S.perfil_adm] || PERFIS_ADM.principal;
const pode = (grid) => ACESSO[grid].includes(perfil().papel);
const negado = (grid, voltar = '#/adm') => restrito(`O perfil "${perfil().nome}" não abre este grid`,
  grid === 'grid4' ? 'A ouvidoria é sigilosa: só o principal gestor vê (regra 9). Nem a ADM nem o líder têm acesso.' : `Quem abre: ${ACESSO[grid].map((p) => ({ lider: 'líder de vendas', ti: 'T.I.', gestor: 'gestor da ADM', principal: 'principal gestor' }[p])).join(', ')}. Troque o perfil em "Ver como" (simulação).`, voltar);
// pedidos do grid 1 que o perfil vê: líder só a própria equipe; principal gestor, todos
const doLider = (p) => p.tipo === 'lider' && (perfil().papel === 'principal' || p.lider_id === perfil().lider);
const nomeQuem = () => ({ lider: 'Líder ' + (LIDERES[perfil().lider] || {}).nome, ti: 'T.I.', gestor: 'Gestor da ADM', principal: 'Armando Ferrari Neto' }[perfil().papel]);
const papelResposta = () => ({ lider: 'Líder', ti: 'T.I.', gestor: 'Gestor', principal: 'Gestor' }[perfil().papel]);

function relogioBarra() {
  return `<span class="selo s-amarelo">🕒 Relógio da prévia: ${S.horas_extra ? '+' + S.horas_extra + ' h' : 'hora real'}</span>
    <button type="button" class="mini" data-act="mais24">⏩ Simular +24 h</button>
    ${S.horas_extra ? '<button type="button" class="mini" data-act="zerar-relogio">Voltar à hora real</button>' : ''}`;
}
const origemGrid = (origem, destino) => `<span class="sa-nota sup-origem">ORIGEM DO GRID: ${origem} · ÁREAS DE TRABALHO DE DESTINO: ${destino}</span>`;
function tabela(cab, linhas, vazio) {
  return `<div class="tabwrap"><table class="gadv"><thead><tr>${cab.map((c) => `<th${c === 'Ações' ? ' class="acoes"' : ''}>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.join('') || `<tr><td colspan="${cab.length}" class="vazio-t">${vazio}</td></tr>`}</tbody></table></div>`;
}

// ---- visão geral (item "Visão geral" do grupo Suporte) ----
function telaHub() {
  const ouv = pode('grid4');
  const cards = [
    ['grid6', '#/adm/atrasados', 'Protocolos atrasados', 'ADM interna · menu: Suporte › Protocolos atrasados (+48 h)', S.pedidos.filter(atrasado).length],
    ['grid1', '#/adm/lider', 'Pedidos da minha equipe', 'Líder de vendas · menu: Suporte › Falar com o líder', S.pedidos.filter((p) => p.tipo === 'lider' && /ABERTO/.test(p.status) && (perfil().papel !== 'lider' || p.lider_id === perfil().lider)).length],
    ['grid2', '#/adm/ti', 'Suporte técnico', 'T.I. · menu: Suporte › Problema técnico', S.pedidos.filter(tecnicoEmAberto).length],
    ['grid3', '#/adm/sugestoes', 'Sugestões de melhoria', 'Gestor (e T.I. ???) · menu: Suporte › Sugestões de melhorias', S.pedidos.filter((p) => p.tipo === 'sugestao' && /NOVA|ANÁLISE/.test(p.status)).length],
    ['grid4', '#/adm/ouvidoria', 'Ouvidoria sigilosa', 'Só o principal gestor · menu: Suporte › Denúncias de condutas', ouv ? S.pedidos.filter((p) => p.tipo === 'ouvidoria' && /NOVA|ANÁLISE/.test(p.status)).length : '🔒'],
  ];
  return cartao({ titulo: 'SUPORTE · RESPOSTAS NA ADM', sub: `Suporte · áreas de trabalho · perfil: ${esc(perfil().nome)}`, largo: true, voltar: RAIZ_PORTAL + 'dashboard-adm/index.html#/setor/suporte',
    corpo: `<div class="sup-barra"><span class="sa-nota sup-origem">Os grids ficam no grupo Suporte do menu ADM, logo abaixo de Marketing (reunião de 14/12/2026). Esta página reúne os atalhos. Números = pedidos em aberto.</span>${relogioBarra()}</div>
      <div class="sup-hub">${cards.map(([g, href, t, d, n]) => `<div class="sa-meta sup-card${pode(g) ? '' : ' restrito'}"><h3>${t}</h3><p class="mp">${d}</p><span class="sup-num">${n}</span>
        ${pode(g) ? `<a class="btn azul" href="${href}" data-balao="abrir-grid">Abrir</a>` : '<span class="selo s-cinza">sem acesso neste perfil</span>'}</div>`).join('')}
        <div class="sa-meta sup-card"><h3>Caixa de avisos</h3><p class="mp">Mensagens SU-02, 05, 07, 09, 10 e 11 que o módulo Mensagens ADM enviaria. Nada sai de verdade.</p><span class="sup-num">${avisosVisiveis().length}</span><a class="btn azul" href="#/adm/avisos" data-balao="abrir-avisos">Abrir</a></div>
      </div>
      <div class="sup-barra"><span class="sa-nota sup-origem">Dados fictícios, só neste navegador. "Restaurar exemplos" volta aos pedidos de exemplo (não mexe nos Testes do Armando).</span>
        <button type="button" class="btn verm-cont" data-act="restaurar">Restaurar exemplos</button></div>` });
}

// ---- GRID 1 · líder ----
function grid1() {
  if (!pode('grid1')) return negado('grid1');
  const itens = S.pedidos.filter(doLider).sort((a, b) => b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id); const aberto = /ABERTO/.test(p.status);
    return `<tr><td>${dataCurta(p.criado_ts)}</td><td>${esc(c.nome)}</td><td>${esc(c.cidade)}</td>
      <td>${esc(resumo(p.campos.pedido))}</td><td>${pill(p.status, p)}${p.encaminhado_para ? ` <small>${esc(pedido(p.encaminhado_para).protocolo)}</small>` : ''}</td>
      <td class="acoes"><div class="g-acoes">${aberto ? `<a class="gb prim" href="#/adm/t6/${p.id}"><span aria-hidden="true">✉️</span>Responder</a>` : `<a class="gb" href="#/adm/t6/${p.id}"><span aria-hidden="true">👁️</span>Ver</a>${p.status === 'RESPONDIDO' ? `<a class="gb prim" href="#/adm/t7/${p.id}" data-balao="enviar-suporte-tecnico"><span aria-hidden="true">🛠️</span>Enviar ao suporte técnico</a>` : ''}`}</div></td></tr>`; });
  return cartao({ titulo: 'PEDIDOS DE SUPORTE DA MINHA EQUIPE', sub: `Suporte · grid 1 · ${esc(perfil().nome)}`, largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${origemGrid('Opção 1 (tela 2)', 'Área de trabalho do líder de vendas')}</div>
      ${tabela(['Data', 'Corretor', 'Cidade', 'Pedido', 'Status', 'Ações'], linhas, 'Nenhum pedido da equipe.')}` });
}
// ---- TELA 6 · resposta do líder ----
function tela6(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só responde os pedidos dos corretores da própria equipe.', '#/adm/lider');
  const c = corretor(p.corretor_id); const k = 't6-' + p.id; const aberto = /ABERTO/.test(p.status);
  return cartao({ titulo: 'RESPOSTA DO LÍDER AO CORRETOR', sub: 'Suporte · tela 6 de 8 · Área de trabalho do líder · opções 1 e 2', voltar: '#/adm/lider',
    corpo: `${info()}${trava('Pedido do corretor', `${esc(c.nome)} · ${esc(c.cidade)} · ${dataHora(p.criado_ts)}<br>${esc(p.campos.pedido)}<small>resposta por: ${esc(p.campos.resposta_por)}</small>`)}
      ${(p.anexos || []).length ? bloco('Anexos', listaAnexos(p.anexos)) : ''}
      ${p.respostas.length ? `${bloco('Respostas já enviadas', blocoRespostas(p))}` : ''}
      ${aberto ? `${campoTexto(k, 'resposta', 'Resposta ao corretor', { obrig: true })}
      <p class="sa-nota">O corretor recebe aviso de que a resposta chegou.</p>
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-t6" data-id="${p.id}">📨 Enviar resposta</button></div>`
      : `<div class="aviso">Pedido ${esc(p.status)}. ${p.status === 'ENCAMINHADO À T.I.' ? 'A T.I. responde pelo protocolo.' : 'Se o corretor responder NÃO em "Resolveu?", ele volta aberto para você.'}</div>`}
      ${bloco('Histórico', blocoHistorico(p))}` });
}
// ---- TELA 7 · líder envia ao suporte técnico (29/12/2026: só o pedido RESPONDIDO, pelo botão ao lado do Ver no grid) ----
function tela7(id) {
  const p = pedido(id);
  if (!pode('grid1')) return negado('grid1');
  if (!p || !doLider(p)) return restrito('Pedido fora da sua equipe', 'O líder só encaminha pedidos dos corretores da própria equipe.', '#/adm/lider');
  if (p.status !== 'RESPONDIDO') return restrito('Este pedido não pode ser enviado agora', `Só o pedido respondido vai ao suporte técnico. Status atual: ${p.status}.`, '#/adm/lider');
  const k = 't7-' + p.id;
  return cartao({ titulo: 'LÍDER ENVIA AO SUPORTE TÉCNICO', sub: 'Suporte · tela 7 de 8 · Abre quando o líder clica ENVIAR AO SUPORTE TÉCNICO', voltar: '#/adm/lider',
    corpo: `${info()}${trava('Pedido do corretor', `${esc(corretor(p.corretor_id).nome)} · ${esc(resumo(p.campos.pedido, 90))}`)}
      ${campoOpcoes(k, 'modulo', 'Qual módulo?', atendimento('tecnico').opcoes, { obrig: true, outro: atendimento('tecnico').outro, emColunas: true })}
      ${campoTexto(k, 'problema', 'Qual o problema?', { obrig: true, linhas: 2, max: LIM.linhas2 })}
      ${campoTexto(k, 'obs', 'Mais observações', { linhas: 2, max: LIM.linhas2 })}
      <p class="sa-nota">Gera protocolo SUP-${String(S.seq_sup + 1).padStart(4, '0')} e vai ao grid padrão da área de tecnologia.</p>
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-t7" data-id="${p.id}">🛠️ Enviar à T.I.</button></div>` });
}
// ---- GRID 2 · suporte técnico (grid padrão) ----
function grid2() {
  if (!pode('grid2')) return negado('grid2');
  const itens = S.pedidos.filter((p) => p.tipo === 'tecnico').sort((a, b) => (tecnicoEmAberto(b) - tecnicoEmAberto(a)) || b.criado_ts - a.criado_ts);
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id);
    return `<tr><td><b>${esc(p.protocolo)}</b>${p.origem_id ? ' <small>via líder</small>' : p.sugestao_id ? ' <small>via sugestão</small>' : ''}</td><td>${esc(p.campos.modulo)}</td>
      <td>${esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.')}</td>
      <td>${tecnicoEmAberto(p) ? `${horasAberto(p)} h${atrasado(p) ? ' <span class="selo s-vermelho">+48 h</span>' : ''}` : '—'}</td>
      <td>${pill(p.status, p)}</td>
      <td class="acoes"><div class="g-acoes"><a class="gb" href="#/adm/t8/${p.id}?ver=1" data-balao="abrir-pedido"><span aria-hidden="true">📂</span>Abrir</a>${tecnicoEmAberto(p) ? `<a class="gb prim" href="#/adm/t8/${p.id}"><span aria-hidden="true">✉️</span>Responder</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: 'SUPORTE TÉCNICO · GRID PADRÃO', sub: 'Suporte · grid 2 · menu: Suporte › Problema técnico', largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${origemGrid('Opção 2 (tela 3) e envio do líder (tela 7)', 'Área de trabalho de tecnologia · grid que já existe (não criar grid novo)')}${relogioBarra()}</div>
      ${tabela(['Protocolo', 'Módulo', 'Corretor', 'Aberto há', 'Status', 'Ações'], linhas, 'Nenhum protocolo.')}` });
}
// ---- TELA 8 · resposta da T.I. ----
function tela8(id, soVer) {
  const p = pedido(id);
  if (!pode('grid2')) return negado('grid2');
  if (!p || p.tipo !== 'tecnico') return restrito('Protocolo não encontrado', 'Volte ao grid padrão de suporte técnico.', '#/adm/ti');
  const k = 't8-' + p.id; const r = rasc(k); if (!r.status) r.status = p.status === 'ABERTO' ? 'Em atendimento' : (p.status === 'RESPONDIDO' ? 'Respondido' : 'Respondido');
  const c = corretor(p.corretor_id);
  const pedidoTxt = `${esc(p.campos.modulo)} · ${esc(p.campos.problema || p.campos.descricao)}${p.campos.obs ? '<br>Obs.: ' + esc(p.campos.obs) : ''}<small>${(p.anexos || []).length} print(s) · ${esc(p.campos.aparelho ? p.campos.aparelho + ' · ' + p.campos.versao : `celular não informado (aberto pelo ${p.sugestao_id ? 'gestor' : 'líder'})`)} · corretor ${esc(c.nome)}${p.origem_id ? ' · veio do líder ' + esc((liderDe(p.corretor_id) || {}).nome || '') : p.sugestao_id ? ' · veio de uma sugestão' : ''}</small>`;
  return cartao({ titulo: 'RESPOSTA DA T.I.', sub: 'Suporte · tela 8 de 8 · Área de trabalho de tecnologia', voltar: '#/adm/ti',
    corpo: `${info()}${trava('Protocolo · status', `${esc(p.protocolo)} · ${esc(p.status)}${tecnicoEmAberto(p) ? ` <small>aberto há ${horasAberto(p)} h${atrasado(p) ? ' · passou de 48 h (SU-11 enviada)' : ''}</small>` : ''}`)}
      ${trava('Pedido', pedidoTxt)}
      ${(p.anexos || []).length ? listaAnexos(p.anexos) : ''}
      ${p.respostas.length ? `${bloco('Respostas já enviadas', blocoRespostas(p))}` : ''}
      ${soVer || !tecnicoEmAberto(p) ? `${!tecnicoEmAberto(p) ? `<div class="aviso">Protocolo ${esc(p.status)}. Se o corretor responder NÃO em "Resolveu?", ele volta ABERTO.</div>` : `<div class="sa-acoes sup-fim"><a class="btn azul grande" href="#/adm/t8/${p.id}">✉️ Responder</a></div>`}`
      : `${campoOpcoes(k, 'status', 'Status', ['Aberto', 'Em atendimento', 'Respondido'], { obrig: true })}
      ${campoTexto(k, 'resposta', 'Resposta ao corretor (e ao líder, se veio dele)', { obrig: true })}
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-t8" data-id="${p.id}">📨 Enviar resposta</button></div>`}
      ${bloco('Histórico', blocoHistorico(p))}` });
}
// ---- GRID 3 · sugestões / GRID 4 · ouvidoria ----
function grid34(tipo) {
  const g = tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const itens = S.pedidos.filter((p) => p.tipo === tipo).sort((a, b) => b.criado_ts - a.criado_ts);
  const sug = tipo === 'sugestao';
  const linhas = itens.map((p) => { const c = corretor(p.corretor_id); const aberto = /NOVA|ANÁLISE/.test(p.status);
    return `<tr><td>${dataCurta(p.criado_ts)}</td><td>${sug ? esc(c.nome.split(' ')[0] + ' ' + (c.nome.split(' ')[1] || '').charAt(0) + '.') : '(sigiloso)'}</td>
      ${sug ? `<td>${esc(p.campos.parte || '—')}</td><td>${esc(resumo(p.campos.sugestao))}</td>` : `<td>${esc(resumo(p.campos.relato, 30))}</td><td>${esc(p.campos.retorno)}</td>`}
      <td>${pill(p.status, p)}</td>
      <td class="acoes"><div class="g-acoes"><a class="gb" href="#/adm/resp/${p.id}?ver=1" data-balao="${sug ? 'analisar-sugestao' : 'abrir-denuncia'}"><span aria-hidden="true">${sug ? '🔎' : '📂'}</span>${sug ? 'Analisar' : 'Abrir'}</a>${aberto ? `<a class="gb prim" href="#/adm/resp/${p.id}"><span aria-hidden="true">✉️</span>Responder</a>` : ''}${sug && p.status === 'RESPONDIDA' ? `<a class="gb prim" href="#/adm/resolver/${p.id}" data-balao="resolver-sugestao"><span aria-hidden="true">🛠️</span>Resolver</a>` : ''}</div></td></tr>`; });
  return cartao({ titulo: sug ? 'SUGESTÕES DE MELHORIA' : 'OUVIDORIA · SIGILOSA', sub: `Suporte · grid ${sug ? 3 : 4} · ${sug ? 'gestor' : 'somente o principal gestor'}`, largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${sug ? origemGrid('Opção 3 (tela 4)', 'Área de trabalho do gestor (e T.I. ??? · pendência 3)') : origemGrid('Opção 4 (tela 5)', 'Somente o principal gestor')}</div>
      ${tabela(sug ? ['Data', 'Corretor', 'Área', 'Sugestão', 'Situação', 'Ações'] : ['Data', 'Corretor', 'Relato', 'Retorno', 'Situação', 'Ações'], linhas, 'Nada por aqui.')}` });
}
// resposta do gestor (sugestão) ou do principal gestor (ouvidoria): mesmo padrão da tela 6 (5 linhas, SU-10)
function telaRespGestor(id, soVer) {
  const p = pedido(id);
  if (!p || (p.tipo !== 'sugestao' && p.tipo !== 'ouvidoria')) return restrito('Pedido não encontrado', 'Volte à visão geral.', '#/adm');
  const g = p.tipo === 'sugestao' ? 'grid3' : 'grid4';
  if (!pode(g)) return negado(g);
  const sug = p.tipo === 'sugestao'; const c = corretor(p.corretor_id); const k = 'rg-' + p.id; const aberto = /NOVA|ANÁLISE/.test(p.status);
  return cartao({ titulo: sug ? 'ANÁLISE DA SUGESTÃO' : 'OUVIDORIA · ABRIR E RESPONDER', sub: `Suporte · grid ${sug ? 3 : 4} · ${sug ? 'resposta do gestor' : 'só o principal gestor vê'}`, voltar: sug ? '#/adm/sugestoes' : '#/adm/ouvidoria',
    corpo: `${info()}${trava(sug ? 'Corretor · cidade' : 'Corretor (sigiloso · só você vê)', esc(c.nome + ' · ' + c.cidade) + ` <small>${dataHora(p.criado_ts)}</small>`)}
      ${camposDoPedido(p)}
      ${sug ? '' : `${bloco('Provas anexadas', listaAnexos(p.anexos))}`}
      ${p.respostas.length ? `${bloco('Respostas já enviadas', blocoRespostas(p))}` : ''}
      ${aberto && !soVer ? `${campoTexto(k, 'resposta', 'Resposta ao corretor', { obrig: true })}
        <p class="sa-nota">O corretor recebe aviso de que a resposta chegou (${esc(p.campos.retorno || 'área de trabalho')}).</p>
        <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-rg" data-id="${p.id}">📨 Enviar resposta</button></div>`
      : aberto ? `<div class="sa-acoes sup-fim"><a class="btn azul grande" href="#/adm/resp/${p.id}">✉️ Responder</a></div>` : `<div class="aviso">Situação: ${esc(p.status)}.</div>`}
      ${bloco('Histórico', blocoHistorico(p))}` });
}
// ---- RESOLVER (28/12/2026) · sugestão já respondida vai ao setor técnico, com a observação do gestor ----
function telaResolver(id) {
  if (!pode('grid3')) return negado('grid3');
  const p = pedido(id);
  if (!p || p.tipo !== 'sugestao') return restrito('Sugestão não encontrada', 'Volte às sugestões de melhoria.', '#/adm/sugestoes');
  if (p.status !== 'RESPONDIDA') return restrito('Esta sugestão não pode ser enviada agora', `Situação atual: ${p.status}.`, '#/adm/sugestoes');
  const c = corretor(p.corretor_id); const k = 'rs-' + p.id;
  return cartao({ titulo: 'RESOLVER SUGESTÃO', sub: 'Suporte · sugestões de melhoria · envio ao setor técnico', voltar: '#/adm/sugestoes',
    corpo: `${info()}${trava('Corretor · cidade', esc(c.nome + ' · ' + c.cidade) + ` <small>${dataHora(p.criado_ts)}</small>`)}
      ${camposDoPedido(p)}
      ${bloco('Respostas já enviadas', blocoRespostas(p))}
      ${campoTexto(k, 'obs', 'Observação para o setor técnico', { obrig: true, linhas: 15, max: LIM.linhas15 })}
      <div class="sa-acoes sup-fim"><button type="button" class="btn azul grande" data-act="enviar-rs" data-id="${p.id}">🛠️ Enviar para o setor técnico</button></div>` });
}
// ---- GRID 6 · protocolos atrasados ----
function grid6() {
  if (!pode('grid6')) return negado('grid6');
  const itens = S.pedidos.filter(atrasado).sort((a, b) => horasAberto(b) - horasAberto(a));
  const linhas = itens.map((p) => `<tr><td><b>${esc(p.protocolo)}</b></td><td>${esc(p.campos.modulo)}</td><td>T.I.</td>
    <td><span class="selo s-vermelho">${horasAberto(p) - PRAZO_TI_H} h</span></td><td>${pill(p.status, p)}</td>
    <td class="acoes"><div class="g-acoes"><button type="button" class="gb" data-act="cobrar" data-id="${p.id}"><span aria-hidden="true">🔔</span>Cobrar</button>${pode('grid2') ? `<a class="gb prim" href="#/adm/t8/${p.id}" data-balao="abrir-pedido"><span aria-hidden="true">📂</span>Abrir</a>` : ''}</div></td></tr>`);
  return cartao({ titulo: 'PROTOCOLOS ATRASADOS', sub: 'Suporte · grid 6 · menu: Suporte › Protocolos atrasados (+48 h)', largo: true, voltar: '#/adm',
    corpo: `<div class="sup-barra">${origemGrid(`Protocolo com mais de ${PRAZO_TI_H} h (horas corridas, provisório)`, 'ADM interna · setor ???')}${relogioBarra()}</div>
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
  return cartao({ titulo: 'CAIXA DE AVISOS · SIMULAÇÃO', sub: `Suporte · mensagens vindas do módulo Mensagens ADM · perfil: ${esc(pa.nome)}`, largo: true, voltar: '#/adm',
    corpo: `<div class="aviso">Nada foi enviado por WhatsApp, e-mail ou outro serviço. Aqui fica o que o módulo Mensagens ADM enviaria. ${pa.papel === 'principal' ? 'Você vê todos, inclusive os da ouvidoria.' : 'Os avisos da ouvidoria não aparecem para este perfil (regra 9).'}</div>
      ${tabela(['Quando', 'Mensagem', 'Para', 'Canal', 'Texto'], linhas, 'Nenhum aviso para este perfil.')}` });
}

// ---- envios da ADM ----
// Clique duplo: o segundo clique no mesmo botão, logo depois do envio, é ignorado e o aviso de sucesso continua na tela.
// Aba antiga ou pedido já respondido por outra pessoa continuam mostrando a recusa.
let ULTIMO_ENVIO = { chave: '', em: 0 };
function envioFeito(acao, id) {
  ULTIMO_ENVIO = { chave: acao + '|' + id, em: Date.now() };
  ApiSuporteArea.ignorarSegundoClique();
}
function enviarADM(acao, id) {
  if (ENVIANDO || (ULTIMO_ENVIO.chave === acao + '|' + id && Date.now() - ULTIMO_ENVIO.em < 1500)) return;
  const p = pedido(id); if (!p) return;
  if (acao === 'enviar-t6') {
    const k = 't6-' + p.id;
    if (!/ABERTO/.test(p.status)) { toast('Este pedido já foi respondido ou encaminhado.'); render(); return; }
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; responder(p, 'Líder', nomeQuem(), rasc(k).resposta.trim(), 'RESPONDIDO'); delete S.rascunhos[k]; salvar(); ENVIANDO = false; envioFeito(acao, id);
    toast('Resposta enviada. SU-10 ao corretor (simulação).'); location.hash = '#/adm/lider';
  }
  if (acao === 'enviar-t7') {
    const k = 't7-' + p.id;
    if (p.status !== 'RESPONDIDO') { toast('Só o pedido respondido vai ao suporte técnico.'); location.hash = '#/adm/lider'; return; }
    if (!validar(k, [['modulo', 'Escolha o módulo.'], ...regraOutro(rasc(k), 'modulo', atendimento('tecnico').outro), ['problema', 'Escreva qual é o problema.']])) { render(); focarErro(); return; }
    ENVIANDO = true; const r = rasc(k); const t = encaminharTI(p, { modulo: valorOpcao(r, 'modulo', atendimento('tecnico').outro), problema: r.problema.trim(), obs: (r.obs || '').trim() }, nomeQuem()); delete S.rascunhos[k]; salvar(); ENVIANDO = false; envioFeito(acao, id);
    toast(`Protocolo ${t.protocolo} aberto no grid padrão da T.I. (SU-05, simulação).`); location.hash = '#/adm/lider';
  }
  if (acao === 'enviar-t8') {
    const k = 't8-' + p.id;
    if (!tecnicoEmAberto(p)) { toast('Este protocolo já foi respondido.'); location.hash = '#/adm/ti'; return; }
    if (!validar(k, [['status', 'Escolha o status.'], ['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; const r = rasc(k); const st = { 'Aberto': 'ABERTO', 'Em atendimento': 'EM ATENDIMENTO', 'Respondido': 'RESPONDIDO' }[r.status];
    responder(p, 'T.I.', nomeQuem(), r.resposta.trim(), st); delete S.rascunhos[k]; salvar(); ENVIANDO = false; envioFeito(acao, id);
    toast(`Resposta enviada · ${p.protocolo} ${st}. SU-10 ao corretor${p.origem_id ? ' e ao líder' : ''} (simulação).`); location.hash = '#/adm/ti';
  }
  if (acao === 'enviar-rs') {
    const k = 'rs-' + p.id;
    if (p.tipo !== 'sugestao' || p.status !== 'RESPONDIDA') { toast('Esta sugestão já foi enviada ou mudou de situação.'); location.hash = '#/adm/sugestoes'; return; }
    if (!validar(k, [['obs', 'Escreva a observação para o setor técnico.']])) { render(); focarErro(); return; }
    ENVIANDO = true; const t = sugestaoParaTI(p, rasc(k).obs.trim(), nomeQuem()); delete S.rascunhos[k]; salvar(); ENVIANDO = false; envioFeito(acao, id);
    toast(`Enviada ao setor técnico · protocolo ${t.protocolo} (simulação).`); location.hash = '#/adm/sugestoes';
  }
  if (acao === 'enviar-rg') {
    const k = 'rg-' + p.id;
    if (!/NOVA|ANÁLISE/.test(p.status)) { toast('Este pedido já foi respondido.'); render(); return; }
    if (!validar(k, [['resposta', 'Escreva a resposta ao corretor.']])) { render(); focarErro(); return; }
    ENVIANDO = true; responder(p, papelResposta(), nomeQuem(), rasc(k).resposta.trim(), 'RESPONDIDA'); delete S.rascunhos[k]; salvar(); ENVIANDO = false; envioFeito(acao, id);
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
