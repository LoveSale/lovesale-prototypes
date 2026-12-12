/* Ferramentas rápidas da Home: botões ainda sem conteúdo, só com retorno visual de clique. */
(() => {
  'use strict';

  const barra = document.querySelector('.topbar-ferramentas');
  if (!barra) return;

  barra.addEventListener('click', ev => {
    const botao = ev.target.closest('.tool3d');
    if (!botao || !barra.contains(botao)) return;

    botao.classList.remove('tool3d-pulso');
    void botao.offsetWidth;
    botao.classList.add('tool3d-pulso');
    window.setTimeout(() => botao.classList.remove('tool3d-pulso'), 280);
  });
})();
