// ===== MENSAGENS PADRÃO · CONTROLE DE TERMOS (botão vermelho à direita · mesmo componente do Controle de Mensagens) =====
// Copiado e adaptado de lovesale-mensagens-adm-previa (js/4-previa.js): botão vermelho, pop-up com cabeçalho azul,
// abas "Mensagens do módulo", "Tutorial do módulo" e "Ver PDF completo", lista à esquerda e cartão à direita.
// SOMENTE LEITURA. Os exemplos são FICTÍCIOS e PROVISÓRIOS, para validação do Armando. Nada é disparado:
// a tela de aceite e os disparos ficam para outra etapa.

// variáveis {{...}} trocadas por estes exemplos na prévia (usam o termo 0003 dos dados de exemplo)
const MP_EXEMPLOS = { adm: 'Armando', nome: 'Paula Souza', codigo: '0003', titulo: 'Termo de visita ao imóvel', versao: '3', versao_origem: '1' };
const MP_DE_PADRAO = 'REDE LOVE SALE – envio automático';
const MP_PDF_V5 = 'arquivos/mensagens-padrao-modelos-v5.pdf'; // cópia local, servida pelo mesmo proxy.js da prévia
const MP_PDF_V5_NOME = '5 MENSAGENS PADRÃO LOVE SALE - MODELOS v5.pdf';
// Catálogo de exemplo do Controle de Termos (código com prefixo TER-, evento, destinatário, título e texto integral)
const MP_CATALOGO = [
  { cod: 'TER-01', para: 'ADM interna', evento: 'Quando a ADM salva um termo novo', titulo: 'TERMO CADASTRADO',
    texto: 'Olá, {{adm}}! ❤️\n\nO termo {{codigo}} · {{titulo}} foi cadastrado no Controle de Termos.\nEle já aparece no grid de termos.\n\nOs outros módulos vão usar este termo pelo código {{codigo}}.',
    paraNomes: ['REDE LOVE ADM – {{adm}}'] },
  { cod: 'TER-02', para: 'ADM interna', evento: 'Quando a ADM salva uma edição do termo (versão nova)', titulo: 'NOVA VERSÃO DO TERMO SALVA',
    texto: 'Olá, {{adm}}! ❤️\n\nA versão {{versao}} do termo {{codigo}} · {{titulo}} foi salva.\nAs versões anteriores continuam no Histórico.',
    paraNomes: ['REDE LOVE ADM – {{adm}}'] },
  { cod: 'TER-03', para: 'ADM interna', evento: 'Quando a ADM volta um termo para uma versão anterior', titulo: 'VERSÃO ANTERIOR RESTAURADA',
    texto: 'Olá, {{adm}}! ❤️\n\nO termo {{codigo}} voltou para o texto da versão {{versao_origem}} e ganhou a versão {{versao}}.\nNenhuma versão foi apagada do Histórico.',
    paraNomes: ['REDE LOVE ADM – {{adm}}'] },
  { cod: 'TER-04', para: 'ADM principal', evento: 'Quando a senha de edição de um termo erra 3 vezes', titulo: 'EDIÇÃO DE TERMO BLOQUEADA',
    texto: 'Olá, {{adm}}! ❤️\n\nHouve 3 tentativas erradas da senha de edição do termo {{codigo}}.\nA edição ficou bloqueada por 15 minutos.\n\nSe não foi você, avise a equipe Love Sale.',
    paraNomes: ['ADM PRINCIPAL – {{adm}}'] },
  { cod: 'TER-05', para: 'Cliente · Corretor', evento: 'Quando um termo em uso ganha versão nova (disparo fica para outra etapa)', titulo: 'TERMO ATUALIZADO',
    texto: 'Olá, {{nome}}! ❤️\n\nO {{titulo}} foi atualizado.\nPara continuar usando o aplicativo, leia a nova versão.',
    paraNomes: ['CLIENTE – {{nome}}', 'CORRETOR'],
    acao: { tipo: 'botao', rotulo: '📄 LER O TERMO ATUALIZADO' } }
];
// Tutorial do módulo: três blocos (mesmo formato do Controle de Mensagens · MP-07)
const MP_TUTORIAL = [
  ['1. Para que serve', ['Guarda, num só lugar, os termos que a Love Sale pede para as pessoas aceitarem: uso da plataforma, privacidade de dados, visita ao imóvel, análise de crédito e outros. Cada termo ganha um código próprio, usado depois pelos outros módulos.']],
  ['2. Como usar', [
    '<b>Cadastrar:</b> no grid, clique em <b>+ NOVO TERMO</b>. Preencha o módulo e o título, quem fez, quem recebe, e o conteúdo (pode colar um texto longo: os parágrafos e as quebras de linha são mantidos). Quem recebe só fica guardado nesta prévia: nada é enviado e nenhum aceite é coletado. Clique em <b>CONTINUAR PARA A PRÉVIA</b>, confira e clique em <b>SALVAR TERMO</b>. O código e a data de cadastro são gerados automaticamente.',
    '<b>Visualizar:</b> durante o cadastro, <b>Visualizar termo</b> mostra o termo pronto sem salvar; ao fechar, o formulário continua preenchido. No grid, <b>Abrir</b> mostra o cadastro completo, só para leitura, e <b>Prévia</b> mostra o termo no padrão visual Love Sale.',
    '<b>Editar:</b> clique em <b>Editar</b> no grid ou na tela Abrir e digite a senha de edição. Mude o que precisar, confira a prévia e confirme. Cada edição com mudança gera uma versão nova; salvar sem mudança é bloqueado.',
    '<b>Consultar o histórico:</b> clique em <b>Histórico</b> para ver todas as versões, quem editou, quando e o que mudou. <b>Ver texto desta versão</b> e <b>Prévia</b> mostram uma versão antiga; <b>Voltar para esta versão</b> (com a senha) cria uma versão nova com aquele texto.']],
  ['3. Regras do módulo em resumo', ['O código e a data de cadastro nunca mudam. Nenhuma versão é apagada. Editar e voltar versão exigem a senha de edição; 3 erros bloqueiam por 15 minutos. A tela em que a pessoa lê e aceita o termo, o registro do aceite e os disparos ficam para outra etapa.']]
];

const ICONE_PADRAO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>';
// Botão vermelho "Mensagens padrão": fundo vermelho, balão e texto brancos, 60 × 72 px, na coluna à direita (abaixo do Testes)
const padraoFabHTML = () => `<button class="conteudo-fab" data-act="padrao-abrir" aria-haspopup="dialog" title="Mensagens padrão do módulo e Tutorial do módulo (somente leitura nesta rodada)">${ICONE_PADRAO}<small>Mensagens<br>padrão</small></button>`;

const mpTexto = (t) => String(t).replace(/\{\{(\w+)\}\}/g, (m, k) => MP_EXEMPLOS[k] ?? m);
const mpRealcar = (t) => esc(t).replace(/\{\{(\w+)\}\}/g, (m) => `<span class="mp-var">${m}</span>`).replace(/\n/g, '<br>');
// cartão no padrão visual v4/v5 (o mesmo de Mensagens): título, separador, corpo preto em negrito, botão azul, Att, logo, rodapé; De / Para fora do cartão
function mpCartao(m) {
  const linhas = mpTexto(m.texto).split('\n');
  const corpo = linhas.map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p class="v4-vazio" aria-hidden="true"></p>')).join('');
  const acao = m.acao ? `<div class="v4-acao"><button type="button" class="v4-bt" data-act="mp-acao" data-v="${esc(m.acao.rotulo)}">${esc(m.acao.rotulo)}</button></div>` : '';
  return `<div class="v4-moldura"><div class="v4-col">
    <article class="v4-card" aria-label="Mensagem no padrão visual Love Sale">
      <h4 class="v4-tit">${esc(m.titulo)}</h4><span class="v4-sep" aria-hidden="true"></span>
      <div class="v4-corpo">${corpo}</div>${acao}
      <p class="v4-att">Att: Equipe Love Sale</p>
      <div class="v4-logo"><img src="${LOGO_H}" alt="Love Sale"><span>Rede de negócios imobiliários</span></div>
      <div class="v4-pe"><span>${esc(NOME_MODULO.toUpperCase())}</span><span>${esc(m.cod)} · EXEMPLO</span></div>
    </article>
    <div class="v4-depara"><span class="v4-dp"><b>De:</b> ${esc(mpTexto(m.de || MP_DE_PADRAO))}</span><span class="v4-dp"><b>Para:</b> ${esc(m.paraNomes.map(mpTexto).join(' · '))}</span></div>
  </div></div>`;
}
const MP_ABAS = ['msgs', 'tutorial', 'pdf'];
function mpCorpoHTML() {
  const p = S.pop;
  if (p.aba === 'tutorial') {
    return `<div class="mp-tut" role="tabpanel" id="mp-painel-tutorial" aria-labelledby="mp-aba-tutorial">${MP_TUTORIAL.map(([t, xs]) => `<section><h3>${esc(t)}</h3>${xs.length > 1 ? `<ul>${xs.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>${xs[0]}</p>`}</section>`).join('')}
      <p class="ct-mini">Somente leitura nesta rodada. O mesmo tutorial abre para os usuários, sem acesso à edição.</p></div>`;
  }
  if (p.aba === 'pdf') {
    return `<div class="mp-pdf" role="tabpanel" id="mp-painel-pdf" aria-labelledby="mp-aba-pdf">
      <div class="mp-pdf-bar"><span>📄 <b>${esc(MP_PDF_V5_NOME)}</b> · 10 páginas · padrão visual das mensagens · cópia guardada na prévia</span>
        <span class="mp-pdf-acoes"><button class="btn contorno" data-act="mp-aba" data-v="msgs">← Voltar às mensagens</button><a class="btn contorno" href="${MP_PDF_V5}" target="_blank" rel="noopener">Abrir em outra aba ↗</a></span></div>
      <iframe class="mp-pdf-frame" src="${MP_PDF_V5}#view=FitH" title="PDF completo: ${esc(MP_PDF_V5_NOME)}"></iframe></div>`;
  }
  const m = MP_CATALOGO.find((x) => x.cod === p.sel) || MP_CATALOGO[0];
  const linhas = MP_CATALOGO.map((x) => `<tr class="${x.cod === m.cod ? 'on' : ''} mp-prov" data-act="mp-sel" data-v="${x.cod}" tabindex="0" aria-selected="${x.cod === m.cod}">
      <td><b class="mp-cod">${x.cod}</b><small class="mp-prov-tag">Exemplo provisório</small></td><td>${esc(x.evento)}</td><td>${esc(x.para)}</td>
      <td><b class="mp-tit">${esc(x.titulo)}</b><span class="mp-txt">${mpRealcar(x.texto)}</span>${x.acao ? `<span class="mp-acao">Botão no cartão: ${esc(x.acao.rotulo)}</span>` : ''}</td></tr>`).join('');
  return `<div class="mp-grade" role="tabpanel" id="mp-painel-msgs" aria-labelledby="mp-aba-msgs">
    <div class="tabwrap mp-wrap"><table class="mp-tab" aria-label="Mensagens do módulo"><thead><tr><th>Código</th><th>Evento (quando dispara)</th><th>Destinatário</th><th>Título e texto integral</th></tr></thead>
      <tbody><tr class="mp-sec mp-sec-prov"><th colspan="4">${MP_CATALOGO.length} exemplos provisórios <small>fictícios, escritos para a prévia · para validação do Armando</small></th></tr>${linhas}</tbody></table></div>
    <aside class="mp-lado prov" aria-live="polite"><div class="mp-lado-t"><small>EXEMPLO PROVISÓRIO</small><b>${m.cod}</b></div>
      ${mpCartao(m)}
      <p class="ct-mini">Exemplo fictício, a validar com o Armando. As variáveis {{…}} viram dados de exemplo (ex.: ${esc(MP_EXEMPLOS.adm)}, termo ${esc(MP_EXEMPLOS.codigo)}). Somente leitura: nada é enviado.</p></aside></div>`;
}
function mpRender(foco) {
  const p = S.pop; const corpo = document.querySelector('#modal .mp-corpo'); const rolar = corpo ? corpo.scrollTop : 0;
  const aba = (k, n) => `<button role="tab" id="mp-aba-${k}" class="mp-aba ${p.aba === k ? 'on' : ''}" data-act="mp-aba" data-v="${k}" aria-selected="${p.aba === k}" aria-controls="mp-painel-${k}" tabindex="${p.aba === k ? 0 : -1}">${n}</button>`;
  popup(`<div class="pop-caixa mp-caixa" role="dialog" aria-modal="true" aria-labelledby="mp-titulo">
    <div class="mp-top"><div><small>${esc(NOME_MODULO.toUpperCase())}</small><b id="mp-titulo">Mensagens padrão</b></div><button class="mp-x" data-act="pop-fechar" aria-label="Fechar Mensagens padrão">✕</button></div>
    <div class="mp-abas" role="tablist" aria-label="Conteúdo">${aba('msgs', `Mensagens do módulo <span>${MP_CATALOGO.length} exemplos</span>`)}${aba('tutorial', 'Tutorial do módulo')}${aba('pdf', '📄 Ver PDF completo')}</div>
    <div class="pop-corpo mp-corpo">${mpCorpoHTML()}</div>
    <div class="pop-pe"><span class="mp-leitura">🔒 Somente leitura nesta rodada · nada é editado nem enviado</span><button class="btn navy" data-act="pop-fechar">Fechar</button></div></div>`, 'pop-mp');
  const c = document.querySelector('#modal .mp-corpo'); if (c && foco !== 'aba') c.scrollTop = rolar;
  const alvo = foco === 'aba' ? document.getElementById('mp-aba-' + p.aba) : foco === 'linha' ? document.querySelector(`#modal [data-act="mp-sel"][data-v="${p.sel}"]`) : document.querySelector('#modal .pop-pe .btn');
  if (alvo) alvo.focus({ preventScroll: foco === 'linha' });
}
function abrirMensagemPadrao(aba) { S.pop = { t: 'padrao', aba: aba || 'msgs', sel: MP_CATALOGO[0].cod }; S._mpVolta = true; mpRender(); }
// fechar volta para a mesma tela, com o foco no botão vermelho
function mpVoltarFoco() { setTimeout(() => { if (!S._mpVolta || S.pop) return; S._mpVolta = false; const b = document.querySelector('.conteudo-fab'); if (b) b.focus({ preventScroll: true }); }, 0); }
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'padrao-abrir') abrirMensagemPadrao();
  else if (a === 'mp-aba' && S.pop && S.pop.t === 'padrao') { S.pop.aba = el.dataset.v; mpRender('aba'); }
  else if (a === 'mp-sel' && S.pop && S.pop.t === 'padrao') { S.pop.sel = el.dataset.v; mpRender('linha'); }
  else if (a === 'mp-acao') toast(`Prévia: o botão "${el.dataset.v.replace(/^\W+/, '')}" só demonstra a ação. A tela de aceite e os disparos ficam para outra etapa.`);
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
