// ===== PRÉVIA DO TERMO NO PADRÃO VISUAL LOVE SALE (mesmo cartão de Mensagens ADM) =====
// Logo à esquerda; "TERMO CONTRATUAL DE ACEITE" e o título em destaque; faixa amarela; corpo inteiro em negrito e
// azul-escuro, com parágrafos e quebras de linha; rodapé com o coração, onde o termo será usado e o código no final.
// A tela em que a pessoa lê e aceita o termo fica para outra etapa: aqui não há botão de aceite.
// Padrão visual v4 ("5 MENSAGENS PADRÃO LOVE SALE – MODELOS v4.pdf"), o mesmo cartão de Mensagens: título do termo em
// negrito azul-escuro, separador vermelho, texto em preto e negrito com parágrafos e linhas em branco preservados,
// "Att: Equipe Love Sale", logo, "CONTROLE DE TERMOS" à esquerda e o código (e a versão) à direita.
// Termos é administrativo: sem De / Para, canais, destinatários ou botões de aceite e assinatura.
// "Onde será usado" é dado do cadastro: fica fora do cartão, na linha de informação acima dele.
// Linha acima do cartão (fora dele, como em Mensagens): módulo e quem recebe, só para conferência ("Enviar por" saiu em 07/12/2026).
// Termo do formulário anterior: mostra "Onde será usado", como antes.
function previaInfoTermo(d) {
  if (cadastroAntigo(d)) return `<div class="pv-info tm-onde"><span>📌 Onde será usado: <b>${esc(d.finalidade || '—')}</b></span></div>`;
  return `<div class="pv-info tm-onde"><span>🗂️ Módulo: <b>${esc(d.modulo || '—')}</b></span><span>👥 ${esc((d.destinatarios || []).join(', ') || 'sem destinatário')}</span><span class="pv-nada">Seleção guardada só para avaliação · nada é enviado e nenhum aceite é coletado</span></div>`;
}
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
      <p class="v4-att">Att: Equipe Love Sale</p>
      <div class="v4-logo"><img src="${LOGO_H}" alt="Love Sale"><span>Rede de negócios imobiliários</span></div>
      <div class="v4-pe"><span>${esc(NOME_MODULO.toUpperCase())}</span><span>${codTxt}</span></div>
    </article>
  </div></div>`;
}
const previaNada = (txt) => `<div class="pv-info"><span class="pv-nada">${esc(txt)}</span></div>`;
// pop-up do botão "Prévia" do grid (ou de uma versão do Histórico)
function abrirPreviaPop(cod, versao) {
  const m = termoPorCod(cod); if (!m) return;
  const v = versao ? m.versoes.find((x) => String(x.versao) === String(versao)) : versaoAtual(m); if (!v) return;
  S.pop = { t: 'previa', cod, versao: versao || '' };
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Prévia do termo ${esc(cod)}">
    <div class="pop-top"><div><small>PRÉVIA · ${esc(NOME_DOC.toUpperCase())} NO PADRÃO VISUAL LOVE SALE</small><b>${esc(cod)} · ${esc(v.dados.titulo)}${versao ? ' · versão ' + esc(v.versao) : ''}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo">${previaNada('Prévia com dados fictícios · nenhum aceite é coletado')}${previaTermo(v.dados, cod, v.versao)}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
  const f = document.querySelector('#modal .pop-pe .btn'); if (f) f.focus();
}
