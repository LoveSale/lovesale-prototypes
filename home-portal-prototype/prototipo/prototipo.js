/* Ferramentas de preenchimento e simulação dos cadastros, e a entrada automática por link (LS.linkDemo). */
(() => {
  'use strict';

  window.LS_PROTOTIPO = true;
  const LS = window.LS;

  // ---------- link de uma role aberto de fora (23/12/2026) ----------
  // Quem abre o link de uma tela interna (WhatsApp, e-mail, endereço digitado) já entra na conta demo da role, na mesma tela.
  // Não mexe em: telas de cadastro e de entrada, convites, navegação dentro do portal e quem já está em uma conta dessa role.
  const TELAS_ABERTAS = /^(|entrar|criar-conta|convite|esqueci-senha|cadastro|perfil|resumo|resumo-cadastro|correcao|link|lembrar)$/;
  const TELAS_DO_COMPRADOR = ['area', 'todas-mensagens', 'suporte', 'favoritos', 'corretor'];
  const CONVITES = ['ref', 'convite', 'novo'];
  function papelDoLink(modulo, rota) {
    const partes = rota.split('/');
    if (modulo !== 'compradores') return LS.modulos?.obter(modulo) && !TELAS_ABERTAS.test(partes[0]) ? modulo : '';
    // Em Compradores, os grids são do corretor e do líder; a conta do comprador fica em c/<código>/<tela>.
    if (partes[0] === 'meus') return 'corretores';
    if (partes[0] === 'lider') return 'lideres';
    return partes[0] === 'c' && TELAS_DO_COMPRADOR.includes(partes[2]) ? 'compradores' : '';
  }
  function comConta(papel) {
    if (papel === 'adm') return !!LS.auth?.atual?.();
    const ns = papel === 'compradores' ? 'ls-compradores-v1' : LS.modulos.obter(papel).ns;
    const s = LS.store(ns).ler('sessao', null);
    return !!(s?.email || s?.id);
  }
  // Devolve a página que troca a conta e volta para o link, ou '' quando o link abre normalmente.
  LS.linkDemo = (endereco, origem) => {
    const url = new URL(endereco);
    const caminho = url.href.startsWith(LS.raiz) ? url.href.slice(LS.raiz.length) : '';
    const naAdm = /^dashboard-adm\/(?:index\.html)?(?:[?#]|$)/.test(caminho);
    const modulo = naAdm ? 'adm' : caminho.match(/^app\/dashboard\/([\w-]+)\/(?:index\.html)?(?:[?#]|$)/)?.[1];
    if (!modulo || CONVITES.some(c => url.searchParams.has(c)) || String(origem || '').startsWith(url.origin + '/')) return '';
    const papel = naAdm ? 'adm' : papelDoLink(modulo, url.hash.replace(/^#\/?/, '').split('?')[0]);
    if (!papel || comConta(papel)) return '';
    const destino = new URL('prototipo/entrar-como.html', LS.raiz);
    destino.searchParams.set('papel', papel);
    destino.searchParams.set('ir', caminho);
    return destino.href;
  };
  // Dashboard ADM: exigirSuperAdm() usa este endereço no lugar do Login.
  LS.entradaPorLink = LS.linkDemo(location.href, document.referrer);
  if (LS.entradaPorLink) {
    document.documentElement.hidden = true;
    location.replace(LS.entradaPorLink);
  }

  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = {
    reiniciar: svg('<path d="M3 12a9 9 0 1 0 3-7M3 4v7h7"/>'),
    preencher: svg('<path d="M5 13l4 4L19 7M4 5h8M4 21h16M20 14v7"/>')
  };

  // Tela de cadastro (formulário aberto): é onde o Preencher aparece e onde o Quem sou eu fica escondido.
  // Fora dela (área de trabalho, mensagens, suporte...), sem Preencher e com Quem sou eu (21/12/2026).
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
