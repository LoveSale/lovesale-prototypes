// ===== PRÉVIA NO PADRÃO VISUAL LOVE SALE (PDF v8, p. 7 · RM-11, RM-16) =====
// Logo à esquerda; o início da mensagem na mesma linha, em destaque; faixa amarela;
// rodapé com o coração, "Enviado para:" em letra menor e o código sempre no final.
function preencherLinha(linha, vars) { return linhasHTML(linha, (t) => preencherTrecho(t, vars), 'strong')[0] || ''; }
function preencherTrecho(linha, vars) {
  return esc(linha).replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => {
    const v = vars && vars[n];
    if (!VARIAVEIS_ATIVAS && !v) return m; // nesta rodada só vira exemplo a variável que a mensagem já tinha cadastrada
    const ex = v && v.exemplo ? v.exemplo : (VARIAVEIS_SISTEMA[n] ? VARIAVEIS_SISTEMA[n][1] : '');
    if (ex) return `<b class="pv-var">${esc(ex)}</b>`; // mensagens antigas com variáveis: mostra o exemplo cadastrado
    return VARIAVEIS_ATIVAS ? `<b class="pv-var falta" title="Variável sem exemplo">[${esc(n)}]</b>` : m; // nesta rodada: colchete é texto comum
  });
}
function enviadoPara(dest) { return (dest || []).map((d) => ENVIADO_PARA[d] || d).join(' · ') || '—'; }

// ----- CARTÃO NO PADRÃO VISUAL v4 ("5 MENSAGENS PADRÃO LOVE SALE – MODELOS v4.pdf") -----
// Título em negrito azul-escuro, separador vermelho, corpo em preto e negrito (parágrafos e linhas em branco preservados),
// ação em botão azul com texto branco, logo centralizado, módulo à esquerda e código à direita.
// 21/12/2026: sem a assinatura padrão "Att: Equipe Love Sale" (pedido do Armando); o logo fecha o conteúdo, antes do rodapé.
// De / Para ficam FORA do cartão, logo abaixo. Usa os dados do próprio registro (os nomes e o módulo Compradores do PDF são exemplos).
// Campos opcionais em "dados" (usados pelo catálogo Mensagens padrão): de, para (lista), acao ({ tipo: 'botao' | 'opcoes' | 'aceite', ... }).
function corpoV4(conteudo, vars) {
  const linhas = String(conteudo || '').split('\n');
  while (linhas.length && !linhas[linhas.length - 1].trim()) linhas.pop();
  return linhas.map((l) => (l.trim() ? `<p>${preencherLinha(l, vars)}</p>` : '<p class="v4-vazio" aria-hidden="true"></p>')).join('');
}
function acaoV4(a) {
  if (!a) return '';
  if (a.tipo === 'opcoes') {
    return `<div class="v4-acao"><div class="v4-acao" role="radiogroup" aria-label="Escolha uma opção">${a.opcoes.map((o) => `<button type="button" class="v4-opc" role="radio" aria-checked="false" data-act="v4-opc" data-v="${esc(o)}"><i aria-hidden="true"></i>${esc(o)}</button>`).join('')}</div>
      <button type="button" class="btn azul v4-bt" data-act="v4-confirmar">${esc(a.rotulo)}</button></div>`;
  }
  if (a.tipo === 'aceite') {
    return `<div class="v4-acao"><button type="button" class="link v4-link" data-act="v4-ler">${esc(a.link)}</button>
      <label class="v4-caixa"><input type="checkbox" class="v4-marca"><span>${esc(a.caixa)}</span></label>
      <button type="button" class="btn azul v4-bt v4-bt-aceite" data-act="v4-acao" data-v="${esc(a.rotulo)}" disabled>${esc(a.rotulo)}</button>
      ${a.nota ? `<p class="v4-nota">${esc(a.nota)}</p>` : ''}</div>`;
  }
  return `<div class="v4-acao"><button type="button" class="btn azul v4-bt" data-act="v4-acao" data-v="${esc(a.rotulo)}">${esc(a.rotulo)}</button></div>`;
}
function moduloV4(dados) {
  const m = dados.modulo || '';
  if (!m) return 'MÓDULO A ESCOLHER';
  if (m === 'Envio em massa') return 'MÓDULO MENSAGENS ADM INTERNO · ENVIO EM MASSA';
  return 'MÓDULO ' + m;
}
function deParaV4(dados) {
  const de = dados.de || 'REDE LOVE ADM';
  const para = dados.para ? dados.para : dados.grupos ? (dados.destinatarios || []) : (dados.destinatarios || []).map((d) => ENVIADO_PARA[d] || d);
  const paraTxt = para.length ? esc(para.join(' · ')) : `<span class="v4-falta">a definir · ${dados.grupos ? 'escolha os grupos' : 'escolha os destinatários'} no formulário</span>`;
  return `<div class="v4-depara"><span class="v4-dp"><b>De:</b> ${esc(de)}</span><span class="v4-dp"><b>Para:</b> ${paraTxt}</span></div>`;
}
// Logotipo centralizado, uma vez só, antes do rodapé com o módulo e o código (sem assinatura desde 21/12/2026).
const v4MarcaHTML = () => `<div class="v4-logo"><img src="${LOGO_H}" alt="Love Sale"><span>Rede de negócios imobiliários</span></div>`;
function previaCartao(dados, cod) {
  if (cod === 'ENVIO') cod = (S.rasc && S.rasc.cod) || ''; // envio em massa ainda sem código
  const termo = dados.termo && dados.termo.sim ? `<div class="v4-acao"><p class="v4-anexo">📄 Termo: ${esc(TERMOS[dados.termo.id] || 'termo não escolhido')}</p><button type="button" class="btn azul v4-bt" data-act="pv-aceite">✔ LI E ACEITO O TERMO</button></div>` : '';
  const contrato = dados.contrato && dados.contrato.sim ? `<div class="v4-acao"><p class="v4-anexo">✍️ Contrato: ${esc(CONTRATOS[dados.contrato.id] || 'contrato não escolhido')}</p><button type="button" class="btn azul v4-bt" data-act="pv-contrato">🖋 ABRIR CONTRATO PARA ASSINATURA DIGITAL</button></div>` : '';
  return `<div class="v4-moldura"><div class="v4-col">
    <article class="v4-card" aria-label="Mensagem no padrão visual Love Sale">
      <h4 class="v4-tit">${esc(dados.nome || 'sem título ainda')}</h4><span class="v4-sep" aria-hidden="true"></span>
      <div class="v4-corpo">${corpoV4(dados.conteudo, dados.vars)}</div>
      ${acaoV4(dados.acao)}${termo}${contrato}
      ${v4MarcaHTML()}
      <div class="v4-pe">${dados.pe ? dados.pe.map((x) => `<span>${esc(x)}</span>`).join('') // rodapé próprio só nos cartões de referência do PDF v5
        : `<span>${esc(moduloV4(dados))}</span><span>${cod ? 'COD ' + esc(cod) : 'CÓDIGO GERADO AO SALVAR'}</span>`}</div>
    </article>
    ${deParaV4(dados)}
  </div></div>`;
}
function previaInfo(dados) {
  const canais = (dados.canais || []).map((c) => CANAIS[c] || c).join(' + ') || 'nenhum canal';
  return `<div class="pv-info"><span>📤 Canal: <b>${esc(canais)}</b></span><span>👥 ${esc((dados.destinatarios || []).join(', ') || 'sem destinatário')}</span><span class="selo s-amarelo">Prévia com dados de exemplo · nada é enviado</span></div>`;
}
// pop-up do botão "Prévia" do grid (ou de uma versão do Histórico)
function abrirPreviaPop(cod, versao) {
  const m = msgPorCod(cod); if (!m) return;
  const v = versao ? m.versoes.find((x) => String(x.versao) === String(versao)) : versaoAtual(m); if (!v) return;
  S.pop = { t: 'previa', cod, versao: versao || '' };
  popup(`<div class="mcaixa pop-caixa larga" role="dialog" aria-modal="true" aria-label="Prévia da mensagem ${esc(cod)}">
    <div class="mhead pop-top"><div><small>PRÉVIA · MENSAGEM NO PADRÃO VISUAL LOVE SALE</small><b>${esc(cod)} · ${esc(v.dados.nome)}${versao ? ' · versão ' + esc(v.versao) : ''}</b></div><button class="x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="mcorpo pop-corpo">${previaInfo(v.dados)}${previaCartao(v.dados, cod)}<p class="ct-mini">Os valores em azul são os exemplos cadastrados para cada variável. No envio real, o sistema troca pelos dados de quem recebe.</p></div>
    <div class="mpe pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'pv-aceite') toast('Prévia: nenhum aceite é coletado. No sistema real, o aceite grava data, hora, IP e versão do termo (RM-20).');
  if (el.dataset.act === 'pv-contrato') toast('Prévia: nenhum contrato é aberto nem assinado. No sistema real, abre o contrato escolhido na tabela de contratos.');
  // interações do cartão v4: só demonstram o comportamento; nada é enviado, aceito ou assinado
  const card = el.closest('.v4-card');
  if (el.dataset.act === 'v4-opc' && card) {
    card.querySelectorAll('.v4-opc').forEach((o) => o.setAttribute('aria-checked', String(o === el)));
  }
  if (el.dataset.act === 'v4-confirmar' && card) {
    const o = card.querySelector('.v4-opc[aria-checked="true"]');
    toast(o ? `Prévia: escolha "${o.dataset.v.replace(/^\W+/, '')}" marcada só nesta tela. Nada é enviado nem gravado.` : 'Escolha uma das opções antes de confirmar.');
  }
  if (el.dataset.act === 'v4-ler') toast('Prévia: no sistema real, abre o texto completo do termo. Nenhum aceite é coletado.');
  if (el.dataset.act === 'v4-acao') toast(`Prévia: o botão "${el.dataset.v.replace(/^\W+/, '')}" só demonstra a ação. Nada é enviado, aceito ou assinado.`);
});
// caixa "Concordo com os termos": o botão só fica ativo depois de marcar a caixa
document.addEventListener('change', (ev) => {
  if (!ev.target.classList || !ev.target.classList.contains('v4-marca')) return;
  const card = ev.target.closest('.v4-card'); const b = card && card.querySelector('.v4-bt-aceite');
  if (b) b.disabled = !ev.target.checked;
});


// ===== MENSAGENS PADRÃO (botão vermelho à direita · regras MP-01 a MP-07 do DOCX) =====
// Abre o catálogo de mensagens do módulo e o Tutorial do módulo, em leitura. "Visualizar mensagem" (no cadastro) mostra o texto
// em elaboração; "Enviar para todos" (no grid) abre o envio em massa. Texto de exemplo usado pelos Testes (pop-visualizar):
const MENSAGEM_PADRAO = {
  cod: 'EXEMPLO',
  dados: {
    nome: 'Boas-vindas ao novo corretor',
    conteudo: 'Olá, Paula Souza!\nSeja bem-vinda à Rede Love Sale.\n\nSeu cadastro de corretora foi aprovado e a sua área de trabalho já está liberada.\nNela você encontra os imóveis da sua região, os clientes indicados e as mensagens da equipe.\n\nQualquer dúvida, fale com a nossa equipe pelo WhatsApp (11) 4002-0000.\nBoas vendas!',
    destinatarios: ['Corretor captador'], canais: ['area'], termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {}
  }
};
const ICONE_PADRAO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>';
// Botão vermelho "Mensagens padrão" (MP-01): fundo vermelho, balão e texto brancos, 60 × 72 px, na coluna à direita.
const padraoFabHTML = () => `<button class="conteudo-fab" data-act="padrao-abrir" aria-haspopup="dialog" title="Mensagens padrão do módulo e Tutorial do módulo (somente leitura nesta rodada)">${ICONE_PADRAO}<small>Mensagens<br>padrão</small></button>`;

// ----- pop-up "Mensagens padrão" (MP-03): cabeçalho azul, abas, só o conteúdo rola, Fechar sempre visível -----
// Layout de previa-mensagens-padrao.html: lista das mensagens à esquerda, cartão da mensagem escolhida à direita.
const mpTexto = (t) => String(t).replace(/\{\{(\w+)\}\}/g, (m, k) => MP_EXEMPLOS[k] ?? m);
const mpRealcar = (t) => esc(t).replace(/\{\{(\w+)\}\}/g, (m) => `<span class="mp-var">${m}</span>`).replace(/\n/g, '<br>');
const mpAcaoResumo = (a) => (a.tipo === 'opcoes' ? `Opções no cartão: ${a.opcoes.map((o) => o.replace(/^\W+/, '')).join(' · ')} → ${a.rotulo}`
  : a.tipo === 'aceite' ? `No cartão: ${a.link.replace(/^\W+/, '')} · caixa de concordância · ${a.rotulo}` : `Botão no cartão: ${a.rotulo}`);
const MP_ABAS = ['msgs', 'tutorial', 'pdf'];
function mpLinha(x, m) {
  const cod = x.oficial ? `<b class="mp-cod">MODELO ${x.n}</b><small class="mp-cod-pdf">${esc(x.pe[1])}</small>` : `<b class="mp-cod">${x.cod}</b><small class="selo s-amarelo">Exemplo provisório</small>`;
  const ev = x.oficial ? `<b class="mp-rotpdf">${esc(x.rotuloPdf)}</b><small class="mp-ev-def">Evento a definir (o PDF não diz quando envia)</small>` : esc(x.evento);
  return `<tr class="${x.cod === m.cod ? 'on' : ''} ${x.oficial ? 'mp-of' : 'mp-prov'}" data-act="mp-sel" data-v="${x.cod}" tabindex="0" aria-selected="${x.cod === m.cod}">
      <td>${cod}</td><td>${ev}</td><td>${esc(x.para)}</td>
      <td><b class="mp-tit">${esc(x.titulo)}</b>${x.oficial // texto do PDF v5, com os [colchetes] da versão editável
        ? `<span class="mp-txt">${esc(x.editavel).replace(/\[[^\]]+\]/g, (k) => `<span class="mp-var">${k}</span>`).replace(/\n/g, '<br>')}</span>`
        : `<span class="mp-txt">${mpRealcar(x.texto)}</span>${x.acao ? `<span class="mp-acao">${esc(mpAcaoResumo(x.acao))}</span>` : ''}`}</td></tr>`;
}
function mpCorpoHTML() {
  const p = S.pop;
  if (p.aba === 'tutorial') {
    return `<div class="mp-tut" role="tabpanel" id="mp-painel-tutorial" aria-labelledby="mp-aba-tutorial">${MP_TUTORIAL.map(([t, x]) => `<section><h3>${esc(t)}</h3><p>${esc(x)}</p></section>`).join('')}
      <p class="ct-mini">Somente leitura nesta rodada. O mesmo tutorial abre para os usuários, sem acesso à edição (MP-07).</p></div>`;
  }
  if (p.aba === 'pdf') { // cópia local do PDF v5 (10 páginas), servida junto com a prévia e com o mesmo login
    return `<div class="mp-pdf" role="tabpanel" id="mp-painel-pdf" aria-labelledby="mp-aba-pdf">
      <div class="mp-pdf-bar"><span>📄 <b>${esc(MP_PDF_V5_NOME)}</b> · 10 páginas · cópia guardada na prévia</span>
        <span class="mp-pdf-acoes"><button class="btn contorno" data-act="mp-aba" data-v="msgs">← Voltar aos 5 modelos</button><a class="btn contorno" href="${MP_PDF_V5}" target="_blank" rel="noopener">Abrir em outra aba ↗</a></span></div>
      <iframe class="mp-pdf-frame" src="${MP_PDF_V5}#view=FitH" title="PDF completo: ${esc(MP_PDF_V5_NOME)}"></iframe></div>`;
  }
  const m = MP_CATALOGO.find((x) => x.cod === p.sel) || MP_CATALOGO[0];
  const of = MP_CATALOGO.filter((x) => x.oficial), prov = MP_CATALOGO.filter((x) => !x.oficial);
  const linhas = `<tr class="mp-sec mp-sec-of"><th colspan="4">★ ${of.length} modelos oficiais · PDF v5 <small>na ordem do arquivo</small></th></tr>${of.map((x) => mpLinha(x, m)).join('')}
    <tr class="mp-sec mp-sec-prov"><th colspan="4">${prov.length} exemplos provisórios <small>fictícios, escritos para a prévia · não estão no PDF v5 · a conferir com o Armando</small></th></tr>${prov.map((x) => mpLinha(x, m)).join('')}`;
  const dados = { nome: m.titulo, conteudo: mpTexto(m.texto), destinatarios: [m.para], canais: [], termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {},
    modulo: 'Mensagens ADM Interno', de: mpTexto(m.de || MP_DE_PADRAO), para: m.paraNomes ? m.paraNomes.map(mpTexto) : [ENVIADO_PARA[m.para] || m.para], acao: m.acao, pe: m.pe };
  const lado = m.oficial
    ? `<div class="mp-lado-t"><small>MODELO OFICIAL ${m.n} · PDF v5</small><b>${esc(m.rotuloPdf)}</b></div>
      ${previaCartao(dados, m.cod)}
      <details class="mp-ed"><summary>Versão editável – troque o que está entre [colchetes]</summary>
        <div class="mp-ed-txt"><b class="mp-ed-tit">${esc(m.titulo)}</b>${esc(m.editavel).replace(/\n/g, '<br>')}</div>
        <p class="mp-ed-dp"><b>De:</b> ${esc(m.deEd)} &nbsp; <b>Para:</b> ${m.paraEd.map(esc).join(' · ')}</p></details>
      <p class="ct-mini">Exemplo preenchido como no PDF v5. O rodapé M1 / P1 / COD é do arquivo de referência e não muda os códigos dos cadastros do grid. Somente leitura.</p>`
    : `<div class="mp-lado-t"><small>EXEMPLO PROVISÓRIO</small><b>${m.cod}</b></div>
      ${previaCartao(dados, m.cod)}
      <p class="ct-mini">Exemplo fictício da prévia, fora do PDF v5. As variáveis {{…}} viram dados de exemplo (ex.: ${esc(MP_EXEMPLOS.adm)}, ${esc(MP_EXEMPLOS.codigo)}). Somente leitura.</p>`;
  return `<div class="mp-grade" role="tabpanel" id="mp-painel-msgs" aria-labelledby="mp-aba-msgs">
    <div class="tabwrap mp-wrap"><table class="gadv mp-tab" aria-label="Mensagens do módulo"><thead><tr><th>Código</th><th>Modelo / evento</th><th>Destinatário</th><th>Título e texto integral</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <aside class="card mp-lado ${m.oficial ? 'of' : 'prov'}" aria-live="polite">${lado}</aside></div>`;
}
function mpRender(foco) {
  const p = S.pop; const corpo = document.querySelector('#modal .mp-corpo'); const rolar = corpo ? corpo.scrollTop : 0;
  const aba = (k, n) => `<button role="tab" id="mp-aba-${k}" class="mp-aba ${p.aba === k ? 'on' : ''}" data-act="mp-aba" data-v="${k}" aria-selected="${p.aba === k}" aria-controls="mp-painel-${k}" tabindex="${p.aba === k ? 0 : -1}">${n}</button>`;
  popup(`<div class="mcaixa pop-caixa mp-caixa" role="dialog" aria-modal="true" aria-labelledby="mp-titulo">
    <div class="mhead pop-top mp-top"><div><small>MÓDULO DE MENSAGENS ADM INTERNO</small><b id="mp-titulo">Mensagens padrão</b></div><button class="x" data-act="pop-fechar" aria-label="Fechar Mensagens padrão">✕</button></div>
    <div class="tc-abas mp-abas" role="tablist" aria-label="Conteúdo">${aba('msgs', `Mensagens do módulo <span>${MP_MODELOS_V5.length} oficiais</span>`)}${aba('tutorial', 'Tutorial do módulo')}${aba('pdf', '📄 Ver PDF completo')}</div>
    <div class="mcorpo pop-corpo mp-corpo">${mpCorpoHTML()}</div>
    <div class="mpe pop-pe"><span class="mp-leitura">🔒 Somente leitura nesta rodada · nada é editado nem enviado</span><button class="btn azul" data-act="pop-fechar">Fechar</button></div></div>`, 'pop-mp');
  const c = document.querySelector('#modal .mp-corpo'); if (c && foco !== 'aba') c.scrollTop = rolar;
  const alvo = foco === 'aba' ? document.getElementById('mp-aba-' + p.aba) : foco === 'linha' ? document.querySelector(`#modal [data-act="mp-sel"][data-v="${p.sel}"]`) : document.querySelector('#modal .pop-pe .btn');
  if (alvo) alvo.focus({ preventScroll: foco === 'linha' });
}
function abrirMensagemPadrao(aba) { S.pop = { t: 'padrao', aba: aba || 'msgs', sel: MP_MODELOS_V5[0].cod }; S._mpVolta = true; mpRender(); }
// fechar volta para a mesma tela, com o foco no botão vermelho
function mpVoltarFoco() { setTimeout(() => { if (!S._mpVolta || S.pop) return; S._mpVolta = false; const b = document.querySelector('.conteudo-fab'); if (b) b.focus({ preventScroll: true }); }, 0); }
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'padrao-abrir') abrirMensagemPadrao();
  else if (a === 'mp-aba' && S.pop && S.pop.t === 'padrao') { S.pop.aba = el.dataset.v; mpRender('aba'); }
  else if (a === 'mp-sel' && S.pop && S.pop.t === 'padrao') { S.pop.sel = el.dataset.v; mpRender('linha'); }
  else if (a === 'pop-fechar') mpVoltarFoco();
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') mpVoltarFoco(); // o Esc fecha o pop-up (8-senha.js); o foco volta ao botão vermelho
  if (!S.pop || S.pop.t !== 'padrao') return;
  const el = ev.target;
  if ((ev.key === 'Enter' || ev.key === ' ') && el.dataset && el.dataset.act === 'mp-sel') { ev.preventDefault(); el.click(); }
  if ((ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') && el.dataset && el.dataset.act === 'mp-aba') { ev.preventDefault(); const i = MP_ABAS.indexOf(S.pop.aba); S.pop.aba = MP_ABAS[(i + (ev.key === 'ArrowRight' ? 1 : MP_ABAS.length - 1)) % MP_ABAS.length]; mpRender('aba'); }
  if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && el.dataset && el.dataset.act === 'mp-sel') {
    ev.preventDefault(); const i = MP_CATALOGO.findIndex((x) => x.cod === S.pop.sel); const j = Math.max(0, Math.min(MP_CATALOGO.length - 1, i + (ev.key === 'ArrowDown' ? 1 : -1)));
    S.pop.sel = MP_CATALOGO[j].cod; mpRender('linha');
  }
});
