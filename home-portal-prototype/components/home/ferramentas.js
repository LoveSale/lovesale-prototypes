/* Ferramentas rápidas da Home. Com conteúdo: Lei do inquilinato (link para app/lei-inquilinato) e ITBI (mensagem padrão).
   As outras ainda só têm o retorno visual do clique. */
(() => {
  'use strict';

  const barra = document.querySelector('.topbar-ferramentas');
  if (!barra) return;

  // ITBI: mensagem do catálogo (gerais:itbi). O texto é editado pela ADM.
  const LS = window.LS;
  const abrir = {
    itbi: () => {
      const m = LS.mensagensPadrao.usar('itbi');
      LS.mensagem({
        ...m,
        botao: '',
        acoesHTML: '<a class="lsm-carta-btn" href="app/suporte/index.html?de=' + encodeURIComponent('#/inicio') + '#/t1">💬 Tirar dúvidas com a Love Sale</a>',
        rodape: { esquerda: 'M — ITBI', direita: 'CÓD ' + m.codigo }
      });
      document.querySelector('#modal .lsm-x')?.focus();
    }
  };

  barra.addEventListener('click', ev => {
    const botao = ev.target.closest('.tool3d');
    if (!botao || !barra.contains(botao)) return;

    botao.classList.remove('tool3d-pulso');
    void botao.offsetWidth;
    botao.classList.add('tool3d-pulso');
    window.setTimeout(() => botao.classList.remove('tool3d-pulso'), 280);
    abrir[botao.dataset.ferramenta]?.();
  });
})();
