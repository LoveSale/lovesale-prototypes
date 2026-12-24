/* Área de trabalho da Home (app/area-trabalho/): acesso único por role (19/12/2026).
   Quem tem conta de cadastro neste navegador abre a Área de trabalho da própria role (#/area).
   Sem conta, a página mostra o cartão padrão Love Sale de acesso (LS.mensagemHTML, módulo .lsm-carta)
   explicando que é preciso entrar ou criar uma conta para usar os serviços da Área de Trabalho. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS) return;

  function irParaAreaDaRole() {
    const conta = LS.contaCadastro?.atual?.();
    if (!conta?.area) return false;
    // O proprietário não tem módulo próprio nem ficha de cadastro: mostra a
    // Área de trabalho padrão, sem card "Ver cadastro", igual às demais roles.
    if (conta.modulo === 'proprietario') {
      const alvo = document.querySelector('[data-area-acesso]');
      if (alvo) {
        document.querySelector('.area-acesso-conteudo')?.classList.remove('area-acesso-conteudo');
        alvo.innerHTML = LS.ui.areaTrabalho({
          usuario: conta.nome,
          cargo: conta.papel,
          cadastro: '',
          mensagens: false,
          // Regras novas da captação: o proprietário autoriza ou não a venda do imóvel dele.
          conteudo: '<section class="area-secao" aria-labelledby="area-imoveis"><h2 class="area-secao-titulo" id="area-imoveis">Meus imóveis</h2>' +
            '<div class="area-grade"><a class="qcard area-card" href="' + LS.esc(LS.raiz + 'app/dashboard/casas/index.html#/') +
            '"><span class="area-card-emoji" aria-hidden="true">🏡</span><strong>Meus imóveis à venda</strong><small>Autorizar a venda</small></a></div></section>'
        });
      }
      return true;
    }
    const destino = LS.raiz + conta.area;
    document.documentElement.dataset.areaDestino = destino;
    location.replace(destino);
    return true;
  }
  if (irParaAreaDaRole()) return;

  const alvo = document.querySelector('[data-area-acesso]');
  if (!alvo) return;

  const acoes =
    '<div class="area-acesso-acoes">' +
    '<a class="btn verm grande" href="' + LS.esc(LS.raiz + 'app/login/index.html') + '">Entrar</a>' +
    '<button type="button" class="btn azul grande" data-act="escolher-cadastro" aria-haspopup="dialog">Criar conta</button>' +
    '<a class="btn contorno area-acesso-voltar" href="' + LS.esc(LS.raiz + 'index.html') + '">← Voltar para a home</a>' +
    '</div>';

  alvo.innerHTML = LS.mensagemHTML({
    titulo: 'Acesso à Área de Trabalho',
    texto:
      'Você precisa estar logado ou criar uma conta para usar os serviços da Área de Trabalho.\n\n' +
      'Entre com sua conta Love Sale para acessar sua rotina, seus atalhos, mensagens e cadastros. Se ainda não tem conta, crie uma agora.',
    botao: false,
    acoesHTML: acoes,
    rodape: { esquerda: 'REDE LOVE SALE', direita: 'ÁREA DE TRABALHO' },
    tela: true
  });
  LS.acao('escolher-cadastro', () => LS.escolherCadastro?.());
})();
