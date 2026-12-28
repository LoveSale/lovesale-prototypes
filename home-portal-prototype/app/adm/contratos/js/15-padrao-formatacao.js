// ===== CONTRATOS DIGITÁVEIS · 5 · PADRÃO DE FORMATAÇÃO (23/12/2026) =====
// O texto que o Armando cola no Claude, com o logo e o contrato, para receber o PDF no padrão Love Sale.
// O texto fica em arquivos/padrao/padrao-formatacao.txt. O exemplo é o PDF gerado do modelo HTML que está no fim dele:
// mudou o modelo, gere de novo o PDF e as imagens das páginas (mesma pasta).
const CV_FMT = 'arquivos/padrao/';
const CV_FMT_PAGINAS = 2;
let CV_FMT_TXT = '';
function cvFmtHTML() {
  cvFmtCarregar();
  const paginas = Array.from({ length: CV_FMT_PAGINAS }, (_, i) =>
    `<img src="${CV_FMT}exemplo-${i + 1}.webp" width="1240" height="1754" alt="Exemplo no padrão Love Sale, página ${i + 1} de ${CV_FMT_PAGINAS}">`).join('');
  return cvPagina('s-fmt', '🎨', 'PADRÃO DE FORMATAÇÃO', 'O texto para o Claude deixar o contrato no padrão Love Sale, com um exemplo pronto',
    `<div class="cv-fmt-passos"><h3>Como usar</h3><ol>
      <li>Clique em <b>COPIAR SCRIPT</b> e em <b>BAIXAR LOGO</b>.</li>
      <li>No Claude, cole o texto e anexe o logo e o contrato que você quer formatar.</li>
      <li>Confira o PDF que ele entregar e envie em <b>Todos os contratos → CRIAR CONTRATO</b>.</li></ol></div>
    <div class="cv-fmt">
      <section aria-label="Texto para o Claude"><h3>Texto para o Claude</h3>
        <div class="cv-fmt-bts"><button type="button" class="btn navy" data-act="cv-fmt-copiar"><span aria-hidden="true">📋</span> COPIAR SCRIPT</button>
          <a class="btn contorno" href="${CV_FMT}logo-love-sale.png" download="logo-love-sale.png"><span aria-hidden="true">🖼️</span> BAIXAR LOGO</a></div>
        <textarea class="inp" id="cv-fmt-txt" readonly aria-label="Texto para copiar">${esc(CV_FMT_TXT || 'Carregando o texto…')}</textarea></section>
      <section aria-label="Exemplo pronto"><h3>Exemplo pronto</h3>
        <div class="cv-fmt-bts"><a class="btn contorno" href="${CV_FMT}exemplo-padrao-love-sale.pdf" download="exemplo-padrao-love-sale.pdf"><span aria-hidden="true">⬇️</span> BAIXAR EXEMPLO</a>
          <a class="btn contorno" href="${CV_FMT}exemplo-padrao-love-sale.pdf" target="_blank" rel="noopener"><span aria-hidden="true">📄</span> ABRIR PDF</a></div>
        <div class="cv-pdf-pags" tabindex="0" role="group" aria-label="Páginas do exemplo">${paginas}</div></section>
    </div>
    <div class="cv-bts">${cvVoltar()}</div>`);
}
async function cvFmtCarregar() {
  if (CV_FMT_TXT) return;
  let texto = 'Não foi possível carregar o texto. Recarregue a página.';
  try {
    const resposta = await fetch(CV_FMT + 'padrao-formatacao.txt');
    if (resposta.ok) texto = CV_FMT_TXT = await resposta.text();
  } catch (e) { /* fica o aviso acima */ }
  const campo = document.getElementById('cv-fmt-txt');
  if (campo) campo.value = texto;
}
async function cvFmtCopiar() {
  if (!CV_FMT_TXT) { toast('O texto ainda não carregou. Tente de novo.'); return; }
  let copiou = false;
  try { await navigator.clipboard.writeText(CV_FMT_TXT); copiou = true; } catch (e) {
    const campo = document.getElementById('cv-fmt-txt');
    if (campo) { campo.focus(); campo.select(); copiou = document.execCommand('copy'); }
  }
  toast(copiou ? 'Texto copiado. Agora cole no Claude.' : 'Não deu para copiar. Selecione o texto e use Ctrl+C.');
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act="cv-fmt-copiar"]');
  if (el) cvFmtCopiar();
});
