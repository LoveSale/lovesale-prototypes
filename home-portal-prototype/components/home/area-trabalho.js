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
        const UI = LS.ui;
        const nomes = { area: 'Área de trabalho', 'meus-suportes': 'Meus suportes', suporte: 'Suporte' };
        const rotaAtual = () => (LS.rota() !== 'area' && Object.hasOwn(nomes, LS.rota()) ? LS.rota() : 'area');
        alvo.id = 'app'; // onde LS.render desenha
        LS.app = {
          tela: () => ({ id: rotaAtual(), nome: nomes[rotaAtual()] }),
          render: () => rotaAtual() !== 'area'
            ? UI.suporteArea({ papel: conta.modulo, reg: conta.reg, usuario: conta.nome, inicio: rotaAtual() === 'suporte' ? 'novo' : 'meus', voltarSub: 'para minha área' })
            : UI.areaTrabalho({
              usuario: conta.nome,
              cargo: conta.papel,
              cadastro: '',
              mensagens: false,
              extras: UI.cartoesSuporte(conta.modulo, conta.reg)
            })
        };
        LS.acao('ir', el => LS.ir(el.dataset.v || 'area'));
        LS.render();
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
    ...LS.mensagensPadrao.usar('avisos:area-de-trabalho'),
    botao: false,
    acoesHTML: acoes,
    rodape: { esquerda: 'ÁREA DE TRABALHO' },
    tela: true
  });
  LS.acao('escolher-cadastro', () => LS.escolherCadastro?.());
})();
