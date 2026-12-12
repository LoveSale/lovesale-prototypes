/* Vitrine de correspondentes verificados, compartilhada por Corretores e Líderes. */
(() => {
  'use strict';
  const { ui: UI, esc } = LS;
  // Vitrine de correspondentes bancários verificados com contrato aceito (sem CPF/CNPJ, banco ou documentos).
  window.VitrineCorrespondentes = () => {
    const l = window.ApiCorrespondentes ? window.ApiCorrespondentes.vitrine() : [];
    return (
      '<div class="gpad"><div class="gpad-t">CORRESPONDENTES BANCÁRIOS DA REDE · VERIFICADOS</div><div class="tabwrap">' +
      '<table class="gadv"><thead><tr><th>Correspondente</th>' +
      '<th>Nome</th><th>Bancos e modalidades</th><th>Atuação</th><th>Serviços</th></tr></thead><tbody>' +
      (l.length
        ? l
            .map(
              c =>
                '<tr>' +
                UI.cel('<span class="cod">' + esc(c.id) + '</span>', esc(c.cidade)) +
                UI.cel('<span class="nm">' + esc(c.nome) + '</span>', esc(c.faixa || '')) +
                UI.cel(esc(c.bancos), esc(c.modalidades)) +
                UI.cel(esc(String(c.cidades || '').split(/,\s*/)[0]), esc(c.cidades)) +
                UI.cel(esc(c.servicos.join(' · ') || 'Não informado'), '') +
                '</tr>'
            )
            .join('')
        : '<tr><td colspan="5"><div class="tc-vazio"><b>Nenhum correspondente verificado ainda.</b></div></td></tr>') +
      '</tbody></table></div></div>'
    );
  };
})();
