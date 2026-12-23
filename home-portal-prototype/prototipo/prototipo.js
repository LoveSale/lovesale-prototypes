/* Ferramentas de preenchimento e simulação dos cadastros. */
(() => {
  'use strict';

  window.LS_PROTOTIPO = true;
  const LS = window.LS;
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = {
    reiniciar: svg('<path d="M3 12a9 9 0 1 0 3-7M3 4v7h7"/>'),
    desfazer: svg('<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H8"/>'),
    preencher: svg('<path d="M5 13l4 4L19 7M4 5h8M4 21h16M20 14v7"/>')
  };

  function html(app) {
    if (!app?.podeReiniciar?.()) return '';
    return '<div class="pt-pilha">' +
      // Opcional: só no módulo que tem podeDesfazer e desfazer em LS.app, depois de um Preencher.
      // Fica no alto da pilha para não aparecer embaixo do ponteiro de quem acabou de clicar em Preencher.
      (app.podeDesfazer?.()
        ? '<button type="button" class="pt-fab cad-util desfazer" data-act="pt-desfazer" title="Desfazer o preenchimento automático">' +
          ICO.desfazer + '<small>Desfazer</small></button>'
        : '') +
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
  LS.acao('pt-desfazer', () => LS.app.desfazer?.());
  LS.acao('pt-reiniciar', () => LS.confirmar({
    titulo: 'Reiniciar cadastro',
    texto: 'Voltar ao convite e começar um cadastro novo? Os cadastros já enviados e os testes continuam guardados.',
    sim: 'Reiniciar',
    fn: () => LS.app.reiniciar()
  }));
})();
