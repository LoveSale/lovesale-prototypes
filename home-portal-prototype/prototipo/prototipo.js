/* Ferramentas de preenchimento e simulação dos cadastros. */
(() => {
  'use strict';

  window.LS_PROTOTIPO = true;
  const LS = window.LS;
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = {
    reiniciar: svg('<path d="M3 12a9 9 0 1 0 3-7M3 4v7h7"/>'),
    preencher: svg('<path d="M5 13l4 4L19 7M4 5h8M4 21h16M20 14v7"/>')
  };

  // Tela de cadastro (formulário aberto): é onde o Preencher aparece e onde o Quem sou eu fica escondido.
  // Fora dela (área de trabalho, mensagens, suporte...), sem Preencher e com Quem sou eu (Roberto, 21/12/2026).
  LS.emTelaDeCadastro = () => !!LS.app?.podePreencher?.() || !!LS.app?.emCadastro?.() || /^(cadastro|resumo|correcao)(\/|$)/.test(LS.rota?.() || '');
  function html(app) {
    if (!app?.podeReiniciar?.()) return '';
    return '<div class="pt-pilha">' +
      '<button type="button" class="pt-fab cad-util reiniciar" data-act="pt-reiniciar" title="Reiniciar cadastro e voltar ao convite">' +
        ICO.reiniciar + '<small>Reiniciar</small></button>' +
        (app.podePreencher?.()
          ? '<button type="button" class="pt-fab cad-util preencher" data-act="pt-preencher" title="Preencher a parte atual com dados fictícios">' +
            ICO.preencher + '<small>Preencher</small></button>'
          : '') +
        '</div>';
  }

  window.addEventListener('ls:render', () => {
    const conteudo = html(LS.app);
    let box = document.getElementById('prototipo');
    if (!box && !conteudo) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'prototipo';
      document.body.appendChild(box);
    }
    box.innerHTML = conteudo;
  });

  LS.acao('pt-preencher', () => LS.app.preencher?.());
  LS.acao('pt-reiniciar', () => LS.confirmar({
    titulo: 'Reiniciar cadastro',
    texto: 'Voltar ao convite e começar um cadastro novo? Os cadastros já enviados e os testes continuam guardados.',
    sim: 'Reiniciar',
    fn: () => LS.app.reiniciar()
  }));
})();
