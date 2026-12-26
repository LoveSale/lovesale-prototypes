/* Despachante Imobiliário · três campos próprios, registrados no kit em LS.campos.tipos:
   - des-servicos: tabela de escolhas do kit (esc-tab) com os botões ADV e Resumo. Guarda os nomes dos serviços marcados.
   - des-precos: aviso único de preços e a lista dos serviços marcados. Só leitura.
   - des-indicacoes: pessoas indicadas e o botão que abre a tela Indicar. */
(() => {
  'use strict';

  const esc = LS.esc;
  const LISTA = window.DespachantesServicos;
  const AVISO_ADV = 'Advogado necessário.';
  const AVISO_PRECO = 'Preços e condições: direto com o profissional.';
  const FALTA = 'Marque pelo menos um serviço.';
  const VAZIO = '<span class="fc-vazio">Não preenchido</span>';
  const T = LS.campos.tipos;

  // Marcados na ordem do documento, sem nomes que não existem mais.
  const marcados = d => LISTA.filter(s => (d.servicos || []).includes(s.nome));
  const quantos = n => n + (n === 1 ? ' serviço' : ' serviços');
  const comAdv = s => esc(s.nome) + (s.adv ? ' ' + LS.ui.selo('ADV', 'amarelo') : '');
  const listaServicos = d => '<ul class="mp">' + marcados(d).map(s => '<li>' + comAdv(s) + '</li>').join('') + '</ul>';
  const moldura = (f, erro, miolo) => '<div class="campo campo-cheio' + (erro ? ' tem-erro' : '') + '">' + miolo +
    (erro ? '<div class="erro">' + esc(erro) + '</div>' : '') + '</div>';

  T['des-servicos'] = {
    html(f, d, erros) {
      const linhas = LISTA.map((s, i) => {
        const on = (d[f.id] || []).includes(s.nome);
        const adv = s.adv ? '<button type="button" class="btn amarelo mini" data-act="des-adv" title="' + AVISO_ADV + '">ADV</button>' : '';
        return '<tr class="' + (on ? 'on' : '') + '"><td><label class="ck"><input type="checkbox" data-f="' + f.id + '" data-v="' + esc(s.nome) + '"' +
          (on ? ' checked' : '') + '> <span>' + esc(s.nome) + '</span></label></td><td class="esc-col">' + adv + '</td>' +
          '<td class="esc-col"><button type="button" class="btn contorno mini" data-act="des-resumo" data-i="' + i + '" aria-label="Resumo · ' + esc(s.nome) + '">Resumo</button></td></tr>';
      }).join('');
      return moldura(f, erros[f.id], '<div class="rot">' + esc(f.l) + ' <span class="ast">*</span> <span class="cont">' + quantos(marcados(d).length) + '</span></div>' +
        '<div class="esc-wrap"><table class="esc-tab"><thead><tr><th>Serviço</th><th class="esc-col">Advogado</th><th class="esc-col">Resumo</th></tr></thead><tbody>' +
        linhas + '</tbody></table></div><div class="dica"><b>ADV</b> = ' + AVISO_ADV + '</div>');
    },
    valor: (f, v, d) => (marcados(d).length ? listaServicos(d) : VAZIO),
    validar: (f, d) => (marcados(d).length ? '' : FALTA)
  };

  T['des-precos'] = {
    html: (f, d, erros) => moldura(f, erros[f.id], '<div class="aviso"><b>' + AVISO_PRECO + '</b></div><div class="rot">Serviços escolhidos</div>' +
      (marcados(d).length ? listaServicos(d) : VAZIO)),
    valor: () => AVISO_PRECO,
    validar: (f, d) => (marcados(d).length ? '' : 'Marque os seus serviços no cadastro 3.')
  };

  const listaIndicacoes = lista => '<ul class="mp">' + lista.map(i => '<li><b>' + esc(i.nome) + '</b> · ' + esc(i.profissao) + '</li>').join('') + '</ul>';
  T['des-indicacoes'] = {
    html(f, d) {
      const lista = d[f.id] || [];
      return moldura(f, '', '<div class="rot">' + esc(f.l) + '</div>' + (lista.length ? listaIndicacoes(lista) : '<p class="mp">Você ainda não indicou ninguém. Indicar é opcional.</p>') +
        '<p class="linha"><button type="button" class="btn azul" data-act="ir" data-v="indicar">' + (lista.length ? '+ Indicar outra pessoa' : '+ Indicar alguém') + '</button></p>');
    },
    valor: (f, v) => (v?.length ? listaIndicacoes(v) : '<span class="fc-opcional">Nenhuma indicação</span>'),
    validar: () => ''
  };

  LS.acao('des-adv', () => LS.toast(AVISO_ADV));
  LS.acao('des-resumo', el => {
    const s = LISTA[+el.dataset.i];
    LS.modal({
      titulo: s.nome,
      corpo: '<div class="aviso"><b>Objetivo</b><br>' + esc(s.objetivo) + '</div><h3>Resumo</h3><p class="mp">' + esc(s.resumo) + '</p>' +
        (s.adv ? '<p class="mp">' + LS.ui.selo('ADV', 'amarelo') + ' ' + AVISO_ADV + '</p>' : ''),
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  window.DespachantesCampos = Object.freeze({ marcados, quantos, listaServicos, listaIndicacoes, AVISO_PRECO });
})();
