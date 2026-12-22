/* Investidores de Leilão · opções do investidor nos grids da ADM, do Corretor e do Líder (Roberto, 22/12/2026).
   Mostra também quem ainda está preenchendo: depois do Básico, as opções de investimento já aparecem para quem vai atender.
   Uso na área do Corretor/Líder: GradeInvestidores.meus(codigo) → grid "Meus investidores" (só os dele, sem CPF nem dados bancários).
   Uso na ADM: GradeInvestidores.interesses(d), parceria(d), etapa(r) e a ação inv-opcoes (janela com todas as opções).
   Só desenha: as regras e a lista de campos permitidos ficam em lib/api/investidores.js (doResponsavel e emPreenchimento). */
window.GradeInvestidores = (() => {
  'use strict';
  const LS = window.LS,
    UI = LS.ui,
    esc = LS.esc,
    D = window.InvestidoresDados,
    API = () => window.ApiInvestidores; // a API carrega depois deste arquivo na ADM
  const lista = itens => (itens || []).join(', ');
  const interesses = d => API().interesses(d).filter(k => !k.startsWith('parceiros')).map(k => D.INTERESSES[k].txt);
  const parceria = d => ({ [D.PARCERIA.SIM]: 'Aceita até 3 parceiros', [D.PARCERIA.INFO]: 'Parceiros: quer mais informações',
    [D.PARCERIA.SOZINHO]: 'Compra sozinho' })[d.parceiros] || '';
  const etapa = r => 'Etapa ' + r.etapa + ' de ' + r.total;
  const chave = r => (r.parcial ? r.chave : r.id);
  const botaoOpcoes = r => UI.gb({ ico: '📋', txt: 'Ver opções', act: 'inv-opcoes', id: chave(r), prim: true });
  const achar = id => {
    const parcial = API().emPreenchimento().find(r => r.chave === id);
    return parcial || API().obter(id);
  };
  LS.acao('inv-opcoes', el => {
    const r = achar(el.dataset.id);
    if (!r) return LS.toast('Este cadastro mudou. Atualize a página.');
    const opcoes = API().opcoesRelevantes(r.d);
    LS.modal({
      titulo: 'Opções do investidor · ' + r.d.nome_completo,
      largo: true,
      corpo: (r.parcial ? '<div class="aviso">O investidor ainda está preenchendo o cadastro (' + esc(etapa(r).toLowerCase()) + '). As opções podem mudar.</div>' : '') +
        (opcoes.length
          ? '<div class="rs-grade">' + opcoes.map(([l, v]) => '<div class="rs-l"><small>' + esc(l) + '</small><b>' + esc(v) + '</b></div>').join('') + '</div>'
          : '<p class="mp">Nenhuma opção de investimento respondida ainda.</p>')
    });
  });
  const linha = r => {
    const d = r.d;
    return '<tr>' +
      UI.cel('<span class="nm">' + esc(d.nome_completo) + '</span>', esc(r.parcial ? 'Cadastro em andamento' : r.id)) +
      UI.cel(esc(lista(d.tipos_imovel) || '—'), esc(lista(D.regioesCompra(d)) || lista(d.cidades_investimento))) +
      UI.cel(esc(lista(d.formas_compra) || '—'), esc([d.valor_dinheiro, parceria(d)].filter(Boolean).join(' · '))) +
      UI.cel(esc(interesses(d).join(', ') || '—'), esc(lista(d.finalidades))) +
      '<td>' + (r.parcial
        ? UI.selo('PREENCHENDO', 'amarelo') + '<small>' + esc(etapa(r)) + '</small>'
        : UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + (r.atrasado ? '<small>Passou de 24 h</small>' : '')) + '</td>' +
      '<td class="acoes">' + botaoOpcoes(r) + '</td></tr>';
  };
  const meus = responsavelId => {
    const itens = API().doResponsavel(responsavelId);
    return '<div class="gpad"><div class="gpad-t">MEUS INVESTIDORES (' + itens.length + ')</div>' +
      (itens.length
        ? '<div class="tabwrap"><table class="gadv"><thead><tr><th>Investidor</th><th>Busca</th><th>Compra</th><th>Interesses</th><th>Status</th><th>Ações</th></tr></thead><tbody>' +
          itens.map(linha).join('') + '</tbody></table></div>'
        : '<div class="aviso">Nenhum investidor ainda. Quem se cadastrar pelo seu link de convite aparece aqui, mesmo antes de completar o cadastro.</div>') +
      '</div>';
  };
  return Object.freeze({ meus, interesses, parceria, etapa, chave, botaoOpcoes });
})();
