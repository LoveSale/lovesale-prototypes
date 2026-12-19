// ===== MÓDULO SUPORTE v5 · TELAS DO CORRETOR (SITE) + componentes comuns (as telas da ADM ficam em 3-adm.js) =====
'use strict';

let ERROS = {};          // erros da tela atual: { campo: mensagem }
let MODAL = null;        // { tipo: 'sobre' | 'notas' | 'msg', ... }
let ENVIANDO = false;    // trava contra clique duplo nos botões de envio

const LOGO = RAIZ_PORTAL + 'public/assets/love-sale-logo.png';
const TXT_INFO = 'Os dados já cadastrados aparecem preenchidos e nada se perde se você sair antes de terminar.';
const TXT_SOBRE = 'MÓDULO SUPORTE · objetivo (seção 2 do PDF v5)\n\n• Dar ao corretor um botão SUPORTE em todas as áreas de serviço do app.\n• O corretor escreve o pedido primeiro e escolhe depois para quem enviar.\n• Levar cada pedido à pessoa certa: líder, T.I., gestor ou denúncia de condutas (ouvidoria).\n• Resolver rápido as dúvidas do dia a dia com o líder de vendas.\n• Registrar problemas do app com protocolo, print e dados do celular.\n• Responder o suporte técnico em até 48 horas.\n• Receber sugestões de melhoria direto no gestor.\n• Ter um canal de ouvidoria sigiloso sobre más práticas na rede.\n• Avisar o corretor sempre que a resposta chegar.\n\nPRÉVIA: dados fictícios, guardados só neste navegador. Nenhum WhatsApp, e-mail ou integração real.';

// ---- componentes ----
function faixa(area) {
  const site = area === 'SITE';
  const sel = site
    ? `<label class="perfil-sel">Corretor (simulação)<select data-act="trocar-corretor" aria-label="Corretor da demonstração">${Object.values(CORRETORES).map((c) => `<option value="${c.id}" ${c.id === S.corretor_id ? 'selected' : ''}>${esc(c.nome)} · ${esc(c.cidade)}</option>`).join('')}</select></label>`
    : `<label class="perfil-sel">Ver como (simulação)<select data-act="trocar-perfil" aria-label="Perfil da ADM">${Object.entries(PERFIS_ADM).map(([k, p]) => `<option value="${k}" ${k === S.perfil_adm ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>`;
  return `<nav class="faixa-prev" aria-label="Navegação da prévia"><div class="faixa-prev-in${site ? ' sp-alinha' : ''}">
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
      <div class="pe">${voltar ? `<a href="${voltar}" data-voltar data-balao="voltar">‹ VOLTAR</a>` : '<span></span>'}<span>${p || ''}</span></div>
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
const listaAnexos = (anexos) => (anexos && anexos.length ? `<div class="anexos-lista">${anexos.map((a) => `<div class="anexo">${a.mini ? `<img src="${a.mini}" alt="Miniatura de ${esc(a.nome)}">` : '<span aria-hidden="true">📄</span>'}<span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span></div>`).join('')}</div>` : '<div class="trava" style="font-weight:500">Sem anexos</div>');

// ===================================================================================================================
// SITE DO CORRETOR · SUPORTE v5 (PDF "MÓDULO SUPORTE – MÓDULO COMPLETO – LOVE SALE (v5)", páginas 2 e 3 · reunião 14/12/2026)
// Tela inicial: no centro só "Assunto" e "Descreva seu pedido"; à esquerda, ENVIAR PARA com os 4 destinos e MEUS PEDIDOS.
// O corretor escreve primeiro e escolhe o destino depois. Ao escolher (#/t2 a #/t5, mesmas rotas das telas 2 a 5 do v2), o texto
// continua lá, a mensagem do destino (tabela da página 2/3) aparece numa janela com os campos que só aquele destino pede
// (resposta por, módulo, parte da rede, retorno), o "Anexar documentos" e os botões CANCELAR e ENVIAR.
// Sem grids nesta tela: ficam em MEUS PEDIDOS (#/meus). O TUTORIAL fica fora do formulário (barra do site, #/tutorial).
// Protocolos SUP, filas da ADM, respostas, prazo de 48 h, "Resolveu?" e o sigilo das denúncias continuam como no v2.
// ===================================================================================================================
const DESTINOS = {
  lider: { k: 't2', rota: '#/t2', tipo: 'lider', icone: '👥', nome: 'Líder de vendas', linha: 'seu líder responde', titulo: 'ENVIAR PARA O LÍDER DE VENDAS',
    msg: 'Você poderá enviar uma mensagem ao seu líder de vendas e aguardar o retorno pelo zap, e-mail ou área de trabalho.' },
  tecnico: { k: 't3', rota: '#/t3', tipo: 'tecnico', icone: '🛠️', nome: 'Suporte técnico do app', linha: 'T.I. em até 48 horas', titulo: 'ENVIAR PARA O SUPORTE TÉCNICO DO APP',
    msg: 'Obrigado por ajudar nas melhorias da nossa rede de negócios. Att. Equipe T.I.' },
  sugestao: { k: 't4', rota: '#/t4', tipo: 'sugestao', icone: '💡', nome: 'Sugestões de melhorias', linha: 'vai ao gestor', titulo: 'ENVIAR SUGESTÃO DE MELHORIA',
    msg: 'Obrigado pelas sugestões de melhorias. Seu pedido será encaminhado diretamente ao gestor para análise. Att. Equipe Love Sale.' },
  ouvidoria: { k: 't5', rota: '#/t5', tipo: 'ouvidoria', icone: '🔒', nome: 'Denúncia de condutas', linha: 'só o principal gestor', titulo: 'DENÚNCIA DE CONDUTAS · SIGILOSA',
    // 18/12/2026: antes do envio, o texto explica o sigilo; o "Recebemos sua denúncia" (SU-08) só aparece depois de ENVIAR
    msg: 'Sua denúncia de conduta antiética será lida somente pelo principal gestor da rede, com total sigilo sobre sua identidade. Você terá retorno pelo zap ou e-mail que escolher. Confira o relato e clique em ENVIAR.' },
};
const DESTINO_DA_ROTA = { t2: 'lider', t3: 'tecnico', t4: 'sugestao', t5: 'ouvidoria' };
let PROX_ERROS = null; // erros da tela inicial que devem aparecer depois da troca de rota (hashchange limpa ERROS)

// ---- moldura do site: barra do site (PDF p. 2) + coluna ENVIAR PARA + cartão central ----
function siteTopo() {
  const c = corretor(S.corretor_id);
  const links = [['Início', RAIZ_PORTAL + 'index.html'], ['Imóveis', RAIZ_PORTAL + 'index.html'], ['🆘 Suporte', '#/t1', true], ['Lançamentos', RAIZ_PORTAL + 'index.html'], ['Leilões', RAIZ_PORTAL + 'index.html'], ['Minha área', RAIZ_PORTAL + 'app/area-trabalho/index.html']];
  return `<header class="sp-topo"><div class="sp-topo-in sp-alinha">
    <a class="sp-marca" href="${RAIZ_PORTAL}index.html" aria-label="Love Sale · início"><img src="${LOGO}" alt="Love Sale"></a>
    <nav class="sp-nav" aria-label="Menu do site">${links.map(([t, h, on]) => `<a href="${h}"${on ? ' class="on" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <a class="sp-tutorial" href="#/tutorial" data-act="tutorial">🎓 Tutorial</a>
    <span class="sp-usu" title="Corretor da simulação (troque na faixa de cima)">👤 ${esc(c.nome)}</span>
  </div></header>`;
}
function siteLado(ativo) {
  const nl = naoLidosDoCorretor(S.corretor_id).length;
  const bt = (chave, d) => `<button type="button" class="sp-dest${ativo === chave ? ' on' : ''}" data-act="destino" data-d="${chave}" data-balao="destino-${chave}"${ativo === chave ? ' aria-current="true"' : ''}>
      <span class="sp-dest-ico" aria-hidden="true">${d.icone}</span><span><b>${d.nome}</b><small>${d.linha}</small></span></button>`;
  return `<aside class="sp-lado" aria-label="Enviar para">
    <div class="sp-lado-tit">📨 ENVIAR PARA</div>
    ${Object.entries(DESTINOS).map(([k, d]) => bt(k, d)).join('')}
    <a class="sp-dest sp-meus${ativo === 'meus' ? ' on' : ''}" href="#/meus" data-balao="meus-pedidos"${ativo === 'meus' ? ' aria-current="page"' : ''}><span class="sp-dest-ico" aria-hidden="true">📋</span>
      <span><b>Meus pedidos</b><small>pedidos e respostas${nl ? ` · <em class="sp-novas">${nl} nova(s)</em>` : ''}</small></span></a>
  </aside>`;
}
function siteCartao({ titulo, sub, corpo, ativo, p }) {
  // moldura alinhada ao portal (Área de Trabalho e Sobre Nós): contêiner .site; SOBRE e NOTAS no cabeçalho azul, sem linha própria
  return `${siteTopo()}<div class="site sp-grade${ativo === 'form' || DESTINOS[ativo] ? ' sp-form' : ''}">
    ${siteLado(ativo)}
    <main class="sp-card"><header class="sp-card-cab"><div class="sp-card-tit"><h1>${titulo}</h1><p>${sub}</p></div>
        <div class="sp-duo"><button type="button" class="bt-contorno" data-act="sobre">ℹ️ SOBRE O MÓDULO</button><button type="button" class="bt-contorno" data-act="notas">📝 NOTAS E CORREÇÃO</button></div></header>
      <div class="sp-card-corpo">
        ${corpo}
        ${p ? `<div class="sp-pe"><span>${p}</span></div>` : ''}
      </div></main></div>`;
}

// ---- TELA 1 · descreva seu pedido e escolha o envio ----
function campoLinha(k, nome, rot, { obrig, max = 120, ph = '' } = {}) {
  const v = rasc(k)[nome] || '';
  const erro = ERROS[nome];
  const id = `f-${k}-${nome}`;
  return `<label class="rot-campo" for="${id}">${rot}${obrig ? ' <span class="ast">*</span>' : ''}</label>
    <input class="campo${erro ? ' erro' : ''}" id="${id}" data-r="${k}" name="${nome}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(v)}" autocomplete="off"${obrig ? ' aria-required="true"' : ''}${erro ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}>
    ${erro ? `<p class="msg-erro" id="${id}-e" role="alert">${esc(erro)}</p>` : ''}`;
}
function tela1(destino) {
  const r = rasc('t1');
  const tem = obrigatorio(r.assunto) || obrigatorio(r.pedido);
  return siteCartao({ titulo: '🆘 SUPORTE LOVE SALE', sub: 'Escreva o seu pedido e escolha para quem enviar', ativo: destino || 'form', p: 'Tela 1',
    corpo: `<div class="aviso-amarelo sp-aviso">✍️ Descreva seu pedido e escolha para quem enviar.</div>
      ${campoLinha('t1', 'assunto', 'Assunto', { obrig: true, ph: 'escreva aqui' })}
      ${campoTexto('t1', 'pedido', 'Descreva seu pedido', { obrig: true })}
      ${anexoTela1()}
      <div class="sp-acoes1"><button type="button" class="bt-contorno" data-act="cancelar">✖ CANCELAR</button>
        <span class="sp-dica">${tem ? '✓ Seu texto fica guardado neste navegador. Agora escolha para quem enviar.' : 'Nada se perde se você sair antes de enviar: o texto fica guardado neste navegador.'}</span></div>` });
}

// ---- "Anexar documento" da tela inicial (print de referência de 16/12/2026: um único botão logo abaixo da descrição) ----
// O anexo fica no rascunho da tela 1 e é aproveitado pelo destino escolhido, conforme a regra de cada um (anexosDoDestino).
// Aceita o mais amplo (imagem, PDF, Word ou texto · até 3 arquivos · até 10 MB); cada destino filtra o que pode levar.
function anexoTela1() {
  const lista = rasc('t1').anexos || [];
  const id = 'f-t1-anexos';
  return `<div class="sp-anexar">
    <label class="bt-contorno sp-anexar-bt" for="${id}" tabindex="0" role="button" data-alvo="${id}" data-balao="anexar-documento">📎 Anexar documento</label>
    <input class="sr-only" type="file" id="${id}" data-anexo="t1" data-tipo="documento" accept="image/*,.pdf,.doc,.docx,.txt" multiple tabindex="-1">
    <span class="sp-anexar-dica">${lista.length ? `${lista.length} arquivo(s) anexado(s)` : 'Nenhum arquivo selecionado'} · opcional · imagem, PDF, Word ou texto · até ${LIM.provas} arquivos · até ${LIM.provaMB} MB cada</span>
    ${ERROS.anexos ? `<p class="msg-erro" role="alert">${esc(ERROS.anexos)}</p>` : ''}
    ${lista.length ? `<div class="anexos-lista">${lista.map((a, i) => `<div class="anexo">${a.mini ? `<img src="${a.mini}" alt="">` : '<span aria-hidden="true">📄</span>'}
      <span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span><span>${(a.tam / 1024 / 1024).toFixed(1)} MB</span>
      <button type="button" data-act="tirar-anexo" data-k="t1" data-i="${i}" aria-label="Tirar ${esc(a.nome)} do pedido">✕</button></div>`).join('')}</div>` : ''}
  </div>`;
}
// regras de anexo de cada destino (v5): suporte técnico só print (imagem até 5 MB, até 3); denúncia print, foto ou documento
// (até 3, fluxo sigiloso); líder e sugestões: A CONFIRMAR com o Armando, por isso o anexo não segue para esses destinos.
function anexosDoDestino(d) {
  const lista = rasc('t1').anexos || [];
  if (d === 'tecnico') {
    const vai = [], fica = [];
    lista.forEach((a) => (/^image\//.test(a.tipo) && a.tam <= LIM.printMB * 1024 * 1024 && vai.length < LIM.prints ? vai : fica).push(a));
    return { vai, fica, motivo: `o suporte técnico aceita só print da tela: imagem até ${LIM.printMB} MB, no máximo ${LIM.prints}` };
  }
  if (d === 'ouvidoria') return { vai: lista.slice(0, LIM.provas), fica: lista.slice(LIM.provas), motivo: `limite de ${LIM.provas} arquivos` };
  return { vai: [], fica: lista, motivo: 'anexo neste destino ainda A CONFIRMAR com o Armando', pendente: true };
}
function anexosDestinoHTML(d) {
  const { vai, fica, motivo, pendente } = anexosDoDestino(d);
  const nomes = (l) => l.map((a) => `<div class="anexo">${a.mini ? `<img src="${a.mini}" alt="">` : '<span aria-hidden="true">📄</span>'}<span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span></div>`).join('');
  const sem = !vai.length && !fica.length;
  return `<div class="sp-anexo-dest${pendente ? ' pend' : ''}"><b>📎 ANEXO DO PEDIDO</b>
    ${sem ? `<span>${pendente ? 'A CONFIRMAR com o Armando: o v5 prevê anexo só no suporte técnico (print) e na denúncia (print, foto ou documento).' : 'Nenhum arquivo anexado. Para anexar, clique em CANCELAR e use “Anexar documento” abaixo da descrição.'}</span>` : ''}
    ${vai.length ? `<span>Segue com o pedido:</span><div class="anexos-lista">${nomes(vai)}</div>` : ''}
    ${fica.length ? `<span class="sp-anexo-fica">Não segue para este destino (${esc(motivo)}). Continua guardado no rascunho:</span><div class="anexos-lista">${nomes(fica)}</div>` : ''}
  </div>`;
}

// ---- janela do destino (mensagem do PDF + campos do destino + anexo da tela inicial + CANCELAR / ENVIAR) ----
function destinoCampos(d) {
  const c = corretor(S.corretor_id), lid = liderDe(c.id);
  if (d === 'lider') return `${trava('Seu líder de vendas', esc(lid ? lid.nome : 'Sem líder cadastrado: o pedido vai à ADM') + ' <small>o app já sabe qual é (regra 1)</small>')}
      ${campoRadio('t2', 'resposta_por', 'Quero a resposta por', ['Zap', 'E-mail', 'Área de trabalho'], { obrig: true })}
      ${anexosDestinoHTML('lider')}`;
  if (d === 'tecnico') return `${campoRadio('t3', 'modulo', 'Nome do módulo com problemas técnicos', MODULOS_APP, { obrig: true })}
      ${anexosDestinoHTML('tecnico')}
      ${trava('Modelo do celular e versão do app', esc(aparelho() + ' · ' + VERSAO_APP) + ` <small>enviados automaticamente (regra 4) · gera o protocolo SUP-${String(S.seq_sup + 1).padStart(4, '0')}</small>`)}
      ${termo('t3', 'T1')}`;
  if (d === 'sugestao') return `${campoRadio('t4', 'parte', 'Sobre qual parte da rede?', PARTES_REDE)}
      ${anexosDestinoHTML('sugestao')}
      ${termo('t4', 'T3')}`;
  return `${trava('Corretor', esc(c.nome) + ' <small>preenchido pelo app (sigiloso) · só o principal gestor vê o nome</small>')}
      ${campoRadio('t5', 'retorno', 'Prefiro o retorno por', ['Zap', 'E-mail'], { obrig: true })}
      ${anexosDestinoHTML('ouvidoria')}
      <p class="sp-sigilo">🔒 Os anexos da denúncia seguem no fluxo sigiloso: só o principal gestor vê.</p>
      ${termo('t5', 'T2')}`;
}
function destinoModalHTML(d) {
  const D = DESTINOS[d]; const r = rasc('t1');
  const falta = !obrigatorio(r.assunto) || !obrigatorio(r.pedido);
  return `<div class="fundo" data-act="fundo-destino"><div class="sp-modal" role="dialog" aria-modal="true" aria-labelledby="sp-modal-t">
    <div class="sp-modal-cab"><h2 id="sp-modal-t">${D.icone} ${D.titulo}</h2></div>
    <div class="sp-modal-corpo">
      <p class="sp-modal-msg">${esc(D.msg)}</p>
      <div class="sp-resumo">${falta ? '<b class="vermelho">Escreva o assunto e o pedido antes de enviar: clique em CANCELAR e preencha a tela.</b>'
        : `<small>SEU PEDIDO · escrito na tela de suporte (continua guardado)</small><b>${esc(r.assunto.trim())}</b><span>${esc(resumo(r.pedido.trim(), 220))}</span>`}</div>
      ${destinoCampos(d)}
    </div>
    <div class="sp-modal-pe"><button type="button" class="bt-contorno" data-act="destino-cancelar">✖ CANCELAR</button><button type="button" class="bt-principal" data-act="enviar-destino" data-d="${d}">📨 ENVIAR</button></div>
  </div></div>`;
}
function abrirDestino(d) {
  const r = rasc('t1'); ERROS = {};
  if (!obrigatorio(r.assunto)) ERROS.assunto = 'Escreva o assunto.';
  if (!obrigatorio(r.pedido)) ERROS.pedido = 'Descreva o seu pedido.';
  if (Object.keys(ERROS).length) { render(); focarErro(); toast('Escreva primeiro o assunto e o pedido. Depois escolha o envio.'); return; }
  location.hash = DESTINOS[d].rota;
}

// ---- envio (os campos digitados na tela inicial são aproveitados no pedido de cada destino) ----
const obrigatorio = (v) => String(v || '').trim().length > 0;
function validar(k, regras) {
  const r = rasc(k); ERROS = {};
  regras.forEach(([nome, msg]) => { if (!obrigatorio(r[nome])) ERROS[nome] = msg; });
  return Object.keys(ERROS).length === 0;
}
function termosAceitos(k) { const r = rasc(k); const t = {}; Object.keys(TERMOS).forEach((c) => { if (r['termo_' + c]) t[c] = agora(); }); return t; }
function enviarDestino(d) {
  if (ENVIANDO) return;
  const D = DESTINOS[d]; if (!D) return;
  const t1 = rasc('t1');
  if (!obrigatorio(t1.assunto) || !obrigatorio(t1.pedido)) {
    PROX_ERROS = {}; if (!obrigatorio(t1.assunto)) PROX_ERROS.assunto = 'Escreva o assunto.'; if (!obrigatorio(t1.pedido)) PROX_ERROS.pedido = 'Descreva o seu pedido.';
    location.hash = '#/t1'; toast('Escreva o assunto e o pedido antes de enviar.'); return;
  }
  const k = D.k; const r = rasc(k);
  const regras = { t2: [['resposta_por', 'Escolha como quer receber a resposta.']], t3: [['modulo', 'Escolha o módulo com problema.']], t4: [], t5: [['retorno', 'Escolha como prefere o retorno: Zap ou E-mail.']] }[k];
  if (!validar(k, regras)) { render(); focarErro(); toast('Confira os campos marcados em vermelho.'); return; }
  ENVIANDO = true;
  const assunto = t1.assunto.trim(); const texto = t1.pedido.trim();
  let p;
  if (k === 't2') p = criarPedido('lider', { assunto, pedido: texto, resposta_por: r.resposta_por });
  if (k === 't3') p = criarPedido('tecnico', { assunto, modulo: r.modulo, descricao: texto, aparelho: aparelho(), versao: VERSAO_APP }, anexosDoDestino('tecnico').vai, termosAceitos(k));
  if (k === 't4') p = criarPedido('sugestao', { assunto, parte: r.parte || '', sugestao: texto }, [], termosAceitos(k));
  if (k === 't5') p = criarPedido('ouvidoria', { assunto, relato: texto, retorno: r.retorno }, anexosDoDestino('ouvidoria').vai, termosAceitos(k));
  delete S.rascunhos[k]; delete S.rascunhos.t1; salvar();
  if (AVISO_COTA) toast('Atenção: o navegador ficou sem espaço para guardar os anexos desta prévia.');
  const msg = k === 't3'
    ? { tipo: 'msg', codigo: 'SU-04', texto: msgTexto('SU-04', { 'SUP-0000': p.protocolo }), botao: 'ACOMPANHAR PEDIDO', ir: '#/meus?p=' + p.id }
    : k === 't5' ? { tipo: 'msg', codigo: 'SU-08', texto: msgTexto('SU-08'), botao: 'OK', ir: '#/meus?p=' + p.id } // denúncia: "Recebemos sua denúncia…" já enviada
    : { tipo: 'msg', codigo: 'SU-12', texto: msgTexto('SU-12'), botao: 'OK', ir: '#/meus?p=' + p.id };
  ENVIANDO = false;
  location.hash = '#/t1'; // fecha a janela do destino; a mensagem SU aparece por cima da tela inicial já limpa
  MODAL = msg; render();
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

// ---- MEUS PEDIDOS · grid 5 dividido por destino (PDF v5 p. 3: os grids saíram da tela principal e ficam aqui) ----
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
const textoDoPedido = (p) => p.campos.pedido || p.campos.descricao || p.campos.problema || p.campos.sugestao || p.campos.relato || '';
const assuntoDe = (p) => p.campos.assunto || resumo(textoDoPedido(p), 44);
function grid5(destaque) {
  const c = corretor(S.corretor_id);
  const meus = S.pedidos.filter((p) => p.corretor_id === c.id).sort((a, b) => b.criado_ts - a.criado_ts);
  const novos = new Set(naoLidosDoCorretor(c.id).map((a) => a.pedido_id));
  const acao = (p) => `<div class="acoes"><a class="bt-acao cheio" href="#/pedido/${p.id}">${p.respostas.length ? '📩 Ver resposta' : '📂 Abrir'}</a>${botoesResolveu(p)}</div>`;
  const linha = (p, primeira) => `<tr class="${p.id === destaque ? 'destaque' : ''}">
      <td data-l="${primeira[0]}">${primeira[1](p)}</td>
      <td data-l="Assunto">${esc(assuntoDe(p))}${novos.has(p.id) ? ' <span class="pill aberto">resposta nova</span>' : ''}</td>
      <td data-l="Status">${pill(p.status, p)}</td>
      <td data-l="Ação">${acao(p)}</td></tr>`;
  const DATA = ['Data', (p) => dataCurta(p.criado_ts) + ' ' + dataHora(p.criado_ts).slice(11)];
  const PROTO = ['Protocolo', (p) => linhaProtocolo(p)];
  const secoes = [
    ['👥 LÍDER DE VENDAS', 'lider', DATA], ['🛠️ SUPORTE TÉCNICO', 'tecnico', PROTO], ['💡 SUGESTÕES', 'sugestao', DATA], ['🔒 DENÚNCIAS DE CONDUTAS', 'ouvidoria', DATA],
  ].map(([tit, tipo, prim]) => {
    const lista = meus.filter((p) => p.tipo === tipo);
    return `<section class="sp-secao"><h2>${tit}</h2><div class="tabela-wrap"><table class="grid sp-grid"><thead><tr><th>${prim[0]}</th><th>Assunto</th><th>Status</th><th>Ação</th></tr></thead>
      <tbody>${lista.map((p) => linha(p, prim)).join('') || '<tr><td colspan="4" class="vazio">Nenhum pedido aqui ainda.</td></tr>'}</tbody></table></div>
      ${tipo === 'ouvidoria' && lista.length ? '<p class="sp-sigilo">🔒 Sigiloso: só você e o principal gestor veem estas denúncias.</p>' : ''}</section>`;
  }).join('');
  return siteCartao({ titulo: '🆘 SUPORTE LOVE SALE', sub: 'Todos os seus pedidos e respostas ficam aqui', ativo: 'meus', p: 'Meus pedidos · grid 5',
    corpo: `${secoes}
      <p class="sp-nota">Resolveu? SIM fecha o pedido · NÃO reabre (regra 11). Nada se apaga (regra 12). Só aparecem os pedidos de ${esc(c.nome)}.</p>
      <a class="bt-principal sp-voltar" href="#/t1">⬅️ VOLTAR</a>` });
}
// ---- detalhe do pedido (corretor) ----
function blocoRespostas(p) {
  return p.respostas.length ? p.respostas.map((r) => `<div class="resp"><small>${esc(r.papel)} · ${esc(r.quem)} · ${dataHora(r.ts)}</small>${esc(r.texto)}</div>`).join('') : '<div class="trava" style="font-weight:500">Ainda sem resposta. Você será avisado quando ela chegar (SU-10).</div>';
}
const blocoHistorico = (p) => `<ul class="hist">${p.historico.map((h) => `<li><b>${dataHora(h.ts)}</b> · ${esc(h.quem)} · ${esc(h.acao)}</li>`).join('')}</ul>`;
function camposDoPedido(p) {
  const c = p.campos; const linhas = [];
  if (c.assunto) linhas.push(['Assunto', c.assunto]);
  if (p.tipo === 'lider') linhas.push(['Pedido', c.pedido], ['Resposta por', c.resposta_por]);
  if (p.tipo === 'tecnico') { linhas.push(['Módulo', c.modulo], ['Problema', c.problema || c.descricao]); if (c.obs) linhas.push(['Mais observações', c.obs]); if (c.pedido_original) linhas.push(['Pedido original ao líder', c.pedido_original]); linhas.push(['Celular e versão do app', c.aparelho ? c.aparelho + ' · ' + c.versao : 'não informado (aberto pelo líder)']); }
  if (p.tipo === 'sugestao') linhas.push(['Parte da rede', c.parte || 'não informada'], ['Sugestão', c.sugestao]);
  if (p.tipo === 'ouvidoria') linhas.push(['Relato', c.relato], ['Retorno preferido', c.retorno]);
  return linhas.map(([r, v]) => trava(esc(r), esc(v))).join('');
}
function telaPedido(id) {
  const p = pedido(id);
  if (!p || p.corretor_id !== S.corretor_id) return siteCartao({ titulo: '🔒 ACESSO RESTRITO', sub: 'Este pedido não é do corretor escolhido', ativo: 'meus',
    corpo: `<div class="restrito-box"><p>Cada corretor só vê os próprios pedidos. Troque o corretor na faixa de cima ou volte a Meus pedidos.</p></div><a class="bt-principal sp-voltar" href="#/meus">⬅️ VOLTAR</a>` });
  marcarLidos(p);
  const enc = p.encaminhado_para && pedido(p.encaminhado_para);
  return siteCartao({ titulo: `${TIPOS[p.tipo].icone} ${esc(assuntoDe(p))}`, sub: `${TIPOS[p.tipo].longo} · pedido ${p.id}${p.protocolo ? ' · ' + p.protocolo : ''} · ${dataHora(p.criado_ts)}`, ativo: 'meus', p: 'Meus pedidos · ver pedido',
    corpo: `${trava('Status', pill(p.status, p) + (enc ? ` <small>encaminhado pelo líder à T.I. · protocolo ${esc(enc.protocolo)} (${esc(enc.status)})</small>` : ''))}
      ${camposDoPedido(p)}
      <span class="rot-campo">Anexos${p.tipo === 'ouvidoria' ? ' (sigilosos)' : ''}</span>${listaAnexos(p.anexos)}
      ${Object.keys(p.termos || {}).length ? trava('Termos aceitos (propostas)', Object.keys(p.termos).map((k) => esc(TERMOS[k].nome)).join(' · ')) : ''}
      <span class="rot-campo">Respostas</span>${blocoRespostas(p)}
      ${podeResolver(p) ? `<div class="acoes" style="margin-top:12px;align-items:center">${botoesResolveu(p)}</div>` : ''}
      <span class="rot-campo">Histórico (nada se apaga)</span>${blocoHistorico(p)}
      <a class="bt-principal sp-voltar" href="#/meus" data-voltar>⬅️ VOLTAR A MEUS PEDIDOS</a>` });
}
function restrito(titulo, texto, voltar, area) {
  return cartao({ titulo: 'ACESSO RESTRITO', sub: `Suporte · ${area === 'SITE' ? 'site' : 'ADM interna'}`, voltar, semDuo: true,
    corpo: `<div class="restrito-box"><div class="ico" aria-hidden="true">🔒</div><h2 style="color:var(--azul);margin:6px 0">${esc(titulo)}</h2><p>${esc(texto)}</p></div>` });
}
// ---- tutorial (seção 18 do v5 · fora da tela do formulário) ----
function telaTutorial() {
  const passos = [
    ['1 · Onde fica o botão SUPORTE', 'No topo de todas as áreas de serviço do site e, na Home, em Mais informações › Suporte.'],
    ['2 · Qual das 4 opções escolher', 'Escreva primeiro o assunto e o pedido. Depois escolha para quem enviar: Líder de vendas (dúvidas do dia a dia), Suporte técnico do app (problema no aplicativo), Sugestões de melhorias (ideias para a rede) ou Denúncia de condutas (sigilosa).'],
    ['3 · Como mandar um print do erro', 'No Suporte técnico, use 📎 Anexar documentos: até 3 imagens. Na denúncia, você pode anexar print, foto ou documento, em sigilo.'],
    ['4 · Como acompanhar o protocolo', 'O suporte técnico gera um protocolo SUP e a T.I. responde em até 48 horas. Em 📋 Meus pedidos você vê o status e as respostas e diz se resolveu: SIM fecha, NÃO reabre.'],
    ['5 · Como funciona o sigilo da denúncia', 'Só o principal gestor da rede lê a denúncia e os anexos. O retorno vem pelo Zap ou e-mail que você escolher.'],
  ];
  return siteCartao({ titulo: '🎓 TUTORIAL DO SUPORTE', sub: 'Como usar o Suporte Love Sale (texto provisório da prévia)', ativo: 'tutorial', p: 'Tutorial',
    corpo: passos.map(([t, d]) => `<div class="opcao" style="cursor:default;text-align:left"><b>${t}</b><span>${d}</span></div>`).join('') + '<a class="bt-principal sp-voltar" href="#/t1">⬅️ VOLTAR AO SUPORTE</a>' });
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
