// ===== PRÉVIA DO TERMO NO PADRÃO VISUAL LOVE SALE (mesmo cartão de Mensagens ADM) =====
// Logo à esquerda; "TERMO CONTRATUAL DE ACEITE" e o título em destaque; faixa amarela; corpo inteiro em negrito e
// azul-escuro, com parágrafos e quebras de linha; rodapé com o coração, onde o termo será usado e o código no final.
// A tela em que a pessoa lê e aceita o termo fica para outra etapa. Desde 14/12/2026 a prévia mostra, abaixo do cartão,
// a caixa "LI E ACEITO O TERMO" desativada (como o destinatário verá); ela não registra aceite.
// Padrão visual v4 ("5 MENSAGENS PADRÃO LOVE SALE – MODELOS v4.pdf"), o mesmo cartão de Mensagens: título do termo em
// negrito azul-escuro, separador vermelho, texto em preto e negrito com parágrafos e linhas em branco preservados,
// "Att: Equipe Love Sale" no corpo acima da logo, logo centralizada, protocolo (quando houver) abaixo da logo,
// "CONTROLE DE TERMOS" à esquerda e o código (e a versão) à direita.
// Termos é administrativo: sem De / Para, canais, destinatários ou botões de aceite e assinatura.
// "Onde será usado" é dado do cadastro: fica fora do cartão, na linha de informação acima dele.
// Linha acima do cartão (fora dele, como em Mensagens): módulo e quem recebe, só para conferência ("Enviar por" saiu em 07/12/2026).
// Termo do formulário anterior: mostra "Onde será usado", como antes.
function previaInfoTermo(d) {
  if (cadastroAntigo(d)) return `<div class="pv-info tm-onde"><span>📌 Onde será usado: <b>${esc(d.finalidade || '—')}</b></span></div>`;
  return `<div class="pv-info tm-onde"><span>🗂️ Módulo: <b>${esc(d.modulo || '—')}</b></span><span>👥 ${esc((d.destinatarios || []).join(', ') || 'sem destinatário')}</span><span class="pv-nada">Seleção guardada só para avaliação · nada é enviado e nenhum aceite é coletado</span></div>`;
}
// Logotipo / assinatura. Nos termos o Att fica no corpo acima da logo e abaixo da logo só entra o protocolo (se houver).
// v4MarcaHTML continua sendo a marca das mensagens padrão (js/4b), com o Att centralizado abaixo da logo.
const v4LogoHTML = () => `<div class="v4-logo"><img src="${LOGO_H}" alt="Love Sale"><span>Rede de negócios imobiliários</span></div>`;
const v4AttHTML = (centro = false) => `<p class="v4-att${centro ? ' v4-att-centro' : ''}">Att: Equipe Love Sale</p>`;
const v4MarcaHTML = () => `${v4LogoHTML()}
      ${v4AttHTML(true)}`;
const v4ProtocoloHTML = (dados) => {
  const protocolo = String(dados?.protocolo || dados?.etiqueta || '').trim();
  return protocolo ? `<p class="v4-protocolo">${esc(protocolo)}</p>` : '';
};
function previaTermo(dados, cod, versao) {
  const linhas = linhasHTML(dados.conteudo, esc, 'strong');
  while (linhas.length && !semNegrito(linhas[linhas.length - 1]).trim()) linhas.pop();
  const corpo = linhas.map((l) => (l.trim() ? `<p>${l}</p>` : '<p class="v4-vazio" aria-hidden="true"></p>')).join('');
  const codTxt = cod && /^\d+$/.test(String(cod)) ? 'COD ' + esc(cod) + (versao ? ' · V' + esc(versao) : '') : 'CÓDIGO GERADO AO SALVAR';
  return `${previaInfoTermo(dados)}
  <div class="v4-moldura tm-v4"><div class="v4-col">
    <article class="v4-card" aria-label="Termo no padrão visual Love Sale">
      <h4 class="v4-tit">${esc(dados.titulo || 'sem título ainda')}</h4><span class="v4-sep" aria-hidden="true"></span>
      <div class="v4-corpo">${corpo}</div>
      ${v4AttHTML()}
      ${v4LogoHTML()}
      ${v4ProtocoloHTML(dados)}
      <div class="v4-pe"><span>${esc(NOME_MODULO.toUpperCase())}</span><span>${codTxt}</span></div>
    </article>
    ${aceiteDestinatarioHTML()}
  </div></div>`;
}
// 14/12/2026 (reunião): a prévia mostra "LI E ACEITO O TERMO" para a ADM conferir como o destinatário verá o termo.
// A ADM cria, revisa e salva; quem confirma o aceite é o destinatário. Aqui a caixa é só demonstrativa: não registra aceite.
function aceiteDestinatarioHTML() {
  return `<div class="tm-aceite" aria-label="Como o destinatário verá o aceite">
    <span class="tm-aceite-tag">COMO O DESTINATÁRIO VERÁ</span>
    <label class="tm-aceite-caixa"><input type="checkbox" disabled aria-disabled="true"> <b>LI E ACEITO O TERMO</b></label>
    <small>Só para conferência da ADM: quem marca e confirma o aceite é o destinatário. Nada é registrado nesta prévia.</small>
  </div>`;
}
// Formato combinado para o WhatsApp real (registro da reunião de 14/12/2026). Envio real pendente: integração com a Meta
// (WhatsApp oficial) e teste no número autorizado da Love Sale. Na prévia, só o desenho; nada é enviado.
function whatsappFormatoHTML(dados, cod, versao) {
  const arq = `Termo-de-Aceitacao-${cod && /^\d+$/.test(String(cod)) ? cod : 'novo'}${versao ? '-v' + versao : ''}.pdf`;
  return `<details class="tm-zap"><summary>📱 Como o termo vai pelo WhatsApp (formato combinado · envio real pendente)</summary>
    <div class="tm-zap-in">
      <div class="tm-zap-bolha"><div class="tm-zap-pdf"><span aria-hidden="true">📄</span><div><b>${esc(arq)}</b><small>PDF do Termo de Aceitação · ${esc(dados.titulo || 'sem título ainda')}</small></div></div>
        <p>Olá! Segue o termo para sua leitura. Para aceitar, toque no botão abaixo.</p>
        <button type="button" class="tm-zap-bt" disabled>✅ Aceitar termo</button></div>
      <ol class="tm-zap-passos">
        <li>A mensagem leva o <b>PDF do Termo de Aceitação</b>, com o botão nativo <b>“Aceitar termo”</b> logo abaixo.</li>
        <li>O botão abre a <b>página de confirmação</b> vinculada a este termo (código e versão).</li>
        <li>Na confirmação ficam registrados <b>data, hora, IP e versão</b> do termo aceito.</li>
      </ol>
      <p class="tm-zap-pend">⏳ Pendente: integração com a Meta (WhatsApp oficial) e teste no número autorizado da Love Sale. Nesta prévia nada é enviado.</p>
    </div></details>`;
}
const previaNada = (txt) => `<div class="pv-info"><span class="pv-nada">${esc(txt)}</span></div>`;
// pop-up do botão "Prévia" do grid (ou de uma versão do Histórico)
function abrirPreviaPop(cod, versao) {
  const m = termoPorCod(cod); if (!m) return;
  const v = versao ? m.versoes.find((x) => String(x.versao) === String(versao)) : versaoAtual(m); if (!v) return;
  S.pop = { t: 'previa', cod, versao: versao || '' };
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Prévia do termo ${esc(cod)}">
    <div class="pop-top"><div><small>PRÉVIA · ${esc(NOME_DOC.toUpperCase())} NO PADRÃO VISUAL LOVE SALE</small><b>${esc(cod)} · ${esc(v.dados.titulo)}${versao ? ' · versão ' + esc(v.versao) : ''}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo">${previaNada('Prévia com dados fictícios · nenhum aceite é coletado')}${previaTermo(v.dados, cod, v.versao)}${whatsappFormatoHTML(v.dados, cod, v.versao)}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
  const f = document.querySelector('#modal .pop-pe .btn'); if (f) f.focus();
}
