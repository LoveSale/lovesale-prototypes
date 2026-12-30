// ===== MÓDULO SUPORTE v5 · TELAS DO CORRETOR (SITE) + componentes comuns (as telas da ADM ficam em 3-adm.js) =====
// Visual do Design Kit (23/12/2026): as mesmas peças do Suporte da área de trabalho (lib/kit/ls-suporte-area.js):
// cabeçalho .topo, faixa .tm-faixa, coluna .tm-lado, cartões .sa-cartao, .chip, .inp, .btn, .gadv, .selo e #modal.
'use strict';

let ERROS = {};          // erros da tela atual: { campo: mensagem }
let MODAL = null;        // mensagem de enviado: { tipo: 'msg', ... }. As outras janelas são LS.modal, do kit
let ENVIANDO = false;    // trava contra clique duplo nos botões de envio

const LOGO = RAIZ_PORTAL + 'public/assets/logo-h.png';
const TXT_INFO = 'Os dados já cadastrados aparecem preenchidos e nada se perde se você sair antes de terminar.';
const TXT_SOBRE = 'MÓDULO SUPORTE · objetivo\n\n• Dar ao corretor um botão SUPORTE em todas as áreas de serviço do app.\n• O corretor escreve o pedido primeiro e escolhe depois para quem enviar.\n• Levar cada pedido à pessoa certa: líder, T.I., gestor ou denúncia de condutas (ouvidoria).\n• Resolver rápido as dúvidas do dia a dia com o líder de vendas.\n• Registrar problemas do app com protocolo, print e dados do celular.\n• Responder o suporte técnico em até 48 horas.\n• Receber sugestões de melhoria direto no gestor.\n• Ter um canal de ouvidoria sigiloso sobre más práticas na rede.\n• Avisar o corretor sempre que a resposta chegar.\n\nPRÉVIA: dados fictícios, guardados só neste navegador. Nenhum WhatsApp, e-mail ou integração real.';

// ---- componentes ----
// Perfil da ADM na simulação (fica acima do cartão, junto de SOBRE O MÓDULO e NOTAS E CORREÇÃO)
const seletorPerfil = () => `<label class="sup-sim">Ver como (simulação)<select class="inp" data-act="trocar-perfil" aria-label="Perfil da ADM">${Object.entries(PERFIS_ADM).map(([k, p]) => `<option value="${k}" ${k === S.perfil_adm ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>`;
const botoesModulo = () => `<button type="button" class="btn contorno" data-act="sobre">ℹ️ Sobre o módulo</button><button type="button" class="btn contorno" data-act="notas">📝 Notas e correção</button>`;
const bloco = (titulo, corpo) => `<section class="sa-bloco"><h3>${titulo}</h3>${corpo}</section>`;
// Cartão das telas da ADM e da página de testes. O cabeçalho com a trilha é da moldura (components/modulos-adm/moldura-modulos.js),
// que lê .cab h1 (nome da tela) e [data-voltar] (destino do voltar).
function cartao({ titulo, sub, corpo, voltar, largo, semDuo, semPerfil }) {
  return `<main class="pagina sup-pagina${largo ? ' largo' : ''}">
    ${semDuo && semPerfil ? '' : `<div class="sup-barra">${semPerfil ? '' : seletorPerfil()}${semDuo ? '' : `<div class="sup-barra-bts">${botoesModulo()}</div>`}</div>`}
    <div class="g-topo cab"><div><h1 class="g-titulo">${titulo}</h1><div class="g-desc">${sub}</div></div></div>
    <section class="sa-cartao"><div class="sa-cartao-corpo">${corpo}</div></section>
    ${voltar ? `<div><a class="btn contorno" href="${voltar}" data-voltar data-balao="voltar">← Voltar</a></div>` : ''}</main>`;
}
const info = () => `<p class="mp">${TXT_INFO}</p>`;
const trava = (rot, valor) => `<div class="sa-meta sup-meta"><small>${rot}</small><div>${valor}</div></div>`;
const travado = (rot, valor) => `<div class="campo trav"><label>${rot}</label><div class="inp-trav">🔒 ${valor}</div></div>`;
// 29/12/2026 · o pedido que o corretor está escrevendo: separado por conta e por destino e só enquanto a aba está aberta, com as mesmas
// funções das áreas dos usuários (lib/api/suporte-area.js). O arquivo do anexo não fica no rascunho; a tela avisa quando o texto volta.
const PAPEL_SITE = 'site';
let FORM = null; // { conta, tipo, campo, opcoes, texto: { assunto, pedido, anexos }, tinhaAnexo }
function formSite() {
  const conta = S.corretor_id;
  const tipo = DESTINO_DA_ROTA[rota().p[0]] || 'lider';
  if (FORM && FORM.conta === conta && FORM.tipo === tipo) return FORM;
  soltarAnexos();
  const g = ApiSuporteArea.rascunho(PAPEL_SITE, conta, tipo) || {};
  const a = atendimento(tipo);
  const opcao = a.opcoes.includes(g.opcao) ? g.opcao : ''; // opção que saiu da tela: a pessoa escolhe de novo
  FORM = { conta, tipo, campo: a.campo, opcoes: { [a.campo]: opcao, [a.campo + '_outro']: g.outro || '' }, texto: { assunto: g.assunto || '', pedido: g.texto || '', anexos: [] }, tinhaAnexo: !!g.tinhaAnexo };
  return FORM;
}
// menos: anexos que foram no pedido enviado e continuam guardados
function soltarAnexos(menos = []) {
  if (FORM) FORM.texto.anexos.filter((a) => !menos.includes(a)).forEach((a) => ApiSuporteArea.apagarAnexo(a.ref));
}
function guardarForm() {
  const f = formSite();
  ApiSuporteArea.guardarRascunho(PAPEL_SITE, f.conta, f.tipo, { opcao: f.opcoes[f.campo], outro: f.opcoes[f.campo + '_outro'], assunto: f.texto.assunto, texto: f.texto.pedido, tinhaAnexo: f.tinhaAnexo || f.texto.anexos.length > 0 });
}
function apagarForm(enviados) {
  const f = formSite();
  soltarAnexos(enviados);
  ApiSuporteArea.apagarRascunho(PAPEL_SITE, f.conta, f.tipo);
  FORM = null;
}
function temAlgoEscrito() {
  const f = formSite();
  return [f.opcoes[f.campo + '_outro'], f.texto.assunto, f.texto.pedido].some((x) => x.trim()) || f.texto.anexos.length > 0;
}
// a resposta que o corretor escreve num pedido (rp-<id>): também só nesta aba, por conta e por pedido
let RESPOSTA = null;
function respostaSite(id) {
  const conta = S.corretor_id;
  if (!RESPOSTA || RESPOSTA.conta !== conta || RESPOSTA.id !== id) RESPOSTA = { conta, id, resposta: ApiSuporteArea.rascunhoResposta(PAPEL_SITE, conta, id) };
  return RESPOSTA;
}
const doSite = (k) => /^t[1-5]$|^rp-/.test(k);
// t1 a t5 = pedido do corretor; rp- = resposta do corretor; os demais = respostas da ADM, em S.rascunhos.
// 29/12/2026: o rascunho da ADM é de quem escreveu (chave "<perfil>|<k>"): outro perfil não vê nem envia. O que tinha ficado
// guardado sem perfil não aparece para ninguém, porque não dá para saber de quem é.
const chaveRasc = (k) => S.perfil_adm + '|' + k;
function rasc(k) {
  if (k.startsWith('rp-')) return respostaSite(k.slice(3));
  if (doSite(k)) return k === 't1' ? formSite().texto : formSite().opcoes;
  const c = chaveRasc(k);
  return (S.rascunhos[c] = S.rascunhos[c] || {});
}
function guardarRasc(k) {
  if (k.startsWith('rp-')) { const r = rasc(k); ApiSuporteArea.guardarRascunhoResposta(PAPEL_SITE, r.conta, r.id, r.resposta); return; }
  if (doSite(k)) guardarForm(); else salvar();
}
const ast = (obrig) => (obrig ? ' <span class="ast">*</span>' : '');
const erroHTML = (nome, id) => (ERROS[nome] ? `<div class="erro"${id ? ` id="${id}-e"` : ''} role="alert">${esc(ERROS[nome])}</div>` : '');
const ariaErro = (nome, id, obrig) => `${obrig ? ' aria-required="true"' : ''}${ERROS[nome] ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}`;
function campoTexto(k, nome, rot, { obrig, linhas = 5, max = LIM.linhas5, ph = '' } = {}) {
  const v = rasc(k)[nome] || '';
  const id = `f-${k}-${nome}`;
  return `<div class="campo${ERROS[nome] ? ' tem-erro' : ''}"><label for="${id}">${rot}${ast(obrig)}</label>
    <textarea class="inp" id="${id}" data-r="${k}" name="${nome}" rows="${linhas}" maxlength="${max}" placeholder="${esc(ph)}"${ariaErro(nome, id, obrig)}>${esc(v)}</textarea>
    <small class="sa-conta" data-conta="${id}">${v.length}/${max}</small>${erroHTML(nome, id)}</div>`;
}
// Resposta em botões (chips do kit). O clique é tratado em 5-app.js (ação "opcao"); as setas, em ls-enter.js.
// outro: { opcao, rotulo, dica } abre um campo de uma linha abaixo das opções, só quando essa opção está marcada.
function campoOpcoes(k, nome, rot, opcoes, { obrig, outro, emColunas } = {}) {
  const v = rasc(k)[nome] || '';
  const id = `f-${k}-${nome}`;
  return `<div class="campo${ERROS[nome] ? ' tem-erro' : ''}"><label id="${id}">${rot}${ast(obrig)}</label>
    <div class="chips${emColunas ? ' sa-chips-5' : ''}" role="group" aria-labelledby="${id}">${opcoes.map((o) => `<button type="button" class="chip${v === o ? ' on' : ''}" data-act="opcao" data-f="${k}-${nome}" data-k="${k}" data-nome="${nome}" data-v="${esc(o)}" aria-pressed="${v === o}">${esc(o)}</button>`).join('')}</div>${erroHTML(nome, id)}</div>
    ${outro && v === outro.opcao ? campoLinha(k, nome + '_outro', outro.rotulo, { obrig: true, max: window.ApiSuporteArea.MAX_OUTRO, ph: outro.dica }) : ''}`;
}
// opção marcada, com o que a pessoa escreveu em "Outro" ou "Outra"
const valorOpcao = (r, nome, outro) => (outro && r[nome] === outro.opcao ? window.ApiSuporteArea.comOutro(r[nome], r[nome + '_outro']) : r[nome] || '');
const regraOutro = (r, nome, outro) => (outro && r[nome] === outro.opcao ? [[nome + '_outro', outro.dica + '.']] : []);
const anexoHTML = (a, tirar = '') => `<span class="selo s-azul sup-anexo">${a.mini ? `<img src="${a.mini}" alt="">` : '<span aria-hidden="true">📄</span>'}${a.ref ? `<button type="button" class="sa-ver nome" data-act="ver-anexo" data-ref="${esc(a.ref)}" data-tipo="${esc(a.tipo)}" title="Abrir ${esc(a.nome)}">${esc(a.nome)}</button>` : `<span class="nome" title="${esc(a.nome)}">${esc(a.nome)}</span>`}${tirar}</span>`;
const listaAnexos = (anexos) => (anexos && anexos.length ? `<div class="sa-anexos">${anexos.map((a) => anexoHTML(a)).join('')}</div>` : '<p class="mp">Sem anexos</p>');

// ===================================================================================================================
// SITE DO CORRETOR · SUPORTE v5 (PDF "MÓDULO SUPORTE – MÓDULO COMPLETO – LOVE SALE (v5)", páginas 2 e 3)
// À esquerda, ENVIAR PARA com os 4 destinos e MEUS PEDIDOS. No centro, tudo na mesma tela, sem janela por cima:
// Passo 1 · Opções (só o que o destino escolhido pede) e Passo 2 · Pedido (Assunto, Descreva seu pedido, Anexar documento).
// Cada destino (#/t2 a #/t5) guarda o seu texto: trocar de destino não leva o que foi escrito para outro pedido.
// Protocolos SUP, filas da ADM, conversa do chamado, prazo de 48 h e o sigilo das denúncias continuam os mesmos.
// ===================================================================================================================
const DESTINOS = {
  lider: { k: 't2', rota: '#/t2', tipo: 'lider', icone: '👥', nome: 'Líder de vendas', linha: 'seu líder responde', titulo: 'ENVIAR PARA O LÍDER DE VENDAS',
    msg: 'Você poderá enviar uma mensagem ao seu líder de vendas e aguardar o retorno por e-mail ou pela área de trabalho.' },
  tecnico: { k: 't3', rota: '#/t3', tipo: 'tecnico', icone: '🛠️', nome: 'Suporte técnico do app', linha: 'T.I. em até 48 horas', titulo: 'ENVIAR PARA O SUPORTE TÉCNICO DO APP',
    msg: 'Obrigado por ajudar nas melhorias da nossa rede de negócios. Att. Equipe T.I.' },
  sugestao: { k: 't4', rota: '#/t4', tipo: 'sugestao', icone: '💡', nome: 'Sugestões de melhorias', linha: 'vai ao gestor', titulo: 'ENVIAR SUGESTÃO DE MELHORIA',
    msg: 'Obrigado pelas sugestões de melhorias. Seu pedido será encaminhado diretamente ao gestor para análise.' },
  ouvidoria: { k: 't5', rota: '#/t5', tipo: 'ouvidoria', icone: '🔒', nome: 'Denúncia de condutas', linha: 'sigilosa', titulo: 'DENÚNCIA DE CONDUTAS · SIGILOSA',
    // 18/12/2026: antes do envio, o texto explica o sigilo; o "Recebemos sua denúncia" (SU-08) só aparece depois de ENVIAR
    msg: 'Sua denúncia de conduta antiética será lida somente pelo principal gestor da rede, com total sigilo sobre sua identidade. Você terá retorno pelo zap ou e-mail que escolher. Confira o relato e clique em ENVIAR.' },
};
const DESTINO_DA_ROTA = { t1: 'lider', t2: 'lider', t3: 'tecnico', t4: 'sugestao', t5: 'ouvidoria' };

// ---- moldura do site: cabeçalho do portal + faixa SUPORTE LOVE SALE + coluna ENVIAR PARA + conteúdo ----
const SVG_VOLTAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14"/></svg>';
const SVG_CORACAO = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path class="sup-coracao" d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 5.8 3.8 4.4 7.2C19.5 16.4 12 21 12 21z"/></svg>';
function origemSite() { let de = '#/inicio'; try { de = sessionStorage.getItem('suporte_de') || de; } catch (e) {} return RAIZ_PORTAL + de; } // de onde o corretor veio
function siteTopo() {
  return `<div class="topo-fixo"><header class="topo"><div class="faixa"></div><div class="topo-in">
      <a class="topo-marca" href="${RAIZ_PORTAL}index.html"><img src="${LOGO}" alt="Love Sale – Rede de Negócios Imobiliários · ir para a Home" class="logo"></a><div class="sep"></div>
      <div class="tit"><h1>Suporte</h1><div class="trilha">Rede Love Sale · Corretores</div></div>
      <label class="sup-sim">Corretor (simulação)<select class="inp" data-act="trocar-corretor" aria-label="Corretor da demonstração">${Object.values(CORRETORES).map((c) => `<option value="${c.id}" ${c.id === S.corretor_id ? 'selected' : ''}>${esc(c.nome)} · ${esc(c.cidade)}</option>`).join('')}</select></label>
      <div class="sobre"><button type="button" class="heart" data-act="tutorial" aria-label="Tutorial do módulo">${SVG_CORACAO}</button><small>Tutorial do módulo</small></div>
    </div></header><div class="topo-voltar-linha"><a class="topo-voltar" href="${esc(origemSite())}">${SVG_VOLTAR}Voltar para home</a></div></div>`;
}
const botaoLado = ({ ico, titulo, sub, attrs, on, cls = '', num = 0, tag = 'button' }) => `<${tag}${tag === 'button' ? ' type="button"' : ''} class="tm-lado-bt${on ? ' on' : ''}${cls}" ${attrs}${on ? ' aria-current="true"' : ''}><span class="tm-lado-ico" aria-hidden="true">${ico}</span><span><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span>${num ? `<span class="tm-lado-num" aria-label="${num} ${num === 1 ? 'resposta nova' : 'respostas novas'}">${num}</span>` : ''}</${tag}>`;
function siteLado(ativo, novas) {
  return `<aside class="tm-lado" aria-label="ENVIAR PARA">
    ${Object.entries(DESTINOS).map(([k, d]) => botaoLado({ ico: d.icone, titulo: d.nome, sub: d.linha, on: ativo === k, attrs: `data-act="destino" data-d="${k}" data-balao="destino-${k}"` })).join('')}
    ${botaoLado({ tag: 'a', ico: '📋', titulo: 'Meus pedidos', sub: novas ? `${novas} ${novas === 1 ? 'pedido respondido' : 'pedidos respondidos'}` : '', on: ativo === 'meus', cls: novas ? ' tm-lado-alerta' : '', num: novas, attrs: 'href="#/meus" data-balao="meus-pedidos"' })}
    ${botaoLado({ tag: 'a', ico: '◀', titulo: 'Voltar', sub: 'para a home', cls: ' tm-voltar', attrs: `href="${esc(origemSite())}" data-balao="voltar"` })}
  </aside>`;
}
function siteTela({ nome, corpo, ativo }) {
  const novas = naoLidosDoCorretor(S.corretor_id).length;
  return `<div class="principal cheia">${siteTopo()}<main class="conteudo tm" data-tela="${esc(nome)}"><div class="tm-container">
    <header class="tm-faixa"><div><h2><span aria-hidden="true">💬</span>SUPORTE LOVE SALE</h2><span>${esc(corretor(S.corretor_id).nome)}</span></div>
      <div class="tm-pills">${DESTINOS[ativo] ? '' : '<a class="pill sa-pill-bt" href="#/t1" data-balao="novo-pedido">Novo pedido</a>'}<a class="pill sa-pill-bt${ativo === 'meus' ? ' on' : ''}${novas ? ' sa-pill-alerta' : ''}" href="#/meus" data-balao="meus-pedidos">Meus pedidos${novas ? ` · 🔔 ${novas} ${novas === 1 ? 'resposta nova' : 'respostas novas'}` : ''}</a></div></header>
    <div class="tm-layout sa-layout">${siteLado(ativo, novas)}<section class="tm-main sa-main">${corpo}
      <div class="sup-barra-bts">${botoesModulo()}</div></section></div></div></main></div>`;
}

// ---- NOVO PEDIDO · Passo 1 (opções do destino) e Passo 2 (assunto, descrição e anexo) ----
function campoLinha(k, nome, rot, { obrig, max = 120, ph = '' } = {}) {
  const v = rasc(k)[nome] || '';
  const id = `f-${k}-${nome}`;
  return `<div class="campo${ERROS[nome] ? ' tem-erro' : ''}"><label for="${id}">${rot}${ast(obrig)}</label>
    <input class="inp" id="${id}" data-r="${k}" name="${nome}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(v)}" autocomplete="off"${ariaErro(nome, id, obrig)}>${erroHTML(nome, id)}</div>`;
}
function destinoCampos(d) {
  const c = corretor(S.corretor_id), lid = liderDe(c.id), a = atendimento(d);
  if (d === 'lider') return `${travado('Seu líder de vendas', lid ? `<span class="selo s-azul">${esc(lid.nome)}</span>` : 'Sem líder cadastrado: o pedido vai à ADM')}
      ${campoOpcoes('t2', 'resposta_por', a.pergunta, a.opcoes, { obrig: true })}`;
  if (d === 'tecnico') return campoOpcoes('t3', 'modulo', a.pergunta, a.opcoes, { obrig: true, outro: a.outro, emColunas: true });
  if (d === 'sugestao') return campoOpcoes('t4', 'parte', a.pergunta, a.opcoes, { outro: a.outro });
  return `${travado('Corretor (sigiloso)', esc(c.nome) + ' · só o principal gestor vê o nome')}
      ${campoOpcoes('t5', 'retorno', 'Prefiro o retorno por', ['Zap', 'E-mail'], { obrig: true })}`;
}
// 26/12/2026: nenhum atendimento mostra termo; TERMOS (js/1) fica só para ler os pedidos antigos que têm aceite.
function tela1(d) {
  const D = DESTINOS[d];
  return siteTela({ nome: D.nome, ativo: d,
    corpo: `<section class="sa-cartao"><header class="sa-cartao-cab"><h2>${D.icone} Atendimento: ${D.nome}</h2><span class="pill">Passo 1 · Opções</span></header>
      <div class="sa-cartao-corpo"><p class="mp">${esc(D.msg)}</p>${destinoCampos(d)}</div>
      <header class="sa-cartao-cab sa-cab-2"><h2>Escreva sua mensagem</h2><span class="pill">Passo 2 · Pedido</span></header>
      <div class="sa-cartao-corpo">
        ${campoLinha('t1', 'assunto', 'Assunto', { obrig: true, ph: 'Ex.: Dúvida sobre comissão ou erro no aplicativo' })}
        ${campoTexto('t1', 'pedido', 'Descreva seu pedido', { obrig: true, linhas: 7, ph: 'Escreva aqui os detalhes do seu pedido...' })}
        ${anexoTela1(d)}
        ${d === 'tecnico' ? travado('Modelo do celular e versão do app', esc(aparelho() + ' · ' + VERSAO_APP)) : ''}
        ${erroHTML('gravar')}
        <div class="sa-acoes"><button type="button" class="btn contorno" data-act="limpar">✕ Limpar</button><button type="button" class="btn azul grande" data-act="enviar-destino" data-d="${d}">📨 Enviar mensagem</button></div>
        <p class="sa-nota">Se você sair antes de enviar, o texto fica guardado só enquanto esta aba estiver aberta.</p>
      </div></section>` });
}

// ---- "Anexar documento" (um único botão logo abaixo da descrição) ----
// O anexo vale só para o destino e a conta em que foi escolhido, conforme a regra de cada um (anexosDoDestino).
function anexoTela1(d) {
  const { vai, pendente } = anexosDoDestino(d);
  if (pendente) return '';
  const todos = rasc('t1').anexos || [];
  const id = 'f-t1-anexos'; const print = d === 'tecnico';
  const chip = (a) => anexoHTML(a, `<button type="button" class="sa-tirar" data-act="tirar-anexo" data-k="t1" data-i="${todos.indexOf(a)}" aria-label="Tirar ${esc(a.nome)} do pedido">✕</button>`);
  return `<div class="sa-anexar"><label class="btn contorno" for="${id}" tabindex="0" role="button" data-alvo="${id}" data-balao="anexar-documento">📎 Anexar documento</label>
    <input class="sa-arquivo" type="file" id="${id}" data-anexo="t1" data-tipo="${print ? 'print' : 'documento'}" accept="${print ? 'image/*' : 'image/*,.pdf,.doc,.docx,.txt'}" multiple tabindex="-1">
    <small>${print ? `Opcional · só imagem (print da tela) · até ${LIM.prints} arquivos · até ${LIM.printMB} MB cada` : `Opcional · imagem, PDF, Word ou texto · até ${LIM.provas} arquivos · até ${LIM.provaMB} MB cada`}</small>
    ${erroHTML('anexos')}
    ${vai.length ? `<div class="sa-anexos">${vai.map(chip).join('')}</div>` : formSite().tinhaAnexo ? '<small role="status"><b>O anexo não ficou guardado no rascunho.</b> Se ele ainda for necessário, anexe de novo.</small>' : ''}</div>`;
}
// regras de anexo de cada destino (v5): suporte técnico só print (imagem até 5 MB, até 3); líder e denúncia
// aceitam print, foto ou documento (até 3; na denúncia, sigiloso); sugestões: sem anexo até o PDF definir.
function anexosDoDestino(d) {
  const lista = rasc('t1').anexos || [];
  if (d === 'tecnico') {
    const vai = [], fica = [];
    lista.forEach((a) => (/^image\//.test(a.tipo) && a.tam <= LIM.printMB * 1024 * 1024 && vai.length < LIM.prints ? vai : fica).push(a));
    return { vai, fica, motivo: `o suporte técnico aceita só print da tela: imagem até ${LIM.printMB} MB, no máximo ${LIM.prints}` };
  }
  if (d === 'ouvidoria' || d === 'lider') return { vai: lista.slice(0, LIM.provas), fica: lista.slice(LIM.provas), motivo: `limite de ${LIM.provas} arquivos` };
  return { vai: [], fica: lista, motivo: 'aqui o pedido vai só com o texto', pendente: true };
}

// ---- envio (os campos digitados na tela são aproveitados no pedido de cada destino) ----
const obrigatorio = (v) => String(v || '').trim().length > 0;
function validar(k, regras) {
  const r = rasc(k); ERROS = {};
  regras.forEach(([nome, msg]) => { if (!obrigatorio(r[nome])) ERROS[nome] = msg; });
  return Object.keys(ERROS).length === 0;
}
function enviarDestino(d) {
  if (ENVIANDO) return;
  const D = DESTINOS[d]; if (!D) return;
  const k = D.k; const r = rasc(k); const t1 = rasc('t1');
  const regras = { t2: [['resposta_por', atendimento('lider').falta]], t3: [['modulo', atendimento('tecnico').falta], ...regraOutro(r, 'modulo', atendimento('tecnico').outro)], t4: regraOutro(r, 'parte', atendimento('sugestao').outro), t5: [['retorno', atendimento('ouvidoria').falta]] }[k];
  validar(k, regras);
  if (!obrigatorio(t1.assunto)) ERROS.assunto = 'Escreva o assunto.';
  if (!obrigatorio(t1.pedido)) ERROS.pedido = 'Descreva o seu pedido.';
  if (Object.keys(ERROS).length) { mostrarErros(); toast('Confira os campos marcados em vermelho.'); return; }
  const assunto = t1.assunto.trim(); const texto = t1.pedido.trim();
  let p;
  if (k === 't2') p = criarPedido('lider', { assunto, pedido: texto, resposta_por: r.resposta_por }, anexosDoDestino('lider').vai);
  if (k === 't3') p = criarPedido('tecnico', { assunto, modulo: valorOpcao(r, 'modulo', atendimento('tecnico').outro), descricao: texto, aparelho: aparelho(), versao: VERSAO_APP }, anexosDoDestino('tecnico').vai, {});
  if (k === 't4') p = criarPedido('sugestao', { assunto, parte: valorOpcao(r, 'parte', atendimento('sugestao').outro), sugestao: texto }, [], {});
  if (k === 't5') p = criarPedido('ouvidoria', { assunto, relato: texto, retorno: r.retorno }, anexosDoDestino('ouvidoria').vai, {});
  if (!p) { ERROS = { gravar: ApiSuporteArea.ERRO_GRAVAR }; mostrarErros(); return; } // não gravou: texto, opções e anexos continuam na tela
  apagarForm(p.anexos);
  const msg = k === 't3'
    ? { tipo: 'msg', codigo: 'SU-04', texto: msgTexto('SU-04', { 'SUP-0000': p.protocolo }), botao: MSG['SU-04'].botao, ir: '#/meus?p=' + p.id }
    : k === 't5' ? { tipo: 'msg', codigo: 'SU-08', texto: msgTexto('SU-08'), botao: 'OK', ir: '#/meus?p=' + p.id } // denúncia: "Recebemos sua denúncia…" já enviada
    : { tipo: 'msg', codigo: 'SU-12', texto: msgTexto('SU-12'), botao: 'OK', ir: '#/meus?p=' + p.id };
  msg.protocolo = p.protocolo || p.id;
  ApiSuporteArea.ignorarSegundoClique();
  MODAL = msg; location.hash = '#/meus?p=' + p.id; render(); // Meus pedidos com a mensagem de enviado por cima
}
// Clique duplo: com o erro, a tela sobe até o campo e o segundo clique cairia no que ficou embaixo do mouse (marcava um módulo sem querer).
function mostrarErros() { ApiSuporteArea.ignorarSegundoClique(); render(); focarErro(); }
function focarErro() { setTimeout(() => ApiSuporteArea.levarAoCampo(document.querySelector('.campo.tem-erro .inp, .campo.tem-erro .chip') || (ERROS.gravar && document.querySelector('[data-act="enviar-destino"]'))), 0); }

// anexos: valida tipo, tamanho e quantidade; o pedido leva nome, tamanho e miniatura, e o arquivo fica no guardador do Kit (ls-anexos)
async function adicionarAnexos(k, tipo, arquivos) {
  const form = formSite(); const r = rasc(k); ERROS = {};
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
    const ref = window.indexedDB ? await ApiSuporteArea.guardarAnexo(f) : '';
    if (window.indexedDB && !ref) { recusados.push(`${f.name}: ${ApiSuporteArea.ERRO_ANEXO}`); continue; }
    r.anexos.push({ nome: f.name, tam: f.size, tipo: f.type || 'arquivo', mini: ehImagem ? await miniatura(f) : '', ref });
  }
  if (form !== FORM) { r.anexos.forEach((a) => ApiSuporteArea.apagarAnexo(a.ref)); return; } // trocou de conta ou de destino enquanto o arquivo era lido
  if (r.anexos.length) form.tinhaAnexo = false;
  if (recusados.length) ERROS.anexos = 'Não anexado: ' + recusados.join(' · ');
  guardarRasc(k); render();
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
const textoDoPedido = (p) => p.campos.pedido || p.campos.descricao || p.campos.problema || p.campos.sugestao || p.campos.relato || '';
// protocolo antigo, aberto pelo líder sem assunto: vale o do pedido de origem
const assuntoGravado = (p) => p.campos.assunto || pedido(p.origem_id || p.sugestao_id)?.campos.assunto || '';
const assuntoDe = (p) => assuntoGravado(p) || resumo(textoDoPedido(p), 44);
function grid5(destaque) {
  const c = corretor(S.corretor_id);
  const meus = S.pedidos.filter((p) => p.corretor_id === c.id).sort((a, b) => b.criado_ts - a.criado_ts);
  const novos = new Set(naoLidosDoCorretor(c.id).map((a) => a.pedido_id));
  const linha = (p, primeira) => `<tr class="${novos.has(p.id) ? 'sa-nova' : p.id === destaque ? 'nova' : ''}">
      <td class="sa-c-data">${primeira[1](p)}</td><td class="sa-c-assunto">${esc(assuntoDe(p))}</td>
      <td class="sa-c-status"><div class="sa-status">${pill(p)}${novos.has(p.id) ? '<span class="selo s-vermelho sa-selo-nova">🔔 Resposta nova</span>' : ''}</div></td>
      <td class="acoes sa-c-acao"><div class="sa-acao"><a class="gb prim" href="#/pedido/${p.id}"><span aria-hidden="true">${ApiSuporteArea.temResposta(p) ? '✉' : '📂'}</span>${ApiSuporteArea.temResposta(p) ? 'Ver resposta' : 'Abrir'}</a></div></td></tr>`;
  const DATA = ['Data', (p) => dataHora(p.criado_ts)];
  const PROTO = ['Protocolo', (p) => linhaProtocolo(p)];
  // mesmos títulos, data e lista vazia da área do usuário (lib/kit/ls-suporte-area.js)
  const secoes = ['lider', 'tecnico', 'sugestao', 'ouvidoria'].map((tipo) => {
    const a = atendimento(tipo); const tit = `${a.ico} ${esc(a.nome.toUpperCase())}`; const prim = tipo === 'tecnico' ? PROTO : DATA;
    const lista = meus.filter((p) => p.tipo === tipo);
    return bloco(tit, `<div class="tabwrap"><table class="gadv sa-grade"><thead><tr><th class="sa-c-data">${prim[0]}</th><th class="sa-c-assunto">Assunto</th><th class="sa-c-status">Status</th><th class="acoes sa-c-acao">Ação</th></tr></thead>
      <tbody>${lista.map((p) => linha(p, prim)).join('') || '<tr><td colspan="4"><div class="tc-vazio"><b>Nenhum pedido enviado ainda.</b></div></td></tr>'}</tbody></table></div>`);
  }).join('');
  return siteTela({ nome: 'Meus pedidos', ativo: 'meus', corpo: secoes });
}
// ---- detalhe do pedido (corretor) ----
// paraEquipe: true só nas telas da ADM (mostra as observações do líder para a T.I.)
const conversaDoPedido = (p, paraEquipe = false) => ApiSuporteArea.conversaHTML(ApiSuporteArea.conversa(p, corretor(p.corretor_id).nome, pedido(p.origem_id), paraEquipe));
const avisoConcluido = () => `<div class="aviso">${esc(ApiSuporteArea.ERRO_CONCLUIDO)}</div>`;
const blocoHistorico = (p) => `<ul class="sa-hist">${p.historico.map((h) => `<li><b>${dataHora(h.ts)}</b> · ${esc(h.quem)} · ${esc(ApiSuporteArea.acaoVisivel(h.acao))}</li>`).join('')}</ul>`;
// dados do pedido, sem o assunto (que é o título do chamado) e sem o texto (que é a primeira mensagem da conversa)
function dadosDoPedido(p) {
  const c = p.campos;
  if (p.tipo === 'lider') return [['Resposta por', c.resposta_por]];
  if (p.tipo === 'tecnico') return [['Módulo', c.modulo], ['Celular e versão do app', c.aparelho ? c.aparelho + ' · ' + c.versao : `não informado (aberto pelo ${p.sugestao_id ? 'gestor' : 'líder'})`]];
  if (p.tipo === 'sugestao') return [['Parte da rede', c.parte || 'não informada']];
  return [['Retorno preferido', c.retorno]];
}
// Topo do chamado, igual para quem pediu e para a ADM (mesmas peças de lib/kit/ls-suporte-area.js): título, código, tipo, data,
// status à direita e os dados em caixas lado a lado. antes e depois: o que só uma das telas mostra.
const caixaDado = (rotulo, html) => `<div class="sa-meta"><small>${esc(rotulo)}</small><b>${html}</b></div>`;
function topoChamado(p, { antes = [], situacao = '', aviso = '', depois = '', adm = false, trilha = '' } = {}) {
  const titulo = `${TIPOS[p.tipo].icone} ${esc(assuntoDe(p))}`;
  const caixas = [...antes, ...dadosDoPedido(p)].map(([r, v]) => caixaDado(r, esc(v)));
  if (atendimento(p.tipo).anexo || p.anexos.length) caixas.push(caixaDado('Anexos' + (p.tipo === 'ouvidoria' ? ' (sigilosos)' : ''), p.anexos.map((a) => anexoHTML(a)).join(' ') || 'Sem anexos'));
  return `<section class="sa-cartao"><div class="sa-det-topo${adm ? ' cab' : ''}"><div>${adm ? `<h1 data-trilha="${trilha || `Chamado ${esc(p.protocolo || p.id)}`}">${titulo}</h1>` : `<h2>${titulo}</h2>`}
      <p>${esc(p.protocolo || p.id)} · ${TIPOS[p.tipo].longo} · Aberto em ${dataHora(p.criado_ts)}${situacao}</p></div><div>${pill(p)}</div></div>
      <div class="sa-cartao-corpo">${aviso ? `<div class="aviso">${aviso}</div>` : ''}<div class="sa-metas">${caixas.join('')}</div>${depois}</div></section>`;
}
const cartaoSecao = (titulo, corpo) => `<section class="sa-cartao"><header class="sa-cartao-cab"><h2>${titulo}</h2></header><div class="sa-cartao-corpo">${corpo}</div></section>`;
const VOLTAR_MEUS = '<div><a class="btn contorno" href="#/meus" data-voltar data-balao="voltar">← Voltar a Meus pedidos</a></div>';
function respostaDoCorretor(p) {
  if (ApiSuporteArea.concluido(p)) return avisoConcluido();
  return `${ApiSuporteArea.temResposta(p) ? '' : '<p class="mp">Ainda sem resposta. Você será avisado quando ela chegar.</p>'}
    ${campoTexto('rp-' + p.id, 'resposta', 'Sua resposta', { obrig: true, linhas: 4, ph: 'Escreva aqui a sua resposta...' })}
    <div class="sa-acoes sa-fim"><button type="button" class="btn azul grande" data-act="responder-site" data-id="${p.id}">📨 Enviar resposta</button></div>`;
}
function responderSite(id) {
  const p = pedido(id);
  if (ENVIANDO || !p || p.corretor_id !== S.corretor_id) return;
  const r = respostaSite(id);
  let feito;
  const gravou = gravarOuDesfazer(() => { feito = ApiSuporteArea.receberResposta(S, p, r.resposta, corretor(p.corretor_id).nome, agora()); return !feito.erro; });
  if (feito.campo) { ERROS = { [feito.campo]: feito.erro }; mostrarErros(); return; }
  if (feito.erro) { toast(feito.erro); render(); return; }
  if (!gravou) { ERROS = { resposta: ApiSuporteArea.ERRO_GRAVAR }; mostrarErros(); return; }
  ApiSuporteArea.guardarRascunhoResposta(PAPEL_SITE, r.conta, id, '');
  RESPOSTA = null; ERROS = {};
  ApiSuporteArea.ignorarSegundoClique();
  toast('Resposta enviada. A equipe vai ver no chamado.'); render(); ApiSuporteArea.mostrarMensagemNova();
}
function telaPedido(id) {
  const p = pedido(id);
  if (!p || p.corretor_id !== S.corretor_id) return siteTela({ nome: 'Acesso restrito', ativo: 'meus',
    corpo: cartaoSecao('🔒 Acesso restrito', '<p class="mp">Cada corretor só vê os próprios pedidos. Troque o corretor no cabeçalho ou volte a Meus pedidos.</p>') + VOLTAR_MEUS });
  marcarLidos(p);
  const enc = pedido(p.encaminhado_para);
  const termos = Object.keys(p.termos || {});
  return siteTela({ nome: 'Ver pedido', ativo: 'meus',
    corpo: `${topoChamado(p, {
      aviso: enc ? `${p.tipo === 'sugestao' ? 'Enviada pelo gestor ao setor técnico' : 'Encaminhado pelo líder à T.I.'} · protocolo ${esc(enc.protocolo)} (${esc(ApiSuporteArea.statusVisivel(enc))})` : '',
      depois: termos.length ? trava('Termos aceitos (propostas)', termos.map((k) => esc(TERMOS[k].nome)).join(' · ')) : '',
    })}
      ${cartaoSecao('💬 Conversa', conversaDoPedido(p) + respostaDoCorretor(p))}
      ${cartaoSecao('🕘 Histórico', blocoHistorico(p))}
      ${VOLTAR_MEUS}` });
}
function restrito(titulo, texto, voltar) {
  return cartao({ titulo: 'Acesso restrito', sub: 'Suporte · ADM interna', voltar, semDuo: true,
    corpo: `<div class="sup-restrito"><span aria-hidden="true">🔒</span><h2>${esc(titulo)}</h2><p class="mp">${esc(texto)}</p></div>` });
}
// ---- tutorial (seção 18 do v5 · fora da tela do formulário) ----
function telaTutorial() {
  const passos = [
    ['1 · Onde fica o botão SUPORTE', 'No topo de todas as áreas de serviço do site e, na Home, em Mais informações › Suporte.'],
    ['2 · Qual das 4 opções escolher', 'Escolha à esquerda para quem enviar: Líder de vendas (dúvidas do dia a dia), Suporte técnico do app (problema no aplicativo), Sugestões de melhorias (ideias para a rede) ou Denúncia de condutas (sigilosa). Depois marque as opções, escreva o assunto e o pedido e envie. Cada opção guarda o seu próprio texto enquanto a aba estiver aberta.'],
    ['3 · Como mandar um print do erro', 'No Suporte técnico, use 📎 Anexar documento: até 3 imagens. No pedido ao líder e na denúncia, você pode anexar print, foto ou documento. Na denúncia, vai em sigilo.'],
    ['4 · Como acompanhar o protocolo', 'O suporte técnico gera um protocolo SUP e a T.I. responde em até 48 horas. Em 📋 Meus pedidos você vê o status, abre a conversa e responde quantas vezes precisar, até a equipe concluir o chamado.'],
    ['5 · Como funciona o sigilo da denúncia', 'Só o principal gestor da rede lê a denúncia e os anexos. O retorno vem pelo Zap ou e-mail que você escolher.'],
  ];
  return siteTela({ nome: 'Tutorial', ativo: 'tutorial',
    corpo: `${cartaoSecao('🎓 Tutorial do Suporte', passos.map(([t, d]) => bloco(t, `<p class="mp">${d}</p>`)).join(''))}
      <div><a class="btn contorno" href="#/t1" data-voltar data-balao="voltar">← Voltar ao Suporte</a></div>` });
}

// ---- janelas (LS.modal, do kit: sair à esquerda e confirmar à direita) ----
// O clique duplo no botão que abre a janela não pode fechá-la: o segundo clique cairia no fundo.
function abrirJanela(janela) { ApiSuporteArea.ignorarSegundoClique(); return LS.modal(janela); }
const CANCELAR = { txt: 'Cancelar', cls: 'contorno' };
const janelaSobre = () => abrirJanela({ titulo: 'ℹ️ Sobre o módulo', corpo: `<p class="mp sup-quebras">${esc(TXT_SOBRE)}</p>`, botoes: [{ txt: 'Fechar', cls: 'contorno' }] });
// a mesma mensagem da área do usuário (lib/mensagens-popups.js), com o número e o texto que a ADM edita
const janelaLimpar = () => { ApiSuporteArea.ignorarSegundoClique(); LS.confirmar({ ...LS.popup('suporte-limpar'), sim: 'Limpar', fn: () => limparOk() }); };
const janelaRestaurar = () => abrirJanela({ titulo: 'Voltar aos pedidos de exemplo?', corpo: '<p class="mp">Os pedidos criados nesta prévia (só neste navegador) saem. Os Testes do Armando não mudam.</p>',
  botoes: [CANCELAR, { txt: 'Restaurar dados de exemplo', cls: 'verm', fn: () => { if (restaurarExemplos()) toast('Exemplos restaurados.'); render(); } }] });
function janelaConcluir(id) {
  const m = MSG['SU-13'].atual;
  const perde = textoNaoEnviado(pedido(id));
  abrirJanela({ titulo: m.titulo, codigo: m.codigo, corpo: `${perde ? `<div class="aviso" role="alert"><b>${perde}</b></div>` : ''}<p class="mp sup-quebras">${esc(m.texto)}</p>`,
    botoes: [CANCELAR, { txt: 'Concluir', cls: 'verde', fn: () => concluirADM(id) }] });
}
function janelaNotas() {
  const pg = btPagina(); const lista = S.notas[pg.chave] || [];
  const incluir = (caixa) => {
    const t = caixa.querySelector('#nota-nova').value.trim();
    if (!t) { caixa.querySelector('#nota-nova').focus(); toast('Escreva a nota antes de adicionar.'); return false; }
    if (gravarOuAvisar('A nota não foi adicionada: tente de novo.', () => (S.notas[pg.chave] = S.notas[pg.chave] || []).push({ texto: t, feito: false, ts: Date.now() }))) janelaNotas();
    return false;
  };
  abrirJanela({ titulo: '📝 Notas e correção', botoes: [{ txt: 'Fechar', cls: 'contorno' }, { txt: 'Adicionar', cls: 'azul', fn: incluir }],
    corpo: `<p class="sa-nota">Tela: ${esc(`${pg.area} · ${pg.rotulo}`)} · guardadas neste navegador</p>
      ${lista.map((n, i) => `<label class="ck sup-nota${n.feito ? ' feito' : ''}"><input type="checkbox" data-act="nota-feita" data-chave="${pg.chave}" data-i="${i}" ${n.feito ? 'checked' : ''}><span>${esc(n.texto)}</span></label>`).join('') || '<p class="mp">Nenhuma nota nesta tela.</p>'}
      <div class="campo"><label for="nota-nova">Nova nota</label><input class="inp" id="nota-nova" maxlength="300" placeholder="Escreva a correção"></div>` });
  setTimeout(() => document.getElementById('nota-nova')?.focus(), 40);
}
// ---- o #modal é um só: a mensagem de enviado e o painel de testes são desenhados nele pelo render() ----
function desenharModal(html) {
  const m = document.getElementById('modal');
  if (html) { m.className = ''; m.innerHTML = html; m.hidden = false; m.dataset.modulo = '1'; }
  else if (m.dataset.modulo) { delete m.dataset.modulo; m.hidden = true; m.replaceChildren(); }
}
// caixa do painel de testes, que se redesenha a cada marcação
function modalBase(titulo, corpo, pe, { fechar, fundo, largo = false }) {
  return `<div class="mfundo" data-act="${fundo}"></div><div class="mcaixa${largo ? ' mc-largo' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-tit">
    <div class="mhead"><h3 id="modal-tit">${titulo}</h3><button type="button" class="x" data-act="${fechar}" aria-label="Fechar">✕</button></div>
    <div class="mcorpo">${corpo}</div><div class="mpe">${pe}</div></div>`;
}
// Mesmo desenho de LS.mensagem (lib/kit/ls-base.js)
function mensagemHTML(m) {
  return `<div class="mfundo"></div><div class="lsmsg lsm-carta" role="dialog" aria-modal="true" aria-labelledby="modal-tit">
    <button type="button" class="lsm-x" data-act="msg-ok" aria-label="Fechar">✕</button>
    <div class="lsm-carta-conteudo"><div class="lsm-carta-tit" id="modal-tit">${esc(MSG[m.codigo].atual.titulo)}</div><span class="lsm-carta-traco" aria-hidden="true"></span>
      ${m.texto.split('\n').filter(Boolean).map((t) => `<p class="lsm-carta-p">${esc(t)}</p>`).join('')}
      <button type="button" class="lsm-carta-btn" data-act="msg-ok">👉 ${esc(m.botao)}</button>
      <img class="lsm-carta-logo" src="${LOGO}" alt="Love Sale – Rede de Negócios Imobiliários">
      ${m.protocolo ? `<div class="lsm-carta-destaque lsm-carta-protocolo">PEDIDO ENVIADO · Protocolo ${esc(m.protocolo)}</div>` : ''}</div>
    <div class="lsm-carta-pe"><span>MÓDULO SUPORTE</span><span class="lsm-cod">CÓD <b>${esc(MSG[m.codigo].atual.codigo)}</b></span></div></div>`;
}
