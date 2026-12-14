// ===== MÓDULO SUPORTE v2 · TELAS DO CORRETOR (SITE) + componentes comuns =====
'use strict';

let ERROS = {};          // erros da tela atual: { campo: mensagem }
let MODAL = null;        // { tipo: 'sobre' | 'notas' | 'msg', ... }
let ENVIANDO = false;    // trava contra clique duplo nos botões de envio

const LOGO = RAIZ_PORTAL + 'public/assets/love-sale-logo.png';
const TXT_INFO = 'Os dados já cadastrados aparecem preenchidos e nada se perde se você sair antes de terminar.';
const TXT_SOBRE = 'MÓDULO SUPORTE · objetivo (seção 2 do PDF v2)\n\n• Dar ao corretor um botão SUPORTE em todas as áreas de serviço do app.\n• Levar cada pedido à pessoa certa: líder, T.I., gestor ou ouvidoria.\n• Resolver rápido as dúvidas do dia a dia com o líder de vendas.\n• Registrar problemas do app com protocolo, print e dados do celular.\n• Responder o suporte técnico em até 48 horas.\n• Receber sugestões de melhoria direto no gestor.\n• Ter um canal de ouvidoria sigiloso sobre más práticas na rede.\n• Avisar o corretor sempre que a resposta chegar.\n\nPRÉVIA: dados fictícios, guardados só neste navegador. Nenhum WhatsApp, e-mail ou integração real.';

// ---- componentes ----
function faixa(area) {
  const site = area === 'SITE';
  const sel = site
    ? `<label class="perfil-sel">Corretor (simulação)<select data-act="trocar-corretor" aria-label="Corretor da demonstração">${Object.values(CORRETORES).map((c) => `<option value="${c.id}" ${c.id === S.corretor_id ? 'selected' : ''}>${esc(c.nome)} · ${esc(c.cidade)}</option>`).join('')}</select></label>`
    : `<label class="perfil-sel">Ver como (simulação)<select data-act="trocar-perfil" aria-label="Perfil da ADM">${Object.entries(PERFIS_ADM).map(([k, p]) => `<option value="${k}" ${k === S.perfil_adm ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>`;
  return `<nav class="faixa-prev" aria-label="Navegação da prévia"><div class="faixa-prev-in">
    <span class="rot">Suporte · <b>${site ? 'SITE (corretor)' : 'ADM INTERNA'}</b> · prévia simulada</span>
    ${sel}
    <a class="bt-menu" href="${RAIZ_PORTAL}index.html">MENU SITE CLIENTES</a>
    <a class="bt-menu" href="${RAIZ_PORTAL}dashboard-adm/index.html">MENU ADM INTERNA</a>
  </div></nav>`;
}
function cartao({ tela, titulo, sub, corpo, voltar, p, largo, semDuo }) {
  const prog = tela ? `<div class="prog" aria-label="Tela ${tela} de 8">${Array.from({ length: 8 }, (_, i) => `<span class="${i < tela ? 'on' : ''}"></span>`).join('')}</div>` : '';
  return `<main class="pagina${largo ? ' largo' : ''}"><div class="cel"><div class="cel-in">
    <header class="cab"><div class="logo"><img src="${LOGO}" alt="Love Sale · Rede de Negócios Imobiliários"></div>
      <h1>${titulo}</h1><p class="sub">${sub}</p>${prog}</header>
    <div class="corpo">
      ${semDuo ? '' : `<div class="duo"><button type="button" class="bt-contorno" data-act="sobre">ℹ️ SOBRE O MÓDULO</button><button type="button" class="bt-contorno" data-act="notas">📝 NOTAS E CORREÇÃO</button></div>`}
      ${corpo}
      <div class="pe">${voltar ? `<a href="${voltar}" data-voltar>‹ VOLTAR</a>` : '<span></span>'}<span>${p || ''}</span></div>
    </div></div></div></main>`;
}
const info = () => `<div class="info">${TXT_INFO}</div>`;
const trava = (rot, valor, id) => `<span class="rot-campo"${id ? ` id="${id}"` : ''}>${rot}</span><div class="trava" ${id ? `aria-labelledby="${id}"` : ''}>🔒 ${valor}</div>`;
function avisoMsg(codigo, valores) {
  return `<div class="aviso-amarelo">${esc(msgTexto(codigo, valores)).replace(/\n/g, ' ')}<span class="origem-msg">${codigo} · texto do módulo Mensagens ADM (simulado nesta prévia)</span></div>`;
}
const rasc = (k) => (S.rascunhos[k] = S.rascunhos[k] || {});
function campoTexto(k, nome, rot, { obrig, linhas = 5, max = LIM.linhas5 } = {}) {
  const v = rasc(k)[nome] || '';
  const erro = ERROS[nome];
  const id = `f-${k}-${nome}`;
  return `<label class="rot-campo" for="${id}">${rot}${obrig ? ' <span class="ast">*</span>' : ''}</label>
    <textarea class="campo${erro ? ' erro' : ''}" id="${id}" data-r="${k}" name="${nome}" rows="${linhas}" maxlength="${max}" placeholder="${linhas} linhas para escrever"${obrig ? ' aria-required="true"' : ''}${erro ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}>${esc(v)}</textarea>
    <span class="conta" data-conta="${id}">${v.length}/${max}</span>
    ${erro ? `<p class="msg-erro" id="${id}-e" role="alert">${esc(erro)}</p>` : ''}`;
}
function campoRadio(k, nome, rot, opcoes, { obrig } = {}) {
  const v = rasc(k)[nome] || '';
  const erro = ERROS[nome];
  const id = `f-${k}-${nome}`;
  return `<fieldset style="border:0;padding:0;margin:0"><legend class="rot-campo" id="${id}">${rot}${obrig ? ' <span class="ast">*</span>' : ''}</legend>
    <div class="radios${erro ? ' erro' : ''}" role="radiogroup" aria-labelledby="${id}"${obrig ? ' aria-required="true"' : ''}>
    ${opcoes.map((o) => `<label><input type="radio" data-r="${k}" name="${nome}" value="${esc(o)}" ${v === o ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>
    ${erro ? `<p class="msg-erro" role="alert">${esc(erro)}</p>` : ''}</fieldset>`;
}
function termo(k, cod) {
  const t = TERMOS[cod]; const marcado = !!rasc(k)['termo_' + cod];
  return `<div class="termo"><span class="tag">PROPOSTA · ainda não definitiva</span>
    <div><b>${t.nome}</b> · origem: módulo Controle de Termos (simulado)</div>
    <div>${esc(t.texto)}</div>
    <label><input type="checkbox" data-r="${k}" name="termo_${cod}" ${marcado ? 'checked' : ''}> LI E ACEITO</label>
    <small>"IREMOS USAR NO MÓDULO? ○ SIM ○ NÃO" ainda sem resposta do gestor: por isso o aceite não é obrigatório nesta prévia. O jurídico deve revisar o texto.</small></div>`;
}
// anexos locais (prints na tela 3, provas na tela 5): ficam neste navegador, com miniatura pequena
function campoAnexos(k, tipo) {
  const print = tipo === 'print';
  const lista = rasc(k).anexos || [];
  const max = print ? LIM.prints : LIM.provas;
  const id = `f-${k}-anexos`;
  return `<label class="opcao" for="${id}" style="margin-top:14px" tabindex="0" role="button" data-alvo="${id}">
      <b>${print ? '📷 ANEXAR PRINT DA TELA' : '📎 ANEXAR PROVA'}</b>
      <span>${print ? `opcional · até ${max} imagens · até ${LIM.printMB} MB cada` : `opcional · print, foto ou documento · até ${max} arquivos · até ${LIM.provaMB} MB cada`}</span></label>
    <input class="sr-only" type="file" id="${id}" data-anexo="${k}" data-tipo="${tipo}" ${print ? 'accept="image/*"' : 'accept="image/*,.pdf,.doc,.docx,.txt"'} multiple tabindex="-1">
    ${ERROS.anexos ? `<p class="msg-erro" role="alert">${esc(ERROS.anexos)}</p>` : ''}
    <div class="anexos-lista">${lista.map((a, i) => `<div class="anexo">${a.mini ? `<img src="${a.mini}" alt="">` : '<span aria-hidden="true">📄</span>'}
      <span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span><span>${(a.tam / 1024 / 1024).toFixed(1)} MB</span>
      <button type="button" data-act="tirar-anexo" data-k="${k}" data-i="${i}" aria-label="Tirar ${esc(a.nome)} do pedido">✕</button></div>`).join('')}</div>`;
}
const listaAnexos = (anexos) => (anexos && anexos.length ? `<div class="anexos-lista">${anexos.map((a) => `<div class="anexo">${a.mini ? `<img src="${a.mini}" alt="Miniatura de ${esc(a.nome)}">` : '<span aria-hidden="true">📄</span>'}<span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span></div>`).join('')}</div>` : '<div class="trava" style="font-weight:500">Sem anexos</div>');

// ---- TELA 1 · escolha do tipo ----
function tela1() {
  const c = corretor(S.corretor_id);
  const nl = naoLidosDoCorretor(c.id).length;
  return cartao({ tela: 1, titulo: 'ESCOLHA O TIPO DE SUPORTE', sub: 'Suporte · tela 1 de 8 · Corretor · botão SUPORTE em todas as áreas de serviço', p: 'P1', voltar: '#/cancelar',
    corpo: `<button type="button" class="bt-contorno" style="width:100%;margin-bottom:12px" data-act="tutorial">🎓 TUTORIAL</button>
      ${info()}
      ${trava('Data e hora', esc(dataHora(agora())) + ' <small>preenchidas pelo app</small>')}
      ${trava('Corretor · cidade', esc(c.nome + ' · ' + c.cidade) + ' <small>preenchidos pelo app</small>')}
      <a class="opcao" href="#/t2"><b>👥 1 · Suporte do líder de vendas</b><span>seu líder responde pelo zap, e-mail ou área de trabalho</span></a>
      <a class="opcao" href="#/t3"><b>🛠️ 2 · Suporte técnico do aplicativo</b><span>problema no app · resposta da T.I. em até 48 horas</span></a>
      <a class="opcao" href="#/t4"><b>💡 3 · Quero dar sugestões de melhorias</b><span>vai direto ao gestor para análise</span></a>
      <a class="opcao" href="#/t5"><b>🔒 4 · Quero falar sobre más práticas na rede</b><span>ouvidoria · só o principal gestor · total discrição</span></a>
      <button type="button" class="bt-principal" data-act="cancelar">CANCELAR</button>
      <a class="link-meus" href="#/meus">📋 Meus pedidos de suporte${nl ? ` · ${nl} resposta(s) nova(s)` : ''}</a>` });
}
// ---- TELA 2 · líder de vendas ----
function tela2() {
  const c = corretor(S.corretor_id), lid = liderDe(c.id);
  return cartao({ tela: 2, titulo: 'SUPORTE DO LÍDER DE VENDAS', sub: 'Suporte · tela 2 de 8 · Opção 1 · mensagem ao seu líder', p: 'P2', voltar: '#/t1',
    corpo: `${info()}${avisoMsg('SU-01', { 'nome do líder': lid ? lid.nome : '(sem líder: vai à ADM)' })}
      ${trava('Corretor · cidade', esc(c.nome + ' · ' + c.cidade))}
      ${trava('Seu líder de vendas', esc(lid ? lid.nome : 'Sem líder cadastrado') + ' <small>o app já sabe qual é (regra 1)</small>')}
      ${campoTexto('t2', 'pedido', 'Escreva seu pedido de suporte', { obrig: true })}
      ${campoRadio('t2', 'resposta_por', 'Quero a resposta por', ['Zap', 'E-mail', 'Área de trabalho'], { obrig: true })}
      <button type="button" class="bt-principal" data-act="enviar-t2">ENVIAR AO LÍDER</button>` });
}
// ---- TELA 3 · suporte técnico ----
function tela3() {
  const c = corretor(S.corretor_id);
  return cartao({ tela: 3, titulo: 'SUPORTE TÉCNICO DO APLICATIVO', sub: `Suporte · tela 3 de 8 · Opção 2 · gera protocolo SUP-${String(S.seq_sup + 1).padStart(4, '0')}`, p: 'P3', voltar: '#/t1',
    corpo: `${info()}${avisoMsg('SU-03')}
      ${trava('Data', esc(dataHora(agora())) + ' <small>automática</small>')}
      ${trava('Nome', esc(c.nome) + ' <small>automático</small>')}
      ${campoRadio('t3', 'modulo', 'Nome do módulo com problemas técnicos', MODULOS_APP, { obrig: true })}
      ${campoTexto('t3', 'descricao', 'Favor descrever o problema', { obrig: true })}
      ${campoAnexos('t3', 'print')}
      ${trava('Modelo do celular e versão do app', esc(aparelho() + ' · ' + VERSAO_APP) + ' <small>enviados automaticamente (regra 4)</small>')}
      ${termo('t3', 'T1')}
      <button type="button" class="bt-principal" data-act="enviar-t3">ENVIAR À T.I.</button>` });
}
// ---- TELA 4 · sugestões ----
function tela4() {
  const c = corretor(S.corretor_id);
  return cartao({ tela: 4, titulo: 'SUGESTÕES DE MELHORIAS', sub: 'Suporte · tela 4 de 8 · Opção 3 · vai ao gestor para análise', p: 'P4', voltar: '#/t1',
    corpo: `${info()}${avisoMsg('SU-06')}
      ${trava('Corretor · cidade', esc(c.nome + ' · ' + c.cidade))}
      ${campoRadio('t4', 'parte', 'Sobre qual parte da rede?', PARTES_REDE)}
      ${campoTexto('t4', 'sugestao', 'Descreva sua sugestão de melhoria', { obrig: true })}
      ${termo('t4', 'T3')}
      <button type="button" class="bt-principal" data-act="enviar-t4">ENVIAR AO GESTOR</button>` });
}
// ---- TELA 5 · ouvidoria ----
function tela5() {
  const c = corretor(S.corretor_id);
  return cartao({ tela: 5, titulo: 'OUVIDORIA · MÁS PRÁTICAS NA REDE', sub: 'Suporte · tela 5 de 8 · Opção 4 · só o principal gestor vê', p: 'P5', voltar: '#/t1',
    corpo: `${info()}${avisoMsg('SU-08')}
      ${trava('Corretor', esc(c.nome) + ' <small>preenchido pelo app (sigiloso) · só o principal gestor vê o nome</small>')}
      ${campoTexto('t5', 'relato', 'Conte o que aconteceu', { obrig: true })}
      ${campoAnexos('t5', 'prova')}
      ${campoRadio('t5', 'retorno', 'Prefiro o retorno por', ['Zap', 'E-mail'], { obrig: true })}
      ${termo('t5', 'T2')}
      <button type="button" class="bt-principal" data-act="enviar-t5">ENVIAR AO GESTOR</button>` });
}

// ---- envio das telas 2 a 5 ----
const obrigatorio = (v) => String(v || '').trim().length > 0;
function validar(k, regras) {
  const r = rasc(k); ERROS = {};
  regras.forEach(([nome, msg]) => { if (!obrigatorio(r[nome])) ERROS[nome] = msg; });
  return Object.keys(ERROS).length === 0;
}
function termosAceitos(k) { const r = rasc(k); const t = {}; Object.keys(TERMOS).forEach((c) => { if (r['termo_' + c]) t[c] = agora(); }); return t; }
function enviarTela(k) {
  if (ENVIANDO) return;
  const r = rasc(k);
  const regras = {
    t2: [['pedido', 'Escreva o seu pedido de suporte.'], ['resposta_por', 'Escolha como quer receber a resposta.']],
    t3: [['modulo', 'Escolha o módulo com problema.'], ['descricao', 'Descreva o problema.']],
    t4: [['sugestao', 'Descreva a sua sugestão de melhoria.']],
    t5: [['relato', 'Conte o que aconteceu.'], ['retorno', 'Escolha como prefere o retorno: Zap ou E-mail.']],
  }[k];
  if (!validar(k, regras)) { render(); focarErro(); toast('Confira os campos marcados em vermelho.'); return; }
  ENVIANDO = true;
  let p;
  if (k === 't2') p = criarPedido('lider', { pedido: r.pedido.trim(), resposta_por: r.resposta_por });
  if (k === 't3') p = criarPedido('tecnico', { modulo: r.modulo, descricao: r.descricao.trim(), aparelho: aparelho(), versao: VERSAO_APP }, r.anexos, termosAceitos(k));
  if (k === 't4') p = criarPedido('sugestao', { parte: r.parte || '', sugestao: r.sugestao.trim() }, [], termosAceitos(k));
  if (k === 't5') p = criarPedido('ouvidoria', { relato: r.relato.trim(), retorno: r.retorno }, r.anexos, termosAceitos(k));
  delete S.rascunhos[k]; salvar();
  if (AVISO_COTA) toast('Atenção: o navegador ficou sem espaço para guardar os anexos desta prévia.');
  MODAL = k === 't3'
    ? { tipo: 'msg', codigo: 'SU-04', texto: msgTexto('SU-04', { 'SUP-0000': p.protocolo }), botao: 'ACOMPANHAR PEDIDO', ir: '#/meus?p=' + p.id }
    : { tipo: 'msg', codigo: 'SU-12', texto: msgTexto('SU-12'), botao: 'OK', ir: '#/meus?p=' + p.id };
  ENVIANDO = false;
  render();
}
function focarErro() { setTimeout(() => { const e = document.querySelector('.campo.erro, .radios.erro input'); if (e) e.focus(); }, 0); }

// anexos: valida tipo, tamanho e quantidade; guarda só nome, tamanho e miniatura
async function adicionarAnexos(k, tipo, arquivos) {
  const r = rasc(k); r.anexos = r.anexos || []; ERROS = {};
  const print = tipo === 'print';
  const max = print ? LIM.prints : LIM.provas, maxMB = print ? LIM.printMB : LIM.provaMB;
  const recusados = [];
  for (const f of arquivos) {
    if (r.anexos.length >= max) { recusados.push(`${f.name}: limite de ${max} arquivos`); continue; }
    const ehImagem = /^image\//.test(f.type);
    const okTipo = print ? ehImagem : (ehImagem || /\.(pdf|docx?|txt)$/i.test(f.name));
    if (!okTipo) { recusados.push(`${f.name}: ${print ? 'só imagens (print da tela)' : 'use imagem, PDF, Word ou texto'}`); continue; }
    if (f.size > maxMB * 1024 * 1024) { recusados.push(`${f.name}: maior que ${maxMB} MB`); continue; }
    if (f.size === 0) { recusados.push(`${f.name}: arquivo vazio`); continue; }
    r.anexos.push({ nome: f.name, tam: f.size, tipo: f.type || 'arquivo', mini: ehImagem ? await miniatura(f) : '' });
  }
  if (recusados.length) ERROS.anexos = 'Não anexado: ' + recusados.join(' · ');
  salvar(); render();
  toast(recusados.length ? 'Alguns arquivos não foram anexados.' : 'Anexo incluído (fica só neste navegador).');
}
function miniatura(f) {
  return new Promise((ok) => {
    const url = URL.createObjectURL(f); const img = new Image();
    img.onload = () => { const lado = 120, esc2 = Math.min(1, lado / Math.max(img.width, img.height)); const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * esc2)); cv.height = Math.max(1, Math.round(img.height * esc2));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', 0.6)); };
    img.onerror = () => { URL.revokeObjectURL(url); ok(''); };
    img.src = url;
  });
}

// ---- GRID 5 · meus pedidos (área de trabalho do corretor) ----
function linhaProtocolo(p) {
  if (p.protocolo) return esc(p.protocolo);
  if (p.encaminhado_para) { const t = pedido(p.encaminhado_para); return t ? '→ ' + esc(t.protocolo) : '—'; }
  return '—';
}
function podeResolver(p) { return (p.status === 'RESPONDIDO' || p.status === 'RESPONDIDA') && p.respostas.length > 0; }
function botoesResolveu(p) {
  return podeResolver(p) ? `<span style="font-size:12px;font-weight:700">Resolveu?</span>
    <button type="button" class="bt-acao verde" data-act="resolveu" data-id="${p.id}" data-sim="1">SIM</button>
    <button type="button" class="bt-acao vermelho-b" data-act="resolveu" data-id="${p.id}" data-sim="0">NÃO</button>` : '';
}
function grid5(destaque) {
  const c = corretor(S.corretor_id);
  const meus = S.pedidos.filter((p) => p.corretor_id === c.id).sort((a, b) => b.criado_ts - a.criado_ts);
  const novos = new Set(naoLidosDoCorretor(c.id).map((a) => a.pedido_id));
  const linhas = meus.map((p) => `<tr class="${p.id === destaque ? 'destaque' : ''}">
      <td data-l="Data">${dataCurta(p.criado_ts)}</td>
      <td data-l="Tipo">${TIPOS[p.tipo].icone} ${TIPOS[p.tipo].nome}${p.tipo === 'ouvidoria' ? ' <small>(sigilosa)</small>' : ''}</td>
      <td data-l="Protocolo">${linhaProtocolo(p)}</td>
      <td data-l="Status">${pill(p.status, p)}</td>
      <td data-l="Resposta">${p.respostas.length ? 'Sim' : 'Não'}${novos.has(p.id) ? ' <span class="pill aberto">nova</span>' : ''}</td>
      <td data-l="Ações"><div class="acoes"><a class="bt-acao cheio" href="#/pedido/${p.id}">Ver</a>${botoesResolveu(p)}</div></td></tr>`).join('');
  return cartao({ titulo: 'MEUS PEDIDOS DE SUPORTE', sub: 'Suporte · grid 5 · área de trabalho do corretor · todas as opções', largo: true, voltar: '#/t1', p: 'Grid 5',
    corpo: `<div class="barra-grid"><span class="origem">ORIGEM: todas as opções · DESTINO: área de trabalho de ${esc(c.nome)}. Só aparecem os pedidos deste corretor.</span>
        <a class="bt-acao cheio" href="#/t1">+ Novo pedido</a></div>
      <div class="tabela-wrap"><table class="grid"><thead><tr><th>Data</th><th>Tipo</th><th>Protocolo</th><th>Status</th><th>Resposta</th><th>Ações</th></tr></thead>
      <tbody>${linhas || '<tr><td colspan="6" class="vazio">Nenhum pedido de suporte ainda.</td></tr>'}</tbody></table></div>
      <p style="font-size:12px;color:var(--apoio)">Resolveu? SIM fecha o pedido · NÃO reabre (regra 11). Nada se apaga (regra 12).</p>` });
}
// ---- detalhe do pedido (corretor) ----
function blocoRespostas(p) {
  return p.respostas.length ? p.respostas.map((r) => `<div class="resp"><small>${esc(r.papel)} · ${esc(r.quem)} · ${dataHora(r.ts)}</small>${esc(r.texto)}</div>`).join('') : '<div class="trava" style="font-weight:500">Ainda sem resposta. Você será avisado quando ela chegar (SU-10).</div>';
}
const blocoHistorico = (p) => `<ul class="hist">${p.historico.map((h) => `<li><b>${dataHora(h.ts)}</b> · ${esc(h.quem)} · ${esc(h.acao)}</li>`).join('')}</ul>`;
function camposDoPedido(p, { sigiloso } = {}) {
  const c = p.campos; const linhas = [];
  if (p.tipo === 'lider') linhas.push(['Pedido', c.pedido], ['Resposta por', c.resposta_por]);
  if (p.tipo === 'tecnico') { linhas.push(['Módulo', c.modulo], ['Problema', c.problema || c.descricao]); if (c.obs) linhas.push(['Mais observações', c.obs]); if (c.pedido_original) linhas.push(['Pedido original ao líder', c.pedido_original]); linhas.push(['Celular e versão do app', c.aparelho ? c.aparelho + ' · ' + c.versao : 'não informado (aberto pelo líder)']); }
  if (p.tipo === 'sugestao') linhas.push(['Parte da rede', c.parte || 'não informada'], ['Sugestão', c.sugestao]);
  if (p.tipo === 'ouvidoria') linhas.push(['Relato', c.relato], ['Retorno preferido', c.retorno]);
  return linhas.map(([r, v]) => trava(esc(r), esc(v))).join('') + (sigiloso ? '' : '');
}
function telaPedido(id) {
  const p = pedido(id);
  if (!p || p.corretor_id !== S.corretor_id) return restrito('Este pedido não é do corretor escolhido', 'Cada corretor só vê os próprios pedidos. Troque o corretor na faixa de cima ou volte a Meus pedidos.', '#/meus', 'SITE');
  marcarLidos(p);
  const enc = p.encaminhado_para && pedido(p.encaminhado_para);
  return cartao({ titulo: `${TIPOS[p.tipo].icone} ${TIPOS[p.tipo].longo}`, sub: `Suporte · pedido ${p.id}${p.protocolo ? ' · ' + p.protocolo : ''} · ${dataHora(p.criado_ts)}`, voltar: '#/meus', p: 'Grid 5 · Ver',
    corpo: `${trava('Status', pill(p.status, p) + (enc ? ` <small>encaminhado pelo líder à T.I. · protocolo ${esc(enc.protocolo)} (${esc(enc.status)})</small>` : ''))}
      ${camposDoPedido(p)}
      <span class="rot-campo">Anexos</span>${listaAnexos(p.anexos)}
      ${Object.keys(p.termos || {}).length ? trava('Termos aceitos (propostas)', Object.keys(p.termos).map((k) => esc(TERMOS[k].nome)).join(' · ')) : ''}
      <span class="rot-campo">Respostas</span>${blocoRespostas(p)}
      ${podeResolver(p) ? `<div class="acoes" style="margin-top:12px;align-items:center">${botoesResolveu(p)}</div>` : ''}
      <span class="rot-campo">Histórico (nada se apaga)</span>${blocoHistorico(p)}` });
}
function restrito(titulo, texto, voltar, area) {
  return cartao({ titulo: 'ACESSO RESTRITO', sub: `Suporte · ${area === 'SITE' ? 'site' : 'ADM interna'}`, voltar, semDuo: true,
    corpo: `<div class="restrito-box"><div class="ico" aria-hidden="true">🔒</div><h2 style="color:var(--azul);margin:6px 0">${esc(titulo)}</h2><p>${esc(texto)}</p></div>` });
}
// ---- tutorial (botão 16) ----
function telaTutorial() {
  const passos = [
    ['🆘 Botão SUPORTE', 'Fica no topo de todas as áreas do site. Clique para abrir a tela 1.'],
    ['1 · Líder de vendas', 'Dúvidas do dia a dia. Seu líder já vem preenchido; escolha como quer a resposta (Zap, E-mail ou Área de trabalho).'],
    ['2 · Suporte técnico', 'Problema no app. Escolha o módulo, descreva o problema e, se quiser, anexe até 3 prints. Gera um protocolo SUP e a T.I. responde em até 48 horas.'],
    ['3 · Sugestões', 'Ideias para melhorar a rede. Vão direto ao gestor para análise.'],
    ['4 · Ouvidoria', 'Más práticas na rede. Só o principal gestor vê, em sigilo. O retorno vem por Zap ou E-mail.'],
    ['📋 Meus pedidos', 'Acompanhe status e respostas. Quando a resposta chegar, diga se resolveu: SIM fecha o pedido, NÃO reabre.'],
  ];
  return cartao({ titulo: '🎓 TUTORIAL DO SUPORTE', sub: 'Suporte · como usar (texto provisório da prévia)', voltar: '#/t1', p: 'Tutorial',
    corpo: passos.map(([t, d]) => `<div class="opcao" style="cursor:default;text-align:left"><b>${t}</b><span>${d}</span></div>`).join('') });
}

// ---- modais ----
function modalHTML() {
  if (!MODAL) return '';
  if (MODAL.tipo === 'sobre') return modalBase('ℹ️ SOBRE O MÓDULO', esc(TXT_SOBRE), `<button type="button" class="bt-principal" data-act="fechar-modal">OK</button>`);
  if (MODAL.tipo === 'msg') return modalBase(MSG[MODAL.codigo].titulo, `${esc(MODAL.texto)}\n\n<small style="color:var(--apoio)">${MODAL.codigo} · texto do módulo Mensagens ADM (simulado nesta prévia)</small>`, `<button type="button" class="bt-principal" data-act="msg-ok">${esc(MODAL.botao)}</button>`);
  if (MODAL.tipo === 'notas') {
    const lista = S.notas[MODAL.chave] || [];
    return modalBase('📝 NOTAS E CORREÇÃO', `<small style="color:var(--apoio)">Tela: ${esc(MODAL.rotulo)} · notas com caixa de marcar, guardadas neste navegador</small>
      ${lista.map((n, i) => `<label class="nota-item ${n.feito ? 'feito' : ''}"><input type="checkbox" data-act="nota-feita" data-i="${i}" ${n.feito ? 'checked' : ''}><span>${esc(n.texto)}</span></label>`).join('') || '<p>Nenhuma nota nesta tela.</p>'}
      <label class="rot-campo" for="nota-nova">Nova nota</label><input class="campo" id="nota-nova" maxlength="300" placeholder="Escreva a correção">`,
      `<button type="button" class="bt-contorno" data-act="fechar-modal">FECHAR</button><button type="button" class="bt-principal" data-act="nota-add">ADICIONAR</button>`);
  }
  return '';
}
function modalBase(titulo, corpo, pe) {
  return `<div class="fundo" data-act="fundo-modal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-tit">
    <div class="cab"><div class="logo"><img src="${LOGO}" alt="Love Sale" style="height:40px"></div><h1 id="modal-tit">${titulo}</h1></div>
    <div class="m-corpo">${corpo}</div><div class="m-pe">${pe}</div></div></div>`;
}
